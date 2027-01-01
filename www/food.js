'use strict';

/**
 * Comida: diario por comidas, buscador, alimentos propios y meta del día.
 * Usa los helpers globales de app.js, training.js y body.js. app.js llama a initFood().
 *
 * Cada registro del diario guarda una copia de los valores (kcal y macros de esa cantidad),
 * así que editar o borrar un alimento nunca cambia los días anteriores.
 */

const MEALS = [
  { id: 'desayuno', name: 'Desayuno' },
  { id: 'almuerzo', name: 'Almuerzo' },
  { id: 'once', name: 'Once o cena' },
  { id: 'colacion', name: 'Colaciones' }
];

// Lo que aparece en el buscador antes de tener recientes
const FOOD_STAPLES = [
  'huevo-duro', 'pechuga', 'arroz-blanco', 'marraqueta', 'avena', 'palta', 'platano', 'leche-semi',
  'yogurt-griego', 'atun-agua', 'whey', 'papa-cocida', 'fideos', 'carne-molida-10', 'lentejas',
  'porotos', 'queso-gauda', 'quesillo', 'pan-molde-integral', 'manzana', 'mantequilla-mani', 'tomate'
].map((s) => `b:${s}`);

const MAX_AMOUNT = { g: 5000, ml: 5000, u: 50 };

let foodLog = [];        // [{ id, fecha, meal, foodId, name, brand, unit, amount, portion, qty, kcal, p, c, f, fib, weighed, createdAt }]
                         // fib: null si no hay dato. weighed: 'crudo' o 'cocido' si se pesó al revés de como está el alimento; ahí qty son los gramos pesados y amount, los convertidos
let customFoods = [];    // creados por ti y productos escaneados que ya usaste
let foodFavs = [];       // ids
let foodGoal = null;     // { objective, daily, trainDays, trainMin, rates, target, manual, kcal, protein }
let foodLowSeen = '';       // día en que se cerró el aviso de varios días bajos
let foodDate = '';       // '' = hoy; si no, el día que se está mirando
let fp = null;           // buscador abierto: { meal, fecha, filter, added, online }
let fd = null;           // detalle abierto: { food, entry, meal, portions, idx, qty }
let ff = null;           // formulario de alimento propio: { food, basis, barcode, onSaved }
let goalDraft = null;
let goalEdit = false;        // hoja de meta mostrando el formulario de datos
let foodDays = 5;            // días por semana que piden las rachas de comida

const FOODS = () => window.WTFoods;
const round1 = (n) => Math.round((n + Number.EPSILON) * 10) / 10;
const fmtInt = (n) => Math.round(n).toLocaleString('es-CL');
const mealName = (id) => (MEALS.find((m) => m.id === id) || MEALS[3]).name;

// =====================================================================
// CANTIDADES Y PORCIONES
// =====================================================================

function qtyText(q) {
  const known = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
  if (known[q]) return known[q];
  return formatKg(q);
}

function pluralWord(w) {
  if (/(scoop|sachet|schop|bistec|sub)$/.test(w)) return `${w}s`;
  if (/ón$/.test(w)) return `${w.slice(0, -2)}ones`;
  if (/z$/.test(w)) return `${w.slice(0, -1)}ces`;
  if (/[aeiouáéíóú]$/.test(w)) return `${w}s`;
  return `${w}es`;
}

const PLURAL_ADJ = /^(chic[oa]|median[oa]|grande|enter[oa]|molid[oa]|rallad[oa])$/;

/** "taza" × 2 → "2 tazas"; "2 rebanadas" × 1 → "2 rebanadas"; "unidad mediana" × ½ → "½ unidad mediana" */
function portionText(label, qty) {
  if (/^\d/.test(label)) return qty === 1 ? label : `${qtyText(qty)} × ${label}`;
  if (qty <= 1) return `${qtyText(qty)} ${label}`;
  // El plural llega hasta el primer "con", "de" o paréntesis: "2 unidades con 1 carne grande"
  const words = label.split(' ');
  const stop = words.findIndex((w) => /^(con|de|\()/.test(w));
  const parts = words.map((w, i) => (i === 0 || ((stop < 0 || i < stop) && PLURAL_ADJ.test(w)) ? pluralWord(w) : w));
  return `${qtyText(qty)} ${parts.join(' ')}`;
}

function amountText({ unit, amount, portion, qty, weighed }) {
  if (unit === 'u') return portionText(portion ? portion.label : 'unidad', qty);
  if (weighed) return `${formatKg(round1(qty))} ${unit} ${WEIGHED[weighed]}`;
  const total = `${formatKg(round1(amount))} ${unit}`;
  return portion ? `${portionText(portion.label, qty)}, ${total}` : total;
}

function nutrientsFor(food, amount) {
  const k = amount / food.basis;
  return { kcal: Math.round(food.kcal * k), p: round1(food.p * k), c: round1(food.c * k), f: round1(food.f * k), fib: hasFib(food) ? round1(food.fib * k) : null };
}

/** Sin dato no es cero: la fibra va en null y se avisa. */
const hasFib = (x) => typeof x.fib === 'number';

/** Fibra de un registro. Los anotados antes de que existiera la buscan en su alimento. */
function fibOf(e) {
  if (hasFib(e)) return e.fib;
  let food = e.foodId ? findFood(e.foodId) : null;
  // Los productos guardados antes no la traían: se mira en la lista de la app
  if (food && !hasFib(food) && food.source === 'off') food = FOODS().findProduct(food.barcode || e.foodId.slice(4));
  return food && hasFib(food) && food.unit === e.unit ? round1((food.fib * e.amount) / food.basis) : null;
}

const WEIGHED = { crudo: 'en crudo', cocido: 'ya cocido' };

/** Gramos pesados en `how` (crudo o cocido) → gramos del alimento como está en la lista. */
function fromWeighed(food, g, how) {
  if (!food.cook || !how || how === food.cook.own) return g;
  return food.cook.own === 'cocido' ? g * food.cook.k : g / food.cook.k;
}

function findFood(id) {
  return customFoods.find((x) => x.id === id) || FOODS().find(id) || offFoods.get(id) || (String(id).startsWith('off:') ? FOODS().findProduct(id.slice(4)) : null);
}

function allFoods() {
  return customFoods.concat(FOODS().BASE);
}

/** Si el alimento ya no existe, se arma desde el registro para poder cambiar la cantidad. */
function foodFromEntry(e) {
  return {
    id: e.foodId, name: e.name, brand: e.brand || '', cat: '', kcal: e.kcal, p: e.p, c: e.c, f: e.f,
    fib: fibOf(e), unit: e.unit, basis: e.amount || 1, portions: e.portion ? [e.portion] : [], source: '', orphan: true
  };
}

function lastEntryOf(foodId) {
  let best = null;
  for (const e of foodLog) {
    if (e.foodId === foodId && (!best || (e.createdAt || 0) > (best.createdAt || 0))) best = e;
  }
  return best;
}

/** Cantidad propuesta: la última que usaste o la porción habitual. */
function defaultAmount(food) {
  const last = lastEntryOf(food.id);
  if (last && last.unit === food.unit && last.amount > 0) {
    return { amount: last.amount, portion: last.portion || null, qty: last.qty, weighed: last.weighed || '' };
  }
  const por = food.portions[0];
  if (por) return { amount: por.g, portion: por, qty: 1 };
  return { amount: food.basis, portion: null, qty: food.basis };
}

function makeEntry(food, { fecha, meal, amount, portion, qty, weighed }, base = {}) {
  return {
    id: base.id || uid(),
    fecha,
    meal,
    foodId: food.id || '',
    name: food.name,
    brand: food.brand || '',
    unit: food.unit,
    amount,
    portion: portion ? { label: portion.label, g: portion.g } : null,
    qty,
    ...(weighed ? { weighed } : {}),
    ...nutrientsFor(food, amount),
    createdAt: base.createdAt || Date.now()
  };
}

function normalizeFoodEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const fecha = normalizeDate(raw.fecha);
  const name = String(raw.name || '').trim().slice(0, 120);
  const kcal = Math.round(Number(raw.kcal));
  if (!fecha || !name || !Number.isFinite(kcal) || kcal < 0 || kcal > 20000) return null;
  const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? round1(Number(v)) : 0);
  const unit = ['g', 'ml', 'u'].includes(raw.unit) ? raw.unit : 'u';
  const amount = Number(raw.amount) > 0 ? Number(raw.amount) : 1;
  const portion = raw.portion && raw.portion.label && Number(raw.portion.g) > 0
    ? { label: String(raw.portion.label).slice(0, 60), g: Number(raw.portion.g) } : null;
  return {
    id: raw.id ? String(raw.id) : uid(),
    fecha,
    meal: MEALS.some((m) => m.id === raw.meal) || raw.meal === 'fitia' ? raw.meal : 'colacion',
    foodId: String(raw.foodId || ''),
    name,
    brand: String(raw.brand || '').slice(0, 80),
    unit,
    amount,
    portion,
    qty: Number(raw.qty) > 0 ? Number(raw.qty) : 1,
    kcal,
    p: num(raw.p),
    c: num(raw.c),
    f: num(raw.f),
    fib: readFib(raw.fib),
    ...(['crudo', 'cocido'].includes(raw.weighed) && !portion && unit === 'g' ? { weighed: raw.weighed } : {}),
    createdAt: Number(raw.createdAt) || Date.now()
  };
}

const readFib = (v) => (v !== null && v !== undefined && v !== '' && Number(v) >= 0 ? round1(Number(v)) : null);

function normalizeFood(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id || !String(raw.name || '').trim()) return null;
  const kcal = Number(raw.kcal);
  if (!Number.isFinite(kcal) || kcal < 0) return null;
  const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : 0);
  const unit = ['g', 'ml', 'u'].includes(raw.unit) ? raw.unit : 'g';
  return {
    id: String(raw.id),
    name: String(raw.name).trim().slice(0, 120),
    brand: String(raw.brand || '').slice(0, 80),
    cat: '',
    kcal,
    p: num(raw.p),
    c: num(raw.c),
    f: num(raw.f),
    fib: readFib(raw.fib),
    unit,
    basis: unit === 'u' ? 1 : 100,
    portions: (Array.isArray(raw.portions) ? raw.portions : [])
      .filter((x) => x && x.label && Number(x.g) > 0)
      .map((x) => ({ label: String(x.label).slice(0, 60), g: Number(x.g) })),
    alias: '',
    source: String(raw.source || 'propio'),
    barcode: raw.barcode ? String(raw.barcode) : '',
    createdAt: Number(raw.createdAt) || Date.now()
  };
}

// =====================================================================
// DIARIO: DATOS
// =====================================================================

const viewDate = () => foodDate || todayISO();

function shiftISO(iso, days) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return isoOf(d);
}

function dayEntries(iso, meal) {
  return foodLog
    .filter((e) => e.fecha === iso && (!meal || e.meal === meal))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

function sumEntries(list) {
  return list.reduce((a, e) => {
    const fib = fibOf(e);
    return { kcal: a.kcal + e.kcal, p: a.p + e.p, c: a.c + e.c, f: a.f + e.f, fib: a.fib + (fib || 0), noFib: a.noFib + (fib === null ? 1 : 0), n: a.n + 1 };
  }, { kcal: 0, p: 0, c: 0, f: 0, fib: 0, noFib: 0, n: 0 });
}

function mealForNow() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'desayuno';
  if (h >= 12 && h < 16) return 'almuerzo';
  if (h >= 18 && h < 23) return 'once';
  return 'colacion';
}

async function addEntries(list) {
  foodLog = foodLog.concat(list);
  await window.WTDB.putFood(list, foodLog);
}

async function removeEntries(ids) {
  const set = new Set(ids);
  foodLog = foodLog.filter((e) => !set.has(e.id));
  for (const id of ids) await window.WTDB.deleteFood(id, foodLog);
}

function refreshFood() {
  if (activeTab === 'comida') renderFood();
  if (activeTab === 'ajustes') renderPerfil();
  if (activeTab === 'cuerpo') renderBody();
  if (activeTab === 'nutricion') renderFoodTrend();
  if (mealSheet) renderMealSheet();
}

const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const weekdayOf = (iso) => WEEKDAYS[(parseISODate(iso).getDay() + 6) % 7];

const REPEAT_DAYS = 60;      // hasta dónde se busca hacia atrás
let rp = null;               // hoja de repetir abierta: { meal: a dónde va, from: qué comida se busca }

/** Las veces que se anotó esa comida antes del día que se mira, de la más nueva a la más vieja. */
function pastMeals(meal, iso) {
  const from = shiftISO(iso, -REPEAT_DAYS);
  const days = new Map();
  for (const e of foodLog) {
    if (e.meal !== meal || e.fecha >= iso || e.fecha < from) continue;
    if (!days.has(e.fecha)) days.set(e.fecha, []);
    days.get(e.fecha).push(e);
  }
  return [...days].sort((a, b) => b[0].localeCompare(a[0])).map(([day]) => ({ day, list: dayEntries(day, meal) }));
}

const canRepeat = (iso) => foodLog.some((e) => e.fecha < iso && e.fecha >= shiftISO(iso, -REPEAT_DAYS) && MEALS.some((m) => m.id === e.meal));

/** Repetir: se elige el día, y también otra comida (la cena de ayer al almuerzo de hoy). */
function openRepeat(meal) {
  const iso = viewDate();
  const has = (id) => pastMeals(id, iso).length > 0;
  rp = { meal, from: has(meal) ? meal : (MEALS.find((m) => has(m.id)) || { id: meal }).id };
  renderRepeat();
  openOverlay('sheetRepeat');
}

function renderRepeat() {
  const iso = viewDate();
  document.getElementById('repeatTitle').textContent = `Repetir en ${mealName(rp.meal)}`;
  document.getElementById('repeatMeals').innerHTML = MEALS.map((m) => `<button type="button" class="chip-btn${m.id === rp.from ? ' active' : ''}" data-repeat-from="${m.id}">${m.name}</button>`).join('');
  const past = pastMeals(rp.from, iso);
  document.getElementById('repeatList').innerHTML = past.length ? past.map(({ day, list }) => `<button type="button" class="fe rp" data-repeat-day="${day}">
      <span class="fe-left"><span class="fe-name">${foodDayTitle(day)}</span><span class="fe-sub">${escapeHtml(list.map((e) => e.name).join(', '))}</span></span>
      <span class="fe-right"><b>${fmtInt(sumEntries(list).kcal)}</b><small>kcal</small></span></button>`).join('') : '<p class="caption">No hay nada anotado en esta comida en los últimos días.</p>';
}

async function repeatMeal(day) {
  const { meal, from } = rp;
  closeOverlay('sheetRepeat');
  await pasteEntries(dayEntries(day, from), meal);
}

/** Copia esos registros a una comida del día que se mira. Se puede deshacer. */
async function pasteEntries(list, meal) {
  if (!list.length) return;
  const iso = viewDate();
  const now = Date.now();
  const copies = list.map((e, i) => ({ ...e, id: uid(), fecha: iso, meal, createdAt: now + i }));
  await addEntries(copies);
  haptic('success');
  refreshFood();
  showToast(`${mealName(meal)}: ${copies.length} ${copies.length === 1 ? 'alimento copiado' : 'alimentos copiados'}`, 'success', async () => {
    await removeEntries(copies.map((e) => e.id));
    refreshFood();
  });
}

// Menú de una comida: copiar, pegar, repetir y vaciar (pedido por él, como en Fitia)
let mealClip = null;         // lo copiado: { meal, fecha, list }. Dura mientras la app siga abierta
let menuMeal = '';
const MEAL_MENU = [
  ['copy', 'Copiar', '<path d="M9 3.5h9a2.5 2.500 0 0 1 2.500 2.500v9M6 8.500h7a2.500 2.500 0 0 1 2.500 2.500v7a2.500 2.500 0 0 1-2.500 2.500H6A2.500 2.500 0 0 1 3.500 18v-7A2.500 2.500 0 0 1 6 8.500Z"/>'],
  ['paste', 'Pegar', '<path d="M8.500 5H6.500A1.500 1.500 0 0 0 5 6.500v12.500a1.500 1.500 0 0 0 1.500 1.500h11a1.500 1.500 0 0 0 1.500-1.500V6.500A1.500 1.500 0 0 0 17.500 5h-2M8.500 3.500h7v3.500h-7zM12 10.500v6M9.500 14.200l2.500 2.500 2.500-2.500"/>'],
  ['repeat', 'Repetir comida', '<path d="M4 11a7.500 7.500 0 0 1 13.200-4.200L20 9.500M20 4.500v5h-5M20 13a7.500 7.500 0 0 1-13.200 4.200L4 14.500M4 19.500v-5h5"/>'],
  ['empty', 'Vaciar comida', '<path d="M4 6.500h16M9 6.500V4h6v2.500M6.500 6.500l.8 13h9.400l.8-13M10 10.500v5.500M14 10.500v5.500"/>']
];

