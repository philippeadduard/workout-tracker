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
let quickSex = '';

const STD = () => window.WTStandards;

// =====================================================================
// PERFIL Y MEDICIONES
// =====================================================================

/** De la más nueva a la más antigua; con dos el mismo día manda la última que anotaste. */
const newestFirst = (a, b) => b.fecha.localeCompare(a.fecha) || (b.createdAt || 0) - (a.createdAt || 0);

function latestBody() {
  return bodyLog.slice().sort(newestFirst)[0] || null;
}

function latestWith(field) {
  return bodyLog.filter((e) => Number.isFinite(e[field])).sort(newestFirst)[0] || null;
}

function currentBodyweight() {
  const e = latestWith('peso');
  return e ? e.peso : null;
}

function currentAge() {
  // La edad se anota con su fecha: sube sola un año cada vez que se cumple ese día
  if (profile.age && profile.ageOn) {
    const today = todayISO();
    const years = Number(today.slice(0, 4)) - Number(profile.ageOn.slice(0, 4)) - (today.slice(5) < profile.ageOn.slice(5) ? 1 : 0);
    return profile.age + Math.max(0, years);
  }
  if (!profile.birthYear) return null;
  return new Date().getFullYear() - profile.birthYear;
}

function setAge(age) {
  if (age === currentAge()) return;
  profile.age = age;
  profile.ageOn = age ? todayISO() : '';
  profile.birthYear = age ? new Date().getFullYear() - age : 0;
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
  // Lo que llegó de Samsung Health y no tocaste sigue marcado como suyo
  const was = bodyLog[idx];
  const hc = was && was.fecha === fecha ? (was.hc || []).filter((f) => was[f] === entry[f]) : [];
  if (hc.length) Object.assign(entry, { hc, app: was.app });
  if (idx === -1) bodyLog.push(entry);
  else bodyLog[idx] = entry;
  await saveBodyLog();
  closeOverlay('sheetBodyEntry');
  haptic('success');
  showToast('Medición guardada');
  refreshAllViews();
}

function deleteBodyEntry() {
  const id = editingBodyId;
  openConfirm('Eliminar medición', 'Se borrará esta medición del historial.', 'Eliminar', async () => {
    skipHealthDay(bodyLog.find((e) => e.id === id));
    bodyLog = bodyLog.filter((e) => e.id !== id);
    await saveBodyLog();
    closeOverlay('sheetBodyEntry');
    showToast('Medición eliminada', 'error');
    refreshAllViews();
  });
}

// =====================================================================
// RANGOS DE FUERZA
// =====================================================================

