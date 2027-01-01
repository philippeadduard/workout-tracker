'use strict';

/**
 * Salud: el sueño de anoche, los pasos y el peso de hoy, y lo demás que mide el reloj (vitals.js). La evolución de todo eso va en Progreso, Salud.
 * El sueño entra solo por Health Connect (health.js) o a mano. Una noche por día: el día en que despiertas.
 * Sin rachas ni notas: solo cuánto dormiste, contra lo recomendado para tu edad.
 */

let sleepLog = [];           // [{ id, fecha, start, end, min, nap, deep, rem, light, hc, app, createdAt }]; hc: llegó sola
let editingSleep = null;     // la noche abierta en la hoja, o null si es nueva

const SLEEP_MIN = 60000;
const sleepOf = (iso) => sleepLog.find((e) => e.fecha === iso) || null;
const sleepTotal = (e) => e.min + (e.nap || 0);
const saveSleepLog = () => window.WTDB.setSetting('sleep_log', sleepLog);

/** Horas recomendadas al día según la edad (CDC; de 18 a 64, National Sleep Foundation). */
function sleepIdeal() {
  const age = currentAge() || 30;
  return age < 13 ? [9, 12] : age < 18 ? [8, 10] : age < 65 ? [7, 9] : [7, 8];
}

/** 452 → "<b>7</b> h <b>32</b> min" */
function sleepBig(min) {
  const m = Math.round(min);
  return `<b>${Math.floor(m / 60)}</b> h${m % 60 ? ` <b>${m % 60}</b> min` : ''}`;
}
const sleepText = (min) => spanText(min * SLEEP_MIN);