function openMealMenu(meal) {
  menuMeal = meal;
  const iso = viewDate();
  const list = dayEntries(iso, meal);
  const count = (l) => `${l.length} ${l.length === 1 ? 'alimento' : 'alimentos'}`;
  const state = {
    copy: [list.length, list.length ? `${count(list)}, ${fmtInt(sumEntries(list).kcal)} kcal` : 'No hay nada anotado'],
    paste: [mealClip, mealClip ? `${mealName(mealClip.meal)}, ${foodDayTitle(mealClip.fecha).toLowerCase()}: ${count(mealClip.list)}` : 'Primero copia una comida'],
    repeat: [canRepeat(iso), canRepeat(iso) ? 'Elige una de otro día' : 'Aún no hay de otros días'],
    empty: [list.length, '']
  };
  document.getElementById('mealMenuTitle').textContent = mealName(meal);
  document.getElementById('mealMenuList').innerHTML = MEAL_MENU.map(([id, name, icon]) => `<button type="button" class="mm ${id}" data-meal-menu="${id}"${state[id][0] ? '' : ' disabled'}>
      <span><b>${name}</b>${state[id][1] ? `<small>${escapeHtml(state[id][1])}</small>` : ''}</span>
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg></button>`).join('');
  openOverlay('sheetMealMenu');
}

async function onMealMenu(id) {
  const meal = menuMeal;
  const list = dayEntries(viewDate(), meal);
  closeOverlay('sheetMealMenu');
  if (id === 'copy') {
    mealClip = { meal, fecha: viewDate(), list: list.map((e) => ({ ...e })) };
    haptic('tick');
    showToast(`${mealName(meal)}: copiado. Pégalo en otra comida o en otro día`);
  } else if (id === 'paste') await pasteEntries(mealClip.list, meal);
  else if (id === 'repeat') openRepeat(meal);
  else await emptyMeal(meal);
}

// =====================================================================
// META DEL DÍA
// =====================================================================

// Actividad del día SIN contar el entrenamiento, que se suma aparte
const DAILY = [
  { id: 'sentado', name: 'Sentado casi siempre', desc: 'Oficina o estudio, vas en auto o micro', f: 1.2 },
  { id: 'mixto', name: 'Sentado, pero camino', desc: 'Trabajas sentado, caminas 30 a 60 min', f: 1.35 },
  { id: 'movido', name: 'De pie casi siempre', desc: 'Garzón, vendedor, profe, enfermera', f: 1.5 },
  { id: 'fisico', name: 'Trabajo pesado', desc: 'Construcción, bodega: cargas peso', f: 1.7 }
];
const OLD_ACTIVITY = { poca: 'sentado', ligera: 'sentado', media: 'mixto', alta: 'movido' };
const TRAIN_MINUTES = [30, 45, 60, 75, 90, 120];
const TRAIN_MET = 5; // pesas con ganas; se descuenta 1 MET porque el reposo ya está contado

const OBJECTIVES = {
  bajar: { name: 'Bajar grasa', rate: 0.5, min: 0.2, max: 1 },
  mantener: { name: 'Mantener' },
  ganar: { name: 'Ganar músculo', rate: 0.25, min: 0.1, max: 0.5 }
};
const KCAL_PER_KG = 7700;

const minKcal = (sex = profile.sex) => (sex === 'female' ? 1200 : 1500);

/** Gasto en reposo. Con % de grasa, Katch-McArdle; sin él, Mifflin-St Jeor; menores, Schofield. */
function restingKcal(bw, cm, age, sex, fat = null) {
  if (age < 18) return sex === 'female' ? 13.384 * bw + 692.6 : 17.686 * bw + 658.2;
  if (fat) return 370 + 21.6 * bw * (1 - fat / 100);
  return 10 * bw + 6.25 * cm - 5 * age + (sex === 'female' ? -161 : 5);
}

/** Datos de la persona. Si la hoja de meta está abierta, `g.me` son los que se están editando. */
function goalInputs(g = null) {
  if (g && g.me) return g.me.bw && g.me.age && g.me.cm && g.me.sex ? g.me : null;
  const bw = currentBodyweight();
  const age = currentAge();
  if (!bw || !age || !profile.heightCm || !profile.sex) return null;
  return { bw, age, cm: profile.heightCm, sex: profile.sex, ...fatData(g) };
}

/** % de grasa y el peso que tenías al medirlo: desde ahí se descuenta lo que bajes o subas. */
function fatData(g) {
  const fat = g && g.useFat === false ? null : currentFat();
  if (!fat) return { fat: null };
  const e = latestWith('grasa');
  const near = bodyLog.filter((w) => Number.isFinite(w.peso) && w.peso > 0 && w.fecha <= e.fecha).reduce((m, w) => (!m || w.fecha > m.fecha ? w : m), null);
  return { fat, fatBw: e.peso || (near && near.peso) || undefined };
}

function currentFat() {
  const g = latestWith('grasa');
  return g && g.grasa >= 4 && g.grasa <= 60 ? g.grasa : null;
}

/** Peso más bajo que se puede poner de meta: IMC 18,5. */
const lowestTarget = (x) => Math.ceil(18.5 * Math.pow(x.cm / 100, 2) * 2) / 2;

/** Bajar de peso no se ofrece a menores ni a quien ya está en el límite del peso saludable. */
function cutBlocked(x) {
  if (!x) return '';
  if (x.age < 18) return 'menor';
  if (x.bw - lowestTarget(x) < 1) return 'peso';
  return '';
}

function rateRange(objective, x) {
  const o = OBJECTIVES[objective];
  return { min: o.min, max: objective === 'ganar' && x.age < 18 ? 0.25 : o.max };
}

function targetRange(objective, x) {
  if (objective === 'bajar') return { min: lowestTarget(x), max: Math.floor((x.bw - 0.5) * 2) / 2 };
  return { min: Math.ceil((x.bw + 0.5) * 2) / 2, max: Math.floor((x.bw + 30) * 2) / 2 };
}

/** Peso meta que se propone: un primer paso (7 % menos o 5 % más), nunca bajo el límite saludable. No es un peso ideal. */
function suggestedTarget(objective, x) {
  const t = targetRange(objective, x);
  return clamp(Math.round(x.bw * (objective === 'bajar' ? 0.93 : 1.05) * 2) / 2, t.min, t.max);
}

