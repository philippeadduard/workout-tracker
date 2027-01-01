'use strict';

/**
 * Dos caminos hacia Samsung Health, y la app solo lee:
 * - Health Connect (Android 14 o superior): pasos, sueño (sleep.js), peso, % de grasa, pulso, oxígeno y presión (vitals.js).
 * - La app acompañante privada (scripts/BodyBridge.java), si está instalada: peso, grasa, músculo y lo que mide el reloj, directo.
 *   Mientras responda, el peso y la grasa de Health Connect no se usan; los pasos sí.
 * El lado de Android está en scripts/HealthBridge.java y responde en window.wtHealth.
 * El peso y la grasa entran a tus mediciones (body_log), marcados en `hc`; lo que anotas a mano siempre manda.
 */

const HEALTH_DAYS = 30;      // Health Connect no deja leer más atrás de 30 días antes de conectarte
let health = { on: false, at: 0, steps: {}, skip: [], skipSleep: [], direct: '', directAt: 0, directError: '', directOff: false };   // direct: último estado de la app acompañante; directOff: la apagaste en Perfil
let healthTried = 0;
let bodyAsked = false;       // true al encender Samsung Health, hasta que responda la app acompañante
let healthAsked = false;     // true mientras respondes la pregunta de Android

const healthBridge = () => (window.AndroidNative && typeof window.AndroidNative.healthStatus === 'function' ? window.AndroidNative : null);
const healthStatus = () => { try { return healthBridge() ? healthBridge().healthStatus() : 'no'; } catch { return 'no'; } };
/** Permiso de sueño, aparte: quien ya estaba conectado tiene los otros y le falta este. */
const sleepStatus = () => { try { return healthStatus() === 'no' ? 'no' : healthBridge().sleepStatus(); } catch { return 'no'; } };
const healthReady = () => health.on && ['ok', 'part'].includes(healthStatus());
const bodyApp = () => { try { return Boolean(healthBridge()?.bodyApp?.()); } catch { return false; } };
const directOn = () => health.direct === 'ok' && !health.directOff && bodyApp();
const saveHealth = () => window.WTDB.setSetting('health', health);
const healthApp = (pkg) => (!pkg || pkg === 'com.sec.android.app.shealth' ? 'Samsung Health' : 'Health Connect');

function connectHealth({ more = false } = {}) {
  haptic('tick');
  const st = healthStatus();
  if (st === 'no') return;
  if (st === 'ok' || (st === 'part' && health.denied && !more)) { turnHealthOn(); return; }
  // Android ya no vuelve a preguntar: se da en sus ajustes, y al volver se conecta solo
  if (health.denied) { health.on = true; saveHealth(); healthTried = 0; healthBridge().healthSettings(); return; }
  healthAsked = true;
  healthBridge().healthConnect();
}

async function turnHealthOn() {
  health.on = true;
  await saveHealth();
  syncHealth(true);
}

/** Dejar de leer. Las mediciones que ya entraron se quedan: son tu historial. */
async function disconnectHealth() {
  health = { ...health, on: false, at: 0, steps: {} };
  await saveHealth();
  haptic('tick');
  showToast('Health Connect desconectado');
  refreshAllViews();
}

/** Pide los datos. Solo, a lo más una vez por minuto. */
function syncHealth(force = false) {
  const app = bodyApp() && !health.directOff;
  if (!(app || healthReady()) || (!force && Date.now() - healthTried < 60000)) return;
  healthTried = Date.now();
  if (app) healthBridge().bodyRead(vitals.at && !vitals.missing ? 3 : HEALTH_DAYS);
  if (healthReady()) healthBridge().healthRead(HEALTH_DAYS);
}

/** Lo que responde Android: el permiso, o los datos. */
window.wtHealth = async (msg) => {
  if (msg.permission) {
    if (!healthAsked) return;
    healthAsked = false;
    if (msg.permission === 'ask' || msg.permission === 'no') {
      // Tras negarlo dos veces Android ya no pregunta: hay que darlo en sus ajustes
      showToast('Sin permiso no se puede conectar', 'error');
      health.denied = true;
      await saveHealth();
      renderHealthRow();
      return;
    }
    health.denied = sleepStatus() === 'ask' || vitalsStatus() === 'ask';   // dio solo algunos: para cambiarlo hay que ir a los ajustes
    await turnHealthOn();
    return;
  }
  if (msg.body) { await takeDirect(msg.body); return; }
  if (!health.on) return;
  if (directOn()) msg = { ...msg, weights: undefined, fats: undefined };
  if (Array.isArray(msg.steps)) {
    health.steps = Object.fromEntries(msg.steps.filter((s) => normalizeDate(s.d) && s.n > 0).map((s) => [s.d, Math.round(s.n)]));
  }
  const fresh = await takeBody(msg);
  if (Array.isArray(msg.sleep)) await takeSleep(msg.sleep);
  await takeVitals(msg);
  health.error = msg.error || '';
  if (msg.steps || msg.sleep || msg.weights || msg.fats) health.at = Date.now();
  await saveHealth();
  // El músculo no viene por Health Connect: se pide al llegar una medición nueva con grasa
  const noMuscle = fresh.includes('grasa') && !Number.isFinite(latestBody()?.musculo);
  if (fresh) showToast(`Samsung Health: ${fresh}`, 'success', noMuscle ? { label: 'Anotar músculo', fn: openMuscleEntry } : null);
  // Con una ventana abierta no se redibuja lo de atrás: se verá al cerrarla
  if (activeTab === 'salud' || activeTab === 'cuerpo' || activeTab === 'ajustes' || fresh) refreshAllViews();
};

