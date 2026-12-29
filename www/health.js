'use strict';

/**
 * Dos caminos hacia Samsung Health, y la app solo lee:
 * - Health Connect (Android 14 o superior): pasos, peso y % de grasa.
 * - La app acompañante privada (scripts/BodyBridge.java), si está instalada: peso, grasa y músculo directo.
 *   Mientras responda, el peso y la grasa de Health Connect no se usan; los pasos sí.
 * El lado de Android está en scripts/HealthBridge.java y responde en window.wtHealth.
 * El peso y la grasa entran a tus mediciones (body_log), marcados en `hc`; lo que anotas a mano siempre manda.
 */

const HEALTH_DAYS = 30;      // Health Connect no deja leer más atrás de 30 días antes de conectarte
let health = { on: false, at: 0, steps: {}, skip: [], direct: '', directAt: 0, directError: '' };   // direct: último estado de la app acompañante
let healthTried = 0;
let healthAsked = false;     // true mientras respondes la pregunta de Android

const healthBridge = () => (window.AndroidNative && typeof window.AndroidNative.healthStatus === 'function' ? window.AndroidNative : null);
const healthStatus = () => { try { return healthBridge() ? healthBridge().healthStatus() : 'no'; } catch { return 'no'; } };
const healthReady = () => health.on && ['ok', 'part'].includes(healthStatus());
const bodyApp = () => { try { return Boolean(healthBridge()?.bodyApp?.()); } catch { return false; } };
const directOn = () => health.direct === 'ok' && bodyApp();
const saveHealth = () => window.WTDB.setSetting('health', health);
const healthApp = (pkg) => (!pkg || pkg === 'com.sec.android.app.shealth' ? 'Samsung Health' : 'Health Connect');

function connectHealth() {
  haptic('tick');
  const st = healthStatus();
  if (st === 'no') return;
  if (st === 'ok') { turnHealthOn(); return; }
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
  showToast('Samsung Health desconectado');
  refreshAllViews();
}

/** Pide los datos. Solo, a lo más una vez por minuto. */
function syncHealth(force = false) {
  const app = bodyApp();
  if (!(app || healthReady()) || (!force && Date.now() - healthTried < 60000)) return;
  healthTried = Date.now();
  if (app) healthBridge().bodyRead();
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
    health.denied = false;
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
  health.error = msg.error || '';
  if (msg.steps || msg.weights || msg.fats) health.at = Date.now();
  await saveHealth();
  // El músculo no viene por Health Connect: se pide al llegar una medición nueva con grasa
  const noMuscle = fresh.includes('grasa') && !Number.isFinite(latestBody()?.musculo);
  if (fresh) showToast(`Samsung Health: ${fresh}`, 'success', noMuscle ? { label: 'Anotar músculo', fn: openMuscleEntry } : null);
  // Con una ventana abierta no se redibuja lo de atrás: se verá al cerrarla
  if (activeTab === 'cuerpo' || activeTab === 'ajustes' || fresh) refreshAllViews();
};

/** Lo que responde la app acompañante. */
async function takeDirect({ state, data }) {
  let list = [];
  if (state === 'ok') { try { list = JSON.parse(data); } catch { state = 'error'; data = 'Respuesta ilegible'; } }
  health.direct = state;
  health.directError = state === 'error' ? String(data || '') : '';
  if (state === 'ok') health.directAt = Date.now();
  await saveHealth();
  const pick = (field) => list.filter((r) => Number.isFinite(r[field])).map((r) => ({ t: r.t, v: r[field], app: 'com.sec.android.app.shealth' }));
  const fresh = state === 'ok' ? await takeBody({ weights: pick('peso'), fats: pick('grasa'), muscles: pick('musculo') }) : '';
  if (fresh) showToast(`Samsung Health: ${fresh}`);
  if (activeTab === 'cuerpo' || activeTab === 'ajustes' || fresh) refreshAllViews();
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

/** Progreso > Peso: pasos de hoy y de la semana. Sin rachas ni meta, y no cambian tus calorías. */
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
  el.innerHTML = `<section class="pb" aria-label="Pasos">${blockHead('Pasos', `<b>${fmtInt(val(today))}</b> hoy`)}
    <div class="st-bars">${days.map((d) => `<div class="${d === today ? 'now' : ''}"><b>${val(d) ? (val(d) >= 1000 ? `${fmt1(val(d) / 1000)}k` : val(d)) : ''}</b><i><em style="height:${val(d) ? Math.max(4, Math.round((val(d) / max) * 100)) : 0}%"></em></i><span>${DAY_LETTERS[(parseISODate(d).getDay() + 6) % 7]}</span></div>`).join('')}</div>
    <div class="pb-grid">${numBox(avg ? fmtInt(avg) : '—', 'promedio al día')}${numBox(fmtInt(days.reduce((a, d) => a + val(d), 0)), 'en 7 días')}${numBox(fmtInt(best), 'tu mejor día')}</div>
  </section>`;
}