/** Por qué ese peso meta, en palabras simples. Cambia si la persona lo ajusta. */
function targetWhy(g, x) {
  const down = g.objective === 'bajar';
  const low = lowestTarget(x);
  const first = suggestedTarget(g.objective, x);
  const pct = Math.round((Math.abs(x.bw - g.target) / x.bw) * 100);
  const diff = `${pct < 1 ? 'menos de 1' : pct} % ${down ? 'menos' : 'más'} que tu peso de hoy`;
  const floor = down && g.target <= low;
  const why = floor ? 'es lo más bajo dentro del peso saludable para tu estatura.'
    : g.target === first ? `es ${diff}, un primer paso ${down ? 'para bajar' : 'para subir'} de a poco. No es tu peso ideal: cámbialo si quieres.`
      : `es ${diff}. La app te sugería ${formatKg(first)} kg.`;
  // Al ganar músculo el rango por estatura confunde, salvo que hoy esté bajo él
  const range = down || x.bw < low
    ? `<br>Para ${(x.cm / 100).toFixed(2).replace('.', ',')} m, el peso saludable va de ${formatKg(low)} a ${formatKg(Math.floor(24.9 * Math.pow(x.cm / 100, 2) * 2) / 2)}&nbsp;kg. Con mucho músculo puedes pesar más.` : '';
  return `<b>¿Por qué ${formatKg(g.target)} kg?</b> ${why[0].toUpperCase()}${why.slice(1)}${range}`;
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** Deja objetivo, ritmo y peso meta dentro de lo que corresponde para esta persona. */
function fitGoal(g, x) {
  const out = { ...g, rates: { ...g.rates } };
  if (g.reached && !g.me) out.objective = 'mantener';
  if (out.objective === 'bajar' && cutBlocked(x)) out.objective = 'mantener';
  if (out.objective === 'mantener') return out;
  const r = rateRange(out.objective, x);
  out.rates[out.objective] = clamp(out.rates[out.objective] || OBJECTIVES[out.objective].rate, r.min, r.max);
  const t = targetRange(out.objective, x);
  const wanted = out.target && (out.objective === 'bajar' ? out.target < x.bw : out.target > x.bw) ? out.target : suggestedTarget(out.objective, x);
  out.target = clamp(wanted, t.min, t.max);
  return out;
}

/**
 * Gasto y meta para un peso dado (sirve para hoy y para cada semana de la proyección).
 * La meta nunca baja del gasto en reposo ni de minKcal(): si eso frena el ritmo, `limited`.
 */
function planAt(g, x, bw = x.bw) {
  // Al cambiar de peso, el reposo cambia unas 10 kcal por kilo
  const from = (x.fat && x.fatBw) || x.bw;
  const rest = restingKcal(from, x.cm, x.age, x.sex, x.fat) + 10 * (bw - from);
  const daily = DAILY.find((a) => a.id === g.daily) || DAILY[0];
  const train = ((TRAIN_MET - 1) * bw * (g.trainMin / 60) * g.trainDays) / 7;
  const tdee = rest * daily.f + train;
  const rate = g.objective === 'mantener' ? 0 : g.rates[g.objective];
  const step = ((rate / 100) * bw * KCAL_PER_KG) / 7;
  const wanted = g.objective === 'bajar' ? tdee - step : g.objective === 'ganar' ? tdee + step : tdee;
  const kcal = Math.max(wanted, g.objective === 'bajar' ? rest : 0, minKcal(x.sex));
  return { rest, train, tdee, kcal, limited: g.objective === 'bajar' && kcal - wanted > 15 };
}

// Proteína: gramos por kilo, de mínimo a ideal. Bajando se cuenta sobre el peso meta, porque la grasa que sobra casi no la necesita
const PROTEIN_KG = { bajar: [1.75, 2.2], mantener: [1.4, 1.8], ganar: [1.6, 2.2] };
const to5 = (n) => Math.round(n / 5) * 5;

/** Peso que cuenta para los macros: con mucho sobrepeso, uno de referencia (IMC 28). */
function macroKg(g, x, bw = x.bw) {
  const kg = Math.min(bw, 28 * Math.pow(x.cm / 100, 2));
  return g && g.objective === 'bajar' && g.target ? Math.min(kg, Math.max(g.target, lowestTarget(x))) : kg;
}

function proteinRange(g, x, bw = x.bw) {
  const kg = macroKg(g, x, bw);
  return PROTEIN_KG[g.objective].map((n) => to5(kg * n));
}

/** La meta de proteína es la mitad de su rango. */
function proteinFor(g, x, bw = x.bw) {
  const [low, high] = proteinRange(g, x, bw);
  return to5((low + high) / 2);
}

function macrosFor(kcal, protein, x, g = null) {
  const fat = Math.max(0.7 * macroKg(g, x), (kcal * 0.27) / 9);
  return { fat: to5(fat), carb: Math.max(0, to5((kcal - 4 * protein - 9 * fat) / 4)) };
}

/**
 * De cuánto a cuánto conviene cada macro. Grasas: 20 a 35 % de las calorías y no menos de 0,5 g por kilo.
 * Carbohidratos: lo que queda según dónde caigan los otros dos, desde 130 g si las calorías dan.
 */
function macroRanges(kcal, protein, x, g) {
  const p = g.manual ? [to5(protein * 0.9), to5(protein * 1.1)] : proteinRange(g, x);
  const m = macrosFor(kcal, protein, x, g);
  const f = [Math.min(m.fat, to5(Math.max(0.5 * macroKg(g, x), (kcal * 0.2) / 9))), Math.max(m.fat, to5((kcal * 0.35) / 9))];
  const rest = (prot, fat) => to5((kcal - 4 * prot - 9 * fat) / 4);
  return { protein: p, fat: f, carb: [Math.min(m.carb, Math.max(130, rest(p[1], f[1]))), Math.max(m.carb, rest(p[0], f[0]))] };
}

const rangeText = ([low, high]) => `${fmtInt(low)} a ${fmtInt(high)}`;

const to10 = (n) => Math.round(n / 10) * 10;

function suggestGoal(draft) {
  const x = goalInputs(draft);
  if (!x) return null;
  const g = fitGoal(draft, x);
  const plan = planAt(g, x);
  return {
    kcal: to10(plan.kcal), protein: proteinFor(g, x), maintenance: to10(plan.tdee),
    rest: to10(plan.rest), train: to10(plan.train), limited: plan.limited
  };
}

/** Cómo cambia la meta en el camino: unas 5 paradas y, al llegar, lo que toca para mantenerse. */
function goalSteps(draft, p) {
  const x = goalInputs(draft);
  const g = fitGoal(draft, x);
  const end = p.points.at(-1);
  const every = [1, 2, 4, 6, 8, 13, 26].find((n) => end.week / n <= 5) || 52;
  const rows = p.points.filter((q) => q.week % every === 0 && end.week - q.week >= every * 0.35).map((q) => {
    const plan = planAt(g, x, q.kg);
    return { when: q.week ? `Semana ${q.week}` : 'Hoy', kg: q.kg, kcal: to10(plan.kcal), protein: proteinFor(g, x, q.kg) };
  });
  if (p.reached) rows.push({ when: 'Al llegar', kg: end.kg, kcal: to10(planAt(g, x, end.kg).tdee), protein: proteinFor({ ...g, objective: 'mantener' }, x, end.kg), end: true });
  return rows;
}

function goalStepsHtml(draft, p) {
  if (draft.manual) {
    return '<p class="caption">Con las calorías puestas a mano, la meta queda fija y no baja con tu peso. <button type="button" class="btn-text small" data-goal-reset>Que se ajuste sola</button></p>';
  }
  return `<p class="form-label">Tus calorías a medida que cambias de peso</p>
    <table class="steps"><thead><tr><th>Cuándo</th><th>Peso</th><th>Calorías</th><th>Proteína</th></tr></thead><tbody>
    ${goalSteps(draft, p).map((r) => `<tr${r.end ? ' class="end"' : ''}><td>${r.when}</td><td>${formatKg(round1(r.kg))} kg</td><td><b>${fmtInt(r.kcal)}</b></td><td>${r.protein} g</td></tr>`).join('')}
    </tbody></table>
    <p class="caption">Cambia con el peso que registres, no con el calendario: anótalo cada semana.${p.reached ? ' Al llegar son las calorías para mantenerte.' : ''}</p>`;
}

/** Tras registrar un peso: si la meta cambió, queda anotado para avisarlo en el diario. */
async function noteGoalChange() {
  if (!foodGoal) return;
  const bw = currentBodyweight();
  const { objective, target } = foodGoal;
  // Al llegar al peso meta queda anotado: una variación de medio kilo no la vuelve a abrir
  const arrived = !foodGoal.reached && Boolean(bw && target)
    && ((objective === 'bajar' && bw <= target) || (objective === 'ganar' && bw >= target));
  if (arrived) foodGoal.reached = true;
  const now = foodGoal.manual ? null : suggestGoal(foodGoal);
  const moved = Boolean(now && foodGoal.kcal && now.kcal !== foodGoal.kcal);
  if (moved) {
    foodGoal.adjust = { from: foodGoal.kcal, to: now.kcal, kg: bw, fecha: todayISO(), arrived };
    foodGoal.kcal = now.kcal;
    foodGoal.protein = now.protein;
  }
  if (arrived || moved) await window.WTDB.setSetting('food_goal', foodGoal);
}

/** Los últimos 7 días ya terminados y anotados que quedaron muy por debajo en calorías o en proteína. */
function lowDays(goal) {
  if (!goal || !goal.ranges) return null;
  const from = shiftISO(todayISO(), -7);
  const days = new Map();
  for (const e of foodLog) {
    if (e.fecha < from || e.fecha >= todayISO()) continue;
    const d = days.get(e.fecha) || { kcal: 0, p: 0 };
    d.kcal += e.kcal;
    d.p += e.p;
    days.set(e.fecha, d);
  }
  const all = [...days.values()];
  const kcal = all.filter((d) => d.kcal < goal.kcal * 0.8).length;
  const prot = all.filter((d) => d.p < goal.ranges.protein[0] * 0.7).length;
  return kcal >= 3 || prot >= 3 ? { kcal: kcal >= 3 ? kcal : 0, prot: prot >= 3 ? prot : 0 } : null;
}

/** Aviso tranquilo, solo si se repite. "Entendido" lo calla una semana. */
function lowDaysHtml(goal) {
  const l = foodLowSeen > shiftISO(todayISO(), -7) ? null : lowDays(goal);
  if (!l) return '';
  const what = l.kcal && l.prot ? 'en calorías y proteína' : l.prot ? 'en proteína' : 'en calorías';
  return `<div class="fd-low"><p><b>${Math.max(l.kcal, l.prot)} de tus últimos 7 días quedaron bajos ${what}.</b> Si se repite, cuesta más cuidar el músculo. Si solo faltó anotar, no pasa nada.</p>
    <button type="button" class="btn-text small" data-low-ok>Entendido</button></div>`;
}

function goalAdjustHtml(goal) {
  const a = foodGoal && !foodGoal.manual && foodGoal.adjust;
  if (!goal || !a || a.to !== goal.kcal || a.fecha < shiftISO(todayISO(), -6)) return '';
  if (a.arrived) return `<p class="fd-adjust"><b>Llegaste a ${formatKg(foodGoal.target)} kg.</b> Tu meta pasó de ${fmtInt(a.from)} a <b>${fmtInt(a.to)} kcal</b>, para mantenerte.</p>`;
  return `<p class="fd-adjust">Meta ajustada a tus ${formatKg(a.kg)} kg: de ${fmtInt(a.from)} a <b>${fmtInt(a.to)} kcal</b></p>`;
}

/**
 * Peso semana a semana. Recalcula el gasto con cada peso, así que la curva se va aplanando.
 * reached: llega a la meta; stuck: con esas calorías se estabiliza antes.
 */
function projectWeight(draft) {
  const x = goalInputs(draft);
  if (!x) return null;
  const g = fitGoal(draft, x);
  if (g.objective === 'mantener' || x.age < 18) return null;
  const sign = g.objective === 'bajar' ? -1 : 1;
  const points = [{ week: 0, kg: x.bw }];
  let kg = x.bw;
  for (let week = 1; week <= 156; week++) {
    const p = planAt(g, x, kg);
    const delta = (((g.manual ? g.kcal : p.kcal) - p.tdee) * 7) / KCAL_PER_KG;
    if (delta * sign < 0.02) return { points, reached: false, stuck: true, target: g.target, kg };
    const next = kg + delta;
    if ((next - g.target) * sign >= 0) {
      points.push({ week: week - 1 + (g.target - kg) / delta, kg: g.target });
      return { points, reached: true, target: g.target, weeks: points.at(-1).week, first: Math.abs(points[1].kg - x.bw) / points[1].week };
    }
    kg = next;
    points.push({ week, kg });
  }
  return { points, reached: false, target: g.target, kg };
}

/** Meta vigente. Si no la fijaste a mano, sigue a tu peso actual. */
function currentGoal() {
  if (!foodGoal) return null;
  const x = goalInputs();
  const s = foodGoal.manual ? null : suggestGoal(foodGoal);
  const base = s || (foodGoal.kcal > 0 ? foodGoal : null);
  if (!base) return null;
  return { kcal: base.kcal, protein: base.protein, ...(x ? { ...macrosFor(base.kcal, base.protein, x, fitGoal(foodGoal, x)), ranges: macroRanges(base.kcal, base.protein, x, fitGoal(foodGoal, x)) } : {}) };
}

/** "12 de abril", con año solo si no es este. */
function weeksAheadText(weeks) {
  const d = new Date();
  d.setDate(d.getDate() + Math.round(weeks * 7));
  const o = { day: 'numeric', month: 'long' };
  if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
  return d.toLocaleDateString('es-CL', o);
}

// =====================================================================
// RACHAS: semanas seguidas, con los días por semana que tú eliges
// =====================================================================

/**
 * test(iso) dice si ese día cuenta. La semana en curso suma al cumplirla y, mientras no,
 * no corta la racha (igual que en Entrenar).
 */
function weekStreak(test, need, first = foodLog.reduce((m, e) => (e.fecha < m ? e.fecha : m), todayISO())) {
  const today = todayISO();
  const count = (monday) => {
    let n = 0;
    for (let i = 0; i < 7; i++) {
      const d = shiftISO(monday, i);
      if (d <= today && test(d)) n += 1;
    }
    return n;
  };
  const monday = isoOf(weekStart(today));
  const weeks = [];
  const met = [];
  for (let m = monday; shiftISO(m, 6) >= first && weeks.length < 520; m = shiftISO(m, -7)) {
    weeks.push(count(m));
    met.push(weeks[weeks.length - 1] >= (typeof need === 'function' ? need(m) : need));
  }
  const now = weeks[0] || 0;
  let streak = met[0] ? 1 : 0;
  for (let i = 1; i < met.length && met[i]; i++) streak += 1;
  let best = 0;
  let run = 0;
  for (const ok of met) { run = ok ? run + 1 : 0; best = Math.max(best, run); }
  return { now, streak, best: Math.max(best, streak), recent: weeks.slice(0, 8).reverse(), recentMet: met.slice(0, 8).reverse(), met: Boolean(met[0]) };
}

function foodStreaks() {
  const days = new Map();
  for (const e of foodLog) {
    const d = days.get(e.fecha) || { n: 0, p: 0 };
    d.n += 1;
    d.p += e.p;
    days.set(e.fecha, d);
  }
  const goal = currentGoal();
  return {
    log: weekStreak((d) => days.has(d), foodDays),
    protein: goal ? weekStreak((d) => days.has(d) && days.get(d).p >= (goal.ranges ? goal.ranges.protein[0] : goal.protein * 0.9), foodDays) : null
  };
}

const streakText = (n) => (n ? `${n} ${n === 1 ? 'semana' : 'semanas'}` : 'Sin racha aún');

/** Mi semana: cuántos días quieres entrenar y anotar, y las rachas que salen de eso. */
function renderStreakSheet() {
  const s = foodStreaks();
  const trained = new Set(records.map((r) => r.fecha));
  const firstTrain = records.reduce((m, r) => (r.fecha < m ? r.fecha : m), todayISO());
  const train = weekStreak((d) => trained.has(d), weekGoalOn, firstTrain);
  const steps = (kind, value, name) => `<div class="goal-row"><span>Días por semana</span>
      <div class="goal-ctl"><button type="button" class="wk-step" data-streak-kind="${kind}" data-streak-step="-1" aria-label="${name}: un día menos"${value <= 1 ? ' disabled' : ''}>−</button><b>${value}</b><button type="button" class="wk-step" data-streak-kind="${kind}" data-streak-step="1" aria-label="${name}: un día más"${value >= 7 ? ' disabled' : ''}>+</button></div>
    </div>`;
  const block = (title, desc, x, need, ctl = '') => `<section class="streak-block">
      <div class="streak-head"><div><b>${title}</b><span>${desc}</span></div>
        <p class="wk-streak${x.streak ? ' on' : ''}">${FAIL_ICON}${streakText(x.streak)}</p></div>
      ${ctl}
      <div class="streak-weeks" aria-hidden="true">${x.recent.map((n, i) => `<i class="${x.recentMet[i] ? 'ok' : ''}"><em style="height:${Math.round((Math.min(n, 7) / 7) * 100)}%"></em></i>`).join('')}</div>
      <p class="caption">${x.met ? 'Esta semana ya suma.' : `Esta semana llevas ${x.now} de ${need}.`} Mejor racha: ${x.best ? streakText(x.best) : 'todavía ninguna'}.</p>
    </section>`;
  // Comida y ejercicio van aparte: cada pestaña muestra lo suyo y Perfil, las dos cosas
  const split = currentSplit('muscle');
  const splitHint = split?.week && !split.week.includes(weekGoal) ? `<p class="caption">${split.name} se hace ${splitWeek(split)} por semana.</p>` : '';
  const trainHtml = block('Entrenos', 'Días con al menos una serie', train, weekGoal, steps('train', weekGoal, 'Entrenos') + splitHint);
  document.getElementById('streakBody').innerHTML = activeTab === 'entrenar' ? trainHtml : `
    ${activeTab === 'comida' ? '' : trainHtml}
    ${block('Registro', 'Días en que anotas lo que comes', s.log, foodDays, steps('food', foodDays, 'Registro'))}
    ${s.protein ? block('Proteína', 'Días en que llegas al mínimo de proteína', s.protein, foodDays) : '<p class="caption">Calcula tu meta para sumar también la racha de proteína.</p>'}
    <p class="caption">Pasarte o quedarte corto en calorías no corta ninguna racha.</p>`;
}

function openStreaks() {
  haptic('tick');
  renderStreakSheet();
  openOverlay('sheetStreak');
}

// =====================================================================
// DIARIO: PANTALLA
// =====================================================================

function foodDayTitle(iso) {
  const d = parseISODate(iso);
  const near = { [todayISO()]: 'Hoy', [yesterdayISO()]: 'Ayer', [shiftISO(todayISO(), 1)]: 'Mañana' }[iso];
  return near || `${weekdayOf(iso).slice(0, 3)} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}${farYear(iso)}`;
}

const FOOD_AHEAD = 7;        // días hacia adelante que se pueden planificar

/** La tira de días: una semana por página, se desliza hacia las cuatro anteriores. */
function renderFoodWeek() {
  const iso = viewDate();
  const today = todayISO();
  const max = shiftISO(today, FOOD_AHEAD);
  const monday = isoOf(weekStart(iso));
  const weeks = [];
  for (let m = shiftISO(monday, -28); m <= max && weeks.length < 7; m = shiftISO(m, 7)) weeks.push(m);
  const last = shiftISO(weeks.at(-1), 6);
  const kcal = new Map();
  for (const e of foodLog) if (e.fecha >= weeks[0] && e.fecha <= last) kcal.set(e.fecha, (kcal.get(e.fecha) || 0) + e.kcal);
  const goal = currentGoal();
  const full = goal ? goal.kcal : Math.max(1, ...kcal.values());
  const el = document.getElementById('foodWeek');
  el.innerHTML = weeks.map((m) => `<div class="fd-week">${DAY_LETTERS.map((letter, i) => {
    const d = shiftISO(m, i);
    const k = kcal.get(d);
    const cls = [k === undefined ? '' : 'on', d === today ? 'today' : '', d === iso ? 'sel' : ''].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" data-food-day="${d}" aria-label="${weekdayOf(d)} ${Number(d.slice(8))}${k === undefined ? '' : `, ${fmtInt(k)} kcal`}"${d === iso ? ' aria-current="date"' : ''}${d > max ? ' disabled' : ''}>
      <span>${letter}</span><b>${Number(d.slice(8))}</b><i><em style="width:${k === undefined ? 0 : Math.max(8, Math.min(100, Math.round((k / full) * 100)))}%"></em></i></button>`;
  }).join('')}</div>`).join('');
  el.scrollLeft = weeks.indexOf(monday) * el.clientWidth;
}

const MACROS = [['prot', 'Proteínas', 'p', 'protein', 'Prote'], ['carb', 'Carbohidratos', 'c', 'carb', 'Carbos'], ['fat', 'Grasas', 'f', 'fat', 'Grasas']];   // el nombre corto, solo donde no cabe el completo

/** Zona ideal: 10 % alrededor de la meta, sin bajar nunca del gasto en reposo ni del mínimo de calorías. */
function goalZone(goal) {
  const x = goalInputs();
  const floor = Math.max(minKcal(), x ? restingKcal(x.bw, x.cm, x.age, x.sex, x.fat) : 0);
  const near = (v) => Math.round(v / 5) * 5;
  return { low: Math.min(Math.round(goal.kcal), near(Math.max(floor, goal.kcal * 0.9))), high: near(goal.kcal * 1.1) };
}

const barPct = (value, target) => Math.min(100, Math.round((value / target) * 100));
const foodBar = (name, value, target) => `<div class="xp-bar cells" role="progressbar" aria-label="${name}" aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${Math.round(value)}"><i style="width:${barPct(value, target)}%"></i></div>`;
// La barra llega hasta el máximo del rango; la parte marcada es la ideal
const zoneBar = (name, value, [low, high]) => foodBar(name, value, high).replace('<i ', `<i class="mz" style="left:${Math.round((low / high) * 10) * 10}%"></i><i `);

/** Calorías en celdas, con la zona ideal marcada. */
const kcalTrackHtml = (kcal, goal, zone) => `<div class="fd-track cells" style="--n:11" role="progressbar" aria-label="Calorías" aria-valuemin="0" aria-valuemax="${Math.round(goal.kcal)}" aria-valuenow="${kcal}">
          <i class="fd-zone" style="left:${(Math.round((zone.low / zone.high) * 11) / 11) * 100}%"></i><i class="fd-fill" style="width:${barPct(kcal, zone.high)}%"></i></div>`;

/** Los tres macros en placas: los de un día o los de un promedio. */
const macroPlatesHtml = (t, goal) => `<div class="plates fd-macros">
        ${MACROS.map(([cls, name, k, g]) => `<div class="plate fd-macro ${cls}"><span>${name}</span><p><b>${fmtInt(t[k])}</b> g</p>${goal && goal.ranges ? `${zoneBar(name, t[k], goal.ranges[g])}<small>Ideal ${rangeText(goal.ranges[g])}</small>` : goal && goal[g] ? foodBar(name, t[k], goal[g]) : ''}</div>`).join('')}
      </div>`;

const FIBER_MIN = 25;        // gramos al día desde los 10 años, según la OMS (2023)

/** La fibra, en una franja bajo los macros. `t.noFib` son los alimentos sin dato: la fibra real puede ser mayor. */
function fiberHtml(t) {
  const none = t.n > 0 && t.noFib === t.n;
  const gap = t.noFib ? `<small class="gap">${none ? 'Ninguno de estos alimentos trae el dato' : `Puede ser más: ${t.noFib} ${t.noFib === 1 ? 'alimento' : 'alimentos'} sin dato`}</small>` : '';
  return `<div class="plate fd-fiber"><div><span>Fibra</span><p>${none ? 'Sin dato' : `<b>${fmtInt(t.fib)}</b> g`}</p><small>Ideal ${FIBER_MIN} o más</small></div>${none ? '' : foodBar('Fibra', t.fib, FIBER_MIN)}${gap}</div>`;
}

/** Lo que te queda del día, en grande, y los macros en placas. Rojo solo si pasas la zona ideal. */
function renderFoodDay() {
  const iso = viewDate();
  const goal = currentGoal();
  const t = sumEntries(dayEntries(iso));
  const eaten = Math.round(t.kcal);
  const zone = goal && goalZone(goal);
  const over = Boolean(goal) && eaten > zone.high;
  const left = goal ? Math.round(goal.kcal) - eaten : 0;
  // Los días que ya pasaron muestran lo comido; hoy y los planificados, lo que queda
  const past = iso < todayISO();
  const inZone = goal && eaten >= zone.low && !over;
  const [label, big] = !goal || past ? [past ? 'Comiste' : iso === todayISO() ? 'Comido hoy' : 'Planificado', eaten]
    : left >= 0 ? [inZone ? 'En tu zona, te quedan' : 'Te quedan', left]
      : [over ? 'Sobre tu meta' : 'En tu zona, sobre la meta', -left];
  const box = document.getElementById('foodDay');
  const bars = () => [...box.querySelectorAll('.fd-fill, .fd-macro .xp-bar i:not(.mz), .fd-fiber .xp-bar i')];
  const nums = () => [...box.querySelectorAll('.fd-big b, .fd-macro b, .fd-fiber b')];
  const wasBars = bars().map((el) => el.style.width);
  const wasNums = nums().map((el) => Number(el.textContent.replace(/\./g, '')) || 0);
  box.innerHTML = `
    <section class="food-card" aria-label="Resumen del día">
      <div class="fd-sum hero${over ? ' over' : ''}">
        <div class="fd-top"><span>${label}</span>${goal ? `<button type="button" class="btn-text small" data-food-goal>Meta ${fmtInt(goal.kcal)}</button>` : ''}</div>
        <div class="fd-mid"><p class="fd-big"><b>${fmtInt(big)}</b> kcal</p><div id="fastCorner">${fastCornerHtml()}</div></div>
        ${goal ? `${kcalTrackHtml(eaten, goal, zone)}
        <p class="fd-foot"><span>${past ? (left > 0 ? `Faltaron ${fmtInt(left)}` : 'Meta cumplida') : `Comiste ${fmtInt(eaten)}`}</span><span class="z">Ideal ${fmtInt(zone.low)} a ${fmtInt(zone.high)}</span></p>` : ''}
      </div>
      ${macroPlatesHtml(t, goal)}
      ${fiberHtml(t)}
      ${goal ? goalAdjustHtml(goal) : '<button type="button" class="btn btn-primary btn-full" data-food-goal>Calcular mi meta</button>'}
    </section>`;
  // Debajo de las comidas: es para leerlo con calma, no antes de anotar
  document.getElementById('foodLow').innerHTML = goal && iso === todayISO() ? lowDaysHtml(goal) : '';
  // El mismo resumen, chico, queda bajo el título al bajar por las comidas
  document.getElementById('foodSticky').innerHTML = [['kcal', 'kcal', eaten, goal && goal.kcal], ...MACROS.map(([cls, , k, g, short]) => [cls, short, t[k], goal && (goal.ranges ? goal.ranges[g][0] : goal[g])])]
    .map(([cls, name, value, target]) => `<div class="fs ${cls}"><span>${name}</span><p><b>${fmtInt(value)}</b>${target ? ` / ${fmtInt(target)}` : ''}</p>${target ? `<i><em style="width:${barPct(value, target)}%"></em></i>` : ''}</div>`).join('');
  // Al anotar algo, las barras y los números avanzan desde donde estaban
  if (wasBars.length === bars().length) bars().forEach((el, i) => { if (el.style.width !== wasBars[i]) growBar(el, wasBars[i]); });
  if (wasNums.length) nums().forEach((el, i) => countUp(el, wasNums[i]));
}

