'use strict';

/**
 * Entrenamiento: rutinas editables, sesión en curso con hoja de series, serie suelta,
 * temporizador de descanso, músculos por ejercicio (editor sobre la figura), pestaña
 * Músculos y sesiones armadas por músculo.
 * Comparte el estado global de app.js (records, settings, haptic, showToast, …).
 * app.js llama a initTraining() al iniciar.
 */

const ALL_EQUIPMENT = ['barra', 'mancuernas', 'banco', 'trx', 'corporal'];
const DEFAULT_REST = 90;
const WEEK_TARGET_SETS = 10;
const REST_OPTIONS = [45, 60, 90, 120, 150, 180, 240];

let exerciseMeta = {};          // { [nombre]: { primary: [], secondary: [] } }
let routines = [];              // [{ id, name, desc, items: [{ name, sets, reps, rest }] }]
let session = null;             // entrenamiento en curso (ver startSession)
let trainMode = 'rutinas';      // 'rutinas' | 'suelta'
let muscleRange = 7;
let multiMode = false;
const multiSelected = new Set();
let pickerGroupFilter = 'all';
let muscleEditTarget = '';
let muscleEditState = new Map(); // id → 'primary' | 'secondary'
let routineSheetTarget = null;  // rutina abierta en la hoja de detalle
let routineDraft = null;        // rutina en edición
let swapIndex = -1;             // ejercicio de la sesión que se va a cambiar
let lastSummaryDiff = null;
const rest = { end: 0, total: 0, timer: null };
let clockTimer = null;

const CAT = () => window.WTCatalog;
const clone = (o) => JSON.parse(JSON.stringify(o));
const newId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

// =====================================================================
// MÚSCULOS DE UN EJERCICIO
// =====================================================================

function getExerciseMuscles(name) {
  const own = exerciseMeta[name];
  if (own && (own.primary.length || own.secondary.length)) {
    return { primary: own.primary, secondary: own.secondary, source: 'user' };
  }
  const cat = CAT().findExercise(name);
  if (cat) return { primary: cat.primary, secondary: cat.secondary, source: 'catalog' };
  return { primary: [], secondary: [], source: 'none' };
}

function muscleTagsHtml(name, { max = 6, compact = false } = {}) {
  const m = getExerciseMuscles(name);
  const tags = [
    ...m.primary.map((id) => ({ id, role: 'primary' })),
    ...m.secondary.map((id) => ({ id, role: 'secondary' }))
  ];
  if (!tags.length) return '';
  const shown = tags.slice(0, max).map(({ id, role }) => {
    const mu = CAT().muscle(id);
    if (!mu) return '';
    return `<span class="mtag ${role}${compact ? ' compact' : ''}" style="--mc:${CAT().muscleColor(id)}">${escapeHtml(mu.name)}</span>`;
  });
  const extra = tags.length > max ? `<span class="mtag more">+${tags.length - max}</span>` : '';
  return shown.join('') + extra;
}

async function saveExerciseMeta() {
  await window.WTDB.setSetting('exercise_meta', exerciseMeta);
}

async function renameExerciseMeta(oldName, newName) {
  if (exerciseMeta[oldName]) {
    if (!exerciseMeta[newName]) exerciseMeta[newName] = exerciseMeta[oldName];
    delete exerciseMeta[oldName];
    await saveExerciseMeta();
  }
  // Las rutinas y la sesión en curso siguen apuntando al ejercicio renombrado
  let touched = false;
  routines.forEach((r) => r.items.forEach((it) => {
    if (it.name === oldName) { it.name = newName; touched = true; }
  }));
  if (touched) await saveRoutines();
  if (session) {
    session.exercises.forEach((ex) => { if (ex.name === oldName) ex.name = newName; });
    await saveSession();
  }
}

async function deleteExerciseMeta(name) {
  if (exerciseMeta[name]) {
    delete exerciseMeta[name];
    await saveExerciseMeta();
  }
}

function renderSelectedExerciseMuscles() {
  const wrap = document.getElementById('selectedExerciseMuscles');
  const btn = document.getElementById('btnEditMuscles');
  if (!wrap || !btn) return;
  if (!selectedExerciseEntry) {
    wrap.innerHTML = '';
    btn.classList.add('hidden');
    return;
  }
  btn.classList.remove('hidden');
  const html = muscleTagsHtml(selectedExerciseEntry, { max: 4 });
  wrap.innerHTML = html || '<span class="caption">Sin músculos asignados</span>';
  btn.textContent = html ? 'Editar músculos' : 'Asignar músculos';
}

// ---------- Editor de músculos sobre la figura ----------

function openMuscleEditor(name) {
  muscleEditTarget = name;
  const m = getExerciseMuscles(name);
  muscleEditState = new Map();
  m.primary.forEach((id) => muscleEditState.set(id, 'primary'));
  m.secondary.forEach((id) => muscleEditState.set(id, 'secondary'));
  document.getElementById('muscleEditTitle').textContent = name;
  const cat = CAT().findExercise(name);
  document.getElementById('btnResetMuscles').classList.toggle('hidden', !(cat && exerciseMeta[name]));
  renderMuscleEditor(true);
  openOverlay('sheetMuscleEdit');
}

function cycleMuscle(id) {
  const cur = muscleEditState.get(id);
  if (!cur) muscleEditState.set(id, 'primary');
  else if (cur === 'primary') muscleEditState.set(id, 'secondary');
  else muscleEditState.delete(id);
  haptic('tick');
  renderMuscleEditor(false);
}

function editorFill(id) {
  const role = muscleEditState.get(id);
  return { color: CAT().muscleColor(id), opacity: role === 'primary' ? 1 : role === 'secondary' ? 0.42 : 0, role };
}

function renderMuscleEditor(full) {
  const mapEl = document.getElementById('muscleEditMap');
  const selected = new Set(muscleEditState.keys());
  if (full || !mapEl.firstElementChild) {
    window.WTBodyMap.render(mapEl, { fill: editorFill, selected, onSelect: cycleMuscle });
  } else {
    window.WTBodyMap.paint(mapEl.firstElementChild, { fill: editorFill, selected });
  }

  const chips = document.getElementById('muscleEditChips');
  chips.innerHTML = '';
  if (!muscleEditState.size) {
    chips.innerHTML = '<p class="caption">Ningún músculo marcado.</p>';
  }
  const order = (id) => CAT().MUSCLES.findIndex((m) => m.id === id);
  [...muscleEditState.entries()]
    .sort((a, b) => (a[1] === b[1] ? order(a[0]) - order(b[0]) : a[1] === 'primary' ? -1 : 1))
    .forEach(([id, role]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `mtag ${role}`;
      b.style.setProperty('--mc', CAT().muscleColor(id));
      b.innerHTML = `${escapeHtml(CAT().muscle(id).name)}<small>${role === 'primary' ? 'principal' : 'secundario'}</small>`;
      b.addEventListener('click', () => cycleMuscle(id));
      chips.appendChild(b);
    });
}