/** Lo que responde la app acompañante. */
async function takeDirect({ state, data }) {
  if (health.directOff) return;
  const asked = bodyAsked;
  bodyAsked = false;
  let list = [];
  let more = null;   // desde Workout Admin 2.1 llega { body, pulse, … }; antes, solo la lista de mediciones
  if (state === 'ok') {
    try {
      const got = JSON.parse(data);
      more = Array.isArray(got) ? null : got;
      list = more ? more.body || [] : got;
    } catch { state = 'error'; data = 'Respuesta ilegible'; }
  }
  health.direct = state;
  health.directError = state === 'error' ? String(data || '') : '';
  if (state === 'ok') health.directAt = Date.now();
  await saveHealth();
  // Recién encendida y sin permiso: se da en la app acompañante, y al volver se lee de nuevo
  if (asked && state === 'permiso') { healthTried = 0; healthBridge().bodyOpen(); }
  const pick = (field) => list.filter((r) => Number.isFinite(r[field])).map((r) => ({ t: r.t, v: r[field], app: 'com.sec.android.app.shealth' }));
  const fresh = state === 'ok' ? await takeBody({ weights: pick('peso'), fats: pick('grasa'), muscles: pick('musculo') }) : '';
  if (state === 'ok') {
    vitals.missing = !more ? 'version' : more.missing ? 'permiso' : '';
    await takeVitals(more || {}, true);
  }
  if (fresh) showToast(`Samsung Health: ${fresh}`);
  if (activeTab === 'salud' || activeTab === 'cuerpo' || activeTab === 'ajustes' || fresh) refreshAllViews();
}

const HEALTH_FIELDS = { peso: [25, 350], grasa: [3, 70], musculo: [8, 120] };
const lastFrom = (field) => bodyLog.filter((e) => (e.hc || []).includes(field) && Number.isFinite(e[field])).sort(newestFirst)[0] || null;

/**
 * Un valor por día, el último. No pisa lo que anotaste a mano ni trae de vuelta lo que borraste.
 * `e.hc` dice qué datos de esa medición llegaron solos. Devuelve lo que cambió de tus datos actuales.
 */
async function takeBody(msg) {
  const before = { peso: currentBodyweight(), grasa: latestWith('grasa')?.grasa, musculo: latestWith('musculo')?.musculo };
  let changed = false;
  for (const [field, list] of [['peso', msg.weights], ['grasa', msg.fats], ['musculo', msg.muscles]]) {
    const [min, max] = HEALTH_FIELDS[field];
    const days = new Map();
    for (const r of Array.isArray(list) ? list : []) {
      const v = Math.round(r.v * 10) / 10;
      if (!(v >= min && v <= max) || !Number.isFinite(r.t)) continue;
      const fecha = localISOFromTs(r.t);
      if (health.skip.includes(fecha) || (days.has(fecha) && days.get(fecha).t >= r.t)) continue;
      days.set(fecha, { ...r, v });
    }
    for (const [fecha, r] of days) {
      const same = bodyLog.filter((e) => e.fecha === fecha).sort(newestFirst);
      const mine = same.find((e) => (e.hc || []).includes(field));
      if (mine ? mine[field] === r.v : same.some((e) => Number.isFinite(e[field]))) continue;
      if (mine) mine[field] = r.v;
      else if (same.length) { same[0][field] = r.v; same[0].hc = [...(same[0].hc || []), field]; }
      else bodyLog.push({ id: uid(), fecha, peso: null, grasa: null, musculo: null, cintura: null, createdAt: r.t, [field]: r.v, hc: [field], app: r.app || '' });
      changed = true;
    }
  }
  if (!changed) return '';
  await saveBodyLog();
  const peso = currentBodyweight();
  const fat = latestWith('grasa')?.grasa;
  const muscle = latestWith('musculo')?.musculo;
  return [peso !== before.peso && `${formatKg(peso)} kg`, muscle !== before.musculo && `${fmt1(muscle)} kg de músculo`, fat !== before.grasa && `${fmt1(fat)} % de grasa`].filter(Boolean).join(', ');
}