const CAT_TINTS = ['var(--steel)'];
const PLUS_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

const MORE_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.1"/><circle cx="12" cy="12" r="2.1"/><circle cx="19" cy="12" r="2.1"/></svg>';
const MEAL_SHOWN = 6;        // alimentos a la vista en cada bloque; el resto, en su hoja

let mealsSeen = { iso: '', ids: new Set() };      // lo que ya estaba a la vista, para animar solo lo nuevo

/** Un bloque por comida: título sobre la franja, macros y alimentos. Tocar un alimento lo edita; el título o ⋯ abre la hoja. */
function renderMeals() {
  const iso = viewDate();
  const box = document.getElementById('foodMeals');
  const kcals = () => [...box.querySelectorAll('.mc-kcal b')];
  const was = kcals().map((el) => Number(el.textContent.replace(/\./g, '')) || 0);
  const seen = mealsSeen;
  mealsSeen = { iso, ids: new Set(dayEntries(iso).map((e) => e.id)) };
  box.innerHTML = fitiaBlockHtml(iso) + MEALS.map((m) => {
    const list = dayEntries(iso, m.id);
    const t = sumEntries(list);
    const shown = list.length > MEAL_SHOWN + 1 ? list.slice(0, MEAL_SHOWN) : list;
    const rest = list.length - shown.length;
    return `<article class="mc${list.length ? '' : ' empty'}">
      <div class="mc-top">
        <button type="button" class="mc-head" ${list.length ? `data-meal="${m.id}"` : `data-add-meal="${m.id}"`}><b class="mc-name">${m.name}</b><span class="mc-kcal"><b>${fmtInt(t.kcal)}</b> kcal</span></button>
        <button type="button" class="mc-btn dots" data-menu="${m.id}" aria-label="Copiar, pegar, repetir o vaciar ${m.name}">${MORE_ICON}</button>
        <button type="button" class="mc-btn add" data-add-meal="${m.id}" aria-label="Agregar a ${m.name}">${PLUS_ICON}</button>
      </div>
      ${list.length ? `<p class="mc-macros">${MACROS.map(([cls, name, k]) => `<span class="${cls}"><i><b>${fmtInt(t[k])}</b>${name}</i></span>`).join('')}</p>
      <div class="mc-list">${shown.map((e) => `<button type="button" class="mc-food" data-entry="${escapeHtml(e.id)}"><span>${escapeHtml(e.name)} <small>${escapeHtml(amountText(e))}</small></span><b>${fmtInt(e.kcal)}</b></button>`).join('')}
        ${rest ? `<button type="button" class="mc-food more" data-meal="${m.id}">Ver ${rest} más</button>` : ''}</div>` : ''}
    </article>`;
  }).join('');
  // Lo recién anotado entra en su comida y el total sube desde donde estaba
  if (activeTab !== 'comida' || seen.iso !== iso) return;
  box.querySelectorAll('[data-entry]').forEach((el) => { if (!seen.ids.has(el.dataset.entry)) slideIn(el, -1, 80); });
  box.querySelectorAll('.mc').forEach((el) => { if ([...el.querySelectorAll('[data-entry]')].some((x) => !seen.ids.has(x.dataset.entry))) pourMeal(el.querySelector('.mc-head')); });
  if (kcals().length === was.length) kcals().forEach((el, i) => countUp(el, was[i]));
}

/** Promedio de los días ya cerrados de la semana que se mira. */
function renderFoodAverage() {
  const monday = isoOf(weekStart(viewDate()));
  const end = shiftISO(monday, 6);
  const today = todayISO();
  const list = foodLog.filter((e) => e.fecha >= monday && e.fecha <= end && e.fecha < today);
  const days = new Set(list.map((e) => e.fecha)).size;
  const t = sumEntries(list);
  document.getElementById('foodAvg').textContent = days
    ? `Promedio de la semana: ${fmtInt(t.kcal / days)} kcal al día, con ${fmtInt(t.p / days)} g de proteínas, ${fmtInt(t.c / days)} de carbohidratos y ${fmtInt(t.f / days)} de grasas.` : '';
}

function renderFood() {
  renderFoodWeek();
  renderFoodDay();
  renderWater();
  renderMeals();
  renderToday();
  renderFoodAverage();
  renderHeader();
}

// =====================================================================
// PROGRESO, COMIDA
// =====================================================================

const TREND_DAYS = [7, 30, 90];
let trendDays = 7;

/**
 * Tu promedio al día y cómo se movió. Cuenta solo días anotados y sin hoy, que va a medias.
 * Es información, no un reto: sin rachas ni colores de aprobado o fallado.
 */
function renderFoodTrend() {
  const el = document.getElementById('foodTrend');
  const today = todayISO();
  const from = shiftISO(today, -trendDays);
  const days = new Map();
  for (const e of foodLog) if (e.fecha >= from && e.fecha < today) days.set(e.fecha, [...(days.get(e.fecha) || []), e]);
  const goal = currentGoal();
  const zone = goal && goalZone(goal);
  const pick = `<div class="segmented slim" role="group" aria-label="Período">${TREND_DAYS.map((n) => `<button class="seg-btn${n === trendDays ? ' active' : ''}" type="button" data-trend="${n}">${n} días</button>`).join('')}</div>`;
  if (!days.size) {
    el.innerHTML = (foodLog.some((e) => e.fecha < today) ? pick : '') + emptyHtml('Sin comidas en estos días', 'Anota lo que comes y desde el día siguiente verás aquí tu promedio.', 'comida', 'Ir a Comida');
    return;
  }
  const sums = new Map([...days].map(([d, list]) => [d, sumEntries(list)]));
  const avg = Object.fromEntries(['kcal', 'p', 'c', 'f', 'fib'].map((k) => [k, [...sums.values()].reduce((a, t) => a + t[k], 0) / sums.size]));
  for (const k of ['n', 'noFib']) avg[k] = [...sums.values()].reduce((a, t) => a + t[k], 0);
  // Una barra por día; en 90 días, una por semana con su promedio
  const size = trendDays > 30 ? 7 : 1;
  const cols = Math.ceil(trendDays / size);
  const bars = Array.from({ length: cols }, (_, i) => {
    const to = shiftISO(today, -1 - (cols - 1 - i) * size);
    const list = [...sums].filter(([d]) => d <= to && d > shiftISO(to, -size)).map(([, t]) => t.kcal);
    return { to, kcal: list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0 };
  });
  const max = Math.max(zone ? zone.high * 1.1 : 0, ...bars.map((b) => b.kcal));
  const few = trendDays === 7;
  el.innerHTML = `${pick}
    <div class="food-card">
      <div class="fd-sum hero">
        <div class="fd-top"><span>Promedio al día</span></div>
        <p class="fd-big"><b>${fmtInt(avg.kcal)}</b> kcal</p>
        ${goal ? kcalTrackHtml(Math.round(avg.kcal), goal, zone) : ''}
        <p class="fd-foot"><span>Anotaste ${sums.size} de ${trendDays} días</span>${goal ? `<span class="z">Ideal ${fmtInt(zone.low)} a ${fmtInt(zone.high)}</span>` : ''}</p>
      </div>
      ${macroPlatesHtml(avg, goal)}
      ${fiberHtml(avg)}
      <section class="pb" aria-label="Calorías ${size > 1 ? 'por semana' : 'por día'}">${blockHead(size > 1 ? 'Calorías por semana' : 'Calorías por día', '')}
        <div class="ft-bars${few ? ' few' : ''}" style="--cols:${cols}">
          ${zone ? `<u style="bottom:${(zone.low / max) * 100}%;height:${((zone.high - zone.low) / max) * 100}%"></u>` : ''}
          ${bars.map((b) => `<i><em style="height:${b.kcal ? Math.max(2, (b.kcal / max) * 100) : 0}%"></em></i>`).join('')}
        </div>
        ${few ? `<div class="ft-days">${bars.map((b) => `<span><b>${b.kcal ? fmtInt(b.kcal) : ''}</b>${DAY_LETTERS[(parseISODate(b.to).getDay() + 6) % 7]}</span>`).join('')}</div>`
    : `<p class="ft-ends"><span>${formatDateShort(from)}</span><span>${size > 1 ? 'Esta semana' : 'Ayer'}</span></p>`}
        ${zone ? '<p class="caption">La franja es tu zona ideal.</p>' : ''}
      </section>
    </div>`;
}

function setFoodDate(iso) {
  const max = shiftISO(todayISO(), FOOD_AHEAD);
  const next = iso > max ? max : iso;
  const was = viewDate();
  foodDate = next === todayISO() ? '' : next;
  haptic('tick');
  renderFood();
  const dir = Math.sign(next.localeCompare(was));
  if (dir) for (const id of ['foodDay', 'foodMeals']) slideIn(document.getElementById(id), dir);
}

// --- Una comida del día ---

let mealSheet = '';          // comida abierta en la hoja

function openMealSheet(meal) {
  mealSheet = meal;
  renderMealSheet();
  openOverlay('sheetMeal');
}

/** La hora sale de lo primero que anotaste, si fue ese mismo día. */
function mealTime(list, iso) {
  const first = Math.min(...list.map((e) => e.createdAt || Infinity));
  return Number.isFinite(first) && localISOFromTs(first) === iso ? `. Desde las ${clockText(first)}` : '';
}

function renderMealSheet() {
  const meal = mealSheet;
  const iso = viewDate();
  const list = dayEntries(iso, meal);
  const t = sumEntries(list);
  const day = foodDayTitle(iso);
  document.getElementById('mealTitle').textContent = iso === todayISO() ? mealName(meal) : `${mealName(meal)}, ${day.toLowerCase()}`;
  const rows = list.map((e) => `
      <button type="button" class="fe" data-entry="${escapeHtml(e.id)}">
        <span class="fe-left"><span class="fe-name">${escapeHtml(e.name)}</span>
        <span class="fe-sub">${escapeHtml([e.brand, amountText(e)].filter(Boolean).join(', '))}</span></span>
        <span class="fe-right"><b>${fmtInt(e.kcal)}</b><small>${fmtInt(e.p)} g proteína</small></span>
      </button>`).join('');
  document.getElementById('mealBody').innerHTML = list.length ? `
    <p class="ml-total"><b>${fmtInt(t.kcal)}</b> kcal, <b>${fmtInt(t.p)}</b> g de proteínas, ${fmtInt(t.c)} de carbohidratos y ${fmtInt(t.f)} de grasas${mealTime(list, iso)}</p>
    <div class="fm-list">${rows}</div>
    <div class="stack">
      <button type="button" class="btn btn-primary btn-full" data-add-meal="${meal}">Agregar alimento</button>
      <button type="button" class="btn btn-secondary btn-full" data-meal-save>Guardar como plato</button>
    </div>` : `
    <div class="stack">
      <button type="button" class="btn btn-primary btn-full" data-add-meal="${meal}">Agregar alimento</button>
    </div>`;
}

async function emptyMeal(meal) {
  const list = dayEntries(viewDate(), meal);
  await removeEntries(list.map((e) => e.id));
  refreshFood();
  showToast(`${mealName(meal)} vacío`, 'error', async () => {
    await addEntries(list);
    refreshFood();
  });
}

/** Toques dentro de la tarjeta de comidas y de la hoja de una comida. */
function onMealClick(e) {
  const pick = (attr) => e.target.closest(`[data-${attr}]`);
  const add = pick('add-meal');
  const menu = pick('menu');
  const entry = pick('entry');
  const meal = pick('meal');
  if (add) openFoodPicker(add.dataset.addMeal);
  else if (menu) openMealMenu(menu.dataset.menu);
  else if (entry) {
    const rec = foodLog.find((x) => x.id === entry.dataset.entry);
    if (!rec) return;
    fp = null;
    openFoodDetail((rec.foodId && findFood(rec.foodId)) || foodFromEntry(rec), rec);
  } else if (pick('meal-save')) saveMealAsFood(mealSheet);
  else if (meal) openMealSheet(meal.dataset.meal);
}

function saveMealAsFood(meal) {
  const t = sumEntries(dayEntries(viewDate(), meal));
  openFoodForm({ basis: 'porcion', values: { kcal: t.kcal, p: round1(t.p), c: round1(t.c), f: round1(t.f), fib: t.noFib ? null : round1(t.fib) } });
}

// =====================================================================
// BUSCADOR
// =====================================================================

function recentFoods(meal, limit = 8) {
  const since = shiftISO(todayISO(), -45);
  const sorted = foodLog.filter((e) => e.foodId && e.fecha >= since).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const seen = new Set();
  const out = [];
  // Primero lo que sueles comer en esta comida, después el resto
  for (const list of [sorted.filter((e) => e.meal === meal), sorted]) {
    for (const e of list) {
      if (out.length >= limit) return out;
      if (seen.has(e.foodId)) continue;
      const food = findFood(e.foodId);
      if (!food) continue;
      seen.add(e.foodId);
      out.push(food);
    }
  }
  return out;
}

function foodUseCount() {
  const n = new Map();
  for (const e of foodLog) if (e.foodId) n.set(e.foodId, (n.get(e.foodId) || 0) + 1);
  return n;
}

function foodTag(food) {
  if (food.source === 'a') return '<i class="ftag" title="Valor aproximado">aprox.</i>';
  return '';
}

function foodRowHtml(food, { brand = true, tag = true } = {}) {
  const a = defaultAmount(food);
  const n = nutrientsFor(food, a.amount);
  const id = escapeHtml(food.id);
  const times = fp.added.filter((e) => e.foodId === food.id).length;
  return `<div class="fp-item">
    <button type="button" class="fp-main" data-food="${id}">
      <span class="fp-name">${escapeHtml(food.name)}${tag ? foodTag(food) : ''}</span>
      <span class="fp-sub">${escapeHtml([brand ? food.brand : '', amountText({ unit: food.unit, ...a })].filter(Boolean).join(', '))}</span>
    </button>
    <span class="fp-num"><b>${fmtInt(n.kcal)}</b><small>${fmtInt(n.p)} g proteína</small></span>
    <button type="button" class="picker-add${times ? ' added' : ''}" data-quick="${id}" aria-label="Agregar ${escapeHtml(food.name)}">${times ? (times > 1 ? times : '✓') : '+'}</button>
  </div>`;
}

const foodRows = (foods, show) => foods.map((x) => foodRowHtml(x, show)).join('');
const foodGroupHtml = (title, foods, show) => (foods.length ? `<p class="list-heading picker-group">${escapeHtml(title)}</p>${foodRows(foods, show)}` : '');

/** Una categoría completa, con un título por tipo de alimento o por marca. */
function groupedFoodsHtml(foods) {
  const groups = new Map();
  for (const x of foods) {
    const title = x.group || '';
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(x);
  }
  if (groups.size < 2) return foodRows(foods);
  // Lo que vale para toda la lista se dice una vez arriba y no en cada fila
  const approx = foods.filter((x) => x.source === 'a').length > foods.length / 2 && foods.every((x) => !x.brand);
  const note = approx ? '<p class="fp-note">Valores aproximados: cambian según la receta y el tamaño.</p>' : '';
  return note + [...groups].map(([title, list]) => foodGroupHtml(title, list, { brand: list[0].brand !== title, tag: !approx })).join('');
}

