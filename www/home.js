'use strict';

/**
 * Hoy, Perfil, el encabezado y el botón +. Reúnen en un vistazo lo que viven en los otros
 * módulos (comida, ayuno, entrenamiento y cuerpo); aquí no se guarda nada propio.
 */

// =====================================================================
// ENCABEZADO
// =====================================================================

/** Lo de la derecha: la racha de la pantalla o, mirando otro día, el atajo para volver a hoy. */
function headerChip() {
  if (activeTab === 'comida') {
    if (viewDate() !== todayISO()) return { mode: 'today', text: 'Ir a hoy' };
    const s = foodStreaks().log;
    return { mode: 'streak', on: s.streak > 0, text: s.streak ? streakText(s.streak) : `${s.now} de ${foodDays} ${foodDays === 1 ? 'día' : 'días'}` };
  }
  if (activeTab === 'entrenar' && !session && trainMode === 'rutinas') {
    const { streak } = weekStats();
    return { mode: 'streak', on: streak > 0, text: streak ? streakText(streak) : 'Rachas' };
  }
  return null;
}

function renderHeader() {
  const el = (id) => document.getElementById(id);
  const meta = metaOf(activeTab);
  const today = activeTab === 'comida';
  // Eligiendo músculos para armar una sesión la pantalla es otra: sin secciones y con flecha
  const picking = activeTab === 'musculos' && multiMode;
  const t = today ? foodDayTitle(viewDate())
    : picking ? { main: 'Arma tu sesión', sub: '' }
      : { main: meta.title, sub: activeTab === 'entrenar' && session ? 'en curso' : '' };
  el('headerTitle').textContent = t.main;
  el('headerSubtitle').textContent = t.sub;
  el('btnHeaderBack').classList.toggle('hidden', !meta.up && !picking);
  document.querySelector('[data-subnav]').classList.toggle('hidden', navOf(activeTab) !== 'progreso' || picking);
  el('headerDate').classList.toggle('hidden', !today);
  if (today) el('headerDate').value = viewDate();
  const chip = headerChip();
  const b = el('headerStreak');
  b.classList.toggle('hidden', !chip);
  if (!chip) return;
  b.dataset.mode = chip.mode;
  b.classList.toggle('on', Boolean(chip.on));
  b.setAttribute('aria-label', chip.mode === 'today' ? 'Volver a hoy' : `Racha: ${chip.text}. Ver rachas`);
  b.innerHTML = `${chip.mode === 'streak' ? FAIL_ICON : ''}${chip.text}`;
}

// =====================================================================
// HOY: AYUNO, ENTRENO Y PESO
// =====================================================================

