'use strict';

/**
 * Ayuno: contador 12:12, 14:10, 16:8 o a tu medida, con horario, recordatorio e historial.
 * Todo se calcula desde la hora de inicio guardada, así que sigue corriendo con la app
 * cerrada o el teléfono reiniciado. Al llegar a la meta se da por cumplido solo.
 *
 * El tope es 16 horas a propósito: no hay ayunos más largos ni rachas de ayuno.
 */

const HOUR_MS = 3600000;
const FAST_NOTIF_ID = 1601;
const FAST_REMIND_ID = 1602;
const FAST_CHANNEL = 'ayuno';
const FAST_MIN = 8;
const FAST_MAX = 16;
const FAST_PLANS = [
  { hours: 12, name: '12:12', desc: '12 h de ayuno y 12 h para comer. La más suave: cenas a las 21 y desayunas a las 9.' },
  { hours: 14, name: '14:10', desc: '14 h de ayuno y 10 h para comer.' },
  { hours: 16, name: '16:8', desc: '16 h de ayuno y 8 h para comer. Es el máximo de la app.' }
];

let fasting = { plan: 12, custom: false, customHours: 13, from: '21:00', remind: false, active: null, history: [], notify: true, noticeSeen: false };
let fastDraftStart = 0;
let fastEditId = '';         // ayuno del historial que se está corrigiendo ('' = uno nuevo)

const fastMinor = () => {
  const age = currentAge();
  return age !== null && age < 18;
};
const fastMax = () => (fastMinor() ? 12 : FAST_MAX);
const fastPlanAllowed = (hours) => hours <= fastMax();
const fastPlan = () => Math.min(fasting.custom ? fasting.customHours : fasting.plan, fastMax());
/** 13.5 → "13 h 30 min" */
const hoursText = (h) => spanText(h * HOUR_MS);
/** 14 → "14:10" (horas de ayuno : horas para comer); 13.5 → "13 h 30 min" */
const planName = (h) => (Number.isInteger(h) ? `${h}:${24 - h}` : hoursText(h));