async function saveMuscleEditor() {
  const primary = [];
  const secondary = [];
  muscleEditState.forEach((role, id) => (role === 'primary' ? primary : secondary).push(id));
  exerciseMeta[muscleEditTarget] = { primary, secondary };
  await saveExerciseMeta();
  closeOverlay('sheetMuscleEdit');
  haptic('success');
  showToast(primary.length || secondary.length ? 'Músculos guardados' : 'Músculos quitados');
  refreshAllViews();
}

async function resetMuscleEditor() {
  await deleteExerciseMeta(muscleEditTarget);
  closeOverlay('sheetMuscleEdit');
  showToast('Usando los músculos del catálogo');
  refreshAllViews();
}

// =====================================================================
// EQUIPO
// =====================================================================

function hasEquipment(ex) {
  const eq = settings.equipment || ALL_EQUIPMENT;
  return ex.equipment.every((e) => eq.includes(e));
}

function renderEquipmentChips() {
  const wrap = document.getElementById('equipmentChips');
  if (!wrap) return;
  wrap.innerHTML = '';
  CAT().EQUIPMENT.forEach((e) => {
    const on = settings.equipment.includes(e.id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `eqchip${on ? ' on' : ''}`;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = e.name;
    b.addEventListener('click', async () => {
      settings.equipment = on ? settings.equipment.filter((x) => x !== e.id) : settings.equipment.concat(e.id);
      await window.WTDB.setSetting('equipment', settings.equipment);
      haptic('tick');
      renderEquipmentChips();
    });
    wrap.appendChild(b);
  });
}

// =====================================================================
// SELECTOR: TUS EJERCICIOS + CATÁLOGO
// =====================================================================

function exerciseMatchesGroup(name) {
  if (pickerGroupFilter === 'all') return true;
  const m = getExerciseMuscles(name);
  return m.primary.some((id) => CAT().muscle(id)?.group === pickerGroupFilter);
}

function renderPickerFilters() {
  const wrap = document.getElementById('pickerFilters');
  const opts = [{ id: 'all', name: 'Todos', color: '' }].concat(CAT().GROUPS);
  wrap.innerHTML = '';
  opts.forEach((g) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `filter-chip${pickerGroupFilter === g.id ? ' active' : ''}`;
    if (g.color) b.style.setProperty('--mc', g.color);
    b.innerHTML = `${g.color ? '<i class="gdot"></i>' : ''}${escapeHtml(g.name)}`;
    b.addEventListener('click', () => {
      pickerGroupFilter = g.id;
      haptic('tick');
      renderPickerFilters();
      renderExercisePickerList(document.getElementById('pickerSearch').value);
    });
    wrap.appendChild(b);
  });
}

function appendCatalogToPicker(listEl, qFold, ownNames) {
  const ownFold = new Set(ownNames.map((n) => foldText(n)));
  const items = CAT().EXERCISES.filter((e) =>
    hasEquipment(e) &&
    !ownFold.has(foldText(e.name)) &&
    (!qFold || foldText(e.name).includes(qFold)) &&
    exerciseMatchesGroup(e.name)
  );
  if (!items.length) return 0;
  const h = document.createElement('p');
  h.className = 'list-heading';
  h.textContent = 'Del catálogo';
  listEl.appendChild(h);
  items.forEach((e) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'picker-item';
    const eqNames = e.equipment.map((id) => CAT().EQUIPMENT.find((x) => x.id === id)?.name).join(', ');
    btn.innerHTML = `
      <div class="picker-item-left">
        <span class="picker-item-name">${escapeHtml(e.name)}</span>
        <span class="picker-item-sub">${escapeHtml(eqNames)}</span>
        <span class="muscle-tags">${muscleTagsHtml(e.name, { max: 3, compact: true })}</span>
      </div>
      <span class="picker-add" aria-hidden="true">+</span>`;
    btn.addEventListener('click', () => selectExerciseFromPicker(e.name, true));
    listEl.appendChild(btn);
  });
  return items.length;
}

/** Modos del selector que no son "serie suelta" ni "progreso". Devuelve true si lo manejó. */
function handlePickerChoice(name, isNew) {
  if (pickerMode === 'session-add') {
    addExerciseToSession(name);
  } else if (pickerMode === 'session-swap') {
    swapSessionExercise(swapIndex, name);
  } else if (pickerMode === 'routine-add') {
    routineDraft.items.push({ name, sets: 3, reps: '8–12', rest: DEFAULT_REST });
    renderRoutineEditor();
  } else {
    return false;
  }
  if (isNew && !CAT().findExercise(name) && !exerciseMeta[name]) {
    setTimeout(() => openMuscleEditor(name), 260);
  }
  return true;
}

// =====================================================================
// RUTINAS (editables)
// =====================================================================

async function saveRoutines() {
  await window.WTDB.setSetting('routines', routines);
}

function routineMuscleIds(items) {
  const ids = new Set();
  items.forEach((it) => getExerciseMuscles(it.name).primary.forEach((id) => ids.add(id)));
  return [...ids];
}

function muscleTagsForIds(ids) {
  return ids.map((id) => {
    const mu = CAT().muscle(id);
    return mu ? `<span class="mtag primary compact" style="--mc:${CAT().muscleColor(id)}">${escapeHtml(mu.name)}</span>` : '';
  }).join('');
}

function routineMinutes(r) {
  if (r.minutes) return r.minutes;
  return Math.max(10, Math.round(r.items.reduce((acc, it) => acc + it.sets * ((it.rest || DEFAULT_REST) + 40), 0) / 60));
}

function lastDoneDate(r) {
  if (!r.items.length) return '';
  const names = new Set(r.items.map((it) => it.name));
  const byDay = new Map();
  for (const rec of records) {
    if (!names.has(rec.ejercicio)) continue;
    if (!byDay.has(rec.fecha)) byDay.set(rec.fecha, new Set());
    byDay.get(rec.fecha).add(rec.ejercicio);
  }
  // Un día cuenta si se hizo al menos la mitad de los ejercicios de la rutina
  const need = Math.max(1, Math.ceil(names.size / 2));
  let best = '';
  byDay.forEach((set, fecha) => { if (set.size >= need && fecha > best) best = fecha; });
  return best;
}

