'use strict';

/**
 * Bienvenida (v3.15): lo que la app necesita saber la primera vez. Quien instala pasa por las siete
 * pantallas; quien ya la usaba ve solo la del equipo, una vez. No guarda nada hasta "Empezar".
 */
const WL_PAGES = ['yo', 'meta', 'dia', 'equipo', 'rutina', 'queda', 'plan'];
// Lo mismo que Mi equipo, con otro nombre donde se entiende mejor. Peso corporal va siempre
const WL_NAMES = { barra: ['Barra y discos', ''], pesarusa: ['Pesa rusa', 'Kettlebell'] };
const WL_PIECES = window.WTCatalog.EQUIPMENT.filter((e) => e.id !== 'corporal').map((e) => [e.id, ...(WL_NAMES[e.id] || [e.name, e.alt || '']), e.group]);
const WL_GROUPS = [...new Set(WL_PIECES.map((p) => p[3]))];
const WL_PRESETS = [['Gimnasio', ['mancuernas', 'barra', 'pesarusa', 'banco', 'dominadas', 'polea', 'smith', 'barraz', 'paralelas', ...window.WTCatalog.MACHINES, 'caminadora', 'eliptica', 'spinning', 'bici', 'remoerg', 'escaladora']], ['Casa', ['mancuernas', 'banco']], ['Sin equipo', []]];
const WL_OBJECTIVES = [['bajar', 'Bajar de peso', 'Perder grasa cuidando el músculo'], ['mantener', 'Mantenerme', 'Seguir igual y rendir más'], ['ganar', 'Ganar músculo', 'Subir de a poco']];
const WL_SPLITS = {
  full: ['Cuerpo completo', 'Todo el cuerpo cada vez. 2 o 3 días'],
  ppl: ['Empujar, tirar y piernas', 'Push Pull Legs. 3 o 6 días'],
  upper: ['Arriba y abajo', 'Un día torso, otro piernas. 4 días'],
  bro: ['Un músculo por día', 'Pecho, espalda, piernas… 5 días']
};
let wl = null;   // { only, page, goal, equipment, open (grupo de máquinas desplegado), pick, week, routines, skipped }

const wlSplitFor = (days) => (days <= 3 ? 'full' : days === 4 ? 'upper' : days === 5 ? 'bro' : 'ppl');
const wlSplit = (id) => CAT().SPLITS.find((s) => s.id === id);
const wlRoutines = (id) => wlSplit(id).routines.map(fitRoutine);

/** Días por semana con la rutina elegida: los que dijo, si le calzan o es la recomendada (1 y 7 no los trae ninguna); si no, los del split más cercanos. */
function wlDays() {
  const said = wl.goal.trainDays;
  const week = WL_SPLITS[wl.pick] && wlSplit(wl.pick).week;
  if (!week || week.includes(said) || wl.pick === wlSplitFor(said)) return said;
  if (week.includes(wl.week)) return wl.week;
  return week.reduce((a, b) => (Math.abs(b - said) < Math.abs(a - said) ? b : a));
}

/** Debajo de la rutina elegida, si no calza con los días que dijo. */
function wlDaysNote() {
  const said = wl.goal.trainDays;
  const days = wlDays();
  if (days === said) return '';
  const week = wlSplit(wl.pick).week;
  return `<p class="wl-note">Dijiste ${daysText(said)} y esta se hace ${splitWeek(wlSplit(wl.pick))}. Tu semana queda en ${daysText(days)}.</p>
    ${week.length > 1 ? `<div class="wl-g2">${week.map((n) => `<button type="button" class="wl-d${n === days ? ' on' : ''}" data-wl-week="${n}" aria-pressed="${n === days}">${daysText(n)}</button>`).join('')}</div>` : ''}`;
}

function initWelcome(saved) {
  if (saved.welcome || session || overlayStack.length) return;
  const used = records.length || routines.length || foodLog.length || bodyLog.length || profile.sex || foodGoal;
  openWelcome(Boolean(used));
}

const wlSavedMe = (goal) => ({ sex: profile.sex || '', age: currentAge() || 0, cm: profile.heightCm || 0, bw: currentBodyweight() || 0, ...fatData(goal) });