const FOOD_FILTERS = () => [
  { id: 'todos', name: 'Todos' },
  { id: 'favoritos', name: 'Favoritos' },
  { id: 'mios', name: 'Míos' },
  ...FOODS().CATEGORIES.filter((c) => fp && c.id === fp.filter)
];

/** Las categorías van en bloques dentro de Todos; al entrar a una, aparece como filtro arriba. */
function renderFoodFilters() {
  document.getElementById('foodFilters').innerHTML = FOOD_FILTERS().map((f) => `<button type="button" class="filter-chip${f.id === fp.filter ? ' active' : ''}" data-food-filter="${f.id}">${f.name}</button>`).join('');
  document.getElementById('foodSearch').placeholder = fp.filter === 'todos' ? `Busca entre ${fmtInt(FOODS().BASE.length + FOODS().products().length)} alimentos` : `Buscar en ${FOODS().categoryName(fp.filter) || { favoritos: 'Favoritos', mios: 'Míos' }[fp.filter]}`;
}

function setFoodFilter(id) {
  fp.filter = id;
  renderFoodFilters();
  renderFoodPicker();
  document.querySelector('#sheetFoodPicker .sheet-panel').scrollTop = 0;
}

/** Atrás desde una categoría vuelve a la lista de categorías. */
function foodPickerBack() {
  if (!fp || !FOODS().categoryName(fp.filter)) return false;
  document.getElementById('foodSearch').value = '';
  setFoodFilter('todos');
  return true;
}

function foodCategoriesHtml() {
  const n = new Map();
  for (const x of allFoods()) n.set(x.cat, (n.get(x.cat) || 0) + 1);
  return `<p class="list-heading picker-group">Categorías</p><div class="cat-grid">${FOODS().CATEGORIES.filter((c) => n.get(c.id)).map((c, i) => `<button type="button" class="cat-block" style="--tint:${CAT_TINTS[i % CAT_TINTS.length]}" data-food-filter="${c.id}"><b>${c.name}</b><span>${fmtInt(n.get(c.id))}</span></button>`).join('')}</div>`;
}

function openFoodPicker(meal, { query = '' } = {}) {
  fp = { meal: meal || mealForNow(), fecha: viewDate(), filter: 'todos', added: [], online: null };
  document.getElementById('foodPickerTitle').textContent = `Agregar a ${mealName(fp.meal)}`;
  document.getElementById('foodSearch').value = query;
  renderFoodFilters();
  renderFoodPicker();
  openOverlay('sheetFoodPicker');
  document.querySelector('#sheetFoodPicker .sheet-panel').scrollTop = 0;
}

function renderFoodPicker() {
  if (!fp) return;
  const list = document.getElementById('foodPickerList');
  const raw = document.getElementById('foodSearch').value;
  const query = raw.trim();
  document.getElementById('btnClearFoodSearch').classList.toggle('hidden', !query);

  let pool = allFoods();
  if (fp.filter === 'favoritos') pool = pool.filter((x) => foodFavs.includes(x.id));
  else if (fp.filter === 'mios') pool = customFoods.slice().sort((a, b) => a.name.localeCompare(b.name, 'es'));
  else if (fp.filter !== 'todos') pool = pool.filter((x) => x.cat === fp.filter);

  let html = '';
  if (query) {
    const used = foodUseCount();
    const boost = (x) => (used.has(x.id) ? 1 + Math.min(2, used.get(x.id) * 0.2) : 0) + (foodFavs.includes(x.id) ? 1 : 0);
    const found = FOODS().search(pool, query, boost);
    const hits = found.slice(0, found.loose ? 15 : 60);
    const online = fp.filter === 'todos' && query.length >= 3 ? onlineHtml(query, new Set(hits.map((x) => x.id))) : '';
    const none = `<div class="empty-inline">${fp.filter === 'todos' ? `No tengo «${escapeHtml(query)}». Búscalo en internet, escanéalo o créalo con la etiqueta.` : 'Nada con ese nombre en este filtro. Prueba en Todos.'}</div>`;
    // Lo exacto va primero. Si no hay, internet queda a la vista y después lo más parecido.
    const packs = fp.filter === 'todos' ? packedHits(query, boost) : [];
    if (packs.length || (hits.length && !found.loose)) html = mixedRows(query, found.loose ? [] : hits, packs) + online;
    else html = none + online + foodGroupHtml('Parecidos', hits);
  } else if (fp.filter === 'todos') {
    const recent = recentFoods(fp.meal).slice(0, 6);
    const shown = new Set(recent.map((x) => x.id));
    html = foodGroupHtml('Recientes', recent) + foodCategoriesHtml() + foodGroupHtml('Lo más común', FOOD_STAPLES.map((id) => FOODS().find(id)).filter((x) => x && !shown.has(x.id)).slice(0, 8));
  } else {
    const empty = {
      favoritos: 'Aún no tienes favoritos. Abre un alimento y toca la estrella.',
      mios: 'Aquí quedan los alimentos que creas y los productos que escaneas.'
    }[fp.filter];
    html = pool.length ? (empty ? foodRows(pool) : groupedFoodsHtml(pool)) : `<div class="empty-inline">${empty}</div>`;
  }
  list.innerHTML = html;

  const create = document.getElementById('btnCreateFood');
  create.textContent = query ? `Crear «${query.length > 11 ? `${query.slice(0, 10).trim()}…` : query}»` : 'Crear alimento';
  renderPickerDone();
}

/** Los productos envasados que calzan, sin los que ya son tuyos. */
function packedHits(query, boost) {
  if (FOODS().fold(query).length < 2) return [];
  const mine = new Set(customFoods.map((x) => x.id));
  const found = FOODS().search(FOODS().products(), query, (x) => boost(x) + (FOODS().namesBrand(x, query) ? 1 : 0));
  return found.loose ? [] : found.filter((x) => !mine.has(x.id));
}

/** Con una marca ("pepsi") van primero los productos; con algo general ("leche"), lo genérico. */
function mixedRows(query, hits, packs) {
  if (!packs.length) return foodRows(hits);
  if (!hits.length) return foodRows(packs.slice(0, 40));
  const word = (t) => FOODS().fold(t).split(/[^a-z0-9]+/)[0].replace(/s$/, '');
  const brand = !hits.slice(0, 3).some((x) => word(x.name).startsWith(word(query)));
  return brand
    ? foodRows(packs.slice(0, 30)) + foodGroupHtml('Parecidos, sin marca', hits.slice(0, 8))
    : foodRows(hits.slice(0, 12)) + foodGroupHtml('Productos', packs.slice(0, 25)) + foodGroupHtml('Más resultados', hits.slice(12));
}

/** Productos envasados de Open Food Facts: solo se consulta cuando lo pides. */
function onlineHtml(query, shown) {
  const o = fp.online && fp.online.query === query ? fp.online : null;
  if (!o) return `<button type="button" class="off-search" data-off-search>
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/></svg>
    <b>Buscar «${escapeHtml(query)}» en internet</b><span>Productos envasados, en Open Food Facts</span></button>`;
  const head = '<p class="list-heading picker-group">Open Food Facts</p>';
  if (o.state === 'loading') return `${head}<div class="empty-inline off-loading">Buscando…</div>`;
  if (o.state === 'error') return `${head}<div class="empty-inline">${o.offline ? 'Sin internet.' : 'Open Food Facts no respondió.'} <button type="button" class="btn-text small" data-off-search>Reintentar</button></div>`;
  const foods = o.foods.filter((x) => !shown.has(x.id));
  return head + (foods.length ? foodRows(foods) : '<div class="empty-inline">No hay productos con ese nombre. Prueba con la marca, o crea el alimento.</div>');
}

async function searchFoodOnline() {
  const query = document.getElementById('foodSearch').value.trim();
  const mine = { query, state: 'loading', foods: [] };
  fp.online = mine;
  renderFoodPicker();
  try {
    if (navigator.onLine === false) throw new Error('offline');
    mine.foods = await searchOff(query);
    mine.state = 'done';
  } catch (err) {
    console.warn('Búsqueda en internet:', err);
    mine.state = 'error';
    mine.offline = navigator.onLine === false;
  }
  if (fp && fp.online === mine) renderFoodPicker();
}

function renderPickerDone() {
  const n = fp.added.length;
  const foot = document.getElementById('foodPickerFoot');
  foot.classList.toggle('hidden', n === 0);
  document.getElementById('btnFoodPickerDone').textContent = `Listo, ${n} ${n === 1 ? 'alimento' : 'alimentos'} (${fmtInt(sumEntries(fp.added).kcal)} kcal)`;
}

/** Después de agregar, el buscador queda abierto para sumar el resto de la comida. */
async function addToMeal(entry, food = null) {
  await rememberFood(food);
  await addEntries([entry]);
  haptic('success');
  if (fp) fp.added.push(entry);
  refreshFood();
  if (fp) renderFoodPicker();
  showToast(`${entry.name}: ${amountText(entry)}`, 'success', async () => {
    await removeEntries([entry.id]);
    if (fp) {
      fp.added = fp.added.filter((e) => e.id !== entry.id);
      renderFoodPicker();
    }
    refreshFood();
  });
}

function quickAddFood(id) {
  const food = findFood(id);
  if (!food) return;
  addToMeal(makeEntry(food, { fecha: fp.fecha, meal: fp.meal, ...defaultAmount(food) }), food);
}

// =====================================================================
// DETALLE: CANTIDAD Y COMIDA
// =====================================================================

function openFoodDetail(food, entry = null) {
  const a = entry ? { portion: entry.portion, qty: entry.qty, weighed: entry.weighed, amount: entry.amount } : defaultAmount(food);
  // Si el alimento ya no está, no hay con qué convertir: se muestran los gramos que se guardaron
  if (a.weighed && !food.cook) Object.assign(a, { qty: a.amount, weighed: '' });
  const portions = food.portions.slice();
  let idx = -1;
  if (a.portion) {
    idx = portions.findIndex((x) => x.label === a.portion.label && x.g === a.portion.g);
    if (idx === -1) {
      portions.unshift(a.portion);
      idx = 0;
    }
  }
  fd = { food, entry, meal: entry ? entry.meal : fp ? fp.meal : mealForNow(), fecha: entry ? entry.fecha : fp ? fp.fecha : viewDate(), portions, idx, qty: a.qty, how: a.weighed || (food.cook ? food.cook.own : '') };

  document.getElementById('foodDetailTitle').textContent = food.name;
  document.getElementById('foodDetailBrand').textContent = [food.brand, sourceText(food)].filter(Boolean).join('. ');
  const warn = document.getElementById('foodDetailWarn');
  warn.textContent = food.doubtful ? 'Las calorías no calzan con los macros. Compáralas con la etiqueta antes de guardar.' : '';
  warn.classList.toggle('hidden', !food.doubtful);
  const fav = document.getElementById('btnFoodFav');
  fav.classList.toggle('hidden', Boolean(food.orphan) || !food.id);
  syncFavButton();
  showFoodQty(Boolean(entry));
  document.getElementById('foodDetailMeals').innerHTML = MEALS.map((m) => `<button type="button" class="chip-btn" data-detail-meal="${m.id}">${m.name}</button>`).join('');
  document.getElementById('btnFoodRemove').classList.toggle('hidden', !entry);
  const edit = document.getElementById('btnFoodEdit');
  edit.classList.toggle('hidden', food.source !== 'off' && !customFoods.some((x) => x.id === food.id));
  edit.textContent = food.source === 'off' ? 'Corregir con la etiqueta' : 'Editar este alimento';
  renderFoodPortions();
  syncFoodDetail();
  openOverlay('sheetFoodDetail');
}

function sourceText(food) {
  if (food.source === 'u') return 'Valores de la tabla del USDA';
  if (food.source === 'a') return 'Valor aproximado: cambia según la receta';
  if (food.source === 'm') return 'Valores publicados por la marca';
  if (food.source === 'off') return 'Datos de Open Food Facts, subidos por usuarios: compáralos con la etiqueta';
  if (food.source === 'propio') return 'Creado por ti';
  return '';
}

function renderFoodPortions() {
  const wrap = document.getElementById('foodPortions');
  const chips = fd.portions.map((p, i) => `<button type="button" class="chip-btn${i === fd.idx ? ' active' : ''}" data-portion="${i}">${escapeHtml(p.label)}${fd.food.unit === 'u' ? '' : ` <small>${formatKg(p.g)} ${fd.food.unit}</small>`}</button>`);
  if (fd.food.unit !== 'u') chips.push(`<button type="button" class="chip-btn${fd.idx === -1 ? ' active' : ''}" data-portion="-1">${fd.food.unit === 'ml' ? 'Mililitros' : 'Gramos'}</button>`);
  wrap.innerHTML = chips.join('');
  document.getElementById('foodQtyUnit').textContent = fd.idx === -1 ? (fd.food.unit === 'u' ? 'unidades' : fd.food.unit) : fd.portions[fd.idx].label;
}

function detailAmount() {
  return fd.idx === -1 ? fromWeighed(fd.food, fd.qty, fd.how) : fd.qty * fd.portions[fd.idx].g;
}

/** Crudo o cocido: lo que ya se escribió se respeta; una cantidad propuesta se pasa a su equivalente. */
function setWeighed(how) {
  if (how === fd.how) return;
  const typed = fd.own && fd.idx === -1;
  const amount = detailAmount();
  if (!typed && amount > 0) fd.qty = Math.round(how === fd.food.cook.own ? amount : amount / fromWeighed(fd.food, 1, how));
  fd.idx = -1;
  fd.how = how;
  showFoodQty(typed);
  haptic('tick');
  renderFoodPortions();
  syncFoodDetail();
}

function syncWeighed(amount, ok) {
  const { cook } = fd.food;
  const box = document.getElementById('foodWeighed');
  box.classList.toggle('hidden', !cook);
  if (!cook) return;
  box.querySelectorAll('[data-weighed]').forEach((b) => {
    b.classList.toggle('active', b.dataset.weighed === fd.how);
    b.setAttribute('aria-pressed', b.dataset.weighed === fd.how ? 'true' : 'false');
  });
  const text = document.getElementById('foodWeighedText');
  const other = fd.how !== cook.own;
  text.classList.toggle('hidden', !other || !ok);
  if (other && ok) text.textContent = `${formatKg(round1(fd.qty))} g ${WEIGHED[fd.how]} equivalen a unos ${fmtInt(amount)} g ${WEIGHED[cook.own]}.`;
}

function syncFoodDetail() {
  const amount = detailAmount();
  const ok = Number.isFinite(amount) && amount > 0 && amount <= MAX_AMOUNT[fd.food.unit];
  const n = ok ? nutrientsFor(fd.food, amount) : { kcal: 0, p: 0, c: 0, f: 0, fib: hasFib(fd.food) ? 0 : null };
  syncWeighed(amount, ok);
  document.getElementById('foodDetailNums').innerHTML = `
    <div class="fdn-main"><b>${fmtInt(n.kcal)}</b><span>kcal</span></div>
    <p class="mc-macros">${MACROS.map(([cls, name, k]) => `<span class="${cls}"><i><b>${fmt1(n[k])}</b>${name}</i></span>`).join('')}</p>
    <p class="fdn-fib">Fibra <b>${n.fib === null ? 'sin dato' : `${fmt1(n.fib)} g`}</b></p>`;
  document.querySelectorAll('[data-detail-meal]').forEach((b) => b.classList.toggle('active', b.dataset.detailMeal === fd.meal));
  const save = document.getElementById('btnFoodSave');
  save.disabled = !ok;
  save.textContent = fd.entry ? 'Guardar cambios' : `Agregar a ${mealName(fd.meal)}`;
}

/**
 * La cantidad propuesta va en gris: se puede escribir encima, cambiarla con los botones o aceptarla tal cual.
 * Al tocarla queda de fondo (placeholder) y, si no escribes nada, sigue valiendo.
 */
function showFoodQty(own) {
  const el = document.getElementById('foodQty');
  const text = formatKg(fd.qty);
  fd.base = fd.qty;
  fd.own = own;
  el.placeholder = text;
  el.value = document.activeElement === el && !own ? '' : text;
  el.classList.toggle('ghost', !own);
}

/**
 * Gramos y mililitros: de a 1 o de a 5. Porciones: de a media, y con ±5 pasa a gramos y sigue desde ahí.
 * Lo que solo se cuenta por porción (sin gramos) va de a media o de a 5.
 */
