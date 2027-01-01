'use strict';

/**
 * Lo que mide el reloj aparte del sueño, los pasos y el peso: pulso, oxígeno, temperatura de la piel, energía,
 * presión, actividad y VO2 máx. Solo muestra lo que llega: sin diagnósticos, sin colores de "bien" o "mal" y sin rachas.
 * - Por Health Connect (HealthBridge.java), para todos: pulso, oxígeno y presión. Samsung no comparte ahí lo demás.
 * - Por la app acompañante (BodyBridge.java), solo en el teléfono de él: todo. Lo que trae ella manda.
 * Queda en este teléfono: no va en el respaldo ni se le manda a la IA.
 */

const VITAL_DAYS = 180;      // días guardados; las horas de pulso, solo 30
const PULSE_OK = (v) => v >= 25 && v <= 250;
let vitals = { days: {}, hours: [], last: null, vo2: null, direct: [], at: 0, missing: '' };
// days: { 'AAAA-MM-DD': { lo, hi, rest, ox, oxLo, skin, sys, dia, pt, energy, km, act, kcal, floors, water, basal } }
// hours: [[inicio, mín, máx, promedio]]; direct: lo que trae la app acompañante; missing: 'permiso' o 'version'

const saveVitals = () => window.WTDB.setSetting('vitals', vitals);
const vitalsStatus = () => { try { return healthStatus() === 'no' ? 'no' : healthBridge().vitalsStatus(); } catch { return 'no'; } };

/** El último día, de hoy hacia atrás, que tiene ese dato: { fecha, ...día }. */
function lastVital(key, within = 30) {
  const today = todayISO();
  for (let i = 0; i < within; i++) {
    const fecha = shiftISO(today, -i);
    const d = vitals.days[fecha];
    if (d && Number.isFinite(d[key])) return { fecha, ...d };
  }
  return null;
}

/** Promedio de un dato en los últimos días, sin contar hoy, o null si hay menos de 3. */
function vitalAvg(key, days = 30) {
  const from = shiftISO(todayISO(), -days);
  const list = Object.entries(vitals.days).filter(([f, d]) => f >= from && f < todayISO() && Number.isFinite(d[key])).map(([, d]) => d[key]);
  return list.length >= 3 ? list.reduce((a, b) => a + b, 0) / list.length : null;
}

/** Mínimo, máximo y pulso durmiendo de cada día, desde las horas guardadas. */
function pulseDays() {
  const days = new Map();
  for (const h of vitals.hours) {
    const fecha = localISOFromTs(h[0]);
    days.set(fecha, [...(days.get(fecha) || []), h]);
  }
  const edge = localISOFromTs((vitals.hours[0] || [0])[0]);
  for (const [fecha, list] of days) {
    const d = vitals.days[fecha] || (vitals.days[fecha] = {});
    // El primer día puede venir cortado: no baja lo que ya se sabía
    if (fecha !== edge || !Number.isFinite(d.lo)) { d.lo = Math.min(...list.map((h) => h[1])); d.hi = Math.max(...list.map((h) => h[2])); }
    const night = sleepOf(fecha);
    const asleep = night ? vitals.hours.filter((h) => h[0] >= night.start && h[0] + 3600000 <= night.end) : [];
    if (asleep.length >= 2) d.rest = Math.round(asleep.reduce((a, h) => a + h[3], 0) / asleep.length);
  }
}

/**
 * Lo que llega, igual por los dos caminos: pulse [{t,min,max,avg}] por hora, last {t,v}, oxygen [{t,v,min}],
 * skin [{t,v}], pressure [{t,s,d}], energy [{d,v}], activity [{d,km,min,kcal,floors}], body [{t,agua,basal}], vo2 {t,v}.
 */
