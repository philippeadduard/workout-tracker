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
const ladderLift = {};     // músculo → ejercicio de referencia elegido en la escalera
let ladderReps = 1;        // 1 = 1RM; 5, 8 o 12 = peso para esas reps al fallo
let quickSex = '';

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
  await noteGoalChange();
}

function optNumber(raw) {
  const n = parseNumberFlexible(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
}

/** Anota el peso de hoy (o corrige el de hoy) si es distinto al último. */
async function setTodayWeight(peso) {
  if (currentBodyweight() === peso) return;
  const fecha = todayISO();
  const today = bodyLog.find((e) => e.fecha === fecha);
  if (today) today.peso = peso;
  else bodyLog.push({ id: uid(), fecha, peso, grasa: null, musculo: null, cintura: null, createdAt: Date.now() });
  await saveBodyLog();
}

/** Anota el % de grasa de hoy si es distinto al último. */
async function setTodayFat(grasa) {
  const last = latestWith('grasa');
  if (grasa === null || (last && last.grasa === grasa)) return;
  const fecha = todayISO();
  const today = bodyLog.find((e) => e.fecha === fecha);
  if (today) today.grasa = grasa;
  else bodyLog.push({ id: uid(), fecha, peso: null, grasa, musculo: null, cintura: null, createdAt: Date.now() });
  await saveBodyLog();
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
  return `Te faltan ${formatKg(Math.ceil(r.next.kgMissing * 2) / 2)} kg de 1RM en ${r.liftName} para ${r.next.tier.name} (${formatKg(roundPlate(r.next.kgTarget))} kg).`;
}

/** Peso que se mueve para `reps` al fallo con ese 1RM (Brzycki inverso). */
function weightForReps(oneRm, reps) {
  return reps <= 1 ? oneRm : (oneRm * (37 - reps)) / 36;
}

function roundPlate(kg) {
  return kg >= 20 ? Math.round(kg / 2.5) * 2.5 : Math.round(kg * 2) / 2;
}

/**
 * Escalera de rangos de un músculo: cuántos kg pide cada rango para tu peso, sexo y edad.
 * Devuelve '' si el músculo no tiene tabla.
 */
function rankLadderHtml(muscleId) {
  const lifts = STD().MUSCLE_LIFTS[muscleId];
  if (!lifts) return '';
  const ctx = rankContext();
  if (!ctx) {
    return `<section class="ladder">
      <div class="ladder-head"><h4>Metas de rango</h4></div>
      ${rankProfilePromptHtml()}
    </section>`;
  }
  const best = bestByLift();
  const rank = muscleRank(muscleId, ctx, best);
  let liftId = ladderLift[muscleId];
  if (!lifts.includes(liftId)) liftId = rank.status === 'ok' ? rank.liftId : lifts.find((id) => best.has(id)) || lifts[0];
  const mine = best.get(liftId);
  const myScore = mine ? STD().score(liftId, mine.e1rm, ctx.bw, ctx.sex, ctx.age) : null;
  const tiers = STD().TIERS.slice(1);
  const nextIdx = myScore === null ? 0 : tiers.findIndex((t) => myScore < t.min);
  const repsLabel = ladderReps === 1 ? '1RM' : `${ladderReps} reps`;

  const rows = tiers.map((t, i) => {
    const kg1 = STD().kgForScore(liftId, t.min, ctx.bw, ctx.sex, ctx.age);
    const kg = roundPlate(weightForReps(kg1, ladderReps));
    const done = myScore !== null && myScore >= t.min;
    const isNext = i === nextIdx;
    const cls = done ? 'done' : isNext ? 'next' : '';
    const missing = isNext && mine ? Math.max(0, weightForReps(kg1, ladderReps) - weightForReps(mine.e1rm, ladderReps)) : null;
    return `<li class="ladder-row ${cls}" style="--tc:${t.color}">
      ${rankBadge(t, 24)}
      <span class="lr-name">${t.name}</span>
      <span class="lr-tag">${done ? 'Logrado' : isNext ? (missing !== null ? `Faltan ${formatKg(Math.max(0.5, Math.ceil(missing * 2) / 2))} kg` : 'Primera meta') : ''}</span>
      <span class="lr-kg">${formatKg(kg)}<small> kg</small></span>
    </li>`;
  }).reverse().join('');

  const youLine = mine
    ? `Tu mejor marca: ${formatKg(mine.rec.peso)} kg × ${mine.rec.reps} (1RM ${fmt1(mine.e1rm)} kg${ladderReps > 1 ? `, unos ${formatKg(roundPlate(weightForReps(mine.e1rm, ladderReps)))} kg × ${ladderReps}` : ''}).`
    : `Aún no anotas ${escapeHtml(STD().LIFTS[liftId].name)}. La primera meta es Bronce.`;

  return `<section class="ladder">
    <div class="ladder-head">
      <h4>Metas de rango</h4>
      <span class="caption">${formatKg(ctx.bw)} kg${ctx.age ? `, ${ctx.age} años` : ''}</span>
    </div>
    ${lifts.length > 1 ? `<div class="chip-grid ladder-lifts">${lifts.map((id) => `<button type="button" class="chip-btn${id === liftId ? ' active' : ''}" data-ladder-lift="${id}">${escapeHtml(STD().LIFTS[id].name)}</button>`).join('')}</div>` : `<p class="ladder-lift-one">${escapeHtml(STD().LIFTS[liftId].name)}</p>`}
    ${STD().LIFTS[liftId].dumbbell ? '<p class="caption ladder-db">Kilos de una mancuerna, no la suma de las dos. Anótalo igual en tus series.</p>' : ''}
    <div class="segmented slim ladder-reps" role="group" aria-label="Mostrar peso para">
      ${[1, 5, 8, 12].map((r) => `<button class="seg-btn${r === ladderReps ? ' active' : ''}" type="button" data-ladder-reps="${r}">${r === 1 ? '1RM' : `× ${r}`}</button>`).join('')}
    </div>
    <ol class="ladder-list" aria-label="Kilos para cada rango, ${repsLabel}">${rows}</ol>
    <p class="caption ladder-you">${youLine}</p>
  </section>`;
}

function bindRankLadder(root, muscleId, rerender) {
  root.querySelectorAll('[data-ladder-lift]').forEach((b) => b.addEventListener('click', () => {
    ladderLift[muscleId] = b.dataset.ladderLift;
    haptic('tick');
    rerender();
  }));
  root.querySelectorAll('[data-ladder-reps]').forEach((b) => b.addEventListener('click', () => {
    ladderReps = Number(b.dataset.ladderReps);
    haptic('tick');
    rerender();
  }));
  bindRankProfilePrompt(root, rerender);
}

/** Formulario corto para cuando faltan sexo o peso: lo único que piden los rangos. */
function rankProfilePromptHtml() {
  const sex = profile.sex || quickSex;
  const bw = currentBodyweight();
  return `<div class="rank-prompt">
    <p class="caption">Los rangos comparan tu fuerza con personas de tu sexo y peso. Con estos dos datos ya puedes verlos.</p>
    <div class="rank-prompt-row">
      <div class="segmented slim" role="group" aria-label="Sexo">
        <button class="seg-btn${sex === 'male' ? ' active' : ''}" type="button" data-quick-sex="male">Hombre</button>
        <button class="seg-btn${sex === 'female' ? ' active' : ''}" type="button" data-quick-sex="female">Mujer</button>
      </div>
      <label class="rank-prompt-kg"><input type="text" inputmode="decimal" data-quick-weight placeholder="Peso" value="${bw ? formatKg(bw) : ''}" aria-label="Peso corporal en kg"><span>kg</span></label>
    </div>
    <button type="button" class="btn btn-primary btn-full" data-quick-save>Ver mis rangos</button>
  </div>`;
}

function bindRankProfilePrompt(root, onDone) {
  root.querySelectorAll('[data-quick-sex]').forEach((b) => b.addEventListener('click', () => {
    quickSex = b.dataset.quickSex;
    root.querySelectorAll('[data-quick-sex]').forEach((x) => x.classList.toggle('active', x === b));
    haptic('tick');
  }));
  const save = root.querySelector('[data-quick-save]');
  if (!save) return;
  save.addEventListener('click', async () => {
    const sex = quickSex || profile.sex;
    const raw = root.querySelector('[data-quick-weight]').value;
    const peso = optNumber(raw);
    if (!sex) return showToast('Elige hombre o mujer', 'error');
    if (peso === null || peso < 25 || peso > 350) return showToast('Anota tu peso en kg', 'error');
    profile.sex = sex;
    await saveProfile();
    await setTodayWeight(peso);
    haptic('success');
    showToast('Listo, ya tienes rangos');
    if (activeTab === 'cuerpo') renderBody();
    if (activeTab === 'musculos') renderMuscles();
    if (activeTab === 'rangos') renderRangos();
    onDone();
  });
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

  if (document.getElementById('strengthSummary')) renderStrengthSummary();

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

function rankFill(r) {
  return r && r.status === 'ok' ? { color: r.tier.color, opacity: 1 } : { color: '#000', opacity: 0 };
}

function tierLegendHtml() {
  return STD().TIERS.map((t) => `<span style="--mc:${t.color}"><i class="gdot"></i>${t.name}</span>`).join('');
}

/** Rango general: promedio de los puntajes de todos los músculos que tienen rango. */
function overallRank(ctx = rankContext()) {
  if (!ctx) return null;
  const best = bestByLift();
  const ranks = Object.keys(STD().MUSCLE_LIFTS).map((id) => ({ id, r: muscleRank(id, ctx, best) }));
  const byId = new Map(ranks.map((x) => [x.id, x.r]));
  const ok = ranks.filter((x) => x.r.status === 'ok');
  const avg = ok.length ? ok.reduce((a, x) => a + x.r.score, 0) / ok.length : null;
  const tier = avg !== null ? STD().tierFor(avg) : null;
  const next = avg !== null ? STD().TIERS.find((t) => t.min > avg) || null : null;
  return { ranks, byId, ok, avg, tier, next };
}

/** Puntos de rango, al estilo de Apex: el puntaje 0–5 por mil. */
const rankPoints = (score) => Math.round(Math.max(0, score) * 1000);

/**
 * Vista general para Progreso: rango general, la escalera completa de rangos con tu
 * posición, cuánto falta para el siguiente y qué músculos lo están bajando.
 */
function overallRankHtml() {
  const ctx = rankContext();
  if (!ctx) {
    return `<section class="or-card">
      <h2 class="or-heading">Rango general</h2>
      ${rankProfilePromptHtml()}
    </section>`;
  }
  const o = overallRank(ctx);
  const tiers = STD().TIERS;
  if (!o.ok.length) {
    return `<section class="or-card">
      <h2 class="or-heading">Rango general</h2>
      <p class="caption">Anota series de ejercicios de referencia (press banca, sentadilla, remo, curl…) y aquí verás tu rango general.</p>
      <ol class="or-ladder">${tiers.map((t) => `<li style="--tc:${t.color}">${rankBadge(null, 26)}<span>${t.name}</span></li>`).join('')}</ol>
    </section>`;
  }
  const curIdx = tiers.indexOf(o.tier);
  const span = o.next ? o.next.min - o.tier.min : 1;
  const pct = o.next ? Math.max(3, Math.min(100, Math.round(((o.avg - o.tier.min) / span) * 100))) : 100;
  const pts = rankPoints(o.avg);
  const sorted = o.ok.slice().sort((a, b) => a.r.score - b.r.score);
  const lowest = sorted.slice(0, 3);
  const needed = o.next ? rankPoints(o.next.min) - pts : 0;
  return `<section class="or-card" style="--tc:${o.tier.color}">
    <h2 class="or-heading">Rango general</h2>
    <div class="or-hero">
      ${rankBadge(o.tier, 72)}
      <div class="or-main">
        <p class="or-tier">${o.tier.name}</p>
        <p class="or-pts"><b>${pts.toLocaleString('es-CL')}</b> pts${o.next ? ` <span>de ${rankPoints(o.next.min).toLocaleString('es-CL')} para ${o.next.name}</span>` : ''}</p>
        <div class="xp-bar tier"><i style="width:${pct}%;background:${o.tier.color}"></i></div>
      </div>
    </div>
    <ol class="or-ladder" aria-label="Rangos">${tiers.map((t, i) => `<li class="${i < curIdx ? 'past' : i === curIdx ? 'now' : 'future'}" style="--tc:${t.color}">
      ${rankBadge(i <= curIdx ? t : null, i === curIdx ? 34 : 24)}
      <span>${t.name}</span>
      <small>${rankPoints(t.min).toLocaleString('es-CL')}</small>
    </li>`).join('')}</ol>
    <div class="bodymap-wrap or-map"></div>
    <div class="group-legend tier-legend">${tierLegendHtml()}</div>
    <p class="caption or-explain">Es el promedio de tus ${o.ok.length} ${o.ok.length === 1 ? 'músculo' : 'músculos'} con rango. Cada músculo suma de 0 a 5.000 pts según su mejor 1RM frente a gente de tu sexo, peso y edad.${o.next ? ` Te faltan ${needed.toLocaleString('es-CL')} pts de promedio para ${o.next.name}: lo más rápido es subir los músculos más bajos.` : ' Estás en el rango máximo.'}</p>
    <div class="section-head or-mu-head"><h2>Tus músculos</h2><span class="caption">de más bajo a más alto</span></div>
    <div class="or-muscles">${sorted.map((x, i) => `<button type="button" class="or-mu${i < lowest.length && o.next ? ' low' : ''}" data-or-muscle="${x.id}" style="--tc:${x.r.tier.color}">
      ${rankBadge(x.r.tier, 20)}<span>${escapeHtml(CAT().muscle(x.id).name)}</span><b>${rankPoints(x.r.score).toLocaleString('es-CL')}</b>
    </button>`).join('')}</div>
  </section>`;
}

function renderOverallRank(el) {
  el.innerHTML = overallRankHtml();
  const map = el.querySelector('.or-map');
  if (map) {
    const o = overallRank();
    window.WTBodyMap.render(map, {
      fill: (id) => rankFill(o.byId.get(id)),
      onSelect: (id) => openMuscleSheet(id)
    });
  }
  el.querySelectorAll('[data-or-muscle]').forEach((b) => b.addEventListener('click', () => openMuscleSheet(b.dataset.orMuscle)));
  bindRankProfilePrompt(el, () => renderOverallRank(el));
}

/** Pestaña Rangos: todo lo de rangos en un solo lugar. */
function renderRangos() {
  renderOverallRank(document.getElementById('rangosView'));
}

function renderStrengthSummary() {
  const wrap = document.getElementById('strengthSummary');
  const ctx = rankContext();
  if (!ctx) {
    wrap.innerHTML = rankProfilePromptHtml();
    bindRankProfilePrompt(wrap, () => {});
    return;
  }
  const { ranks, byId, ok, tier: overall } = overallRank(ctx);
  wrap.innerHTML = `
    <div class="ss-overall">
      ${rankBadge(overall, 52)}
      <div>
        <p class="ss-title"${overall ? ` style="color:${overall.color}"` : ''}>${overall ? overall.name : 'Sin rango todavía'}</p>
        <p class="caption">${overall ? `Promedio de ${ok.length} ${ok.length === 1 ? 'músculo' : 'músculos'} con rango` : 'Anota ejercicios de referencia, como press banca o sentadilla, para empezar.'}</p>
      </div>
    </div>
    <div class="bodymap-wrap ss-map"></div>
    <div class="group-legend tier-legend">${tierLegendHtml()}</div>
    <p class="caption ss-hint">Toca un músculo para ver cuántos kg pide cada rango.</p>
    <div class="ss-grid"></div>`;
  window.WTBodyMap.render(wrap.querySelector('.ss-map'), {
    fill: (id) => rankFill(byId.get(id)),
    onSelect: (id) => openMuscleSheet(id)
  });
  const grid = wrap.querySelector('.ss-grid');
  ranks.forEach(({ id, r }) => {
    const mu = CAT().muscle(id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `ss-item${r.status === 'ok' ? '' : ' empty'}`;
    if (r.status === 'ok') b.style.setProperty('--tc', r.tier.color);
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
