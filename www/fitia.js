'use strict';

/**
 * Para quien se está cambiando desde Fitia: una captura de su resumen del día llena calorías y macros.
 * Viene apagado (Perfil, Respaldo). Usa el mismo lector que las etiquetas: todo pasa en el teléfono.
 * El día queda como un solo registro con meal 'fitia'; traerlo de nuevo lo reemplaza.
 */

let fitiaOn = false;
let fitiaJob = 0;            // si se cierra la hoja mientras lee, el resultado se bota

const FITIA_FIELDS = { kcal: 'fitiaKcal', p: 'fitiaP', c: 'fitiaC', f: 'fitiaF' };
const FITIA_MAX = { kcal: 15000, p: 1000, c: 2000, f: 1000 };
const fitiaEntry = (iso) => foodLog.find((e) => e.fecha === iso && e.meal === 'fitia') || null;

/** "1,803" y "1.803" son mil ochocientos tres; "45,5" es cuarenta y cinco y medio. */
function fitiaNumber(text) {
  const t = text.replace(/[oO]/g, '0').replace(/\s/g, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) return Number(t.replace(/[.,]/g, ''));
  return /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : null;
}

/** Cajas de texto → { kcal, p, c, f, day }. Cada "45 / 133 g" es del título que tiene justo encima. */
function parseFitia(boxes) {
  const list = boxes.map(({ t, b }) => {
    const xs = b.map((q) => q[0]);
    const ys = b.map((q) => q[1]);
    return { t: t.trim(), x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, h: Math.max(...ys) - Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) };
  });
  const titles = { kcal: /^kcal\b/i, p: /^prote/i, c: /^carb/i, f: /^gras/i };
  const pairs = list.map((q) => ({ ...q, m: q.t.match(/^([\d.,oO ]+?)\s*\/\s*([\d.,oO ]+?)\s*g?$/) })).filter((q) => q.m);
  const out = {};
  for (const [k, re] of Object.entries(titles)) {
    for (const title of list.filter((q) => re.test(q.t))) {
      const under = pairs.filter((q) => q.y > title.y && q.y - title.y < q.h * 2.2 && Math.abs(q.x - title.x) < Math.max(q.w, title.w) * 0.6)
        .sort((a, b) => a.y - b.y)[0];
      const n = under && fitiaNumber(under.m[1]);
      if (n !== null && n !== undefined && n <= FITIA_MAX[k]) { out[k] = n; break; }
    }
  }
  const day = list.filter((q) => /^(hoy|ayer|ma[ñn]ana)\b/i.test(q.t)).sort((a, b) => a.y - b.y)[0];
  if (day) out.day = /^h/i.test(day.t) ? 0 : /^a/i.test(day.t) ? -1 : 1;
  return out;
}

/** El día de la captura: "Ayer" se cuenta desde cuando se sacó, no desde hoy. */
function fitiaDate(read, file) {
  if (read.day === undefined) return null;
  const taken = file && file.lastModified ? isoOf(new Date(file.lastModified)) : todayISO();
  const base = taken <= todayISO() && taken >= shiftISO(todayISO(), -60) ? taken : todayISO();
  return shiftISO(base, read.day);
}

/** Bloque sobre las comidas: solo si está encendido o si ese día ya se trajo. */
function fitiaBlockHtml(iso) {
  const e = fitiaEntry(iso);
  if (!e && (!fitiaOn || iso > todayISO())) return '';
  return `<article class="mc fitia${e ? '' : ' empty'}">
    <button type="button" class="mc-head" data-fitia><b class="mc-name">Fitia</b><span class="mc-kcal"><b>${fmtInt(e ? e.kcal : 0)}</b> kcal</span></button>
    ${e ? `<p class="mc-macros">${MACROS.map(([cls, name, k]) => `<span class="${cls}"><i><b>${fmtInt(e[k])}</b>${name}</i></span>`).join('')}</p>` : ''}
    <div class="mc-acts"><button type="button" class="mc-btn add" data-fitia${e ? '' : '="foto"'}>${e ? 'Cambiar' : 'Traer el día con una captura'}</button></div>
  </article>`;
}

function setFitiaStatus(text, kind = '') {
  const el = document.getElementById('fitiaStatus');
  el.textContent = text;
  el.className = `label-status ${kind}${text ? '' : ' hidden'}`;
}

function fillFitia(values) {
  Object.entries(FITIA_FIELDS).forEach(([k, id]) => { document.getElementById(id).value = values[k] === undefined ? '' : formatKg(values[k]); });
}

function syncFitiaDay() {
  const iso = document.getElementById('fitiaDate').value;
  const own = sumEntries(dayEntries(iso).filter((e) => e.meal !== 'fitia'));
  const old = fitiaEntry(iso);
  const notes = [old ? `Reemplaza lo que ya trajiste de ese día (${fmtInt(old.kcal)} kcal).` : '', own.kcal ? `Ese día ya tienes ${fmtInt(own.kcal)} kcal anotadas aquí: se van a sumar.` : ''].filter(Boolean);
  document.getElementById('fitiaDayTitle').textContent = iso ? foodDayTitle(iso) : 'Elige el día';
  document.getElementById('fitiaNote').textContent = notes.join(' ');
  document.getElementById('btnFitiaRemove').classList.toggle('hidden', !old);
}