async function takeVitals(msg, direct = false) {
  const use = (key) => Array.isArray(msg[key]) && (direct || !vitals.direct.includes(key));
  if (direct) vitals.direct = ['pulse', 'oxygen', 'pressure'].filter((k) => Array.isArray(msg[k]) && msg[k].length);
  const num = (v, lo, hi) => (Number.isFinite(v) && v >= lo && v <= hi ? v : null);
  const day = (fecha) => (normalizeDate(fecha) ? vitals.days[fecha] || (vitals.days[fecha] = {}) : {});
  if (use('pulse')) {
    const hours = new Map(vitals.hours.map((h) => [h[0], h]));
    for (const p of msg.pulse) if (Number.isFinite(p.t) && [p.min, p.max, p.avg].every(PULSE_OK)) hours.set(p.t, [p.t, Math.round(p.min), Math.round(p.max), Math.round(p.avg)]);
    vitals.hours = [...hours.values()].filter((h) => h[0] > Date.now() - 30 * 86400000).sort((a, b) => a[0] - b[0]);
    if (msg.last && PULSE_OK(msg.last.v) && Number.isFinite(msg.last.t)) vitals.last = { t: msg.last.t, v: Math.round(msg.last.v) };
  }
  // Una noche puede venir en varias mediciones: se promedian por el día en que terminan
  for (const [key, field, lo, hi] of [['oxygen', 'ox', 50, 100], ['skin', 'skin', 20, 45]]) {
    if (!use(key)) continue;
    const by = new Map();
    for (const r of msg[key]) if (Number.isFinite(r.t) && num(r.v, lo, hi)) { const f = localISOFromTs(r.t); by.set(f, [...(by.get(f) || []), r]); }
    for (const [f, list] of by) {
      const d = day(f);
      d[field] = round1(list.reduce((a, r) => a + r.v, 0) / list.length);
      if (key === 'oxygen') d.oxLo = Math.round(Math.min(...list.map((r) => num(r.min, lo, hi) || r.v)));
    }
  }
  if (use('pressure')) {
    for (const r of msg.pressure.slice().sort((a, b) => a.t - b.t)) {
      if (Number.isFinite(r.t) && num(r.s, 50, 260) && num(r.d, 30, 180)) Object.assign(day(localISOFromTs(r.t)), { sys: Math.round(r.s), dia: Math.round(r.d), pt: r.t });
    }
  }
  if (Array.isArray(msg.energy)) for (const r of msg.energy) if (num(r.v, 1, 100)) day(r.d).energy = Math.round(r.v);
  if (Array.isArray(msg.activity)) {
    for (const r of msg.activity) {
      for (const [from, to, hi] of [['km', 'km', 300], ['min', 'act', 1440], ['kcal', 'kcal', 15000], ['floors', 'floors', 1000]]) if (num(r[from], 0.01, hi)) day(r.d)[to] = from === 'km' ? round1(r.km) : Math.round(r[from]);
    }
  }
  if (Array.isArray(msg.body)) {
    for (const r of msg.body) {
      if (!Number.isFinite(r.t)) continue;
      if (num(r.agua, 10, 150)) day(localISOFromTs(r.t)).water = round1(r.agua);
      if (num(r.basal, 500, 5000)) day(localISOFromTs(r.t)).basal = Math.round(r.basal);
    }
  }
  if (msg.vo2 && num(msg.vo2.v, 10, 90) && Number.isFinite(msg.vo2.t)) vitals.vo2 = { t: msg.vo2.t, v: round1(msg.vo2.v) };
  pulseDays();
  const from = shiftISO(todayISO(), -VITAL_DAYS);
  vitals.days = Object.fromEntries(Object.entries(vitals.days).filter(([f, d]) => f >= from && Object.keys(d).length));
  if (direct || use('pulse') || use('oxygen') || use('pressure')) vitals.at = Date.now();
  await saveVitals();
}

// =====================================================================
// SALUD
// =====================================================================

const vitalDay = (fecha) => (fecha === todayISO() ? '' : formatDateFriendly(fecha).toLowerCase());
const factsHtml = (list) => `<div class="hl-facts n${list.length}">${list.map(([name, v]) => `<p><span>${name}</span><b>${v}</b></p>`).join('')}</div>`;