function stepFoodQty(delta) {
  let cur = Number.isFinite(fd.qty) ? fd.qty : fd.base || 0;
  const units = fd.food.unit === 'u';
  const by5 = Math.abs(delta) === 5;
  if (by5 && !units && fd.idx !== -1) {
    cur = Math.round(cur * fd.portions[fd.idx].g);
    fd.idx = -1;
    renderFoodPortions();
  }
  const fine = !by5 && (units || fd.idx !== -1);
  fd.qty = Math.max(units || fine ? 0.5 : 1, roundClean(cur + (fine ? delta * 0.5 : delta)));
  showFoodQty(true);
  haptic('tick');
  syncFoodDetail();
}

function pickPortion(i) {
  if (i === fd.idx) return;
  // De porción a gramos se conserva la cantidad; de gramos a porción se parte de 1
  fd.qty = i === -1 ? round1(Number.isFinite(detailAmount()) ? detailAmount() : 100) : 1;
  fd.idx = i;
  if (fd.food.cook) fd.how = fd.food.cook.own;
  showFoodQty(false);
  haptic('tick');
  renderFoodPortions();
  syncFoodDetail();
}

async function saveFoodDetail() {
  const amount = detailAmount();
  const { food, entry, meal, fecha } = fd;
  const portion = fd.idx === -1 ? null : fd.portions[fd.idx];
  const next = makeEntry(food, { fecha, meal, amount: roundClean(amount), portion, qty: fd.qty, weighed: !portion && food.cook && fd.how !== food.cook.own ? fd.how : '' }, entry || {});
  if (!entry) {
    closeOverlay('sheetFoodDetail');
    await addToMeal(next, food);
    return;
  }
  foodLog = foodLog.map((e) => (e.id === entry.id ? next : e));
  await window.WTDB.putFood(next, foodLog);
  closeOverlay('sheetFoodDetail');
  haptic('success');
  showToast('Cambios guardados');
  refreshFood();
}

async function removeFromDetail() {
  const e = fd.entry;
  closeOverlay('sheetFoodDetail');
  await removeEntries([e.id]);
  haptic('warning');
  refreshFood();
  showToast(`${e.name} fuera del diario`, 'error', async () => {
    await addEntries([e]);
    refreshFood();
  });
}

function syncFavButton() {
  const on = foodFavs.includes(fd.food.id);
  const b = document.getElementById('btnFoodFav');
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.setAttribute('aria-label', on ? 'Quitar de favoritos' : 'Agregar a favoritos');
}

async function toggleFoodFav() {
  const { food } = fd;
  const { id } = food;
  foodFavs = foodFavs.includes(id) ? foodFavs.filter((x) => x !== id) : foodFavs.concat(id);
  haptic('light');
  syncFavButton();
  if (foodFavs.includes(id)) await rememberFood(food);
  await window.WTDB.setSetting('food_favs', foodFavs);
  if (fp) renderFoodPicker();
}

// =====================================================================
// ALIMENTOS PROPIOS
// =====================================================================

const saveCustomFoods = () => window.WTDB.setSetting('food_custom', customFoods);

const FOOD_BASES = {
  g: { chip: 'Por 100 g', portionLabel: 'Una porción pesa (g)', ph: 'Opcional' },
  ml: { chip: 'Por 100 ml', portionLabel: 'Una porción trae (ml)', ph: 'Opcional' },
  porcion: { chip: 'Por porción', portionLabel: 'La porción pesa (g)', ph: 'Opcional' }
};

/** values: { kcal, p, c, f, fib } en la base elegida. Con `food` se edita uno existente. */
function openFoodForm({ food = null, name = '', brand = '', basis = 'g', values = null, portionG = '', barcode = '', note = '', onSaved = null } = {}) {
  ff = { food, barcode: food ? food.barcode : barcode, basis, onSaved };
  let v = values || {};
  let grams = portionG;
  if (food) {
    ff.basis = food.unit === 'u' ? 'porcion' : food.unit;
    v = food;
    const por = food.unit !== 'u' && food.portions.find((x) => x.label === 'porción');
    grams = por ? por.g : '';
  }
  const set = (id, val) => { document.getElementById(id).value = val === '' || val === undefined || val === null ? '' : typeof val === 'number' ? formatKg(val) : val; };
  document.getElementById('foodFormTitle').textContent = food ? 'Editar alimento' : 'Crear alimento';
  document.getElementById('foodFormNote').textContent = note;
  document.getElementById('foodFormNote').classList.toggle('hidden', !note);
  set('foodFormName', food ? food.name : name);
  set('foodFormBrand', food ? food.brand : brand);
  set('foodFormKcal', v.kcal);
  set('foodFormP', v.p);
  set('foodFormC', v.c);
  set('foodFormF', v.f);
  set('foodFormFib', v.fib);
  set('foodFormGrams', grams);
  document.getElementById('btnDeleteFood').classList.toggle('hidden', !food || !customFoods.some((x) => x.id === food.id));
  document.getElementById('btnSaveFood').textContent = food ? 'Guardar cambios' : fp || barcode ? 'Crear y elegir cantidad' : 'Crear alimento';
  resetLabel();
  syncFoodForm();
  openOverlay('sheetFoodForm');
}

function readFoodForm() {
  const num = (id) => {
    const raw = document.getElementById(id).value.trim();
    return raw === '' ? null : parseNumberFlexible(raw);
  };
  return {
    name: document.getElementById('foodFormName').value.trim(),
    brand: document.getElementById('foodFormBrand').value.trim(),
    kcal: num('foodFormKcal'),
    p: num('foodFormP'),
    c: num('foodFormC'),
    f: num('foodFormF'),
    fib: num('foodFormFib'),
    grams: num('foodFormGrams')
  };
}

function syncFoodForm() {
  const b = FOOD_BASES[ff.basis];
  document.querySelectorAll('[data-food-basis]').forEach((x) => x.classList.toggle('active', x.dataset.foodBasis === ff.basis));
  document.getElementById('foodFormGramsLabel').textContent = b.portionLabel;
  // Aviso suave si la energía no calza con los macros: casi siempre es un número mal copiado
  const v = readFoodForm();
  const est = 4 * (v.p || 0) + 4 * (v.c || 0) + 9 * (v.f || 0);
  const hint = document.getElementById('foodFormHint');
  let txt = '';
  if (v.kcal === null && est > 0) txt = `Con esos macros serían unas ${fmtInt(est)} kcal. Si dejas las calorías en blanco uso ese valor.`;
  else if (v.kcal > 0 && v.p !== null && v.c !== null && v.f !== null && Math.abs(est - v.kcal) > Math.max(40, v.kcal * 0.25)) {
    txt = `Revisa la etiqueta: con esos macros serían unas ${fmtInt(est)} kcal.`;
  }
  hint.textContent = txt;
  hint.classList.toggle('hidden', !txt);
}

function validateFoodForm() {
  const v = readFoodForm();
  if (!v.name) return { error: 'Ponle un nombre al alimento' };
  for (const [k, label] of [['kcal', 'las calorías'], ['p', 'la proteína'], ['c', 'los carbohidratos'], ['f', 'las grasas'], ['fib', 'la fibra'], ['grams', 'el peso de la porción']]) {
    if (v[k] !== null && (!Number.isFinite(v[k]) || v[k] < 0)) return { error: `Revisa ${label}` };
  }
  const p = v.p || 0;
  const c = v.c || 0;
  const f = v.f || 0;
  const kcal = v.kcal === null ? Math.round(4 * p + 4 * c + 9 * f) : v.kcal;
  if (v.kcal === null && !(p || c || f)) return { error: 'Anota al menos las calorías' };
  const per100 = ff.basis !== 'porcion';
  if (per100 && kcal > 905) return { error: 'Ningún alimento pasa de 900 kcal por 100 g. Revisa si es por porción' };
  if (per100 && v.fib > 100) return { error: 'Revisa la fibra' };
  if (per100 && p + c + f > 106) return { error: 'Los macros suman más de 100 g. Revisa los números' };
  if (!per100 && kcal > 6000) return { error: 'Revisa las calorías de la porción' };
  if (v.grams !== null && (v.grams <= 0 || v.grams > 5000)) return { error: 'Revisa el peso de la porción' };

  const base = { name: v.name, brand: v.brand };
  if (per100) {
    return { value: { ...base, unit: ff.basis, kcal, p, c, f, fib: v.fib, portions: v.grams ? [{ label: 'porción', g: v.grams }] : [] } };
  }
  if (v.grams) {
    // Con el peso de la porción queda por 100 g y se puede anotar también en gramos
    const k = 100 / v.grams;
    return { value: { ...base, unit: 'g', kcal: kcal * k, p: p * k, c: c * k, f: f * k, fib: v.fib === null ? null : v.fib * k, portions: [{ label: 'porción', g: v.grams }] } };
  }
  return { value: { ...base, unit: 'u', kcal, p, c, f, fib: v.fib, portions: [{ label: 'porción', g: 1 }] } };
}

async function saveFoodForm() {
  const res = validateFoodForm();
  if (res.error) {
    haptic('error');
    showToast(res.error, 'error');
    return;
  }
  const prev = ff.food;
  const food = normalizeFood({
    ...res.value,
    id: prev ? prev.id : `c:${uid()}`,
    source: prev && prev.source !== 'off' ? prev.source : 'propio',
    barcode: ff.barcode,
    createdAt: prev ? prev.createdAt : Date.now()
  });
  // Un producto de internet corregido todavía no está en la lista: se agrega
  customFoods = customFoods.some((x) => x.id === food.id) ? customFoods.map((x) => (x.id === food.id ? food : x)) : customFoods.concat(food);
  offFoods.delete(food.id);
  await saveCustomFoods();
  haptic('success');
  const { onSaved } = ff;
  closeOverlay('sheetFoodForm');
  // Corregido desde el escáner: vuelve a la cantidad con los datos nuevos
  const fromNet = Boolean(prev && prev.source === 'off' && fd && !fd.entry && fd.food.id === prev.id);
  if (prev && fd && fd.food.id === prev.id) closeOverlay('sheetFoodDetail');
  if (fp) renderFoodPicker();
  refreshFood();
  if (onSaved) onSaved(food);
  else if ((!prev && (fp || food.barcode)) || fromNet) openFoodDetail(food);
  else showToast(prev ? 'Alimento actualizado' : `${food.name} guardado en Míos`);
}

async function deleteCustomFood() {
  const food = ff.food;
  const before = customFoods;
  const favBefore = foodFavs;
  customFoods = customFoods.filter((x) => x.id !== food.id);
  foodFavs = foodFavs.filter((x) => x !== food.id);
  await saveCustomFoods();
  await window.WTDB.setSetting('food_favs', foodFavs);
  closeOverlay('sheetFoodForm');
  closeOverlay('sheetFoodDetail');
  if (fp) renderFoodPicker();
  haptic('warning');
  showToast(`${food.name} eliminado. Tu diario no cambia`, 'error', async () => {
    customFoods = before;
    foodFavs = favBefore;
    await saveCustomFoods();
    await window.WTDB.setSetting('food_favs', foodFavs);
    if (fp) renderFoodPicker();
  });
}

// --- Solo calorías ---

function openQuickKcal() {
  ['quickKcalName', 'quickKcalValue', 'quickKcalP'].forEach((id) => { document.getElementById(id).value = ''; });
  document.getElementById('btnSaveQuickKcal').textContent = `Agregar a ${mealName(fp.meal)}`;
  openOverlay('sheetQuickKcal');
}

async function saveQuickKcal() {
  const kcal = parseNumberFlexible(document.getElementById('quickKcalValue').value);
  const rawP = document.getElementById('quickKcalP').value.trim();
  const p = rawP === '' ? 0 : parseNumberFlexible(rawP);
  if (!Number.isFinite(kcal) || kcal <= 0 || kcal > 6000) return showToast('Anota las calorías', 'error');
  if (!Number.isFinite(p) || p < 0 || p > 400) return showToast('Revisa la proteína', 'error');
  const name = document.getElementById('quickKcalName').value.trim() || 'Calorías sin detalle';
  const food = { id: '', name, brand: '', kcal, p, c: 0, f: 0, unit: 'u', basis: 1, portions: [{ label: 'porción', g: 1 }] };
  closeOverlay('sheetQuickKcal');
  await addToMeal(makeEntry(food, { fecha: fp.fecha, meal: fp.meal, amount: 1, portion: food.portions[0], qty: 1 }));
}

// =====================================================================
// META: HOJA
// =====================================================================

function openFoodGoal() {
  goalDraft = normalizeGoal(foodGoal || { trainDays: weekGoal });
  goalDraft.targetSet = Boolean(foodGoal) && !goalDraft.reached;
  if (goalDraft.reached) goalDraft.objective = 'mantener';
  goalDraft.me = {
    sex: profile.sex || '', age: currentAge() || 0, cm: profile.heightCm || 0,
    bw: currentBodyweight() || 0, ...fatData(goalDraft)
  };
  goalEdit = !foodGoal || !goalInputs(goalDraft);
  renderFoodGoal();
  openOverlay('sheetFoodGoal');
  document.querySelector('#sheetFoodGoal .sheet-panel').scrollTop = 0;
}

/** Peso siempre a mano; el resto de los datos se abre con "Cambiar". */
function goalMeHtml() {
  const m = goalDraft.me;
  const weight = `<div class="goal-row"><label for="goalWeight">Peso actual</label>
    <div class="goal-ctl"><button type="button" class="wk-step" data-goal-weight="-0.5" aria-label="Medio kilo menos">−</button><b><input id="goalWeight" type="text" inputmode="decimal" placeholder="75" value="${m.bw ? formatKg(m.bw) : ''}"><small> kg</small></b><button type="button" class="wk-step" data-goal-weight="0.5" aria-label="Medio kilo más">+</button></div></div>`;
  if (!goalEdit) {
    const daily = DAILY.find((a) => a.id === goalDraft.daily);
    return `${weight}
    <div class="goal-me">
      <p>${m.sex === 'female' ? 'Mujer' : 'Hombre'}, ${m.age} años, ${m.cm} cm${m.fat ? `, ${formatKg(m.fat)} % de grasa` : ''}.<br>
      ${daily.name}, ${goalDraft.trainDays ? `${goalDraft.trainDays} ${goalDraft.trainDays === 1 ? 'entreno' : 'entrenos'} de ${goalDraft.trainMin} min` : 'sin entrenar'}.</p>
      <button type="button" class="btn-text small" data-goal-edit>Cambiar</button>
    </div>`;
  }
  return `${weight}
    <div class="stack goal-form">
      <div class="segmented slim" role="group" aria-label="Sexo">
        <button class="seg-btn${m.sex === 'male' ? ' active' : ''}" type="button" data-goal-sex="male">Hombre</button>
        <button class="seg-btn${m.sex === 'female' ? ' active' : ''}" type="button" data-goal-sex="female">Mujer</button>
      </div>
      <div class="goal-3">
        <div class="field"><label for="goalAge">Edad</label><input id="goalAge" type="number" inputmode="numeric" placeholder="28" value="${m.age || ''}"></div>
        <div class="field"><label for="goalHeight">Estatura (cm)</label><input id="goalHeight" type="number" inputmode="numeric" placeholder="175" value="${m.cm || ''}"></div>
        <div class="field"><label for="goalFat">Grasa (%)</label><input id="goalFat" type="text" inputmode="decimal" placeholder="Opcional" value="${m.fat ? formatKg(m.fat) : ''}"></div>
      </div>
      <p class="form-label">Tu día, sin contar el entreno</p>
      <div class="goal-activity">
        ${DAILY.map((a) => `<button type="button" class="goal-act${a.id === goalDraft.daily ? ' on' : ''}" data-goal-daily="${a.id}"><b>${a.name}</b><span>${a.desc}</span></button>`).join('')}
      </div>
      <p class="form-label">Entrenamiento</p>
      <div class="goal-result">
        <div class="goal-row"><span>Días por semana</span>
          <div class="goal-ctl"><button type="button" class="wk-step" data-goal-days="-1" aria-label="Un día menos">−</button><b id="goalDays">${goalDraft.trainDays}</b><button type="button" class="wk-step" data-goal-days="1" aria-label="Un día más">+</button></div></div>
        <div class="goal-row"><span>Duración</span>
          <div class="goal-ctl"><button type="button" class="wk-step" data-goal-min="-1" aria-label="Menos minutos">−</button><b><span id="goalMin">${goalDraft.trainMin}</span><small> min</small></b><button type="button" class="wk-step" data-goal-min="1" aria-label="Más minutos">+</button></div></div>
      </div>
    </div>`;
}