function openFitia(iso) {
  fitiaJob += 1;
  document.getElementById('fitiaDate').value = iso;
  document.getElementById('fitiaDate').max = todayISO();
  fillFitia(fitiaEntry(iso) || {});
  setFitiaStatus('');
  syncFitiaDay();
  openOverlay('sheetFitia');
}

async function useFitiaPhoto(file) {
  if (!overlayStack.includes('sheetFitia')) openFitia(viewDate() > todayISO() ? todayISO() : viewDate());
  fitiaJob += 1;
  const job = fitiaJob;
  const btn = document.getElementById('btnFitiaPhoto');
  btn.disabled = true;
  fillFitia({});
  setFitiaStatus('Leyendo la captura… tarda unos segundos', 'busy');
  const url = URL.createObjectURL(file);
  let read = {};
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // Si a la primera falta un número, se mira de nuevo a otro tamaño
    for (const look of LOOKS.slice().reverse()) {
      read = { ...parseFitia((await readBoxes(img, look, 0)).boxes), ...read };
      if (Object.keys(FITIA_FIELDS).every((k) => read[k] !== undefined)) break;
    }
  } catch (err) {
    console.warn('Captura de Fitia:', err);
  } finally {
    URL.revokeObjectURL(url);
    btn.disabled = false;
  }
  keepReader().catch(() => {});
  if (job !== fitiaJob) return;
  const got = Object.keys(FITIA_FIELDS).filter((k) => read[k] !== undefined);
  if (!got.length) {
    haptic('error');
    setFitiaStatus('No encontré el resumen del día. Saca la captura en Plan, donde salen las calorías y los tres macros.', 'warn');
    return;
  }
  fillFitia(read);
  const iso = fitiaDate(read, file);
  if (iso && iso <= todayISO()) document.getElementById('fitiaDate').value = iso;
  syncFitiaDay();
  haptic('success');
  if (got.length < 4) setFitiaStatus('Faltó leer algún número. Complétalo antes de guardar.', 'warn');
  else setFitiaStatus(iso ? 'Listo. Revisa el día y los números.' : 'Listo. En la captura no sale qué día es: revísalo antes de guardar.', iso ? 'ok' : 'warn');
}

async function saveFitia() {
  const iso = document.getElementById('fitiaDate').value;
  if (!/^\d{4}-\d\d-\d\d$/.test(iso) || iso > todayISO()) return showToast('Revisa el día', 'error');
  const v = {};
  for (const [k, id] of Object.entries(FITIA_FIELDS)) {
    const raw = document.getElementById(id).value.trim();
    v[k] = raw === '' && k !== 'kcal' ? 0 : parseNumberFlexible(raw);
    if (!Number.isFinite(v[k]) || v[k] < 0 || v[k] > FITIA_MAX[k] || (k === 'kcal' && !v[k])) return showToast(k === 'kcal' ? 'Anota las calorías' : 'Revisa los macros', 'error');
  }
  const old = foodLog.filter((e) => e.fecha === iso && e.meal === 'fitia').map((e) => e.id);
  await addEntries([normalizeFoodEntry({ id: uid(), fecha: iso, meal: 'fitia', foodId: '', name: 'Día en Fitia', unit: 'u', amount: 1, portion: { label: 'día', g: 1 }, qty: 1, ...v })]);
  if (old.length) await removeEntries(old);
  closeOverlay('sheetFitia');
  haptic('success');
  showToast(`${foodDayTitle(iso)}: ${fmtInt(v.kcal)} kcal desde Fitia`);
  setFoodDate(iso);
}

function initFitia(initSettings) {
  const el = (id) => document.getElementById(id);
  fitiaOn = initSettings.fitia === true;
  el('toggleFitia').checked = fitiaOn;
  const say = () => { el('pfFitiaSub').textContent = fitiaOn ? 'Encendido, el botón está en Comida' : 'Apagado'; };
  say();
  el('toggleFitia').addEventListener('change', async (e) => {
    fitiaOn = e.target.checked;
    await window.WTDB.setSetting('fitia', fitiaOn);
    say();
    haptic('tick');
    showToast(fitiaOn ? 'Listo: el botón está en Comida' : 'Fitia apagado');
  });
  const pick = () => {
    askOcr().catch(() => {});      // el lector se prepara mientras eliges la captura
    el('inputFitia').click();
  };
  el('foodMeals').addEventListener('click', (e) => {
    const b = e.target.closest('[data-fitia]');
    if (!b) return;
    if (fitiaEntry(viewDate())) openFitia(viewDate());
    else pick();
  });
  el('btnFitiaPhoto').addEventListener('click', pick);
  el('inputFitia').addEventListener('change', () => {
    const [file] = el('inputFitia').files;
    el('inputFitia').value = '';
    if (file) useFitiaPhoto(file);
  });
  el('fitiaDate').addEventListener('change', syncFitiaDay);
  el('btnFitiaSave').addEventListener('click', saveFitia);
  el('btnFitiaRemove').addEventListener('click', async () => {
    const e = fitiaEntry(el('fitiaDate').value);
    if (e) await removeEntries([e.id]);
    closeOverlay('sheetFitia');
    haptic('light');
    showToast('Quitado del diario');
    refreshFood();
  });
  overlayCloseHooks.sheetFitia = () => { fitiaJob += 1; };
}