/** Lo que falta para que llegue el resto: un botón o nada. */
function vitalsLinkHtml() {
  const btn = (attr, text) => `<button type="button" class="mc-btn vt-link" ${attr}>${text}</button>`;
  if (directOn() && vitals.missing === 'permiso') return btn('data-vitals-app', 'Traer todo lo que mide mi reloj');
  if (directOn() && vitals.missing === 'version') return btn('data-vitals-app', 'Actualizar Workout Admin para ver tu pulso');
  return !directOn() && health.on && vitalsStatus() === 'ask' ? btn('data-vitals-link', 'Traer mi pulso y oxígeno') : '';
}

/** Pulso de hoy: una barra por hora, desde el más bajo al más alto. Las horas de sueño van en violeta. */
function pulseHtml() {
  const today = todayISO();
  const start = parseISODate(today).getTime();
  const hours = Array.from({ length: 24 }, (_, i) => vitals.hours.find((h) => h[0] >= start + i * 3600000 && h[0] < start + (i + 1) * 3600000) || null);
  const last = vitals.last;
  const d = vitals.days[today] || {};
  if (!last || Date.now() - last.t > 7 * 86400000) return '';
  const real = hours.filter(Boolean);
  const lo = real.length ? Math.min(...real.map((h) => h[1])) - 4 : 0;
  const hi = real.length ? Math.max(...real.map((h) => h[2])) + 4 : 1;
  const night = sleepOf(today);
  const min = Math.round((Date.now() - last.t) / 60000);
  const ago = min < 2 ? 'ahora' : min < 60 ? `hace ${min} min` : localISOFromTs(last.t) === today ? `a las ${clockText(last.t)}` : formatDateFriendly(localISOFromTs(last.t)).toLowerCase();
  const facts = [Number.isFinite(d.rest) && ['Durmiendo', d.rest], Number.isFinite(d.lo) && ['Mínimo', d.lo], Number.isFinite(d.hi) && ['Máximo', d.hi]].filter(Boolean);
  return `<section class="pb hl-block heart" style="--beat:${(60 / Math.min(120, Math.max(45, last.v))).toFixed(2)}s" aria-label="Pulso">${healthHead('heart', 'corazon', 'Pulso', `<span>${ago}</span>`)}
    <p class="vt-big"><b>${last.v}</b> lpm${ecgHtml()}</p>
    ${real.length ? `<div class="vt-day" role="img" aria-label="Pulso de hoy por hora, entre ${d.lo} y ${d.hi}">${hours.map((h, i) => `<i>${h ? `<em class="${night && h[0] < night.end && h[0] + 3600000 > night.start ? 'zz' : ''}" style="bottom:${((h[1] - lo) / (hi - lo)) * 100}%;height:${Math.max(5, ((h[2] - h[1]) / (hi - lo)) * 100)}%"></em>` : ''}</i>`).join('')}</div>
    <p class="vt-hours"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>24 h</span></p>` : ''}
    ${facts.length ? factsHtml(facts) : ''}</section>`;
}

