'use strict';

/**
 * Motor local de gráficos HiDPI en Canvas (100% offline, sin CDN ni lag en 120Hz OLED).
 * Línea angular con rayas inclinadas, puntos en hexágono, el número sobre el punto elegido y la meta.
 * data: { points, unit, goal: { y, label, color }, fromZero, noPr }
 */
(function (global) {
  // Máximo del eje con 4 divisiones redondas (0 · 20 · 40 · 60 · 80) y algo de aire sobre el dato
  function niceCeiling(value) {
    if (!Number.isFinite(value) || value <= 0) return 20;
    const target = value * 1.08;
    const mantissas = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5];
    for (let exp = 0; exp < 7; exp++) {
      for (const m of mantissas) {
        const st = m * Math.pow(10, exp);
        if (st * 4 >= target) return st * 4;
      }
    }
    return target;
  }

  function niceStep(raw) {
    const exp = Math.pow(10, Math.floor(Math.log10(raw)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * exp >= raw) return m * exp;
    return 10 * exp;
  }

  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  function createProgressChart(canvas, onSelectPoint, colors) {
    let currentData = null;
    let activeIdx = -1;
    let layoutCoords = [];
    let pointerActive = false;

    // Sin fondo propio: se ve la tarjeta. La línea va en blanco y el récord en dorado
    const pal = {
      halo: '#0b0c0e',
      grid: 'rgba(255, 255, 255, 0.09)',
      axis: 'rgba(255, 255, 255, 0.3)',
      stripe: 'rgba(255, 255, 255, 0.045)',
      text: '#c9cdd3',
      line: '#f2f3f5',
      dot: '#ffffff',
      pr: '#ffb938',
      fillTop: 'rgba(255, 255, 255, 0.24)',
      fillBot: 'rgba(255, 255, 255, 0)',
      ...colors
    };

    function draw() {
      if (!canvas) return;
      const rect = canvas.parentElement ? canvas.parentElement.getBoundingClientRect() : canvas.getBoundingClientRect();
      const width = Math.max(240, Math.round(rect.width || 320));
      const height = Math.max(180, Math.round(rect.height || 248));
      const dpr = Math.min(window.devicePixelRatio || 1, 3);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.clearRect(0, 0, width, height);

      if (!currentData || !currentData.points || currentData.points.length === 0) {
        layoutCoords = [];
        ctx.fillStyle = pal.text;
        ctx.font = '600 13px "Barlow Semi Condensed", Roboto, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Sin datos para graficar', width / 2, height / 2);
        return;
      }

      const points = currentData.points;
      const goal = currentData.goal || null;
      const unit = currentData.unit ? ` ${currentData.unit}` : '';
      const num = (v) => (v >= 10000
        ? `${(v / 1000).toLocaleString('es-CL', { maximumFractionDigits: 1 })}k`
        : v.toLocaleString('es-CL', { maximumFractionDigits: 1 }));
      const FONT = '"Barlow Condensed", "Barlow Semi Condensed", Roboto, sans-serif';
      const padL = 44;            // columna del eje: los números van fuera del dibujo
      const padR = 26;
      const padT = 44;
      const padB = 46;
      const innerW = width - padL - padR;
      const innerH = height - padT - padB;
      const base = padT + innerH;

      const values = points.map((p) => p.y);
      const lo = Math.min(...values);
      const hi = Math.max(...values);
      // La meta entra en el gráfico solo si no aplasta tus datos
      const near = goal && goal.y > hi && (points.length === 1 ? goal.y <= hi * 2.2 : goal.y - lo <= Math.max((hi - lo) * 3, hi * 0.35));
      const top = near ? goal.y : hi;
      const span = Math.max(top - lo, top * 0.06, 1);
      const step = niceStep((span * 1.2) / 5);
      let yMin = Math.floor((lo - span * 0.12) / step) * step;
      if (lo >= 0) yMin = Math.max(0, yMin);
      if (currentData.fromZero) yMin = 0;
      const yMax = currentData.fromZero ? niceCeiling(hi) : Math.ceil((top + span * 0.05) / step) * step;
      const ySpan = Math.max(0.001, yMax - yMin);
      const ticks = currentData.fromZero ? 4 : Math.max(1, Math.round(ySpan / step));
      const every = Math.ceil(ticks / 6);
      const showPr = !currentData.noPr;

      const minTs = points[0].ts;
      const maxTs = points[points.length - 1].ts;
      // Los ejercicios van sesión por sesión, a la misma distancia: así cabe el número de cada una
      const spreadByIndex = currentData.bySession || minTs === maxTs;
      const inset = 14;
      const mapX = (p, idx) => {
        if (points.length === 1) return near ? padL + innerW * 0.2 : padL + innerW / 2;
        const k = spreadByIndex ? idx / (points.length - 1) : (p.ts - minTs) / (maxTs - minTs);
        return padL + inset + k * (innerW - inset);
      };
      const mapY = (val) => base - Math.min(Math.max((val - yMin) / ySpan, 0), 1) * innerH;
      layoutCoords = points.map((p, idx) => ({ ...p, idx, cx: mapX(p, idx), cy: mapY(p.y) }));
      const at = layoutCoords;

      // Eje de kilos: cada línea con su número al lado
      ctx.font = `600 15px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= ticks; i += 1) {
        if (i % every) continue;
        const val = yMin + (ySpan / ticks) * i;
        const yy = mapY(val);
        ctx.strokeStyle = i === 0 ? pal.axis : pal.grid;
        ctx.lineWidth = i === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(padL, yy);
        ctx.lineTo(width - 4, yy);
        ctx.stroke();
        if (near && Math.abs(mapY(goal.y) - yy) < 12) continue;
        ctx.fillStyle = pal.text;
        ctx.fillText(num(val), padL - 9, yy);
      }

      const hex = (x, y, r) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const q = (Math.PI / 3) * i - Math.PI / 2;
          ctx[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(q), y + r * Math.sin(q));
        }
        ctx.closePath();
      };
      /** Número sobre un punto, en una placa inclinada como los botones. */
      const tag = (x, y, text, fill, ink) => {
        ctx.font = `700 19px ${FONT}`;
        const w = ctx.measureText(text).width + 22;
        const h = 27;
        const left = Math.max(4, Math.min(width - w - 4, x - w / 2));
        const topY = Math.max(2, y - h - 14);
        ctx.beginPath();
        ctx.moveTo(left + 7, topY);
        ctx.lineTo(left + w, topY);
        ctx.lineTo(left + w - 7, topY + h);
        ctx.lineTo(left, topY + h);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, left + w / 2, topY + h / 2 + 1);
        return [left, left + w, topY, topY + h];
      };

      // La meta: el próximo rango, con su color
      if (near) {
        const gy = mapY(goal.y);
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = goal.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(padL, gy);
        ctx.lineTo(width - 4, gy);
        ctx.stroke();
        if (at.length === 1) {
          // Con una sola sesión: el camino hasta la meta
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.moveTo(at[0].cx, at[0].cy);
          ctx.lineTo(width - padR - 6, gy);
          ctx.stroke();
        }
        ctx.restore();
        ctx.font = `700 15px ${FONT}`;
        ctx.fillStyle = goal.color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(goal.label, padL + 6, gy - 5);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(num(goal.y), padL - 9, gy);
        if (at.length === 1) {
          hex(width - padR - 6, gy, 9);
          ctx.fillStyle = goal.color;
          ctx.fill();
        }
      }

      if (at.length > 1) {
        const path = () => {
          ctx.beginPath();
          at.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.cx, p.cy));
        };
        ctx.save();
        path();
        ctx.lineTo(at[at.length - 1].cx, base);
        ctx.lineTo(at[0].cx, base);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, Math.min(...at.map((p) => p.cy)), 0, base);
        grad.addColorStop(0, pal.fillTop);
        grad.addColorStop(1, pal.fillBot);
        ctx.fillStyle = grad;
        ctx.fill();
        // Rayas inclinadas, el mismo corte de las franjas y las barras
        ctx.clip();
        ctx.strokeStyle = pal.stripe;
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let x = -height; x < width + height; x += 15) {
          ctx.moveTo(x, base);
          ctx.lineTo(x + innerH * 0.45, padT);
        }
        ctx.stroke();
        ctx.restore();

        path();
        ctx.strokeStyle = pal.line;
        ctx.lineWidth = 4;
        ctx.lineJoin = 'miter';
        ctx.lineCap = 'butt';
        ctx.stroke();
      }

      // Fechas: la de cada punto, mientras quepan
      const active = activeIdx >= 0 && activeIdx < at.length ? activeIdx : at.length - 1;
      ctx.font = `600 14px ${FONT}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';
      const room = (list, i, gap) => list.every((j) => Math.abs(at[j].cx - at[i].cx) >= gap);
      const order = [active, at.length - 1, 0, ...at.map((_, i) => i)];     // primero las que no pueden faltar
      const dated = [];
      order.forEach((i) => { if (!dated.includes(i) && room(dated, i, 25)) dated.push(i); });
      let month = '';
      dated.sort((p, q) => p - q).forEach((i) => {
        ctx.fillStyle = i === active ? pal.dot : pal.text;
        const d = new Date(at[i].ts);
        const x = Math.min(width - 13, at[i].cx);
        ctx.font = `700 16px ${FONT}`;
        ctx.fillText(String(d.getDate()), x, base + 8);
        // El mes, solo cuando cambia
        const name = MONTHS[d.getMonth()];
        if (name !== month) {
          month = name;
          ctx.fillStyle = pal.text;
          ctx.font = `600 13px ${FONT}`;
          ctx.fillText(name, x, base + 26);
        }
      });

      // Puntos: hexágonos, como los rangos. El récord va en dorado y más grande
      const act = activeIdx >= 0 && activeIdx < at.length ? at[activeIdx] : null;
      if (act) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(act.cx, act.cy);
        ctx.lineTo(act.cx, base);
        ctx.stroke();
      }
      const prIdx = showPr && hi > 0 ? values.lastIndexOf(hi) : -1;
      at.forEach((p, i) => {
        const r = i === activeIdx ? 9 : i === prIdx ? 8 : at.length > 26 ? 3.5 : 5.5;
        hex(p.cx, p.cy, r + 2.5);
        ctx.fillStyle = pal.halo;
        ctx.fill();
        hex(p.cx, p.cy, r);
        ctx.fillStyle = i === prIdx ? pal.pr : pal.dot;
        ctx.fill();
      });
      // El valor de cada punto; en los valles va abajo para que la línea no lo tape
      const box = act ? tag(act.cx, act.cy, `${num(act.y)}${unit}`, act.idx === prIdx ? pal.pr : pal.dot, '#14161a') : null;
      const valued = act ? [act.idx] : [];
      ctx.font = `700 16px ${FONT}`;
      ctx.textAlign = 'center';
      [prIdx, at.length - 1, 0, ...at.map((_, i) => i)].forEach((i) => {
        if (i < 0 || valued.includes(i) || !room(valued, i, 30)) return;
        const p = at[i];
        const text = num(p.y);
        const w = ctx.measureText(text).width / 2 + 3;
        const valley = (i === 0 || at[i - 1].cy < p.cy) && (i === at.length - 1 || at[i + 1].cy < p.cy) && base - p.cy > 34;
        const y = valley ? p.cy + 22 : p.cy - 21;
        if (box && p.cx + w > box[0] && p.cx - w < box[1] && y + 8 > box[2] && y - 8 < box[3]) return;
        valued.push(i);
        ctx.fillStyle = i === prIdx ? pal.pr : '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(11, 12, 14, 0.75)';
        ctx.lineJoin = 'round';
        ctx.strokeText(text, p.cx, y);
        ctx.fillText(text, p.cx, y);
      });
    }

    function pickNearest(clientX, notifyChange = true) {
      if (!layoutCoords.length) return;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < layoutCoords.length; i++) {
        const d = Math.abs(layoutCoords[i].cx - x);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      const changed = bestIdx !== activeIdx;
      activeIdx = bestIdx;
      draw();
      if (onSelectPoint) {
        onSelectPoint(layoutCoords[bestIdx], changed && notifyChange);
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      pointerActive = true;
      pickNearest(e.clientX, true);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!pointerActive && e.pointerType === 'touch') return;
      if (!pointerActive && e.pointerType !== 'mouse') return;
      if (pointerActive) {
        pickNearest(e.clientX, true);
      }
    });

    const endPointer = () => {
      pointerActive = false;
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('pointerleave', endPointer);

    return {
      setData(data) {
        currentData = data;
        activeIdx = data && data.points && data.points.length ? data.points.length - 1 : -1;
        draw();
        if (onSelectPoint && activeIdx >= 0) {
          onSelectPoint(layoutCoords[activeIdx], false);
        }
      },
      redraw() {
        draw();
      }
    };
  }

  global.WTChart = { createProgressChart };
})(window);