function renderRoutines() {
  const list = document.getElementById('routineList');
  list.innerHTML = '';
  if (!routines.length) {
    list.innerHTML = '<div class="empty-inline">No tienes rutinas. Crea una con "Nueva rutina" o restaura las sugeridas en Ajustes.</div>';
    return;
  }
  routines.forEach((r) => {
    const ids = routineMuscleIds(r.items);
    const groups = CAT().GROUPS.filter((g) => ids.some((id) => CAT().muscle(id).group === g.id));
    const last = lastDoneDate(r);
    const card = document.createElement('div');
    card.className = 'routine-card';
    card.innerHTML = `
      <div class="routine-stripe">${groups.map((g) => `<i style="--mc:${g.color}"></i>`).join('') || '<i style="--mc:var(--line-strong)"></i>'}</div>
      <button class="routine-card-body" type="button">
        <span class="routine-card-name">${escapeHtml(r.name)}</span>
        <span class="routine-card-meta">${r.items.length} ${r.items.length === 1 ? 'ejercicio' : 'ejercicios'}, unos ${routineMinutes(r)} min${last ? `. Última vez: ${formatDateFriendly(last).toLowerCase()}` : ''}</span>
        <span class="routine-card-ex">${r.items.map((it) => escapeHtml(it.name)).join(', ') || 'Sin ejercicios todavía'}</span>
      </button>
      <div class="routine-card-actions">
        <button class="btn btn-primary btn-sm rc-start" type="button">Empezar</button>
        <button class="btn-icon rc-more" type="button" aria-label="Opciones de ${escapeHtml(r.name)}">⋯</button>
      </div>`;
    card.querySelector('.routine-card-body').addEventListener('click', () => openRoutineSheet(r));
    card.querySelector('.rc-start').addEventListener('click', () => startSessionFromRoutine(r));
    card.querySelector('.rc-more').addEventListener('click', () => openActions(r.name, [
      { label: 'Editar', fn: () => openRoutineEditor(r) },
      { label: 'Duplicar', fn: () => duplicateRoutine(r) },
      { label: 'Eliminar', danger: true, fn: () => confirmDeleteRoutine(r) }
    ]));
    list.appendChild(card);
  });
}

function openRoutineSheet(r, { generated = false } = {}) {
  routineSheetTarget = r;
  document.getElementById('routineSheetTitle').textContent = r.name;
  document.getElementById('routineSheetDesc').textContent =
    `${r.desc ? r.desc + ' ' : ''}Unos ${routineMinutes(r)} minutos.`;
  document.getElementById('routineSheetMuscles').innerHTML = muscleTagsForIds(routineMuscleIds(r.items));
  document.getElementById('routineSheetList').innerHTML = r.items.map((it) => `
    <li>
      <div>
        <span class="rd-name">${escapeHtml(it.name)}</span>
        <span class="muscle-tags">${muscleTagsHtml(it.name, { max: 3, compact: true })}</span>
      </div>
      <span class="rd-dose">${it.sets} × ${escapeHtml(it.reps)}</span>
    </li>`).join('');
  document.getElementById('btnEditRoutine').classList.toggle('hidden', generated);
  document.getElementById('btnSaveGenerated').classList.toggle('hidden', !generated);
  openOverlay('sheetRoutine');
}

function confirmDeleteRoutine(r) {
  openConfirm('Eliminar rutina', `Se eliminará "${r.name}". Tus series registradas no se borran.`, 'Eliminar rutina', async () => {
    routines = routines.filter((x) => x.id !== r.id);
    await saveRoutines();
    closeOverlay('sheetRoutineEdit');
    haptic('warning');
    showToast(`"${r.name}" eliminada`, 'error');
    renderRoutines();
  });
}

async function duplicateRoutine(r) {
  const copy = clone(r);
  copy.id = newId('r');
  copy.name = `${r.name} (copia)`;
  routines.splice(routines.indexOf(r) + 1, 0, copy);
  await saveRoutines();
  showToast('Rutina duplicada');
  renderRoutines();
}

async function restoreSuggestedRoutines() {
  const have = new Set(routines.map((r) => r.id));
  const missing = CAT().ROUTINES.filter((r) => !have.has(r.id)).map(clone);
  routines = routines.concat(missing);
  await saveRoutines();
  showToast(missing.length ? `${missing.length} ${missing.length === 1 ? 'rutina restaurada' : 'rutinas restauradas'}` : 'Ya tienes todas las sugeridas');
  renderRoutines();
}

// ---------- Editor de rutina ----------

function openRoutineEditor(r) {
  routineDraft = r ? clone(r) : { id: newId('r'), name: '', desc: '', items: [] };
  routineDraft._isNew = !r;
  document.getElementById('routineEditTitle').textContent = r ? 'Editar rutina' : 'Nueva rutina';
  document.getElementById('routineNameInput').value = routineDraft.name;
  document.getElementById('btnDeleteRoutine').classList.toggle('hidden', !r);
  closeOverlay('sheetRoutine');
  renderRoutineEditor();
  openOverlay('sheetRoutineEdit');
}

function renderRoutineEditor() {
  const list = document.getElementById('routineEditList');
  list.innerHTML = '';
  if (!routineDraft.items.length) {
    list.innerHTML = '<div class="empty-inline">Agrega los ejercicios de la rutina.</div>';
    return;
  }
  routineDraft.items.forEach((it, i) => {
    const row = document.createElement('div');
    row.className = 're-item';
    row.innerHTML = `
      <div class="re-top">
        <span class="re-n">${i + 1}</span>
        <span class="re-name">${escapeHtml(it.name)}</span>
        <div class="re-move">
          <button class="btn-icon re-up" type="button" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn-icon re-down" type="button" aria-label="Bajar" ${i === routineDraft.items.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn-icon danger re-del" type="button" aria-label="Quitar">✕</button>
        </div>
      </div>
      <div class="re-fields">
        <label class="re-field"><span>Series</span>
          <span class="mini-stepper">
            <button type="button" class="re-sets-minus" aria-label="Menos series">−</button>
            <b class="re-sets">${it.sets}</b>
            <button type="button" class="re-sets-plus" aria-label="Más series">+</button>
          </span>
        </label>
        <label class="re-field"><span>Reps</span><input class="re-reps" type="text" value="${escapeHtml(it.reps)}" maxlength="12" /></label>
        <label class="re-field"><span>Descanso</span>
          <select class="re-rest">${REST_OPTIONS.map((s) => `<option value="${s}" ${Number(it.rest) === s ? 'selected' : ''}>${formatRest(s)}</option>`).join('')}</select>
        </label>
      </div>`;
    const move = (d) => {
      const j = i + d;
      [routineDraft.items[i], routineDraft.items[j]] = [routineDraft.items[j], routineDraft.items[i]];
      haptic('tick');
      renderRoutineEditor();
    };
    row.querySelector('.re-up').addEventListener('click', () => move(-1));
    row.querySelector('.re-down').addEventListener('click', () => move(1));
    row.querySelector('.re-del').addEventListener('click', () => {
      routineDraft.items.splice(i, 1);
      haptic('light');
      renderRoutineEditor();
    });
    row.querySelector('.re-sets-minus').addEventListener('click', () => {
      it.sets = Math.max(1, it.sets - 1);
      row.querySelector('.re-sets').textContent = it.sets;
      haptic('tick');
    });
    row.querySelector('.re-sets-plus').addEventListener('click', () => {
      it.sets = Math.min(12, it.sets + 1);
      row.querySelector('.re-sets').textContent = it.sets;
      haptic('tick');
    });
    row.querySelector('.re-reps').addEventListener('input', (e) => { it.reps = e.target.value.trim() || '8–12'; });
    row.querySelector('.re-rest').addEventListener('change', (e) => { it.rest = Number(e.target.value); });
    list.appendChild(row);
  });
}

