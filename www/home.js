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
  if (activeTab === 'musculos' && !multiMode) return { mode: 'build', text: 'Armar sesión' };
  return null;
}

/** Menú al lado del título: en Progreso, Músculos elige qué muestra la figura. */
function toggleHeaderMenu(open) {
  const list = document.getElementById('headerMenuList');
  const was = !list.classList.contains('hidden');
  list.classList.toggle('hidden', !open);
  document.getElementById('headerMenu').setAttribute('aria-expanded', String(open));
  if (open) list.style.top = `${document.querySelector('.app-header').getBoundingClientRect().bottom + 6}px`;
  if (open) motion(list, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'ease-out' });
  return was;
}

function renderHeader() {
  const el = (id) => document.getElementById(id);
  const meta = metaOf(activeTab);
  const today = activeTab === 'comida';
  // Eligiendo músculos para armar una sesión la pantalla es otra: sin secciones y con flecha
  const picking = activeTab === 'musculos' && multiMode;
  const t = today ? { main: meta.title, sub: foodDayTitle(viewDate()) }
    : picking ? { main: 'Arma tu sesión', sub: '' }
      : { main: meta.title, sub: activeTab === 'entrenar' && session ? 'en curso' : '' };
  el('headerTitle').textContent = t.main;
  el('headerSubtitle').textContent = t.sub;
  el('btnHeaderBack').classList.toggle('hidden', !meta.up && !picking);
  document.querySelector('[data-subnav]').classList.toggle('hidden', navOf(activeTab) !== 'progreso' || picking);
  el('headerDate').classList.toggle('hidden', !today);
  if (today) el('headerDate').value = viewDate();
  const menu = activeTab === 'musculos' && !multiMode;
  el('headerMenu').classList.toggle('hidden', !menu);
  el('headerMenu').textContent = muscleRange === 'rank' ? 'Rango' : `${muscleRange} días`;
  if (!menu) toggleHeaderMenu(false);
  const chip = headerChip();
  const b = el('headerStreak');
  b.classList.toggle('hidden', !chip);
  if (!chip) return;
  b.dataset.mode = chip.mode;
  b.classList.toggle('on', Boolean(chip.on));
  b.setAttribute('aria-label', chip.mode === 'today' ? 'Volver a hoy' : chip.mode === 'build' ? 'Armar una sesión por músculos' : `Racha: ${chip.text}. Ver rachas`);
  b.innerHTML = `${chip.mode === 'streak' ? FAIL_ICON : ''}${chip.text}`;
}

// =====================================================================
// COMIDA: AYUNO Y PESO
// =====================================================================

const todayRowHtml = ({ act, cls = '', icon, tint, title, sub, btn = '', primary = false, pct = null, order = 90 }) => `<div class="td-row ${cls}" style="--tint:${tint};order:${order}">
    ${emblem(icon, tint)}
    <button type="button" class="td-main" data-today="${act}"><b>${title}</b><span>${sub}</span></button>
    ${btn ? `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-secondary'} btn-sm" data-today="${act}-go">${btn}</button>` : ''}
    ${pct === null ? '' : `<i style="width:${pct}%"></i>`}
  </div>`;

function fastRowHtml() {
  const st = fastState();
  const base = { act: 'fast', icon: 'luna', tint: TINTS.ayuno };
  if (st.mode === 'fasting') {
    return todayRowHtml({ ...base, cls: 'on', order: 0, title: `Ayuno hasta las ${clockText(st.end)}`, sub: `<span id="fastStripLeft">Faltan ${spanText(st.left)}</span>`, btn: 'Ver', pct: Math.round(st.pct * 100) });
  }
  if (st.mode === 'eating') {
    return todayRowHtml({ ...base, cls: 'ok', order: 0, title: 'Ayuno cumplido', sub: `Puedes comer hasta las ${clockText(st.until)}`, btn: 'Ver' });
  }
  const h = fastPlan();
  return todayRowHtml({ ...base, title: `Ayuno ${planName(h)}`, sub: `De ${fasting.from} a ${clockPlus(fasting.from, h)}`, btn: 'Empezar' });
}

/** Solo aparece cuando hace falta: la meta se ajusta con el peso que registras. */
function weighRowHtml() {
  if (!foodGoal) return '';
  const last = latestWith('peso');
  const days = last ? Math.round((parseISODate(todayISO()) - parseISODate(last.fecha)) / 86400000) : null;
  if (days !== null && days < 7) return '';
  return todayRowHtml({ act: 'weigh', order: 80, icon: 'balanza', tint: TINTS.peso, title: 'Toca pesarte', sub: days === null ? 'Aún no registras tu peso' : `Último peso hace ${days} días`, btn: 'Anotar' });
}

let todayFast = '';          // estado del ayuno que se está mostrando en Hoy

function renderToday() {
  todayFast = fastState().mode;
  document.getElementById('todayRows').innerHTML = viewDate() === todayISO() ? fastRowHtml() + weighRowHtml() : '';
}

function onTodayAction(act) {
  haptic('tick');
  if (act === 'fast') switchTab('ayuno');
  else if (act === 'fast-go') {
    const idle = fastState().mode === 'idle';
    switchTab('ayuno');
    const start = idle && document.querySelector('#fastMain [data-fast-start]');
    if (start) start.click();
  } else openBodyEntry(null);
}

// =====================================================================
// BOTÓN +
// =====================================================================

function openQuickAdd() {
  // Desde otra pestaña siempre se anota en el día de hoy
  if (activeTab !== 'comida') foodDate = '';
  const last = latestWith('peso');
  const other = viewDate() === todayISO() ? '' : `, ${foodDayTitle(viewDate()).toLowerCase()}`;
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

/** Tu meta, como una fila más de Perfil. */
function goalRowHtml() {
  const goal = currentGoal();
  const p = goal && !foodGoal.reached ? projectWeight(foodGoal) : null;
  const text = goal && foodGoal.reached ? `Llegaste a ${formatKg(foodGoal.target)} kg. Ahora ${fmtInt(goal.kcal)} kcal` : goal ? `${fmtInt(goal.kcal)} kcal, ${goal.ranges ? rangeText(goal.ranges.protein) : fmtInt(goal.protein)} g de proteína${p ? `, hacia ${formatKg(p.target)} kg` : ''}` : 'Calcula tus calorías y tu proteína';
  return `<button type="button" class="pf pf-link" data-food-goal>${emblem('plato', 'var(--food)', 38)}<span class="pf-t">${goal ? 'Mi meta' : 'Calcular mi meta'}</span><span class="pf-s">${text}</span><svg class="pf-chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>`;
}

