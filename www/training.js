'use strict';

/**
 * Entrenamiento: rutinas editables, sesión en curso con hoja de series, serie suelta,
 * temporizador de descanso, músculos por ejercicio (editor sobre la figura), pestaña
 * Músculos y sesiones armadas por músculo.
 * Comparte el estado global de app.js (records, settings, haptic, showToast, …).
 * app.js llama a initTraining() al iniciar.
 */

// Con lo que parte quien no ha elegido. Lo demás (máquinas, calistenia, CrossFit) solo entra si lo marcas
const FIRST_EQUIPMENT = ['barra', 'mancuernas', 'banco', 'polea', 'trx', 'corporal', 'dominadas', 'pesarusa', 'banda'];
const ALL_EQUIPMENT = FIRST_EQUIPMENT.concat(window.WTCatalog.EQUIPMENT.map((e) => e.id).filter((id) => !FIRST_EQUIPMENT.includes(id)));
const DEFAULT_REST = 90;
const REST_BETWEEN = 180;     // entre un ejercicio y otro
const WARM_REST = 60;         // después de calentar
const WEEK_TARGET_SETS = 4;
const REST_OPTIONS = [45, 60, 90, 120, 150, 180, 240];

let exerciseMeta = {};          // { [nombre]: { primary: [], secondary: [] } }
let routines = [];              // [{ id, name, desc, items: [{ name, sets, reps, rest }] }]
let tendonRoutines = null;      // los días de tendones, aparte para no tocar el turno de las rutinas; null = aún no se abren
let trainKind = 'muscle';       // lo que muestra el carrusel de Entrenar: 'muscle' | 'tendon'
let session = null;             // entrenamiento en curso (ver startSession)
let trainMode = 'rutinas';      // 'rutinas' | 'suelta'
let muscleRange = 'rank';      // la figura de Progreso: 'rank' (rango), 'rest' (recuperación), 7 o 30 días
let multiMode = false;
let tendonView = false;         // la figura de Progreso muestra los tendones
let multiFromTrain = false;     // true si se entró desde "Por músculos" en Entrenar
const multiSelected = new Set();
let pickerGroupFilter = 'all';
let muscleEditTarget = '';
let muscleEditState = new Map(); // id → 'primary' | 'secondary'
let routineSheetTarget = null;  // rutina abierta en la hoja de detalle
let routineDraft = null;        // rutina en edición
let swapIndex = -1;             // ejercicio de la sesión que se va a cambiar
let lastSummaryDiff = null;
let customExercises = [];       // [{ name, equipment: [] }] creados por el usuario
let exForm = null;              // { name, equipment: Set, muscles: Map, onSaved }
let muscleSheetId = '';
let muscleSheetFilter = 'principal'; // 'principal' | 'todos'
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
  const tendons = CAT().tendonsOf(name);
  if (tendons.length) return tendons.map((t) => `<span class="mtag tendon${compact ? ' compact' : ''}">${t.name}</span>`).join('');
  const m = getExerciseMuscles(name);
  if (isCardio(name)) return `<span class="mtag cardio${compact ? ' compact' : ''}">Cardio</span>`;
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

// v1.6: el antiguo músculo 'hombros' se dividió en frontal, lateral y posterior.
const DELTS = ['deltFront', 'deltLateral', 'deltRear'];
// --- LECTURA SEGURA: lo guardado y lo que trae un respaldo pasan por aquí ---

const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** Una rutina sin lista de ejercicios o un ejercicio sin nombre se descartan; lo demás queda igual. */
function readRoutines(list) {
  return (Array.isArray(list) ? list : []).filter((r) => isObj(r) && Array.isArray(r.items)).map((r) => ({
    ...r,
    id: String(r.id || newId('r')),
    name: String(r.name || 'Rutina'),
    items: r.items.filter((it) => isObj(it) && typeof it.name === 'string' && it.name.trim()).map((it) => ({
      ...it,
      sets: Math.max(1, Math.min(20, Math.round(Number(it.sets)) || 3)),
      reps: String(it.reps || '8–10')
    }))
  }));
}

function readCustomExercises(list) {
  return (Array.isArray(list) ? list : []).filter((c) => isObj(c) && typeof c.name === 'string' && c.name.trim())
    .map((c) => ({ ...c, equipment: Array.isArray(c.equipment) ? c.equipment : [] }));
}

function readExerciseMeta(meta) {
  return isObj(meta) ? Object.fromEntries(Object.entries(meta).filter(([, m]) => isObj(m))) : {};
}

function readTrainNotes(notes) {
  return isObj(notes) ? Object.fromEntries(Object.entries(notes).filter(([d, t]) => normalizeDate(d) && typeof t === 'string')) : {};
}

