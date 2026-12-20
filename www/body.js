'use strict';

/**
 * Cuerpo: perfil (sexo, año de nacimiento, estatura), mediciones manuales de peso y
 * composición corporal, y rangos de fuerza por músculo (usa WTStandards).
 * Comparte el estado global de app.js y training.js. app.js llama a initBody().
 */

let profile = { sex: '', birthYear: 0, heightCm: 0 };
let bodyLog = [];          // [{ id, fecha, peso, grasa, musculo, cintura }]
let bodyChartMode = 'peso';
let bodyChart = null;
let editingBodyId = null;

const STD = () => window.WTStandards;

// =====================================================================
// PERFIL Y MEDICIONES
// =====================================================================

function latestBody() {
  return bodyLog.slice().sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.createdAt || 0) - (a.createdAt || 0))[0] || null;
}

function latestWith(field) {
  return bodyLog.filter((e) => Number.isFinite(e[field])).sort((a, b) => b.fecha.localeCompare(a.fecha))[0] || null;
}

function currentBodyweight() {
  const e = latestWith('peso');
  return e ? e.peso : null;
}

function currentAge() {
  if (!profile.birthYear) return null;
  return new Date().getFullYear() - profile.birthYear;
}

async function saveProfile() {
  await window.WTDB.setSetting('profile', profile);
}

async function saveBodyLog() {
  await window.WTDB.setSetting('body_log', bodyLog);
}

