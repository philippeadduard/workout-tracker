'use strict';

/**
 * Motor local de gráficos HiDPI en Canvas (100% offline, sin CDN ni lag en 120Hz OLED).
 * Soporta curva suave, degradado inferior, línea PR punteada y scrubbing táctil.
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

  function createProgressChart(canvas, onSelectPoint) {
    let currentData = null;
    let activeIdx = -1;
    let layoutCoords = [];
    let pointerActive = false;

    function getPalette() {
      const isCharcoal = document.documentElement.getAttribute('data-theme') === 'charcoal';
      return {
        bg: isCharcoal ? '#1e2023' : '#0e0f11',
        grid: isCharcoal ? '#2d2f34' : '#1c1d20',
        axis: isCharcoal ? '#3d4046' : '#34363b',
        text: '#76767a',
        line: '#ECEAE4',
        dot: '#ECEAE4',
        pr: '#EDBB2C',
        prLine: 'rgba(237, 187, 44, 0.55)',
        fillTop: 'rgba(236, 234, 228, 0.16)',
        fillBot: 'rgba(236, 234, 228, 0.0)'
      };
    }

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

      const pal = getPalette();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, width, height);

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
      const padL = 44;
      const padR = 16;
      const padT = 22;
      const padB = 34;
      const innerW = width - padL - padR;
      const innerH = height - padT - padB;

      const rawMax = Math.max(...points.map((p) => p.y), 0);
      const rawMin = Math.min(...points.map((p) => p.y), 0);
      let yMax = niceCeiling(rawMax);
      let yMin = rawMin < 0 ? Math.floor(rawMin) : 0;
      let ticks = 4;
      if (currentData.zoom) {
        // Eje ajustado a los datos (p. ej. peso corporal): no parte de 0
        const lo = Math.min(...points.map((p) => p.y));
        const hi = Math.max(...points.map((p) => p.y));
        const span = Math.max(hi - lo, 2);
        const step = niceStep((span * 1.3) / 4);
        yMin = Math.floor((lo - span * 0.15) / step) * step;
        yMax = Math.ceil((hi + span * 0.15) / step) * step;
        ticks = Math.max(2, Math.round((yMax - yMin) / step));
      }
      const ySpan = Math.max(1, yMax - yMin);
      const showPr = !currentData.noPr;

      const minTs = points[0].ts;
      const maxTs = points[points.length - 1].ts;
      const spreadByIndex = currentData.mode === 'todas' || minTs === maxTs;

      const mapX = (p, idx) => {
        if (points.length === 1) return padL + innerW / 2;
        if (spreadByIndex) return padL + (idx / (points.length - 1)) * innerW;
        return padL + ((p.ts - minTs) / (maxTs - minTs)) * innerW;
      };

      const mapY = (val) => {
        const ratio = Math.min(Math.max((val - yMin) / ySpan, 0), 1);
        return padT + innerH - ratio * innerH;
      };

      layoutCoords = points.map((p, idx) => ({
        ...p,
        idx,
        cx: mapX(p, idx),
        cy: mapY(p.y)
      }));

      // Grilla horizontal
      ctx.font = '600 10.5px "Barlow Semi Condensed", Roboto, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= ticks; i++) {
        const val = yMin + (ySpan / ticks) * i;
        const yy = mapY(val);
        ctx.strokeStyle = i === 0 ? pal.axis : pal.grid;
        ctx.lineWidth = i === 0 ? 1.2 : 1;
        ctx.beginPath();
        ctx.moveTo(padL, yy);
        ctx.lineTo(width - padR, yy);
        ctx.stroke();

        ctx.fillStyle = pal.text;
        const label = val >= 1000
          ? `${(val / 1000).toLocaleString('es-CL', { maximumFractionDigits: 1 })}k`
          : val.toLocaleString('es-CL', { maximumFractionDigits: 1 });
        ctx.fillText(label, padL - 8, yy);
      }

      // Línea PR punteada
      const prVal = rawMax;
      if (showPr && prVal > 0 && points.length > 1) {
        const prY = mapY(prVal);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = pal.prLine;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(padL, prY);
        ctx.lineTo(width - padR, prY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = pal.pr;
        ctx.font = '700 9.5px "Barlow Semi Condensed", Roboto, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Récord', width - padR, Math.max(12, prY - 3));
      }

      // Etiquetas eje X sin solapamiento
      const maxLabels = Math.max(3, Math.min(5, Math.floor(innerW / 64)));
      const step = Math.max(1, Math.ceil(layoutCoords.length / maxLabels));
      ctx.fillStyle = pal.text;
      ctx.font = '600 10.5px "Barlow Semi Condensed", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      let lastLabelX = -999;
      layoutCoords.forEach((p, idx) => {
        const isLast = idx === layoutCoords.length - 1;
        const isFirst = idx === 0;
        if (layoutCoords.length === 1 || isFirst || isLast || idx % step === 0) {
          if (p.cx - lastLabelX >= 48 || isLast) {
            if (isLast && p.cx - lastLabelX < 40 && layoutCoords.length > 1) return;
            ctx.fillText(p.shortDate, p.cx, padT + innerH + 10);
            lastLabelX = p.cx;
          }
        }
      });

      // Línea suave + área degradada
      if (layoutCoords.length > 1) {
        const buildPath = () => {
          ctx.beginPath();
          ctx.moveTo(layoutCoords[0].cx, layoutCoords[0].cy);
          for (let i = 1; i < layoutCoords.length; i++) {
            const prev = layoutCoords[i - 1];
            const cur = layoutCoords[i];
            const midX = (prev.cx + cur.cx) / 2;
            ctx.bezierCurveTo(midX, prev.cy, midX, cur.cy, cur.cx, cur.cy);
          }
        };

        buildPath();
        ctx.lineTo(layoutCoords[layoutCoords.length - 1].cx, padT + innerH);
        ctx.lineTo(layoutCoords[0].cx, padT + innerH);
        ctx.closePath();

        const grad = ctx.createLinearGradient(0, padT, 0, padT + innerH);
        grad.addColorStop(0, pal.fillTop);
        grad.addColorStop(1, pal.fillBot);
        ctx.fillStyle = grad;
        ctx.fill();

        buildPath();
        ctx.strokeStyle = pal.line;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Crosshair vertical si hay punto activo
      if (activeIdx >= 0 && activeIdx < layoutCoords.length) {
        const act = layoutCoords[activeIdx];
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(act.cx, padT);
        ctx.lineTo(act.cx, padT + innerH);
        ctx.stroke();
        ctx.restore();
      }

      // Puntos
      layoutCoords.forEach((p, idx) => {
        const isActive = idx === activeIdx;
        const isPr = showPr && p.y === rawMax && rawMax > 0;
        const baseR = layoutCoords.length > 26 ? 2.8 : 4.4;

        if (isActive) {
          ctx.beginPath();
          ctx.arc(p.cx, p.cy, 11, 0, Math.PI * 2);
          ctx.fillStyle = isPr ? 'rgba(237, 187, 44, 0.22)' : 'rgba(236, 234, 228, 0.18)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(p.cx, p.cy, isActive ? 6 : baseR, 0, Math.PI * 2);
        ctx.fillStyle = isPr ? pal.pr : pal.dot;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = pal.bg;
        ctx.stroke();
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