function healthAgo() {
  const min = Math.round((Date.now() - health.at) / 60000);
  return !health.at ? 'aún sin datos' : min < 2 ? 'recién actualizado' : min < 60 ? `hace ${min} min` : min < 1440 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} días`;
}

/** Perfil > Samsung Health. En la web no existe. */
function renderHealthRow() {
  const row = document.getElementById('pfSalud');
  row.classList.toggle('hidden', !healthBridge());
  if (!healthBridge()) return;
  const st = healthStatus();
  const on = healthReady();
  const app = bodyApp();
  document.getElementById('pfSaludSub').textContent = app && health.direct === 'ok' ? 'Conectado directo' : app && health.direct ? 'Falta conectar el músculo' : on ? `Conectado, ${healthAgo()}` : st === 'no' ? 'Necesita Android 14' : health.on ? 'Falta el permiso' : 'Trae tu peso, grasa y pasos';
  const lastW = lastFrom('peso');
  const lastF = lastFrom('grasa');
  const missing = on && health.at ? [!Object.keys(health.steps).length && 'pasos', !lastW && 'peso', !lastF && '% de grasa'].filter(Boolean) : [];
  const lastM = lastFrom('musculo');
  const direct = !app ? '' : `<div class="st-direct"><p class="form-label">Directo de Samsung Health</p>
    ${health.direct === 'ok' ? `<div class="st-now"><p><span>Músculo</span><b>${lastM ? `${fmt1(lastM.musculo)} kg` : 'Sin datos'}</b></p><p><span>Grasa</span><b>${lastF ? `${fmt1(lastF.grasa)} %` : 'Sin datos'}</b></p><p><span>Peso</span><b>${lastW ? `${formatKg(lastW.peso)} kg` : 'Sin datos'}</b></p></div>`
    : `<p class="caption">${health.direct === 'error' ? escapeHtml(health.directError || 'No respondió') : 'Abre la app acompañante y toca Conectar.'}</p>`}
    <div class="grid-2"><button type="button" class="btn btn-secondary" data-health="app">Abrir Workout Samsung</button><button type="button" class="btn btn-secondary" data-health="sync">Actualizar</button></div></div>
    <p class="form-label">Health Connect</p>`;
  document.getElementById('pfSaludBody').innerHTML = direct + (st === 'no'
    ? '<p class="caption">Tu versión de Android no tiene Health Connect, que es por donde Samsung Health comparte los datos.</p>'
    : on ? `
      <p class="caption">Al abrir la app se leen tu peso, tu % de grasa y tus pasos. Lo que anotas a mano siempre manda sobre lo que llega ese día. Tus datos no salen del teléfono.</p>
      <div class="st-now"><p><span>Peso</span><b>${lastW ? `${formatKg(lastW.peso)} kg` : 'Sin datos'}</b></p><p><span>Grasa</span><b>${lastF ? `${fmt1(lastF.grasa)} %` : 'Sin datos'}</b></p><p><span>Pasos hoy</span><b>${fmtInt(health.steps[todayISO()] || 0)}</b></p></div>
      ${missing.length ? `<p class="caption">Aún no llega: ${missing.join(', ')}. En Samsung Health entra a Ajustes, Health Connect, y deja activado que lo comparta. Trae hasta 30 días atrás.</p>` : ''}
      <div class="stack">
        <button type="button" class="btn btn-primary btn-full" data-health="sync">Actualizar ahora</button>
        <div class="grid-2"><button type="button" class="btn btn-secondary" data-health="settings">Permisos</button><button type="button" class="btn btn-secondary" data-health="off">Desconectar</button></div>
      </div>` : `
      <p class="caption">La app lee tu peso, tu % de grasa y tus pasos desde Health Connect, donde Samsung Health los comparte. Solo lee, no escribe nada, y tus datos no salen del teléfono.</p>
      <div class="stack">
        <button type="button" class="btn btn-primary btn-full" data-health="on">Conectar</button>
        ${health.denied ? '<button type="button" class="btn btn-secondary btn-full" data-health="settings">Dar el permiso en los ajustes</button>' : ''}
      </div>`);
}

function initHealth(initSettings) {
  const h = initSettings.health;
  if (h && typeof h === 'object') {
    health = { ...health, ...h, steps: h.steps && typeof h.steps === 'object' ? h.steps : {}, skip: Array.isArray(h.skip) ? h.skip : [] };
  }
  document.getElementById('pfSaludBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-health]');
    if (!b) return;
    const act = b.dataset.health;
    if (act === 'on') connectHealth();
    else if (act === 'off') disconnectHealth();
    else if (act === 'settings') healthBridge().healthSettings();
    else if (act === 'app') healthBridge().bodyOpen();
    else { haptic('tick'); syncHealth(true); }
  });
  if (!healthBridge()) return;
  syncHealth();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    syncHealth();
    if (activeTab === 'ajustes') renderHealthRow();
  });
}