async function saveRoutineEditor() {
  const name = document.getElementById('routineNameInput').value.trim();
  if (!name) {
    showToast('Ponle un nombre a la rutina', 'error');
    document.getElementById('routineNameInput').focus();
    return;
  }
  if (!routineDraft.items.length) {
    showToast('Agrega al menos un ejercicio', 'error');
    return;
  }
  const isNew = routineDraft._isNew;
  delete routineDraft._isNew;
  routineDraft.name = name;
  delete routineDraft.minutes; // se recalcula con las series y descansos nuevos
  const idx = routines.findIndex((r) => r.id === routineDraft.id);
  if (idx === -1) routines.unshift(routineDraft);
  else routines[idx] = routineDraft;
  await saveRoutines();
  closeOverlay('sheetRoutineEdit');
  haptic('success');
  showToast(isNew ? 'Rutina creada' : 'Rutina guardada');
  renderRoutines();
}

// =====================================================================
// ENTRENAMIENTO EN CURSO
// =====================================================================

/** Series de la última vez que se hizo el ejercicio (antes de la fecha dada). */
function previousSets(name, beforeFecha) {
  let lastFecha = '';
  for (const r of records) {
    if (r.ejercicio === name && r.fecha < beforeFecha && r.fecha > lastFecha) lastFecha = r.fecha;
  }
  if (!lastFecha) return [];
  return records
    .filter((r) => r.ejercicio === name && r.fecha === lastFecha)
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

function makeExercise(name, target) {
  const prev = previousSets(name, todayISO());
  const n = target ? target.sets : Math.max(prev.length, 3);
  return {
    name,
    target: target || null,
    sets: Array.from({ length: n }, () => ({ kg: '', reps: '', done: false, recordId: null }))
  };
}

async function saveSession() {
  await window.WTDB.setSetting('active_session', session);
}

async function startSession({ name, routineId = null, items = [] }) {
  if (session) {
    showToast('Ya tienes un entrenamiento en curso', 'error');
    closeOverlay('sheetRoutine');
    switchTab('entrenar');
    return;
  }
  session = {
    id: newId('s'),
    name,
    routineId,
    fecha: todayISO(),
    startedAt: Date.now(),
    exercises: items.map((it) => makeExercise(it.name, { sets: it.sets, reps: it.reps, rest: it.rest }))
  };
  await saveSession();
  closeOverlay('sheetRoutine');
  switchTab('entrenar');
  renderTrain();
  window.scrollTo({ top: 0 });
  haptic('success');
}

function startSessionFromRoutine(r) {
  startSession({ name: r.name, routineId: r.id, items: r.items });
}

function sessionSetCount() {
  return session ? session.exercises.reduce((a, ex) => a + ex.sets.filter((s) => s.done).length, 0) : 0;
}

function syncSessionWithRecords() {
  // Si borraste en Historial una serie marcada, vuelve a quedar pendiente
  if (!session) return;
  const ids = new Set(records.map((r) => r.id));
  session.exercises.forEach((ex) => ex.sets.forEach((s) => {
    if (s.done && s.recordId && !ids.has(s.recordId)) {
      s.done = false;
      s.recordId = null;
    }
  }));
}

function renderTrain() {
  const home = document.getElementById('trainHome');
  const view = document.getElementById('sessionView');
  if (session) {
    home.classList.add('hidden');
    view.classList.remove('hidden');
    syncSessionWithRecords();
    renderSession();
    startClock();
    if (activeTab === 'entrenar') document.getElementById('headerSubtitle').textContent = 'Entrenamiento en curso';
  } else {
    view.classList.add('hidden');
    home.classList.remove('hidden');
    stopClock();
    document.querySelectorAll('[data-train-mode]').forEach((b) => b.classList.toggle('active', b.dataset.trainMode === trainMode));
    document.getElementById('paneRutinas').classList.toggle('hidden', trainMode !== 'rutinas');
    document.getElementById('paneSuelta').classList.toggle('hidden', trainMode !== 'suelta');
    if (trainMode === 'rutinas') renderRoutines();
    if (activeTab === 'entrenar') {
      document.getElementById('headerSubtitle').textContent =
        trainMode === 'rutinas' ? 'Elige una rutina o empieza libre' : 'Una serie a la vez, sin rutina';
    }
  }
}

function startClock() {
  const tick = () => {
    if (!session) return;
    const secs = Math.floor((Date.now() - session.startedAt) / 1000);
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    document.getElementById('sessionClock').textContent = h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  };
  tick();
  clearInterval(clockTimer);
  clockTimer = setInterval(tick, 1000);
}

function stopClock() {
  clearInterval(clockTimer);
  clockTimer = null;
}

function renderSessionStats() {
  const n = sessionSetCount();
  const vol = session.exercises.reduce((a, ex) => a + ex.sets.reduce((b, s) => {
    const rec = s.done ? records.find((r) => r.id === s.recordId) : null;
    return b + (rec ? rec.peso * rec.reps : 0);
  }, 0), 0);
  document.getElementById('sessionStats').textContent =
    `${n} ${n === 1 ? 'serie' : 'series'}${vol > 0 ? `, ${formatVolume(vol)}` : ''}`;
}

function renderSession() {
  document.getElementById('btnRenameSession').textContent = session.name;
  renderSessionStats();
  const wrap = document.getElementById('sessionExercises');
  wrap.innerHTML = '';
  if (!session.exercises.length) {
    wrap.innerHTML = '<div class="empty-inline">Agrega el primer ejercicio para empezar.</div>';
  }
  session.exercises.forEach((ex, exIdx) => wrap.appendChild(renderSessionExercise(ex, exIdx)));
}

function placeholderFor(ex, i, prev) {
  const p = prev[i] || prev[prev.length - 1];
  if (p) return { kg: formatKg(p.peso), reps: String(p.reps) };
  // Sin historial: usa la serie anterior de esta misma sesión o el objetivo
  const before = ex.sets.slice(0, i).reverse().find((s) => s.done);
  const rec = before ? records.find((r) => r.id === before.recordId) : null;
  if (rec) return { kg: formatKg(rec.peso), reps: String(rec.reps) };
  const low = ex.target ? parseInt(String(ex.target.reps), 10) : NaN;
  return { kg: '', reps: Number.isFinite(low) ? String(low) : '' };
}

function renderSessionExercise(ex, exIdx) {
  const prev = previousSets(ex.name, session.fecha);
  const card = document.createElement('article');
  card.className = 'sx';
  const doneCount = ex.sets.filter((s) => s.done).length;
  if (ex.sets.length > 0 && doneCount === ex.sets.length) card.classList.add('complete');
  const tags = muscleTagsHtml(ex.name, { max: 3, compact: true });
  const target = ex.target
    ? `Objetivo ${ex.target.sets} × ${escapeHtml(ex.target.reps)}, descanso ${formatRest(ex.target.rest || DEFAULT_REST)}`
    : '';
  card.innerHTML = `
    <header class="sx-head">
      <div class="sx-titles">
        <h3 class="sx-name">${escapeHtml(ex.name)}</h3>
        ${tags ? `<div class="muscle-tags">${tags}</div>` : ''}
        ${target ? `<p class="sx-target">${target}</p>` : ''}
      </div>
      <span class="sx-count">${doneCount}/${ex.sets.length}</span>
      <button class="btn-icon sx-more" type="button" aria-label="Opciones de ${escapeHtml(ex.name)}">⋯</button>
    </header>
    <div class="sx-grid" role="table">
      <div class="sx-row sx-hdr" role="row">
        <span role="columnheader">Serie</span><span role="columnheader">Anterior</span>
        <span role="columnheader">kg</span><span role="columnheader">Reps</span><span></span>
      </div>
    </div>
    <div class="sx-foot">
      <button class="chip-btn sx-add" type="button">Agregar serie</button>
      <button class="chip-btn sx-remove" type="button" ${ex.sets.length ? '' : 'disabled'}>Quitar serie</button>
    </div>`;

  const grid = card.querySelector('.sx-grid');
  ex.sets.forEach((s, i) => {
    const ph = placeholderFor(ex, i, prev);
    const p = prev[i];
    const rec = s.done ? records.find((r) => r.id === s.recordId) : null;
    const row = document.createElement('div');
    row.className = `sx-row${s.done ? ' done' : ''}`;
    row.setAttribute('role', 'row');
    row.innerHTML = `
      <span class="sx-n">${i + 1}</span>
      <span class="sx-prev">${p ? `${formatKg(p.peso)} × ${p.reps}` : '—'}</span>
      <input class="sx-kg" type="text" inputmode="decimal" aria-label="Kilos serie ${i + 1}" placeholder="${escapeHtml(ph.kg || '0')}" value="${escapeHtml(rec ? formatKg(rec.peso) : s.kg)}" />
      <input class="sx-reps" type="number" inputmode="numeric" min="1" max="${MAX_REPS}" aria-label="Repeticiones serie ${i + 1}" placeholder="${escapeHtml(ph.reps)}" value="${escapeHtml(rec ? String(rec.reps) : s.reps)}" />
      <button class="sx-check" type="button" aria-pressed="${s.done}" aria-label="${s.done ? 'Desmarcar' : 'Marcar'} serie ${i + 1}">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
      </button>`;
    const kgEl = row.querySelector('.sx-kg');
    const repsEl = row.querySelector('.sx-reps');
    const onEdit = async () => {
      s.kg = kgEl.value;
      s.reps = repsEl.value;
      if (s.done) await updateLoggedSet(ex, s, kgEl.value || kgEl.placeholder, repsEl.value || repsEl.placeholder);
      await saveSession();
    };
    kgEl.addEventListener('change', onEdit);
    repsEl.addEventListener('change', onEdit);
    row.querySelector('.sx-check').addEventListener('click', () =>
      toggleSet(ex, s, kgEl.value || kgEl.placeholder, repsEl.value || repsEl.placeholder));
    grid.appendChild(row);
  });

  card.querySelector('.sx-add').addEventListener('click', async () => {
    ex.sets.push({ kg: '', reps: '', done: false, recordId: null });
    haptic('tick');
    await saveSession();
    renderSession();
  });
  card.querySelector('.sx-remove').addEventListener('click', async () => {
    const last = ex.sets[ex.sets.length - 1];
    if (!last) return;
    if (last.done) await removeLoggedSet(last);
    ex.sets.pop();
    haptic('light');
    await saveSession();
    renderSession();
  });
  card.querySelector('.sx-more').addEventListener('click', () => openActions(ex.name, [
    { label: 'Cambiar por otro ejercicio', fn: () => { swapIndex = exIdx; openExercisePicker('session-swap'); } },
    { label: 'Editar músculos', fn: () => openMuscleEditor(ex.name) },
    { label: 'Ver progreso', fn: () => { selectedExerciseFilter = ex.name; switchTab('progreso'); } },
    { label: 'Subir', disabled: exIdx === 0, fn: () => moveSessionExercise(exIdx, -1) },
    { label: 'Bajar', disabled: exIdx === session.exercises.length - 1, fn: () => moveSessionExercise(exIdx, 1) },
    { label: 'Quitar del entrenamiento', danger: true, fn: () => removeSessionExercise(exIdx) }
  ]));
  return card;
}

function bestRmBefore(name) {
  let best = null;
  for (const r of records) {
    if (r.ejercicio !== name) continue;
    const rm = calcular1RM(r.peso, r.reps);
    if (rm !== null && (best === null || rm > best)) best = rm;
  }
  return best;
}

async function toggleSet(ex, s, kgRaw, repsRaw) {
  if (s.done) {
    await removeLoggedSet(s);
    s.done = false;
    haptic('light');
    await saveSession();
    renderSession();
    return;
  }
  if (!String(repsRaw || '').trim()) {
    haptic('error');
    showToast('Anota las repeticiones de la serie', 'error');
    return;
  }
  const v = validarSerie({ fecha: session.fecha, ejercicio: ex.name, peso: kgRaw || '0', reps: repsRaw });
  if (!v.ok) {
    haptic('error');
    showToast(`Revisa la serie: ${v.error}`, 'error');
    return;
  }
  const rec = { id: uid(), ...v.value, ejercicio: ex.name, createdAt: Date.now() };
  const prevBest = bestRmBefore(ex.name);
  records.push(rec);
  await window.WTDB.putRecord(rec, records);
  s.done = true;
  s.recordId = rec.id;
  s.kg = formatKg(rec.peso);
  s.reps = String(rec.reps);
  await saveSession();
  haptic('success');

  const rm = calcular1RM(rec.peso, rec.reps);
  if (rm !== null && prevBest !== null && rm > prevBest + 0.01) {
    showToast(`Nuevo récord en ${ex.name}: 1RM ${fmt1(rm)} kg`);
  }
  startRest((ex.target && ex.target.rest) || settings.restDefault || DEFAULT_REST);
  renderSession();
}

async function updateLoggedSet(ex, s, kgRaw, repsRaw) {
  const idx = records.findIndex((r) => r.id === s.recordId);
  if (idx === -1) return;
  const v = validarSerie({ fecha: session.fecha, ejercicio: ex.name, peso: kgRaw || '0', reps: repsRaw });
  if (!v.ok) {
    showToast(`Revisa la serie: ${v.error}`, 'error');
    return;
  }
  records[idx] = { ...records[idx], peso: v.value.peso, reps: v.value.reps };
  await window.WTDB.putRecord(records[idx], records);
  renderSessionStats();
}

async function removeLoggedSet(s) {
  if (!s.recordId) return;
  const idx = records.findIndex((r) => r.id === s.recordId);
  if (idx !== -1) {
    records.splice(idx, 1);
    await window.WTDB.deleteRecord(s.recordId, records);
  }
  s.recordId = null;
}

async function addExerciseToSession(name) {
  session.exercises.push(makeExercise(name, null));
  await saveSession();
  renderSession();
  setTimeout(() => {
    const cards = document.querySelectorAll('#sessionExercises .sx');
    const last = cards[cards.length - 1];
    if (last && last.scrollIntoView) last.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 60);
}

async function swapSessionExercise(i, name) {
  const ex = session.exercises[i];
  if (!ex) return;
  if (ex.sets.some((s) => s.done)) {
    showToast('Ya registraste series de este ejercicio; agrega el nuevo como ejercicio aparte', 'error');
    return;
  }
  session.exercises[i] = makeExercise(name, ex.target);
  await saveSession();
  renderSession();
}

async function moveSessionExercise(i, d) {
  const j = i + d;
  if (j < 0 || j >= session.exercises.length) return;
  [session.exercises[i], session.exercises[j]] = [session.exercises[j], session.exercises[i]];
  await saveSession();
  renderSession();
}

function removeSessionExercise(i) {
  const ex = session.exercises[i];
  const done = ex.sets.filter((s) => s.done).length;
  const doIt = async () => {
    for (const s of ex.sets) if (s.done) await removeLoggedSet(s);
    session.exercises.splice(i, 1);
    await saveSession();
    renderSession();
  };
  if (!done) return doIt();
  openConfirm('Quitar ejercicio', `Se borrarán las ${done} series de ${ex.name} que marcaste hoy.`, 'Quitar', doIt);
}

function routineDiff() {
  if (!session || !session.routineId) return null;
  const r = routines.find((x) => x.id === session.routineId);
  if (!r) return null;
  const now = session.exercises.map((ex) => `${ex.name}|${ex.sets.length}`).join(';');
  const before = r.items.map((it) => `${it.name}|${it.sets}`).join(';');
  return now === before ? null : r;
}

async function finishSession() {
  if (!session) return;
  const n = sessionSetCount();
  if (n === 0) {
    openConfirm('Terminar sin series', 'No marcaste ninguna serie. El entrenamiento se cerrará sin guardar nada.', 'Terminar', closeSession);
    return;
  }
  const secs = Math.floor((Date.now() - session.startedAt) / 1000);
  const ids = new Set();
  session.exercises.forEach((ex) => ex.sets.forEach((s) => { if (s.done) ids.add(s.recordId); }));
  const recs = records.filter((r) => ids.has(r.id));
  const vol = recs.reduce((a, r) => a + r.peso * r.reps, 0);
  const prIds = buildPrIdSet();
  const prs = recs.filter((r) => prIds.has(r.id));

  const mins = Math.max(1, Math.round(secs / 60));
  document.getElementById('summaryTitle').textContent = session.name;
  document.getElementById('summaryStats').innerHTML = `
    <div><b>${mins}</b><span>${mins === 1 ? 'minuto' : 'minutos'}</span></div>
    <div><b>${n}</b><span>${n === 1 ? 'serie' : 'series'}</span></div>
    <div><b>${Math.round(vol).toLocaleString('es-CL')}</b><span>kg de volumen</span></div>`;
  document.getElementById('summaryRecords').innerHTML = prs.length
    ? `<p class="list-heading">Récords</p>${prs.map((r) => `<p class="summary-pr"><span>${escapeHtml(r.ejercicio)}</span><span>${formatKg(r.peso)} kg × ${r.reps}</span></p>`).join('')}`
    : '';
  lastSummaryDiff = routineDiff();
  document.getElementById('btnSummaryUpdateRoutine').classList.toggle('hidden', !lastSummaryDiff);
  if (lastSummaryDiff) {
    lastSummaryDiff = {
      id: lastSummaryDiff.id,
      items: session.exercises.map((ex) => ({
        name: ex.name,
        sets: Math.max(1, ex.sets.length),
        reps: ex.target ? ex.target.reps : '8–12',
        rest: ex.target ? ex.target.rest : DEFAULT_REST
      }))
    };
  }
  await closeSession();
  openOverlay('modalSummary');
  haptic('success');
}

async function closeSession() {
  session = null;
  await saveSession();
  stopRest();
  renderTrain();
  refreshAllViews();
}

function discardSession() {
  const n = sessionSetCount();
  openConfirm('Descartar entrenamiento',
    n ? `Se borrarán las ${n} series que marcaste en este entrenamiento.` : 'Se cerrará el entrenamiento sin guardar nada.',
    'Descartar', async () => {
      for (const ex of session.exercises) for (const s of ex.sets) if (s.done) await removeLoggedSet(s);
      await closeSession();
      showToast('Entrenamiento descartado', 'error');
    });
}

// =====================================================================
// DESCANSO
// =====================================================================

function formatRest(secs) {
  const m = Math.floor(secs / 60);
  const s = Math.round(secs % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function startRest(secs) {
  rest.total = secs;
  rest.end = Date.now() + secs * 1000;
  document.getElementById('restTimer').classList.remove('hidden');
  document.body.classList.add('resting');
  clearInterval(rest.timer);
  tickRest();
  rest.timer = setInterval(tickRest, 250);
}

function stopRest() {
  clearInterval(rest.timer);
  rest.timer = null;
  document.getElementById('restTimer').classList.add('hidden');
  document.body.classList.remove('resting');
}

function tickRest() {
  const left = Math.max(0, (rest.end - Date.now()) / 1000);
  document.getElementById('restTime').textContent = formatRest(Math.ceil(left));
  document.getElementById('restFill').style.transform = `scaleX(${rest.total ? Math.min(1, left / rest.total) : 0})`;
  if (left <= 0) {
    stopRest();
    haptic('success');
    try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch {}
    showToast('Descanso terminado');
  }
}

/** Serie suelta: después de guardar, solo arranca el descanso. */
function afterSetSaved() {
  startRest(settings.restDefault || DEFAULT_REST);
}

// =====================================================================
// MENÚ DE ACCIONES
// =====================================================================

function openActions(title, actions) {
  document.getElementById('actionsTitle').textContent = title;
  const list = document.getElementById('actionsList');
  list.innerHTML = '';
  actions.forEach((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `action-item${a.danger ? ' danger' : ''}`;
    b.textContent = a.label;
    b.disabled = Boolean(a.disabled);
    b.addEventListener('click', () => {
      closeOverlay('sheetActions');
      setTimeout(a.fn, 120);
    });
    list.appendChild(b);
  });
  openOverlay('sheetActions');
}

// =====================================================================
// PESTAÑA MÚSCULOS
// =====================================================================

function muscleVolume(days) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));
  const sinceIso = localISOFromTs(since.getTime());
  const vol = new Map(CAT().MUSCLES.map((m) => [m.id, { sets: 0, last: '' }]));
  const lastAny = new Map();
  for (const r of records) {
    const m = getExerciseMuscles(r.ejercicio);
    const touch = (id, w) => {
      const v = vol.get(id);
      if (!v) return;
      if (r.fecha >= sinceIso) v.sets += w;
      if (!lastAny.get(id) || r.fecha > lastAny.get(id)) lastAny.set(id, r.fecha);
    };
    m.primary.forEach((id) => touch(id, 1));
    m.secondary.forEach((id) => touch(id, 0.5));
  }
  vol.forEach((v, id) => (v.last = lastAny.get(id) || ''));
  return vol;
}

function relativeDay(iso) {
  if (!iso) return 'Sin registros';
  const diff = Math.round((parseISODate(todayISO()) - parseISODate(iso)) / 86400000);
  if (diff <= 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  return `Hace ${diff} días`;
}

function fmtSets(n) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
}

function renderMuscles() {
  const vol = muscleVolume(muscleRange);
  const target = muscleRange === 7 ? WEEK_TARGET_SETS : Math.round((WEEK_TARGET_SETS * 30) / 7);
  const selected = new Set(multiMode ? multiSelected : []);

  window.WTBodyMap.render(document.getElementById('bodyMap'), {
    fill: (id) => {
      const s = vol.get(id)?.sets || 0;
      return { color: CAT().muscleColor(id), opacity: s <= 0 ? 0 : 0.3 + 0.7 * Math.min(1, s / target) };
    },
    selected,
    onSelect: (id) => onMuscleTap(id)
  });

  document.getElementById('groupLegend').innerHTML = CAT().GROUPS
    .map((g) => `<span style="--mc:${g.color}"><i class="gdot"></i>${escapeHtml(g.name)}</span>`).join('');

  const list = document.getElementById('muscleList');
  list.innerHTML = '';
  CAT().GROUPS.forEach((g) => {
    const h = document.createElement('p');
    h.className = 'list-heading';
    h.style.setProperty('--mc', g.color);
    h.innerHTML = `<i class="gdot"></i>${escapeHtml(g.name)}`;
    list.appendChild(h);
    CAT().MUSCLES.filter((m) => m.group === g.id).forEach((m) => {
      const v = vol.get(m.id);
      const pct = Math.min(100, (v.sets / target) * 100);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `muscle-row${selected.has(m.id) ? ' selected' : ''}`;
      row.style.setProperty('--mc', g.color);
      row.innerHTML = `
        <span class="mr-name">${escapeHtml(m.name)}</span>
        <span class="mr-sets"><b>${fmtSets(v.sets)}</b> ${v.sets === 1 ? 'serie' : 'series'}</span>
        <span class="mr-bar"><span style="width:${pct}%"></span></span>
        <span class="mr-last">${relativeDay(v.last)}</span>`;
      row.addEventListener('click', () => onMuscleTap(m.id));
      list.appendChild(row);
    });
  });

  document.querySelectorAll('[data-range]').forEach((b) => b.classList.toggle('active', Number(b.dataset.range) === muscleRange));
  document.getElementById('multiBar').classList.toggle('hidden', !multiMode);
  document.getElementById('muscleHelp').classList.toggle('hidden', multiMode);
  document.getElementById('btnMultiMuscle').textContent = multiMode ? 'Ver ejercicios' : 'Armar sesión';
  const n = multiSelected.size;
  const buildBtn = document.getElementById('btnBuildSession');
  buildBtn.disabled = n === 0;
  buildBtn.textContent = n ? `Crear sesión (${n})` : 'Crear sesión';
  document.getElementById('multiHint').textContent = n
    ? [...multiSelected].map((id) => CAT().muscle(id).name).join(', ')
    : 'Toca en la figura o en la lista los músculos que quieres entrenar hoy.';
}

function onMuscleTap(id) {
  haptic('tick');
  if (multiMode) {
    if (multiSelected.has(id)) multiSelected.delete(id);
    else multiSelected.add(id);
    renderMuscles();
    return;
  }
  openMuscleSheet(id);
}

function exercisesForMuscle(id) {
  const own = getExercisesSortedByRecent()
    .map((st) => ({ st, m: getExerciseMuscles(st.name) }))
    .filter(({ st, m }) => {
      if (!m.primary.includes(id) && !m.secondary.includes(id)) return false;
      const cat = CAT().findExercise(st.name);
      return !cat || hasEquipment(cat);
    })
    .sort((a, b) => Number(b.m.primary.includes(id)) - Number(a.m.primary.includes(id)));
  const ownFold = new Set(own.map(({ st }) => foldText(st.name)));
  const catalog = CAT().EXERCISES
    .filter((e) => hasEquipment(e) && !ownFold.has(foldText(e.name)) && (e.primary.includes(id) || e.secondary.includes(id)))
    .sort((a, b) => Number(b.primary.includes(id)) - Number(a.primary.includes(id)) || Number(Boolean(b.compound)) - Number(Boolean(a.compound)));
  return { own, catalog };
}

function openMuscleSheet(id) {
  const mu = CAT().muscle(id);
  const vol = muscleVolume(7).get(id);
  document.getElementById('muscleSheetTitle').textContent = mu.name;
  document.getElementById('muscleSheetStats').textContent =
    `${fmtSets(vol.sets)} ${vol.sets === 1 ? 'serie' : 'series'} en los últimos 7 días. Última vez: ${relativeDay(vol.last).toLowerCase()}. ` +
    (session ? 'Toca un ejercicio para sumarlo a tu entrenamiento.' : 'Toca un ejercicio para anotarlo como serie suelta.');

  const body = document.getElementById('muscleSheetBody');
  body.innerHTML = '';
  const { own, catalog } = exercisesForMuscle(id);
  const addRow = (name, sub, isPrimary, isNew) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'picker-item';
    b.innerHTML = `
      <div class="picker-item-left">
        <span class="picker-item-name">${escapeHtml(name)}</span>
        <span class="picker-item-sub">${escapeHtml(sub)}</span>
      </div>
      <span class="role-pill${isPrimary ? ' primary' : ''}" style="--mc:${CAT().muscleColor(id)}">${isPrimary ? 'Principal' : 'Secundario'}</span>`;
    b.addEventListener('click', () => trainExercise(name, isNew));
    body.appendChild(b);
  };
  const heading = (t) => {
    const h = document.createElement('p');
    h.className = 'list-heading';
    h.textContent = t;
    body.appendChild(h);
  };
  if (own.length) {
    heading('Tus ejercicios');
    own.forEach(({ st, m }) => addRow(st.name, `Última: ${formatKg(st.last.peso)} kg × ${st.last.reps}, ${formatDateFriendly(st.last.fecha).toLowerCase()}`, m.primary.includes(id), false));
  }
  if (catalog.length) {
    heading(own.length ? 'Más ideas del catálogo' : 'Del catálogo');
    catalog.forEach((e) => addRow(e.name, e.equipment.map((x) => CAT().EQUIPMENT.find((q) => q.id === x)?.name).join(', '), e.primary.includes(id), true));
  }
  if (!own.length && !catalog.length) {
    body.innerHTML = '<div class="empty-inline">No hay ejercicios para este músculo con tu equipo.</div>';
  }
  openOverlay('sheetMuscle');
}

