'use strict';

/**
 * Funciones de entrenamiento: músculos por ejercicio, catálogo, rutinas guiadas,
 * temporizador de descanso, mapa de músculos y sesiones armadas por músculo.
 * Comparte el estado global de app.js (records, settings, haptic, showToast, etc.);
 * app.js llama a initTraining() al iniciar.
 */

const ALL_EQUIPMENT = ['barra', 'mancuernas', 'banco', 'trx', 'corporal'];
const DEFAULT_REST = 90;
const WEEK_TARGET_SETS = 10;

let exerciseMeta = {}; // { [nombre]: { primary: [], secondary: [] } }
let activeRoutine = null; // { id, name, fecha, items: [{ name, sets, reps, rest }], current }
let muscleRange = 7;
let multiMode = false;
const multiSelected = new Set();
let pickerGroupFilter = 'all';
let muscleEditTarget = '';
let muscleEditState = new Map(); // id → 'primary' | 'secondary'
let routineSheetTarget = null;
const rest = { end: 0, total: 0, timer: null };

const CAT = () => window.WTCatalog;

// ---------- MÚSCULOS DE UN EJERCICIO ----------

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

function muscleDotsHtml(name) {
  const m = getExerciseMuscles(name);
  const groups = [...new Set(m.primary.map((id) => CAT().muscle(id)?.group).filter(Boolean))];
  return groups.map((g) => `<i class="gdot" style="--mc:${CAT().group(g).color}"></i>`).join('');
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

// ---------- EDITOR DE MÚSCULOS ----------

function openMuscleEditor(name) {
  muscleEditTarget = name;
  const m = getExerciseMuscles(name);
  muscleEditState = new Map();
  m.primary.forEach((id) => muscleEditState.set(id, 'primary'));
  m.secondary.forEach((id) => muscleEditState.set(id, 'secondary'));
  document.getElementById('muscleEditTitle').textContent = name;
  const cat = CAT().findExercise(name);
  document.getElementById('btnResetMuscles').classList.toggle('hidden', !(cat && exerciseMeta[name]));
  renderMuscleEditGrid();
  openOverlay('sheetMuscleEdit');
}

function renderMuscleEditGrid() {
  const grid = document.getElementById('muscleEditGrid');
  grid.innerHTML = '';
  for (const g of CAT().GROUPS) {
    const section = document.createElement('div');
    section.className = 'medit-group';
    section.innerHTML = `<p class="medit-group-name" style="--mc:${g.color}">${escapeHtml(g.name)}</p><div class="chip-grid"></div>`;
    const chips = section.querySelector('.chip-grid');
    CAT().MUSCLES.filter((m) => m.group === g.id).forEach((m) => {
      const state = muscleEditState.get(m.id) || '';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `mchip ${state}`;
      b.style.setProperty('--mc', g.color);
      b.setAttribute('aria-pressed', state ? 'true' : 'false');
      b.innerHTML = `<span>${escapeHtml(m.name)}</span>${state ? `<small>${state === 'primary' ? 'Principal' : 'Secundario'}</small>` : ''}`;
      b.addEventListener('click', () => {
        const cur = muscleEditState.get(m.id);
        if (!cur) muscleEditState.set(m.id, 'primary');
        else if (cur === 'primary') muscleEditState.set(m.id, 'secondary');
        else muscleEditState.delete(m.id);
        haptic('tick');
        renderMuscleEditGrid();
      });
      chips.appendChild(b);
    });
    grid.appendChild(section);
  }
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
  refreshTrainingViews();
}

async function resetMuscleEditor() {
  await deleteExerciseMeta(muscleEditTarget);
  closeOverlay('sheetMuscleEdit');
  showToast('Usando los músculos del catálogo');
  refreshAllViews();
  refreshTrainingViews();
}

// ---------- EQUIPO ----------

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
      refreshTrainingViews();
    });
    wrap.appendChild(b);
  });
}

// ---------- SELECTOR: TUS EJERCICIOS + CATÁLOGO ----------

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

/** Lista del catálogo para el selector (solo modo registro). */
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

// ---------- RUTINAS ----------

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

function routineAvailable(r) {
  return r.items.every((it) => {
    const ex = CAT().findExercise(it.name);
    return !ex || hasEquipment(ex);
  });
}