function openWelcome(only = false) {
  const goal = normalizeGoal(foodGoal || { objective: 'mantener', trainDays: weekGoal });
  goal.targetSet = Boolean(foodGoal) && !goal.reached;
  goal.trainDays = clamp(goal.trainDays, 1, 7);
  goal.me = wlSavedMe(goal);
  wl = { only, page: only ? 'equipo' : 'yo', goal, equipment: new Set(settings.equipment), pick: routines.length ? 'keep' : '', routines: null, skipped: new Set() };
  // Quien parte de cero trae todo encendido de fábrica: mejor partir por lo que hay en un gimnasio
  if (!only && !routines.length) wl.equipment = new Set(WL_PRESETS[0][1].concat('corporal'));
  if (!only) wl.objective = foodGoal ? goal.objective : '';
  goal.targetSet = Boolean(foodGoal) && !goal.reached;
  renderWelcome();
  openOverlay('welcome');
}

async function closeWelcome() {
  closeOverlay('welcome');
  wl = null;
  await window.WTDB.setSetting('welcome', 1);
}

const wlOrder = () => WL_PAGES.filter((p) => p !== 'queda' || WL_SPLITS[wl.pick]);

/** Atrás: la pantalla anterior; en la primera no hay más, y el botón del teléfono sale de la app. */
function welcomeBack() {
  if (!wl || wl.only) return false;
  const at = wlOrder().indexOf(wl.page);
  if (at < 1) return false;
  wl.page = wlOrder()[at - 1];
  renderWelcome();
  return true;
}

function wlNext() {
  const order = wlOrder();
  wl.page = order[order.indexOf(wl.page) + 1];
  if (wl.page === 'rutina' && !wl.pick) wl.pick = wlSplitFor(wl.goal.trainDays);
  if (wl.page === 'queda' && !wl.routines) wl.routines = wlRoutines(wl.pick);
  renderWelcome();
}

const wlTile = (attr, name, desc, on, { cls = '', tag = '', off = false } = {}) => `<button type="button" class="wl-t ${cls}${on ? ' on' : ''}" ${attr} aria-pressed="${on}"${off ? ' disabled' : ''}>
  <span class="wl-tx">${tag ? `<em>${tag}</em>` : ''}<b>${name}</b>${desc ? `<small>${desc}</small>` : ''}</span><i class="wl-ck" aria-hidden="true">✓</i></button>`;