function renderFoodGoal() {
  document.getElementById('foodGoalBody').innerHTML = `
    <div id="goalMe">${goalMeHtml()}</div>
    <div id="goalPlan"></div>
    <div id="goalLive"></div>`;
  renderGoalPlan();
}

/** Objetivo, agresividad y peso meta: sus límites dependen de tus datos. */
function renderGoalPlan() {
  const box = document.getElementById('goalPlan');
  const x = goalInputs(goalDraft);
  if (!x) {
    box.innerHTML = '<p class="caption goal-block">Completa sexo, edad, estatura y peso para ver tu meta.</p>';
    document.getElementById('goalLive').innerHTML = '';
    document.getElementById('goalNow').innerHTML = '';
    return;
  }
  const blocked = cutBlocked(x);
  if (!goalDraft.targetSet) goalDraft.target = 0;
  goalDraft = fitGoal(goalDraft, x);
  const obj = goalDraft.objective;
  const blockTxt = {
    menor: 'Con menos de 18 años la app no calcula déficit. Si quieres bajar de peso, hazlo con un nutricionista.',
    peso: 'Ya estás en el límite bajo del peso saludable para tu estatura, así que la app no calcula déficit.'
  }[blocked];
  const r = obj === 'mantener' ? null : rateRange(obj, x);
  box.innerHTML = `
    <p class="form-label">Objetivo</p>
    <div class="segmented slim" role="group" aria-label="Objetivo">
      ${Object.entries(OBJECTIVES).map(([id, o]) => `<button class="seg-btn${id === obj ? ' active' : ''}" type="button" data-goal-objective="${id}"${id === 'bajar' && blocked ? ' disabled' : ''}>${o.name}</button>`).join('')}
    </div>
    ${blockTxt ? `<p class="caption goal-block">${blockTxt}</p>` : ''}
    ${r ? `<div class="rate-head"><label class="form-label" for="goalRate">Agresividad</label><b id="goalRateName"></b></div>
      <input id="goalRate" class="gslider" type="range" min="${r.min}" max="${r.max}" step="0.05" value="${goalDraft.rates[obj]}">
      <div class="rate-ends" aria-hidden="true"><span>Suave</span><span>Agresivo</span></div>
      <p class="caption" id="goalRateText"></p>
      ${x.age < 18 ? '' : `<div class="goal-row goal-target"><label for="goalTarget">Peso meta</label>
        <div class="goal-ctl"><button type="button" class="wk-step" data-goal-target="-0.5" aria-label="Medio kilo menos">−</button><b><input id="goalTarget" type="text" inputmode="decimal" value="${formatKg(goalDraft.target)}"><small> kg</small></b><button type="button" class="wk-step" data-goal-target="0.5" aria-label="Medio kilo más">+</button></div></div>
        <p class="caption target-why" id="goalTargetWhy"></p>
        <p class="caption">El peso meta cambia la fecha. Las calorías dependen de la agresividad y de tus datos.</p>`}` : ''}`;
  renderGoalLive();
}

/** Lee los campos y recalcula al tiro. Un número a medio escribir no borra el último válido. */
function readGoalMe() {
  const m = goalDraft.me;
  const take = (id, ok, set) => {
    const el = document.getElementById(id);
    if (!el) return true;
    const v = optNumber(el.value);
    const good = ok(v, el.value.trim());
    el.classList.toggle('bad', !good && el.value.trim() !== '');
    if (good) set(v);
    return good;
  };
  const bad = [];
  if (!take('goalWeight', (v) => v >= 25 && v <= 350, (v) => { m.bw = v; })) bad.push('Anota tu peso en kg');
  if (!take('goalAge', (v) => v >= 10 && v <= 100, (v) => { m.age = Math.round(v); })) bad.push('Anota tu edad, entre 10 y 100');
  if (!take('goalHeight', (v) => v >= 120 && v <= 230, (v) => { m.cm = Math.round(v); })) bad.push('Anota la estatura en centímetros');
  if (!take('goalFat', (v, raw) => raw === '' || (v >= 4 && v <= 60), (v) => { if (v !== m.fat) { m.fat = v; m.fatBw = undefined; } })) bad.push('La grasa corporal va entre 4 y 60 %');
  if (!m.sex) bad.push('Elige hombre o mujer');
  return bad;
}

function goalDataChanged() {
  readGoalMe();
  goalDraft.manual = false;
  renderGoalPlan();
}

function rateInfo(obj, rate) {
  if (obj === 'bajar') {
    if (rate <= 0.35) return ['Suave', 'Casi no se nota en el gimnasio y es fácil de sostener.'];
    if (rate <= 0.65) return ['Moderado', 'El punto medio: baja a buen ritmo cuidando la fuerza.'];
    if (rate <= 0.85) return ['Agresivo', 'Más hambre y cuesta más mantener la fuerza. Mejor por pocas semanas.'];
    return ['Muy agresivo', 'El máximo de la app. Arriesgas perder músculo: úsalo por poco tiempo.'];
  }
  if (rate <= 0.2) return ['Suave', 'Lento, con muy poca grasa.'];
  if (rate <= 0.35) return ['Moderado', 'Buen ritmo para ganar músculo con poca grasa.'];
  return ['Agresivo', 'Subes más rápido, pero buena parte será grasa.'];
}

/** Lo que cambia al mover el slider, sin volver a dibujar el slider. */
function renderGoalLive() {
  const x = goalInputs(goalDraft);
  if (!x) return;
  const s = suggestGoal(goalDraft);
  const obj = goalDraft.objective;
  if (!goalDraft.manual || !goalDraft.kcal) {
    goalDraft.kcal = s.kcal;
    goalDraft.protein = s.protein;
  }
  if (obj !== 'mantener') {
    const rate = goalDraft.rates[obj];
    const [name, text] = rateInfo(obj, rate);
    document.getElementById('goalRateName').textContent = name;
    document.getElementById('goalRateText').textContent = `${formatKg(rate)} % de tu peso por semana, unos ${formatKg(Math.round(rate * x.bw * 10) / 1000)} kg. ${text}`;
  }
  const whyBox = document.getElementById('goalTargetWhy');
  if (whyBox) whyBox.innerHTML = targetWhy(goalDraft, x);
  const diff = goalDraft.kcal - s.maintenance;
  const r = macroRanges(goalDraft.kcal, goalDraft.protein, x, goalDraft);
  const p = projectWeight(goalDraft);
  let proj = '';
  if (p) {
    const text = p.reached
      ? `<b>${formatKg(p.target)} kg</b> hacia el <b>${weeksAheadText(p.weeks)}</b>, en ${p.weeks < 1.5 ? 'una semana' : `unas ${Math.round(p.weeks)} semanas`}`
      : p.points.length < 2 ? `Con ${fmtInt(goalDraft.kcal)} kcal no ${obj === 'bajar' ? 'bajas' : 'subes'} de peso`
      : p.stuck ? `Con ${fmtInt(goalDraft.kcal)} kcal te estabilizas cerca de los <b>${formatKg(round1(p.kg))} kg</b>, sin llegar a ${formatKg(p.target)}`
        : `Llegar a ${formatKg(p.target)} kg tomaría más de 3 años a este ritmo`;
    proj = `<p class="form-label">Proyección de peso</p>
      <div class="goal-proj"><p>${text}.</p>${p.points.length > 1 ? projectionSvg(p) : ''}</div>${p.points.length > 1 ? goalStepsHtml(goalDraft, p) : ''}`;
  } else if (obj !== 'mantener') proj = '<p class="caption">Mientras creces, una proyección de peso no es confiable, así que no la muestro.</p>';
  const step = (field, delta, label) => `<button type="button" class="wk-step" data-goal-${field}="${delta}" aria-label="${label}">${delta < 0 ? '−' : '+'}</button>`;
  document.getElementById('goalNow').innerHTML = `
    <div class="gn">${step('kcal', -50, '50 kcal menos')}<p><b>${fmtInt(goalDraft.kcal)}</b><span>kcal al día</span></p>${step('kcal', 50, '50 kcal más')}</div>
    <div class="gn">${step('prot', -5, '5 g menos de proteína')}<p><b>${fmtInt(goalDraft.protein)}</b><span>g de proteína<br>Ideal ${rangeText(r.protein)}</span></p>${step('prot', 5, '5 g más de proteína')}</div>
    <p class="caption">${goalDraft.manual ? 'Fijada a mano. <button type="button" class="btn-text small" data-goal-reset>Volver a la sugerida</button>'
    : `Gastas unas ${fmtInt(s.maintenance)} kcal${Math.abs(diff) >= 10 ? `: son ${fmtInt(Math.abs(diff))} ${diff < 0 ? 'menos' : 'más'}` : ' y esta meta es para mantenerte'}`}</p>`;
  document.getElementById('goalLive').innerHTML = `
    ${proj}
    <p class="form-label">El resto del día</p>
    <p class="caption">Entre ${rangeText(r.carb)} g de carbohidratos y ${rangeText(r.fat)} g de grasas: si comes más de uno, baja el otro. De tu gasto, ${fmtInt(s.rest)} kcal son en reposo${s.train ? ` y ${fmtInt(s.train)} por entrenar` : ''}.${s.limited && !goalDraft.manual ? ' El ritmo queda algo más lento que el elegido porque la meta no baja de tu gasto en reposo.' : ''}</p>
    <p class="caption">${goalDraft.manual ? '' : 'Es una estimación. Al guardar, tu peso queda en Progreso y la meta seguirá tus próximos registros.'}</p>`;
}

/** Peso real de las últimas 8 semanas y, desde hoy, la proyección con su margen. */
function projectionSvg(p) {
  const W = 320;
  const H = 214;
  const now = parseISODate(todayISO());
  const today = now.getTime();
  const real = bodyLog.filter((e) => Number.isFinite(e.peso)).map((e) => ({ week: (parseISODate(e.fecha).getTime() - today) / 604800000, kg: e.peso }))
    .filter((e) => e.week < 0 && e.week >= -8).sort((a, b) => a.week - b.week);
  const last = p.points.at(-1);
  const x0 = Math.min(0, real.length ? real[0].week : 0);
  const start = p.points[0].kg;
  const slow = (q) => start + (q.kg - start) * 0.75;
  const quick = (q) => start + (q.kg - start) * 1.15;
  const all = [...real.map((q) => q.kg), start, last.kg, quick(last)];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const pad = Math.max(0.4, (hi - lo) * 0.06);
  const base = H - 28;
  const X = (w) => round1(38 + ((w - x0) / (last.week - x0)) * (W - 60));
  const Y = (kg) => round1(38 + ((hi + pad - kg) / (hi - lo + pad * 2)) * (base - 44));
  const line = (pts) => pts.map((q, i) => `${i ? 'L' : 'M'}${X(q.week)} ${Y(q.kg)}`).join('');
  const band = `M${p.points.map((q) => `${X(q.week)} ${Y(slow(q))}`).join('L')}L${p.points.slice().reverse().map((q) => `${X(q.week)} ${Y(quick(q))}`).join('L')}Z`;
  const area = `${line(p.points)}L${X(last.week)} ${base}L${X(0)} ${base}Z`;
  // Eje: meses si es largo, fechas si son pocas semanas
  const marks = [];
  if (last.week > 9) {
    const every = [1, 2, 3, 6, 12].find((n) => last.week / (n * 4.35) <= 5.5) || 12;
    for (let i = 1; i < 60; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const w = (d.getTime() - today) / 604800000;
      if (w > last.week) break;
      if (i % every === 0) marks.push({ w, t: MONTHS_SHORT[d.getMonth()] });
    }
  } else {
    const every = Math.max(1, Math.ceil(last.week / 4));
    for (let w = every; w <= last.week + 0.01; w += every) {
      const d = new Date(today + w * 604800000);
      marks.push({ w, t: `${d.getDate()}/${d.getMonth() + 1}` });
    }
  }
  const down = last.kg < start;
  const shown = marks.filter((m) => X(m.w) - X(0) > 34 && X(last.week) - X(m.w) > 32);
  // Cuánto pesarías en cada fecha del eje
  const kgAt = (w) => {
    const i = Math.max(1, p.points.findIndex((q) => q.week >= w));
    const [q0, q1] = [p.points[i - 1], p.points[i]];
    return q0.kg + ((q1.kg - q0.kg) * (w - q0.week)) / (q1.week - q0.week);
  };
  const stepKg = [0.5, 1, 2, 5, 10].find((n) => (hi - lo) / n <= 5) || 20;
  const lines = [];
  for (let k = Math.ceil(lo / stepKg) * stepKg; k <= hi + pad; k += stepKg) lines.push(k);
  const hex = (x, y, r, cls) => `<polygon class="${cls}" points="${Array.from({ length: 6 }, (_, i) => `${round1(x + r * Math.sin((Math.PI / 3) * i))},${round1(y - r * Math.cos((Math.PI / 3) * i))}`).join(' ')}"/>`;
  // El número sobre su punto, en una placa inclinada
  const tag = (x, y, text, cls) => {
    const w = text.length * 8.2 + 16;
    const left = round1(Math.max(2, Math.min(W - w - 2, x - w / 2)));
    const top = round1(Math.max(1, y - 38));
    return `<path class="${cls}" d="M${left + 6} ${top}h${w - 6}l-6 24h-${w - 6}Z"/><text class="pj-tag" x="${left + w / 2}" y="${top + 18}" text-anchor="middle">${text}</text>`;
  };
  return `<svg class="proj" viewBox="0 0 ${W} ${H}" role="img" aria-label="Peso proyectado: de ${formatKg(start)} a ${formatKg(round1(last.kg))} kilos">
    <defs><linearGradient id="pjFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb938" stop-opacity="0.34"/><stop offset="1" stop-color="#ffb938" stop-opacity="0.02"/></linearGradient>
    <pattern id="pjCut" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="skewX(-24)"><path d="M0 0V13" stroke="#fff" stroke-opacity="0.07" stroke-width="8"/></pattern></defs>
    <path d="${area}" fill="url(#pjFill)"/><path d="${area}" fill="url(#pjCut)"/>
    <path class="pj-band" d="${band}"/>
    ${lines.map((k) => `<path class="pj-grid" d="M32 ${Y(k)}H${W - 4}"/><text class="pj-y" x="27" y="${Y(k) + 5}" text-anchor="end">${formatKg(k)}</text>`).join('')}
    <path class="pj-axis" d="M32 ${base}H${W - 4}"/>
    ${shown.map((m) => `<path class="pj-tick" d="M${X(m.w)} ${base}v5"/><text class="pj-x" x="${X(m.w)}" y="${H - 8}" text-anchor="middle">${m.t}</text>`).join('')}
    <text class="pj-x" x="${X(0)}" y="${H - 8}" text-anchor="middle">Hoy</text>
    <path class="pj-line" d="${line(p.points)}"/>
    ${real.length && X(0) - X(real[0].week) > 14 ? `<path class="pj-real" d="${line(real.concat({ week: 0, kg: start }))}"/>` : ''}
    ${shown.map((m) => `${hex(X(m.w), Y(kgAt(m.w)), 5, 'pj-end')}${X(last.week) - X(m.w) > 50 ? `<text class="pj-v" x="${X(m.w) + 2}" y="${Y(kgAt(m.w)) + (down ? -11 : 21)}">${formatKg(round1(kgAt(m.w)))}</text>` : ''}`).join('')}
    ${hex(X(0), Y(start), 7, 'pj-now')}${hex(X(last.week), Y(last.kg), 9, 'pj-end')}
    ${tag(X(0), Y(start) + (down ? 0 : -2), `${formatKg(round1(start))} kg`, 'pj-plate')}${tag(X(last.week), Y(last.kg), `${formatKg(round1(last.kg))} kg`, 'pj-plate end')}
  </svg>`;
}

function nudgeGoal(field, delta) {
  goalDraft.manual = true;
  const floor = minKcal(goalDraft.me.sex);
  if (field === 'kcal') {
    const next = goalDraft.kcal + delta;
    if (next < floor) {
      showToast(`Menos de ${fmtInt(floor)} kcal al día no es seguro sin control profesional`, 'info');
      goalDraft.kcal = floor;
    } else goalDraft.kcal = Math.min(6000, next);
  } else {
    goalDraft.protein = Math.min(400, Math.max(30, goalDraft.protein + delta));
  }
  haptic('tick');
  renderGoalLive();
}