/** "21:00" + 13,5 h → "10:30" */
function clockPlus(from, hours) {
  const [h, m] = from.split(':').map(Number);
  const t = (((h * 60 + m + Math.round(hours * 60)) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
const saveFasting = () => window.WTDB.setSetting('fasting', fasting);

// =====================================================================
// ESTADO
// =====================================================================

/** Cierra el ayuno si ya llegó a la meta. Devuelve el registro recién cumplido o null. */
function settleFast(now = Date.now()) {
  const a = fasting.active;
  if (!a) return null;
  const end = a.start + a.hours * HOUR_MS;
  if (now < end) return null;
  const done = { id: a.id, start: a.start, end, hours: a.hours, done: true };
  fasting.active = null;
  fasting.history = [done, ...fasting.history].slice(0, 400);
  saveFasting();
  return done;
}

/** { mode: 'fasting' | 'eating' | 'idle', ... } */
function fastState(now = Date.now()) {
  const a = fasting.active;
  if (a) {
    const total = a.hours * HOUR_MS;
    const elapsed = Math.max(0, now - a.start);
    return { mode: 'fasting', start: a.start, end: a.start + total, hours: a.hours, elapsed, left: Math.max(0, total - elapsed), pct: Math.min(1, elapsed / total) };
  }
  const last = fasting.history[0];
  if (last && last.done) {
    const until = last.start + 24 * HOUR_MS;
    if (now < until) {
      const total = until - last.end;
      return { mode: 'eating', from: last.end, until, hours: last.hours, left: until - now, elapsed: now - last.end, pct: Math.min(1, (now - last.end) / total) };
    }
  }
  return { mode: 'idle', last: last || null };
}

function clockText(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** "hoy a las 20:30", "mañana a las 12:30" */
function whenText(ts) {
  const day = localISOFromTs(ts);
  const today = todayISO();
  const label = day === today ? 'hoy' : day === shiftISO(today, -1) ? 'ayer' : day === shiftISO(today, 1) ? 'mañana' : `el ${weekdayOf(day)}`;
  return `${label} a las ${clockText(ts)}`;
}

function spanText(ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function hmsText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// =====================================================================
// PANTALLA
// =====================================================================

const HEX_PATH = 'M100 6 L188.3 57 L188.3 159 L100 210 L11.7 159 L11.7 57 Z';

function hexRing(pct, cls) {
  const v = Math.round(pct * 1000) / 10;
  return `<svg class="fast-hex ${cls}" viewBox="0 0 200 216" aria-hidden="true">
    <path class="hx-track" d="${HEX_PATH}"/>
    <path class="hx-fill" id="fastFill" d="${HEX_PATH}" pathLength="100" style="stroke-dasharray:${v} 100"${v < 0.5 ? ' visibility="hidden"' : ''}/>
  </svg>`;
}

function renderFast() {
  settleFast();
  const st = fastState();
  const el = document.getElementById('fastMain');
  const hours = fastPlan();
  const preset = fasting.custom ? null : FAST_PLANS.find((p) => p.hours === hours);
  const minor = fastMinor();

  let ring = '';
  let actions = '';
  if (st.mode === 'fasting') {
    ring = `${hexRing(st.pct, 'on')}
      <div class="fast-center"><span class="fast-kicker">En ayuno</span><b id="fastClock">${hmsText(st.elapsed)}</b><span id="fastLeft">Faltan ${spanText(st.left)}</span></div>`;
    actions = `
      <div class="fast-times">
        <div><span>Empezó</span><b>${whenText(st.start)}</b><button type="button" class="btn-text small" data-fast-edit>Cambiar</button></div>
        <div><span>Termina</span><b>${whenText(st.end)}</b><small>${hoursText(st.hours)}</small></div>
      </div>
      <button type="button" class="btn btn-secondary btn-full btn-lg" data-fast-stop>Terminar ayuno</button>`;
  } else if (st.mode === 'eating') {
    ring = `${hexRing(st.pct, 'eat')}
      <div class="fast-center"><span class="fast-kicker">Puedes comer</span><b id="fastClock">${hmsText(st.left)}</b><span id="fastLeft">Hasta ${whenText(st.until).replace('hoy a ', '')}</span></div>`;
    actions = `
      <p class="fast-done">Ayuno de ${hoursText(st.hours)} cumplido.</p>
      <button type="button" class="btn btn-primary btn-full btn-lg" data-fast-start>Empezar el siguiente ayuno</button>`;
  } else {
    ring = `${hexRing(0, 'off')}
      <div class="fast-center"><span class="fast-kicker">${preset ? `Plan ${preset.name}` : 'A tu medida'}</span><b>${Number.isInteger(hours) ? `${hours} h` : `${Math.floor(hours)}:30 h`}</b><span>sin comer</span></div>`;
    actions = '<button type="button" class="btn btn-primary btn-full btn-lg" data-fast-start>Empezar ayuno</button>';
  }

  el.innerHTML = `
    <section class="week-card fast-card" aria-label="Contador de ayuno">
      <div class="fast-ring">${ring}</div>
      ${actions}
    </section>
    <section class="fast-setup">
      <p class="form-label">Tu plan</p>
      <div class="segmented fast-plans" role="group" aria-label="Plan de ayuno">
        ${FAST_PLANS.map((p) => `<button type="button" class="seg-btn${preset === p ? ' active' : ''}" data-fast-plan="${p.hours}"${fastPlanAllowed(p.hours) ? '' : ' disabled'}>${p.name}</button>`).join('')}
        <button type="button" class="seg-btn${preset ? '' : ' active'}" data-fast-custom>A medida</button>
      </div>
      ${preset ? '' : `<div class="rate-head"><label class="form-label" for="fastHours">Horas de ayuno</label><b id="fastHoursText"></b></div>
      <input id="fastHours" class="gslider plain" type="range" min="${FAST_MIN}" max="${fastMax()}" step="0.5" value="${hours}">`}
      <div class="grid-2">
        <div class="field"><label for="fastFrom">Dejas de comer</label><input id="fastFrom" type="time" value="${fasting.from}"></div>
        <div class="field"><label for="fastTo">Vuelves a comer</label><input id="fastTo" type="time" value="${clockPlus(fasting.from, hours)}"></div>
      </div>
      <p class="caption" id="fastPlanText"></p>
      <div class="setting-row">
        <div class="setting-text"><span class="setting-title">Recordarme empezar</span><span class="setting-desc" id="fastRemindText">Todos los días a las ${fasting.from}</span></div>
        <label class="switch"><input id="fastRemind" type="checkbox"${fasting.remind ? ' checked' : ''} /><span class="slider"></span></label>
      </div>
      <div class="setting-row">
        <div class="setting-text"><span class="setting-title">Avisarme al terminar</span><span class="setting-desc">Una notificación cuando cumplas la meta</span></div>
        <label class="switch"><input id="fastNotify" type="checkbox"${fasting.notify ? ' checked' : ''} /><span class="slider"></span></label>
      </div>
    </section>`;

  syncFastPlanText();
  const hist = document.getElementById('fastHistory');
  hist.innerHTML = fasting.history.length
    ? fasting.history.slice(0, 30).map((h) => `<button type="button" class="history-item" data-fast-item="${escapeHtml(h.id)}">
        <span class="history-item-left"><span class="history-ex">${formatDateFriendly(localISOFromTs(h.end))}</span>
        <span class="history-rm">${clockText(h.start)} a ${clockText(h.end)}, plan de ${hoursText(h.hours)}</span></span>
        <span class="fast-res${h.done ? ' ok' : ''}">${h.done ? 'Cumplido' : spanText(h.end - h.start)}</span>
      </button>`).join('')
    : '<div class="empty-inline">Aquí quedan tus ayunos.</div>';
}

/** Textos que cambian al mover el slider o las horas, sin redibujar los controles. */
function syncFastPlanText() {
  const hours = fastPlan();
  const st = fastState();
  const label = document.getElementById('fastHoursText');
  if (label) label.textContent = hoursText(hours);
  const notes = [`${hoursText(hours)} de ayuno y ${hoursText(24 - hours)} para comer.`];
  if (fastMinor()) notes.push('Con menos de 18 años el máximo es 12 h.');
  else if (hours === FAST_MAX) notes.push('Es el máximo de la app.');
  if (st.mode === 'fasting' && st.hours !== hours) notes.push('Se aplica desde el próximo ayuno.');
  document.getElementById('fastPlanText').textContent = notes.join(' ');
  document.getElementById('fastRemindText').textContent = `Todos los días a las ${fasting.from}`;
}

/** Cambiar la hora de volver a comer fija las horas de ayuno: pasa a "A medida" si no es un plan. */
async function setFastWindow(from, to) {
  const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  if (!/^\d{2}:\d{2}/.test(from) || !/^\d{2}:\d{2}/.test(to)) { renderFast(); return; }
  const raw = ((min(to) - min(from) + 1440) % 1440) / 60;
  const hours = Math.round(Math.min(fastMax(), Math.max(FAST_MIN, raw)) * 2) / 2;
  if (raw > fastMax() || raw < FAST_MIN) showToast(`El ayuno va de ${FAST_MIN} a ${fastMax()} horas`, 'info');
  fasting.from = from.slice(0, 5);
  if (FAST_PLANS.some((p) => p.hours === hours)) {
    fasting.custom = false;
    fasting.plan = hours;
  } else {
    fasting.custom = true;
    fasting.customHours = hours;
  }
  await saveFasting();
  renderFast();
  syncFastReminder();
}

/** Franja en el diario mientras hay un ayuno corriendo. */
function renderFastStrip() {
  const el = document.getElementById('foodFastStrip');
  const st = fastState();
  el.classList.toggle('hidden', st.mode !== 'fasting');
  if (st.mode !== 'fasting') return;
  el.innerHTML = `<span><b>En ayuno</b> <span id="fastStripLeft">faltan ${spanText(st.left)}</span></span><small>Termina ${whenText(st.end)}</small><i style="width:${Math.round(st.pct * 100)}%"></i>`;
}

/** Cada segundo: mueve el reloj de la pantalla visible y detecta cuando se cumple. */
function tickFast() {
  if (document.visibilityState !== 'visible') return;
  if (!fasting.active && activeTab !== 'ayuno') return;
  const done = settleFast();
  if (done) {
    haptic('success');
    showToast(`Ayuno de ${hoursText(done.hours)} cumplido. Ya puedes comer`);
    if (activeTab === 'ayuno') renderFast();
    if (activeTab === 'comida') renderFastStrip();
    return;
  }
  const st = fastState();
  if (activeTab === 'ayuno') {
    const clock = document.getElementById('fastClock');
    if (!clock) return;
    if (st.mode === 'idle') { renderFast(); return; }
    clock.textContent = hmsText(st.mode === 'fasting' ? st.elapsed : st.left);
    if (st.mode === 'fasting') document.getElementById('fastLeft').textContent = `Faltan ${spanText(st.left)}`;
    const fill = document.getElementById('fastFill');
    if (fill && st.pct >= 0.005) {
      fill.style.strokeDasharray = `${Math.round(st.pct * 1000) / 10} 100`;
      fill.removeAttribute('visibility');
    }
  } else if (activeTab === 'comida') {
    const left = document.getElementById('fastStripLeft');
    if (left) left.textContent = `faltan ${spanText(st.left)}`;
  }
}

// =====================================================================
// ACCIONES
// =====================================================================

async function startFast(start = Date.now()) {
  if (!fasting.noticeSeen) {
    document.getElementById('modalFastNotice').dataset.start = String(start);
    openOverlay('modalFastNotice');
    return;
  }
  const hours = fastPlan();
  fasting.active = { id: uid(), start, hours };
  await saveFasting();
  haptic('success');
  renderFast();
  showToast(`Ayuno iniciado. Termina ${whenText(start + hours * HOUR_MS)}`);
  syncFastNotification(true);
}

function stopFast() {
  const st = fastState();
  if (st.mode !== 'fasting') return;
  const short = st.elapsed < HOUR_MS;
  openConfirm(
    'Terminar ayuno',
    short ? `Llevas ${spanText(st.elapsed)}. No se guardará en el historial.` : `Llevas ${spanText(st.elapsed)} de ${hoursText(st.hours)}. Queda guardado con ese tiempo.`,
    'Terminar',
    async () => {
      const a = fasting.active;
      if (!a) return;
      const now = Date.now();
      fasting.active = null;
      if (!short) fasting.history = [{ id: a.id, start: a.start, end: now, hours: a.hours, done: false }, ...fasting.history];
      await saveFasting();
      syncFastNotification();
      haptic('light');
      renderFast();
      showToast('Ayuno terminado', 'success', async () => {
        fasting.active = a;
        fasting.history = fasting.history.filter((h) => h.id !== a.id);
        await saveFasting();
        syncFastNotification();
        if (activeTab === 'ayuno') renderFast();
      });
    }
  );
}

/** La hora escrita es siempre pasada: si aún no llega hoy, es de ayer. */
function tsFromClock(value) {
  const m = /^(\d{1,2}):(\d{2})/.exec(value || '');
  if (!m) return NaN;
  const d = new Date();
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1);
  return d.getTime();
}

function lastMealTs() {
  const day = Date.now() - 24 * HOUR_MS;
  return foodLog.reduce((max, e) => (e.kcal > 0 && e.createdAt > day && e.createdAt <= Date.now() ? Math.max(max, e.createdAt) : max), 0);
}

function openFastStart() {
  fastDraftStart = fasting.active ? fasting.active.start : Date.now();
  const last = lastMealTs();
  const now = Date.now();
  const chips = [['Ahora', now], ['Hace 30 min', now - 0.5 * HOUR_MS], ['Hace 1 h', now - HOUR_MS], ['Hace 2 h', now - 2 * HOUR_MS]];
  if (last && now - last > 5 * 60000) chips.push([`Última comida anotada, ${clockText(last)}`, last]);
  document.getElementById('fastStartChips').innerHTML = chips.map(([t, ts]) => `<button type="button" class="chip-btn" data-fast-ts="${Math.round(ts)}">${t}</button>`).join('');
  syncFastStart();
  openOverlay('sheetFastStart');
}

function syncFastStart() {
  const hours = fasting.active ? fasting.active.hours : fastPlan();
  document.getElementById('fastStartTime').value = clockText(fastDraftStart);
  document.querySelectorAll('[data-fast-ts]').forEach((b) => b.classList.toggle('active', Number(b.dataset.fastTs) === fastDraftStart));
  const end = fastDraftStart + hours * HOUR_MS;
  document.getElementById('fastStartPreview').textContent = end <= Date.now()
    ? `Empezó ${whenText(fastDraftStart)}. Con esa hora ya cumpliste ${hoursText(hours)}.`
    : `Empezó ${whenText(fastDraftStart)} y termina ${whenText(end)}.`;
}

async function saveFastStart() {
  if (!fasting.active) return closeOverlay('sheetFastStart');
  fasting.active.start = Math.min(Date.now(), fastDraftStart);
  await saveFasting();
  closeOverlay('sheetFastStart');
  haptic('success');
  const done = settleFast();
  renderFast();
  showToast(done ? `Ayuno de ${hoursText(done.hours)} cumplido` : 'Hora de inicio cambiada');
  syncFastNotification();
}

function openFastItem(id) {
  const item = fasting.history.find((h) => h.id === id);
  if (!item) return;
  openActions(`Ayuno del ${formatDateDMY(localISOFromTs(item.start))}`, [{ label: 'Corregir horas', fn: () => openFastEdit(item) }, {
    label: 'Eliminar del historial', danger: true, fn: async () => {
      const before = fasting.history;
      fasting.history = fasting.history.filter((h) => h.id !== id);
      await saveFasting();
      renderFast();
      showToast('Ayuno eliminado', 'error', async () => {
        fasting.history = before;
        await saveFasting();
        if (activeTab === 'ayuno') renderFast();
      });
    }
  }]);
}

const localStamp = (ts) => `${localISOFromTs(ts)}T${clockText(ts)}`;

/** Corrige un ayuno del historial o anota uno que no se registró. */
function openFastEdit(item = null) {
  fastEditId = item ? item.id : '';
  const hours = fastPlan();
  let start = tsFromClock(fasting.from);
  if (start + hours * HOUR_MS > Date.now()) start -= 24 * HOUR_MS;
  document.getElementById('fastEditTitle').textContent = item ? 'Corregir ayuno' : 'Agregar ayuno';
  document.getElementById('fastEditStart').value = localStamp(item ? item.start : start);
  document.getElementById('fastEditEnd').value = localStamp(item ? item.end : start + hours * HOUR_MS);
  openOverlay('sheetFastEdit');
}

async function saveFastEdit() {
  const start = new Date(document.getElementById('fastEditStart').value).getTime();
  const end = new Date(document.getElementById('fastEditEnd').value).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return showToast('La hora de término va después del inicio', 'error');
  if (end > Date.now() + 60000) return showToast('Ese ayuno todavía no termina', 'error');
  if (end - start < HOUR_MS || end - start > fastMax() * HOUR_MS + 60000) return showToast(`Se guardan ayunos de 1 a ${fastMax()} horas`, 'error');
  const rest = fasting.history.filter((h) => h.id !== fastEditId);
  if (rest.some((h) => start < h.end && end > h.start) || (fasting.active && end > fasting.active.start)) return showToast('Se cruza con otro ayuno', 'error');
  const prev = fasting.history.find((h) => h.id === fastEditId);
  const hours = prev ? prev.hours : fastPlan();
  const item = { id: prev ? prev.id : uid(), start, end, hours, done: end - start >= hours * HOUR_MS - 60000 };
  fasting.history = [item, ...rest].sort((a, b) => b.end - a.end).slice(0, 400);
  await saveFasting();
  closeOverlay('sheetFastEdit');
  haptic('success');
  renderFast();
  showToast(prev ? 'Ayuno corregido' : 'Ayuno agregado');
}

// =====================================================================
// NOTIFICACIÓN (solo en el APK)
// =====================================================================

/** Deja programado exactamente un aviso: el del ayuno activo. `ask` permite pedir el permiso. */
async function syncFastNotification(ask = false) {
  const LN = getNativePlugin('LocalNotifications');
  if (!LN) return;
  try {
    await LN.cancel({ notifications: [{ id: FAST_NOTIF_ID }] });
    const a = fasting.active;
    if (!a || !fasting.notify) return;
    const at = a.start + a.hours * HOUR_MS;
    if (at <= Date.now() + 2000) return;
    let perm = (await LN.checkPermissions()).display;
    if (perm !== 'granted' && ask) perm = (await LN.requestPermissions()).display;
    if (perm !== 'granted') {
      if (ask) showToast('Sin permiso de notificaciones: el contador sigue, pero no te avisará', 'info');
      return;
    }
    await LN.createChannel({ id: FAST_CHANNEL, name: 'Ayuno', description: 'Aviso cuando cumples tu ayuno', importance: 4, vibration: true });
    await LN.schedule({
      notifications: [{
        id: FAST_NOTIF_ID,
        title: 'Ayuno cumplido',
        body: `Completaste ${hoursText(a.hours)}. Ya puedes comer.`,
        channelId: FAST_CHANNEL,
        schedule: { at: new Date(at), allowWhileIdle: true }
      }]
    });
  } catch (err) {
    console.warn('No se pudo programar el aviso de ayuno:', err);
  }
}

/** Recordatorio diario para empezar, a la hora en que dejas de comer. */
async function syncFastReminder(ask = false) {
  const LN = getNativePlugin('LocalNotifications');
  if (!LN) return;
  try {
    await LN.cancel({ notifications: [{ id: FAST_REMIND_ID }] });
    if (!fasting.remind) return;
    let perm = (await LN.checkPermissions()).display;
    if (perm !== 'granted' && ask) perm = (await LN.requestPermissions()).display;
    if (perm !== 'granted') {
      if (ask) showToast('Sin permiso de notificaciones no puedo recordarte', 'info');
      return;
    }
    await LN.createChannel({ id: FAST_CHANNEL, name: 'Ayuno', description: 'Aviso cuando cumples tu ayuno', importance: 4, vibration: true });
    const [hour, minute] = fasting.from.split(':').map(Number);
    await LN.schedule({
      notifications: [{
        id: FAST_REMIND_ID,
        title: 'Hora de empezar tu ayuno',
        body: `${hoursText(fastPlan())}, hasta las ${clockPlus(fasting.from, fastPlan())}.`,
        channelId: FAST_CHANNEL,
        schedule: { on: { hour, minute, second: 0 }, allowWhileIdle: true }
      }]
    });
  } catch (err) {
    console.warn('No se pudo programar el recordatorio de ayuno:', err);
  }
}

// =====================================================================
// RESPALDO E INICIO
// =====================================================================

function normalizeFasting(raw) {
  const out = { plan: 12, custom: false, customHours: 13, from: '21:00', remind: false, active: null, history: [], notify: true, noticeSeen: false };
  if (!raw || typeof raw !== 'object') return out;
  const okHours = (h) => Number(h) >= FAST_MIN && Number(h) <= FAST_MAX && Number.isInteger(Number(h) * 2);
  if (FAST_PLANS.some((p) => p.hours === Number(raw.plan))) out.plan = Number(raw.plan);
  if (okHours(raw.customHours)) out.customHours = Number(raw.customHours);
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.from || '')) out.from = raw.from;
  out.custom = Boolean(raw.custom);
  out.remind = Boolean(raw.remind);
  if (raw.active && Number(raw.active.start) > 0 && okHours(raw.active.hours)) {
    out.active = { id: String(raw.active.id || uid()), start: Number(raw.active.start), hours: Number(raw.active.hours) };
  }
  out.history = (Array.isArray(raw.history) ? raw.history : [])
    .filter((h) => h && Number(h.start) > 0 && Number(h.end) > Number(h.start))
    .map((h) => ({ id: String(h.id || uid()), start: Number(h.start), end: Number(h.end), hours: Number(h.hours) || 12, done: Boolean(h.done) }))
    .sort((a, b) => b.end - a.end)
    .slice(0, 400);
  out.notify = raw.notify !== false;
  out.noticeSeen = Boolean(raw.noticeSeen);
  return out;
}

const fastingBackup = () => ({ ...fasting });

async function restoreFasting(raw, { merge }) {
  const next = normalizeFasting(raw);
  if (merge) {
    const ids = new Set(fasting.history.map((h) => h.id));
    fasting.history = fasting.history.concat(next.history.filter((h) => !ids.has(h.id))).sort((a, b) => b.end - a.end).slice(0, 400);
  } else {
    fasting = next;
  }
  await saveFasting();
  settleFast();
  syncFastNotification();
  syncFastReminder();
}

function initFasting(initSettings) {
  fasting = normalizeFasting(initSettings.fasting);
  settleFast();

  const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);
  on('fastMain', 'click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('fastStart' in b.dataset) startFast();
    else if ('fastStop' in b.dataset) stopFast();
    else if ('fastEdit' in b.dataset) openFastStart();
    else if (b.dataset.fastPlan) {
      fasting.plan = Number(b.dataset.fastPlan);
      fasting.custom = false;
      haptic('tick');
      await saveFasting();
      renderFast();
      syncFastReminder();
    } else if ('fastCustom' in b.dataset) {
      if (!fasting.custom) fasting.customHours = fastPlan();
      fasting.custom = true;
      haptic('tick');
      await saveFasting();
      renderFast();
    }
  });
  on('fastMain', 'input', (e) => {
    if (e.target.id !== 'fastHours') return;
    fasting.customHours = Number(e.target.value);
    document.getElementById('fastTo').value = clockPlus(fasting.from, fastPlan());
    haptic('tick');
    syncFastPlanText();
  });
  on('btnFastAdd', 'click', () => openFastEdit());
  on('btnSaveFastEdit', 'click', saveFastEdit);
  on('fastMain', 'change', async (e) => {
    const { id, value } = e.target;
    if (id === 'fastFrom') { await setFastWindow(value, clockPlus(value || fasting.from, fastPlan())); return; }
    if (id === 'fastTo') { await setFastWindow(fasting.from, value); return; }
    if (id === 'fastHours') {
      await saveFasting();
      renderFast();
      syncFastReminder();
      return;
    }
    if (id === 'fastRemind') {
      fasting.remind = e.target.checked;
      haptic('light');
      await saveFasting();
      syncFastReminder(fasting.remind);
      return;
    }
    if (id !== 'fastNotify') return;
    fasting.notify = e.target.checked;
    haptic('light');
    await saveFasting();
    syncFastNotification(fasting.notify);
  });
  on('fastHistory', 'click', (e) => {
    const b = e.target.closest('[data-fast-item]');
    if (b) openFastItem(b.dataset.fastItem);
  });
  on('fastStartChips', 'click', (e) => {
    const b = e.target.closest('[data-fast-ts]');
    if (!b) return;
    fastDraftStart = Number(b.dataset.fastTs);
    haptic('tick');
    syncFastStart();
  });
  on('fastStartTime', 'change', (e) => {
    const ts = tsFromClock(e.target.value);
    if (Number.isFinite(ts)) fastDraftStart = ts;
    syncFastStart();
  });
  on('btnSaveFastStart', 'click', saveFastStart);
  on('btnFastNoticeOk', 'click', async () => {
    const start = Number(document.getElementById('modalFastNotice').dataset.start) || Date.now();
    fasting.noticeSeen = true;
    closeOverlay('modalFastNotice');
    // Leer el aviso no cuenta como ayuno: si se tocó "Empezar" recién, parte desde ahora
    await startFast(Date.now() - start < 10 * 60000 ? Date.now() : start);
  });
  on('btnFastNoticeCancel', 'click', () => closeOverlay('modalFastNotice'));

  setInterval(tickFast, 1000);

  // El aviso se reprograma al abrir: cubre actualizaciones de la app y relojes cambiados
  syncFastNotification();
  syncFastReminder();
  const LN = getNativePlugin('LocalNotifications');
  if (LN && LN.addListener) {
    try {
      LN.addListener('localNotificationActionPerformed', () => switchTab('ayuno'));
    } catch {}
  }
}