function optNumber(raw) {
  const n = parseNumberFlexible(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
}

function openBodyEntry(entry) {
  editingBodyId = entry ? entry.id : null;
  document.getElementById('bodyEntryTitle').textContent = entry ? 'Editar medición' : 'Nueva medición';
  document.getElementById('bodyFecha').value = entry ? entry.fecha : todayISO();
  const last = latestBody();
  const v = (f) => (entry && Number.isFinite(entry[f]) ? formatKg(entry[f]) : '');
  document.getElementById('bodyPeso').value = v('peso');
  document.getElementById('bodyPeso').placeholder = last && last.peso ? formatKg(last.peso) : '75';
  document.getElementById('bodyGrasa').value = v('grasa');
  document.getElementById('bodyMusculo').value = v('musculo');
  document.getElementById('bodyCintura').value = v('cintura');
  document.getElementById('btnDeleteBodyEntry').classList.toggle('hidden', !entry);
  openOverlay('sheetBodyEntry');
}

async function saveBodyEntry() {
  const fecha = normalizeDate(document.getElementById('bodyFecha').value);
  const peso = optNumber(document.getElementById('bodyPeso').value);
  const grasa = optNumber(document.getElementById('bodyGrasa').value);
  const musculo = optNumber(document.getElementById('bodyMusculo').value);
  const cintura = optNumber(document.getElementById('bodyCintura').value);
  if (!fecha) return showToast('Revisa la fecha', 'error');
  if (peso === null && grasa === null && musculo === null && cintura === null) {
    return showToast('Anota al menos el peso', 'error');
  }
  if (peso !== null && (peso < 25 || peso > 350)) return showToast('Revisa el peso (kg)', 'error');
  if (grasa !== null && grasa > 70) return showToast('El % de grasa debe estar entre 1 y 70', 'error');

  const entry = { id: editingBodyId || uid(), fecha, peso, grasa, musculo, cintura, createdAt: Date.now() };
  const idx = bodyLog.findIndex((e) => e.id === entry.id);
  if (idx === -1) bodyLog.push(entry);
  else bodyLog[idx] = entry;
  await saveBodyLog();
  closeOverlay('sheetBodyEntry');
  haptic('success');
  showToast('Medición guardada');
  renderBody();
}

function deleteBodyEntry() {
  const id = editingBodyId;
  openConfirm('Eliminar medición', 'Se borrará esta medición del historial.', 'Eliminar', async () => {
    bodyLog = bodyLog.filter((e) => e.id !== id);
    await saveBodyLog();
    closeOverlay('sheetBodyEntry');
    showToast('Medición eliminada', 'error');
    renderBody();
  });
}

// =====================================================================
// RANGOS DE FUERZA
// =====================================================================

/** Mejor 1RM estimado (series de 1 a 12 reps) por ejercicio de referencia. */
function bestByLift() {
  const best = new Map();
  for (const r of records) {
    const id = STD().liftIdFor(r.ejercicio, foldText);
    if (!id) continue;
    const rm = calcular1RM(r.peso, r.reps);
    if (rm === null) continue;
    const cur = best.get(id);
    if (!cur || rm > cur.e1rm) best.set(id, { e1rm: rm, rec: r });
  }
  return best;
}

function rankContext() {
  const bw = currentBodyweight();
  if (!profile.sex || !bw) return null;
  return { bw, sex: profile.sex, age: currentAge() };
}

/**
 * Rango de un músculo: el mejor puntaje entre sus ejercicios de referencia.
 * Devuelve { status: 'ok' | 'no-profile' | 'no-standard' | 'no-data', ... }.
 */
function muscleRank(muscleId, ctx = rankContext(), best = bestByLift()) {
  const lifts = STD().MUSCLE_LIFTS[muscleId];
  if (!lifts) return { status: 'no-standard' };
  if (!ctx) return { status: 'no-profile' };
  let top = null;
  for (const liftId of lifts) {
    const b = best.get(liftId);
    if (!b) continue;
    const s = STD().score(liftId, b.e1rm, ctx.bw, ctx.sex, ctx.age);
    if (s !== null && (!top || s > top.score)) top = { score: s, liftId, e1rm: b.e1rm, rec: b.rec };
  }
  if (!top) return { status: 'no-data', lifts };
  const tier = STD().tierFor(top.score);
  const idx = STD().TIERS.indexOf(tier);
  const nextTier = STD().TIERS[idx + 1] || null;
  let next = null;
  if (nextTier) {
    const kg = STD().kgForScore(top.liftId, nextTier.min, ctx.bw, ctx.sex, ctx.age);
    next = { tier: nextTier, kgTarget: kg, kgMissing: Math.max(0, kg - top.e1rm) };
  }
  const progress = nextTier ? Math.min(1, Math.max(0, (top.score - tier.min) / (nextTier.min - tier.min))) : 1;
  return { status: 'ok', ...top, tier, tierIndex: idx, next, progress, liftName: STD().LIFTS[top.liftId].name };
}

function rankBadge(tier, size = 34) {
  const c = tier ? tier.color : 'var(--line-strong)';
  return `<svg class="rank-badge" width="${size}" height="${Math.round(size * 1.1)}" viewBox="0 0 40 44" aria-hidden="true">
    <polygon points="20,2 37,12 37,32 20,42 3,32 3,12" fill="${c}"/>
    <polygon points="20,2 37,12 20,22 3,12" fill="rgba(255,255,255,0.28)"/>
    <polygon points="3,12 20,22 20,42 3,32" fill="rgba(255,255,255,0.08)"/>
    <polygon points="37,12 37,32 20,42 20,22" fill="rgba(0,0,0,0.18)"/>
    <polygon points="20,13 28,18 28,27 20,32 12,27 12,18" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="1.6"/>
  </svg>`;
}

function rankLineHtml(r, { compact = false } = {}) {
  if (r.status === 'no-standard') return '<span class="caption">Sin tabla de referencia para este músculo</span>';
  if (r.status === 'no-profile') return '<span class="caption">Completa sexo y peso en Cuerpo para ver tu rango</span>';
  if (r.status === 'no-data') {
    const names = r.lifts.map((id) => STD().LIFTS[id].name);
    return `<span class="caption">Anota ${escapeHtml(names.slice(0, 2).join(' o '))} para tener rango</span>`;
  }
  const head = `<b style="color:${r.tier.color}">${r.tier.name}</b>`;
  const detail = `${escapeHtml(r.liftName)}: 1RM ${fmt1(r.e1rm)} kg`;
  return compact ? `${head} <span class="caption">${detail}</span>` : `${head}<span class="caption">${detail}</span>`;
}

function nextTierText(r) {
  if (r.status !== 'ok') return '';
  if (!r.next) return 'Rango máximo. Estás sobre el nivel élite para tu peso.';
  return `Te faltan ${formatKg(Math.ceil(r.next.kgMissing * 2) / 2)} kg de 1RM en ${r.liftName} para ${r.next.tier.name} (${formatKg(Math.round(r.next.kgTarget))} kg).`;
}

// =====================================================================
// PESTAÑA CUERPO
// =====================================================================

function bmi(peso, cm) {
  if (!peso || !cm) return null;
  const m = cm / 100;
  return peso / (m * m);
}

function renderBody() {
  const last = latestBody();
  const lastW = latestWith('peso');
  const lastF = latestWith('grasa');
  const hero = document.getElementById('bodyHero');

  if (!lastW) {
    hero.innerHTML = `<div class="body-empty">
      <p class="empty-title">Registra tu peso</p>
      <p class="caption">Con tu peso y sexo la app calcula el rango de fuerza de cada músculo.</p>
    </div>`;
  } else {
    const prevW = bodyLog.filter((e) => Number.isFinite(e.peso) && e.id !== lastW.id && e.fecha <= lastW.fecha)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    const diff = prevW ? lastW.peso - prevW.peso : null;
    const imc = bmi(lastW.peso, profile.heightCm);
    const lean = lastF && lastF.grasa ? lastW.peso * (1 - lastF.grasa / 100) : null;
    const ffmi = lean && profile.heightCm ? lean / Math.pow(profile.heightCm / 100, 2) : null;
    hero.innerHTML = `
      <div class="bh-main">
        <span class="bh-value">${formatKg(lastW.peso)}<small> kg</small></span>
        <span class="bh-sub">${formatDateFriendly(lastW.fecha)}${diff !== null ? `, ${diff > 0 ? '+' : ''}${fmt1(diff)} kg desde la anterior` : ''}</span>
      </div>
      <div class="bh-grid">
        <div><span>Grasa</span><b>${lastF ? `${fmt1(lastF.grasa)} %` : '—'}</b></div>
        <div><span>Masa magra</span><b>${lean ? `${fmt1(lean)} kg` : '—'}</b></div>
        <div><span>IMC</span><b>${imc ? fmt1(imc) : '—'}</b></div>
        <div><span>FFMI</span><b>${ffmi ? fmt1(ffmi) : '—'}</b></div>
      </div>`;
  }

  // Gráfico
  document.querySelectorAll('[data-body-chart]').forEach((b) => b.classList.toggle('active', b.dataset.bodyChart === bodyChartMode));
  const field = { peso: 'peso', grasa: 'grasa', musculo: 'musculo', cintura: 'cintura' }[bodyChartMode];
  const pts = bodyLog.filter((e) => Number.isFinite(e[field]))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((e) => ({ ts: parseISODate(e.fecha).getTime(), fecha: e.fecha, shortDate: formatDateShort(e.fecha), y: e[field], entry: e }));
  document.getElementById('bodyChartCard').classList.toggle('hidden', pts.length < 1);
  if (bodyChart && pts.length) bodyChart.setData({ mode: 'body', points: pts, zoom: true, noPr: true });

  renderStrengthSummary();

  // Perfil
  document.querySelectorAll('[data-sex]').forEach((b) => b.classList.toggle('active', b.dataset.sex === profile.sex));
  document.getElementById('profileBirthYear').value = profile.birthYear || '';
  document.getElementById('profileHeight').value = profile.heightCm || '';

  // Historial
  const list = document.getElementById('bodyLogList');
  const items = bodyLog.slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
  list.innerHTML = items.length ? '' : '<div class="empty-inline">Aún no hay mediciones.</div>';
  items.forEach((e) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'history-item';
    const parts = [];
    if (Number.isFinite(e.grasa)) parts.push(`${fmt1(e.grasa)} % grasa`);
    if (Number.isFinite(e.musculo)) parts.push(`${fmt1(e.musculo)} kg músculo`);
    if (Number.isFinite(e.cintura)) parts.push(`cintura ${fmt1(e.cintura)} cm`);
    b.innerHTML = `
      <div class="history-item-left">
        <span class="history-ex">${escapeHtml(formatDateFriendly(e.fecha))}</span>
        <span class="history-rm">${escapeHtml(parts.join(', ') || 'Solo peso')}</span>
      </div>
      <span class="history-right">${Number.isFinite(e.peso) ? `${formatKg(e.peso)} kg` : '—'}</span>`;
    b.addEventListener('click', () => openBodyEntry(e));
    list.appendChild(b);
  });
}