function renderRoutines() {
  const list = document.getElementById('routineList');
  list.innerHTML = '';
  CAT().ROUTINES.forEach((r) => {
    const ok = routineAvailable(r);
    const isActive = activeRoutine && activeRoutine.id === r.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `routine-card${ok ? '' : ' unavailable'}${isActive ? ' running' : ''}`;
    const ids = routineMuscleIds(r.items);
    const groups = [...new Set(ids.map((id) => CAT().muscle(id).group))];
    btn.innerHTML = `
      <div class="routine-stripe">${groups.map((g) => `<i style="--mc:${CAT().group(g).color}"></i>`).join('')}</div>
      <div class="routine-card-body">
        <div class="routine-card-top">
          <span class="routine-card-name">${escapeHtml(r.name)}</span>
          <span class="routine-card-time">${r.minutes} min</span>
        </div>
        <p class="routine-card-desc">${escapeHtml(r.desc)}</p>
        <p class="routine-card-ex">${r.items.map((it) => escapeHtml(it.name)).join(', ')}</p>
        ${isActive ? '<span class="badge-running">En curso</span>' : ''}
        ${ok ? '' : '<span class="caption">Necesita equipo que desmarcaste en Ajustes</span>'}
      </div>`;
    btn.addEventListener('click', () => openRoutineSheet(r));
    list.appendChild(btn);
  });
}

function openRoutineSheet(r) {
  routineSheetTarget = r;
  document.getElementById('routineSheetTitle').textContent = r.name;
  document.getElementById('routineSheetDesc').textContent = `${r.desc} Unos ${r.minutes} minutos.`;
  document.getElementById('routineSheetMuscles').innerHTML = muscleTagsForIds(routineMuscleIds(r.items));
  const ol = document.getElementById('routineSheetList');
  ol.innerHTML = r.items.map((it) => `
    <li>
      <div>
        <span class="rd-name">${escapeHtml(it.name)}</span>
        <span class="muscle-tags">${muscleTagsHtml(it.name, { max: 3, compact: true })}</span>
      </div>
      <span class="rd-dose">${it.sets} × ${escapeHtml(it.reps)}</span>
    </li>`).join('');
  const startBtn = document.getElementById('btnStartRoutine');
  startBtn.textContent = activeRoutine && activeRoutine.id === r.id ? 'Seguir con esta rutina' : 'Empezar rutina';
  openOverlay('sheetRoutine');
}

async function startRoutine(r) {
  activeRoutine = {
    id: r.id,
    name: r.name,
    fecha: todayISO(),
    items: r.items.map((it) => ({ ...it })),
    current: 0
  };
  await window.WTDB.setSetting('active_routine', activeRoutine);
  document.getElementById('fechaInput').value = todayISO();
  fechaElegidaManual = false;
  goToRoutineStep(firstPendingStep());
  closeOverlay('sheetRoutine');
  switchTab('entrenar');
  haptic('success');
  showToast(`${r.name}: empieza con ${activeRoutine.items[activeRoutine.current].name}`);
}

function setsDoneFor(name) {
  if (!activeRoutine) return 0;
  return records.filter((r) => r.fecha === activeRoutine.fecha && r.ejercicio === name).length;
}

function firstPendingStep() {
  const idx = activeRoutine.items.findIndex((it) => setsDoneFor(it.name) < it.sets);
  return idx === -1 ? activeRoutine.items.length - 1 : idx;
}

function goToRoutineStep(idx) {
  if (!activeRoutine) return;
  activeRoutine.current = Math.max(0, Math.min(idx, activeRoutine.items.length - 1));
  const it = activeRoutine.items[activeRoutine.current];
  selectedExerciseEntry = it.name;
  settings.selectedExercise = it.name;
  window.WTDB.setSetting('selectedExercise', it.name);
  window.WTDB.setSetting('active_routine', activeRoutine);
  if (!fillLastSetValues(it.name)) {
    const firstReps = parseInt(String(it.reps), 10);
    if (Number.isFinite(firstReps)) document.getElementById('repsInput').value = String(firstReps);
  }
  renderEntryPanel();
}

function renderRoutineBar() {
  const bar = document.getElementById('routineBar');
  const target = document.getElementById('routineTarget');
  if (!activeRoutine) {
    bar.classList.add('hidden');
    target.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  const done = activeRoutine.items.filter((it) => setsDoneFor(it.name) >= it.sets).length;
  document.getElementById('routineBarName').textContent = activeRoutine.name;
  document.getElementById('routineBarProgress').textContent =
    `${done} de ${activeRoutine.items.length} ejercicios completos`;

  const steps = document.getElementById('routineSteps');
  steps.innerHTML = '';
  activeRoutine.items.forEach((it, i) => {
    const n = setsDoneFor(it.name);
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'listitem');
    b.className = `rstep${i === activeRoutine.current ? ' current' : ''}${n >= it.sets ? ' done' : ''}`;
    b.innerHTML = `<span class="rstep-name">${escapeHtml(it.name)}</span><span class="rstep-count">${n}/${it.sets}</span>`;
    b.addEventListener('click', () => {
      haptic('tick');
      goToRoutineStep(i);
    });
    steps.appendChild(b);
  });
  // Desplaza solo la fila de pasos (scrollIntoView movería también la página)
  const cur = steps.querySelector('.current');
  if (cur) steps.scrollLeft = Math.max(0, cur.offsetLeft - steps.clientWidth / 2 + cur.clientWidth / 2);

  const it = activeRoutine.items[activeRoutine.current];
  if (it && it.name === selectedExerciseEntry) {
    target.classList.remove('hidden');
    target.textContent = `Objetivo: ${it.sets} series de ${it.reps} reps, descanso ${formatRest(it.rest)}`;
  } else {
    target.classList.add('hidden');
  }
}