/** Los demás datos, una placa cada uno. Lo que no mides no aparece. */
function vitalPlates() {
  const plate = (cls, icon, name, value, unit, small, extra = '') => `<div class="plate hl ${cls}">${healthHead(cls, icon, name)}<p><b>${value}</b>${unit ? ` ${unit}` : ''}</p>${extra}<small>${small}</small></div>`;
  const out = [];
  const join = (...list) => list.filter(Boolean).join(', ') || '&nbsp;';
  const e = lastVital('energy', 2);
  if (e) out.push(plate('energy', 'rayo', 'Energía', e.energy, 'de 100', join(vitalDay(e.fecha) || 'según Samsung'), `<div class="xp-bar cells"><i style="width:${e.energy}%"></i></div>`));
  const o = lastVital('ox');
  if (o) out.push(plate('oxygen', 'gota', 'Oxígeno', Math.round(o.ox), '%', join(vitalDay(o.fecha), o.oxLo && o.oxLo < Math.round(o.ox) && `mínimo ${o.oxLo} %`)));
  const t = lastVital('skin');
  const tAvg = vitalAvg('skin');
  if (t) out.push(plate('oxygen', 'termo', 'Temp. piel', fmt1(t.skin), '°C', join(vitalDay(t.fecha), tAvg ? `promedio ${fmt1(tAvg)}` : 'durmiendo')));
  const p = lastVital('sys', 90);
  if (p) out.push(plate('heart', 'presion', 'Presión', `${p.sys}/${p.dia}`, '', p.fecha === todayISO() ? `hoy a las ${clockText(p.pt)}` : vitalDay(p.fecha)));
  // Impares: la última ocupa todo el ancho
  if (out.length % 2) out[out.length - 1] = out.at(-1).replace('plate hl', 'plate hl wide');
  return out.length ? `<div class="plates">${out.join('')}</div>` : '';
}

/** Lo que te moviste hoy. No cambia tus calorías de comida. */
function activityHtml() {
  const d = vitals.days[todayISO()] || {};
  const facts = [d.km && ['Distancia', `${fmt1(d.km)} km`], d.act && ['Tiempo activo', spanText(d.act * 60000)], d.kcal && ['Calorías activas', fmtInt(d.kcal)], d.floors && ['Pisos', d.floors]].filter(Boolean);
  if (facts.length && vitals.vo2) facts.push(['VO2 máx.', fmt1(vitals.vo2.v)]);
  return facts.length ? `<section class="pb hl-block steps vt-act" aria-label="Movimiento de hoy">${healthHead('steps', 'aire', 'Movimiento', '<span>hoy</span>')}${factsHtml(facts)}</section>` : '';
}

/**
 * Tu cuerpo: lo último de cada medida que ya está en Progreso, sin anotarla otra vez. Músculo y grasa van grandes;
 * si una medida es más antigua que las demás, dice de cuándo es. La evolución sigue en Progreso, Salud.
 */
function compositionHtml() {
  const w = latestWith('peso');
  if (!w) return '';
  const f = latestWith('grasa');
  const m = latestWith('musculo');
  const c = latestWith('cintura');
  const water = lastVital('water', VITAL_DAYS);
  const basal = lastVital('basal', VITAL_DAYS);
  const { fat, lean, imc, ffmi } = bodyMath();
  const share = m ? muscleShare(m) : 0;
  const fecha = [f, m, c].filter(Boolean).map((e) => e.fecha).sort().at(-1);
  const since = (e) => (e.fecha < fecha ? `, ${formatDateShort(e.fecha)}` : '');
  const main = (cls, name, e, big, unit, small) => (e ? `<button type="button" class="${cls}" data-muscle><span>${name}</span><p><b>${big}</b> ${unit}</p><small>${small}${since(e)}</small></button>`
    : `<button type="button" class="${cls} add" data-muscle><span>${name}</span>${addBtn()}</button>`);
  const facts = [lean && ['Masa magra', `${fmt1(lean)} kg`], water && ['Agua', `${fmt1(water.water)} L`], c && [`Cintura${since(c)}`, `${fmt1(c.cintura)} cm`],
    imc && ['IMC', fmt1(imc)], ffmi && ['FFMI', fmt1(ffmi)], basal && ['Metabolismo', `${fmtInt(basal.basal)} kcal`]].filter(Boolean);
  return `<section class="pb hl-block weight" aria-label="Tu cuerpo">${healthHead('weight', 'persona', 'Tu cuerpo', `${fecha ? `<span>${formatDateFriendly(fecha).toLowerCase()}</span>` : ''}<button type="button" class="btn-text small" data-go-body>Ver evolución</button>`)}
    ${!m && !f ? `<button type="button" class="vt-none" data-muscle><small>Anota tu músculo y tu grasa si tu balanza los mide.</small>${addBtn()}</button>` : `<div class="vt-two">${main('mus', 'Músculo', m, m && fmt1(m.musculo), 'kg', `${fmt1(share)} % de tu peso`)}${main('gra', 'Grasa', f, f && fmt1(f.grasa), '%', `${fmt1(fat || 0)} kg`)}</div>`}
    ${m || f ? `<div class="cells vt-mix" aria-hidden="true"><em class="mus" style="width:${share}%"></em><em class="gra" style="width:${f ? f.grasa : 0}%"></em></div>` : ''}
    ${facts.length ? factsHtml(facts) : ''}</section>`;
}