const WL_VIEW = {
  yo() {
    const m = wl.goal.me;
    const field = (id, label, unit, v, hint) => `<label class="wl-f"><span>${label}</span><span class="wl-in"><input id="${id}" type="text" inputmode="decimal" placeholder="${hint}" value="${v ? formatKg(v) : ''}"><small>${unit}</small></span></label>`;
    return ['¿Quién entrena?', 'Define tu figura, tus rangos y tus calorías.', `
      <div class="wl-g2 wl-who">${[['male', 'Hombre'], ['female', 'Mujer']].map(([id, n]) => `<button type="button" class="wl-t wl-sx${m.sex === id ? ' on' : ''}" data-wl-sex="${id}" aria-pressed="${m.sex === id}"><span class="wl-fig" data-fig="${id}"></span><b>${n}</b></button>`).join('')}</div>
      <div class="wl-g3">${field('wlAge', 'Edad', 'años', m.age, '28')}${field('wlCm', 'Estatura', 'cm', m.cm, '175')}${field('wlKg', 'Peso', 'kg', m.bw, '75')}</div>
      ${records.length || routines.length ? '' : '<button type="button" class="btn-text wl-link" data-wl-import>¿Ya la usabas? Trae tu respaldo</button>'}`, 'Seguir'];
  },
  meta() {
    const x = goalInputs(wl.goal);
    const blocked = cutBlocked(x);
    if (blocked && wl.objective === 'bajar') wl.objective = '';
    const obj = wl.objective;
    let target = '';
    if (x && x.age >= 18 && (obj === 'bajar' || obj === 'ganar')) {
      // Si no lo tocó, se vuelve a proponer: pudo corregir su peso o cambiar de objetivo
      wl.goal = fitGoal({ ...wl.goal, objective: obj, target: wl.goal.targetSet ? wl.goal.target : 0 }, x);
      const left = Math.abs(x.bw - wl.goal.target);
      target = `<div class="wl-box wl-target"><span>Peso meta</span><div>
        <button type="button" data-wl-target="-0.5" aria-label="Medio kilo menos">−</button><p class="wl-num">${formatKg(wl.goal.target)}<small> kg</small></p><button type="button" data-wl-target="0.5" aria-label="Medio kilo más">+</button></div>
        <span>${obj === 'bajar' ? 'Bajas' : 'Subes'} ${formatKg(round1(left))} kg</span><p class="target-why">${targetWhy(wl.goal, x)}</p></div>`;
    }
    const why = blocked ? `<p class="wl-note">${blocked === 'menor' ? 'Con menos de 18 años la app no calcula bajar de peso. Si lo necesitas, hazlo con un nutricionista.' : 'Ya estás en el límite bajo del peso saludable para tu estatura, así que bajar no está disponible.'}</p>` : '';
    return ['¿Qué buscas?', 'Lo puedes cambiar cuando quieras.', WL_OBJECTIVES.map(([id, n, d]) => wlTile(`data-wl-obj="${id}"`, n, d, obj === id, { off: id === 'bajar' && Boolean(blocked) })).join('') + why + target, 'Seguir'];
  },
  dia() {
    return ['¿Cómo es tu semana?', 'Con esto calculamos cuántas calorías gastas.', `
      <p class="wl-lb">Tu día, sin contar el entreno</p>
      ${DAILY.map((a) => wlTile(`data-wl-daily="${a.id}"`, a.name, a.desc, wl.goal.daily === a.id)).join('')}
      <p class="wl-lb">Días por semana que entrenas</p>
      <div class="wl-days">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" class="wl-d${wl.goal.trainDays === n ? ' on' : ''}" data-wl-days="${n}" aria-pressed="${wl.goal.trainDays === n}">${n}</button>`).join('')}</div>`, 'Seguir'];
  },
  equipo() {
    const eq = wl.equipment;
    const same = (list) => WL_PIECES.every(([id]) => eq.has(id) === list.includes(id));
    const n = CAT().EXERCISES.concat(CAT().TENDON_EXERCISES, CAT().CARDIO).filter((e) => e.equipment.every((x) => x === 'corporal' || eq.has(x))).length;
    return ['¿Qué tienes?', wl.only ? 'Marca todo lo que uses. Tus rutinas no cambian.' : 'Marca lo tuyo. Los ejercicios sin equipo ya van incluidos.', `
      <div class="wl-g3">${WL_PRESETS.map(([name, list], i) => `<button type="button" class="wl-d txt${same(list) ? ' on' : ''}" data-wl-preset="${i}">${name}</button>`).join('')}</div>
      ${WL_GROUPS.map((g, i) => {
        const list = WL_PIECES.filter((p) => p[3] === g);
        const on = list.filter(([id]) => eq.has(id)).length;
        // Las de fuerza son muchas: cerradas mientras estén todas o ninguna
        const fold = g === 'Máquinas de fuerza' && !wl.open && (!on || on === list.length);
        const head = `<div class="wl-eqh"><p class="wl-lb">${g}</p>${isMachineGroup(g) && !fold ? `<button type="button" class="btn-text small" data-wl-group="${i}" aria-label="${on === list.length ? 'Quitar' : 'Marcar'} todas: ${g.toLowerCase()}">${on === list.length ? 'Quitar todas' : 'Tengo todas'}</button>` : ''}</div>`;
        return `${head}<div class="wl-g2 wl-eqs">${fold
          ? `${wlTile(`data-wl-group="${i}"`, 'Todas', `${list.slice(0, 4).map((p) => p[1]).join(', ')} y ${list.length - 4} más`, on > 0, { cls: 'wl-eq' })}<button type="button" class="chip-btn wl-open" data-wl-open>Elegir una por una</button>`
          : list.map(([id, name, alt]) => wlTile(`data-wl-eq="${id}"`, name, alt, eq.has(id), { cls: 'wl-eq' })).join('')}</div>`;
      }).join('')}
      <div class="wl-box wl-count"><b class="wl-num">${n}</b><span>ejercicios puedes hacer<br>con lo que marcaste</span></div>`, wl.only ? 'Guardar' : 'Seguir'];
  },
  rutina() {
    const days = wl.goal.trainDays;
    const best = wlSplitFor(days);
    const fits = (id) => id === best || wlSplit(id).week.includes(days);
    // Con poco equipo, un split largo deja días casi vacíos: no se ofrece
    const list = Object.keys(WL_SPLITS).filter((id) => id === 'full' || wlRoutines(id).every((r) => r.items.length >= 3)).sort((a, b) => (b === best) - (a === best) || fits(b) - fits(a));
    if (WL_SPLITS[wl.pick] && !list.includes(wl.pick)) { wl.pick = 'full'; wl.routines = null; }
    return ['Elige tu rutina', 'Es cómo repartes los músculos en la semana. En el gym le dicen “split”.', `
      ${routines.length ? wlTile('data-wl-split="keep"', 'Dejar la que tengo', escapeHtml(currentSplit()?.name || 'Mis rutinas'), wl.pick === 'keep') : ''}
      ${list.map((id) => wlTile(`data-wl-split="${id}"`, ...WL_SPLITS[id], wl.pick === id, { tag: fits(id) ? `Para ${days === 1 ? 'tu día' : `tus ${days} días`}` : '' }) + (wl.pick === id ? wlDaysNote() : '')).join('')}
      <div class="wl-g2">${wlTile('data-wl-split="own"', 'Armarla yo', 'Eliges días y músculos', wl.pick === 'own', { cls: 'nock' })}${wlTile('data-wl-split="free"', 'Libre', 'Sin rutina, eliges al entrenar', wl.pick === 'free', { cls: 'nock' })}</div>`, 'Seguir'];
  },
  queda() {
    return ['Así queda', `${WL_SPLITS[wl.pick][0]}, solo con lo que tienes. Toca un ejercicio para cambiarlo por otro.`,
      wl.routines.map((r, i) => `<section class="wl-box wl-day"><h3>${escapeHtml(r.name)}<small>${r.items.length} ejercicios</small></h3>
        ${r.items.map((it, k) => `<button type="button" data-wl-swap="${i},${k}">${escapeHtml(showName(it.name))}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg></button>`).join('')}</section>`).join(''), 'Me gusta'];
  },
  plan() {
    const g = wlGoal();
    const days = wlDays();
    const name = wl.pick === 'keep' ? escapeHtml(currentSplit()?.name || 'La que tienes') : wl.pick === 'own' ? 'La armas ahora' : wl.pick === 'free' ? 'Libre' : WL_SPLITS[wl.pick][0];
    const foot = `<div class="wl-g2"><div class="wl-f"><span>Entrenas</span><b>${days}<small> ${days === 1 ? 'día' : 'días'}</small></b></div><div class="wl-f"><span>Rutina</span><b class="txt">${name}</b></div></div>`;
    if (!g) return ['Tu plan', 'Listo para entrenar.', `${foot}<p class="wl-note">Sin tus datos y tu objetivo no puedo calcular calorías. Los puedes poner cuando quieras en Comida.</p>`, 'Empezar'];
    const x = goalInputs(g);
    const r = macroRanges(g.kcal, g.protein, x, g);
    const p = projectWeight(g);
    const when = p && (p.reached
      ? `<span>Llegas a ${formatKg(p.target)} kg</span><p class="wl-num">${p.weeks < 45 ? weeksAheadText(p.weeks).replace(/ de \d{4}$/, '') : weeksAheadText(p.weeks)}</p>`
      : `<span>Tu meta: ${formatKg(p.target)} kg</span><p class="wl-far">${p.stuck ? 'Con estas calorías te quedas un poco antes. Se puede ajustar en Comida.' : 'A este ritmo toma más de 3 años.'}</p>`);
    return ['Tu plan', 'Es una estimación con tus datos. Se ajusta cuando anotas tu peso.', `
      <div class="wl-box wl-kcal"><span>Calorías por día</span><p class="wl-num">${fmtInt(g.kcal)}</p></div>
      <div class="wl-g3">${[['Proteínas', r.protein, 'prot'], ['Carbohidratos', r.carb, 'carb'], ['Grasas', r.fat, 'fat']].map(([n, v, c]) => `<div class="wl-f"><span>${n}</span><b class="rg" style="color:var(--${c})">${v.map(fmtInt).join('–')}<small> g</small></b></div>`).join('')}</div>
      ${when ? `<div class="wl-box wl-when">${when}<div class="cells"><i style="width:4%;--mc:var(--accent)"></i></div><p class="wl-ends"><span>Hoy ${formatKg(x.bw)} kg</span><span>Meta ${formatKg(p.target)} kg</span></p></div>` : ''}${foot}`, 'Empezar'];
  }
};

/** La meta con sus calorías, o null si faltan datos u objetivo. */
function wlGoal() {
  if (!wl.objective || !goalInputs(wl.goal)) return null;
  const g = fitGoal({ ...wl.goal, trainDays: wlDays(), objective: wl.objective, manual: false, reached: false }, wl.goal.me);
  const s = suggestGoal(g);
  return { ...g, kcal: s.kcal, protein: s.protein };
}

function renderWelcome(keepScroll = false) {
  const el = document.getElementById('welcome');
  const top = keepScroll ? el.querySelector('.wl-body')?.scrollTop || 0 : 0;
  const [title, sub, body, go] = WL_VIEW[wl.page]();
  const at = WL_PAGES.indexOf(wl.page);
  el.innerHTML = `
    <div class="wl-top">${!wl.only && at > 0 ? '<button type="button" data-wl-back aria-label="Atrás">‹</button>' : ''}
      ${wl.only ? '<span class="wl-new">Nuevo</span>' : `<div class="wl-steps" role="img" aria-label="Paso ${at + 1} de ${WL_PAGES.length}">${WL_PAGES.map((p, i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('')}</div>`}
      ${wl.page === 'plan' ? '' : '<button type="button" class="wl-skip" data-wl-skip>Saltar</button>'}</div>
    <div class="wl-body"><h1 id="wlTitle">${title}</h1><p class="wl-sub">${sub}</p>${body}</div>
    <button type="button" class="wl-go" data-wl-go>${go}</button>`;
  el.querySelectorAll('[data-fig]').forEach((f) => {
    window.WTBodyMap.renderFront(f, f.dataset.fig);
  });
  el.querySelector('.wl-body').scrollTop = top;
}

/** Lee los datos; con `strict` avisa lo que falta. */
function wlReadMe(strict) {
  const m = wl.goal.me;
  const get = (id, min, max) => {
    const v = optNumber(document.getElementById(id).value);
    return v >= min && v <= max ? v : 0;
  };
  m.age = Math.round(get('wlAge', 10, 100));
  m.cm = Math.round(get('wlCm', 120, 230));
  m.bw = get('wlKg', 25, 350);
  const bad = !m.sex ? 'Elige hombre o mujer' : !m.age ? 'Anota tu edad, entre 10 y 100' : !m.cm ? 'Anota tu estatura en centímetros' : !m.bw ? 'Anota tu peso en kg' : '';
  if (strict && bad) showToast(bad, 'error');
  return !bad;
}

async function finishWelcome() {
  const g = wlGoal();
  const w = wl;
  if (g) await commitGoal(g);
  else if (!w.skipped.has('yo')) {
    const m = w.goal.me;
    profile.sex = m.sex;
    profile.heightCm = m.cm;
    setAge(m.age);
    await saveProfile();
    await setTodayWeight(m.bw);
  }
  if (!w.skipped.has('dia') || WL_SPLITS[w.pick]) await setWeekGoal(wlDays());
  if (WL_SPLITS[w.pick]) {
    routines = w.routines || wlRoutines(w.pick);
    pickedRoutine = '';
    await saveRoutines();
  }
  await closeWelcome();
  haptic('success');
  refreshAllViews();
  switchTab('entrenar');
  if (w.pick === 'own') openMySplit(w.goal.trainDays);
}

async function wlSaveEquipment() {
  settings.equipment = ALL_EQUIPMENT.filter((id) => id === 'corporal' || wl.equipment.has(id));
  wl.routines = null;
  await window.WTDB.setSetting('equipment', settings.equipment);
}

async function wlClick(e) {
  const b = e.target.closest('button');
  if (!b || !wl) return;
  const d = b.dataset;
  const typing = wl.page === 'yo';
  if (d.wlBack !== undefined) { if (typing) wlReadMe(false); welcomeBack(); return; }
  if (d.wlImport !== undefined) {
    await closeWelcome();
    openPerfilSection('pfRespaldo');
    return;
  }
  haptic('tick');
  if (d.wlSkip !== undefined) {
    if (wl.only) { await closeWelcome(); return; }
    wl.skipped.add(wl.page);
    if (wl.page === 'yo') wl.goal.me = wlSavedMe(wl.goal);
    if (wl.page === 'meta') wl.objective = '';
    if (wl.page === 'rutina' || wl.page === 'queda') wl.pick = routines.length ? 'keep' : 'free';
    if (wl.page === 'queda') wl.page = 'rutina';
    wlNext();
    return;
  }
  if (d.wlGo !== undefined) {
    if (wl.page === 'yo' && !wlReadMe(true)) return;
    if (wl.page === 'meta' && !wl.objective) { showToast('Elige qué buscas, o toca Saltar', 'error'); return; }
    if (wl.page === 'equipo') await wlSaveEquipment();
    if (wl.only) { await closeWelcome(); showToast('Equipo guardado'); renderPerfil(); return; }
    if (wl.page === 'plan') {
      if (routines.length && WL_SPLITS[wl.pick]) {
        openConfirm(`Cambiar a ${WL_SPLITS[wl.pick][0].toLowerCase()}`, `Reemplaza tus ${routines.length} rutinas de ahora, con los cambios que les hayas hecho. Tus series y tu rango no se borran.`, 'Cambiar', finishWelcome);
        return;
      }
      b.disabled = true;
      await finishWelcome();
      return;
    }
    wl.skipped.delete(wl.page);
    wlNext();
    return;
  }
  if (d.wlSex) { wlReadMe(false); wl.goal.me.sex = d.wlSex; }
  else if (d.wlObj) {
    if (d.wlObj !== wl.objective) wl.goal.targetSet = false;
    wl.objective = d.wlObj;
  }
  else if (d.wlTarget) {
    const x = goalInputs(wl.goal);
    const t = targetRange(wl.objective, x);
    const next = wl.goal.target + Number(d.wlTarget);
    if (wl.objective === 'bajar' && next < t.min) showToast(`${formatKg(t.min)} kg es lo más bajo dentro del peso saludable para tu estatura`, 'info');
    wl.goal.target = clamp(next, t.min, t.max);
    wl.goal.targetSet = true;
  } else if (d.wlDaily) wl.goal.daily = d.wlDaily;
  else if (d.wlDays) {
    wl.goal.trainDays = Number(d.wlDays);
    if (WL_SPLITS[wl.pick]) { wl.pick = ''; wl.routines = null; }
  } else if (d.wlPreset) { wl.open = false; wl.equipment = new Set(WL_PRESETS[Number(d.wlPreset)][1]); }
  else if (d.wlOpen !== undefined) wl.open = true;
  else if (d.wlGroup) {
    const ids = WL_PIECES.filter((p) => p[3] === WL_GROUPS[Number(d.wlGroup)]).map(([id]) => id);
    const all = ids.every((id) => wl.equipment.has(id));
    ids.forEach((id) => (all ? wl.equipment.delete(id) : wl.equipment.add(id)));
  }
  else if (d.wlEq) { if (!wl.equipment.delete(d.wlEq)) wl.equipment.add(d.wlEq); }
  else if (d.wlWeek) wl.week = Number(d.wlWeek);
  else if (d.wlSplit) { wl.pick = d.wlSplit; wl.week = 0; wl.routines = null; }
  else if (d.wlSwap) {
    const [i, k] = d.wlSwap.split(',').map(Number);
    const items = wl.routines[i].items;
    const name = nextSimilar(items[k].name, new Set(items.map((it) => it.name)));
    if (!name) { showToast('Con tu equipo no hay otro para ese músculo', 'info'); return; }
    items[k] = sessionItemFor(name);
  } else return;
  renderWelcome(true);
}