function renderStrengthSummary() {
  const wrap = document.getElementById('strengthSummary');
  const ctx = rankContext();
  if (!ctx) {
    wrap.innerHTML = `<p class="caption">Para calcular tus rangos necesito tu sexo y tu peso. Complétalos en Perfil y en Registrar medición.</p>`;
    return;
  }
  const best = bestByLift();
  const ranks = Object.keys(STD().MUSCLE_LIFTS).map((id) => ({ id, r: muscleRank(id, ctx, best) }));
  const ok = ranks.filter((x) => x.r.status === 'ok');
  const avg = ok.length ? ok.reduce((a, x) => a + x.r.score, 0) / ok.length : null;
  const overall = avg !== null ? STD().tierFor(avg) : null;
  wrap.innerHTML = `
    <div class="ss-overall">
      ${rankBadge(overall, 52)}
      <div>
        <p class="ss-title">${overall ? overall.name : 'Sin rango todavía'}</p>
        <p class="caption">${overall ? `Promedio de ${ok.length} ${ok.length === 1 ? 'músculo' : 'músculos'} con rango` : 'Anota ejercicios de referencia, como press banca o sentadilla, para empezar.'}</p>
      </div>
    </div>
    <div class="ss-grid"></div>`;
  const grid = wrap.querySelector('.ss-grid');
  ranks.forEach(({ id, r }) => {
    const mu = CAT().muscle(id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `ss-item${r.status === 'ok' ? '' : ' empty'}`;
    b.innerHTML = `${rankBadge(r.status === 'ok' ? r.tier : null, 26)}<span class="ss-name">${escapeHtml(mu.name)}</span><span class="ss-tier">${r.status === 'ok' ? r.tier.name : '—'}</span>`;
    b.addEventListener('click', () => openMuscleSheet(id));
    grid.appendChild(b);
  });
}

function onBodyChartPoint(point, vibrar) {
  const el = document.getElementById('bodyChartReadout');
  if (!point) return;
  if (vibrar) haptic('tick');
  const unit = { peso: 'kg', grasa: '%', musculo: 'kg', cintura: 'cm' }[bodyChartMode];
  el.innerHTML = `<strong>${formatDateDMY(point.fecha)}</strong><span>${fmt1(point.y)} ${unit}</span>`;
}

function initBody(initSettings) {
  const p = initSettings.profile;
  if (p && typeof p === 'object') {
    profile = { sex: p.sex === 'female' ? 'female' : p.sex === 'male' ? 'male' : '', birthYear: Number(p.birthYear) || 0, heightCm: Number(p.heightCm) || 0 };
  }
  bodyLog = Array.isArray(initSettings.body_log) ? initSettings.body_log.filter((e) => e && normalizeDate(e.fecha)) : [];

  bodyChart = window.WTChart.createProgressChart(document.getElementById('bodyChart'), onBodyChartPoint);
  window.addEventListener('resize', () => { if (activeTab === 'cuerpo' && bodyChart) bodyChart.redraw(); });

  const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);
  on('btnAddBodyEntry', 'click', () => openBodyEntry(null));
  on('btnSaveBodyEntry', 'click', saveBodyEntry);
  on('btnDeleteBodyEntry', 'click', deleteBodyEntry);
  document.querySelectorAll('[data-body-chart]').forEach((b) => b.addEventListener('click', () => {
    bodyChartMode = b.dataset.bodyChart;
    haptic('tick');
    renderBody();
  }));
  document.querySelectorAll('[data-sex]').forEach((b) => b.addEventListener('click', async () => {
    profile.sex = b.dataset.sex;
    await saveProfile();
    haptic('tick');
    renderBody();
  }));
  on('profileBirthYear', 'change', async (e) => {
    const y = parseInt(e.target.value, 10);
    const now = new Date().getFullYear();
    profile.birthYear = y >= now - 100 && y <= now - 10 ? y : 0;
    if (!profile.birthYear && e.target.value) showToast('Revisa el año de nacimiento', 'error');
    await saveProfile();
    renderBody();
  });
  on('profileHeight', 'change', async (e) => {
    const h = parseNumberFlexible(e.target.value);
    profile.heightCm = h >= 120 && h <= 230 ? Math.round(h) : 0;
    if (!profile.heightCm && e.target.value) showToast('Anota la estatura en centímetros', 'error');
    await saveProfile();
    renderBody();
  });
}