async function trainExercise(name, isNew) {
  closeOverlay('sheetMuscle');
  if (session) {
    await addExerciseToSession(name);
    switchTab('entrenar');
    showToast(`${name} agregado al entrenamiento`);
    return;
  }
  trainMode = 'suelta';
  selectedExerciseEntry = name;
  settings.selectedExercise = name;
  await window.WTDB.setSetting('selectedExercise', name);
  if (!isNew) fillLastSetValues(name);
  switchTab('entrenar');
  renderEntryPanel();
  haptic('light');
}

// ---------- Sesión armada por músculos ----------

function buildSessionItems(muscleIds) {
  const perMuscle = muscleIds.length <= 3 ? 2 : 1;
  const chosen = [];
  const used = new Set();
  for (const id of muscleIds) {
    const { own, catalog } = exercisesForMuscle(id);
    const candidates = [
      ...own.filter(({ m }) => m.primary.includes(id)).map(({ st }) => ({ name: st.name, compound: Boolean(CAT().findExercise(st.name)?.compound) })),
      ...catalog.filter((e) => e.primary.includes(id)).map((e) => ({ name: e.name, compound: Boolean(e.compound) }))
    ].filter((c) => !used.has(foldText(c.name)));
    const picks = [];
    const comp = candidates.find((c) => c.compound);
    if (comp) picks.push(comp);
    const iso = candidates.find((c) => !c.compound && !picks.includes(c));
    if (iso) picks.push(iso);
    for (const c of candidates) if (picks.length < perMuscle && !picks.includes(c)) picks.push(c);
    picks.slice(0, perMuscle).forEach((c) => {
      used.add(foldText(c.name));
      chosen.push(c.compound
        ? { name: c.name, sets: 3, reps: '6–10', rest: 120 }
        : { name: c.name, sets: 3, reps: '10–15', rest: 60 });
    });
  }
  return chosen.sort((a, b) => b.rest - a.rest).slice(0, 7);
}

