'use strict';

/**
 * Foto de la tabla nutricional → números en "Crear alimento".
 * Todo pasa en el teléfono (PP-OCRv6 con ONNX Runtime, en vendor/ocr): la foto no se guarda ni se envía.
 * Solo se llena lo que se confirma: mejor nada que un número falso.
 */

let ocr = null;              // { worker, jobs } mientras se usa; se suelta solo porque ocupa bastante memoria
let ocrIdle = 0;
let ocrJob = 0;

function askOcr(msg = {}, transfer = []) {
  clearTimeout(ocrIdle);
  if (!ocr) {
    const mine = { worker: new Worker('vendor/ocr/lector.js', { type: 'module' }), jobs: new Map() };
    const stop = () => {
      mine.worker.terminate();
      if (ocr === mine) ocr = null;
    };
    const fail = (err) => {
      mine.jobs.forEach((j) => j.reject(err));
      stop();
    };
    mine.worker.onmessage = ({ data }) => {
      if (data.error) return fail(new Error(data.error));
      const job = mine.jobs.get(data.id);
      mine.jobs.delete(data.id);
      if (job) job.resolve(data);
      if (!mine.jobs.size) ocrIdle = setTimeout(stop, 60000);
    };
    mine.worker.onerror = (e) => {
      e.preventDefault();
      fail(new Error(e.message || 'No se pudo cargar el lector'));
    };
    ocr = mine;
  }
  const { worker, jobs } = ocr;
  ocrJob += 1;
  const id = ocrJob;
  return new Promise((resolve, reject) => {
    jobs.set(id, { resolve, reject });
    worker.postMessage({ ...msg, id }, transfer);
  });
}

/** La foto a un tamaño razonable, ya derecha según cómo se tomó. `turn`: cuartos de vuelta. */
function photoPixels(img, side, turn = 0) {
  const k = Math.min(1.5, side / Math.max(img.naturalWidth, img.naturalHeight));
  const iw = Math.max(32, Math.round(img.naturalWidth * k));
  const ih = Math.max(32, Math.round(img.naturalHeight * k));
  const canvas = document.createElement('canvas');
  canvas.width = turn % 2 ? ih : iw;
  canvas.height = turn % 2 ? iw : ih;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((turn * Math.PI) / 2);
  ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

// =====================================================================
// DEL TEXTO A LOS NÚMEROS
// =====================================================================

const LABEL_ROWS = [
  ['fib', /fibra/],
  ['skip', /sat[uv]|satr|trans\b|mono|poli|colest|azucar|sodio|sal\b|calcio|hierro|vitam|lactosa|almidon|poliol|omega|calorias de/],
  ['p', /prot[eo]|roteina/],
  ['c', /carboh|hidrat|h\.? ?de ?c|glucid|\bcarb|disponib|\bdisp\b/],
  ['f', /gras|lipid|\bfat\b/],
  ['kcal', /energ|nergia|calor|kcal/]
];

/**
 * Arma las filas de la tabla con cajas de texto sueltas ({ t, b: 4 esquinas }). La foto puede venir
 * inclinada, en perspectiva o de un envase curvo: se mide la inclinación de cada altura y se endereza.
 */
function boxRows(boxes) {
  const list = boxes.map(({ t, b, s }) => {
    const l = [(b[0][0] + b[3][0]) / 2, (b[0][1] + b[3][1]) / 2];
    const r = [(b[1][0] + b[2][0]) / 2, (b[1][1] + b[2][1]) / 2];
    return { t: t.trim(), s, l, r, w: r[0] - l[0], x: (l[0] + r[0]) / 2, y: (l[1] + r[1]) / 2, h: Math.hypot(b[3][0] - b[0][0], b[3][1] - b[0][1]), k: (r[1] - l[1]) / Math.max(1, r[0] - l[0]) };
  }).filter((o) => o.t && o.w > 0);
  if (!list.length) return [];
  // Inclinación de cada caja = a + b·altura (perspectiva) + c·posición (envase curvo)
  const xs = list.flatMap((o) => [o.l[0], o.r[0]]);
  const ys = list.map((o) => o.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const size = Math.max(1, Math.max(...xs) - Math.min(...xs));
  const long = list.filter((o) => o.w > o.h * 2 && Math.abs(o.k) < 0.5);
  const m = [[1e-6, 0, 0, 0], [0, 0.02, 0, 0], [0, 0, 0.02, 0]];
  const total = long.reduce((acc, o) => acc + o.w ** 2, 0) || 1;
  long.forEach((o) => {
    const v = [1, (o.y - cy) / size, (o.x - cx) / size, o.k];
    for (let i = 0; i < 3; i += 1) for (let j = 0; j < 4; j += 1) m[i][j] += (o.w ** 2 / total) * v[i] * v[j];
  });
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      if (i === j) continue;
      const q = m[j][i] / m[i][i];
      for (let c = i; c < 4; c += 1) m[j][c] -= q * m[i][c];
    }
  }
  const [k0, kb, kc] = m.map((row, i) => row[3] / row[i]);
  const base = (x, y) => {
    const d = x - cx;
    return cy + (y - cy - k0 * d - (kc * d * d) / (2 * size)) / (1 + (kb * d) / size);
  };
  list.forEach((o) => { o.Y = base(o.x, o.y); });
  const rows = [];
  list.sort((p, q) => p.Y - q.Y).forEach((o) => {
    // En la fila cuya última caja de al lado quede a su altura; dos cajas no pueden ocupar el mismo ancho
    const hit = rows.filter((row) => !row.some((q) => Math.min(q.r[0], o.r[0]) - Math.max(q.l[0], o.l[0]) > Math.min(q.w, o.w) * 0.3))
      .map((row) => {
        const n = row.reduce((m, q) => (Math.abs(q.x - o.x) < Math.abs(m.x - o.x) ? q : m));
        return { row, d: Math.abs(n.Y - o.Y) / Math.max(1, Math.min(n.h, o.h)) };
      }).filter((c) => c.d < 0.55).sort((p, q) => p.d - q.d)[0];
    if (hit) hit.row.push(o);
    else rows.push([o]);
  });
  return rows.map((row) => {
    const words = [];
    row.sort((p, q) => p.x - q.x).forEach((o) => {
      // "367 kcal 147 kcal" puede venir en una sola caja: cada palabra con su lugar aproximado
      let at = 0;
      o.t.replace(/(\d)\s*([.,])\s+(\d)/g, '$1$2$3').split(/\s+/).forEach((t) => {
        words.push({ t, s: o.s, x: o.l[0] + (o.w * (at + t.length / 2)) / o.t.length, x0: o.l[0] + (o.w * at) / o.t.length });
        at += t.length + 1;
      });
    });
    return { words, text: foldText(words.map((w) => w.t).join(' ')) };
  });
}