const todayRowHtml = ({ act, cls = '', icon, tint, title, sub, btn = '', primary = false, pct = null }) => `<div class="td-row ${cls}" style="--tint:${tint}">
    ${emblem(icon, tint)}
    <button type="button" class="td-main" data-today="${act}"><b>${title}</b><span>${sub}</span></button>
    ${btn ? `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-secondary'} btn-sm" data-today="${act}-go">${btn}</button>` : ''}
    ${pct === null ? '' : `<i style="width:${pct}%"></i>`}
  </div>`;

function fastRowHtml() {
  const st = fastState();
  const base = { act: 'fast', icon: 'luna', tint: TINTS.ayuno };
  if (st.mode === 'fasting') {
    return todayRowHtml({ ...base, cls: 'on', title: `En ayuno hasta las ${clockText(st.end)}`, sub: `<span id="fastStripLeft">Faltan ${spanText(st.left)}</span>`, btn: 'Ver', pct: Math.round(st.pct * 100) });
  }
  if (st.mode === 'eating') {
    return todayRowHtml({ ...base, cls: 'ok', title: 'Ayuno cumplido', sub: `Puedes comer hasta las ${clockText(st.until)}`, btn: 'Ver' });
  }
  const h = fastPlan();
  return todayRowHtml({ ...base, title: `Ayuno ${planName(h)}`, sub: `De ${fasting.from} a ${clockPlus(fasting.from, h)}`, btn: 'Empezar' });
}

function trainRowHtml() {
  const base = { act: 'train', icon: 'pesa', tint: TINTS.entreno };
  if (session) {
    const n = sessionSetCount();
    const tint = sessionColor(new Set(session.exercises.map((ex) => ex.name)));
    return todayRowHtml({ ...base, tint, cls: 'go', title: `<span class="up">${escapeHtml(session.name)}</span> en curso`, sub: `${n} ${n === 1 ? 'serie hecha' : 'series hechas'}`, btn: 'Seguir', primary: true });
  }
  const w = weekStats();
  const week = `${w.trained} de ${weekGoal} ${weekGoal === 1 ? 'día' : 'días'}`;
  if (w.trainedDays.has(w.today)) {
    const rows = records.filter((r) => r.fecha === w.today);
    const names = new Set(rows.map((r) => r.ejercicio));
    const name = routineForDay(names) || 'Entreno';
    return todayRowHtml({ ...base, tint: sessionColor(names), cls: 'ok', title: `<span class="up">${escapeHtml(name)}</span> listo`, sub: `${rows.length} ${rows.length === 1 ? 'serie' : 'series'} hoy, ${week}` });
  }
  const next = nextRoutine();
  if (!next) return todayRowHtml({ ...base, title: 'Entrenar', sub: 'Crea tu primera rutina', btn: 'Ver' });
  const r = next.routine;
  base.tint = routineGroupColor(r);
  // Con la meta de la semana cumplida, la siguiente queda a mano pero sin apurarte
  if (w.thisWeekMet) return todayRowHtml({ ...base, title: `Sigue <span class="up">${escapeHtml(r.name)}</span>`, sub: `Semana cumplida, ${w.trained} de ${weekGoal} ${weekGoal === 1 ? 'día' : 'días'}`, btn: 'Empezar' });
  return todayRowHtml({ ...base, cls: 'go', title: `Toca <span class="up">${escapeHtml(r.name)}</span>`, sub: `${routineMinutes(r)} min, ${week}`, btn: 'Empezar', primary: true });
}

/** Solo aparece cuando hace falta: la meta se ajusta con el peso que registras. */
function weighRowHtml() {
  if (!foodGoal) return '';
  const last = latestWith('peso');
  const days = last ? Math.round((parseISODate(todayISO()) - parseISODate(last.fecha)) / 86400000) : null;
  if (days !== null && days < 7) return '';
  return todayRowHtml({ act: 'weigh', icon: 'balanza', tint: TINTS.peso, title: 'Toca pesarte', sub: days === null ? 'Aún no registras tu peso' : `Último peso hace ${days} días`, btn: 'Anotar' });
}

let todayFast = '';          // estado del ayuno que se está mostrando en Hoy

function renderToday() {
  todayFast = fastState().mode;
  document.getElementById('todayRows').innerHTML = viewDate() === todayISO() ? fastRowHtml() + trainRowHtml() + weighRowHtml() : '';
}

function onTodayAction(act) {
  haptic('tick');
  if (act === 'fast') switchTab('ayuno');
  else if (act === 'fast-go') {
    const idle = fastState().mode === 'idle';
    switchTab('ayuno');
    const start = idle && document.querySelector('#fastMain [data-fast-start]');
    if (start) start.click();
  } else if (act === 'train') switchTab('entrenar');
  else if (act === 'train-go') {
    const next = session ? null : nextRoutine();
    if (next) startSessionFromRoutine(next.routine);
    else switchTab('entrenar');
  } else openBodyEntry(null);
}

// =====================================================================
// BOTÓN +
// =====================================================================

function openQuickAdd() {
  // Desde otra pestaña siempre se anota en el día de hoy
  if (activeTab !== 'comida') foodDate = '';
  const last = latestWith('peso');
  const other = viewDate() === todayISO() ? '' : `, ${foodDayTitle(viewDate()).main.toLowerCase()}`;
  document.getElementById('quickMeal').textContent = `A ${mealName(mealForNow())}${other}`;
  document.getElementById('quickWeight').textContent = last ? `Último: ${formatKg(last.peso)} kg` : 'Primera medición';
  document.getElementById('quickSet').classList.toggle('hidden', Boolean(session));
  openOverlay('sheetQuick');
}

// =====================================================================
// PERFIL
// =====================================================================

function profileText() {
  const age = currentAge();
  const parts = [profile.sex === 'female' ? 'Mujer' : profile.sex === 'male' ? 'Hombre' : '', age ? `${age} años` : '', profile.heightCm ? `${profile.heightCm} cm` : ''].filter(Boolean);
  return parts.length === 3 ? parts.join(', ') : `${parts.length ? `${parts.join(', ')}. ` : ''}Faltan datos`;
}

function goalCardHtml() {
  const goal = currentGoal();
  if (!goal) {
    return `<section class="pf-goal">
      <h2>Tu meta</h2>
      <p class="caption">Calcula cuántas calorías y proteína te tocan según tu cuerpo, tu actividad y tu objetivo.</p>
      <button type="button" class="btn btn-primary btn-full" data-food-goal>Calcular mi meta</button>
    </section>`;
  }
  return `<section class="pf-goal">
    <div class="pf-goal-head"><h2>Tu meta</h2><button type="button" class="btn-text small" data-food-goal>Cambiar</button></div>
    <div class="pf-goal-num"><p><b>${fmtInt(goal.kcal)}</b> kcal</p><p><b>${fmtInt(goal.protein)}</b> g prot</p></div>
    ${goal.carb ? `<div class="pf-goal-num small"><p><b>${fmtInt(goal.carb)}</b> g carbos</p><p><b>${fmtInt(goal.fat)}</b> g grasas</p></div>` : ''}
    <p class="caption">${goalSummaryText()}</p>
  </section>`;
}

function renderPerfil() {
  const set = (id, text) => { document.getElementById(id).textContent = text; };
  document.getElementById('pfGoal').innerHTML = goalCardHtml();
  set('pfDatosSub', profileText());
  set('pfSemanaSub', `${weekGoal} ${weekGoal === 1 ? 'entreno' : 'entrenos'}, ${foodDays} ${foodDays === 1 ? 'día' : 'días'} de registro`);
  set('pfEquipoSub', CAT().EQUIPMENT.filter((e) => settings.equipment.includes(e.id)).map((e) => e.name).join(', ') || 'Nada elegido');
  set('pfRutinasSub', `${routines.length} ${routines.length === 1 ? 'rutina' : 'rutinas'}, ${getExerciseStats().size || 0} ejercicios con series`);
  set('pfAyunoSub', `${planName(fastPlan())}${fasting.remind ? `, recordatorio a las ${fasting.from}` : ', sin recordatorio'}`);
  set('pfUpdateSub', `Versión instalada ${APP_VERSION}`);
  set('pfPantallaSub', `${settings.keepAwake ? 'Siempre encendida' : 'Se apaga sola'}, ${settings.haptics ? 'con' : 'sin'} vibración`);
  syncProfileInputs();
  renderSettingsStats();
  renderEquipmentChips();
  renderBackupStatus();
}

/** Abre una sección de Perfil y la deja a la vista. */
function openPerfilSection(id) {
  switchTab('ajustes');
  const box = document.getElementById(id);
  box.open = true;
  setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
}

// =====================================================================
// INICIO
// =====================================================================

function initHome() {
  const el = (id) => document.getElementById(id);
  const on = (id, ev, fn) => el(id).addEventListener(ev, fn);

  paintEmblems();
  on('btnHeaderBack', 'click', () => { haptic('tick'); handleBack(); });
  on('headerStreak', 'click', () => {
    if (el('headerStreak').dataset.mode === 'today') setFoodDate(todayISO());
    else openStreaks();
  });
  on('headerDate', 'change', (e) => { if (parseISODate(e.target.value)) setFoodDate(e.target.value); });
  // En Android el calendario se abre solo al tocar el campo; en el computador hay que pedirlo
  on('headerDate', 'click', (e) => {
    if (!matchMedia('(pointer: fine)').matches) return;
    try { e.target.showPicker(); } catch {}
  });

  on('todayRows', 'click', (e) => {
    const b = e.target.closest('[data-today]');
    if (b) onTodayAction(b.dataset.today);
  });

  on('btnQuickAdd', 'click', () => { haptic('tick'); openQuickAdd(); });
  on('btnFoodSearch', 'click', () => { closeOverlay('sheetQuick'); openFoodPicker(); });
  on('btnScanFood', 'click', () => { closeOverlay('sheetQuick'); openScanner(); });
  on('btnQuickWeight', 'click', () => { closeOverlay('sheetQuick'); openBodyEntry(null); });
  on('quickSet', 'click', () => {
    closeOverlay('sheetQuick');
    trainMode = 'suelta';
    switchTab('entrenar');
    renderEntryPanel();
  });

  for (const id of ['pfGoal', 'bodyGoal']) on(id, 'click', (e) => { if (e.target.closest('[data-food-goal]')) openFoodGoal(); });
  on('pfSemana', 'click', openStreaks);
  on('pfAyuno', 'click', () => switchTab('ayuno'));
  // Una sección abierta a la vez, también en WebView antiguos que no conocen <details name>
  document.querySelectorAll('details.pf').forEach((d) => d.addEventListener('toggle', () => {
    if (d.open) document.querySelectorAll('details.pf[open]').forEach((x) => { if (x !== d) x.open = false; });
  }));
}