/** Después de guardar: avanza al siguiente ejercicio si este ya cumplió sus series. */
function afterSetSaved(exerciseName) {
  let restSecs = settings.restDefault || DEFAULT_REST;
  if (activeRoutine) {
    const idx = activeRoutine.items.findIndex((it) => it.name === exerciseName);
    if (idx !== -1) {
      const it = activeRoutine.items[idx];
      restSecs = it.rest || restSecs;
      if (setsDoneFor(it.name) >= it.sets) {
        const allDone = activeRoutine.items.every((x) => setsDoneFor(x.name) >= x.sets);
        if (allDone) {
          showToast('Rutina completa. Buen trabajo.');
          haptic('success');
        } else {
          const next = firstPendingStep();
          goToRoutineStep(next);
          showToast(`Siguiente: ${activeRoutine.items[next].name}`);
        }
      }
    }
  }
  startRest(restSecs);
  renderRoutineBar();
}

async function endRoutine() {
  if (!activeRoutine) return;
  const total = activeRoutine.items.reduce((acc, it) => acc + setsDoneFor(it.name), 0);
  const name = activeRoutine.name;
  activeRoutine = null;
  await window.WTDB.setSetting('active_routine', null);
  stopRest();
  renderRoutineBar();
  renderEntryPanel();
  showToast(`${name} terminada: ${total} ${total === 1 ? 'serie' : 'series'}`);
}

// ---------- DESCANSO ----------

function formatRest(secs) {
  const m = Math.floor(secs / 60);
  const s = Math.round(secs % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function startRest(secs) {
  rest.total = secs;
  rest.end = Date.now() + secs * 1000;
  document.getElementById('restTimer').classList.remove('hidden');
  clearInterval(rest.timer);
  tickRest();
  rest.timer = setInterval(tickRest, 250);
}

function stopRest() {
  clearInterval(rest.timer);
  rest.timer = null;
  document.getElementById('restTimer').classList.add('hidden');
}

function tickRest() {
  const left = Math.max(0, (rest.end - Date.now()) / 1000);
  document.getElementById('restTime').textContent = formatRest(Math.ceil(left));
  document.getElementById('restFill').style.transform = `scaleX(${rest.total ? left / rest.total : 0})`;
  if (left <= 0) {
    stopRest();
    haptic('success');
    try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch {}
    showToast('Descanso terminado');
  }
}

// ---------- VOLUMEN POR MÚSCULO ----------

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
  const d = parseISODate(iso);
  const today = parseISODate(todayISO());
  const diff = Math.round((today - d) / 86400000);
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
  document.getElementById('btnBuildSession').disabled = n === 0;
  document.getElementById('btnBuildSession').textContent = n ? `Crear sesión (${n})` : 'Crear sesión';
  document.getElementById('multiHint').textContent = n
    ? [...multiSelected].map((id) => CAT().muscle(id).name).join(', ')
    : 'Toca los músculos que quieres entrenar hoy.';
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
      // Ejercicios propios que están en el catálogo respetan el equipo marcado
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
    `${fmtSets(vol.sets)} ${vol.sets === 1 ? 'serie' : 'series'} en los últimos 7 días. Última vez: ${relativeDay(vol.last).toLowerCase()}.`;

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
  if (own.length) {
    const h = document.createElement('p');
    h.className = 'list-heading';
    h.textContent = 'Tus ejercicios';
    body.appendChild(h);
    own.forEach(({ st, m }) => addRow(st.name, `Última: ${formatKg(st.last.peso)} kg × ${st.last.reps}, ${formatDateFriendly(st.last.fecha).toLowerCase()}`, m.primary.includes(id), false));
  }
  if (catalog.length) {
    const h = document.createElement('p');
    h.className = 'list-heading';
    h.textContent = own.length ? 'Más ideas del catálogo' : 'Del catálogo';
    body.appendChild(h);
    catalog.forEach((e) => addRow(e.name, e.equipment.map((x) => CAT().EQUIPMENT.find((q) => q.id === x)?.name).join(', '), e.primary.includes(id), true));
  }
  if (!own.length && !catalog.length) {
    body.innerHTML = '<div class="empty-inline">No hay ejercicios para este músculo con tu equipo.</div>';
  }
  openOverlay('sheetMuscle');
}

async function trainExercise(name, isNew) {
  closeOverlay('sheetMuscle');
  selectedExerciseEntry = name;
  settings.selectedExercise = name;
  await window.WTDB.setSetting('selectedExercise', name);
  if (!isNew) fillLastSetValues(name);
  switchTab('entrenar');
  renderEntryPanel();
  haptic('light');
}

// ---------- SESIÓN ARMADA POR MÚSCULOS ----------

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
    // Primero un multiarticular, después uno de aislamiento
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
  // Multiarticulares primero
  return chosen.sort((a, b) => b.rest - a.rest).slice(0, 7);
}