/** Tu carta de jugador: rango, puntos y lo que llevas. */
function playerCardHtml() {
  const o = overallRank();
  const tier = o && o.tier;
  const w = weekStats();
  const total = records.reduce((acc, r) => acc + r.peso * r.reps, 0);
  const stat = (value, unit, label) => `<div class="pc-stat"><p><b>${value}</b>${unit ? `<small>${unit}</small>` : ''}</p><span>${label}</span></div>`;
  const tons = total >= 10000;
  return `<div class="pc-top">${rankBadge(tier || null, 92)}
      <div class="pc-name"><h2>${tier ? tier.name : 'Sin rango'}</h2>
      <p>${tier ? `<b>${rankPoints(o.avg).toLocaleString('es-CL')}</b> puntos` : o ? 'Anota series y aparece tu rango' : 'Completa Mis datos para verlo'}</p></div></div>
    <div class="pc-stats">${stat(w.streak, w.streak === 1 ? 'semana' : 'semanas', 'de racha')}${stat(w.trainedDays.size, '', w.trainedDays.size === 1 ? 'entreno' : 'entrenos')}${stat(tons ? fmt1(total / 1000) : fmtInt(total), tons ? 't' : 'kg', 'levantados')}</div>`;
}

function renderPerfil() {
  const set = (id, text) => { document.getElementById(id).textContent = text; };
  document.getElementById('pfGoal').innerHTML = goalRowHtml();
  const card = document.getElementById('pfCard');
  card.innerHTML = playerCardHtml();
  card.style.setProperty('--tc', overallRank()?.tier?.color || '');
  set('pfDatosSub', profileText());
  set('pfSemanaSub', `${weekGoal} ${weekGoal === 1 ? 'entreno' : 'entrenos'}, ${foodDays} ${foodDays === 1 ? 'día' : 'días'} de registro`);
  set('pfEquipoSub', CAT().EQUIPMENT.filter((e) => settings.equipment.includes(e.id)).map((e) => e.name).join(', ') || 'Nada elegido');
  set('pfRutinasSub', `${routines.length} ${routines.length === 1 ? 'rutina' : 'rutinas'}, ${getExerciseStats().size || 0} ejercicios con series`);
  set('pfAyunoSub', `${planName(fastPlan())}${fasting.remind ? `, recordatorio a las ${fasting.from}` : ', sin recordatorio'}`);
  set('pfUpdateSub', isWeb() ? `Versión ${APP_VERSION}, se actualiza sola` : `Versión instalada ${APP_VERSION}`);
  set('pfPantallaSub', `${settings.keepAwake ? 'Encendida al entrenar' : 'Se apaga sola'}${isWeb() && !navigator.vibrate ? '' : `, ${settings.haptics ? 'con' : 'sin'} vibración`}`);
  renderHealthRow();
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
  on('headerMenu', 'click', () => toggleHeaderMenu(document.getElementById('headerMenuList').classList.contains('hidden')));
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#headerMenuList, #headerMenu')) toggleHeaderMenu(false); });
  on('headerStreak', 'click', () => {
    if (el('headerStreak').dataset.mode === 'build') {
      multiMode = true;
      multiFromTrain = false;
      haptic('tick');
      renderMuscles();
      return;
    }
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