const vitalsHtml = () => compositionHtml() + pulseHtml() + vitalPlates() + activityHtml() + vitalsLinkHtml();

// =====================================================================
// PROGRESO, SALUD
// =====================================================================

/** Pulso de cada día en las últimas dos semanas, y los promedios del mes. */
function renderVitalsProgress() {
  const el = document.getElementById('bodyVitals');
  const today = todayISO();
  const days = Array.from({ length: 14 }, (_, i) => { const fecha = shiftISO(today, i - 13); return { fecha, ...(vitals.days[fecha] || {}) }; });
  const real = days.filter((d) => Number.isFinite(d.lo));
  if (real.length < 2) { el.innerHTML = ''; return; }
  const lo = Math.min(...real.map((d) => d.lo)) - 4;
  const hi = Math.max(...real.map((d) => d.hi)) + 4;
  const at = (v) => ((v - lo) / (hi - lo)) * 100;
  const avg = (key, text) => { const v = vitalAvg(key); return v === null ? null : text(v); };
  const facts = [['Durmiendo', avg('rest', Math.round)], ['Mínimo', avg('lo', Math.round)], ['Oxígeno', avg('ox', (v) => `${Math.round(v)} %`)], ['Temp. piel', avg('skin', (v) => `${fmt1(v)} °C`)], ['Energía', avg('energy', Math.round)]].filter(([, v]) => v !== null).slice(0, 6);
  el.innerHTML = `<section class="pb hl-block heart" aria-label="Pulso, últimos 14 días">${healthHead('heart', 'corazon', 'Pulso', '<span>14 días</span>')}
    <div class="vt-day fortnight">${days.map((d) => `<i>${Number.isFinite(d.lo) ? `<em style="bottom:${at(d.lo)}%;height:${at(d.hi) - at(d.lo)}%"></em>${Number.isFinite(d.rest) ? `<u style="bottom:${at(d.rest)}%"></u>` : ''}` : ''}</i>`).join('')}</div>
    <p class="vt-hours"><span>${formatDateShort(days[0].fecha)}</span>${days.some((d) => d.rest) ? '<span class="vt-key">Durmiendo</span>' : ''}<span>Hoy</span></p>
    ${facts.length ? `${factsHtml(facts)}<p class="caption">Promedios de los últimos 30 días.</p>` : ''}</section>`;
}

/** Del teléfono: lo que no se entiende se bota. */
function initVitals(initSettings) {
  const v = initSettings.vitals;
  if (!v || typeof v !== 'object') return;
  vitals = {
    ...vitals,
    days: v.days && typeof v.days === 'object' ? Object.fromEntries(Object.entries(v.days).filter(([f, d]) => normalizeDate(f) && d && typeof d === 'object')) : {},
    hours: Array.isArray(v.hours) ? v.hours.filter((h) => Array.isArray(h) && h.length === 4 && h.every(Number.isFinite)) : [],
    last: v.last && PULSE_OK(v.last.v) && Number.isFinite(v.last.t) ? v.last : null,
    vo2: v.vo2 && Number.isFinite(v.vo2.v) && Number.isFinite(v.vo2.t) ? v.vo2 : null,
    direct: Array.isArray(v.direct) ? v.direct : [],
    at: Number(v.at) || 0,
    missing: String(v.missing || '')
  };
}