/** Mejor 1RM estimado (series de 1 a 12 reps) por ejercicio de referencia. */
function bestByLift(list = records) {
  const best = new Map();
  const bw = currentBodyweight();
  for (const r of list) {
    const lift = STD().liftForSet(r.ejercicio, r.peso, foldText);
    if (!lift) continue;
    const { id } = lift;
    const rm = STD().mark(id, lift.kg, r.reps, bw, calcular1RM);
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

/** Rango de un solo ejercicio, o null si no tiene tabla o falta tu perfil. */
function exerciseRank(name, ctx = rankContext(), best = bestByLift()) {
  if (!ctx) return null;
  const heavy = records.find((r) => r.ejercicio === name && r.peso > 0);
  const id = STD().liftForSet(name, heavy ? heavy.peso : 0, foldText)?.id;
  const b = id && best.get(id);
  const score = b ? STD().score(id, b.e1rm, ctx.bw, ctx.sex, ctx.age) : null;
  return score === null ? null : { score, tier: STD().tierFor(score) };
}

/**
 * Emblema del rango (rangos/<id>.svg), centrado en su hexágono: las alas se salen de la caja a propósito.
 * Sin rango va el marco vacío, y los niveles de series por semana siguen con la gema.
 */
function rankBadge(tier, size = 34) {
  const id = tier ? tier.id : 'sin';
  if (id) {
    const w = Math.round(size * (id === 'leyenda' ? 1.78 : 1.45));
    const off = Math.round((size - w) / 2);
    return `<span class="rank-badge" style="width:${size}px;height:${size}px" aria-hidden="true"><img src="rangos/${id}.svg" alt="" width="${w}" height="${w}" style="left:${off}px;top:${off}px"></span>`;
  }
  const c = tier.color;
  return `<svg class="rank-badge" width="${size}" height="${Math.round(size * 1.1)}" viewBox="0 0 40 44" aria-hidden="true">
    <polygon points="20,2 37,12 37,32 20,42 3,32 3,12" fill="${c}"/>
    <polygon points="20,2 37,12 20,22 3,12" fill="rgba(255,255,255,0.28)"/>
    <polygon points="3,12 20,22 20,42 3,32" fill="rgba(255,255,255,0.08)"/>
    <polygon points="37,12 37,32 20,42 20,22" fill="rgba(0,0,0,0.18)"/>
    <polygon points="20,13 28,18 28,27 20,32 12,27 12,18" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="1.6"/>
  </svg>`;
}

const byReps = (liftId) => Boolean(STD().LIFTS[liftId].reps);
const repsText = (n, liftId) => (liftId && STD().LIFTS[liftId].unit === 's' ? `${Math.ceil(n)} s` : `${Math.ceil(n)} ${Math.ceil(n) === 1 ? 'rep' : 'reps'}`);
/** Todas las metas de peso se muestran para las reps que él elige (8 si no ha elegido). */
const goalReps = () => settings.rankReps || 8;
const forGoal = (oneRm) => weightForReps(oneRm, goalReps());
const kgByReps = (oneRm) => `${formatKg(roundPlate(forGoal(oneRm)))} kg × ${goalReps()}`;

/** La meta en su unidad: "65 kg × 8" o "12 reps". */
const goalText = (liftId, v) => (byReps(liftId) ? repsText(v, liftId) : kgByReps(v));
const missingText = (liftId, v) => (byReps(liftId) ? repsText(Math.max(1, v), liftId) : `${formatKg(Math.max(0.5, Math.ceil(forGoal(v) * 2) / 2))} kg`);

function rankLineHtml(r, { compact = false } = {}) {
  if (r.status === 'no-standard') return '<span class="caption">Sin tabla de referencia para este músculo</span>';
  if (r.status === 'no-profile') return '<span class="caption">Completa tu sexo y tu peso para ver tu rango</span>';
  if (r.status === 'no-data') {
    const names = r.lifts.map((id) => STD().LIFTS[id].name);
    return `<span class="caption">Anota ${escapeHtml(names.slice(0, 2).join(' o '))} para tener rango</span>`;
  }
  const head = `<b style="color:${r.tier.color}">${r.tier.name}</b>`;
  const detail = `${escapeHtml(showName(r.liftName))}: ${byReps(r.liftId) ? repsText(r.e1rm, r.liftId) : kgByReps(r.e1rm)}${STD().LIFTS[r.liftId].near ? ' (aprox.)' : ''}`;
  return compact ? `${head} <span class="caption">${detail}</span>` : `${head}<span class="caption">${detail}</span>`;
}

function nextTierText(r) {
  if (r.status !== 'ok') return '';
  if (!r.next) return 'Rango máximo. Estás sobre el nivel élite para tu peso.';
  if (byReps(r.liftId)) return `Te faltan ${missingText(r.liftId, r.next.kgMissing)} en ${showName(r.liftName)} para ${r.next.tier.name} (${repsText(r.next.kgTarget, r.liftId)}).`;
  return `Te faltan ${missingText(r.liftId, r.next.kgMissing)} en ${showName(r.liftName)} para ${r.next.tier.name} (${kgByReps(r.next.kgTarget)}).`;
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
  let lifts = STD().MUSCLE_LIFTS[muscleId];
  if (!lifts) return '';
  const ctx = rankContext();
  if (!ctx) {
    return `<section class="ladder">
      <div class="ladder-head"><h4>Metas de rango</h4></div>
      ${rankProfilePromptHtml()}
    </section>`;
  }
  const best = bestByLift();
  // Los aproximados aparecen solo cuando los haces: si no, la lista no termina nunca
  lifts = lifts.filter((id) => !STD().LIFTS[id].near || best.has(id));
  const rank = muscleRank(muscleId, ctx, best);
  let liftId = ladderLift[muscleId];
  if (!lifts.includes(liftId)) liftId = rank.status === 'ok' ? rank.liftId : lifts.find((id) => best.has(id)) || lifts[0];
  const mine = best.get(liftId);
  const myScore = mine ? STD().score(liftId, mine.e1rm, ctx.bw, ctx.sex, ctx.age) : null;
  const tiers = STD().TIERS.slice(1);
  const nextIdx = myScore === null ? 0 : tiers.findIndex((t) => myScore < t.min);
  const inReps = byReps(liftId);
  const repsLabel = inReps ? 'repeticiones sin peso' : `${goalReps()} reps`;

  const rows = tiers.map((t, i) => {
    const kg1 = STD().kgForScore(liftId, t.min, ctx.bw, ctx.sex, ctx.age);
    const kg = roundPlate(forGoal(kg1));
    const done = myScore !== null && myScore >= t.min;
    const isNext = i === nextIdx;
    const cls = done ? 'done' : isNext ? 'next' : '';
    const missing = isNext && mine ? Math.max(0, kg1 - mine.e1rm) : null;
    return `<li class="ladder-row ${cls}" style="--tc:${t.color}">
      ${rankBadge(t, 50)}
      <span class="lr-kg">${inReps ? `${Math.ceil(kg1)}<small> ${repsText(kg1, liftId).split(' ')[1]}</small>` : `${formatKg(kg)}`}</span>
      <span class="lr-name">${t.name}</span>
      <span class="lr-tag">${done ? 'Logrado' : isNext ? (missing !== null ? `+${missingText(liftId, missing)}` : 'Tu meta') : ''}</span>
    </li>`;
  }).join('');
  // Hierro no tiene meta: es donde se parte, todo lo que está bajo Bronce
  const [start] = STD().TIERS;
  const kgBronze = STD().kgForScore(liftId, tiers[0].min, ctx.bw, ctx.sex, ctx.age);
  const startRow = `<li class="ladder-row ${myScore !== null && myScore >= tiers[0].min ? 'done' : ''}" style="--tc:${start.color}">
      ${rankBadge(start, 50)}
      <span class="lr-kg"><small>&lt;</small>${inReps ? Math.ceil(kgBronze) : formatKg(roundPlate(forGoal(kgBronze)))}</span>
      <span class="lr-name">${start.name}</span>
      <span class="lr-tag">${myScore === null ? 'Aquí partes' : myScore < tiers[0].min ? 'Estás aquí' : 'Superado'}</span>
    </li>`;

  const youLine = mine && inReps
    ? `Tu mejor marca: ${mine.rec.peso > 0 ? `${formatKg(mine.rec.peso)} kg ${isAssisted(mine.rec.ejercicio) ? 'de ayuda' : 'extra'} × ${mine.rec.reps}` : repsText(mine.rec.reps, liftId)}${isAssisted(mine.rec.ejercicio) ? (mine.e1rm >= 1 ? `, unas ${repsText(mine.e1rm, liftId)} sin ayuda` : ', aún no alcanza para una sin ayuda') : mine.e1rm > mine.rec.reps ? `, unas ${repsText(mine.e1rm, liftId)} sin peso` : ''}.`
    : mine
    ? `Tu mejor marca: ${formatKg(mine.rec.peso)} kg × ${mine.rec.reps}${mine.rec.reps === goalReps() ? '' : `, equivale a unos ${kgByReps(mine.e1rm)}`}.`
    : `Aún no anotas ${escapeHtml(showName(STD().LIFTS[liftId].name))}. La primera meta es Bronce.`;

  const many = lifts.length > 1;
  return `<section class="ladder plate wide">
    <div class="ladder-head">
      <h4>${escapeHtml(showName(STD().LIFTS[liftId].name))}</h4>
      ${many ? `<button type="button" class="btn-text small" data-ladder-pick aria-expanded="${ladderPick}">${ladderPick ? 'Cerrar' : 'Cambiar'}</button>` : ''}
    </div>
    ${many ? `<div class="chip-grid ladder-lifts${ladderPick ? '' : ' hidden'}">${lifts.map((id) => `<button type="button" class="chip-btn${id === liftId ? ' active' : ''}" data-ladder-lift="${id}">${escapeHtml(showName(STD().LIFTS[id].name))}</button>`).join('')}</div>` : ''}
    ${STD().LIFTS[liftId].near ? '<p class="caption ladder-db">Meta aproximada: no hay tabla de este ejercicio, se calcula con la de uno parecido.</p>' : ''}
    ${STD().LIFTS[liftId].dumbbell ? '<p class="caption ladder-db">Kilos de una mancuerna, no la suma de las dos. Anótalo igual en tus series.</p>' : ''}
    ${inReps ? `<p class="caption ladder-db">${STD().LIFTS[liftId].unit === 's' ? 'Segundos aguantando.' : 'Repeticiones seguidas con tu peso.'}${STD().LIFTS[liftId].hang || STD().LIFTS[liftId].load ? ' En kilos anota solo el lastre.' : ''}</p>` : `<div class="rep-pick" role="group" aria-label="Repeticiones de la meta">
      <span>Peso para hacer</span>
      <button type="button" data-ladder-step="-1" aria-label="Una rep menos"${goalReps() <= 1 ? ' disabled' : ''}>−</button>
      <b aria-live="polite">${goalReps()} ${goalReps() === 1 ? 'rep' : 'reps'}</b>
      <button type="button" data-ladder-step="1" aria-label="Una rep más"${goalReps() >= 12 ? ' disabled' : ''}>+</button>
    </div>`}
    <ol class="ladder-list" aria-label="Meta de cada rango, ${repsLabel}">${startRow}${rows}</ol>
    ${rank.status === 'ok' && rank.liftId === liftId && !inReps ? '' : `<p class="caption ladder-you">${youLine}</p>`}
  </section>`;
}

let ladderPick = false;       // lista de ejercicios de la escalera abierta

function bindRankLadder(root, muscleId, rerender) {
  // La tira parte en tu próxima meta, con el rango anterior a la vista
  const strip = root.querySelector('.ladder-list');
  const next = strip && strip.querySelector('.next');
  if (next) strip.scrollLeft = next.previousElementSibling.offsetLeft - strip.offsetLeft;
  const pick = root.querySelector('[data-ladder-pick]');
  if (pick) pick.addEventListener('click', () => { ladderPick = !ladderPick; haptic('tick'); rerender(); });
  root.querySelectorAll('[data-ladder-lift]').forEach((b) => b.addEventListener('click', () => {
    ladderLift[muscleId] = b.dataset.ladderLift;
    ladderPick = false;
    haptic('tick');
    rerender();
  }));
  root.querySelectorAll('[data-ladder-step]').forEach((b) => b.addEventListener('click', () => {
    settings.rankReps = Math.max(1, Math.min(12, goalReps() + Number(b.dataset.ladderStep)));
    window.WTDB.setSetting('rankReps', settings.rankReps);
    haptic('tick');
    rerender();
    refreshAllViews();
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
    quickSex = '';   // si después lo cambia en Mis datos, este no debe volver
    await saveProfile();
    await setTodayWeight(peso);
    haptic('success');
    showToast('Listo, ya tienes rangos');
    if (activeTab === 'cuerpo') renderBody();
    if (activeTab === 'musculos') renderMuscles();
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

let bodyLogAll = false;      // true con la lista de mediciones completa

/** Título de un bloque, con la misma franja que las comidas. */
const blockHead = (name, value) => `<div class="mc-head"><b class="mc-name">${name}</b><span class="mc-kcal">${value}</span></div>`;
/** Un número en su casilla. */
const numBox = (value, label, cls = '', attr = '') => `<${attr ? 'button type="button"' : 'div'} class="nb ${cls}" ${attr}><b>${value}</b><span>${label}</span></${attr ? 'button' : 'div'}>`;

/** Cuánto cambió un dato desde la medición anterior. */
function changeOf(field) {
  const [now, prev] = bodyLog.filter((e) => Number.isFinite(e[field])).sort(newestFirst);
  return prev ? round1(now[field] - prev[field]) : null;
}

/** De qué está hecho tu peso. El músculo se anota a mano, o llega con la app acompañante: por Health Connect no viene. */
/** % de músculo de una medición: con el peso de ese mismo día si lo hay. */
function muscleShare(e) {
  const p = bodyLog.filter((x) => x.fecha <= e.fecha && Number.isFinite(x.peso)).sort(newestFirst)[0] || latestWith('peso');
  return (e.musculo / p.peso) * 100;
}

/** Lo que se calcula con tu peso, tu grasa y tu estatura; null si falta algo. Lo usan Progreso y Salud. */
function bodyMath() {
  const w = latestWith('peso');
  const f = latestWith('grasa');
  const fat = w && f ? w.peso * (f.grasa / 100) : null;
  const lean = fat === null ? null : w.peso - fat;
  return { fat, lean, imc: w ? bmi(w.peso, profile.heightCm) : null, ffmi: lean && profile.heightCm ? lean / Math.pow(profile.heightCm / 100, 2) : null };
}

function renderBodyComp() {
  const el = document.getElementById('bodyComp');
  const w = latestWith('peso');
  const f = latestWith('grasa');
  const m = latestWith('musculo');
  if (!w) { el.innerHTML = ''; return; }
  const { fat, lean, imc, ffmi } = bodyMath();
  const latest = latestBody();
  const old = m && latest.fecha > m.fecha;
  const [m1, m0] = bodyLog.filter((e) => Number.isFinite(e.musculo)).sort(newestFirst);
  const pct = m1 ? muscleShare(m1) : null;
  const moved = (d) => (d ? `<i>${d > 0 ? '+' : '−'}${fmt1(Math.abs(d))}</i>` : '');
  const plate = (cls, name, value, move, under) => `<button type="button" class="plate ${cls}" data-muscle><span>${name}${moved(move)}</span><p><b>${fmt1(value)}</b> %</p><div class="xp-bar cells"><i style="width:${Math.min(100, value)}%"></i></div><small>${under}</small></button>`;
  const empty = (cls, name) => `<button type="button" class="plate ${cls} add" data-muscle><span>${name}</span>${addBtn()}</button>`;
  const more = [
    lean ? numBox(`${fmt1(lean)} kg`, 'Masa magra') : '',
    ffmi ? numBox(fmt1(ffmi), 'FFMI') : '',
    imc ? numBox(fmt1(imc), 'IMC') : ''
  ].filter(Boolean);
  const names = [lean ? 'Masa magra' : '', ffmi ? 'FFMI' : '', imc ? 'IMC' : ''].filter(Boolean);
  el.innerHTML = `<section class="plates" aria-label="Composición">
    ${!m && !f ? `<button type="button" class="plate wide add" data-muscle><span>Músculo y grasa</span><small>Anótalos si tu balanza los mide.</small>${addBtn()}</button>` : `${m ? plate('mus', 'Músculo', pct, m0 ? round1(pct - muscleShare(m0)) : 0, `${fmt1(m.musculo)} kg${old ? `, ${formatDateShort(m.fecha)}` : ''}`) : empty('mus', 'Músculo')}
    ${f ? plate('gra', 'Grasa', f.grasa, changeOf('grasa'), `${fmt1(fat)} kg`) : empty('gra', '% de grasa')}`}
    ${old && Number.isFinite(latest.grasa) ? `<button type="button" class="mc-btn ask" data-muscle>Anota tu músculo del ${formatDateShort(latest.fecha)}</button>` : ''}
    ${more.length ? `<details class="plate wide more"><summary>${names.join(', ').replace(/, ([^,]*)$/, ' e $1')}</summary><div class="pb-grid">${more.join('')}</div></details>` : ''}
  </section>`;
}

/** Abre la última medición con el cursor en el dato que falta. */
function openMuscleEntry() {
  openBodyEntry(latestBody());
  setTimeout(() => document.getElementById(latestWith('grasa') ? 'bodyMusculo' : 'bodyGrasa').focus(), 320);
}

/** Cuándo y con cuánto empezaste la meta. Las metas viejas no guardaban la fecha: parten en tu peso más lejano a ella. */
function goalStart() {
  const list = bodyLog.filter((e) => Number.isFinite(e.peso)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (!foodGoal || !list.length) return null;
  if (foodGoal.since) {
    const e = list.filter((x) => x.fecha <= foodGoal.since).pop() || list[0];
    return { fecha: foodGoal.since, kg: e.peso };
  }
  const down = foodGoal.target < list.at(-1).peso;
  const e = list.reduce((m, x) => ((down ? x.peso >= m.peso : x.peso <= m.peso) ? x : m));
  return { fecha: e.fecha, kg: e.peso };
}

let goalPlates = '';          // lo avanzado y lo que falta, para el bloque de la meta

/** Hacia dónde va tu peso según la meta guardada. */
function renderBodyGoal() {
  const el = document.getElementById('bodyGoal');
  const p = foodGoal && !foodGoal.reached ? projectWeight(foodGoal) : null;
  if (!foodGoal && currentBodyweight()) {
    el.innerHTML = `<section class="pb">${blockHead('Tu meta', '')}<p class="caption">Con una meta de peso verás aquí hacia dónde vas, semana a semana.</p>
      <button type="button" class="btn btn-secondary btn-full" data-food-goal>Calcular mi meta</button></section>`;
    return;
  }
  if (!p || p.points.length < 2) { el.innerHTML = ''; return; }
  const text = p.reached
    ? `<b>${weeksAheadText(p.weeks)}</b><span>Llegas ${p.weeks < 1.5 ? 'en una semana' : `en unas ${Math.round(p.weeks)} semanas`}, a este ritmo</span>`
    : p.stuck ? `Con ${fmtInt(currentGoal().kcal)} kcal te estabilizas cerca de los <b>${formatKg(round1(p.kg))} kg</b>.` : 'A este ritmo tomaría más de 3 años.';
  el.innerHTML = `${goalPlates}<section class="pb">${blockHead('Tu meta', `<b>${formatKg(p.target)}</b> kg`)}
    <p class="bg-text${p.reached ? ' when' : ''}">${text}</p>${projectionSvg(p)}${startRowHtml()}<button type="button" class="mc-btn" data-food-goal>Cambiar meta</button></section>`;
}

function startRowHtml() {
  const s = goalStart();
  if (!s) return '';
  const days = Math.round((parseISODate(todayISO()) - parseISODate(s.fecha)) / 86400000);
  const ago = days < 1 ? 'hoy' : days < 14 ? `hace ${days} ${days === 1 ? 'día' : 'días'}` : `hace ${Math.round(days / 7)} semanas`;
  const when = parseISODate(s.fecha).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
  return `<label class="bg-start"><span>Empezaste ${ago}<small>${when}, con ${formatKg(s.kg)} kg</small></span><b>Cambiar</b><input type="date" value="${s.fecha}" max="${todayISO()}" data-goal-since aria-label="Fecha en que empezaste tu meta" /></label>`;
}

async function setGoalSince(iso) {
  if (!foodGoal || !/^\d{4}-\d\d-\d\d$/.test(iso) || iso > todayISO()) return;
  foodGoal.since = iso;
  await window.WTDB.setSetting('food_goal', foodGoal);
  haptic('success');
  renderBody();
}

/** Perfil > Mis datos. */
function syncProfileInputs() {
  document.querySelectorAll('[data-sex]').forEach((b) => b.classList.toggle('active', b.dataset.sex === profile.sex));
  document.getElementById('profileAge').value = currentAge() || '';
  document.getElementById('profileHeight').value = profile.heightCm || '';
}

/** Lo que llevas de tu meta de peso, o null sin una meta en curso. */
function weightTrack(kg) {
  const target = foodGoal && !foodGoal.reached && foodGoal.objective !== 'mantener' ? foodGoal.target : 0;
  if (!target || Math.abs(kg - target) < 0.1) return null;
  const done = Math.max(0, (goalStart().kg - kg) * (target < kg ? 1 : -1));
  const left = Math.abs(kg - target);
  return { target, done, left, pct: Math.max(3, Math.round((done / (done + left)) * 100)) };
}

function renderBody() {
  const last = latestBody();
  const lastW = latestWith('peso');
  const hero = document.getElementById('bodyHero');

  const kg = (v) => formatKg(round1(v));
  if (!lastW) {
    hero.innerHTML = `${healthHead('weight', 'balanza', 'Peso')}<p class="caption">Con tu peso se calculan tu meta de calorías y el rango de cada músculo.</p>`;
  } else {
    const diff = changeOf('peso');
    // Tu camino: desde donde partiste (el registro más lejano a la meta) hasta la meta
    const way = weightTrack(lastW.peso);
    let track = '';
    goalPlates = '';
    if (way) {
      const { target, done, left } = way;
      track = `<div class="bh-track" aria-label="Camino a tu meta">
        <div class="bh-bar cells"><i style="width:${way.pct}%"></i></div>
        <p class="hero-foot"><span>Partiste en ${kg(goalStart().kg)}</span><span>Meta ${kg(target)}</span></p>
      </div>`;
      goalPlates = `<div class="plates"><div class="plate"><span>${target < lastW.peso ? 'Bajaste' : 'Subiste'}</span><p><b>${kg(done)}</b> kg</p></div><div class="plate"><span>Faltan</span><p><b>${kg(left)}</b> kg</p></div></div>`;
    }
    hero.innerHTML = `${healthHead('weight', 'balanza', 'Peso', `<span>${formatDateFriendly(lastW.fecha).toLowerCase()}</span>${diff ? `<span class="diff ${diff > 0 ? 'more' : 'less'}"><b>${fmt1(Math.abs(diff))} kg</b></span>` : ''}`)}
      <p class="fd-big"><b class="bh-num">${formatKg(lastW.peso)}</b> kg</p>
      ${track}`;
  }
  renderBodyComp();

  // Gráfico
  document.querySelectorAll('[data-body-chart]').forEach((b) => b.classList.toggle('active', b.dataset.bodyChart === bodyChartMode));
  const field = { peso: 'peso', grasa: 'grasa', musculo: 'musculo', cintura: 'cintura' }[bodyChartMode];
  const pts = bodyLog.filter((e) => Number.isFinite(e[field]))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((e) => ({ ts: parseISODate(e.fecha).getTime(), fecha: e.fecha, shortDate: formatDateShort(e.fecha), y: e[field], entry: e }));
  // Con un solo peso no hay nada que comparar: el gráfico aparece desde el segundo
  document.getElementById('bodyChartCard').classList.toggle('hidden', bodyLog.filter((e) => Number.isFinite(e.peso)).length < 2);
  if (!pts.length) document.getElementById('bodyChartReadout').innerHTML = '<span class="readout-muted">Todavía no anotas este dato</span>';
  if (bodyChart) bodyChart.setData({ mode: 'body', points: pts, noPr: true, unit: { peso: 'kg', grasa: '%', musculo: 'kg', cintura: 'cm' }[bodyChartMode] });

  renderBodyGoal();
  renderSleepProgress();
  renderVitalsProgress();
  renderSteps();

  // Mediciones: las últimas cinco o todas
  const list = document.getElementById('bodyLogList');
  const all = bodyLog.slice().sort(newestFirst);
  const items = bodyLogAll ? all : all.slice(0, 5);
  const more = document.getElementById('btnAllBodyLog');
  more.classList.toggle('hidden', all.length <= 5);
  more.textContent = bodyLogAll ? 'Ver menos' : `Ver las ${all.length}`;
  document.querySelector('#view-cuerpo .bl-head').classList.toggle('hidden', !items.length);
  list.innerHTML = items.length ? '' : '<p class="caption">Aquí verás también cómo van tu sueño y tus pasos.</p>';
  items.forEach((e) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'history-item';
    const parts = [];
    if (Number.isFinite(e.grasa)) parts.push(`${fmt1(e.grasa)} % grasa`);
    if (Number.isFinite(e.musculo)) parts.push(`${fmt1(e.musculo)} kg músculo`);
    if (Number.isFinite(e.cintura)) parts.push(`cintura ${fmt1(e.cintura)} cm`);
    if (e.hc?.length) parts.push(parts.length ? healthApp(e.app) : `Desde ${healthApp(e.app)}`);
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

/** Rango general: promedio de los puntajes de todos los músculos que tienen rango. */
function overallRank(ctx = rankContext(), best = bestByLift()) {
  if (!ctx) return null;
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

/** El nombre de tu rango, gigante, detrás de la figura. */
function rankHeadHtml(o) {
  if (!o.ok.length) return '<h2 class="or-tier none" aria-label="Todavía sin rango">Sin rango</h2>';
  return `<h2 class="or-tier" style="--tc:${o.tier.color}" aria-label="Tu rango es ${o.tier.name}">${o.tier.name}</h2>`;
}

/** Tus puntos y cuánto falta para el siguiente. */
function rankPointsHtml(o, hint = 'anota una serie de press banca, sentadilla o remo') {
  if (!o.ok.length) {
    return `<section class="or-hero none" aria-label="Puntos de rango">
    <p class="or-pts"><b>0</b><span>${hint}</span></p>
    <div class="or-bar"><i style="width:0"></i></div>
  </section>`;
  }
  const pts = rankPoints(o.avg);
  const span = o.next ? o.next.min - o.tier.min : 1;
  const pct = o.next ? Math.max(3, Math.min(100, Math.round(((o.avg - o.tier.min) / span) * 100))) : 100;
  return `<section class="or-hero" style="--tc:${o.tier.color}" aria-label="Puntos de rango">
    <p class="or-pts"><b>${pts.toLocaleString('es-CL')}</b><span>${o.next ? `faltan <strong>${(rankPoints(o.next.min) - pts).toLocaleString('es-CL')}</strong> para ${o.next.name}` : 'el rango máximo'}</span></p>
    <div class="or-bar"><i style="width:${pct}%"></i></div>
  </section>`;
}

/** La escalera completa con tu posición. Sus colores son los de la figura. */
function rankLadderListHtml(o) {
  const tiers = STD().TIERS;
  const cur = o && o.tier ? tiers.indexOf(o.tier) : -1;
  return `<ol class="or-ladder" aria-label="Rangos">${tiers.map((t, i) => `<li class="${i < cur ? 'past' : i === cur ? 'now' : 'future'}" style="--tc:${t.color}">
      ${rankBadge(t, i === cur ? 32 : 24)}
      <span>${t.name}</span>
      <small>${rankPoints(t.min).toLocaleString('es-CL')}</small>
    </li>`).join('')}</ol>`;
}

function onBodyChartPoint(point, vibrar) {
  const el = document.getElementById('bodyChartReadout');
  if (!point) return;
  if (vibrar) haptic('tick');
  const unit = { peso: 'kg', grasa: '%', musculo: 'kg', cintura: 'cm' }[bodyChartMode];
  el.innerHTML = `<strong>${formatDay(point.fecha)}</strong><span>${fmt1(point.y)} ${unit}</span>`;
}

function readProfile(p) {
  const aged = Number(p.age) >= 10 && Number(p.age) <= 100 && /^\d{4}-\d\d-\d\d$/.test(p.ageOn);
  return { ...(aged ? { age: Math.round(Number(p.age)), ageOn: p.ageOn } : {}), sex: p.sex === 'female' ? 'female' : p.sex === 'male' ? 'male' : '', birthYear: Number(p.birthYear) || 0, heightCm: Number(p.heightCm) || 0 };
}

/** Mediciones con fecha; un número que no se entiende queda vacío. */
function readBodyLog(list) {
  const num = (v) => (v !== null && v !== '' && Number(v) > 0 ? Number(v) : null);
  return (Array.isArray(list) ? list : []).filter((e) => e && typeof e === 'object' && normalizeDate(e.fecha)).map((e) => ({
    ...e, id: String(e.id || uid()), fecha: normalizeDate(e.fecha), peso: num(e.peso), grasa: num(e.grasa), musculo: num(e.musculo), cintura: num(e.cintura)
  })).filter((e) => e.peso || e.grasa || e.musculo || e.cintura);
}

function initBody(initSettings) {
  document.getElementById('bodyGoal').addEventListener('change', (e) => { if (e.target.matches('[data-goal-since]')) setGoalSince(e.target.value); });
  const p = initSettings.profile;
  if (p && typeof p === 'object') {
    profile = readProfile(p);
  }
  bodyLog = readBodyLog(initSettings.body_log);

  bodyChart = window.WTChart.createProgressChart(document.getElementById('bodyChart'), onBodyChartPoint);
  window.addEventListener('resize', () => { if (activeTab === 'cuerpo' && bodyChart) bodyChart.redraw(); });

  const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);
  on('btnAddBodyEntry', 'click', () => openBodyEntry(null));
  on('bodyComp', 'click', (e) => { if (e.target.closest('[data-muscle]')) { haptic('tick'); openMuscleEntry(); } });
  on('btnAllBodyLog', 'click', () => { bodyLogAll = !bodyLogAll; haptic('tick'); renderBody(); });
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
    renderPerfil();
  }));
  on('profileAge', 'change', async (e) => {
    const v = parseInt(e.target.value, 10);
    const ok = v >= 10 && v <= 100;
    if (!ok && e.target.value) showToast('Anota tu edad, entre 10 y 100', 'error');
    setAge(ok ? v : 0);
    await saveProfile();
    renderPerfil();
  });
  on('profileHeight', 'change', async (e) => {
    const h = parseNumberFlexible(e.target.value);
    profile.heightCm = h >= 120 && h <= 230 ? Math.round(h) : 0;
    if (!profile.heightCm && e.target.value) showToast('Anota la estatura en centímetros', 'error');
    await saveProfile();
    renderPerfil();
  });
}