const UNIT_G = '(?:gr?|9|q)';           // la "g" suelta suele leerse como 9 o q
const UNIT_ML = '(?:ml|mi|m1|m|cc)';
const toNum = (t) => Number(t.replace(/[Oo]/g, '0').replace(/[lI]/g, '1').replace(',', '.'));

/** Números de una fila con su posición. `glued`: los valores llevan la unidad pegada ("3,2 g"). */
function rowNumbers(row, isEnergy, glued) {
  const parts = [];
  row.words.forEach((w) => {
    if (/^\(\S{0,5}\)?$/.test(w.t) || /^\S{1,4}\)$/.test(w.t)) return;       // "(g)", leído a veces "(9)"
    const t = w.t.replace(/k[\]Jj1)]/g, 'kj');
    (isEnergy ? t.split(/[/(]/) : [t]).forEach((q, i) => { if (q) parts.push({ t: q, x: w.x + i }); });
  });
  const out = [];
  parts.forEach((w, i) => {
    const raw = w.t.replace(/[|[\]{}“”"']/g, '').replace(/^[(<~]+/, '').replace(/[)*]+$/, '');
    const m = /^([\dOolI]{1,5}(?:[.,][\dOo]{1,3})?)(kcal|cal|kj|mg|gr?|q|ml|%)?[.,;:]?$/i.exec(raw);
    if (!m || !/[\dO]/i.test(m[1]) || /^[lI]+$/.test(m[1])) return;
    const after = parts[i + 1] && !/\d/.test(parts[i + 1].t) ? foldText(parts[i + 1].t).replace(/[^a-z%]/g, '') : '';
    // "0 g" leído "0 9"
    const loneG = glued && !m[2] && /^(9|q|g)$/.test(parts[i + 1]?.t || '');
    const unit = (m[2] || (loneG ? 'g' : '') || (/^(kcal|kj|mg|gr?|q|%)$/.test(after) ? after : '')).toLowerCase();
    if (unit === '%' || unit === 'mg') return;
    let digits = m[1];
    // "3,2 g" leído "3,29": si la tabla escribe la unidad y aquí falta, ese 9 final es la g
    let weak = false;
    if (!isEnergy && glued && !unit) {
      if (/^[06Oo]?[0Oo]$/.test(digits)) {
        weak = digits.length > 1;             // "0g" leído "60": vale cero solo si las calorías lo confirman
        digits = '0';
      } else if (/.9$/.test(digits)) digits = digits.slice(0, -1).replace(/[.,]$/, '');
      else return;
    }
    const v = toNum(digits);
    // Nadie escribe "45,58 g": un segundo decimal en un número grande es algo de al lado
    if (Number.isFinite(v) && !(v >= 10 && Math.abs(v * 10 - Math.round(v * 10)) > 1e-6)) out.push({ v, x: w.x, unit, weak });
  });
  if (!isEnergy) return out;
  const noKj = out.filter((n) => n.unit !== 'kj');
  // Sin la unidad leída: 250 kJ y 60 kcal se reconocen porque uno es 4,184 veces el otro
  return noKj.filter((n) => !(noKj.length > 1 && noKj.some((k) => k !== n && Math.abs(n.v / 4.184 - k.v) <= Math.max(1.5, k.v * 0.03))));
}

const near = (a, b, tol = 0.12, min = 0.6) => Math.abs(a - b) <= Math.max(min, Math.abs(b) * tol);
const LABEL_KEYS = ['kcal', 'p', 'c', 'f'];

/** { basis, grams, kcal, p, c, f, missing, checked } o null si la foto no parece una tabla. */
function parseNutrition(boxes) {
  const rows = boxRows(boxes);
  const all = rows.map((r) => r.text).join('\n');

  // "Porción: 1 taza (200 ml)"
  let grams = null;
  let ml = false;
  const serving = rows.find((r) => /porci|racion/.test(r.text) && !/envase|1000? ?(g|9|q|m|cc)/.test(r.text) && /\d/.test(r.text) && /[a-z]{3}.*\d.*[a-z(]/.test(r.text) && !/^\W*1 ?porci/.test(r.text));
  if (serving) {
    const inside = new RegExp(`\\(\\s*(\\d+(?:[.,]\\d+)?)\\s*(${UNIT_G}|${UNIT_ML})\\b`).exec(serving.text);
    const loose = [...serving.text.matchAll(/(\d+(?:[.,]\d+)?) ?(gr?|ml|cc)\b/g)].at(-1);
    const hit = inside || loose;
    if (hit) {
      grams = toNum(hit[1]);
      ml = /^(m|cc)/.test(hit[2]);
    }
  }

  // Encabezado de las columnas: dónde cae "100 g" y dónde "porción"
  let x100 = null;
  let xPor = null;
  const is100 = (r, i) => {
    const t = foldText(r.words[i].t).replace(/^\W+/, '');
    const next = foldText(r.words[i + 1]?.t || '');
    const m = /^100(?:0?(g|9|q)|(m|cc))/.exec(t) || (/^100$/.test(t) && /^(?:(g|9|q)|(m|cc))/.exec(next));
    return m ? (m[2] ? 'ml' : 'g') : '';
  };
  for (const r of rows) {
    if (x100 !== null) break;
    if (r === serving || LABEL_ROWS.some(([k, re]) => k !== 'skip' && re.test(r.text) && /\d.*\d.*\d.*\d/.test(r.text.replace(/100/, '')))) continue;
    const i = r.words.findIndex((w, j) => is100(r, j));
    if (i < 0) continue;
    x100 = r.words[i].x;
    if (is100(r, i) === 'ml') ml = true;
    const por = r.words.find((w) => /^\W*1?\W?porci|^\W*1?\W?racion/.test(foldText(w.t)));
    if (por) xPor = por.x;
  }

  const unitInLabel = rows.filter((r) => LABEL_ROWS.some(([k, re]) => k !== 'kcal' && re.test(r.text)) && /\(\S{0,4}\)/.test(r.text)).length >= 2;
  const found = {};
  for (const r of rows) {
    const label = foldText(r.words.filter((w) => !/^\W*\d/.test(w.t)).map((w) => w.t).join(' '));
    const kind = LABEL_ROWS.find(([, re]) => re.test(label));
    if (!kind || kind[0] === 'skip' || found[kind[0]]) continue;
    const nums = rowNumbers(r, kind[0] === 'kcal', !unitInLabel);
    if (nums.length) found[kind[0]] = nums;
  }
  const have = LABEL_KEYS.filter((k) => found[k]);
  if (have.length < 2) return null;

  // Dos columnas: dónde cae cada una según las filas que se leyeron completas
  const mid = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
  // Una tercera columna suele ser el % diario: se usan las dos primeras
  const full = have.filter((k) => found[k].length >= 2);
  const twoCols = full.length >= 2 || (x100 !== null && xPor !== null);
  const cols = {};
  let first100 = true;
  if (twoCols) {
    const xa = full.length ? mid(full.map((k) => found[k][0].x)) : Math.min(x100, xPor);
    const xb = full.length ? mid(full.map((k) => found[k][1].x)) : Math.max(x100, xPor);
    // Cuál es cuál lo dice el tamaño de la porción, comparando todas las filas. El encabezado manda solo
    // si no hay porción; si los dos se contradicen, la foto no sirve: cambiar las columnas es el peor error.
    const header = x100 !== null && xPor !== null ? x100 < xPor : null;
    let ratio = null;
    if (grams && Math.abs(grams - 100) > 8) {
      const pairs = full.map((k) => [found[k][0].v, found[k][1].v]).filter(([p, q]) => p >= 1 && q >= 1);
      const off = (list) => list.reduce((acc, [p, q]) => acc + Math.abs(Math.log((q * 100) / (p * grams))), 0) / list.length;
      if (pairs.length) {
        const straight = off(pairs);
        const swapped = off(pairs.map(([p, q]) => [q, p]));
        if (Math.min(straight, swapped) < 0.6 * Math.max(straight, swapped)) ratio = straight < swapped;
      }
    }
    if (header !== null && ratio !== null && header !== ratio) return null;
    if (header === null && ratio === null && !(grams && Math.abs(grams - 100) <= 8)) return null;
    first100 = ratio ?? header ?? true;
    const gap = Math.abs(xb - xa) * 0.45;
    const at = (list, x) => list.filter((n) => Math.abs(n.x - x) <= gap).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0]?.v;
    have.forEach((k) => {
      const a = at(found[k], xa);
      const b = at(found[k], xb);
      cols[k] = first100 ? { main: a, other: b } : { main: b, other: a };
    });
    // La porción también se deduce de las dos columnas, si no se leyó
    if (!(grams > 0)) {
      const ratios = have.filter((k) => cols[k].other > 1 && cols[k].main > 1).map((k) => (cols[k].other / cols[k].main) * 100);
      const m = ratios.length ? mid(ratios) : 0;
      if (ratios.filter((q) => near(q, m, 0.06)).length >= 2) grams = Math.round(m);
    }
  } else have.forEach((k) => { cols[k] = { main: found[k][0].v }; });
  // Con una sola columna es por porción, salvo que la tabla solo hable de 100 g
  const basis100 = twoCols || (x100 !== null && !/cantidad por porci|por porci/.test(all));
  const basis = basis100 ? (ml ? 'ml' : 'g') : 'porcion';

  // Lecturas posibles de cada número: tal cual o con la coma que no se leyó ("3,2" → "32")
  const alts = (v, k) => (v === undefined ? [] : k !== 'kcal' && Number.isInteger(v) && v >= 10 ? [v, v / 10] : [v]);
  const options = {};
  have.forEach((k) => {
    const c = cols[k];
    const list = alts(c.main, k);
    if (twoCols && grams > 0 && c.other !== undefined) {
      const slack = k === 'kcal' ? 3 : 0.16;
      const good = list.filter((m) => alts(c.other, k).some((o) => near(o, (m * grams) / 100, 0.04, slack)));
      if (good.length) c.sure = true;
      options[k] = good;
    } else options[k] = twoCols && grams > 0 ? [] : list;     // con dos columnas, cada dato tiene que calzar en ambas
  });
  // Ningún macro puede aportar más calorías que el total
  const top = options.kcal?.length ? Math.max(...options.kcal) : 0;
  const fits = (k, v) => k === 'kcal' || !top || (k === 'f' ? 9 : 4) * v <= top * 1.15 + 9;
  have.forEach((k) => { options[k] = options[k].filter((v) => fits(k, v)); });
  // Entre las lecturas posibles gana la que calza con las calorías (4, 4 y 9 por gramo)
  const fib = found.fib?.length ? (twoCols ? (first100 ? found.fib[0] : found.fib[1] || found.fib[0]) : found.fib[0]).v : 0;
  const fiber = fib <= 60 ? fib : 0;
  const weakZero = have.some((k) => found[k].some((n) => n.weak));
  const pick = {};
  let checked = false;
  if (LABEL_KEYS.every((k) => options[k]?.length)) {
    let best = null;
    options.kcal.forEach((kcal, i0) => options.p.forEach((p, i1) => options.c.forEach((c, i2) => options.f.forEach((f, i3) => {
      if (basis100 && (p + c + f > 106 || kcal > 905)) return;
      // La fibra suma 2 kcal por gramo si va aparte de los carbohidratos, o resta si viene incluida
      const raw = 4 * p + 4 * c + 9 * f;
      const diff = Math.min(...[0, 2, -2, -4].map((q) => Math.abs(raw + q * fiber - kcal)));
      const cost = diff / Math.max(25, kcal) + 0.05 * (i0 + i1 + i2 + i3);
      if (!best || cost < best.cost) best = { cost, ok: diff <= (weakZero ? Math.max(6, kcal * 0.03) : Math.max(9, kcal * 0.12)), v: { kcal, p, c, f } };
    }))));
    if (best) {
      checked = best.ok;
      if (checked) Object.assign(pick, best.v);
    }
  }
  // Sin esa confirmación solo se propone lo que calza entre columnas o, con una sola, lo que es posible
  if (!checked) {
    have.forEach((k) => {
      const [v] = options[k];
      if (v === undefined || found[k].some((n) => n.weak) || (twoCols && !cols[k].sure) || v > (k === 'kcal' ? 905 : 100)) return;
      // Un entero sin comprobar puede haber perdido la coma (1,9 → 19): se deja para que lo escriba la persona
      if (!twoCols && options[k].length > 1) return;
      pick[k] = v;
    });
  }
  const missing = LABEL_KEYS.filter((k) => pick[k] === undefined);
  if (missing.length > 2) return null;
  return { basis, grams: grams > 0 && grams <= 2000 ? grams : null, ...pick, missing, checked, fiber, hasFiber: Boolean(found.fib?.length) && fib <= 60, has100: x100 !== null, twice: twoCols && have.length === 4 && have.every((k) => cols[k].sure) };
}

const energyFits = (r) => [0, 2, -2, -4].some((q) => Math.abs(4 * r.p + 4 * r.c + 9 * r.f + q * (r.fiber || 0) - r.kcal) <= Math.max(9, r.kcal * 0.12));

/** Junta dos lecturas de la misma foto: lo que falta en una sale de la otra; si se contradicen, queda en blanco. */
function mergeLabels(a, b) {
  if (!a || !b) return a || b;
  const out = { ...a, basis: a.has100 || !b.has100 ? a.basis : b.basis, grams: a.grams && b.grams && a.grams !== b.grams ? null : a.grams || b.grams, has100: a.has100 || b.has100, clash: a.clash || [] };
  LABEL_KEYS.forEach((k) => {
    if (out.clash.includes(k) || b[k] === undefined) return;
    if (a[k] === undefined) out[k] = b[k];
    else if (a[k] !== b[k]) {
      delete out[k];
      out.clash = out.clash.concat(k);
    }
  });
  out.missing = LABEL_KEYS.filter((k) => out[k] === undefined);
  out.checked = !out.missing.length && energyFits(out);
  out.same = !out.missing.length && !out.clash.length && !a.missing.length && !b.missing.length;
  return out;
}

const LOOKS = [{ photo: 1600, zones: 960 }, { photo: 2200, zones: 1280 }];

function readBoxes(img, look, turn) {
  const px = photoPixels(img, look.photo, turn);
  return askOcr({ pixels: px.data.buffer, w: px.width, h: px.height, side: look.zones }, [px.data.buffer]);
}

/** Lee la foto. Una segunda mirada a otro tamaño confirma lo leído: lo que cambie entre las dos queda en blanco. */
async function readLabel(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let turn = 0;
    let first = await readBoxes(img, LOOKS[0], 0);
    if (first.sideways) {
      // Foto de lado: se prueba girada para un lado y, si no sale nada, para el otro
      for (turn of [1, 3]) {
        first = await readBoxes(img, LOOKS[0], turn);
        if (parseNutrition(first.boxes)) break;
      }
    }
    const boxes = [first.boxes];
    let best = parseNutrition(first.boxes);
    // Con dos columnas que calzan entre sí y con las calorías, ya está confirmado tres veces
    if (!best || !best.checked || !best.twice) {
      const second = await readBoxes(img, LOOKS[1], turn);
      boxes.push(second.boxes);
      best = mergeLabels(best, parseNutrition(second.boxes));
    }
    // Solo se llena lo confirmado: por las calorías, o porque las dos miradas leyeron los cuatro números iguales
    return { boxes, result: best && (best.checked || best.same) ? best : null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// =====================================================================
// EN "CREAR ALIMENTO"
// =====================================================================

const LABEL_FIELDS = { kcal: 'foodFormKcal', p: 'foodFormP', c: 'foodFormC', f: 'foodFormF' };
let labelJob = 0;            // si se cierra el formulario mientras lee, el resultado se bota
let labelUrl = '';

function setLabelStatus(text, kind = '') {
  const el = document.getElementById('labelStatus');
  el.textContent = text;
  el.className = `label-status ${kind}${text ? '' : ' hidden'}`;
}

function resetLabel() {
  labelJob += 1;
  if (labelUrl) URL.revokeObjectURL(labelUrl);
  labelUrl = '';
  document.getElementById('labelShot').classList.add('hidden');
  document.querySelector('#labelShot img').removeAttribute('src');
  document.getElementById('btnLabelPhoto').disabled = false;
  document.querySelector('#btnLabelPhoto span').textContent = 'Foto de la tabla nutricional';
  setLabelStatus('');
}

async function useLabelPhoto(file) {
  resetLabel();
  const job = labelJob;
  const btn = document.getElementById('btnLabelPhoto');
  labelUrl = URL.createObjectURL(file);
  document.querySelector('#labelShot img').src = labelUrl;
  document.getElementById('labelShot').classList.remove('hidden');
  btn.disabled = true;
  setLabelStatus('Leyendo la tabla… tarda unos segundos', 'busy');
  let res = null;
  try {
    res = (await readLabel(file)).result;
  } catch (err) {
    console.warn('Foto de la tabla:', err);
  }
  keepReader().catch(() => {});
  if (job !== labelJob) return;
  btn.disabled = false;
  btn.querySelector('span').textContent = 'Sacar otra foto';
  if (!res) {
    haptic('error');
    setLabelStatus('No pude leerla con seguridad, así que no llené nada. Prueba más cerca, de frente y con buena luz, o copia los números de la foto.', 'warn');
    return;
  }
  ff.basis = res.basis;
  Object.entries(LABEL_FIELDS).forEach(([k, id]) => {
    const el = document.getElementById(id);
    el.value = res[k] === undefined ? '' : formatKg(res[k]);
  });
  // La fibra no se puede comprobar con las calorías: se llena solo si lo demás calzó
  document.getElementById('foodFormFib').value = res.checked && res.hasFiber ? formatKg(res.fiber) : '';
  if (res.grams) document.getElementById('foodFormGrams').value = formatKg(res.grams);
  syncFoodForm();
  haptic(res.checked ? 'success' : 'light');
  setLabelStatus(res.checked ? 'Listo. Compara los números con la foto antes de guardar.' : 'Hay números que no calzan entre sí. Revísalos con la foto.', res.checked ? 'ok' : 'warn');
}

function initLabel() {
  const input = document.getElementById('inputLabel');
  document.getElementById('btnLabelPhoto').addEventListener('click', () => {
    askOcr().catch(() => {});      // el lector se prepara mientras se saca la foto
    input.click();
  });
  input.addEventListener('change', () => {
    const [file] = input.files;
    input.value = '';
    if (file) useLabelPhoto(file);
  });
  document.getElementById('labelShot').addEventListener('click', (e) => e.currentTarget.classList.toggle('big'));
}