function migrateExerciseMeta(meta) {
  let changed = false;
  Object.keys(meta || {}).forEach((name) => {
    const m = meta[name];
    if (!m) return;
    const cat = CAT().findExercise(name);
    ['primary', 'secondary'].forEach((role) => {
      const list = Array.isArray(m[role]) ? m[role] : [];
      if (!list.includes('hombros')) return;
      const fromCat = cat ? cat[role].filter((id) => DELTS.includes(id)) : [];
      const repl = fromCat.length ? fromCat : role === 'primary' ? ['deltFront', 'deltLateral'] : ['deltFront'];
      const next = [];
      list.forEach((id) => {
        (id === 'hombros' ? repl : [id]).forEach((x) => { if (!next.includes(x)) next.push(x); });
      });
      m[role] = next;
      changed = true;
    });
    if (m.secondary) m.secondary = m.secondary.filter((id) => !(m.primary || []).includes(id));
    // Músculos que ya no existen: fuera
    ['primary', 'secondary'].forEach((role) => {
      if (Array.isArray(m[role]) && m[role].some((id) => !CAT().muscle(id))) {
        m[role] = m[role].filter((id) => CAT().muscle(id));
        changed = true;
      }
    });
  });
  return changed;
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
  if (exerciseNotes[oldName]) {
    const note = exerciseNotes[oldName];
    await saveExerciseNote(oldName, '');
    if (!exerciseNotes[newName]) await saveExerciseNote(newName, note);
  }
  // Las rutinas y la sesión en curso siguen apuntando al ejercicio renombrado
  let touched = false;
  allRoutines().forEach((r) => r.items.forEach((it) => {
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
  const note = document.getElementById('selectedExerciseNote');
  if (note.dataset.name !== selectedExerciseEntry) {
    note.dataset.name = selectedExerciseEntry;
    note.innerHTML = '';
    if (selectedExerciseEntry) note.append(...exerciseNoteField(selectedExerciseEntry));
  }
  fitNotes(note);
  const wrap = document.getElementById('selectedExerciseMuscles');
  const btn = document.getElementById('btnEditMuscles');
  if (!wrap || !btn) return;
  if (!selectedExerciseEntry) {
    wrap.innerHTML = '';
    btn.classList.add('hidden');
    return;
  }
  btn.classList.toggle('hidden', isCardio(selectedExerciseEntry));
  const html = muscleTagsHtml(selectedExerciseEntry, { max: 4 });
  wrap.innerHTML = html || '<span class="caption">Sin músculos asignados</span>';
  btn.textContent = html ? 'Editar músculos' : 'Asignar músculos';
}

// ---------- Selector de músculos sobre la figura (reutilizable) ----------

function cycleIn(state, id) {
  const cur = state.get(id);
  if (!cur) state.set(id, 'primary');
  else if (cur === 'primary') state.set(id, 'secondary');
  else state.delete(id);
  haptic('tick');
}

function renderMuscleSelector(mapEl, chipsEl, state, full, onChange) {
  const fill = (id) => {
    const role = state.get(id);
    return { color: CAT().muscleColor(id), opacity: role === 'primary' ? 1 : role === 'secondary' ? 0.42 : 0, role };
  };
  const selected = new Set(state.keys());
  const tap = (id) => { cycleIn(state, id); onChange(); };
  if (full || !mapEl.firstElementChild) {
    window.WTBodyMap.render(mapEl, { fill, selected, onSelect: tap });
  } else {
    window.WTBodyMap.paint(mapEl.firstElementChild, { fill, selected });
  }
  chipsEl.innerHTML = state.size ? '' : '<p class="caption">Ningún músculo marcado. Toca la figura.</p>';
  const order = (id) => CAT().MUSCLES.findIndex((m) => m.id === id);
  [...state.entries()]
    .sort((a, b) => (a[1] === b[1] ? order(a[0]) - order(b[0]) : a[1] === 'primary' ? -1 : 1))
    .forEach(([id, role]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `mtag ${role}`;
      b.style.setProperty('--mc', CAT().muscleColor(id));
      b.innerHTML = `${escapeHtml(CAT().muscle(id).name)}<small>${role === 'primary' ? 'principal' : 'secundario'}</small>`;
      b.addEventListener('click', () => tap(id));
      chipsEl.appendChild(b);
    });
}

// ---------- Editor de músculos de un ejercicio existente ----------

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

function renderMuscleEditor(full) {
  renderMuscleSelector(document.getElementById('muscleEditMap'), document.getElementById('muscleEditChips'),
    muscleEditState, full, () => renderMuscleEditor(false));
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
// EJERCICIOS PROPIOS
// =====================================================================

async function saveCustomExercises() {
  await window.WTDB.setSetting('custom_exercises', customExercises);
}

function findCustom(name) {
  const f = foldText(name);
  return customExercises.find((c) => foldText(c.name) === f) || null;
}

/** Nombres de tus ejercicios: los que tienen series y los creados sin series todavía. */
function ownExerciseNames() {
  const names = getExercisesSortedByRecent().map((s) => s.name);
  const seen = new Set(names.map((n) => foldText(n)));
  customExercises.forEach((c) => { if (!seen.has(foldText(c.name))) names.push(c.name); });
  return names;
}

/**
 * Formulario para crear un ejercicio: nombre, equipo y músculos sobre la figura.
 * opts: { name, primary: [ids], onSaved(name) }
 */
function openExerciseForm(opts = {}) {
  exForm = {
    equipment: new Set(),
    muscles: new Map((opts.primary || []).map((id) => [id, 'primary'])),
    onSaved: opts.onSaved || null
  };
  document.getElementById('exFormName').value = opts.name || '';
  renderExerciseForm(true);
  openOverlay('sheetExerciseForm');
  setTimeout(() => { if (!opts.name) document.getElementById('exFormName').focus(); }, 250);
}

function renderExerciseForm(full) {
  const eqWrap = document.getElementById('exFormEquipment');
  eqWrap.innerHTML = '';
  // Para un ejercicio tuyo basta con saber que es en máquina; cuál, lo dice el nombre
  CAT().EQUIPMENT.filter((e) => !isMachineGroup(e.group) || e.id === 'smith').concat({ id: 'maquinas', name: 'Máquina' }).forEach((e) => {
    const on = exForm.equipment.has(e.id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `eqchip${on ? ' on' : ''}`;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = e.name;
    b.addEventListener('click', () => {
      if (on) exForm.equipment.delete(e.id);
      else exForm.equipment.add(e.id);
      haptic('tick');
      renderExerciseForm(false);
    });
    eqWrap.appendChild(b);
  });
  renderMuscleSelector(document.getElementById('exFormMap'), document.getElementById('exFormChips'),
    exForm.muscles, full, () => renderExerciseForm(false));
}

async function saveExerciseForm() {
  const name = toTitleCase(document.getElementById('exFormName').value);
  if (!name) {
    showToast('Escribe el nombre del ejercicio', 'error');
    document.getElementById('exFormName').focus();
    return;
  }
  const cat = CAT().findExercise(name);
  if (cat) {
    showToast(`"${showName(cat.name)}" ya está en el catálogo con sus músculos`, 'error');
    return;
  }
  if (findCustom(name) || ownExerciseNames().some((n) => foldText(n) === foldText(name))) {
    showToast('Ya tienes un ejercicio con ese nombre', 'error');
    return;
  }
  const primary = [];
  const secondary = [];
  exForm.muscles.forEach((role, id) => (role === 'primary' ? primary : secondary).push(id));
  if (!primary.length) {
    showToast('Marca al menos un músculo principal en la figura', 'error');
    return;
  }
  customExercises.push({ name, equipment: [...exForm.equipment] });
  exerciseMeta[name] = { primary, secondary };
  await saveCustomExercises();
  await saveExerciseMeta();
  const cb = exForm.onSaved;
  closeOverlay('sheetExerciseForm');
  haptic('success');
  showToast(`${showName(name)} creado`);
  if (cb) setTimeout(() => cb(name), 200);
  else refreshAllViews();
}

async function removeCustomExercise(name) {
  const before = customExercises.length;
  customExercises = customExercises.filter((c) => foldText(c.name) !== foldText(name));
  if (customExercises.length !== before) await saveCustomExercises();
}

async function renameCustomExercise(oldName, newName) {
  const c = findCustom(oldName);
  if (c) {
    c.name = newName;
    await saveCustomExercises();
  }
}

// =====================================================================
// EQUIPO
// =====================================================================

const withPullBar = (eq) => (eq.includes('corporal') && !eq.includes('dominadas') ? eq.concat('dominadas') : eq);

function hasEquipment(ex) {
  const eq = settings.equipment || ALL_EQUIPMENT;
  return ex.equipment.every((e) => eq.includes(e));
}

/** El equipo por grupos: [{ name, items }], en el orden del catálogo. */
const equipmentGroups = () => [...new Set(CAT().EQUIPMENT.map((e) => e.group))].map((name) => ({ name, items: CAT().EQUIPMENT.filter((e) => e.group === name) }));
/** Los grupos de máquinas se marcan también enteros: un gimnasio completo es un toque. */
const isMachineGroup = (name) => name.startsWith('Máquinas');

/** Lo marcado en una línea: un grupo de máquinas completo va por su nombre. */
function equipmentText() {
  return equipmentGroups().flatMap((g) => {
    const on = g.items.filter((e) => settings.equipment.includes(e.id));
    return isMachineGroup(g.name) && on.length === g.items.length ? [g.name] : on.map((e) => e.name);
  }).join(', ');
}

function renderEquipmentChips() {
  const wrap = document.getElementById('equipmentChips');
  if (!wrap) return;
  const save = async (next) => {
    settings.equipment = next;
    haptic('tick');
    renderEquipmentChips();
    document.getElementById('pfEquipoSub').textContent = equipmentText() || 'Nada elegido';
    await window.WTDB.setSetting('equipment', settings.equipment);
  };
  wrap.innerHTML = '';
  equipmentGroups().forEach((g) => {
    const ids = g.items.map((e) => e.id);
    const n = ids.filter((id) => settings.equipment.includes(id)).length;
    const head = document.createElement('div');
    head.className = 'eq-h';
    head.innerHTML = `<p>${g.name}${isMachineGroup(g.name) ? ` <small>${n} de ${ids.length}</small>` : ''}</p>`;
    if (isMachineGroup(g.name)) {
      const all = document.createElement('button');
      all.type = 'button';
      all.className = 'btn-text small';
      all.textContent = n === ids.length ? 'Quitar todas' : 'Tengo todas';
      all.setAttribute('aria-label', `${all.textContent}: ${g.name.toLowerCase()}`);
      all.addEventListener('click', () => save(settings.equipment.filter((x) => !ids.includes(x)).concat(n === ids.length ? [] : ids)));
      head.appendChild(all);
    }
    wrap.appendChild(head);
    g.items.forEach((e) => {
      const on = settings.equipment.includes(e.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `eqchip${on ? ' on' : ''}`;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.dataset.eq = e.id;
      b.textContent = e.name;
      b.addEventListener('click', () => save(on ? settings.equipment.filter((x) => x !== e.id) : settings.equipment.concat(e.id)));
      wrap.appendChild(b);
    });
  });
}

// =====================================================================
// SELECTOR: TUS EJERCICIOS + CATÁLOGO
// =====================================================================

function exerciseMatchesGroup(name) {
  if (pickerGroupFilter === 'all') return true;
  if (pickerGroupFilter === 'cardio') return isCardio(name);
  if (pickingTendons()) return CAT().tendonsOf(name).some((t) => t.id === pickerGroupFilter);
  const m = getExerciseMuscles(name);
  return m.primary.some((id) => CAT().muscle(id)?.group === pickerGroupFilter);
}

let pickerPiece = 'all';       // con qué equipo: una pieza, 'maquinas' (todas las de fuerza) o 'all'
const isMachine = (id) => isMachineGroup(CAT().EQUIPMENT.find((e) => e.id === id)?.group || '') && !CAT().CARDIO.some((c) => c.equipment.includes(id));
const matchesPiece = (e) => pickerPiece === 'all' || Boolean(e?.equipment.some((id) => id === pickerPiece || (pickerPiece === 'maquinas' && isMachine(id))));

/** Segunda fila del selector: lo que tienes, para ver solo lo de una máquina. Muestra lo que sirve para el músculo elegido. */
function renderPickerPieces() {
  const wrap = document.getElementById('pickerPieces');
  const off = pickerMode === 'filter' || pickingTendons();
  const has = new Set(off ? [] : CAT().EXERCISES.concat(CAT().CARDIO).filter((e) => hasEquipment(e) && exerciseMatchesGroup(e.name)).flatMap((e) => e.equipment));
  let list = CAT().EQUIPMENT.filter((e) => has.has(e.id)).sort((a, b) => (a.id === 'corporal') - (b.id === 'corporal'));
  const machines = list.filter((e) => isMachine(e.id));
  // Con un gimnasio entero son muchas: juntas hasta elegir un músculo o tocar "Máquinas"
  if (machines.length > 4 && pickerGroupFilter === 'all') {
    const open = pickerPiece === 'maquinas' || machines.some((e) => e.id === pickerPiece);
    list = list.flatMap((e) => (e === machines[0] ? [{ id: 'maquinas', name: 'Máquinas' }, ...(open ? machines : [])] : machines.includes(e) ? [] : [e]));
  }
  if (!list.some((e) => e.id === pickerPiece)) pickerPiece = 'all';
  wrap.classList.toggle('hidden', list.length < 2);
  const at = wrap.scrollLeft;
  wrap.innerHTML = [{ id: 'all', name: 'Todo mi equipo' }, ...list].map((e) => `<button type="button" class="filter-chip${pickerPiece === e.id ? ' active' : ''}" aria-pressed="${pickerPiece === e.id}" data-piece="${e.id}">${e.name}</button>`).join('');
  wrap.scrollLeft = at;
  wrap.querySelectorAll('[data-piece]').forEach((b) => b.addEventListener('click', () => {
    pickerPiece = b.dataset.piece;
    haptic('tick');
    renderPickerPieces();
    renderExercisePickerList(document.getElementById('pickerSearch').value);
  }));
}

let progressMuscle = 'all';    // músculo elegido en "Ver progreso de"

function renderPickerFilters() {
  const wrap = document.getElementById('pickerFilters');
  const mine = pickerMode === 'filter';
  // En Progreso, solo los músculos que ya entrenaste; al elegir para entrenar, los grupos
  const done = mine ? new Set(records.flatMap((r) => (isCardio(r.ejercicio) ? ['cardio'] : isTendon(r.ejercicio) ? ['tendon'] : getExerciseMuscles(r.ejercicio).primary))) : null;
  if (mine && progressMuscle !== 'all' && !done.has(progressMuscle)) progressMuscle = 'all';
  const opts = [{ id: 'all', name: 'Todos', color: '' }].concat(mine ? CAT().MUSCLES.filter((m) => done.has(m.id)) : pickingTendons() ? CAT().TENDONS : CAT().GROUPS);
  // Cardio va al lado de "Todos": al final de la fila no se vería
  if (mine ? done.has('cardio') : !pickingTendons()) opts.splice(1, 0, { id: 'cardio', name: 'Cardio' });
  if (mine && done.has('tendon')) opts.splice(1, 0, { id: 'tendon', name: 'Tendones' });
  if (!mine && !opts.some((o) => o.id === pickerGroupFilter)) pickerGroupFilter = 'all';
  const chosen = mine ? progressMuscle : pickerGroupFilter;
  const sort = document.getElementById('pickerSort');
  sort.classList.toggle('hidden', !mine);
  sort.querySelectorAll('[data-sort]').forEach((b) => b.classList.toggle('active', b.dataset.sort === progressSort));
  wrap.innerHTML = '';
  opts.forEach((g) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `filter-chip${chosen === g.id ? ' active' : ''}`;
    if (g.color) b.style.setProperty('--mc', g.color);
    b.innerHTML = `${g.color ? '<i class="gdot"></i>' : ''}${escapeHtml(g.name)}`;
    b.addEventListener('click', () => {
      if (mine) progressMuscle = g.id;
      else pickerGroupFilter = g.id;
      haptic('tick');
      renderPickerFilters();
      renderExercisePickerList(document.getElementById('pickerSearch').value);
    });
    wrap.appendChild(b);
  });
  renderPickerPieces();
}

/**
 * Todos los ejercicios disponibles (catálogo con tu equipo + los que creaste), agrupados por
 * su músculo principal en el orden de la figura: pecho, hombros, brazos, espalda, piernas y
 * abdomen. Dentro de cada músculo, primero los básicos y luego por nombre.
 */
/** Busca por palabras sueltas en el nombre y el equipo, sin importar plurales ni "con" / "de". */
function matchesSearch(e, qFold) {
  const name = foldText(e.name);
  if (name.includes(qFold)) return true;
  const text = `${name} ${e.equipment.map((id) => { const q = CAT().EQUIPMENT.find((x) => x.id === id); return q ? foldText(isMachineGroup(q.group) ? `${q.name} ${q.alt || ''} ${q.group}` : q.name) : ''; }).join(' ')}`;
  const words = qFold.split(/\s+/).filter((w) => w && !['con', 'de', 'en', 'a', 'la', 'el'].includes(w));
  const all = (t) => words.length > 0 && words.every((w) => t.includes(w.length > 3 ? w.replace(/s$/, '') : w));
  // También por su nombre en inglés y como le dicen en el gimnasio: fly, pec deck, lat pulldown
  return all(text) || (qFold.length > 2 && all(foldText(`${CAT().ENGLISH[e.name] || e.english || ''} ${CAT().GYM_NAMES[e.name] || e.gym || ''}`)));
}

/** Si se está eligiendo para un día de tendones. */
const pickingTendons = () => Boolean(pickerMode === 'entry' ? trainKind === 'tendon' && pickerGroupFilter !== 'cardio' : pickerMode === 'routine-add' ? routineDraft?.tendon : ['session-add', 'session-swap'].includes(pickerMode) && (session?.tendon || allRoutines().find((r) => r.id === session?.routineId)?.tendon));

/** Lo que calza con la búsqueda pero pide un equipo sin marcar: se ofrece marcarlo ahí mismo. */
function appendMissingEquipment(listEl, qFold) {
  if (pickingTendons()) return 0;
  const count = new Map();
  CAT().EXERCISES.concat(CAT().CARDIO).forEach((e) => {
    const need = e.equipment.filter((x) => !settings.equipment.includes(x));
    if (need.length === 1 && matchesSearch(e, qFold) && exerciseMatchesGroup(e.name)) count.set(need[0], (count.get(need[0]) || 0) + 1);
  });
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, pickerGroupFilter === 'cardio' ? 9 : 3);
  if (top.length) listEl.insertAdjacentHTML('beforeend', '<p class="list-heading picker-group">Con equipo que no has marcado</p>');
  top.forEach(([id, n]) => {
    const { name } = CAT().EQUIPMENT.find((x) => x.id === id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'picker-item';
    b.dataset.addEquipment = id;
    b.innerHTML = `<div class="picker-item-left"><span class="picker-item-name">${escapeHtml(name)}</span><span class="picker-item-sub">${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}. Toca para sumarlo a tu equipo</span></div><span class="picker-add" aria-hidden="true">+</span>`;
    b.addEventListener('click', async () => {
      settings.equipment = settings.equipment.concat(id);
      await window.WTDB.setSetting('equipment', settings.equipment);
      renderEquipmentChips();
      renderPickerPieces();
      renderExercisePickerList(document.getElementById('pickerSearch').value);
      showToast(`${name} quedó en tu equipo`);
    });
    listEl.appendChild(b);
  });
  return top.length;
}

function appendCatalogToPicker(listEl, qFold, shownNames, statsList = []) {
  const shown = new Set(shownNames.map((n) => foldText(n)));
  const lastBy = new Map(statsList.filter((st) => st.last).map((st) => [foldText(st.name), st]));
  const pool = new Map();
  // En un día de tendones se ofrecen los suyos; sin peso siempre se puede
  const tendon = pickingTendons();
  (tendon ? CAT().TENDON_EXERCISES : CAT().EXERCISES.concat(CAT().CARDIO)).forEach((e) => {
    if (hasEquipment(e) || (tendon && e.equipment[0] === 'corporal')) pool.set(foldText(e.name), { name: e.name, compound: Boolean(e.compound), equipment: e.equipment, english: e.english, gym: e.gym });
  });
  customExercises.forEach((c) => {
    const k = foldText(c.name);
    if (!pool.has(k)) pool.set(k, { name: c.name, compound: false, equipment: Array.isArray(c.equipment) ? c.equipment : [], custom: true });
  });
  // Ejercicios con series que no están en el catálogo ni como propios (nombres antiguos)
  if (!tendon) lastBy.forEach((st, k) => { if (!pool.has(k)) pool.set(k, { name: st.name, compound: false, equipment: [] }); });

  const items = [...pool.values()].filter((e) =>
    !shown.has(foldText(e.name)) &&
    (!qFold || matchesSearch(e, qFold)) &&
    exerciseMatchesGroup(e.name) && matchesPiece(e)
  );
  if (!items.length) return 0;

  const order = CAT().MUSCLES.map((m) => m.id);
  const byMuscle = new Map(order.map((id) => [id, []]));
  const other = [];
  const cardio = items.filter((e) => isCardio(e.name));
  items.filter((e) => !cardio.includes(e)).forEach((e) => {
    const m = getExerciseMuscles(e.name).primary[0];
    (byMuscle.get(m) || other).push(e);
  });
  const sortFn = (x, y) => Number(y.compound) - Number(x.compound) || x.name.localeCompare(y.name, 'es');

  const addHeading = (text, color) => {
    const h = document.createElement('p');
    h.className = 'list-heading picker-group';
    if (color) h.style.setProperty('--mc', color);
    h.innerHTML = `${color ? '<i class="gdot"></i>' : ''}${escapeHtml(text)}`;
    listEl.appendChild(h);
  };
  const addItem = (e) => {
    const st = lastBy.get(foldText(e.name));
    const eqNames = e.equipment.map((id) => CAT().EQUIPMENT.find((x) => x.id === id)?.name).filter(Boolean).join(', ');
    const sub = st ? `${setText(st.last)}, ${formatDateFriendly(st.last.fecha).toLowerCase()}` : e.custom ? 'Creado por ti' : eqNames === e.name ? '' : eqNames;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'picker-item';
    btn.innerHTML = `
      <div class="picker-item-left">
        <span class="picker-item-name">${escapeHtml(showName(e.name))}</span>
        ${sub ? `<span class="picker-item-sub">${escapeHtml(sub)}</span>` : ''}
        ${isCardio(e.name) ? '' : `<span class="muscle-tags">${muscleTagsHtml(e.name, { max: 3, compact: true })}</span>`}
      </div>
      <span class="picker-add" aria-hidden="true">+</span>`;
    btn.addEventListener('click', () => selectExerciseFromPicker(e.name, !st));
    listEl.appendChild(btn);
  };
  if (tendon) {
    CAT().TENDONS.forEach((t) => {
      const list = items.filter((e) => CAT().tendonsOf(e.name)[0]?.id === t.id);
      if (!list.length) return;
      addHeading(t.name, 'var(--tendon)');
      list.forEach(addItem);
    });
    byMuscle.clear();
    other.splice(0, other.length, ...items.filter((e) => !CAT().tendonsOf(e.name).length));
  }
  byMuscle.forEach((list, id) => {
    if (!list.length) return;
    const mu = CAT().muscle(id);
    addHeading(mu.name, CAT().group(mu.group).color);
    list.sort(sortFn).forEach(addItem);
  });
  if (cardio.length) {
    addHeading('Cardio', '');
    cardio.forEach(addItem);
  }
  if (other.length) {
    addHeading('Otros', '');
    other.sort(sortFn).forEach(addItem);
  }
  return items.length;
}

/** Modos del selector que no son "serie suelta" ni "progreso". Devuelve true si lo manejó. */
function handlePickerChoice(name, isNew) {
  if (pickerMode === 'session-add') {
    addExerciseToSession(name);
  } else if (pickerMode === 'session-swap') {
    swapSessionExercise(swapIndex, name);
  } else if (pickerMode === 'routine-add') {
    const dose = CAT().findExercise(name)?.dose;
    routineDraft.items.push(dose ? { name, sets: dose.sets, reps: dose.reps, rest: dose.rest } : { name, sets: 3, reps: '8–12', rest: DEFAULT_REST });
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
  if (tendonRoutines) await window.WTDB.setSetting('tendon_routines', tendonRoutines);
}

const dayList = () => (trainKind === 'tendon' ? tendonRoutines : routines);
const allRoutines = () => routines.concat(tendonRoutines || []);
/** La lista donde vive una rutina: los días de tendones llevan `tendon`. */
const listOf = (r) => (r.tendon ? (tendonRoutines = tendonRoutines || []) : routines);
const isTimed = (name) => CAT().findExercise(name)?.unit === 's';
/** "3 × 8–10", "2 × 30 s" o, en cardio, "20 min". */
const doseText = (it) => (isCardio(it.name) ? `${it.sets > 1 ? `${it.sets} × ` : ''}${it.reps} min` : `${it.sets} × ${it.reps}${isTimed(it.name) ? ' s' : ''}`);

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
  return Math.max(10, Math.round(r.items.reduce((acc, it) => acc + (isCardio(it.name) ? it.sets * (parseInt(it.reps, 10) || 0) * 60 : 0) + it.sets * ((it.rest || DEFAULT_REST) + (CAT().findExercise(it.name)?.sides ? 80 : 40)), 0) / 60));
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

// ---------------------------------------------------------------------
// Inicio de Entrenar: semana y siguiente rutina
// ---------------------------------------------------------------------
let weekGoal = 3;            // días de entreno por semana que eliges
let weekGoals = [];          // [{ from: lunes, goal }]: la meta que había en cada semana pasada
const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function weekStart(iso) {
  const d = parseISODate(iso);
  const dow = (d.getDay() + 6) % 7; // lunes = 0
  d.setDate(d.getDate() - dow);
  return d;
}

function isoOf(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const readWeekGoals = (list) => (Array.isArray(list) ? list : [])
  .filter((x) => x && typeof x.from === 'string' && /^(\d{4}-\d{2}-\d{2})?$/.test(x.from) && x.goal >= 1 && x.goal <= 7)
  .map((x) => ({ from: x.from, goal: Math.round(x.goal) }))
  .sort((a, b) => (a.from < b.from ? -1 : 1));

/** La meta de una semana (por su lunes): cambiar de split no cambia las que ya pasaron ni corta la racha. */
function weekGoalOn(monday) {
  if (monday >= isoOf(weekStart(todayISO()))) return weekGoal;
  return weekGoals.filter((x) => x.from <= monday).pop()?.goal || weekGoal;
}

async function setWeekGoal(goal) {
  const next = clamp(Math.round(goal), 1, 7);
  if (next !== weekGoal) {
    const from = isoOf(weekStart(todayISO()));
    if (records.length) weekGoals = (weekGoals.length ? weekGoals : [{ from: '', goal: weekGoal }]).filter((x) => x.from !== from).concat({ from, goal: next });
    weekGoal = next;
    await window.WTDB.setSetting('week_goals', weekGoals);
  }
  await window.WTDB.setSetting('week_goal', weekGoal);
}

/** Días entrenados esta semana, series de la semana y racha de semanas seguidas con al menos un entreno. */
function weekStats() {
  const today = todayISO();
  const start = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return isoOf(d);
  });
  const trainedDays = new Set(records.map((r) => r.fecha));
  const daySet = new Set(days);
  const series = records.filter((r) => daySet.has(r.fecha) && !isCardio(r.ejercicio)).length;
  const trained = days.filter((d) => trainedDays.has(d)).length;
  // Racha: semanas seguidas en que cumpliste tu meta de días. La semana en curso suma
  // cuando ya la cumpliste; mientras no, no corta la racha (todavía estás a tiempo).
  const perWeek = new Map();
  trainedDays.forEach((f) => {
    const k = isoOf(weekStart(f));
    perWeek.set(k, (perWeek.get(k) || 0) + 1);
  });
  const met = (d) => (perWeek.get(isoOf(d)) || 0) >= weekGoalOn(isoOf(d));
  let streak = 0;
  const cursor = new Date(start);
  const thisWeekMet = met(cursor);
  if (!thisWeekMet) cursor.setDate(cursor.getDate() - 7);
  while (met(cursor)) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }
  return { days, today, trainedDays, series, trained, streak, thisWeekMet };
}

/** La rutina que toca: la que sigue a la última que hiciste, en el orden de tu lista. */
function nextRoutine() {
  if (!dayList().length) return null;
  let lastIdx = -1;
  let lastDate = '';
  dayList().forEach((r, i) => {
    const d = lastDoneDate(r);
    if (d && d > lastDate) { lastDate = d; lastIdx = i; }
  });
  return { routine: dayList()[(lastIdx + 1) % dayList().length], prev: lastIdx >= 0 ? dayList()[lastIdx] : null };
}

function routineGroupColor(r) {
  const counts = new Map();
  r.items.forEach((it) => {
    getExerciseMuscles(it.name).primary.forEach((id) => {
      const g = CAT().muscle(id)?.group;
      if (g) counts.set(g, (counts.get(g) || 0) + 1);
    });
  });
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return top ? CAT().group(top[0]).color : 'var(--accent)';
}

/** Color de un entreno: el de su rutina o, si fue libre, el del grupo que más trabajaste. */
function sessionColor(names) {
  const name = routineForDay(names);
  return routineGroupColor(allRoutines().find((r) => r.name === name) || { items: [...names].map((n) => ({ name: n })) });
}

function routineMenu(r) {
  openActions(r.name, [
    { label: 'Editar', fn: () => openRoutineEditor(r) },
    { label: 'Duplicar', fn: () => duplicateRoutine(r) },
    ...(listOf(r).indexOf(r) > 0 ? [{ label: 'Mover antes', fn: () => moveRoutine(r) }] : []),
    { label: 'Eliminar', danger: true, fn: () => confirmDeleteRoutine(r) }
  ]);
}

/** El color de cada músculo según los ejercicios de una rutina. */
function muscleFill(items) {
  // Encendido: lo que un ejercicio trabaja primero o lo que se repite en dos. Lo demás, suave
  const main = new Set();
  const extra = new Set();
  items.forEach((it) => {
    const m = getExerciseMuscles(it.name);
    m.primary.forEach((id, i) => { if (i === 0 || extra.has(`p:${id}`)) main.add(id); extra.add(id); extra.add(`p:${id}`); });
    m.secondary.forEach((id) => extra.add(id));
  });
  return (id) => ({ color: 'var(--lit)', opacity: main.has(id) ? 1 : extra.has(id) ? 0.4 : 0 });
}

/** Figura chica con los músculos de unas rutinas encendidos: solo para mirar. */
function paintMiniBody(el, items, tendon = false) {
  window.WTBodyMap.render(el, {
    labels: false,
    tendons: tendon ? 'only' : false,
    lit: tendon ? tendonFigs(items) : null,
    fill: muscleFill(items)
  });
  el.firstElementChild.setAttribute('aria-hidden', 'true');
}

/** Los tendones que se encienden con unos ejercicios. */
const tendonFigs = (items) => [...new Set(items.flatMap((it) => CAT().tendonsOf(it.name)).flatMap((t) => t.figs))];

/**
 * Entrenar pasa de los músculos a los tendones y de vuelta. Los textos cambian de una vez y en el
 * mismo lugar; en la figura baja la franja (`showTendons`).
 */
async function switchTrainKind() {
  const toTendon = trainKind !== 'tendon';
  if (toTendon && !tendonRoutines) {
    tendonRoutines = splitsNow('tendon')[0].routines;
    await saveRoutines();
  }
  const from = heroRoutine;
  const row = slabRow;
  trainKind = toTendon ? 'tendon' : 'muscle';
  pickedRoutine = '';
  haptic('light');
  renderTrainHero(Boolean(from));
  renderAltRow();
  // Con otra cantidad de días la fila se arma de nuevo: la figura parte igual desde lo de antes
  if (!from || !heroRoutine || (row && row === slabRow)) return;
  const box = document.querySelector('#slabStage .sw-panel.now .slab-body, #trainHero .slabs:not(.live) .slab-body');
  if (!box?.firstElementChild) return;
  window.WTBodyMap.paint(box, toTendon ? { fill: muscleFill(from.items) } : { lit: tendonFigs(from.items) });
  window.WTBodyMap.showTendons(box, !toTendon, false);
  window.WTBodyMap.showTendons(box, toTendon, !calmMotion());
}

/** Tamaño del nombre para que quepa en la franja: en una línea o, si es largo, por palabras. */
function slabTitleSize(name, width, max = 86) {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return 64;
  ctx.font = "700 100px 'Barlow Condensed'";
  const fit = (t) => (width / Math.max(1, ctx.measureText(t.toUpperCase()).width)) * 100;
  const line = fit(name);
  const words = name.trim().split(/\s+/);
  const size = line >= 46 || words.length < 2 ? line : Math.min(60, ...words.map(fit));
  return Math.floor(Math.max(28, Math.min(max, size)) / textZoom);
}

let pickedRoutine = '';      // franja elegida a mano; vacío = la que toca

/** La división que usas ahora, si tus rutinas son justo las de una. */
function currentSplit(kind = trainKind) {
  const days = (kind === 'tendon' ? tendonRoutines : routines) || [];
  const own = days[0]?.split;
  if (own && days.every((r) => r.split === own)) return { name: own };
  return splitsNow(kind).find((s) => s.routines.length === days.length && s.routines.every((r) => days.some((x) => x.id === r.id))) || null;
}

/** Los splits ya hechos: de músculos o de tendones, según lo que se esté viendo. */
const splitsNow = (kind = trainKind) => (kind === 'tendon' ? CAT().tendonSplits(settings.equipment) : CAT().SPLITS);

const daysText = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;
/** "3 o 6 días": con cuántos días por semana se hace un split. */
const splitWeek = (s) => `${s.week.slice(0, -1).map((n) => `${n} o `).join('')}${daysText(s.week[s.week.length - 1])}`;
const splitTurns = (s, n) => (s.id === 'ppl' && n === 6 ? ', dos vueltas' : '');

function openSplitSheet() {
  renderSplitPicker(document.getElementById('splitList'));
  openOverlay('sheetSplit');
}

/** Lo que va dentro de la franja grande de una rutina. */
function slabMainHtml(r, next) {
  const due = r === next.routine;
  const last = lastDoneDate(r);
  return `<div class="slab-top"><button class="btn-icon mission-more" type="button" aria-label="Opciones de ${escapeHtml(r.name)}">⋯</button>
    <p class="mission-kicker">${due ? (next.prev ? 'Te toca' : 'Para empezar') : 'Elegida'}<span>${routineMinutes(r)} min${last ? `, ${relativeDay(last).toLowerCase()}` : ''}</span></p>
    <h2 class="mission-name">${escapeHtml(r.name)}</h2></div>
    <div class="slab-body"></div>
    <button class="slab-view mission-view" type="button" aria-label="Ver los ejercicios de ${escapeHtml(r.name)}"><b>${r.items.length}</b><span>${r.items.length === 1 ? 'Ver ejercicio' : 'Ver ejercicios'}</span><i aria-hidden="true">›</i></button>`;
}

/** Título al ancho disponible y figura con sus músculos. */
function dressSlab(main, r, width) {
  main.querySelector('.mission-name').style.fontSize = `${slabTitleSize(r.name, width)}px`;
  slabFigure(main.querySelector('.slab-body'), r, false);
}

/** La figura de una franja: trae las dos, músculos y tendones, y muestra la de su rutina. Si ya está, solo se pinta. */
function slabFigure(box, r, animate) {
  const tendon = Boolean(r.tendon);
  const paint = tendon ? { lit: tendonFigs(r.items) } : { fill: muscleFill(r.items) };
  if (box.firstElementChild) window.WTBodyMap.paint(box, paint);
  else window.WTBodyMap.render(box, { labels: false, tendons: true, fill: () => ({ color: 'transparent', opacity: 0 }), ...paint });
  if (box.classList.contains('bm-on') !== tendon) window.WTBodyMap.showTendons(box, tendon, animate && !calmMotion());
}

/** Alto libre entre el título de la rutina y el botón Empezar, para que la lista no quede debajo. */
function slabRoom(slabs) {
  const nav = document.querySelector('.bottom-nav');
  const go = document.querySelector('#trainHero .slab-go');
  if (!nav?.offsetHeight || !go) return 0;
  return Math.round(nav.getBoundingClientRect().top - go.offsetHeight + GO_OVERLAP - slabs.getBoundingClientRect().top - window.scrollY);
}
const GO_OVERLAP = 14;       // lo que la punta inclinada del botón tapa de la franja

/** La figura, lo más grande que quepa en todas las rutinas (nunca menos de la mitad del ancho). */
function fitSlabs(list, room) {
  const body = list[0].main.querySelector('.slab-body');
  const full = body.offsetWidth;
  const ratio = list.reduce((m, x) => Math.max(m, x.main.querySelector('.slab-body').offsetHeight / full), 0);
  if (!room || !full || !ratio) return { figure: 0 };
  const over = Math.max(...list.map((x) => x.main.offsetHeight)) - room;
  const figure = over > 0 ? Math.floor(Math.max(full * 0.5, full - over / ratio)) : full;
  list.forEach((x) => { x.main.querySelector('.slab-body').style.width = `${figure}px`; });
  return { figure };
}

/** Entrenar: la rutina elegida en una franja grande y las demás de canto, al lado. */
/** `moved`: viene de cambiar de rutina. Solo se cambia la franja; el botón y la semana no se tocan para que no parpadeen. */
function renderTrainHero(moved = false) {
  const el = document.getElementById('trainHero');
  const w = weekStats();
  const tendon = trainKind === 'tendon';
  const kind = `<button class="sp-kind${tendon ? ' on' : ''}" type="button" aria-label="Cambiar entre músculos y tendones"><span>Músculos</span><span>Tendones</span></button>`;
  const next = nextRoutine();
  const bar = `<div class="sp-bar"><button class="sp-switch" type="button"><b>${escapeHtml(currentSplit()?.name || 'Mis rutinas')}</b><span class="sp-chg">Cambiar</span></button>
      ${kind}</div>`;
  if (!next) {
    heroRoutine = null;
    el.innerHTML = `${tendon ? `<div class="sp-bar"><span></span>${kind}</div>` : ''}<h2 class="sp-title">¿Cómo entrenas?</h2><p class="sp-sub">Elige una división. Después la cambias como quieras.</p><div class="sp-list"></div>`;
    renderSplitPicker(el.querySelector('.sp-list'));
    el.querySelector('.sp-kind')?.addEventListener('click', switchTrainKind);
    return;
  }
  const r = dayList().find((x) => x.id === pickedRoutine) || next.routine;
  const at = dayList().indexOf(r);
  const others = dayList().slice(at + 1).concat(dayList().slice(0, at));
  const side = others.length > 3 ? others.slice(0, 2) : others;
  const rest = others.length - side.length;
  const left = Math.max(0, weekGoal - w.trained);
  const html = `
    ${bar}
    <section class="slabs n${side.length + (rest ? 1 : 0)}" aria-label="Tus rutinas">
      <div class="slab-main mission">${slabMainHtml(r, next)}</div>
      ${side.map((x, i) => `<button class="slab-side s${i}" type="button" data-slab="${escapeHtml(x.id)}" aria-label="Elegir ${escapeHtml(x.name)}"><i aria-hidden="true">‹</i><b>${escapeHtml(x.name)}</b></button>`).join('')}
      ${rest ? `<button class="slab-side s2 rest" type="button" data-slab-all aria-label="Ver las otras ${rest} rutinas"><b>+${rest}</b></button>` : ''}
    </section>
    <button class="slab-go mission-start" type="button">Empezar <span>${escapeHtml(r.name)}</span></button>
    <section class="tw-card${w.thisWeekMet ? ' met' : ''}" aria-label="Tu semana">
      <p class="tw-text"><b>${w.thisWeekMet ? 'Semana cumplida' : left === 1 ? 'Falta 1 día' : `Faltan ${left} días`}</b>${w.thisWeekMet ? '' : '<span>para cumplir tu semana</span>'}</p>
      <ol class="wk-days">${w.days.map((d, i) => `<li class="${w.trainedDays.has(d) ? 'on' : ''}${d === w.today ? ' today' : ''}"><span>${DAY_LETTERS[i]}</span></li>`).join('')}</ol>
    </section>`;
  const kept = moved === true && el.querySelector('.slab-go');
  if (kept) {
    const fresh = document.createElement('div');
    fresh.innerHTML = html;
    el.querySelector('.slabs').replaceWith(fresh.querySelector('.slabs'));
    if (kept.lastElementChild.textContent !== r.name) kept.lastElementChild.textContent = r.name;
    el.querySelector('.sp-switch b').textContent = fresh.querySelector('.sp-switch b').textContent;
    el.querySelector('.sp-kind').classList.toggle('on', tendon);
  } else {
    el.innerHTML = html;
    el.querySelector('.sp-switch').addEventListener('click', openSplitSheet);
    el.querySelector('.sp-kind').addEventListener('click', switchTrainKind);
    el.querySelector('.mission-start').addEventListener('click', () => {
      const chosen = heroRoutine;
      pickedRoutine = '';
      startSessionFromRoutine(chosen);
    });
  }
  heroRoutine = r;
  const slabs = el.querySelector('.slabs');
  const titleRoom = slabs.clientWidth - [84, 118, 166, 200][side.length + (rest ? 1 : 0)];
  const main = slabs.querySelector('.slab-main');
  // Al terminar de deslizar, la fila ya muestra todo: aquí solo se ponen los botones, sin volver a dibujar
  const same = kept && slabRow && slabRow.current() === r.id;
  if (!others.length) dressSlab(main, r, titleRoom);   // con varias, la figura que se ve es la de la fila
  const wheel = same ? slabRow : keepWheel(slabs, r, others.length ? { vis: side.length + (rest ? 1 : 0), rest, next, titleRoom } : null);
  if (same) wheel.attach(slabs);
  if (wheel) {
    main.querySelector('.slab-body').style.width = wheel.fit.figure ? `${wheel.fit.figure}px` : '';
    main.querySelector('.slab-body').style.height = `${wheel.fit.bodyHeight}px`;
    main.style.height = `${wheel.fit.height}px`;
    main.querySelector('.mission-name').style.fontSize = `${slabTitleSize(r.name, titleRoom)}px`;
  } else {
    const room = slabRoom(slabs);
    fitSlabs([{ main, r }], room);
    main.style.minHeight = `${room}px`;
  }
  slabs.querySelectorAll('[data-slab]').forEach((b, i) => b.addEventListener('click', () => {
    haptic('tick');
    if (wheel) wheel.go(i + 1);
    else { pickedRoutine = b.dataset.slab; renderTrainHero(); }
  }));
  const all = slabs.querySelector('[data-slab-all]');
  if (all) all.addEventListener('click', () => openActions('Tus rutinas', dayList().map((x) => ({ label: x.name, fn: () => { pickedRoutine = x.id; renderTrainHero(); lightMuscles(document.getElementById('trainHero')); } }))));
  el.querySelector('.mission-view').addEventListener('click', () => openRoutineSheet(r));
  el.querySelector('.mission-more').addEventListener('click', () => routineMenu(r));
}

/**
 * Cambio de rutina de una sola pieza. Las rutinas van en fila: la grande y las de canto.
 * `t` es cuánto avanzó la fila: en 0 está la de ahora y en 1 la que sigue. El dedo mueve `t`
 * directo; al soltar, termina sola en la más cercana.
 *
 * Lo que se ve es siempre la fila (`#slabStage`), ya dibujada de antes: al moverse no se crea ni
 * se recorta nada, solo cambian posición y transparencia. Si se arma al deslizar, el teléfono no
 * alcanza a pintarla y sale en negro. Los botones de verdad quedan encima, invisibles.
 */
let slabRow = null;
let heroRoutine = null;      // la rutina que está al frente

function keepWheel(slabs, r, o) {
  const stage = document.getElementById('slabStage');
  const width = slabs.clientWidth;
  if (!o || !width) {
    slabRow = null;
    stage.replaceChildren();
    return null;
  }
  const html = dayList().map((x) => slabMainHtml(x, o.next));
  const room = slabRoom(slabs);
  const key = JSON.stringify([room, profile.sex, dayList().map((x) => [x.id, x.name, x.items.map((it) => it.name)]), html, width, o.vis, o.rest]);
  const shape = JSON.stringify([room, profile.sex, dayList().length, width, o.vis, o.rest]);
  if (slabRow && slabRow.shape === shape && (slabRow.key !== key || slabRow.current() !== r.id)) {
    slabRow.update(r, o.next);                     // misma fila con otras rutinas: solo cambia lo escrito y la figura
    slabRow.key = key;
  } else if (!slabRow || slabRow.shape !== shape) {
    slabRow = slabWheel(stage, dayList().slice(dayList().indexOf(r)).concat(dayList().slice(0, dayList().indexOf(r))), { ...o, width, room });
    slabRow.key = key;
    slabRow.shape = shape;
  }
  slabRow.attach(slabs);
  return slabRow;
}

function slabWheel(stage, firstOrder, { vis, rest, next, titleRoom, width, room }) {
  let order = firstOrder;
  const N = order.length;
  const K = N * Math.ceil((vis + 3) / N);          // con pocas rutinas se repiten: la que sale también entra
  const SKEW = 60;
  const GAP = 6;
  const big = width - [0, 40, 88, 122][vis];       // ancho de la franja grande
  const STOPS = [-(big + GAP), -GAP, big, big + 58, big + 106].slice(0, vis + 2).concat(width + SKEW + GAP);
  const SHADE = [0, 0, 0, 0.31, 0.53];
  const SCALE = [1, 1, 1, 0.81, 0.71];
  // Valor entre dos puestos; el puesto -1 es el primero de la lista
  const along = (list, pos) => {
    const p = Math.max(0, Math.min(list.length - 1, pos + 1));
    const i = Math.min(list.length - 2, Math.floor(p));
    return list[i] + (list[i + 1] - list[i]) * (p - i);
  };
  let t = 0;
  let frame = 0;
  let running = false;

  // La fila anterior queda debajo hasta que la nueva está pintada: así no hay un cuadro en negro
  const old = [...stage.children];
  old.forEach((x) => { x.style.zIndex = '0'; });
  setTimeout(() => old.forEach((x) => x.remove()), 300);
  stage.style.width = `${width}px`;
  const drawn = order.map((r) => {
    const main = document.createElement('div');
    main.className = 'slab-main mission';
    main.style.width = `${width}px`;
    main.style.setProperty('--w', `${width - big}px`);
    main.innerHTML = slabMainHtml(r, next);
    return { r, main };
  });
  // Cada pieza que se mueve o se aclara es una capa suelta y sin nada adentro que cambie: así el
  // teléfono la dibuja una sola vez y después solo la corre de lugar.
  const panels = Array.from({ length: K }, (_, i) => {
    const el = document.createElement('div');
    el.className = 'sw-panel';
    el.style.width = `${width + SKEW + GAP}px`;
    el.innerHTML = '<div class="sw-edge"></div><div class="sw-body"></div><div class="sw-cover"></div><div class="sw-shade"></div><i>‹</i><b></b>';
    const [, body, cover, shade, arrow, label] = el.children;
    label.textContent = order[i % N].name;
    stage.append(el);
    if (i < N) {
      body.append(drawn[i].main);
      dressSlab(drawn[i].main, drawn[i].r, titleRoom);
    }
    return { el, body, cover, main: null, shade, label, arrow, was: {} };
  });
  const fit = fitSlabs(drawn, room);
  fit.bodyHeight = drawn[0].main.querySelector('.slab-body').offsetHeight;
  const height = Math.ceil(Math.max(room, ...drawn.map((d) => d.main.offsetHeight)));
  drawn.forEach((d) => { d.main.style.height = `${height}px`; });   // el botón de ejercicios, siempre abajo
  fit.height = height;
  panels.forEach((p, i) => {
    if (i >= N) p.body.append(drawn[i % N].main.cloneNode(true));
    p.main = p.body.firstElementChild;
  });
  stage.style.height = `${height}px`;
  if (rest) {
    const el = document.createElement('div');
    el.className = 'sw-panel sw-rest';
    el.style.cssText = `width:${width}px;transform:translateX(${STOPS[4] - SKEW}px);z-index:${K + 2}`;
    el.innerHTML = `<div class="sw-in"><b style="transform:translate(57px,${height / 2}px) translate(-50%,-50%) scale(0.71)">+${rest}</b></div>`;
    stage.append(el);
  }

  const put = (p, key, el, prop, value) => { if (p.was[key] !== value) { p.was[key] = value; el.style[prop] = value; } };
  const px = (n) => Math.round(n * 100) / 100;
  function draw() {
    const still = Number.isInteger(t);
    panels.forEach((p, i) => {
      const pos = ((((i - t + 1) % K) + K) % K) - 1;
      const covered = pos >= 1 ? 1 : px(Math.max(0, 1 - (1 - pos) * 2.2));
      put(p, 'x', p.el, 'transform', `translate3d(${px(along(STOPS, pos) - SKEW)}px,0,0)`);
      put(p, 'z', p.el, 'zIndex', String(Math.round(pos + 2)));
      const now = Math.abs(pos) < 0.001;
      if (p.was.now !== now) { p.was.now = now; p.el.classList.toggle('now', now); }
      put(p, 'c', p.cover, 'opacity', String(covered));
      put(p, 's', p.shade, 'opacity', String(px(along(SHADE, pos))));
      put(p, 'lo', p.label, 'opacity', String(covered));
      put(p, 'ao', p.arrow, 'opacity', String(px(covered * 0.75)));
      put(p, 'l', p.label, 'transform', `translate3d(${px(along([62, 62, 62, 57, 57], pos))}px,${height / 2}px,0) translate(-50%,-50%) rotate(-84deg) scale(${px(along(SCALE, pos))})`);
      put(p, 'a', p.arrow, 'transform', `translate3d(${px(along([86, 86, 86, vis === 2 ? 65 : 81, 65], pos))}px,14px,0) translateX(-50%)`);
      // Las vecinas quedan pintadas desde antes; las lejanas se apagan recién con la fila quieta
      const near = pos < 2.2 || pos <= vis || pos > K - 2.2;
      if (near || still) put(p, 'v', p.el, 'visibility', near ? '' : 'hidden');
    });
    const go = document.querySelector('#trainHero .slab-go span');
    const name = at(Math.round(t)).name;
    if (go && go.textContent !== name) go.textContent = name;
  }
  const at = (i) => order[((i % N) + N) % N];

  /** Lo escrito en una franja y su figura, sobre las piezas que ya están. */
  function fill(p, r, upTo, animate) {
    const from = document.createElement('div');
    from.innerHTML = slabMainHtml(r, upTo);
    ['.mission-kicker', '.mission-name', '.slab-view'].forEach((q) => { p.main.querySelector(q).innerHTML = from.querySelector(q).innerHTML; });
    p.main.querySelector('.mission-name').style.fontSize = `${slabTitleSize(r.name, titleRoom)}px`;
    slabFigure(p.main.querySelector('.slab-body'), r, animate);
  }
  // Las franjas de canto van tapadas: su figura se pone después, para no frenar la del frente
  let later = null;
  let timer = 0;
  function flush() {
    clearTimeout(timer);
    const work = later;
    later = null;
    if (work) work();
  }

  /** Otras rutinas en la misma fila, sin crear ni quitar piezas. `r` queda al frente. */
  function update(r, upTo) {
    flush();
    cancelAnimationFrame(frame);
    running = false;
    t = Math.round(t);
    const list = dayList();
    const front = ((t % K) + K) % K;
    order = Array.from({ length: N }, (_, i) => list[(((list.indexOf(r) + i - t) % N) + N) % N]);
    panels.forEach((p, i) => { p.label.textContent = order[i % N].name; });
    fill(panels[front], r, upTo, true);
    later = () => panels.forEach((p, i) => { if (i !== front) fill(p, order[i % N], upTo, false); });
    timer = setTimeout(flush, 1100);
    draw();
  }

  function settle(target, ms) {
    flush();
    cancelAnimationFrame(frame);
    const from = t;
    const start = performance.now();
    running = true;
    const done = () => {
      running = false;
      t = target;
      draw();
      if (pickedRoutine === at(target).id && from === target) return;
      pickedRoutine = at(target).id;
      renderTrainHero(true);
    };
    if (calmMotion() || from === target) { done(); return; }
    const step = (now) => {
      const x = Math.min(1, Math.max(0, (now - start) / ms));
      if (x === 1) { done(); return; }
      t = from + (target - from) * (1 - (1 - x) ** 3);
      draw();
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  draw();
  return {
    fit,
    update,
    current: () => at(Math.round(t)).id,
    go(steps) { if (!running) settle(Math.round(t) + steps, 380 + 90 * (steps - 1)); },
    attach(slabs) {
      slabs.classList.add('live');
      slabs.style.height = `${height}px`;
      stage.style.top = `${slabs.offsetTop + slabs.offsetParent.offsetTop}px`;
      let grab = null;
      let moved = false;
      slabs.addEventListener('pointerdown', (e) => {
        if (!e.isPrimary) return;
        flush();
        moved = running;                           // tomarla a medio camino sigue desde ahí
        cancelAnimationFrame(frame);
        grab = { x: e.clientX, y: e.clientY, id: e.pointerId, t, home: Math.round(t), lastX: e.clientX, lastAt: e.timeStamp, v: 0 };
        if (moved) slabs.setPointerCapture(e.pointerId);
      });
      slabs.addEventListener('pointermove', (e) => {
        if (!grab || e.pointerId !== grab.id) return;
        const x = e.clientX - grab.x;
        if (!moved) {
          if (Math.abs(x) < 8 || Math.abs(x) < Math.abs(e.clientY - grab.y)) return;
          moved = true;
          grab.x = e.clientX;                      // parte justo donde está el dedo, sin salto
          slabs.setPointerCapture(e.pointerId);
          return;
        }
        const gap = Math.max(1, e.timeStamp - grab.lastAt);
        grab.v = grab.v * 0.4 + ((e.clientX - grab.lastX) / gap) * 0.6;
        grab.lastX = e.clientX;
        grab.lastAt = e.timeStamp;
        t = Math.max(grab.home - 1, Math.min(grab.home + 1, grab.t - x / big));
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(draw);       // un dibujo por cuadro, aunque el dedo mande más
      });
      const release = () => {
        if (!grab) return;
        const g = grab;
        grab = null;
        if (!moved) return;
        const move = t - g.home;
        let target = g.home;
        if (Math.abs(g.v) > 0.35) target = g.v < 0 ? Math.ceil(t) : Math.floor(t);
        else if (Math.abs(move) > 0.28) target = g.home + Math.sign(move);
        if (target !== g.home) haptic('tick');
        settle(target, 200 + 160 * Math.min(1, Math.abs(target - t)));
      };
      slabs.addEventListener('pointerup', release);
      slabs.addEventListener('pointercancel', release);
      // Soltar después de deslizar no cuenta como toque
      slabs.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    }
  };
}

window.addEventListener('resize', () => {
  const slabs = document.querySelector('#trainHero .slabs.live');
  if (slabs && slabs.clientWidth && slabs.clientWidth !== document.getElementById('slabStage').clientWidth) renderTrainHero();
});

/** Achica la figura lo justo para que tus puntos, la barra y los rangos se vean sin bajar. */
function fitRankFigure() {
  const map = document.getElementById('bodyMap');
  const pts = document.getElementById('rankPts');
  map.style.width = '';
  const nav = document.querySelector('.bottom-nav');
  if (!pts.childElementCount || !map.clientHeight || !nav) return;
  const last = document.querySelector('#groupLegend .or-ladder') || pts;
  if (activeTab !== 'musculos') return;
  const over = last.getBoundingClientRect().bottom + window.scrollY + 8 - nav.getBoundingClientRect().top;
  if (over > 0) map.style.width = `${Math.round(100 * Math.max(0.6, 1 - over / map.clientHeight))}%`;
}

/** "Otro entrenamiento": las mismas cuatro entradas, por músculos o por tendones. */
function renderAltRow() {
  const tendon = trainKind === 'tendon';
  document.querySelector('#btnGoBuildSession b').textContent = tendon ? 'Por tendones' : 'Por músculos';
  const alt = document.getElementById('altBody');
  const key = `${profile.sex} ${trainKind}`;
  if (alt.dataset.key === key) return;
  alt.dataset.key = key;
  paintMiniBody(alt, (tendon ? ['Flexión Sostenida', 'Pared Sostenida Sin Peso', 'Talón Arriba A Una Pierna', 'Colgado Sostenido'] : ['Press Banca', 'Dominadas']).map((name) => ({ name })), tendon);
}

/** Las divisiones para elegir, con la figura de lo que entrena cada día. */
function renderSplitPicker(box) {
  const splits = splitsNow();
  const now = dayList()?.length ? currentSplit()?.id : null;
  box.innerHTML = `<button type="button" class="sp-row own" data-split="own"><span class="sp-head"><b>Haz tu split</b><span>Tú eliges los días</span></span></button>
    ${splits.map((s) => `<button type="button" class="sp-row" data-split="${s.id}">
      ${s.id === now ? '<em class="sp-now">La que usas</em>' : ''}<span class="sp-head"><b>${s.name}</b><span${s.week ? ' class="sp-week"' : ''}>${s.week ? splitWeek(s) : s.days}</span></span>
      <span class="sp-days">${s.routines.map((r) => `<span><i class="sp-body"></i><small>${r.name}</small></span>`).join('')}</span>
    </button>`).join('')}`;
  splits.forEach((s) => {
    box.querySelectorAll(`[data-split="${s.id}"] .sp-body`).forEach((el, i) => paintMiniBody(el, s.routines[i].items, trainKind === 'tendon'));
  });
  box.querySelectorAll('[data-split]').forEach((b) => b.addEventListener('click', () => {
    haptic('light');
    if (b.dataset.split === 'own') {
      openMySplit();
      return;
    }
    chooseSplit(splits.find((x) => x.id === b.dataset.split));
  }));
}

/**
 * Sin rutinas se aplica al tiro; si ya tienes, pregunta si cambiar o agregar. Los de músculos traen sus
 * días por semana (`week`) y la meta de la semana los sigue; con dos opciones, se elige aquí. En el que
 * ya usas se cambian solo los días, sin tocar las rutinas.
 */
function chooseSplit(s) {
  const have = (dayList() || []).length;
  const week = trainKind === 'tendon' ? null : s.week;
  if (!have) {
    if (week?.length > 1) openActions(s.name, week.map((n) => ({ label: `${daysText(n)} por semana${splitTurns(s, n)}`, fn: () => applySplit(s, true, n) })));
    else applySplit(s, true, week?.[0]);
    return;
  }
  const swap = (label, n) => ({
    label,
    fn: () => openConfirm(`Cambiar a ${s.name}`, `Reemplaza ${have === 1 ? 'tu rutina' : `tus ${have} rutinas`} de ${trainKind === 'tendon' ? 'tendones de ' : ''}ahora, con los cambios que les hayas hecho. ${n && n !== weekGoal ? `Tu semana pasa de ${weekGoal} a ${daysText(n)}. ` : ''}Tus series y tu rango no se borran.`, 'Cambiar', () => applySplit(s, true, n))
  });
  if (week && s.id && currentSplit()?.id === s.id) {
    openActions(s.name, [
      ...week.filter((n) => n !== weekGoal).map((n) => ({ label: `Pasar a ${daysText(n)} por semana${splitTurns(s, n)}`, fn: () => keepSplitDays(s, n) })),
      swap('Volver a las rutinas originales', week.includes(weekGoal) ? weekGoal : week[0])
    ]);
    return;
  }
  openActions(s.name, [
    ...(week && s.id ? week.map((n) => swap(`Cambiar a ${daysText(n)} por semana${splitTurns(s, n)}`, n)) : [swap(`Cambiar a ${s.name}`, week?.[0])]),
    { label: 'Agregarla a las que tengo', fn: () => applySplit(s, false) }
  ]);
}

/** Mismo split, otra cantidad de días: las rutinas quedan como están. */
async function keepSplitDays(s, n) {
  await setWeekGoal(n);
  closeOverlay('sheetSplit');
  haptic('success');
  showToast(`${s.name}, ${daysText(n)} por semana`);
  refreshAllViews();
}

// ---------- Haz tu split: días y músculos, con los ejercicios puestos ----------

// Por parte: cuántos ejercicios lleva sola, con otra, con otras dos o con más, y sus
// ejercicios en orden. En cada uno se usa el primero que calce con tu equipo.
const SPLIT_PARTS = [
  ['Pecho', [4, 3, 2, 1], [
    'Press Banca|Press Banca Con Mancuernas|Press En El Suelo Con Mancuernas|Press En El Suelo Con Pesa Rusa|Press De Pecho En Polea|Press De Pecho En Máquina|Flexiones TRX|Flexiones',
    'Press Inclinado Con Mancuernas|Press Banca Inclinado|Cruce De Polea Baja A Alta|Press Inclinado En Máquina|Press De Pecho TRX|Flexiones Abiertas',
    'Aperturas Con Mancuernas|Cruce De Poleas|Aperturas En Máquina|Aperturas TRX|Flexiones Arquero', 'Flexiones']],
  ['Espalda', [4, 3, 2, 1], [
    'Remo Con Barra|Remo Con Mancuerna|Remo Inclinado Con Mancuernas|Remo Sentado En Polea|Remo Con Pesa Rusa|Remo En Máquina|Remo TRX|Dominadas|Superman',
    'Remo Con Mancuerna|Jalón Al Pecho|Jalón En Máquina|Remo A Un Brazo TRX|Dominadas Neutras|Bird Dog',
    'Pullover Con Mancuerna|Pullover En Polea|Pullover TRX|Dominadas Supinas', 'Encogimientos Con Mancuernas|Face Pull En Polea|Face Pull TRX']],
  ['Hombros', [4, 3, 2, 1], [
    'Press Militar|Press De Hombros Con Mancuernas|Press De Hombros Con Pesa Rusa|Press De Hombros En Máquina|Flexiones Pike',
    'Elevaciones Laterales|Elevación Lateral En Polea|Elevación Lateral En Máquina|Halo Con Pesa Rusa|Remo Al Mentón',
    'Pájaros Con Mancuernas|Pájaros En Polea|Pájaros En Máquina|Face Pull TRX', 'Press De Hombros Con Mancuernas']],
  ['Bíceps', [3, 2, 2, 1], [
    'Curl Con Barra|Curl Con Mancuernas|Curl En Polea|Curl Con Pesa Rusa|Curl De Bíceps En Máquina|Curl De Bíceps TRX|Dominadas Supinas',
    'Curl Martillo|Curl Martillo Con Cuerda', 'Curl Inclinado Con Mancuernas|Curl Bayesian En Polea']],
  ['Tríceps', [3, 2, 2, 1], [
    'Extensión De Tríceps Sobre La Cabeza|Extensión De Tríceps Sobre La Cabeza En Polea|Extensión De Tríceps TRX|Extensión De Tríceps Con Pesa Rusa|Press Francés|Flexiones Diamante',
    'Press Cerrado|Extensión De Tríceps Con Cuerda|Fondos En Banco|Patada De Tríceps', 'Press Francés|Extensión De Tríceps En Polea|Extensión De Tríceps En Máquina']],
  ['Piernas', [5, 4, 3, 2], [
    'Sentadilla Con Barra|Sentadilla Goblet|Sentadilla Goblet Con Pesa Rusa|Prensa De Piernas|Sentadilla TRX|Sentadilla Libre',
    'Peso Muerto Rumano|Peso Muerto Rumano Con Mancuernas|Pull Through En Polea|Peso Muerto Con Pesa Rusa|Peso Muerto A Una Pierna TRX|Curl Nórdico',
    'Sentadilla Búlgara|Zancadas Con Mancuernas|Zancadas Con Barra|Zancada Inversa Con Pesa Rusa|Zancadas Sin Peso', 'Elevación De Gemelos Con Barra|Elevación De Gemelos|Elevación De Gemelos TRX|Elevación De Gemelos Con Pesa Rusa|Elevación De Gemelos Sin Peso',
    'Curl Femoral TRX|Curl Femoral En Polea|Curl Femoral Sentado En Máquina']],
  ['Abdominales', [3, 2, 1, 1], ['Rodillas Al Pecho TRX|Crunch En Polea|Crunch Inverso', 'Crunch|Crunch Con Mancuerna', 'Plancha']]
];
const MAX_SPLIT_DAYS = 7;
let splitDraft = [];         // [{ name, parts: ['Pecho'] }]

/** Ejercicios de un día según sus partes, con las mismas series que en las otras divisiones. */
/** Partes de "Haz tu split": músculos o zonas de tendones. */
const splitParts = () => (trainKind === 'tendon'
  ? CAT().TENDON_ZONES.map((z) => [z.name, z.sets, z.slots.map((s) => s.join('|'))])
  : SPLIT_PARTS);

function splitDayItems(day) {
  const known = new Map(CAT().SPLITS.flatMap((s) => s.routines).flatMap((r) => r.items).map((it) => [it.name, it]));
  const fits = (n) => {
    const e = CAT().findExercise(n);
    return e && e.equipment.every((x) => x === 'corporal' || settings.equipment.includes(x));
  };
  const used = new Set();
  const list = [];
  splitParts().filter(([n]) => day.parts.includes(n)).forEach(([, counts, slots]) => {
    const max = counts[Math.min(day.parts.length, 4) - 1];
    slots.slice(0, max).forEach((slot) => {
      const name = slot.split('|').find((n) => !used.has(n) && fits(n));
      if (!name) return;
      used.add(name);
      list.push(known.has(name) ? clone(known.get(name)) : sessionItemFor(name));
    });
  });
  return list.sort((a, b) => b.rest - a.rest);
}

/** Los que sirven en su lugar con tu equipo: primero los de su misma casilla, después los de su músculo. */
function similarExercises(name) {
  const ex = CAT().findExercise(name);
  if (!ex) return [];
  const fits = (e) => e && e.name !== name && e.equipment.every((x) => x === 'corporal' || settings.equipment.includes(x));
  const slot = SPLIT_PARTS.flatMap(([, , slots]) => slots).map((s) => s.split('|')).filter((s) => s.includes(name)).flat().map((n) => CAT().findExercise(n));
  const muscle = CAT().EXERCISES.filter((e) => e.primary[0] === ex.primary[0])
    .sort((a, b) => (Boolean(b.compound) === Boolean(ex.compound)) - (Boolean(a.compound) === Boolean(ex.compound)));
  return [...new Set(slot.concat(muscle).filter(fits).map((e) => e.name))];
}

/** Al tocar un ejercicio en la bienvenida: el que sigue de su músculo, en rueda. */
function nextSimilar(name, used) {
  const m = CAT().findExercise(name).primary[0];
  const list = CAT().EXERCISES.filter((e) => e.primary[0] === m && (e.name === name || (!used.has(e.name) && e.equipment.every((x) => x === 'corporal' || settings.equipment.includes(x))))).map((e) => e.name);
  return list.length > 1 ? list[(list.indexOf(name) + 1) % list.length] : '';
}

/** Copia de una rutina con los ejercicios que no puedes hacer cambiados por parecidos. */
function fitRoutine(r) {
  const out = clone(r);
  const can = (n) => { const e = CAT().findExercise(n); return !e || e.equipment.every((x) => x === 'corporal' || settings.equipment.includes(x)); };
  const used = new Set(out.items.map((it) => it.name).filter(can));
  out.items = out.items.map((it) => {
    if (can(it.name)) return it;
    const name = similarExercises(it.name).find((n) => !used.has(n));
    if (!name) return null;
    used.add(name);
    return { ...sessionItemFor(name), sets: it.sets };
  }).filter(Boolean);
  return out;
}

function splitDayName(day, i) {
  if (day.name.trim()) return day.name.trim();
  const p = splitParts().map(([n]) => n).filter((n) => day.parts.includes(n));
  if (!p.length || p.length > 3) return p.length ? `Cuerpo completo ${i + 1}` : `Día ${i + 1}`;
  const last = p.length > 1 ? p.pop().toLowerCase() : '';
  return p.map((n, k) => (k ? n.toLowerCase() : n)).join(', ') + (last ? ` y ${last}` : '');
}

function openMySplit(days = 3) {
  splitDraft = Array.from({ length: days }, () => ({ name: '', parts: [] }));
  document.getElementById('mySplitName').value = '';
  renderMySplit();
  closeOverlay('sheetSplit');
  openOverlay('sheetMySplit');
}

function renderMySplit() {
  const box = document.getElementById('mySplitDays');
  box.innerHTML = splitDraft.map((d, i) => `<section class="ms-day" data-day="${i}">
      <div class="ms-top field"><b>${i + 1}</b><input type="text" maxlength="40" aria-label="Nombre del día ${i + 1}" value="${escapeHtml(d.name)}" placeholder="${escapeHtml(splitDayName({ ...d, name: '' }, i))}" autocomplete="off" />
        ${splitDraft.length > 1 ? `<button class="btn-icon ms-del" type="button" aria-label="Quitar el día ${i + 1}">✕</button>` : ''}</div>
      <div class="ms-parts">${splitParts().map(([n]) => `<button type="button" class="chip-btn${d.parts.includes(n) ? ' active' : ''}" data-part="${n}" aria-pressed="${d.parts.includes(n)}">${n}</button>`).join('')}</div>
      ${d.parts.length ? `<p>${splitDayItems(d).map((it) => escapeHtml(showName(it.name))).join(', ')}</p>` : ''}
    </section>`).join('');
  box.querySelectorAll('.ms-day').forEach((el) => {
    const i = Number(el.dataset.day);
    const d = splitDraft[i];
    el.querySelector('input').addEventListener('input', (e) => { d.name = e.target.value; });
    el.querySelector('.ms-del')?.addEventListener('click', () => { splitDraft.splice(i, 1); renderMySplit(); });
    el.querySelectorAll('[data-part]').forEach((b) => b.addEventListener('click', () => {
      const n = b.dataset.part;
      d.parts = d.parts.includes(n) ? d.parts.filter((x) => x !== n) : d.parts.concat(n);
      haptic('tick');
      renderMySplit();
    }));
  });
  document.getElementById('btnMySplitAdd').classList.toggle('hidden', splitDraft.length >= MAX_SPLIT_DAYS);
}

function saveMySplit() {
  const empty = splitDraft.findIndex((d) => !d.parts.length);
  if (empty !== -1) { showToast(`Elige qué entrenas el día ${empty + 1}`, 'error'); return; }
  const none = splitDraft.findIndex((d) => !splitDayItems(d).length);
  if (none !== -1) { showToast(`Con tu equipo no hay ejercicios para el día ${none + 1}`, 'error'); return; }
  const name = document.getElementById('mySplitName').value.trim() || 'Mi split';
  chooseSplit({
    name,
    week: [splitDraft.length],
    routines: splitDraft.map((d, i) => ({ id: newId('r'), name: splitDayName(d, i), desc: '', split: name, ...(trainKind === 'tendon' ? { tendon: true } : {}), items: splitDayItems(d) }))
  });
}

async function applySplit(s, replace, goal = s.week?.[0]) {
  const tendon = trainKind === 'tendon';
  const days = dayList() || [];
  const have = new Set(replace ? [] : days.map((r) => r.id));
  const fresh = s.routines.filter((r) => !have.has(r.id)).map(fitRoutine);
  if (tendon) tendonRoutines = replace ? fresh : days.concat(fresh);
  else routines = replace ? fresh : routines.concat(fresh);
  pickedRoutine = fresh.length && !replace ? fresh[0].id : '';
  await saveRoutines();
  // La meta de la semana sigue los días del split; agregar rutinas a las tuyas no la cambia
  if (!tendon && replace && goal) await setWeekGoal(goal);
  closeOverlay('sheetSplit');
  closeOverlay('sheetMySplit');
  haptic('success');
  showToast(fresh.length ? `${s.name} listo` : 'Ya tienes esas rutinas');
  refreshAllViews();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/** Nombre de la rutina que se hizo un día (si se hizo al menos la mitad de sus ejercicios). */
function routineForDay(names) {
  let best = null;
  let bestHits = 0;
  allRoutines().forEach((r) => {
    const own = new Set(r.items.map((it) => it.name));
    if (!own.size) return;
    const hits = [...names].filter((n) => own.has(n)).length;
    if (hits >= Math.ceil(own.size / 2) && hits > bestHits) { best = r.name; bestHits = hits; }
  });
  return best;
}

function renderRoutines() {
  renderTrainHero();
}

/** Los últimos entrenos, cerrados: tocar uno lo abre en Historial. */
function renderRecentSessions() {
  const box = document.getElementById('recentSessions');
  const days = groupByDate(records).slice(0, 3);
  box.innerHTML = days.length ? '' : '<div class="empty-inline">Aún no hay entrenos. Cuando termines el primero lo verás aquí.</div>';
  const prIds = days.length ? buildPrIdSet() : new Set();
  days.forEach(([fecha, rows]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rs-row';
    const t = trainingDay(fecha, rows, prIds);
    b.style.setProperty('--tint', t.color);
    b.innerHTML = dayHeadHtml(t);
    b.addEventListener('click', () => openHistoryDay(fecha));
    box.appendChild(b);
  });
}

/** Para qué sirve el tendón que trabaja un ejercicio. */
const tendonNote = (name) => { const t = CAT().tendonsOf(name)[0]; return t ? `<p class="td-what">${t.what}</p>` : ''; };

function openRoutineSheet(r, { generated = false } = {}) {
  routineSheetTarget = r;
  document.getElementById('routineSheetTitle').textContent = r.name;
  document.getElementById('routineSheetDesc').textContent =
    `${r.desc ? r.desc + ' ' : ''}Unos ${routineMinutes(r)} minutos.`;
  document.getElementById('routineSheetMuscles').innerHTML = r.tendon ? '' : muscleTagsForIds(routineMuscleIds(r.items));
  document.getElementById('routineSheetList').innerHTML = r.items.map((it) => `
    <li>
      <div>
        <span class="rd-name">${escapeHtml(showName(it.name))}</span>
        <span class="muscle-tags">${muscleTagsHtml(it.name, { max: 3, compact: true })}</span>
        ${tendonNote(it.name)}
      </div>
      <span class="rd-dose"><b>${escapeHtml(doseText(it))}</b>${r.failure && !isCardio(it.name) ? failPill() : ''}</span>
    </li>`).join('');
  document.getElementById('btnEditRoutine').classList.toggle('hidden', generated);
  document.getElementById('btnSaveGenerated').classList.toggle('hidden', !generated);
  openOverlay('sheetRoutine');
}

function confirmDeleteRoutine(r) {
  openConfirm('Eliminar rutina', `Se eliminará "${r.name}". Tus series registradas no se borran.`, 'Eliminar rutina', async () => {
    listOf(r).splice(listOf(r).findIndex((x) => x.id === r.id), 1);
    await saveRoutines();
    closeOverlay('sheetRoutineEdit');
    haptic('warning');
    showToast(`"${r.name}" eliminada`, 'error');
    renderRoutines();
  });
}

async function moveRoutine(r) {
  const list = listOf(r);
  const i = list.indexOf(r);
  list.splice(i, 1);
  list.splice(i - 1, 0, r);
  await saveRoutines();
  pickedRoutine = r.id;
  renderRoutines();
}

async function duplicateRoutine(r) {
  const copy = clone(r);
  copy.id = newId('r');
  copy.name = `${r.name} (copia)`;
  listOf(r).splice(listOf(r).indexOf(r) + 1, 0, copy);
  await saveRoutines();
  showToast('Rutina duplicada');
  renderRoutines();
}

/** Quita las rutinas sugeridas antiguas y pone Push / Pull / Legs delante de las tuyas. */
function migrateRoutines(list) {
  const kept = list.filter((r) => !CAT().OLD_ROUTINE_IDS.includes(r.id));
  const have = new Set(kept.map((r) => r.id));
  return CAT().ROUTINES.filter((r) => !have.has(r.id)).map(clone).concat(kept);
}

async function restoreSuggestedRoutines() {
  const have = new Set(routines.map((r) => r.id));
  const missing = CAT().ROUTINES.filter((r) => !have.has(r.id)).map(clone);
  routines = routines.concat(missing);
  await saveRoutines();
  showToast(missing.length ? `${missing.length} ${missing.length === 1 ? 'rutina restaurada' : 'rutinas restauradas'}` : 'Ya tienes todas las sugeridas');
  refreshAllViews();
}

// ---------- Editor de rutina ----------

function openRoutineEditor(r) {
  routineDraft = r ? clone(r) : { id: newId('r'), name: '', desc: '', items: [], ...(trainKind === 'tendon' ? { tendon: true } : {}) };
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
        <span class="re-name">${escapeHtml(showName(it.name))}</span>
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
        <label class="re-field"><span>${isCardio(it.name) ? 'Minutos' : isTimed(it.name) ? 'Segundos' : 'Reps'}</span><input class="re-reps" type="text" value="${escapeHtml(it.reps)}" maxlength="12" /></label>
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
    row.querySelector('.re-reps').addEventListener('input', (e) => { it.reps = e.target.value.trim() || sessionItemFor(it.name).reps; });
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
  const list = listOf(routineDraft);
  const idx = list.findIndex((r) => r.id === routineDraft.id);
  if (idx === -1) list.unshift(routineDraft);
  else list[idx] = routineDraft;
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
  const n = target ? target.sets : isCardio(name) ? 1 : Math.max(prev.length, 3);
  return {
    name,
    target: target || null,
    sets: Array.from({ length: n }, () => ({ kg: '', reps: '', done: false, recordId: null }))
  };
}

/** Nota del entrenamiento, una por día: { 'aaaa-mm-dd': texto }. */
let trainNotes = {};

async function saveTrainNote(fecha, text) {
  const t = String(text || '').trim();
  if ((trainNotes[fecha] || '') === t) return;
  if (t) trainNotes[fecha] = t;
  else delete trainNotes[fecha];
  await window.WTDB.setSetting('train_notes', trainNotes);
}

/** Nota fija de cada ejercicio ("banco en el 3"): aparece siempre que se hace. { nombre: texto } */
let exerciseNotes = {};

function readExerciseNotes(notes) {
  return isObj(notes) ? Object.fromEntries(Object.entries(notes).filter(([n, t]) => n && typeof t === 'string' && t.trim()).map(([n, t]) => [n, t.trim().slice(0, 200)])) : {};
}

async function saveExerciseNote(name, text) {
  const t = String(text || '').trim();
  if ((exerciseNotes[name] || '') === t) return;
  if (t) exerciseNotes[name] = t;
  else delete exerciseNotes[name];
  await window.WTDB.setSetting('exercise_notes', exerciseNotes);
}

/** La nota a la vista y editable ahí mismo; sin nota, el botón para agregarla. Devuelve [botón, campo]. */
function exerciseNoteField(name) {
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'ex-note-add';
  add.textContent = 'Agregar nota';
  add.setAttribute('aria-label', `Agregar nota fija a ${name}`);
  const box = document.createElement('label');
  box.className = 'ex-note';
  box.innerHTML = '<span>Nota</span><textarea rows="1" maxlength="200" enterkeyhint="done" placeholder="Banco en el 3, agarre cerrado"></textarea>';
  const text = box.lastElementChild;
  text.setAttribute('aria-label', `Nota fija de ${name}`);
  text.value = exerciseNotes[name] || '';
  add.hidden = Boolean(text.value);
  box.hidden = !text.value;
  add.addEventListener('click', () => {
    add.hidden = true;
    box.hidden = false;
    fitNotes(box);
    text.focus();
  });
  // Se guarda al escribir: terminar la sesión o cerrar la app no la pierde
  text.addEventListener('input', () => { fitNotes(box); saveExerciseNote(name, text.value); });
  text.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); text.blur(); } });
  return [add, box];
}

/** Cada nota, del alto de su texto. */
function fitNotes(root) {
  root.querySelectorAll('textarea').forEach((t) => {
    t.style.height = '';
    if (t.scrollHeight) t.style.height = `${t.scrollHeight}px`;
  });
}

async function saveSession() {
  await window.WTDB.setSetting('active_session', session);
}

async function startSession({ name, routineId = null, items = [], failure = false, tendon = false }) {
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
    ...(tendon ? { tendon } : {}),
    fecha: todayISO(),
    startedAt: Date.now(),
    note: trainNotes[todayISO()] || '',
    exercises: items.map((it) => makeExercise(it.name, { sets: it.sets, reps: it.reps, rest: it.rest, failure }))
  };
  await saveSession();
  syncScreen();
  closeOverlay('sheetRoutine');
  switchTab('entrenar');
  renderTrain();
  window.scrollTo({ top: 0 });
  haptic('success');
}

function startSessionFromRoutine(r) {
  startSession({ name: r.name, routineId: r.id, items: r.items, failure: Boolean(r.failure), tendon: Boolean(r.tendon) });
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
  if (activeTab === 'entrenar') renderHeader();      // primero: de su alto depende cuánto cabe en la franja
  if (session) {
    home.classList.add('hidden');
    view.classList.remove('hidden');
    syncSessionWithRecords();
    renderSession();
    startClock();
  } else {
    view.classList.add('hidden');
    home.classList.remove('hidden');
    stopClock();
    document.getElementById('paneRutinas').classList.toggle('hidden', trainMode !== 'rutinas');
    document.getElementById('paneSuelta').classList.toggle('hidden', trainMode !== 'suelta');
    if (trainMode === 'rutinas') {
      renderRoutines();
      renderRecentSessions();
      renderAltRow();
    }
  }
  if (activeTab === 'entrenar') renderHeader();
}

function startClock() {
  const tick = () => {
    if (!session) return;
    const secs = Math.floor((Date.now() - session.startedAt) / 1000);
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    const text = h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
    document.getElementById('sessionClock').textContent = text;
    document.getElementById('sessionBarClock').textContent = text;
  };
  tick();
  clearInterval(clockTimer);
  clockTimer = setInterval(tick, 1000);
}

function stopClock() {
  clearInterval(clockTimer);
  clockTimer = null;
}

/** Con un entrenamiento abierto, las otras pestañas llevan una franja para volver a él. */
function renderSessionBar() {
  const show = Boolean(session) && activeTab !== 'entrenar';
  document.getElementById('sessionBar').classList.toggle('hidden', !show);
  document.body.classList.toggle('session-away', show);
  if (!show) return;
  const total = session.exercises.reduce((a, ex) => a + ex.sets.length, 0);
  document.getElementById('sessionBarName').textContent = session.name;
  document.getElementById('sessionBarSets').textContent = `${sessionSetCount()} de ${total} series`;
  if (!clockTimer) startClock();
}

function renderSessionStats() {
  const n = sessionSetCount();
  const vol = session.exercises.reduce((a, ex) => a + ex.sets.reduce((b, s) => {
    const rec = s.done ? records.find((r) => r.id === s.recordId) : null;
    return b + (rec ? setVolume(rec) : 0);
  }, 0), 0);
  const total = session.exercises.reduce((a, ex) => a + ex.sets.length, 0);
  document.getElementById('sessionStats').textContent =
    `${n}${total ? ` de ${total}` : ''} ${(total || n) === 1 ? 'serie' : 'series'}${vol > 0 ? `, ${formatVolume(vol)}` : ''}`;
  // Terminar llama la atención solo cuando ya no queda nada por marcar
  const ready = total > 0 && n >= total;
  document.getElementById('btnFinishSession').classList.toggle('btn-primary', ready);
  document.getElementById('btnFinishSession').classList.toggle('btn-secondary', !ready);
  document.getElementById('sessionProgressFill').style.width = `${total ? Math.round((n / total) * 100) : 0}%`;
}

let sxFocus = null;          // ejercicio que abriste a mano; null = el que toca

function renderSession() {
  document.getElementById('btnRenameSession').textContent = session.name;
  renderSessionStats();
  document.getElementById('sessionNote').value = session.note || '';
  const wrap = document.getElementById('sessionExercises');
  wrap.innerHTML = '';
  if (!session.exercises.length) {
    wrap.innerHTML = '<div class="empty-inline">Agrega el primer ejercicio para empezar.</div>';
  }
  const current = session.exercises.findIndex((ex) => !ex.sets.length || ex.sets.some((x) => !x.done));
  session.exercises.forEach((ex, exIdx) => {
    const card = renderSessionExercise(ex, exIdx);
    if (exIdx === current) card.classList.add('current');
    if (ex === (session.exercises.includes(sxFocus) ? sxFocus : session.exercises[current])) card.classList.add('open');
    wrap.appendChild(card);
    const next = session.exercises[exIdx + 1];
    if (card.classList.contains('open') && next) wrap.appendChild(restBetweenRow(next));
  });
  fitNotes(wrap);
}

/** Ejercicio con mancuernas: el peso que se anota es el de una mancuerna. */
const FAIL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>';
const failPill = (big = false) => `<span class="fail-pill${big ? ' big' : ''}">${FAIL_ICON}Al fallo</span>`;

/** Con el propio cuerpo: los kilos son solo el lastre. */
const isBodyweightExercise = (name) => {
  if (CAT().findExercise(name)?.body) return true;
  const eq = CAT().findExercise(name)?.equipment || findCustom(name)?.equipment || [];
  if (CAT().tendonsOf(name).length) return !eq.some((x) => ['barra', 'mancuernas', 'pesarusa', 'polea', 'saco'].includes(x) || isMachine(x));
  return eq.length > 0 && eq.every((x) => CAT().BODYWEIGHT.includes(x));
};

function isDumbbellExercise(name) {
  const cat = CAT().findExercise(name);
  const custom = customExercises.find((c) => CAT().foldName(c.name) === CAT().foldName(name));
  const eq = cat ? cat.equipment : custom && Array.isArray(custom.equipment) ? custom.equipment : [];
  return eq.includes('mancuernas');
}

/** El peso más duro de esas series: con ayuda de la máquina, el menor. */
const hardestKg = (name, list) => list.reduce((m, r) => (harderKg(name, r.peso, m) ? r.peso : m), list[0].peso);
/** Un paso más difícil: más kilos o, con ayuda de la máquina, menos. */
const stepKg = (name, kg) => roundClean(isAssisted(name) ? Math.max(0, kg - settings.weightStep) : kg + settings.weightStep);

/**
 * Doble progresión: con el peso más alto de la vez pasada, si la mejor serie llegó al
 * tope de reps y las demás no bajaron del mínimo, toca subir un paso; si no, una rep más.
 */
function nextStep(ex, prev) {
  if (!prev.length || isCardio(ex.name)) return null;
  const range = String(ex.target ? ex.target.reps : sessionItemFor(ex.name).reps).match(/\d+/g);
  if (!range) return null;
  const low = Number(range[0]);
  const top = Number(range[range.length - 1]);
  const kg = hardestKg(ex.name, prev);
  const reps = prev.filter((r) => r.peso === kg).map((r) => r.reps);
  const best = Math.max(...reps);
  const hurt = CAT().tendonsOf(ex.name).length && tendonPain[prev[0].fecha] > WTTendons.PAIN_MAX;   // molestó: se repite lo mismo
  if (hurt) return { up: false, kg, reps: Math.min(best, top), even: false };
  if (kg > 0 && best >= top && Math.min(...reps) >= low) {
    return { up: true, kg: stepKg(ex.name, kg), low };
  }
  const harder = kg > 0 ? null : CAT().HARDER[ex.name];
  if (harder && best >= top && Math.min(...reps) >= low && hasEquipment({ ...CAT().findExercise(harder), equipment: CAT().findExercise(harder).equipment.filter((q) => q !== 'corporal') })) {
    return { up: false, kg: 0, reps: top, even: false, harder };
  }
  if (!(kg > 0) && best >= top && Math.min(...reps) >= low && CAT().findExercise(ex.name)?.equipment.includes('banda')) return { up: false, kg: 0, reps: low, even: false, banda: true };
  // Con peso, las reps nunca pasan del tope: si ya llegaste, falta emparejar las demás series
  return { up: false, kg, reps: kg > 0 ? Math.min(best + 1, top) : best + 1, even: kg > 0 && best >= top };
}

/** El objetivo de un ejercicio: el de su rutina o, si no está en ninguna, el general. */
function targetFor(name) {
  return allRoutines().flatMap((r) => r.items).find((it) => it.name === name) || sessionItemFor(name);
}

/** Por qué toca ese peso hoy, o qué falta para subirlo. */
function stepHint(ex, prev, step) {
  if (isCardio(ex.name)) return prev.length ? `La última vez: ${setText(prev[prev.length - 1])}.` : 'Anota los minutos al terminar. La distancia es opcional.';
  const nums = String(ex.target ? ex.target.reps : sessionItemFor(ex.name).reps).match(/\d+/g);
  if (!nums) return '';
  const timed = isTimed(ex.name);
  const u = timed ? 'segundos' : 'reps';
  const low = Number(nums[0]);
  const top = Number(nums[nums.length - 1]);
  const range = low === top ? `${top}` : `${low} a ${top}`;
  if (!prev.length) {
    return isBodyweightExercise(ex.name) ? `Primera vez. Busca ${range} ${u}.` : `Primera vez. Elige ${isAssisted(ex.name) ? 'una ayuda' : 'un peso'} que te deje justo en ${range} ${u}.`;
  }
  if (!step) return '';
  const help = isAssisted(ex.name);
  const goUp = `${help ? 'Bajas la ayuda' : 'Subes'} a ${formatKg(stepKg(ex.name, step.kg))} kg`;
  if (step.banda) return `Llegaste a ${top} ${u}. Usa una banda más dura.`;
  if (step.harder) return `Llegaste a ${top} ${u}. Ya puedes pasar a ${step.harder}.`;
  if (step.up) return `Llegaste a ${top} ${u} con ${formatKg(hardestKg(ex.name, prev))} kg${help ? ' de ayuda. Te toca bajarla' : '. Te toca subir'}.`;
  if (step.even) return `Ya llegaste a ${top} ${u}. ${goUp} cuando ninguna serie baje de ${low}.`;
  if (step.kg > 0) return `${goUp} cuando hagas ${top} ${u}${low < top ? ` y ninguna serie baje de ${low}` : ''}.`;
  return timed ? 'Un segundo más que la vez pasada.' : 'Una rep más que la vez pasada.';
}

/** Al terminar el ejercicio: qué toca la próxima vez. */
function nextTimeText(ex) {
  const today = ex.sets.map((s) => records.find((r) => r.id === s.recordId)).filter(Boolean);
  const step = nextStep(ex, today);
  if (!step) return '';
  if (step.harder) return `<b>La próxima: ${step.harder}</b>`;
  if (step.up) return `<b>La próxima: ${isAssisted(ex.name) ? 'baja la ayuda' : 'sube'} a ${formatKg(step.kg)} kg</b>`;
  return `La próxima: ${step.kg > 0 ? `${formatKg(step.kg)} kg × ${step.reps}` : `${step.reps} ${isTimed(ex.name) ? 's' : 'reps'}`}`;
}

/** Progreso: qué hacer la próxima vez con el ejercicio elegido. */
function renderProgressNext(name) {
  const el = document.getElementById('progressNext');
  const prev = previousSets(name, '9999');
  const ex = { name, target: targetFor(name) };
  const step = nextStep(ex, prev);
  el.classList.toggle('hidden', !step);
  if (!step) return;
  el.classList.toggle('go', step.up);
  el.innerHTML = `<span>Próxima vez</span><b>${step.up ? `${isAssisted(name) ? 'Baja' : 'Sube'} a ${formatKg(step.kg)} kg` : step.kg > 0 ? `${formatKg(step.kg)} kg × ${step.reps}` : `${step.reps} ${isTimed(name) ? 's' : 'reps'}`}</b><small>${stepHint(ex, prev, step)}</small>`;
}

/** Franja del ejercicio: qué toca hoy, la meta y el descanso, a todo el ancho. */
function planHtml(ex, step) {
  if (isCardio(ex.name)) return '';
  const cells = [];
  if (step) {
    cells.push(`<div class="sx-go${step.up ? ' raise' : ''}"><span>${step.up ? (isAssisted(ex.name) ? 'Baja a' : 'Sube a') : 'Busca'}</span><b>${step.kg > 0 || step.up ? `${formatKg(step.kg)} kg` : `${step.reps} ${isTimed(ex.name) ? 's' : 'reps'}`}${step.kg > 0 && !step.up ? ` × ${step.reps}` : ''}</b></div>`);
  }
  if (ex.target) {
    cells.push(`<div><span${ex.target.failure ? ' class="fail"' : ''}>${ex.target.failure ? `${FAIL_ICON}Al fallo` : 'Meta'}</span><b>${ex.target.sets} × ${escapeHtml(ex.target.reps)}${isTimed(ex.name) ? ' s' : ''}</b></div>`);
    cells.push(`<div><span>Descanso</span><b>${formatRest(ex.target.rest || DEFAULT_REST)}</b></div>`);
  }
  return cells.length ? `<div class="sx-plan">${cells.join('')}</div>` : '';
}

function placeholderFor(ex, i, prev, step) {
  if (step && step.up) return { kg: formatKg(step.kg), reps: String(step.low) };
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
  const step = nextStep(ex, prev);
  const card = document.createElement('article');
  const cardio = isCardio(ex.name);
  card.className = `sx${cardio ? ' cardio' : ''}${cardio && !CAT().findExercise(ex.name).km ? ' no-km' : ''}`;
  const doneCount = ex.sets.filter((s) => s.done).length;
  if (ex.sets.length > 0 && doneCount === ex.sets.length) card.classList.add('complete');
  const tags = muscleTagsHtml(ex.name, { compact: true });
  // Las series van arriba; los músculos y la técnica, debajo. En tendones se lee antes cómo se hace
  const infoHtml = `<div class="sx-info">
      <div class="sx-zone"></div>
      <div><div class="muscle-tags">${tags}</div>${CAT().findExercise(ex.name)?.how ? `<p class="td-how">${CAT().findExercise(ex.name).how}</p>` : ''}${tendonNote(ex.name)}<p>${stepHint(ex, prev, step)}</p>${step?.harder && !doneCount ? '<button class="chip-btn sx-harder" type="button">Cambiar a esa versión</button>' : ''}${videoLink(ex.name)}</div>
    </div>`;
  card.innerHTML = `
    <header class="sx-head">
      <span class="sx-num" aria-hidden="true">${exIdx + 1}</span>
      <div class="sx-titles">
        <h3 class="sx-name"><button class="sx-toggle" type="button">${escapeHtml(showName(ex.name))}</button></h3>
        <p class="sx-line">${card.classList.contains('complete') ? ex.sets.map((s) => records.find((r) => r.id === s.recordId)).filter(Boolean).map((r) => (isCardio(ex.name) ? setText(r) : `${formatKg(r.peso)} × ${r.reps}`)).join(', ') : (ex.target ? escapeHtml(doseText({ ...ex.target, name: ex.name })) : '') + (step ? `${ex.target ? ', ' : ''}${step.up ? `${isAssisted(ex.name) ? 'baja' : 'sube'} a ${formatKg(step.kg)} kg` : step.kg > 0 ? `${formatKg(step.kg)} kg × ${step.reps}` : `${step.reps} ${isTimed(ex.name) ? 's' : 'reps'}`}` : '')}</p>
      </div>
      <span class="sx-count">${doneCount}/${ex.sets.length}</span>
      <button class="btn-icon sx-more" type="button" aria-label="Opciones de ${escapeHtml(showName(ex.name))}">⋯</button>
      ${card.classList.contains('complete') ? `<p class="sx-next">${nextTimeText(ex)}</p>` : ''}
    </header>
    ${CAT().tendonsOf(ex.name).length ? infoHtml : ''}
    ${planHtml(ex, step)}
    ${isTimed(ex.name) && CAT().tendonsOf(ex.name).length && ex.sets.some((s) => !s.done) ? `<button class="sx-hold" type="button">Aguantar <span>serie ${ex.sets.findIndex((s) => !s.done) + 1}</span></button>` : ''}
    <div class="sx-warm"></div>
    <div class="sx-grid" role="table">
      <div class="sx-row sx-hdr" role="row">
        <span role="columnheader">${cardio ? 'Vez' : 'Serie'}</span><span role="columnheader">Anterior</span>
        <span role="columnheader"${isDumbbellExercise(ex.name) ? ' title="Kilos de una mancuerna"' : ''}>${cardio ? 'km' : isDumbbellExercise(ex.name) ? 'kg c/u' : isAssisted(ex.name) ? 'kg ayuda' : isBodyweightExercise(ex.name) ? 'kg extra' : 'kg'}</span><span role="columnheader">${cardio ? 'Min' : isTimed(ex.name) ? 'Seg.' : 'Reps'}</span><span></span>
      </div>
    </div>
    <div class="sx-foot">
      <button class="chip-btn sx-add" type="button">${cardio ? 'Otra vez' : 'Agregar serie'}</button>
      <button class="chip-btn sx-remove" type="button" ${ex.sets.length ? '' : 'disabled'}>${cardio ? 'Quitar' : 'Quitar serie'}</button>
    </div>
    ${CAT().tendonsOf(ex.name).length ? '' : infoHtml}`;

  const mu = getExerciseMuscles(ex.name);
  const zone = card.querySelector('.sx-zone');
  if (mu.primary.length) {
    const td = CAT().tendonsOf(ex.name);
    if (td.length) window.WTBodyMap.renderTendonPart(zone, td[0].part, td.flatMap((t) => t.figs));
    else window.WTBodyMap.renderPart(zone, mu.primary, 'var(--accent)', mu.secondary);
  } else zone.remove();

  const [noteAdd, noteBox] = exerciseNoteField(ex.name);
  const info = card.querySelector('.sx-info');
  info.lastElementChild.append(noteAdd);
  // La nota ya escrita se ve antes de empezar: es un ajuste del banco o del agarre
  card.querySelector('.sx-head').after(noteBox);

  const grid = card.querySelector('.sx-grid');
  if (!cardio) renderWarmup(card, ex, prev, step);
  ex.sets.forEach((s, i) => {
    const ph = placeholderFor(ex, i, prev, step);
    const p = prev[i];
    const rec = s.done ? records.find((r) => r.id === s.recordId) : null;
    const row = document.createElement('div');
    row.className = `sx-row${s.done ? ' done' : ''}`;
    row.setAttribute('role', 'row');
    row.innerHTML = `
      <span class="sx-n">${i + 1}</span>
      <span class="sx-prev">${p ? (cardio ? setText(p) : `${formatKg(p.peso)} × ${p.reps}`) : '—'}</span>
      <input class="sx-kg" type="text" inputmode="decimal" aria-label="${cardio ? 'Kilómetros, vez' : 'Kilos serie'} ${i + 1}" placeholder="${escapeHtml(ph.kg || '0')}" value="${escapeHtml(rec ? (cardio && !rec.peso ? '' : formatKg(rec.peso)) : s.kg)}" />
      <input class="sx-reps" type="number" inputmode="numeric" min="1" max="${cardio ? MAX_MINUTES : MAX_REPS}" aria-label="${cardio ? 'Minutos, vez' : 'Repeticiones serie'} ${i + 1}" placeholder="${escapeHtml(ph.reps)}" value="${escapeHtml(rec ? String(rec.reps) : s.reps)}" />
      <button class="sx-check" type="button" aria-pressed="${s.done}" aria-label="${s.done ? 'Desmarcar' : 'Marcar'} serie ${i + 1}">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
      </button>`;
    const kgEl = row.querySelector('.sx-kg');
    const repsEl = row.querySelector('.sx-reps');
    // La distancia no se supone: si queda vacía, se guardan solo los minutos
    const kgOf = () => kgEl.value || (cardio ? '0' : kgEl.placeholder);
    if (cardio) kgEl.placeholder = '—';
    const onEdit = async () => {
      s.kg = kgEl.value;
      s.reps = repsEl.value;
      if (s.done) await updateLoggedSet(ex, s, kgOf(), repsEl.value || repsEl.placeholder);
      await saveSession();
    };
    kgEl.addEventListener('change', onEdit);
    repsEl.addEventListener('change', onEdit);
    row.querySelector('.sx-check').addEventListener('click', () => {
      // Al cerrar la última serie se abre solo el ejercicio que sigue
      sxFocus = !s.done && ex.sets.every((x) => x === s || x.done) ? null : ex;
      toggleSet(ex, s, kgOf(), repsEl.value || repsEl.placeholder);
    });
    grid.appendChild(row);
  });

  card.querySelector('.sx-toggle').addEventListener('click', () => {
    sxFocus = card.classList.contains('open') ? null : ex;
    haptic('tick');
    renderSession();
  });
  card.querySelector('.sx-hold')?.addEventListener('click', () => startHold(ex));
  card.querySelector('.sx-harder')?.addEventListener('click', () => swapSessionExercise(exIdx, step.harder));
  card.querySelector('.sx-add').addEventListener('click', async () => {
    sxFocus = ex;
    ex.sets.push({ kg: '', reps: '', done: false, recordId: null });
    haptic('tick');
    await saveSession();
    renderSession();
  });
  card.querySelector('.sx-remove').addEventListener('click', async () => {
    const last = ex.sets[ex.sets.length - 1];
    if (!last) return;
    sxFocus = ex;
    if (last.done) await removeLoggedSet(last);
    ex.sets.pop();
    haptic('light');
    await saveSession();
    renderSession();
  });
  card.querySelector('.sx-more').addEventListener('click', () => openActions(showName(ex.name), [
    { label: 'Cambiar por otro ejercicio', fn: () => { swapIndex = exIdx; openExercisePicker('session-swap'); } },
    ...(cardio ? [] : [{ label: 'Editar músculos', fn: () => openMuscleEditor(ex.name) }]),
    { label: 'Ver progreso', fn: () => { selectedExerciseFilter = ex.name; switchTab('progreso'); } },
    { label: 'Subir', disabled: exIdx === 0, fn: () => moveSessionExercise(exIdx, -1) },
    { label: 'Bajar', disabled: exIdx === session.exercises.length - 1, fn: () => moveSessionExercise(exIdx, 1) },
    { label: 'Quitar del entrenamiento', danger: true, fn: () => removeSessionExercise(exIdx) }
  ]));
  return card;
}

/** La técnica en YouTube: el video corto de MuscleWiki si se conoce; si no, la búsqueda con su nombre en inglés. */
function videoLink(name) {
  const known = CAT().findExercise(name)?.name;
  if (isCardio(name) && !CAT().findExercise(name).english) return '';
  const url = CAT().VIDEOS[known]
    ? `https://www.youtube.com/watch?v=${CAT().VIDEOS[known]}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(CAT().ENGLISH[known] ? `MuscleWiki ${CAT().ENGLISH[known]}` : isCardio(name) ? `cómo usar ${CAT().EQUIPMENT.find((e) => e.id === CAT().findExercise(name).equipment[0]).name.toLowerCase()} técnica correcta` : `${name} técnica correcta`)}`;
  return `<a class="sx-video" href="${url}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>Ver cómo se hace</a>`;
}

/** Lo sugerido para calentar: la mitad del peso de hoy, y un poco más en cada serie siguiente. */
function warmupHint(i, prev, step, assisted = false) {
  const work = assisted ? 0 : step && step.kg > 0 ? step.kg : prev.length ? Math.max(...prev.map((r) => r.peso)) : 0;
  const share = Math.min(0.85, 0.5 + i * 0.2);
  return { kg: work > 0 ? formatKg(Math.round((work * share) / 2.5) * 2.5) : '', reps: String([10, 6, 4][Math.min(i, 2)]) };
}

/** Calentamiento: opcional. Queda en la sesión, pero no cuenta como serie, ni para récords ni para el rango. */
function renderWarmup(card, ex, prev, step) {
  const box = card.querySelector('.sx-warm');
  const list = ex.warm && ex.warm.length ? ex.warm : [{ kg: '', reps: '', done: false }];
  box.innerHTML = '';
  list.forEach((w, i) => {
    const hint = warmupHint(i, prev, step, isAssisted(ex.name));
    const row = document.createElement('div');
    row.className = `sx-row warm${w.done ? ' done' : ''}`;
    row.innerHTML = `
      <span class="sw-name">${i ? '' : 'Calentar'}</span>
      <input class="sx-kg" type="text" inputmode="decimal" aria-label="Kilos de calentamiento ${i + 1}" placeholder="${escapeHtml(hint.kg || 'kg')}" value="${escapeHtml(w.kg)}" />
      <input class="sx-reps" type="number" inputmode="numeric" min="1" max="${MAX_REPS}" aria-label="Repeticiones de calentamiento ${i + 1}" placeholder="${hint.reps}" value="${escapeHtml(w.reps)}" />
      <button class="sx-check" type="button" aria-pressed="${w.done}" aria-label="${w.done ? 'Desmarcar' : 'Marcar'} calentamiento ${i + 1}">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
      </button>
      ${i === list.length - 1 ? '<button class="sw-add" type="button" aria-label="Otra serie de calentamiento">+</button>' : '<span></span>'}`;
    const [kgEl, repsEl] = row.querySelectorAll('input');
    const keep = async () => { w.kg = kgEl.value; w.reps = repsEl.value; ex.warm = list; await saveSession(); };
    kgEl.addEventListener('change', keep);
    repsEl.addEventListener('change', keep);
    row.querySelector('.sx-check').addEventListener('click', async () => {
      w.done = !w.done;
      if (w.done) { kgEl.value = kgEl.value || hint.kg; repsEl.value = repsEl.value || hint.reps; }
      sxFocus = ex;
      haptic(w.done ? 'success' : 'light');
      await keep();
      if (w.done) startRest(WARM_REST);
      renderSession();
    });
    const add = row.querySelector('.sw-add');
    if (add) add.addEventListener('click', async () => {
      await keep();
      ex.warm.push({ kg: '', reps: '', done: false });
      sxFocus = ex;
      haptic('tick');
      await saveSession();
      renderSession();
    });
    box.appendChild(row);
  });
}

/** Entre un ejercicio y otro: cuánto descansas. Se toca para cambiarlo. */
function restBetweenRow(next) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'sx-between';
  b.innerHTML = `<span>Descanso antes de ${escapeHtml(showName(next.name))}</span><b>${formatRest(settings.restBetween)}</b>`;
  b.addEventListener('click', () => openActions('Descanso entre ejercicios', REST_OPTIONS.concat(300).map((s) => ({
    label: `${formatRest(s)}${s === settings.restBetween ? ', el de ahora' : ''}`,
    fn: async () => { settings.restBetween = s; await window.WTDB.setSetting('restBetween', s); renderSession(); }
  }))));
  return b;
}

function bestRmBefore(name) {
  let best = null;
  for (const r of records) {
    if (r.ejercicio !== name) continue;
    const rm = setRm(r);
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
    showToast(isCardio(ex.name) ? 'Anota los minutos' : 'Anota las repeticiones de la serie', 'error');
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
  s.kg = isCardio(ex.name) && !rec.peso ? '' : formatKg(rec.peso);
  s.reps = String(rec.reps);
  await saveSession();
  haptic('success');

  const rm = isTimed(ex.name) ? null : setRm(rec);   // los segundos no son repeticiones
  const ups = muscleRises(records.filter((r) => r !== rec), records);
  if (ups.length) riseToast(ups);
  else if (rm !== null && prevBest !== null && rm > prevBest + 0.01) recordToast(`Nuevo récord en ${showName(ex.name)}: 1RM ${fmt1(rm)} kg`);
  // Con la última serie toca cambiar de ejercicio: ese descanso va aparte
  const next = ex.sets.every((x) => x.done) && session.exercises.find((x) => x !== ex && (!x.sets.length || x.sets.some((y) => !y.done)));
  if (next) startRest(settings.restBetween, showName(next.name));
  else startRest((ex.target && ex.target.rest) || settings.restDefault || DEFAULT_REST);
  renderSession();
  cheerSet(session.exercises.indexOf(ex), ex.sets.indexOf(s));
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
  session.exercises.push(makeExercise(name, isCardio(name) ? { ...sessionItemFor(name) } : null));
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
  const dose = CAT().findExercise(name)?.dose;
  session.exercises[i] = makeExercise(name, dose ? { ...ex.target, sets: dose.sets, reps: dose.reps, rest: dose.rest } : isCardio(ex.name) ? sessionItemFor(name) : ex.target);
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
  openConfirm('Quitar ejercicio', `Se borrarán las ${done} series de ${showName(ex.name)} que marcaste hoy.`, 'Quitar', doIt);
}

function routineDiff() {
  if (!session || !session.routineId) return null;
  const r = allRoutines().find((x) => x.id === session.routineId);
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
  const vol = recs.reduce((a, r) => a + setVolume(r), 0);
  const cardio = cardioMinutes(recs);
  const lifted = recs.filter((r) => !isCardio(r.ejercicio)).length;
  const prIds = buildPrIdSet();
  const prs = recs.filter((r) => prIds.has(r.id));

  const mins = Math.max(1, Math.round(secs / 60));
  document.getElementById('summaryTitle').textContent = session.name;
  document.getElementById('summaryStats').innerHTML = `
    <div><b>${mins}</b><span>${mins === 1 ? 'minuto' : 'minutos'}</span></div>
    ${lifted ? `<div><b>${lifted}</b><span>${lifted === 1 ? 'serie' : 'series'}</span></div>` : ''}
    ${cardio ? `<div><b>${cardio}</b><span>min de cardio</span></div>` : ''}
    ${lifted ? `<div><b>${Math.round(vol).toLocaleString('es-CL')}</b><span>kg de volumen</span></div>` : ''}`;
  const before = records.filter((r) => !ids.has(r.id));
  const ups = [overallRise(before, records)].concat(muscleRises(before, records)).filter(Boolean);
  document.getElementById('summaryRises').innerHTML = weekDoneHtml(recs) + (ups.length ? `<p class="list-heading">Subiste de rango</p>${ups.map(riseRow).join('')}` : '');
  document.getElementById('summaryRecords').innerHTML = prs.length
    ? `<p class="list-heading">Récords</p>${prs.map((r) => `<p class="summary-pr"><span>${escapeHtml(showName(r.ejercicio))}</span><span>${formatKg(r.peso)} kg × ${r.reps}</span></p>`).join('')}`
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
  askTendonPain(session.fecha, recs);
  await saveTrainNote(session.fecha, session.note);
  await closeSession();
  document.getElementById('toast').classList.remove('show');   // lo del último aviso ya sale en el resumen
  openOverlay('modalSummary');
  haptic('success');
  if (!await showRankUp(ups)) summaryMotion();
}

async function closeSession() {
  session = null;
  await saveSession();
  syncScreen();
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

/** `next`: el ejercicio que viene, cuando el descanso es entre dos. */
function startRest(secs, next = '') {
  document.getElementById('restLabel').textContent = next ? `Sigue ${next}` : 'Descanso';
  document.getElementById('restTimer').classList.toggle('between', Boolean(next));
  rest.total = secs;
  rest.end = Date.now() + secs * 1000;
  document.getElementById('restTimer').classList.remove('hidden');
  document.body.classList.add('resting');
  clearInterval(rest.timer);
  document.getElementById('restTime').textContent = '';
  pourRest(true);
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
  rollRest(formatRest(Math.ceil(left)));
  document.getElementById('restTimer').classList.toggle('last', left > 0 && left <= 5);
  if (calmMotion()) document.getElementById('restFill').style.transform = `translateY(${restLevel(left)}%)`;
  if (left <= 0) {
    stopRest();
    haptic('success');
    try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch {}
    showToast('Descanso terminado');
  }
}

// ---------- Cronómetro de aguantar ----------
// Cuenta hacia arriba con 5 s para acomodarse. Avisa al llegar al mínimo y al tope, y anota la
// serie al tocar "Listo". Si es de un lado a la vez, corre dos veces y vale el lado que aguantó menos.
const HOLD_READY = 5;
const hold = { timer: null };

const buzz = (pattern) => { haptic('success'); try { if (navigator.vibrate) navigator.vibrate(pattern); } catch {} };

function startHold(ex) {
  const s = ex.sets.find((x) => !x.done);
  if (!s) return;
  // Con peso, primero se anota cuánto: si no, la serie quedaría en 0 kg
  const prev = previousSets(ex.name, session.fecha);
  if (!isBodyweightExercise(ex.name) && !s.kg && !placeholderFor(ex, ex.sets.indexOf(s), prev, nextStep(ex, prev)).kg) {
    showToast('Anota primero el peso de la serie', 'error');
    document.querySelector('.sx.open .sx-grid .sx-row:not(.done):not(.sx-hdr) .sx-kg')?.focus();
    return;
  }
  const nums = String(ex.target ? ex.target.reps : sessionItemFor(ex.name).reps).match(/\d+/g) || [30];
  stopRest();
  Object.assign(hold, { ex, s, low: Number(nums[0]), top: Number(nums[nums.length - 1]), sides: Boolean(CAT().findExercise(ex.name)?.sides), first: null, mark: 0 });
  armHold();
  document.getElementById('holdTimer').classList.remove('hidden');
  haptic('light');
}

function armHold() {
  hold.start = Date.now() + HOLD_READY * 1000;
  hold.mark = 0;
  clearInterval(hold.timer);
  hold.timer = setInterval(tickHold, 200);
  tickHold();
}

const holdSeconds = () => Math.floor((Date.now() - hold.start) / 1000);

function tickHold() {
  const el = (id) => document.getElementById(id);
  const secs = holdSeconds();
  const ready = secs < 0;
  const side = hold.sides ? (hold.first === null ? 'Primer lado. ' : 'Otro lado. ') : '';
  el('holdTimer').classList.toggle('ready', ready);
  el('holdLabel').textContent = side + (ready ? 'Prepárate' : secs >= hold.top ? 'Llegaste a la meta' : secs >= hold.low ? `Ya cuenta, sigue hasta ${hold.top}` : `Aguanta al menos ${hold.low} s`);
  el('holdTime').textContent = String(Math.abs(secs));
  // Sube parejo: cada segundo va hacia donde estará en el siguiente
  el('holdFill').style.transform = `translateY(${ready ? 110 : 100 - Math.min(1, (secs + (calmMotion() ? 0 : 1)) / hold.top) * 100}%)`;
  el('holdLow').style.top = `${100 - (hold.low / hold.top) * 100}%`;
  el('holdLow').dataset.s = hold.low < hold.top ? `${hold.low} s` : '';
  el('btnHoldDone').disabled = secs < 1;
  const mark = ready ? 0 : secs >= hold.top ? 3 : secs >= hold.low ? 2 : 1;
  if (mark > hold.mark) { hold.mark = mark; buzz([0, [80], [120], [160, 80, 160]][mark]); }
}

function closeHold() {
  clearInterval(hold.timer);
  hold.timer = null;
  document.getElementById('holdTimer').classList.add('hidden');
}

async function finishHold() {
  const secs = Math.min(MAX_REPS, holdSeconds());
  if (!hold.timer || secs < 1) return;
  if (hold.sides && hold.first === null) { hold.first = secs; armHold(); return; }
  const { ex, s } = hold;
  closeHold();
  if (!session || !session.exercises.includes(ex) || s.done) return;
  const prev = previousSets(ex.name, session.fecha);
  const i = ex.sets.indexOf(s);
  sxFocus = ex.sets.every((x) => x === s || x.done) ? null : ex;
  await toggleSet(ex, s, s.kg || placeholderFor(ex, i, prev, nextStep(ex, prev)).kg, String(hold.sides ? Math.min(hold.first, secs) : secs));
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
    if (CAT().tendonsOf(r.ejercicio).length) continue;   // los de tendones no suman series por músculo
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

/**
 * Recuperación: una estimación con tus series, no una medición. Cuenta la carga de cada día
 * (1 por serie del principal, 0,5 del secundario) y de ahí los días de descanso. Entrenando al fallo,
 * la fuerza vuelve casi toda en 48 h (6 series de banca, PMC9908800) y con más series tarda más
 * (pubmed 28965198). Un día para muy pocas y tres para muchas son criterio propio.
 */
const restDays = (load) => (load <= 1.5 ? 1 : load <= 6 ? 2 : 3);
const REST_LEVELS = [
  { key: 'tired', name: 'Cansado', label: 'más de 1 día', color: '#ff4655' },
  { key: 'almost', name: 'Casi', label: '1 día o menos', color: '#7d3038' },
  { key: 'ready', name: 'Listo', label: 'ya descansó', color: '#b4bcc7' }
];

/** Por músculo: { level, pct, until (cuándo termina), last (último día) }. */
function muscleRest(now = Date.now()) {
  const since = shiftISO(localISOFromTs(now), -4);
  const days = new Map();       // músculo y día → carga y hora de la última serie
  const last = new Map();
  for (const r of records) {
    if (isCardio(r.ejercicio) || CAT().tendonsOf(r.ejercicio).length) continue;
    const m = getExerciseMuscles(r.ejercicio);
    // La hora en que se anotó vale solo si fue ese mismo día; si no, la tarde
    const at = localISOFromTs(r.createdAt) === r.fecha ? r.createdAt : parseISODate(r.fecha).getTime() + 19 * 3600000;
    const touch = (id, w) => {
      if (!last.get(id) || r.fecha > last.get(id)) last.set(id, r.fecha);
      if (r.fecha < since) return;
      const key = `${id} ${r.fecha}`;
      const d = days.get(key) || { id, load: 0, at: 0 };
      d.load += w;
      d.at = Math.max(d.at, Math.min(at, now));
      days.set(key, d);
    };
    m.primary.forEach((id) => touch(id, 1));
    m.secondary.forEach((id) => touch(id, 0.5));
  }
  const out = new Map(CAT().MUSCLES.map((m) => [m.id, { level: REST_LEVELS[2], pct: 1, until: 0, last: last.get(m.id) || '' }]));
  days.forEach((d) => {
    const o = out.get(d.id);
    const need = restDays(d.load) * 86400000;
    const until = d.at + need;
    if (!o || until <= now || until <= o.until) return;
    Object.assign(o, { until, pct: (now - d.at) / need, level: REST_LEVELS[until - now > 86400000 ? 0 : 1] });
  });
  return out;
}

/** Cuándo termina de descansar: "Hoy", "Mañana" o el día de la semana. */
function restDayText(until) {
  const iso = localISOFromTs(until);
  if (iso === todayISO()) return 'Hoy';
  if (iso === shiftISO(todayISO(), 1)) return 'Mañana';
  const day = new Date(until).toLocaleDateString('es-CL', { weekday: 'long' });
  return day[0].toUpperCase() + day.slice(1);
}

/** Recuperación en Progreso: misma forma que 7 y 30 días. */
function renderRest(rest) {
  const muscles = CAT().MUSCLES;
  const count = (id) => muscles.filter((m) => rest.get(m.id).level.key === id).length;
  const ready = count('ready');
  const title = `${ready} ${ready === 1 ? 'listo' : 'listos'}`;
  const head = document.getElementById('rankHead');
  head.innerHTML = `<h2 class="or-tier work" aria-label="${ready} de ${muscles.length} músculos ya descansaron">${title}</h2>`;
  head.firstElementChild.style.fontSize = `${slabTitleSize(title, head.clientWidth, 104)}px`;
  document.getElementById('rankPts').innerHTML = `<section class="or-hero" style="--tc:${REST_LEVELS[2].color}" aria-label="Músculos descansados">
    <p class="or-pts"><b>${muscles.length - ready}</b><span>descansando, según tus series (estimado)</span></p>
    <div class="or-bar"><i style="width:${Math.round((ready / muscles.length) * 100)}%"></i></div>
  </section>`;
  const legend = document.getElementById('groupLegend');
  legend.className = 'or-legend';
  legend.innerHTML = `<ol class="or-ladder work rest" aria-label="Cuánto les falta">${REST_LEVELS.map((l) => `<li style="--tc:${l.color}">${rankBadge(l, 26)}<span>${l.name}</span><small>${l.label}</small></li>`).join('')}</ol>`;

  const list = document.getElementById('muscleList');
  list.innerHTML = '<p class="list-heading">Cuándo estarían listos</p>';
  // Primero los que más les falta; los listos, del que lleva más tiempo sin entrenar al más reciente
  [...muscles].sort((a, b) => rest.get(b.id).until - rest.get(a.id).until || rest.get(a.id).last.localeCompare(rest.get(b.id).last)).forEach((m) => {
    const r = rest.get(m.id);
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'mt-row rest';
    row.innerHTML = `<b>${escapeHtml(m.name)}</b><span class="mt-bar"><i style="width:${Math.max(4, Math.round(r.pct * 100))}%;background:${r.level.color}"></i></span><span class="mt-tier">${r.until ? restDayText(r.until) : 'Listo'}</span>`;
    row.addEventListener('click', () => onMuscleTap(m.id));
    list.append(row);
  });
  list.insertAdjacentHTML('beforeend', '<p class="caption source-note">Se estima con tus series, no se mide. Por las series que hizo un músculo en un día, cuenta 1 día de descanso si fue una, 2 si fueron hasta seis y 3 si fueron más. Cuando solo ayuda, cada serie vale media. No sabe cómo dormiste ni si te duele: si todavía te molesta, espera más.</p>');
  requestAnimationFrame(fitRankFigure);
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

/**
 * Una sola figura para dos preguntas: tu rango por músculo o cuánto lo trabajaste en 7 o 30 días.
 * Armando una sesión siempre se ve la semana, que es lo que ayuda a elegir.
 */
/** `drawn`: la figura ya está dibujada y no cambió (al volver de los tendones). */
function renderMuscles(drawn = false) {
  if (muscleRange === 'rank' && !multiMode) return renderMusclesRank(drawn === true);
  const resting = muscleRange === 'rest' && !multiMode ? muscleRest() : null;
  const range = Number(muscleRange) || 7;
  ['rankHead', 'rankPts', 'rankLow'].forEach((id) => { document.getElementById(id).innerHTML = ''; });
  document.getElementById('bodyMap').style.setProperty('--tc', '#8b94a0');
  document.getElementById('bodyMap').style.width = '';
  document.querySelector('.bodymap-wrap').style.setProperty('--rk', '');
  document.getElementById('rankNote').classList.add('hidden');
  document.getElementById('groupLegend').className = 'group-legend';
  const vol = muscleVolume(range);
  const weeks = weeksIn(range);
  const perWeek = (id) => (vol.get(id)?.sets || 0) / weeks;
  const selected = new Set(multiMode ? multiSelected : []);
  if (choosingTendons()) { renderTendonChoice(); return; }

  if (drawn !== true) window.WTBodyMap.render(document.getElementById('bodyMap'), {
    stage: true,
    tendons: !multiMode,
    onTendon: onTendonTap,
    fill: (id) => {
      if (resting) return { color: resting.get(id).level.color, opacity: 1 };
      const lv = workLevel(perWeek(id));
      return { color: lv.color, opacity: lv.min ? 1 : 0 };
    },
    selected,
    onSelect: (id) => onMuscleTap(id)
  });

  if (!multiMode) {
    if (resting) renderRest(resting);
    else renderWorkSummary(vol, range, weeks, perWeek);
    syncMuscleControls();
    keepTendons();
    return;
  }
  document.getElementById('groupLegend').innerHTML = '';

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
      const pct = Math.min(100, (perWeek(m.id) / WEEK_TARGET_SETS) * 100);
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

  syncMuscleControls();
}

/** "Por tendones" en Entrenar: el mismo paso de elegir músculos, con la figura y la lista de tendones. */
const choosingTendons = () => multiMode && trainKind === 'tendon';
const targetName = (id) => (CAT().TENDONS.find((t) => t.id === id) || CAT().muscle(id)).name;

function renderTendonChoice() {
  const { TENDONS, TENDON_ZONES } = CAT();
  const figs = TENDONS.filter((t) => multiSelected.has(t.id)).flatMap((t) => t.figs[0]);
  const map = document.getElementById('bodyMap');
  window.WTBodyMap.render(map, {
    stage: true,
    tendons: 'only',
    lit: figs.length ? figs : null,
    onTendon: (fig) => { const t = TENDONS.find((x) => x.figs[0] === fig) || TENDONS.find((x) => x.figs.includes(fig)); if (t) onMuscleTap(t.id); }
  });
  document.getElementById('groupLegend').innerHTML = '';
  const from = shiftISO(todayISO(), -6);
  const list = document.getElementById('muscleList');
  list.innerHTML = '';
  TENDON_ZONES.forEach((z) => {
    list.insertAdjacentHTML('beforeend', `<p class="list-heading">${z.name}</p>`);
    z.ids.forEach((id) => {
      const done = records.filter((r) => CAT().tendonsOf(r.ejercicio).some((t) => t.id === id));
      const n = done.filter((r) => r.fecha >= from).length;
      const last = done.reduce((m, r) => (r.fecha > m ? r.fecha : m), '');
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `muscle-row${multiSelected.has(id) ? ' selected' : ''}`;
      row.style.setProperty('--mc', 'var(--accent)');
      row.innerHTML = `<span class="mr-name">${escapeHtml(targetName(id))}</span>
        <span class="mr-sets"><b>${n}</b> ${n === 1 ? 'serie' : 'series'}</span>
        <span class="mr-last">${last ? relativeDay(last) : 'Sin registros'}</span>`;
      row.addEventListener('click', () => onMuscleTap(id));
      list.appendChild(row);
    });
  });
  syncMuscleControls();
}

/** Ejercicios de un tendón con tu equipo: primero los que ya hiciste y los que lo cargan más; sin peso, al final. */
function exercisesForTendon(id) {
  const done = new Set(records.map((r) => r.ejercicio));
  const free = (e) => e.equipment[0] === 'corporal';
  return CAT().TENDON_EXERCISES
    .filter((e) => (free(e) || hasEquipment(e)) && e.tendons.includes(id))
    .sort((a, b) => done.has(b.name) - done.has(a.name) || (b.tendons[0] === id) - (a.tendons[0] === id) || free(a) - free(b));
}

/** Sugerencia: por cada tendón, uno aguantado y uno lento; con más de tres tendones, uno solo. */
function tendonSuggestion(ids) {
  const out = [];
  ids.forEach((id) => {
    const own = exercisesForTendon(id).filter((e) => e.tendons[0] === id && !out.includes(e.name));
    const hold = own.find((e) => e.unit === 's') || own[0];
    const slow = ids.length <= 3 && own.find((e) => e.unit !== 's' && e !== hold);
    [hold, slow].forEach((e) => { if (e) out.push(e.name); });
  });
  return out.slice(0, 8);
}

/** Cuánto se trabajó un músculo, en series por semana. Los grises se aclaran al acercarse y el rojo es solo para los que llegaron. */
const WORK_LEVELS = [
  { name: 'Nada', min: 0, label: '0', color: '#363c44' },
  { name: 'Poco', min: 0.5, label: 'menos de 2', color: '#66707c' },
  { name: 'Casi', min: 2, label: '2 a 3,5', color: '#b4bcc7' },
  { name: 'Bien', min: WEEK_TARGET_SETS, label: `${WEEK_TARGET_SETS} o más`, color: '#ff4655' }
];
const workLevel = (perWeek) => [...WORK_LEVELS].reverse().find((l) => perWeek >= l.min);

/** Semanas del plazo; si llevas menos tiempo anotando, cuentan solo las que llevas. */
function weeksIn(range) {
  const first = records.reduce((min, r) => (r.fecha < min ? r.fecha : min), todayISO());
  const days = Math.round((parseISODate(todayISO()) - parseISODate(first)) / 86400000) + 1;
  return Math.max(7, Math.min(range, days)) / 7;
}

/** 7 y 30 días: cuántas series hiciste, cuántos músculos llegaron a la meta y cuáles faltan. */
function renderWorkSummary(vol, range, weeks, perWeek) {
  const since = shiftISO(todayISO(), 1 - range);
  const total = records.filter((r) => r.fecha >= since && !isCardio(r.ejercicio)).length;
  const muscles = CAT().MUSCLES;
  const ready = muscles.filter((m) => perWeek(m.id) >= WEEK_TARGET_SETS).length;
  const title = `${total} ${total === 1 ? 'serie' : 'series'}`;
  const head = document.getElementById('rankHead');
  head.innerHTML = `<h2 class="or-tier work" aria-label="${title} en ${range} días">${title}</h2>`;
  head.firstElementChild.style.fontSize = `${slabTitleSize(title, head.clientWidth, 104)}px`;
  document.getElementById('rankPts').innerHTML = `<section class="or-hero" style="--tc:var(--accent)" aria-label="Músculos en la meta">
    <p class="or-pts"><b>${ready} de ${muscles.length}</b><span>${range > 7 ? `músculos con ${WEEK_TARGET_SETS} o más por semana` : `músculos con ${WEEK_TARGET_SETS} series o más`}</span></p>
    <div class="or-bar"><i style="width:${Math.round((ready / muscles.length) * 100)}%"></i></div>
  </section>`;
  const legend = document.getElementById('groupLegend');
  legend.className = 'or-legend';
  legend.innerHTML = `<ol class="or-ladder work" aria-label="Series por semana">${WORK_LEVELS.map((l) => `<li style="--tc:${l.color}">${rankBadge(l, 26)}<span>${l.name}</span><small>${l.label}</small></li>`).join('')}</ol>`;

  const list = document.getElementById('muscleList');
  list.innerHTML = `<p class="list-heading">De menos a más, ${range > 7 ? 'series por semana' : 'series en 7 días'}</p>`;
  [...muscles].sort((a, b) => perWeek(a.id) - perWeek(b.id)).forEach((m) => {
    const n = perWeek(m.id);
    const lv = workLevel(n);
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'mt-row';
    row.innerHTML = `<b>${escapeHtml(m.name)}</b><span class="mt-bar"><i style="width:${Math.min(100, (n / WEEK_TARGET_SETS) * 100)}%;background:${lv.color}"></i></span><span class="mt-tier">${lv.min ? fmtSets(Math.floor(n * 2 + 1e-6) / 2) : relativeDay(vol.get(m.id).last).replace('Sin registros', 'Nunca')}</span>`;
    row.addEventListener('click', () => onMuscleTap(m.id));
    list.append(row);
  });
  requestAnimationFrame(fitRankFigure);
}

/** Al redibujar la figura sigue en lo que estaba, sin repetir la animación. */
function keepTendons() {
  if (!tendonView) return;
  window.WTBodyMap.showTendons(document.getElementById('bodyMap'), true, false);
  renderTendonRank();
  requestAnimationFrame(fitRankFigure);
}

/** Tocar un tendón en la figura de Progreso abre su ficha. */
function onTendonTap(fig) {
  const t = CAT().TENDONS.find((x) => x.figs[0] === fig) || CAT().TENDONS.find((x) => x.figs.includes(fig));
  if (t) openTendonSheet(t.id);
}

function toggleTendons() {
  tendonView = !tendonView;
  haptic('tick');
  if (tendonView) renderTendonRank();
  else renderMuscles(true);
  window.WTBodyMap.showTendons(document.getElementById('bodyMap'), tendonView, !calmMotion());
  syncMuscleControls();
}

function syncMuscleControls() {
  document.querySelectorAll('[data-range]').forEach((b) => {
    const on = b.dataset.range === String(muscleRange);
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  });
  document.getElementById('figurePick').classList.toggle('hidden', multiMode);
  // En Tendones va una línea del mismo alto: al cambiar, la figura no salta
  document.getElementById('figurePick').classList.toggle('tendon', tendonView);
  markSubtab();
  renderHeader();
  document.getElementById('multiBar').classList.toggle('hidden', !multiMode);
  document.getElementById('muscleHelp').classList.toggle('hidden', multiMode || !Number(muscleRange));
  const n = multiSelected.size;
  const buildBtn = document.getElementById('btnBuildSession');
  buildBtn.disabled = n === 0;
  buildBtn.textContent = n ? `Elegir ejercicios (${n})` : 'Elegir ejercicios';
  document.getElementById('multiHint').textContent = n
    ? [...multiSelected].map(targetName).join(', ')
    : `Toca en la figura o en la lista los ${trainKind === 'tendon' ? 'tendones' : 'músculos'} que quieres entrenar hoy.`;
}

/** Un músculo que te frena: se ve cuál es, de qué rango a cuál va y cuánto le falta. */
function lowRow(id, r) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'rank-row low-row';
  b.style.setProperty('--tc', r.tier.color);
  const miss = r.next ? missingText(r.liftId, r.next.kgMissing) : '';
  b.setAttribute('aria-label', `${CAT().muscle(id).name}: ${nextTierText(r)}`);
  b.innerHTML = `<span class="low-fig"></span>
    <span class="low-text"><b>${escapeHtml(CAT().muscle(id).name)}</b><small>${escapeHtml(showName(r.liftName))}</small></span>
    ${r.next ? `<span class="low-miss"><b>+${miss.split(' ')[0]}</b><small>${escapeHtml(miss.split(' ').slice(1).join(' '))}</small></span>
    <span class="low-path">${rankBadge(r.tier, 24)}<span class="low-bar"><i style="width:${Math.max(4, Math.round(r.progress * 100))}%"></i></span>${rankBadge(r.next.tier, 24)}</span>` : ''}`;
  window.WTBodyMap.renderPart(b.querySelector('.low-fig'), [id], r.tier.color);
  b.addEventListener('click', () => onMuscleTap(id));
  return b;
}

function renderMusclesRank(drawn = false) {
  const ctx = rankContext();
  const o = overallRank(ctx);
  const best = bestByLift();
  const ranks = new Map(CAT().MUSCLES.map((m) => [m.id, (o && o.byId.get(m.id)) || muscleRank(m.id, ctx, best)]));
  const head = document.getElementById('rankHead');
  head.innerHTML = o ? rankHeadHtml(o) : '';
  document.getElementById('rankPts').innerHTML = o ? rankPointsHtml(o) : '';
  const tierName = head.querySelector('.or-tier');
  if (tierName) tierName.style.fontSize = `${slabTitleSize(tierName.textContent, head.clientWidth, 104)}px`;
  document.getElementById('bodyMap').style.setProperty('--tc', o && o.tier ? o.tier.color : '#8b94a0');
  document.querySelector('.bodymap-wrap').style.setProperty('--rk', o && o.tier ? o.tier.color : '');
  if (!drawn) window.WTBodyMap.render(document.getElementById('bodyMap'), {
    stage: true,
    tendons: true,
    onTendon: onTendonTap,
    fill: (id) => rankFill(ranks.get(id)),
    onSelect: (id) => onMuscleTap(id)
  });
  if (tendonView) { syncMuscleControls(); keepTendons(); return; }
  if (!drawn) requestAnimationFrame(fitRankFigure);          // cuando la pantalla ya tiene su forma final
  // La escalera es también la leyenda de colores de la figura
  const legend = document.getElementById('groupLegend');
  legend.className = 'or-legend';
  legend.innerHTML = rankLadderListHtml(o);

  const note = document.getElementById('rankNote');
  note.classList.toggle('hidden', Boolean(ctx));
  if (!ctx) {
    note.className = 'note rank-note-prompt';
    note.innerHTML = rankProfilePromptHtml();
    bindRankProfilePrompt(note, () => {});
  }

  // Lo que te frena: los tres más bajos, que son los que más suben el promedio
  const low = document.getElementById('rankLow');
  low.innerHTML = '';
  if (o && o.ok.length > 3 && o.next) {
    low.innerHTML = `<div class="section-head"><h2>Lo que te frena</h2></div>
      <p class="caption">Subir estos es lo más rápido para llegar a ${o.next.name}.</p>`;
    o.ok.slice().sort((a, b) => a.r.score - b.r.score).slice(0, 3).forEach((x) => low.appendChild(lowRow(x.id, x.r)));
  }

  // Todos, del más fuerte al más débil; al final los que todavía no tienen rango
  const list = document.getElementById('muscleList');
  list.innerHTML = '<div class="section-head"><h2>Tus músculos</h2></div>';
  const order = CAT().MUSCLES.map((m) => ({ m, r: ranks.get(m.id) }))
    .sort((a, b) => (b.r.status === 'ok' ? b.r.score : -1) - (a.r.status === 'ok' ? a.r.score : -1));
  order.forEach(({ m, r }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mt-row ranked';
    const ok = r.status === 'ok';
    b.innerHTML = `${rankBadge(ok ? r.tier : null, 26)}<b>${escapeHtml(m.name)}</b><span class="mt-bar"><i style="width:${ok ? Math.max(3, Math.min(100, (r.score / 5) * 100)) : 0}%;background:${ok ? r.tier.color : 'none'}"></i></span><span class="mt-tier"${ok ? ` style="color:${r.tier.color}"` : ''}>${ok ? r.tier.name : 'Sin rango'}</span>`;
    b.addEventListener('click', () => onMuscleTap(m.id));
    list.appendChild(b);
  });
  if (ctx) {
    const p = document.createElement('p');
    p.className = 'caption source-note';
    p.textContent = `Cada músculo suma de 0 a 5.000 puntos según tu mejor 1RM estimado (o repeticiones, en los ejercicios sin peso) frente a gente de tu sexo, peso (${formatKg(ctx.bw)} kg)${ctx.age && (ctx.age >= 40 || ctx.age < 21) ? ' y edad' : ''}. Tu rango es el promedio. Para que sea justo, anota series al fallo o cerca.`;
    list.appendChild(p);
  }
  syncMuscleControls();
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
  const stats = getExercisesSortedByRecent();
  const statNames = new Set(stats.map((s) => foldText(s.name)));
  const customStubs = customExercises.filter((c) => !statNames.has(foldText(c.name))).map((c) => ({ name: c.name, last: null }));
  const own = stats.concat(customStubs)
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

const EQUIPMENT_SECTIONS = [
  { id: 'barra', name: 'Con barra' },
  { id: 'mancuernas', name: 'Con mancuernas' },
  { id: 'pesarusa', name: 'Con pesa rusa' },
  { id: 'maquinas', name: 'En máquina' },
  { id: 'polea', name: 'Con polea' },
  { id: 'trx', name: 'Con TRX' },
  { id: 'banda', name: 'Con banda elástica' },
  { id: 'funcional', name: 'CrossFit y Hyrox' },
  { id: 'corporal', name: 'Peso corporal y banco' }
];

function equipmentSection(eq) {
  if (['barra', 'barraz', 'hexagonal'].some((x) => eq.includes(x))) return 'barra';
  if (eq.includes('mancuernas')) return 'mancuernas';
  if (eq.includes('pesarusa')) return 'pesarusa';
  if (eq.some((x) => x === 'maquinas' || isMachine(x))) return 'maquinas';
  if (eq.includes('polea')) return 'polea';
  if (eq.includes('trx')) return 'trx';
  if (eq.includes('banda')) return 'banda';
  if (eq.some((x) => CAT().EQUIPMENT.find((e) => e.id === x)?.group === 'CrossFit y Hyrox')) return 'funcional';
  return 'corporal';
}

function bestRmFor(name) {
  let best = null;
  for (const r of records) {
    if (r.ejercicio !== name) continue;
    const rm = setRm(r);
    if (rm !== null && (best === null || rm > best)) best = rm;
  }
  return best;
}

function exTile(name, { role, sub, color, isNew }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `ex-tile ${role}`;
  b.style.setProperty('--mc', color);
  b.innerHTML = `
    <span class="ex-role" aria-label="${role === 'primary' ? 'Principal' : 'Secundario'}"></span>
    <span class="ex-name">${escapeHtml(name)}</span>
    <span class="ex-sub">${escapeHtml(sub)}</span>`;
  b.addEventListener('click', () => trainExercise(name, isNew));
  return b;
}

function openMuscleSheet(id) {
  muscleSheetId = id;
  ladderPick = false;
  openOverlay('sheetMuscle');
  renderMuscleSheet();
  rankSheetMotion();
}

function renderMuscleSheet() {
  const id = muscleSheetId;
  const mu = CAT().muscle(id);
  const color = CAT().muscleColor(id);
  const vol = muscleVolume(7).get(id);
  const rank = muscleRank(id);
  document.getElementById('muscleSheetTitle').textContent = mu.name;

  const ok = rank.status === 'ok';
  const miss = ok && rank.next ? missingText(rank.liftId, rank.next.kgMissing) : '';
  const mark = ok && byReps(rank.liftId) ? repsText(rank.e1rm, rank.liftId).split(' ') : ok ? [formatKg(rank.rec.peso), `kg × ${rank.rec.reps}`] : null;
  document.getElementById('muscleSheetHead').innerHTML = `
    <div class="ms-hero hero"${ok ? ` style="--c:${rank.tier.color}"` : ''}>
      <div class="ms-tier">${rankBadge(ok ? rank.tier : null, 92)}
        <div><span>Tu rango</span>${ok ? `<b>${rank.tier.name}</b>` : `<p>${rankLineHtml(rank)}</p>`}</div></div>
      ${ok ? `<div class="xp-bar cells"><i style="width:${Math.round(rank.progress * 100)}%"></i></div>
      <p class="hero-foot"><span>${rank.next ? `${/^(0,|1 )/.test(miss) ? 'Falta' : 'Faltan'} ${miss} para ${rank.next.tier.name}` : 'Rango máximo'}</span></p>` : ''}
    </div>
    <div class="plates">
      <div class="plate ms-week"><span>Esta semana</span><p><b>${fmtSets(vol.sets)}</b> / ${WEEK_TARGET_SETS} series</p></div>
      <div class="plate"><span>${mark ? 'Tu marca' : 'Última vez'}</span><p>${mark ? `<b>${mark[0]}</b> ${mark[1]}` : `<b class="txt">${relativeDay(vol.last)}</b>`}</p></div>
    </div>
    ${rankLadderHtml(id)}
    <div class="segmented slim ms-filter" role="group" aria-label="Qué ejercicios mostrar">
      <button class="seg-btn${muscleSheetFilter === 'principal' ? ' active' : ''}" type="button" data-ms-filter="principal">Lo trabajan como principal</button>
      <button class="seg-btn${muscleSheetFilter === 'todos' ? ' active' : ''}" type="button" data-ms-filter="todos">Todos</button>
    </div>`;
  bindRankLadder(document.getElementById('muscleSheetHead'), id, renderMuscleSheet);
  document.querySelectorAll('[data-ms-filter]').forEach((b) => b.addEventListener('click', () => {
    muscleSheetFilter = b.dataset.msFilter;
    haptic('tick');
    renderMuscleSheet();
  }));

  const body = document.getElementById('muscleSheetBody');
  body.innerHTML = '';
  const onlyPrimary = muscleSheetFilter === 'principal';
  const { own, catalog } = exercisesForMuscle(id);
  const section = (title, tiles, note) => {
    if (!tiles.length) return;
    const sec = document.createElement('section');
    sec.className = 'ms-section';
    sec.innerHTML = `<div class="ms-section-head"><h4>${escapeHtml(title)}</h4><span class="caption">${note || tiles.length}</span></div><div class="ex-grid"></div>`;
    tiles.forEach((t) => sec.querySelector('.ex-grid').appendChild(t));
    body.appendChild(sec);
  };

  const ownTiles = own
    .filter(({ m }) => !onlyPrimary || m.primary.includes(id))
    .map(({ st, m }) => {
      const rm = st.last ? bestRmFor(st.name) : null;
      const sub = st.last
        ? `${rm ? `1RM ${fmt1(rm)} kg. ` : ''}${relativeDay(st.last.fecha)}`
        : 'Sin series todavía';
      return exTile(st.name, { role: m.primary.includes(id) ? 'primary' : 'secondary', sub, color, isNew: !st.last });
    });
  section('Tus ejercicios', ownTiles);

  EQUIPMENT_SECTIONS.forEach((sec) => {
    const tiles = catalog
      .filter((e) => equipmentSection(e.equipment) === sec.id && (!onlyPrimary || e.primary.includes(id)))
      .map((e) => exTile(e.name, {
        role: e.primary.includes(id) ? 'primary' : 'secondary',
        sub: e.compound ? 'Multiarticular' : 'Aislamiento',
        color,
        isNew: true
      }));
    section(sec.name, tiles);
  });

  if (!body.children.length) {
    body.innerHTML = `<div class="empty-inline">${onlyPrimary ? 'No hay ejercicios que lo trabajen como principal con tu equipo. Prueba con "Todos".' : 'No hay ejercicios para este músculo con tu equipo.'}</div>`;
  }
  const legend = document.createElement('p');
  legend.className = 'ms-legend caption';
  legend.innerHTML = `<i class="ex-role primary" style="--mc:${color}"></i>Principal <i class="ex-role secondary" style="--mc:${color}"></i>Secundario`;
  body.appendChild(legend);
  const create = document.createElement('button');
  create.type = 'button';
  create.className = 'btn btn-secondary btn-full';
  create.textContent = `Crear ejercicio para ${mu.name.toLowerCase()}`;
  create.addEventListener('click', () => openExerciseForm({
    primary: [id],
    onSaved: (name) => { renderMuscleSheet(); trainExercise(name, true); }
  }));
  body.appendChild(create);
}

/** La serie suelta parte con un ejercicio de lo que se está viendo, músculos o tendones. */
function matchEntryKind() {
  const isTendon = (n) => CAT().tendonsOf(n).length > 0;
  const tendon = trainKind === 'tendon';
  if (selectedExerciseEntry && isTendon(selectedExerciseEntry) === tendon) return;
  const last = getExercisesSortedByRecent().find((st) => isTendon(st.name) === tendon)?.name;
  selectedExerciseEntry = last || (heroRoutine || dayList()?.[0])?.items[0]?.name || '';
  settings.selectedExercise = selectedExerciseEntry;
  if (selectedExerciseEntry && !fillLastSetValues(selectedExerciseEntry)) {
    document.getElementById('pesoInput').value = '0';
    document.getElementById('repsInput').value = isTimed(selectedExerciseEntry) ? '30' : '8';
  }
}

async function trainExercise(name, isNew) {
  closeOverlay('sheetMuscle');
  if (session) {
    await addExerciseToSession(name);
    switchTab('entrenar');
    showToast(`${showName(name)} agregado al entrenamiento`);
    return;
  }
  trainMode = 'suelta';
  selectedExerciseEntry = name;
  settings.selectedExercise = name;
  await window.WTDB.setSetting('selectedExercise', name);
  if (!isNew) fillLastSetValues(name);
  else if (isTendon(name)) {
    document.getElementById('pesoInput').value = '0';
    document.getElementById('repsInput').value = isTimed(name) ? '30' : '8';
  }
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
      // Mismo criterio que Push / Pull / Legs: series al fallo, básicos pesados con
      // descanso largo y aislamiento en 8–12 con 2 series
      chosen.push(sessionItemFor(c.name));
    });
  }
  return chosen.sort((a, b) => b.rest - a.rest).slice(0, 7);
}

const sessionItemFor = (name) => (CAT().findExercise(name)?.dose
  ? (({ sets, reps, rest }) => ({ name, sets, reps, rest }))(CAT().findExercise(name).dose)
  : CAT().findExercise(name)?.compound
  ? { name, sets: 3, reps: '6–8', rest: 150 }
  : { name, sets: 2, reps: '8–12', rest: 90 });

/** Con qué se hace: "Barra", "Mancuernas"… */
function equipmentName(name) {
  const custom = findCustom(name);
  const eq = CAT().findExercise(name)?.equipment || (custom && custom.equipment) || [];
  return eq.length ? EQUIPMENT_SECTIONS.find((s) => s.id === equipmentSection(eq)).name : 'Ejercicio tuyo';
}

let musclePick = { ids: [], chosen: new Set(), added: new Map() };

/** Paso 2 de "Por músculos": por cada músculo elegido, sus ejercicios para marcar. */
function buildSessionFromMuscles() {
  const ids = [...multiSelected];
  if (!ids.length) return;
  const tendon = choosingTendons();
  const suggested = tendon ? tendonSuggestion(ids) : buildSessionItems(ids).map((it) => it.name);
  document.getElementById('btnMusclePickNew').classList.toggle('hidden', tendon);
  musclePick = { ids, tendon, chosen: new Set(suggested), added: new Map() };
  renderMusclePick();
  openOverlay('sheetMusclePick');
}

function renderMusclePick() {
  const body = document.getElementById('musclePickBody');
  const seen = new Set();
  body.innerHTML = '';
  musclePick.ids.forEach((id) => {
    const { own, catalog } = musclePick.tendon ? { own: [], catalog: [] } : exercisesForMuscle(id);
    const names = musclePick.tendon ? exercisesForTendon(id).map((e) => e.name).filter((n) => !seen.has(foldText(n)) && seen.add(foldText(n))) : [
      ...(musclePick.added.get(id) || []),
      ...own.filter(({ m }) => m.primary.includes(id)).map(({ st }) => st.name),
      ...catalog.filter((e) => e.primary.includes(id)).map((e) => e.name)
    ].filter((n) => !seen.has(foldText(n)) && seen.add(foldText(n)));
    const sec = document.createElement('section');
    sec.className = 'mp-section';
    sec.style.setProperty('--mc', musclePick.tendon ? 'var(--accent)' : CAT().group(CAT().muscle(id).group).color);
    const count = names.filter((n) => musclePick.chosen.has(n)).length;
    sec.innerHTML = `<h4 class="mp-head">${musclePick.tendon ? '' : '<i class="gdot"></i>'}${escapeHtml(targetName(id))}<span>${count ? `${count} elegido${count === 1 ? '' : 's'}` : ''}</span></h4>`;
    if (!names.length) {
      sec.insertAdjacentHTML('beforeend', '<p class="caption">No hay ejercicios con tu equipo para este músculo.</p>');
    }
    const grid = document.createElement('div');
    grid.className = 'mp-grid';
    names.forEach((n) => {
      const on = musclePick.chosen.has(n);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `mp-item${on ? ' on' : ''}`;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      const it = sessionItemFor(n);
      const last = previousSets(n, '9999')[0];
      b.innerHTML = `<span class="mp-name">${escapeHtml(n)}</span><span class="mp-check" aria-hidden="true">${on ? '✓' : '+'}</span>
        <span class="mp-sub">${last ? `Antes ${last.peso > 0 ? `${formatKg(last.peso)} × ${last.reps}` : `${last.reps} ${isTimed(n) ? 's' : 'reps'}`}` : escapeHtml(equipmentName(n))}</span><span class="mp-dose">${it.sets} × ${it.reps}${isTimed(n) ? ' s' : ''}</span>`;
      b.addEventListener('click', () => {
        if (musclePick.chosen.has(n)) musclePick.chosen.delete(n);
        else musclePick.chosen.add(n);
        haptic('tick');
        renderMusclePick();
      });
      grid.appendChild(b);
    });
    sec.appendChild(grid);
    body.appendChild(sec);
  });
  const n = musclePick.chosen.size;
  const btn = document.getElementById('btnMusclePickCreate');
  btn.disabled = n === 0;
  btn.textContent = n ? `Crear sesión con ${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}` : 'Elige al menos un ejercicio';
}

function createSessionFromMusclePick() {
  const ids = musclePick.ids;
  // Básicos primero (descanso más largo), en el orden en que se eligieron
  const items = [...musclePick.chosen].map(sessionItemFor).sort((a, b) => b.rest - a.rest);
  if (!items.length) return;
  const names = ids.map(targetName);
  const r = {
    id: newId('r'),
    name: names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} y ${names.length - 2} más`,
    ...(musclePick.tendon
      ? { desc: 'Sesión armada con los ejercicios que elegiste.', tendon: true }
      : { desc: 'Sesión armada con los ejercicios que elegiste. Todas las series al fallo.', failure: true }),
    items
  };
  const fromTrain = multiFromTrain;
  dropMuscleSelection();
  closeOverlay('sheetMusclePick');
  if (fromTrain) switchTab(tabHistory.pop() || 'entrenar', { back: true });
  else renderMuscles();
  setTimeout(() => openRoutineSheet(r, { generated: true }), 220);
}

// =====================================================================
// INTEGRACIÓN
// =====================================================================

function initTraining(initSettings) {
  exerciseMeta = readExerciseMeta(initSettings.exercise_meta);
  if (migrateExerciseMeta(exerciseMeta)) saveExerciseMeta();
  settings.equipment = Array.isArray(initSettings.equipment) ? CAT().splitMachines(initSettings.equipment) : FIRST_EQUIPMENT.slice();
  // v3.1: la polea llega activada una vez; si después la apagas en Mi equipo, se respeta
  if (!(initSettings.equipment_version >= 2)) {
    if (!settings.equipment.includes('polea')) settings.equipment = settings.equipment.concat('polea');
  }
  // v3.15: la barra de dominadas va aparte; quien ya tenía "Peso corporal" la conserva encendida.
  // La pesa rusa es nueva: parte apagada hasta que la marques
  if (!(initSettings.equipment_version >= 3)) {
    settings.equipment = withPullBar(settings.equipment).filter((id) => id !== 'pesarusa');
    window.WTDB.setSetting('equipment', settings.equipment);
    window.WTDB.setSetting('equipment_version', 3);
  }
  settings.restDefault = Number(initSettings.restDefault) || DEFAULT_REST;
  settings.restBetween = Number(initSettings.restBetween) || REST_BETWEEN;
  // Siempre se abre en las rutinas; la serie suelta es un atajo, no un modo guardado
  trainMode = 'rutinas';
  const wg = Number(initSettings.week_goal);
  weekGoal = wg >= 1 && wg <= 7 ? wg : 3;
  weekGoals = readWeekGoals(initSettings.week_goals);
  customExercises = readCustomExercises(initSettings.custom_exercises);

  if (Array.isArray(initSettings.routines)) {
    routines = readRoutines(initSettings.routines);
    // v1.7: las sugeridas antiguas se cambian por Push / Pull / Legs (las tuyas se quedan)
    if (initSettings.routines_version !== 2) {
      routines = migrateRoutines(routines);
      window.WTDB.setSetting('routines', routines);
    }
  } else {
    routines = []; // primera vez: Entrenar pregunta cómo entrenas
  }
  tendonRoutines = Array.isArray(initSettings.tendon_routines) && initSettings.tendon_routines.length ? readRoutines(initSettings.tendon_routines) : null;
  if (initSettings.routines_version !== 2) window.WTDB.setSetting('routines_version', 2);
  trainNotes = readTrainNotes(initSettings.train_notes);
  exerciseNotes = readExerciseNotes(initSettings.exercise_notes);
  tendonPain = readTendonPain(initSettings.tendon_pain);
  const s = initSettings.active_session;
  // Un entrenamiento sigue abierto hasta 12 horas (cubre sesiones que cruzan la medianoche)
  session = s && Array.isArray(s.exercises) && s.exercises.every((ex) => ex && ex.name && Array.isArray(ex.sets)) && Date.now() - s.startedAt < 12 * 3600 * 1000 ? s : null;

  const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);

  document.querySelectorAll('[data-train-mode]').forEach((b) => b.addEventListener('click', () => {
    trainMode = b.dataset.trainMode;
    haptic('tick');
    renderTrain();
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (trainMode === 'suelta') { matchEntryKind(); renderEntryPanel(); }
  }));

  on('btnEditMuscles', 'click', () => { if (selectedExerciseEntry) openMuscleEditor(selectedExerciseEntry); });
  on('btnSaveMuscles', 'click', saveMuscleEditor);
  on('btnSaveExerciseForm', 'click', saveExerciseForm);
  on('btnResetMuscles', 'click', resetMuscleEditor);

  on('btnFreeSession', 'click', () => startSession({ name: trainKind === 'tendon' ? 'Tendones libre' : 'Entrenamiento libre', items: [], tendon: trainKind === 'tendon' }));
  on('btnNewRoutine', 'click', () => openRoutineEditor(null));
  on('btnMySplitAdd', 'click', () => { splitDraft.push({ name: '', parts: [] }); renderMySplit(); });
  on('btnMySplitSave', 'click', saveMySplit);
  on('btnStartRoutine', 'click', () => {
    if (!routineSheetTarget) return;
    const saved = allRoutines().some((r) => r.id === routineSheetTarget.id);
    startSession({ name: routineSheetTarget.name, routineId: saved ? routineSheetTarget.id : null, items: routineSheetTarget.items, failure: Boolean(routineSheetTarget.failure) });
  });
  on('btnEditRoutine', 'click', () => { if (routineSheetTarget) openRoutineEditor(routineSheetTarget); });
  on('btnSaveGenerated', 'click', async () => {
    if (!routineSheetTarget) return;
    listOf(routineSheetTarget).unshift(clone(routineSheetTarget));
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
    const r = allRoutines().find((x) => x.id === routineDraft.id);
    if (r) confirmDeleteRoutine(r);
  });

  document.getElementById('mpNewEmblem').innerHTML = emblem('mas', TINTS.entreno, 40);
  on('btnMusclePickNew', 'click', () => openExerciseForm({
    primary: musclePick.ids.length === 1 ? musclePick.ids : [],
    onSaved: (name) => {
      const own = getExerciseMuscles(name).primary;
      const id = musclePick.ids.find((x) => own.includes(x)) || musclePick.ids[0];
      musclePick.added.set(id, [name, ...(musclePick.added.get(id) || [])]);
      musclePick.chosen.add(name);
      renderMusclePick();
    }
  }));
  on('sessionNote', 'input', (e) => {
    if (!session) return;
    session.note = e.target.value;
    saveSession();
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
    const r = lastSummaryDiff && allRoutines().find((x) => x.id === lastSummaryDiff.id);
    if (r) {
      r.items = lastSummaryDiff.items;
      delete r.minutes;
      await saveRoutines();
      showToast('Rutina actualizada');
      renderRoutines();
    }
    closeOverlay('modalSummary');
  });

  on('btnHoldCancel', 'click', () => { haptic('tick'); closeHold(); });
  on('btnHoldDone', 'click', finishHold);
  on('btnRestSkip', 'click', () => { haptic('tick'); stopRest(); });
  on('btnRestPlus', 'click', () => { rest.end += 15000; rest.total += 15; haptic('tick'); pourRest(); tickRest(); });
  on('btnRestMinus', 'click', () => { rest.end -= 15000; haptic('tick'); pourRest(); tickRest(); });

  on('btnAllHistory', 'click', () => { historyOpen.clear(); switchTab('historial'); });
  on('btnCardio', 'click', () => openExercisePicker('entry', 'cardio'));
  on('btnGoBuildSession', 'click', () => { multiMode = true; multiFromTrain = true; switchTab('musculos'); });
  // Vuelve a donde se empezó: Entrenar o la figura de Progreso
  on('btnCancelMulti', 'click', handleBack);
  on('btnBuildSession', 'click', buildSessionFromMuscles);
  on('btnMusclePickCreate', 'click', createSessionFromMusclePick);
  on('btnRestoreRoutines', 'click', restoreSuggestedRoutines);
  document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
    const range = Number(b.dataset.range) || b.dataset.range;
    muscleRange = range;
    haptic('tick');
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderMuscles();
    enterMotion(document.getElementById('view-musculos'));
  }));

  renderPickerFilters();
  document.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => {
    progressSort = b.dataset.sort;
    haptic('tick');
    renderPickerFilters();
    renderExercisePickerList(document.getElementById('pickerSearch').value);
  }));
  renderEquipmentChips();
}