function setGoalTarget(kg) {
  const x = goalInputs(goalDraft);
  goalDraft.targetSet = true;
  const t = targetRange(goalDraft.objective, x);
  if (Number.isFinite(kg)) {
    if (goalDraft.objective === 'bajar' && kg < t.min) showToast(`${formatKg(t.min)} kg es lo más bajo dentro del peso saludable para tu estatura`, 'info');
    goalDraft.target = clamp(Math.round(kg * 10) / 10, t.min, t.max);
  }
  document.getElementById('goalTarget').value = formatKg(goalDraft.target);
  renderGoalLive();
}

async function saveFoodGoal() {
  const bad = readGoalMe();
  if (bad.length) {
    if (!goalEdit) { goalEdit = true; renderFoodGoal(); }
    return showToast(bad[0], 'error');
  }
  await commitGoal(goalDraft);
  closeOverlay('sheetFoodGoal');
  haptic('success');
  showToast('Meta guardada');
  refreshFood();
}

/** Guarda la meta y los datos de la persona (también desde la bienvenida). */
async function commitGoal(draft) {
  const { me, targetSet, ...goal } = draft;
  profile.sex = me.sex;
  setAge(me.age);
  profile.heightCm = me.cm;
  await saveProfile();
  await setTodayWeight(me.bw);
  await setTodayFat(me.fat);
  goal.useFat = Boolean(me.fat);
  delete goal.adjust;
  delete goal.reached;
  // Otra meta es otro comienzo; ajustar calorías o ritmo no lo mueve
  const same = foodGoal && !foodGoal.reached && foodGoal.objective === goal.objective && foodGoal.target === goal.target;
  goal.since = same ? foodGoal.since || '' : todayISO();
  foodGoal = goal;
  await window.WTDB.setSetting('food_goal', foodGoal);
}

// =====================================================================
// RESPALDO
// =====================================================================

const readFoodDays = (v) => (Number(v) >= 1 && Number(v) <= 7 ? Math.round(Number(v)) : 5);

function foodBackup() {
  return { log: foodLog, custom: customFoods, favs: foodFavs, goal: foodGoal, days: foodDays, fasting: fastingBackup() };
}

function readFoodBackup(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    log: (Array.isArray(raw.log) ? raw.log : []).map(normalizeFoodEntry).filter(Boolean),
    custom: (Array.isArray(raw.custom) ? raw.custom : []).map(normalizeFood).filter(Boolean),
    favs: (Array.isArray(raw.favs) ? raw.favs : []).map(String),
    goal: raw.goal && typeof raw.goal === 'object' ? raw.goal : null,
    days: raw.days,
    fasting: raw.fasting || null
  };
}

async function persistFoodAll() {
  await window.WTDB.replaceAllFood(foodLog);
  await saveCustomFoods();
  await window.WTDB.setSetting('food_favs', foodFavs);
  await window.WTDB.setSetting('food_goal', foodGoal);
  await window.WTDB.setSetting('food_days', foodDays);
}

async function replaceFoodData(data) {
  foodLog = data.log;
  customFoods = data.custom;
  foodFavs = data.favs;
  foodGoal = normalizeGoal(data.goal);
  foodDays = readFoodDays(data.days);
  await persistFoodAll();
  await restoreFasting(data.fasting, { merge: false });
}

/** Agrega lo que falta sin tocar lo que ya está. Devuelve cuántos registros nuevos entraron. */
async function mergeFoodData(data) {
  const ids = new Set(foodLog.map((e) => e.id));
  const nuevos = data.log.filter((e) => !ids.has(e.id));
  const foodIds = new Set(customFoods.map((x) => x.id));
  foodLog = foodLog.concat(nuevos);
  customFoods = customFoods.concat(data.custom.filter((x) => !foodIds.has(x.id)));
  foodFavs = Array.from(new Set(foodFavs.concat(data.favs)));
  if (!foodGoal) foodGoal = normalizeGoal(data.goal);
  await persistFoodAll();
  await restoreFasting(data.fasting, { merge: true });
  return nuevos.length;
}

function normalizeGoal(g) {
  if (!g || typeof g !== 'object') return null;
  const num = (v, min, max, def) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? clamp(Number(v), min, max) : def);
  const rates = g.rates || {};
  return {
    objective: OBJECTIVES[g.objective] ? g.objective : 'mantener',
    // Las metas de la v2.3 guardaban una sola "actividad" con el entreno incluido
    daily: DAILY.some((a) => a.id === g.daily) ? g.daily : OLD_ACTIVITY[g.activity] || 'sentado',
    trainDays: Math.round(num(g.trainDays, 0, 7, weekGoal)),
    trainMin: TRAIN_MINUTES.includes(Number(g.trainMin)) ? Number(g.trainMin) : 60,
    rates: {
      bajar: num(rates.bajar, OBJECTIVES.bajar.min, OBJECTIVES.bajar.max, OBJECTIVES.bajar.rate),
      ganar: num(rates.ganar, OBJECTIVES.ganar.min, OBJECTIVES.ganar.max, OBJECTIVES.ganar.rate)
    },
    target: num(g.target, 25, 350, 0),
    useFat: g.useFat !== false,
    manual: Boolean(g.manual),
    reached: Boolean(g.reached),
    since: /^\d{4}-\d\d-\d\d$/.test(g.since) ? g.since : '',
    adjust: g.adjust && Number(g.adjust.from) > 0 && Number(g.adjust.to) > 0 && Number(g.adjust.kg) > 0 && /^\d{4}-\d\d-\d\d$/.test(g.adjust.fecha)
      ? { from: Number(g.adjust.from), to: Number(g.adjust.to), kg: Number(g.adjust.kg), fecha: g.adjust.fecha, arrived: Boolean(g.adjust.arrived) } : null,
    kcal: Number(g.kcal) > 0 ? Math.round(Number(g.kcal)) : 0,
    protein: Number(g.protein) > 0 ? Math.round(Number(g.protein)) : 0
  };
}

// =====================================================================
// INICIO
// =====================================================================

function initFood(initSettings, initLog) {
  document.getElementById('foodTrend').addEventListener('click', (e) => {
    const b = e.target.closest('[data-trend]');
    if (!b) return;
    trendDays = Number(b.dataset.trend);
    haptic('tick');
    renderFoodTrend();
    growColumns(document.getElementById('foodTrend'));
    document.querySelectorAll('#foodTrend .fd-big b, #foodTrend .fd-macro b').forEach((el) => countUp(el));
  });
  foodLog = (Array.isArray(initLog) ? initLog : []).map(normalizeFoodEntry).filter(Boolean);
  customFoods = (Array.isArray(initSettings.food_custom) ? initSettings.food_custom : []).map(normalizeFood).filter(Boolean);
  foodFavs = Array.isArray(initSettings.food_favs) ? initSettings.food_favs.map(String) : [];
  foodGoal = normalizeGoal(initSettings.food_goal);
  foodLowSeen = String(initSettings.food_low_seen || '');
  foodDays = readFoodDays(initSettings.food_days);

  const el = (id) => document.getElementById(id);
  const on = (id, ev, fn) => el(id).addEventListener(ev, fn);

  // Hoy
  on('foodWeek', 'click', (e) => {
    const day = e.target.closest('[data-food-day]');
    if (day) setFoodDate(day.dataset.foodDay);
  });
  on('foodDay', 'click', (e) => {
    if (e.target.closest('[data-food-goal]')) openFoodGoal();
    else if (e.target.closest('[data-today="fast"]')) onTodayAction('fast');
  });
  on('foodLow', 'click', async (e) => {
    if (!e.target.closest('[data-low-ok]')) return;
    foodLowSeen = todayISO();
    await window.WTDB.setSetting('food_low_seen', foodLowSeen);
    renderFoodDay();
  });
  on('foodMeals', 'click', onMealClick);
  // El resumen chico aparece cuando el grande ya pasó por detrás del título
  const head = document.querySelector('.app-header');
  const sticky = document.getElementById('foodSticky');
  const day = document.getElementById('foodDay');
  const syncSticky = () => sticky.classList.toggle('on', activeTab === 'comida' && day.getBoundingClientRect().bottom < head.getBoundingClientRect().bottom);
  addEventListener('scroll', syncSticky, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(syncSticky).observe(day);
  on('mealBody', 'click', onMealClick);
  on('mealMenuList', 'click', (e) => {
    const b = e.target.closest('[data-meal-menu]');
    if (b) onMealMenu(b.dataset.mealMenu);
  });
  on('repeatMeals', 'click', (e) => {
    const b = e.target.closest('[data-repeat-from]');
    if (!b) return;
    rp.from = b.dataset.repeatFrom;
    haptic('tick');
    renderRepeat();
  });
  on('repeatList', 'click', (e) => {
    const b = e.target.closest('[data-repeat-day]');
    if (b) repeatMeal(b.dataset.repeatDay);
  });
  overlayCloseHooks.sheetMeal = () => { mealSheet = ''; };

  // Buscador
  overlayCloseHooks.sheetFoodPicker = () => { fp = null; };
  on('foodSearch', 'input', renderFoodPicker);
  // La lupa del teclado: lo baja y, si la app no lo tiene, busca en internet
  on('foodSearch', 'keydown', (e) => {
    if (e.key !== 'Enter' || !fp) return;
    e.preventDefault();
    el('foodSearch').blur();
    if (el('foodPickerList').querySelector('.empty-inline + [data-off-search]')) searchFoodOnline();
  });
  on('btnClearFoodSearch', 'click', () => {
    el('foodSearch').value = '';
    renderFoodPicker();
    el('foodSearch').focus();
  });
  on('foodFilters', 'click', (e) => {
    const b = e.target.closest('[data-food-filter]');
    if (!b) return;
    haptic('tick');
    setFoodFilter(b.dataset.foodFilter);
  });
  on('foodPickerList', 'click', (e) => {
    const quick = e.target.closest('[data-quick]');
    const row = e.target.closest('[data-food]');
    const cat = e.target.closest('[data-food-filter]');
    if (cat) {
      haptic('tick');
      setFoodFilter(cat.dataset.foodFilter);
    } else if (e.target.closest('[data-off-search]')) searchFoodOnline();
    else if (quick) quickAddFood(quick.dataset.quick);
    else if (row) {
      const food = findFood(row.dataset.food);
      if (food) openFoodDetail(food);
    }
  });
  on('btnCreateFood', 'click', () => {
    const q = el('foodSearch').value.trim();
    openFoodForm({ name: q ? q[0].toLocaleUpperCase('es') + q.slice(1) : '' });
  });
  on('btnQuickKcal', 'click', openQuickKcal);
  on('btnFoodPickerDone', 'click', () => closeOverlay('sheetFoodPicker'));

  // Detalle
  overlayCloseHooks.sheetFoodDetail = () => { fd = null; };
  on('foodPortions', 'click', (e) => {
    const b = e.target.closest('[data-portion]');
    if (b) pickPortion(Number(b.dataset.portion));
  });
  on('foodWeighed', 'click', (e) => {
    const b = e.target.closest('[data-weighed]');
    if (b) setWeighed(b.dataset.weighed);
  });
  on('foodQty', 'focus', (e) => {
    if (!fd) return;
    if (Number.isFinite(fd.qty)) fd.base = fd.qty;
    e.target.placeholder = formatKg(fd.base);
    e.target.value = '';
  });
  on('foodQty', 'input', (e) => {
    const raw = e.target.value.trim();
    fd.own = fd.own || Boolean(raw);
    fd.qty = raw ? parseNumberFlexible(raw) : fd.base;
    e.target.classList.toggle('ghost', !raw);
    syncFoodDetail();
  });
  on('foodQty', 'blur', (e) => { if (fd && !e.target.value.trim()) showFoodQty(fd.own); });
  document.querySelectorAll('[data-qty-step]').forEach((b) => b.addEventListener('click', () => stepFoodQty(Number(b.dataset.qtyStep))));
  on('btnFoodQtyMinus', 'click', () => stepFoodQty(-1));
  on('btnFoodQtyPlus', 'click', () => stepFoodQty(1));
  on('foodDetailMeals', 'click', (e) => {
    const b = e.target.closest('[data-detail-meal]');
    if (!b) return;
    fd.meal = b.dataset.detailMeal;
    haptic('tick');
    syncFoodDetail();
  });
  on('btnFoodSave', 'click', saveFoodDetail);
  on('btnFoodRemove', 'click', removeFromDetail);
  on('btnFoodFav', 'click', toggleFoodFav);
  on('btnFoodEdit', 'click', () => openFoodForm({ food: fd.food }));

  // Crear o editar alimento
  overlayCloseHooks.sheetFoodForm = () => { ff = null; resetLabel(); };
  document.querySelectorAll('[data-food-basis]').forEach((b) => b.addEventListener('click', () => {
    ff.basis = b.dataset.foodBasis;
    haptic('tick');
    syncFoodForm();
  }));
  ['foodFormKcal', 'foodFormP', 'foodFormC', 'foodFormF'].forEach((id) => on(id, 'input', syncFoodForm));
  on('btnSaveFood', 'click', saveFoodForm);
  on('btnDeleteFood', 'click', deleteCustomFood);
  on('btnSaveQuickKcal', 'click', saveQuickKcal);

  // Meta
  on('sheetFoodGoal', 'click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.goalSex) {
      goalDraft.me.sex = d.goalSex;
      b.parentElement.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      haptic('tick');
      goalDataChanged();
    } else if (d.goalWeight) {
      const box = el('goalWeight');
      box.value = formatKg(clamp((optNumber(box.value) || goalDraft.me.bw || 70) + Number(d.goalWeight), 25, 350));
      haptic('tick');
      goalDataChanged();
    } else if (d.goalObjective) {
      goalDraft.objective = d.goalObjective;
      goalDraft.manual = false;
      haptic('tick');
      renderGoalPlan();
    } else if (d.goalDaily) {
      goalDraft.daily = d.goalDaily;
      b.parentElement.querySelectorAll('.goal-act').forEach((x) => x.classList.toggle('on', x === b));
      haptic('tick');
      goalDataChanged();
    } else if (d.goalDays) {
      goalDraft.trainDays = clamp(goalDraft.trainDays + Number(d.goalDays), 0, 7);
      el('goalDays').textContent = goalDraft.trainDays;
      haptic('tick');
      goalDataChanged();
    } else if (d.goalMin) {
      goalDraft.trainMin = TRAIN_MINUTES[clamp(TRAIN_MINUTES.indexOf(goalDraft.trainMin) + Number(d.goalMin), 0, TRAIN_MINUTES.length - 1)];
      el('goalMin').textContent = goalDraft.trainMin;
      haptic('tick');
      goalDataChanged();
    } else if ('goalEdit' in d) {
      goalEdit = true;
      renderFoodGoal();
    } else if (d.goalTarget) {
      haptic('tick');
      setGoalTarget(goalDraft.target + Number(d.goalTarget));
    } else if (d.goalKcal) nudgeGoal('kcal', Number(d.goalKcal));
    else if (d.goalProt) nudgeGoal('protein', Number(d.goalProt));
    else if ('goalReset' in d) {
      goalDraft.manual = false;
      renderGoalLive();
    } else if ('goalSave' in d) saveFoodGoal();
  });
  on('foodGoalBody', 'input', (e) => {
    const { id } = e.target;
    if (['goalWeight', 'goalAge', 'goalHeight', 'goalFat'].includes(id)) { goalDataChanged(); return; }
    if (id === 'goalTarget') {
      const kg = optNumber(e.target.value);
      const t = targetRange(goalDraft.objective, goalInputs(goalDraft));
      if (kg >= t.min && kg <= t.max) { goalDraft.target = kg; goalDraft.targetSet = true; renderGoalLive(); }
      return;
    }
    if (id !== 'goalRate') return;
    const v = Math.round(Number(e.target.value) * 100) / 100;
    if (v === goalDraft.rates[goalDraft.objective]) return;
    goalDraft.rates[goalDraft.objective] = v;
    goalDraft.manual = false;
    haptic('tick');
    renderGoalLive();
  });
  on('foodGoalBody', 'change', (e) => {
    if (e.target.id === 'goalTarget') setGoalTarget(parseNumberFlexible(e.target.value));
  });

  // Rachas
  on('streakBody', 'click', async (e) => {
    const b = e.target.closest('[data-streak-step]');
    if (!b) return;
    const delta = Number(b.dataset.streakStep);
    const train = b.dataset.streakKind === 'train';
    if (!train) foodDays = clamp(foodDays + delta, 1, 7);
    const saved = train ? setWeekGoal(weekGoal + delta) : window.WTDB.setSetting('food_days', foodDays);
    haptic('tick');
    renderStreakSheet();
    await saved;
    refreshAllViews();
  });
}