/** Si borras una medición que vino de Samsung Health, ese día no vuelve a entrar. */
function skipHealthDay(entry) {
  if (!entry || !(entry.hc || []).length || health.skip.includes(entry.fecha)) return;
  health.skip = [...health.skip, entry.fecha].slice(-60);
  saveHealth();
}

// =====================================================================
// EN PANTALLA
// =====================================================================

/** Progreso > Salud: pasos de hoy y de la semana. Sin rachas ni meta, y no cambian tus calorías. */
function renderSteps() {
  const el = document.getElementById('bodySteps');
  if (!healthReady() || !Object.keys(health.steps).length) { el.innerHTML = ''; return; }
  const today = todayISO();
  const days = Array.from({ length: 7 }, (_, i) => shiftISO(today, i - 6));
  const val = (d) => health.steps[d] || 0;
  const max = Math.max(1, ...days.map(val));
  const past = days.slice(0, 6).filter((d) => val(d));
  const avg = past.length ? past.reduce((a, d) => a + val(d), 0) / past.length : 0;
  const best = Math.max(...Object.values(health.steps));
  el.innerHTML = `<section class="pb hl-block steps" aria-label="Pasos">${healthHead('steps', 'pasos', 'Pasos', '<span>7 días</span>')}
    <div class="st-bars">${days.map((d) => `<div class="${d === today ? 'now' : ''}"><b>${val(d) ? (val(d) >= 1000 ? `${fmt1(val(d) / 1000)}k` : val(d)) : ''}</b><i><em style="height:${val(d) ? Math.max(4, Math.round((val(d) / max) * 100)) : 0}%"></em></i><span>${DAY_LETTERS[(parseISODate(d).getDay() + 6) % 7]}</span></div>`).join('')}</div>
    <div class="hl-facts">${[['Hoy', fmtInt(val(today))], ['Promedio', avg ? fmtInt(avg) : '—'], ['Tu mejor día', fmtInt(best)]].map(([name, v]) => `<p><span>${name}</span><b>${v}</b></p>`).join('')}</div>
  </section>`;
}

function healthAgo() {
  const min = Math.round((Date.now() - health.at) / 60000);
  return !health.at ? 'aún sin datos' : min < 2 ? 'recién actualizado' : min < 60 ? `hace ${min} min` : min < 1440 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} días`;
}

/** Enciende o apaga la lectura por la app acompañante. Lo que ya entró se queda. */
async function toggleDirect(on) {
  haptic('tick');
  health.directOff = !on;
  health.direct = '';
  health.directError = '';
  bodyAsked = on;
  await saveHealth();
  if (on) syncHealth(true);
  renderHealthRow();
}

/** Perfil > Conectar salud: un interruptor por conexión, y una línea solo si algo falla. En la web no existe. */
function renderHealthRow() {
  const el = (id) => document.getElementById(id);
  el('pfSalud').classList.toggle('hidden', !healthBridge());
  if (!healthBridge()) return;
  const st = healthStatus();
  const on = healthReady();
  const app = bodyApp();
  el('pfSaludSub').textContent = app ? 'Todo lo que mide tu reloj' : 'Pasos, sueño, peso y pulso';
  el('toggleHealth').checked = on;
  el('toggleHealth').disabled = st === 'no';
  el('rowSamsung').classList.toggle('hidden', !app);
  el('toggleSamsung').checked = directOn();
  const note = [
    st === 'no' && 'Health Connect necesita Android 14.',
    health.on && !on && st !== 'no' && 'Falta dar el permiso en Health Connect.',
    on && health.at && !Object.keys(health.steps).length && 'Aún no llegan tus pasos: en Samsung Health entra a Ajustes, Health Connect, y deja activado que los comparta.',
    app && health.direct === 'error' && `Samsung Health: ${health.directError || 'no respondió'}`,
  ].filter(Boolean).join(' ');
  el('healthNote').textContent = note;
  el('healthNote').classList.toggle('hidden', !note);
}

function initHealth(initSettings) {
  const h = initSettings.health;
  if (h && typeof h === 'object') {
    health = { ...health, ...h, steps: h.steps && typeof h.steps === 'object' ? h.steps : {}, skip: Array.isArray(h.skip) ? h.skip : [], skipSleep: Array.isArray(h.skipSleep) ? h.skipSleep : [] };
  }
  // El interruptor muestra lo que de verdad está conectado: si falta el permiso, vuelve solo a apagado
  document.getElementById('toggleHealth').addEventListener('change', (e) => { if (e.target.checked) connectHealth(); else disconnectHealth(); renderHealthRow(); });
  document.getElementById('toggleSamsung').addEventListener('change', (e) => toggleDirect(e.target.checked));
  if (!healthBridge()) return;
  syncHealth();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    syncHealth();
    if (activeTab === 'ajustes') renderHealthRow();
  });
}