/** Hora típica de una lista de horas. Se cuenta desde el mediodía: así 23:50 y 00:10 dan medianoche. */
function usualClock(list) {
  if (!list.length) return '—';
  const fromNoon = list.map((ts) => { const d = new Date(ts); return (d.getHours() * 60 + d.getMinutes() + 720) % 1440; });
  const m = (Math.round(fromNoon.reduce((a, b) => a + b, 0) / list.length / 5) * 5 + 720) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Guardado o de un respaldo: una noche por día, y lo que no se entiende se bota. */
function readSleepLog(list) {
  const days = new Map();
  const mins = (v) => (Number(v) > 0 ? Math.round(Number(v)) : 0);
  for (const e of Array.isArray(list) ? list : []) {
    if (!e || typeof e !== 'object') continue;
    const fecha = normalizeDate(e.fecha);
    const start = Number(e.start);
    const end = Number(e.end);
    const min = mins(e.min);
    if (!fecha || !(end > start) || !min || min > 1440) continue;
    days.set(fecha, { id: String(e.id || uid()), fecha, start, end, min, nap: mins(e.nap), deep: mins(e.deep), rem: mins(e.rem), light: mins(e.light), hc: Boolean(e.hc), app: String(e.app || ''), createdAt: Number(e.createdAt) || end });
  }
  return [...days.values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/**
 * Lo que llega de Health Connect: sesiones { s, e, aw, de, re, li, app } en milisegundos.
 * Si dos apps anotaron la misma noche se usa la más larga. Los trozos con menos de 2 horas entre medio son una
 * misma noche; lo demás del día es siesta. No pisa lo que anotaste a mano. Devuelve true si algo cambió.
 */
async function takeSleep(list) {
  const valid = list.filter((r) => Number.isFinite(r.s) && r.e - r.s >= 15 * SLEEP_MIN && r.e - r.s <= 20 * 60 * SLEEP_MIN).sort((a, b) => (b.e - b.s) - (a.e - a.s));
  const kept = [];
  for (const r of valid) if (!kept.some((k) => r.s < k.e && k.s < r.e)) kept.push(r);
  kept.sort((a, b) => a.s - b.s);
  const nights = [];
  for (const r of kept) {
    const last = nights.at(-1);
    const part = { s: r.s, e: r.e, ms: r.e - r.s - (r.aw || 0), de: r.de || 0, re: r.re || 0, li: r.li || 0, app: r.app || '' };
    if (last && r.s - last.e < 120 * SLEEP_MIN) Object.assign(last, { e: r.e, ms: last.ms + part.ms, de: last.de + part.de, re: last.re + part.re, li: last.li + part.li });
    else nights.push(part);
  }
  const days = new Map();
  for (const n of nights) {
    if (n.ms <= 0) continue;
    const fecha = localISOFromTs(n.e);
    days.set(fecha, [...(days.get(fecha) || []), n]);
  }
  let changed = false;
  for (const [fecha, parts] of days) {
    const was = sleepOf(fecha);
    if ((was && !was.hc) || health.skipSleep.includes(fecha)) continue;
    const main = parts.reduce((a, b) => (b.ms > a.ms ? b : a));
    const m = (ms) => Math.round(ms / SLEEP_MIN);
    const e = { fecha, start: main.s, end: main.e, min: m(main.ms), nap: m(parts.reduce((a, b) => a + b.ms, 0) - main.ms), deep: m(main.de), rem: m(main.re), light: m(main.li), hc: true, app: main.app };
    if (was && Object.keys(e).every((k) => was[k] === e[k])) continue;
    if (was) Object.assign(was, e);
    else sleepLog.push({ id: uid(), createdAt: Date.now(), ...e });
    changed = true;
  }
  if (!changed) return false;
  sleepLog.sort((a, b) => b.fecha.localeCompare(a.fecha));
  await saveSleepLog();
  return true;
}

// =====================================================================
// ANOTAR UNA NOCHE
// =====================================================================

/** Las dos horas de la hoja, en fechas: te dormiste el día anterior si la hora es más tarde que la de despertar. */
function readSleepForm() {
  const v = (id) => document.getElementById(id).value;
  const fecha = normalizeDate(v('sleepFecha'));
  if (!fecha || !/^\d\d:\d\d/.test(v('sleepFrom')) || !/^\d\d:\d\d/.test(v('sleepTo'))) return null;
  const at = (iso, hhmm) => new Date(`${iso}T${hhmm.slice(0, 5)}:00`).getTime();
  const end = at(fecha, v('sleepTo'));
  const start = at(v('sleepFrom') >= v('sleepTo') ? shiftISO(fecha, -1) : fecha, v('sleepFrom'));
  return { fecha, start, end, min: Math.round((end - start) / SLEEP_MIN) };
}

function syncSleepForm() {
  const f = readSleepForm();
  document.getElementById('sleepFormTotal').innerHTML = f ? sleepBig(f.min) : '—';
  // El reloj descuenta lo que estuviste despierto; a mano cuenta todo el rato
  const e = editingSleep;
  const same = f && e && e.hc && f.min !== e.min && clockText(e.start) === clockText(f.start) && clockText(e.end) === clockText(f.end);
  document.getElementById('sleepFormNote').textContent = same ? `De ese rato, tu reloj contó ${sleepText(e.min)} de sueño.` : '';
}

function openSleepEntry(iso = todayISO()) {
  const e = sleepOf(iso);
  editingSleep = e;
  // Sin datos propone tus horas de siempre, para solo ajustar
  const recent = sleepLog.slice(0, 14);
  const usual = (key, def) => (recent.length ? usualClock(recent.map((x) => x[key])) : def);
  document.getElementById('sleepEntryTitle').textContent = e ? 'Corregir noche' : 'Anotar sueño';
  document.getElementById('sleepFecha').value = iso;
  document.getElementById('sleepFecha').max = todayISO();
  document.getElementById('sleepFrom').value = e ? clockText(e.start) : usual('start', '23:30');
  document.getElementById('sleepTo').value = e ? clockText(e.end) : usual('end', '07:30');
  document.getElementById('btnDeleteSleep').classList.toggle('hidden', !e);
  syncSleepForm();
  openOverlay('sheetSleep');
}

async function saveSleepEntry() {
  const f = readSleepForm();
  if (!f) return showToast('Revisa el día y las horas', 'error');
  if (f.fecha > todayISO() || f.end > Date.now() + 5 * SLEEP_MIN) return showToast('Esa noche aún no termina', 'error');
  if (f.min > 18 * 60) return showToast('Revisa las horas: son más de 18', 'error');
  const was = sleepOf(f.fecha);
  // Sin cambios en las horas, lo que llegó del reloj queda como está
  if (!was || clockText(was.start) !== clockText(f.start) || clockText(was.end) !== clockText(f.end)) {
    sleepLog = readSleepLog([...sleepLog.filter((e) => e !== was), { ...f, id: was ? was.id : uid(), nap: was ? was.nap : 0, createdAt: Date.now() }]);
    await saveSleepLog();
  }
  closeOverlay('sheetSleep');
  haptic('success');
  showToast('Sueño guardado');
  refreshAllViews();
}

function deleteSleepEntry() {
  const e = editingSleep;
  if (!e) return;
  openConfirm('Eliminar noche', 'Se borrará el sueño de este día.', 'Eliminar', async () => {
    // Si vino del reloj, ese día no vuelve a entrar
    if (e.hc) {
      health.skipSleep = [...health.skipSleep, e.fecha].slice(-60);
      await saveHealth();
    }
    sleepLog = sleepLog.filter((x) => x !== e);
    await saveSleepLog();
    closeOverlay('sheetSleep');
    showToast('Noche eliminada', 'error');
    refreshAllViews();
  });
}

// =====================================================================
// SALUD
// =====================================================================

/** Lo que falta para que el sueño llegue solo: un botón, una pista o nada. */
function sleepLinkHtml() {
  const st = sleepStatus();
  if (st === 'no') return '';
  if (!health.on || st === 'ask') return '<button type="button" class="mc-btn link" data-sleep-link>Traerlo de mi reloj</button>';
  if (health.at && !sleepLog.some((e) => e.hc)) return '<p class="caption sl-hint">Aún no llega tu sueño: en Samsung Health entra a Ajustes, Health Connect, y deja activado Sueño.</p>';
  return '';
}

/** El mismo botón para anotar en todos los bloques vacíos. */
const addBtn = (label = 'Anotar') => `<i class="add-btn">${PLUS_ICON}${label}</i>`;

/** Título de un bloque de Salud, con su icono: el color dice de qué es (violeta sueño, turquesa pasos, coral peso, fucsia pulso, azul oxígeno, lima energía). */
const healthHead = (cls, icon, name, side = '') => {
  const svg = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EMBLEM_ICONS[icon]}</svg>`;
  return `<div class="hl-head ${cls}">${icon === 'pasos' ? `<span class="feet">${svg}${svg}</span>` : svg}<h2>${name}</h2>${side}</div>`;
};

const STAGES = [['deep', 'Profundo'], ['rem', 'REM'], ['light', 'Ligero']];

/** Anoche: un solo número grande y una celda por hora, pintada con las etapas; la parte marcada es la recomendada. */
function sleepHeroHtml() {
  const e = sleepOf(todayISO());
  const [low, high] = sleepIdeal();
  const acts = (e ? '' : `<button type="button" class="mc-btn add" data-sleep-add>${PLUS_ICON}Anotar</button>`) + sleepLinkHtml();
  const total = e ? sleepTotal(e) : 0;
  const staged = e ? e.deep + e.rem + e.light : 0;
  return `<section class="hero sl-hero" aria-label="Sueño de anoche">
    ${healthHead('sleep', 'luna', 'Sueño', `<span>anoche</span>${e ? '<button type="button" class="btn-text small" data-sleep-add>Corregir</button>' : ''}`)}
    ${e ? tideHtml() : ''}
    ${e ? `<p class="fd-big sl-big">${sleepBig(total)}</p>` : '<p class="caption sl-none">Anota a qué hora te dormiste y a qué hora despertaste.</p>'}
    <div class="cells" style="--n:${high}"><i class="mz" style="left:${(low / high) * 100}%"></i><i class="sl-fill" style="width:${Math.min(100, (total / 60 / high) * 100)}%">${staged ? STAGES.map(([k]) => `<em class="${k}" style="flex:${e[k]}"></em>`).join('') : ''}</i></div>
    <p class="hero-foot"><span>${e ? `De ${clockText(e.start)} a ${clockText(e.end)}${e.nap ? `, y ${sleepText(e.nap)} de siesta` : ''}` : ''}</span><span class="z">Ideal ${low} a ${high} h</span></p>
    ${staged ? `<div class="sl-stages">${STAGES.map(([k, name]) => `<p class="${k}"><span>${name}</span><b>${sleepText(e[k])}</b></p>`).join('')}</div>` : ''}
    ${acts ? `<div class="sl-acts">${acts}</div>` : ''}
  </section>`;
}

/** Pasos y peso de hoy, en placas: los pasos con tus últimos 7 días y el peso con lo que llevas de tu meta. */
function todayPlatesHtml() {
  const today = todayISO();
  const link = healthStatus() !== 'no';
  const days = Array.from({ length: 7 }, (_, i) => health.steps[shiftISO(today, i - 6)] || 0);
  const past = days.slice(0, 6).filter(Boolean);
  const top = Math.max(1, ...days);
  const stepsPlate = !link ? ''
    : healthReady() ? `<button type="button" class="plate hl steps" data-go-steps>${healthHead('steps', 'pasos', 'Pasos')}<p><b>${fmtInt(days[6])}</b></p>
        <div class="hl-mini" aria-hidden="true">${days.map((n) => `<i style="height:${n ? Math.max(8, Math.round((n / top) * 100)) : 0}%"></i>`).join('')}</div><small>${past.length ? `Promedio ${fmtInt(past.reduce((a, n) => a + n, 0) / past.length)}` : 'Aún sin promedio'}</small></button>`
      : `<button type="button" class="plate hl steps add" data-health-link>${healthHead('steps', 'pasos', 'Pasos')}<small>Llegan solos desde tu teléfono.</small>${addBtn('Conectar')}</button>`;
  const w = latestWith('peso');
  const wide = link ? '' : ' wide';
  const goal = w && weightTrack(w.peso);
  const when = w && formatDateFriendly(w.fecha);
  const weight = w ? `<button type="button" class="plate hl weight${wide}" data-weigh>${healthHead('weight', 'balanza', 'Peso', '<i class="go">Anotar</i>')}<p><b>${formatKg(w.peso)}</b> kg</p>
      ${goal ? `<div class="xp-bar cells"><i style="width:${goal.pct}%"></i></div>` : ''}<small>${goal ? `${when}, meta ${formatKg(goal.target)}` : when}</small></button>`
    : `<button type="button" class="plate hl weight add${wide}" data-weigh>${healthHead('weight', 'balanza', 'Peso')}<small>Con él se calculan tu meta y tus rangos.</small>${addBtn()}</button>`;
  return `<div class="plates">${stepsPlate}${weight}</div>`;
}

/** Barras de sueño en horas, con la franja recomendada detrás. cols: [{ min, label, now, attr, aria }] */
function sleepBarsHtml(cols) {
  const [low, high] = sleepIdeal();
  const max = Math.max(high * 60, ...cols.map((c) => c.min));
  const tag = cols[0].attr ? 'button type="button"' : 'div';
  return `<div class="st-bars sl-bars" style="--cols:${cols.length};--low:${low * 60 / max};--high:${high * 60 / max}">${cols.map((c) => `<${tag} class="${c.now ? 'now' : ''}" ${c.attr || ''}><b>${c.min ? fmt1(c.min / 60) : ''}</b><i><em style="height:${c.min ? Math.max(4, Math.round((c.min / max) * 100)) : 0}%"></em></i><span>${c.label}</span></${tag.split(' ')[0]}>`).join('')}</div>`;
}

const sleepAvg = (list) => (list.length ? list.reduce((a, e) => a + sleepTotal(e), 0) / list.length : 0);
const sleepFactsHtml = (list) => `<div class="hl-facts">${[['Promedio', sleepText(sleepAvg(list))], ['Te duermes', usualClock(list.map((e) => e.start))], ['Despiertas', usualClock(list.map((e) => e.end))]].map(([name, v]) => `<p><span>${name}</span><b>${v}</b></p>`).join('')}</div>`;

/** Los últimos 7 días. Tocar uno abre esa noche. */
function sleepWeekHtml() {
  const today = todayISO();
  const days = Array.from({ length: 7 }, (_, i) => shiftISO(today, i - 6));
  const list = days.map(sleepOf).filter(Boolean);
  if (!list.length) return '';
  return `<section class="pb hl-block" aria-label="Sueño de los últimos 7 días">${healthHead('sleep', 'luna', 'Tu semana', '<span>de sueño</span><button type="button" class="btn-text small" data-go-sleep>Ver evolución</button>')}
    ${sleepBarsHtml(days.map((d) => {
      const e = sleepOf(d);
      return { min: e ? sleepTotal(e) : 0, label: DAY_LETTERS[(parseISODate(d).getDay() + 6) % 7], now: d === today, attr: `data-sleep-day="${d}" aria-label="${weekdayOf(d)}, ${e ? sleepText(sleepTotal(e)) : 'sin datos'}"` };
    }))}
    ${sleepFactsHtml(list)}</section>`;
}

function renderSalud() {
  const box = document.getElementById('saludMain');
  const nums = () => [...box.querySelectorAll('.sl-big b, .plate.steps:not(.add) p b, .plate.weight:not(.add) p b')];
  const width = () => box.querySelector('.sl-fill')?.style.width;
  const was = nums().map((el) => Number(el.textContent.replace(/\./g, '').replace(',', '.')) || 0);
  const wasWidth = width();
  box.innerHTML = sleepHeroHtml() + todayPlatesHtml() + vitalsHtml() + sleepWeekHtml();
  // Al anotar algo, avanza desde donde estaba
  if (!wasWidth || activeTab !== 'salud') return;
  if (width() !== wasWidth) growBar(box.querySelector('.sl-fill'), wasWidth);
  if (nums().length === was.length) nums().forEach((el, i) => countUp(el, was[i]));
}

// =====================================================================
// PROGRESO, SALUD
// =====================================================================

/** Promedio de sueño por semana, las últimas ocho. */
function renderSleepProgress() {
  const el = document.getElementById('bodySleep');
  const today = todayISO();
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const to = shiftISO(today, (i - 7) * 7);
    const list = sleepLog.filter((e) => e.fecha <= to && e.fecha > shiftISO(to, -7));
    return { to, avg: sleepAvg(list) };
  });
  const month = sleepLog.filter((e) => e.fecha > shiftISO(today, -30) && e.fecha <= today);
  if (!weeks.some((w) => w.avg)) { el.innerHTML = ''; return; }
  el.innerHTML = `<section class="pb hl-block" aria-label="Sueño por semana">${healthHead('sleep', 'luna', 'Sueño', '<span>por semana</span>')}
    ${sleepBarsHtml(weeks.map((w, i) => ({ min: w.avg, label: i === 7 ? 'Ahora' : i % 2 ? formatDateShort(w.to) : '', now: i === 7 })))}
    ${month.length ? `${sleepFactsHtml(month)}<p class="caption">En los últimos 30 días.</p>` : ''}</section>`;
}

/** Progreso, Salud, con un bloque a la vista. */
function goHealthProgress(id) {
  switchTab('cuerpo');
  setTimeout(() => document.getElementById(id).scrollIntoView({ behavior: calmMotion() ? 'auto' : 'smooth', block: 'start' }), 120);
}

function initSleep(initSettings) {
  sleepLog = readSleepLog(initSettings.sleep_log);
  const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);
  on('saludMain', 'click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    haptic('tick');
    if ('sleepAdd' in d) openSleepEntry();
    else if (d.sleepDay) openSleepEntry(d.sleepDay);
    else if ('sleepLink' in d) connectHealth({ more: true });
    else if ('healthLink' in d) connectHealth();
    else if ('vitalsLink' in d) connectHealth({ more: true });
    else if ('vitalsApp' in d) { healthTried = 0; healthBridge().bodyOpen(); }
    else if ('muscle' in d) openMuscleEntry();
    else if ('goBody' in d) goHealthProgress('bodyComp');
    else if ('weigh' in d) openBodyEntry(null);
    else if ('goSteps' in d) goHealthProgress('bodySteps');
    else if ('goSleep' in d) goHealthProgress('bodySleep');
  });
  for (const id of ['sleepFrom', 'sleepTo']) on(id, 'input', syncSleepForm);
  on('sleepFecha', 'change', (e) => { if (normalizeDate(e.target.value)) { const iso = normalizeDate(e.target.value); closeOverlay('sheetSleep'); openSleepEntry(iso > todayISO() ? todayISO() : iso); } });
  on('btnSaveSleep', 'click', saveSleepEntry);
  on('btnDeleteSleep', 'click', deleteSleepEntry);
}