function buildSessionFromMuscles() {
  const ids = [...multiSelected];
  const items = buildSessionItems(ids);
  if (!items.length) {
    showToast('No encontré ejercicios para esos músculos con tu equipo', 'error');
    return;
  }
  const names = ids.map((id) => CAT().muscle(id).name);
  const r = {
    id: newId('r'),
    name: names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} y ${names.length - 2} más`,
    desc: 'Sesión armada según los músculos que elegiste.',
    items
  };
  multiMode = false;
  multiSelected.clear();
  renderMuscles();
  openRoutineSheet(r, { generated: true });
}

// =====================================================================
// INTEGRACIÓN
// =====================================================================

function refreshTrainingViews() {
  renderSelectedExerciseMuscles();
  if (activeTab === 'entrenar') renderTrain();
  if (activeTab === 'musculos') renderMuscles();
  if (activeTab === 'ajustes') renderEquipmentChips();
}

function initTraining(initSettings) {
  exerciseMeta = initSettings.exercise_meta && typeof initSettings.exercise_meta === 'object' ? initSettings.exercise_meta : {};
  settings.equipment = Array.isArray(initSettings.equipment) ? initSettings.equipment : ALL_EQUIPMENT.slice();
  settings.restDefault = Number(initSettings.restDefault) || DEFAULT_REST;
  trainMode = initSettings.train_mode === 'suelta' ? 'suelta' : 'rutinas';

  if (Array.isArray(initSettings.routines)) {
    routines = initSettings.routines;
  } else {
    routines = CAT().ROUTINES.map(clone);
    window.WTDB.setSetting('routines', routines);
  }
  const s = initSettings.active_session;
  // Un entrenamiento sigue abierto hasta 12 horas (cubre sesiones que cruzan la medianoche)
  session = s && Array.isArray(s.exercises) && Date.now() - s.startedAt < 12 * 3600 * 1000 ? s : null;

  const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);

  document.querySelectorAll('[data-train-mode]').forEach((b) => b.addEventListener('click', () => {
    trainMode = b.dataset.trainMode;
    window.WTDB.setSetting('train_mode', trainMode);
    haptic('tick');
    renderTrain();
    if (trainMode === 'suelta') renderEntryPanel();
  }));

  on('btnEditMuscles', 'click', () => { if (selectedExerciseEntry) openMuscleEditor(selectedExerciseEntry); });
  on('btnSaveMuscles', 'click', saveMuscleEditor);
  on('btnResetMuscles', 'click', resetMuscleEditor);

  on('btnFreeSession', 'click', () => startSession({ name: 'Entrenamiento libre', items: [] }));
  on('btnNewRoutine', 'click', () => openRoutineEditor(null));
  on('btnStartRoutine', 'click', () => {
    if (!routineSheetTarget) return;
    const saved = routines.some((r) => r.id === routineSheetTarget.id);
    startSession({ name: routineSheetTarget.name, routineId: saved ? routineSheetTarget.id : null, items: routineSheetTarget.items });
  });
  on('btnEditRoutine', 'click', () => { if (routineSheetTarget) openRoutineEditor(routineSheetTarget); });
  on('btnSaveGenerated', 'click', async () => {
    if (!routineSheetTarget) return;
    routines.unshift(clone(routineSheetTarget));
    await saveRoutines();
    closeOverlay('sheetRoutine');
    showToast('Guardada en Mis rutinas');
    renderRoutines();
  });
  on('btnRoutineAddExercise', 'click', () => {
    routineDraft.name = document.getElementById('routineNameInput').value;
    openExercisePicker('routine-add');
  });
  on('btnSaveRoutine', 'click', saveRoutineEditor);
  on('btnDeleteRoutine', 'click', () => {
    const r = routines.find((x) => x.id === routineDraft.id);
    if (r) confirmDeleteRoutine(r);
  });

  on('btnSessionAddExercise', 'click', () => openExercisePicker('session-add'));
  on('btnFinishSession', 'click', finishSession);
  on('btnDiscardSession', 'click', discardSession);
  on('btnRenameSession', 'click', () => openActions(session ? session.name : 'Entrenamiento', [
    { label: 'Agregar ejercicio', fn: () => openExercisePicker('session-add') },
    { label: 'Terminar y guardar', fn: finishSession },
    { label: 'Descartar', danger: true, fn: discardSession }
  ]));
  on('btnSummaryClose', 'click', () => closeOverlay('modalSummary'));
  on('btnSummaryUpdateRoutine', 'click', async () => {
    const r = lastSummaryDiff && routines.find((x) => x.id === lastSummaryDiff.id);
    if (r) {
      r.items = lastSummaryDiff.items;
      delete r.minutes;
      await saveRoutines();
      showToast('Rutina actualizada');
      renderRoutines();
    }
    closeOverlay('modalSummary');
  });

  on('btnRestSkip', 'click', () => { haptic('tick'); stopRest(); });
  on('btnRestPlus', 'click', () => { rest.end += 15000; rest.total += 15; haptic('tick'); tickRest(); });
  on('btnRestMinus', 'click', () => { rest.end -= 15000; haptic('tick'); tickRest(); });

  on('btnOpenSettings', 'click', () => switchTab('ajustes'));
  on('btnGoBuildSession', 'click', () => { multiMode = true; switchTab('musculos'); });
  on('btnMultiMuscle', 'click', () => {
    multiMode = !multiMode;
    if (!multiMode) multiSelected.clear();
    haptic('tick');
    renderMuscles();
  });
  on('btnCancelMulti', 'click', () => { multiMode = false; multiSelected.clear(); renderMuscles(); });
  on('btnBuildSession', 'click', buildSessionFromMuscles);
  on('btnRestoreRoutines', 'click', restoreSuggestedRoutines);
  document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
    muscleRange = Number(b.dataset.range);
    haptic('tick');
    renderMuscles();
  }));

  renderPickerFilters();
  renderEquipmentChips();
}