async function buildSessionFromMuscles() {
  const ids = [...multiSelected];
  const items = buildSessionItems(ids);
  if (!items.length) {
    showToast('No encontré ejercicios para esos músculos con tu equipo', 'error');
    return;
  }
  const names = ids.map((id) => CAT().muscle(id).name);
  const r = {
    id: `custom-${Date.now()}`,
    name: names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} y ${names.length - 2} más`,
    desc: `Sesión armada para ${names.join(', ').toLowerCase()}.`,
    minutes: Math.round(items.reduce((acc, it) => acc + it.sets * (it.rest + 40), 0) / 60),
    items
  };
  multiMode = false;
  multiSelected.clear();
  renderMuscles();
  openRoutineSheet(r);
}

// ---------- INTEGRACIÓN ----------

function refreshTrainingViews() {
  renderSelectedExerciseMuscles();
  renderRoutineBar();
  if (activeTab === 'rutinas') renderRoutines();
  if (activeTab === 'musculos') renderMuscles();
  if (activeTab === 'ajustes') renderEquipmentChips();
}

function initTraining(initSettings) {
  exerciseMeta = initSettings.exercise_meta && typeof initSettings.exercise_meta === 'object' ? initSettings.exercise_meta : {};
  settings.equipment = Array.isArray(initSettings.equipment) ? initSettings.equipment : ALL_EQUIPMENT.slice();
  settings.restDefault = Number(initSettings.restDefault) || DEFAULT_REST;
  const ar = initSettings.active_routine;
  activeRoutine = ar && Array.isArray(ar.items) && ar.fecha === todayISO() ? ar : null;

  document.getElementById('btnEditMuscles').addEventListener('click', () => {
    if (selectedExerciseEntry) openMuscleEditor(selectedExerciseEntry);
  });
  document.getElementById('btnSaveMuscles').addEventListener('click', saveMuscleEditor);
  document.getElementById('btnResetMuscles').addEventListener('click', resetMuscleEditor);
  document.getElementById('btnStartRoutine').addEventListener('click', () => {
    if (!routineSheetTarget) return;
    if (activeRoutine && activeRoutine.id === routineSheetTarget.id) {
      closeOverlay('sheetRoutine');
      switchTab('entrenar');
      return;
    }
    startRoutine(routineSheetTarget);
  });
  document.getElementById('btnEndRoutine').addEventListener('click', endRoutine);
  document.getElementById('btnRestSkip').addEventListener('click', () => { haptic('tick'); stopRest(); });
  document.getElementById('btnRestPlus').addEventListener('click', () => {
    rest.end += 15000;
    rest.total += 15;
    haptic('tick');
    tickRest();
  });
  document.getElementById('btnOpenSettings').addEventListener('click', () => switchTab('ajustes'));
  document.getElementById('btnGoBuildSession').addEventListener('click', () => {
    multiMode = true;
    switchTab('musculos');
  });
  document.getElementById('btnMultiMuscle').addEventListener('click', () => {
    multiMode = !multiMode;
    if (!multiMode) multiSelected.clear();
    haptic('tick');
    renderMuscles();
  });
  document.getElementById('btnCancelMulti').addEventListener('click', () => {
    multiMode = false;
    multiSelected.clear();
    renderMuscles();
  });
  document.getElementById('btnBuildSession').addEventListener('click', buildSessionFromMuscles);
  document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
    muscleRange = Number(b.dataset.range);
    haptic('tick');
    renderMuscles();
  }));

  renderPickerFilters();
  renderEquipmentChips();
  if (activeRoutine) {
    selectedExerciseEntry = activeRoutine.items[activeRoutine.current]?.name || selectedExerciseEntry;
  }
}
