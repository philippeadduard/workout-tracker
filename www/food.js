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

let foodLog = [];        // [{ id, fecha, meal, foodId, name, brand, unit, amount, portion, qty, kcal, p, c, f, createdAt }]
let customFoods = [];    // creados por ti y productos escaneados que ya usaste
let foodFavs = [];       // ids
let foodGoal = null;     // { objective, daily, trainDays, trainMin, rates, target, manual, kcal, protein }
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

function amountText({ unit, amount, portion, qty }) {
  if (unit === 'u') return portionText(portion ? portion.label : 'unidad', qty);
  const total = `${formatKg(round1(amount))} ${unit}`;
  return portion ? `${portionText(portion.label, qty)}, ${total}` : total;
}

function nutrientsFor(food, amount) {
  const k = amount / food.basis;
  return { kcal: Math.round(food.kcal * k), p: round1(food.p * k), c: round1(food.c * k), f: round1(food.f * k) };
}

function findFood(id) {
  return customFoods.find((x) => x.id === id) || FOODS().find(id) || offFoods.get(id) || null;
}

function allFoods() {
  return customFoods.concat(FOODS().BASE);
}

/** Si el alimento ya no existe, se arma desde el registro para poder cambiar la cantidad. */
function foodFromEntry(e) {
  return {
    id: e.foodId, name: e.name, brand: e.brand || '', cat: '', kcal: e.kcal, p: e.p, c: e.c, f: e.f,
    unit: e.unit, basis: e.amount || 1, portions: e.portion ? [e.portion] : [], source: '', orphan: true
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
    return { amount: last.amount, portion: last.portion || null, qty: last.qty };
  }
  const por = food.portions[0];
  if (por) return { amount: por.g, portion: por, qty: 1 };
  return { amount: food.basis, portion: null, qty: food.basis };
}

function makeEntry(food, { fecha, meal, amount, portion, qty }, base = {}) {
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
    meal: MEALS.some((m) => m.id === raw.meal) ? raw.meal : 'colacion',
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
    createdAt: Number(raw.createdAt) || Date.now()
  };
}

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
  return list.reduce((a, e) => ({ kcal: a.kcal + e.kcal, p: a.p + e.p, c: a.c + e.c, f: a.f + e.f }), { kcal: 0, p: 0, c: 0, f: 0 });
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
}

/** Última vez (hasta 7 días atrás) que hubo algo anotado en esa comida. */
function previousMeal(meal, iso) {
  for (let i = 1; i <= 7; i++) {
    const day = shiftISO(iso, -i);
    const list = dayEntries(day, meal);
    if (list.length) return { day, list };
  }
  return null;
}

const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const weekdayOf = (iso) => WEEKDAYS[(parseISODate(iso).getDay() + 6) % 7];

function relativeDayText(day, from) {
  if (day === shiftISO(from, -1)) return from === todayISO() ? 'lo de ayer' : 'lo del día anterior';
  return `lo del ${weekdayOf(day)}`;
}

async function repeatMeal(meal) {
  const iso = viewDate();
  const prev = previousMeal(meal, iso);
  if (!prev) return;
  const now = Date.now();
  const copies = prev.list.map((e, i) => ({ ...e, id: uid(), fecha: iso, createdAt: now + i }));
  await addEntries(copies);
  haptic('success');
  renderFood();
  showToast(`${mealName(meal)}: ${copies.length} ${copies.length === 1 ? 'alimento copiado' : 'alimentos copiados'}`, 'success', async () => {
    await removeEntries(copies.map((e) => e.id));
    refreshFood();
  });
}

// =====================================================================
// META DEL DÍA
// =====================================================================

// Actividad del día SIN contar el entrenamiento, que se suma aparte
const DAILY = [
  { id: 'sentado', name: 'Casi todo sentado', desc: 'Oficina, estudio, casa', f: 1.2 },
  { id: 'mixto', name: 'Mixto', desc: 'Parado a ratos, caminas algo', f: 1.35 },
  { id: 'movido', name: 'En movimiento', desc: 'De pie o caminando buena parte del día', f: 1.5 },
  { id: 'fisico', name: 'Trabajo físico', desc: 'Construcción, bodega, campo', f: 1.7 }
];
const OLD_ACTIVITY = { poca: 'sentado', ligera: 'sentado', media: 'mixto', alta: 'movido' };
const TRAIN_MINUTES = [30, 45, 60, 75, 90, 120];
const TRAIN_MET = 5; // pesas con ganas; se descuenta 1 MET porque el reposo ya está contado

const OBJECTIVES = {
  bajar: { name: 'Bajar grasa', prot: 2, rate: 0.5, min: 0.2, max: 1 },
  mantener: { name: 'Mantener', prot: 1.6 },
  ganar: { name: 'Ganar músculo', prot: 1.8, rate: 0.25, min: 0.1, max: 0.5 }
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

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** Deja objetivo, ritmo y peso meta dentro de lo que corresponde para esta persona. */
function fitGoal(g, x) {
  const out = { ...g, rates: { ...g.rates } };
  if (out.objective === 'bajar' && cutBlocked(x)) out.objective = 'mantener';
  if (out.objective === 'mantener') return out;
  const r = rateRange(out.objective, x);
  out.rates[out.objective] = clamp(out.rates[out.objective] || OBJECTIVES[out.objective].rate, r.min, r.max);
  const t = targetRange(out.objective, x);
  const base = out.objective === 'bajar' ? x.bw * 0.93 : x.bw * 1.05;
  const wanted = out.target && (out.objective === 'bajar' ? out.target < x.bw : out.target > x.bw) ? out.target : Math.round(base * 2) / 2;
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

function macrosFor(kcal, protein, x) {
  const refKg = Math.min(x.bw, 28 * Math.pow(x.cm / 100, 2));
  const fat = Math.max(0.7 * refKg, (kcal * 0.27) / 9);
  return { fat: Math.round(fat / 5) * 5, carb: Math.max(0, Math.round((kcal - 4 * protein - 9 * fat) / 4 / 5) * 5) };
}

function proteinFor(g, x, bw = x.bw) {
  // Con mucho sobrepeso la proteína se calcula sobre un peso de referencia (IMC 28)
  const refKg = Math.min(bw, 28 * Math.pow(x.cm / 100, 2));
  const fast = g.objective === 'bajar' && g.rates.bajar > 0.7 ? 0.2 : 0;
  return Math.round((refKg * (OBJECTIVES[g.objective].prot + fast)) / 5) * 5;
}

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
  if (!foodGoal || foodGoal.manual) return;
  const now = suggestGoal(foodGoal);
  if (!now || !foodGoal.kcal || now.kcal === foodGoal.kcal) return;
  foodGoal.adjust = { from: foodGoal.kcal, to: now.kcal, kg: currentBodyweight(), fecha: todayISO() };
  foodGoal.kcal = now.kcal;
  foodGoal.protein = now.protein;
  await window.WTDB.setSetting('food_goal', foodGoal);
}

function goalAdjustHtml(goal) {
  const a = foodGoal && !foodGoal.manual && foodGoal.adjust;
  if (!goal || !a || a.to !== goal.kcal || a.fecha < shiftISO(todayISO(), -6)) return '';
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
  return { kcal: base.kcal, protein: base.protein, ...(x ? macrosFor(base.kcal, base.protein, x) : {}) };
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
function weekStreak(test, need) {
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
  const first = foodLog.reduce((m, e) => (e.fecha < m ? e.fecha : m), today);
  const weeks = [];
  for (let m = monday; shiftISO(m, 6) >= first && weeks.length < 520; m = shiftISO(m, -7)) weeks.push(count(m));
  const now = weeks[0] || 0;
  const met = weeks.map((n) => n >= need);
  let streak = met[0] ? 1 : 0;
  for (let i = 1; i < met.length && met[i]; i++) streak += 1;
  let best = 0;
  let run = 0;
  for (const ok of met) { run = ok ? run + 1 : 0; best = Math.max(best, run); }
  return { now, streak, best: Math.max(best, streak), recent: weeks.slice(0, 8).reverse(), met: Boolean(met[0]) };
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
    protein: goal ? weekStreak((d) => days.has(d) && days.get(d).p >= goal.protein * 0.9, foodDays) : null
  };
}

const streakText = (n) => (n ? `${n} ${n === 1 ? 'semana' : 'semanas'}` : 'Sin racha aún');

function renderFoodStreak() {
  const s = foodStreaks().log;
  const el = document.getElementById('foodStreak');
  el.innerHTML = `<span class="wk-streak${s.streak ? ' on' : ''}">${FAIL_ICON}${s.streak ? `Racha de ${streakText(s.streak)}` : 'Racha de registro'}</span>
    <span class="fs-days">${s.now} de ${foodDays} ${foodDays === 1 ? 'día' : 'días'}</span>`;
}

function renderStreakSheet() {
  const s = foodStreaks();
  const block = (title, desc, x) => `<section class="streak-block">
      <div class="streak-head"><div><b>${title}</b><span>${desc}</span></div>
        <p class="wk-streak${x.streak ? ' on' : ''}">${FAIL_ICON}${streakText(x.streak)}</p></div>
      <div class="streak-weeks" aria-hidden="true">${x.recent.map((n) => `<i class="${n >= foodDays ? 'ok' : ''}"><em style="height:${Math.round((Math.min(n, 7) / 7) * 100)}%"></em></i>`).join('')}</div>
      <p class="caption">${x.met ? 'Esta semana ya suma.' : `Esta semana llevas ${x.now} de ${foodDays}.`} Mejor racha: ${x.best ? streakText(x.best) : 'todavía ninguna'}.</p>
    </section>`;
  document.getElementById('streakBody').innerHTML = `
    <div class="goal-row"><span>Días por semana</span>
      <div class="goal-ctl"><button type="button" class="wk-step" data-streak-step="-1" aria-label="Un día menos"${foodDays <= 1 ? ' disabled' : ''}>−</button><b>${foodDays}</b><button type="button" class="wk-step" data-streak-step="1" aria-label="Un día más"${foodDays >= 7 ? ' disabled' : ''}>+</button></div>
    </div>
    ${block('Registro', 'Días en que anotas lo que comes', s.log)}
    ${s.protein ? block('Proteína', 'Días en que llegas a tu proteína', s.protein) : '<p class="caption">Calcula tu meta para sumar también la racha de proteína.</p>'}
    <p class="caption">La de entrenos está en Entrenar. Pasarte o quedarte corto en calorías no corta ninguna racha.</p>`;
}

// =====================================================================
// DIARIO: PANTALLA
// =====================================================================

function foodDayTitle(iso) {
  const d = parseISODate(iso);
  const short = `${weekdayOf(iso)} ${d.getDate()}`;
  if (iso === todayISO()) return { main: 'Hoy', sub: short };
  if (iso === yesterdayISO()) return { main: 'Ayer', sub: short };
  if (iso === shiftISO(todayISO(), 1)) return { main: 'Mañana', sub: short };
  return { main: `${short[0].toUpperCase()}${short.slice(1)}`, sub: formatDateDMY(iso) };
}

function renderFoodDay() {
  const iso = viewDate();
  const today = todayISO();
  const goal = currentGoal();
  const t = sumEntries(dayEntries(iso));
  const title = foodDayTitle(iso);

  const start = weekStart(iso);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return isoOf(d);
  });
  const sums = days.map((d) => ({ d, list: dayEntries(d) })).map((x) => ({ d: x.d, n: x.list.length, ...sumEntries(x.list) }));
  const closed = sums.filter((x) => x.n && x.d < today);
  const avg = closed.length
    ? { kcal: closed.reduce((a, x) => a + x.kcal, 0) / closed.length, p: closed.reduce((a, x) => a + x.p, 0) / closed.length }
    : null;
  const maxKcal = goal ? goal.kcal : Math.max(1, ...sums.map((x) => x.kcal));

  const meter = (label, value, unit, target, cls) => {
    const pct = target ? Math.min(100, Math.round((value / target) * 100)) : 0;
    const done = target && value >= target;
    return `<div class="fd-meter ${cls}${done ? ' done' : ''}">
      <span class="fd-meter-label">${label}</span>
      <p class="fd-meter-value"><b>${fmtInt(value)}</b> ${unit}</p>
      ${target ? `<div class="xp-bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${Math.round(value)}"><i style="width:${pct}%"></i></div>
      <span class="fd-meter-sub">de ${fmtInt(target)} ${unit}</span>` : ''}
    </div>`;
  };

  let status = '';
  if (goal) {
    const k = goal.kcal - t.kcal;
    const p = Math.round(goal.protein - t.p);
    if (t.kcal === 0 && t.p === 0) status = 'Aún no anotas nada este día.';
    else {
      const kTxt = k > 0 ? `Te quedan ${fmtInt(k)} kcal` : k === 0 ? 'Llegaste justo a tu meta de calorías' : `${fmtInt(-k)} kcal sobre tu meta`;
      const pTxt = p <= 0 ? ' y ya cumpliste la proteína' : k > 0 ? ` y ${fmtInt(p)} g de proteína` : ` y te faltan ${fmtInt(p)} g de proteína`;
      status = `${kTxt}${pTxt}.`;
    }
  }

  document.getElementById('foodDay').innerHTML = `
    <section class="week-card food-card" aria-label="Resumen del día">
      <div class="fd-nav">
        <button type="button" class="wk-step" data-food-shift="-1" aria-label="Día anterior">‹</button>
        <label class="fd-date"><b>${title.main}</b><span>${title.sub}</span>
          <input type="date" value="${iso}" aria-label="Elegir día" data-food-date>
        </label>
        <button type="button" class="wk-step" data-food-shift="1" aria-label="Día siguiente"${iso >= shiftISO(today, 7) ? ' disabled' : ''}>›</button>
      </div>
      <div class="fd-week">${sums.map((x, i) => `<button type="button" class="${x.n ? 'on' : ''}${x.d === today ? ' today' : ''}${x.d === iso ? ' sel' : ''}" data-food-day="${x.d}" aria-label="${weekdayOf(x.d)}, ${fmtInt(x.kcal)} kcal"${x.d > shiftISO(today, 7) ? ' disabled' : ''}>
        <span>${DAY_LETTERS[i]}</span><i><em style="height:${Math.min(100, Math.round((x.kcal / maxKcal) * 100))}%"></em></i>
      </button>`).join('')}</div>
      <div class="fd-meters">
        ${meter('Calorías', t.kcal, 'kcal', goal && goal.kcal, 'kcal')}
        ${meter('Proteína', t.p, 'g', goal && goal.protein, 'prot')}
      </div>
      ${status ? `<p class="fd-status">${status}</p>` : ''}
      ${goalAdjustHtml(goal)}
      <div class="fd-foot">
        <p class="caption">Carbohidratos ${fmtInt(t.c)}${goal && goal.carb ? ` de ${fmtInt(goal.carb)}` : ''} g, grasas ${fmtInt(t.f)}${goal && goal.fat ? ` de ${fmtInt(goal.fat)}` : ''} g.${avg ? ` Promedio de la semana: ${fmtInt(avg.kcal)} kcal y ${fmtInt(avg.p)} g de proteína.` : ''}</p>
        ${goal ? '<button type="button" class="btn-text small" data-food-goal>Meta y proyección</button>' : ''}
      </div>
      ${goal ? '' : '<button type="button" class="btn btn-secondary btn-full fd-goal-cta" data-food-goal>Calcular mi meta de calorías y proteína</button>'}
    </section>`;
}

function renderMeals() {
  const iso = viewDate();
  document.getElementById('foodMeals').innerHTML = MEALS.map((m) => {
    const list = dayEntries(iso, m.id);
    const t = sumEntries(list);
    const prev = list.length ? null : previousMeal(m.id, iso);
    const rows = list.map((e) => `
      <button type="button" class="fe" data-entry="${escapeHtml(e.id)}">
        <span class="fe-left"><span class="fe-name">${escapeHtml(e.name)}</span>
        <span class="fe-sub">${escapeHtml([e.brand, amountText(e)].filter(Boolean).join(', '))}</span></span>
        <span class="fe-right"><b>${fmtInt(e.kcal)}</b><small>${fmtInt(e.p)} g prot</small></span>
      </button>`).join('');
    const repeat = prev ? `<button type="button" class="fm-repeat" data-repeat="${m.id}">
        <span>Repetir ${relativeDayText(prev.day, iso)}</span><small>${prev.list.length} ${prev.list.length === 1 ? 'alimento' : 'alimentos'}, ${fmtInt(sumEntries(prev.list).kcal)} kcal</small>
      </button>` : '';
    return `<section class="fm" aria-label="${m.name}">
      <div class="fm-head">
        <button type="button" class="fm-title" data-meal-menu="${m.id}"${list.length || prev ? '' : ' disabled'}>
          <h3>${m.name}</h3>
          ${list.length ? `<span>${fmtInt(t.kcal)} kcal, ${fmtInt(t.p)} g prot</span>` : ''}
        </button>
        <button type="button" class="fm-add" data-add-meal="${m.id}" aria-label="Agregar a ${m.name}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>
      ${rows ? `<div class="fm-list">${rows}</div>` : repeat}
    </section>`;
  }).join('');
}

function renderFood() {
  renderFoodDay();
  renderFoodStreak();
  renderFastStrip();
  renderMeals();
}

function setFoodDate(iso) {
  const max = shiftISO(todayISO(), 7);
  const next = iso > max ? max : iso;
  foodDate = next === todayISO() ? '' : next;
  haptic('tick');
  renderFood();
}

function openMealMenu(meal) {
  const iso = viewDate();
  const list = dayEntries(iso, meal);
  const prev = previousMeal(meal, iso);
  openActions(mealName(meal), [
    { label: 'Agregar alimento', fn: () => openFoodPicker(meal) },
    ...(prev ? [{ label: `Repetir ${relativeDayText(prev.day, iso)}`, fn: () => repeatMeal(meal) }] : []),
    { label: 'Guardar como plato propio', disabled: !list.length, fn: () => saveMealAsFood(meal) },
    {
      label: 'Vaciar esta comida', danger: true, disabled: !list.length, fn: async () => {
        await removeEntries(list.map((e) => e.id));
        renderFood();
        showToast(`${mealName(meal)} vacío`, 'error', async () => {
          await addEntries(list);
          refreshFood();
        });
      }
    }
  ]);
}

function saveMealAsFood(meal) {
  const t = sumEntries(dayEntries(viewDate(), meal));
  openFoodForm({ basis: 'porcion', values: { kcal: t.kcal, p: round1(t.p), c: round1(t.c), f: round1(t.f) } });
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
    <span class="fp-num"><b>${fmtInt(n.kcal)}</b><small>${fmtInt(n.p)} g prot</small></span>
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
  document.getElementById('foodSearch').placeholder = fp.filter === 'todos' ? `Busca entre ${fmtInt(FOODS().BASE.length)} alimentos` : `Buscar en ${FOODS().categoryName(fp.filter) || { favoritos: 'Favoritos', mios: 'Míos' }[fp.filter]}`;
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
  return `<p class="list-heading picker-group">Categorías</p><div class="cat-grid">${FOODS().CATEGORIES.filter((c) => n.get(c.id)).map((c) => `<button type="button" class="cat-block" data-food-filter="${c.id}"><b>${c.name}</b><span>${fmtInt(n.get(c.id))}</span></button>`).join('')}</div>`;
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
    if (hits.length && !found.loose) html = foodRows(hits) + online;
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
  const a = entry ? { portion: entry.portion, qty: entry.qty } : defaultAmount(food);
  const portions = food.portions.slice();
  let idx = -1;
  if (a.portion) {
    idx = portions.findIndex((x) => x.label === a.portion.label && x.g === a.portion.g);
    if (idx === -1) {
      portions.unshift(a.portion);
      idx = 0;
    }
  }
  fd = { food, entry, meal: entry ? entry.meal : fp ? fp.meal : mealForNow(), fecha: entry ? entry.fecha : fp ? fp.fecha : viewDate(), portions, idx, qty: a.qty };

  document.getElementById('foodDetailTitle').textContent = food.name;
  document.getElementById('foodDetailBrand').textContent = [food.brand, sourceText(food)].filter(Boolean).join('. ');
  const warn = document.getElementById('foodDetailWarn');
  warn.textContent = food.doubtful ? 'Las calorías no calzan con los macros. Compáralas con la etiqueta antes de guardar.' : '';
  warn.classList.toggle('hidden', !food.doubtful);
  const fav = document.getElementById('btnFoodFav');
  fav.classList.toggle('hidden', Boolean(food.orphan) || !food.id);
  syncFavButton();
  document.getElementById('foodQty').value = formatKg(fd.qty);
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
  return fd.idx === -1 ? fd.qty : fd.qty * fd.portions[fd.idx].g;
}

function syncFoodDetail() {
  const amount = detailAmount();
  const ok = Number.isFinite(amount) && amount > 0 && amount <= MAX_AMOUNT[fd.food.unit];
  const n = ok ? nutrientsFor(fd.food, amount) : { kcal: 0, p: 0, c: 0, f: 0 };
  document.getElementById('foodDetailNums').innerHTML = `
    <div class="fdn-main"><b>${fmtInt(n.kcal)}</b><span>kcal</span></div>
    <div><b>${fmt1(n.p)}</b><span>proteína</span></div>
    <div><b>${fmt1(n.c)}</b><span>carbohidratos</span></div>
    <div><b>${fmt1(n.f)}</b><span>grasas</span></div>`;
  document.querySelectorAll('[data-detail-meal]').forEach((b) => b.classList.toggle('active', b.dataset.detailMeal === fd.meal));
  const save = document.getElementById('btnFoodSave');
  save.disabled = !ok;
  save.textContent = fd.entry ? 'Guardar cambios' : `Agregar a ${mealName(fd.meal)}`;
}

function stepFoodQty(dir) {
  const step = fd.idx === -1 ? (fd.food.unit === 'u' ? 0.5 : 10) : 0.5;
  const cur = Number.isFinite(fd.qty) ? fd.qty : 0;
  // Se mueve a múltiplos del paso: 158 g + → 160 g
  const next = dir > 0 ? Math.floor(cur / step + 1e-9) * step + step : Math.ceil(cur / step - 1e-9) * step - step;
  fd.qty = Math.max(step, roundClean(next));
  document.getElementById('foodQty').value = formatKg(fd.qty);
  haptic('tick');
  syncFoodDetail();
}

function pickPortion(i) {
  if (i === fd.idx) return;
  // De porción a gramos se conserva la cantidad; de gramos a porción se parte de 1
  fd.qty = i === -1 ? round1(Number.isFinite(detailAmount()) ? detailAmount() : 100) : 1;
  fd.idx = i;
  document.getElementById('foodQty').value = formatKg(fd.qty);
  haptic('tick');
  renderFoodPortions();
  syncFoodDetail();
}

async function saveFoodDetail() {
  const amount = detailAmount();
  const { food, entry, meal, fecha } = fd;
  const portion = fd.idx === -1 ? null : fd.portions[fd.idx];
  const next = makeEntry(food, { fecha, meal, amount: roundClean(amount), portion, qty: fd.qty }, entry || {});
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

/** values: { kcal, p, c, f } en la base elegida. Con `food` se edita uno existente. */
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
  set('foodFormGrams', grams);
  document.getElementById('btnDeleteFood').classList.toggle('hidden', !food || !customFoods.some((x) => x.id === food.id));
  document.getElementById('btnSaveFood').textContent = food ? 'Guardar cambios' : fp || barcode ? 'Crear y elegir cantidad' : 'Crear alimento';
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
  for (const [k, label] of [['kcal', 'las calorías'], ['p', 'la proteína'], ['c', 'los carbohidratos'], ['f', 'las grasas'], ['grams', 'el peso de la porción']]) {
    if (v[k] !== null && (!Number.isFinite(v[k]) || v[k] < 0)) return { error: `Revisa ${label}` };
  }
  const p = v.p || 0;
  const c = v.c || 0;
  const f = v.f || 0;
  const kcal = v.kcal === null ? Math.round(4 * p + 4 * c + 9 * f) : v.kcal;
  if (v.kcal === null && !(p || c || f)) return { error: 'Anota al menos las calorías' };
  const per100 = ff.basis !== 'porcion';
  if (per100 && kcal > 905) return { error: 'Ningún alimento pasa de 900 kcal por 100 g. Revisa si es por porción' };
  if (per100 && p + c + f > 106) return { error: 'Los macros suman más de 100 g. Revisa los números' };
  if (!per100 && kcal > 6000) return { error: 'Revisa las calorías de la porción' };
  if (v.grams !== null && (v.grams <= 0 || v.grams > 5000)) return { error: 'Revisa el peso de la porción' };

  const base = { name: v.name, brand: v.brand };
  if (per100) {
    return { value: { ...base, unit: ff.basis, kcal, p, c, f, portions: v.grams ? [{ label: 'porción', g: v.grams }] : [] } };
  }
  if (v.grams) {
    // Con el peso de la porción queda por 100 g y se puede anotar también en gramos
    const k = 100 / v.grams;
    return { value: { ...base, unit: 'g', kcal: kcal * k, p: p * k, c: c * k, f: f * k, portions: [{ label: 'porción', g: v.grams }] } };
  }
  return { value: { ...base, unit: 'u', kcal, p, c, f, portions: [{ label: 'porción', g: 1 }] } };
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
  goalDraft.targetSet = Boolean(foodGoal);
  goalDraft.me = {
    sex: profile.sex || '', birth: profile.birthYear || 0, age: currentAge() || 0, cm: profile.heightCm || 0,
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
        <div class="field"><label for="goalBirth">Año nac.</label><input id="goalBirth" type="number" inputmode="numeric" placeholder="2002" value="${m.birth || ''}"></div>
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
    <div id="goalLive"></div>
    <button type="button" class="btn btn-primary btn-full" data-goal-save>Guardar meta</button>`;
  renderGoalPlan();
}

/** Objetivo, agresividad y peso meta: sus límites dependen de tus datos. */
function renderGoalPlan() {
  const box = document.getElementById('goalPlan');
  const x = goalInputs(goalDraft);
  if (!x) {
    box.innerHTML = '<p class="caption goal-block">Completa sexo, año de nacimiento, estatura y peso para ver tu meta.</p>';
    document.getElementById('goalLive').innerHTML = '';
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
        <p class="caption">El peso meta cambia la fecha. Las calorías dependen de la agresividad y de tus datos.</p>`}` : ''}`;
  renderGoalLive();
}

/** Lee los campos y recalcula al tiro. Un número a medio escribir no borra el último válido. */
function readGoalMe() {
  const m = goalDraft.me;
  const year = new Date().getFullYear();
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
  if (!take('goalBirth', (v) => v >= year - 100 && v <= year - 10, (v) => { m.birth = Math.round(v); m.age = year - m.birth; })) bad.push('Revisa el año de nacimiento');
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
  const diff = goalDraft.kcal - s.maintenance;
  const m = macrosFor(goalDraft.kcal, goalDraft.protein, x);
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
  document.getElementById('goalLive').innerHTML = `
    ${proj}
    <p class="form-label">Tu meta al día</p>
    <div class="goal-result">
      <div class="goal-row"><span>Calorías</span>
        <div class="goal-ctl"><button type="button" class="wk-step" data-goal-kcal="-50" aria-label="50 menos">−</button><b>${fmtInt(goalDraft.kcal)}<small> kcal</small></b><button type="button" class="wk-step" data-goal-kcal="50" aria-label="50 más">+</button></div>
      </div>
      <div class="goal-row"><span>Proteína</span>
        <div class="goal-ctl"><button type="button" class="wk-step" data-goal-prot="-5" aria-label="5 menos">−</button><b>${fmtInt(goalDraft.protein)}<small> g</small></b><button type="button" class="wk-step" data-goal-prot="5" aria-label="5 más">+</button></div>
      </div>
    </div>
    <p class="caption">El resto: ${fmtInt(m.carb)} g de carbohidratos y ${fmtInt(m.fat)} g de grasas. Gastas unas ${fmtInt(s.maintenance)} kcal al día (${fmtInt(s.rest)} en reposo${s.train ? `, ${fmtInt(s.train)} por entrenar` : ''})${Math.abs(diff) >= 10 ? `; esta meta son ${fmtInt(Math.abs(diff))} ${diff < 0 ? 'menos' : 'más'}` : ''}.${s.limited && !goalDraft.manual ? ' El ritmo queda algo más lento que el elegido porque la meta no baja de tu gasto en reposo.' : ''}</p>
    <p class="caption">${goalDraft.manual ? 'La ajustaste a mano. <button type="button" class="btn-text small" data-goal-reset>Volver a la sugerida</button>' : 'Es una estimación. Al guardar, tu peso queda en Cuerpo y la meta seguirá tus próximos registros.'}</p>`;
}

/** Peso real de las últimas 8 semanas y, desde hoy, la proyección con su margen. */
function projectionSvg(p) {
  const W = 320;
  const H = 186;
  const today = parseISODate(todayISO()).getTime();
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
  const pad = Math.max(0.4, (hi - lo) * 0.12);
  const X = (w) => round1(42 + ((w - x0) / (last.week - x0)) * (W - 54));
  const Y = (kg) => round1(10 + ((hi + pad - kg) / (hi - lo + pad * 2)) * (H - 56));
  const line = (pts) => pts.map((q, i) => `${i ? 'L' : 'M'}${X(q.week)} ${Y(q.kg)}`).join('');
  const band = `M${p.points.map((q) => `${X(q.week)} ${Y(slow(q))}`).join('L')}L${p.points.slice().reverse().map((q) => `${X(q.week)} ${Y(quick(q))}`).join('L')}Z`;
  const step = hi - lo > 12 ? 5 : hi - lo > 5 ? 2 : 1;
  const ticks = [];
  for (let k = Math.ceil(lo / step) * step; k <= hi; k += step) ticks.push(k);
  // Eje x en semanas desde hoy
  const every = [1, 2, 4, 8, 13, 26].find((n) => last.week / n <= 7) || 52;
  const weeks = [];
  for (let w = 0; w <= last.week + 0.01; w += every) weeks.push(w);
  const base = H - 38;
  const dots = last.week <= 26 ? p.points.slice(1, -1).map((q) => `<circle class="pj-dot" cx="${X(q.week)}" cy="${Y(q.kg)}" r="2.6"/>`).join('') : '';
  return `<svg class="proj" viewBox="0 0 ${W} ${H}" role="img" aria-label="Peso proyectado: de ${formatKg(start)} a ${formatKg(round1(last.kg))} kilos">
    ${ticks.map((k) => `<path class="pj-grid" d="M38 ${Y(k)}H${W - 10}"/><text x="34" y="${Y(k) + 4}" text-anchor="end">${k}${k === ticks.at(-1) ? ' kg' : ''}</text>`).join('')}
    ${weeks.map((w) => `<path class="pj-tick" d="M${X(w)} ${w ? base : 10}V${base + 5}"/><text class="pj-x" x="${X(w)}" y="${H - 20}" text-anchor="middle">${w || 'Hoy'}</text>`).join('')}
    <path class="pj-axis" d="M38 ${base}H${W - 10}"/><text x="${(X(0) + W - 10) / 2}" y="${H - 4}" text-anchor="middle">Semanas desde hoy</text>
    <path class="pj-band" d="${band}"/>
    <path class="pj-line" d="${line(p.points)}"/>
    ${dots}${real.length ? `<path class="pj-real" d="${line(real.concat({ week: 0, kg: start }))}"/>` : ''}
    <circle class="pj-now" cx="${X(0)}" cy="${Y(start)}" r="4"/><circle class="pj-end" cx="${X(last.week)}" cy="${Y(last.kg)}" r="5"/>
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
  const { me, targetSet, ...goal } = goalDraft;
  profile.sex = me.sex;
  profile.birthYear = me.birth;
  profile.heightCm = me.cm;
  await saveProfile();
  await setTodayWeight(me.bw);
  await setTodayFat(me.fat);
  goal.useFat = Boolean(me.fat);
  delete goal.adjust;
  foodGoal = goal;
  await window.WTDB.setSetting('food_goal', foodGoal);
  closeOverlay('sheetFoodGoal');
  haptic('success');
  showToast('Meta guardada');
  refreshFood();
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
    adjust: g.adjust && Number(g.adjust.from) > 0 && Number(g.adjust.to) > 0 && Number(g.adjust.kg) > 0 && /^\d{4}-\d\d-\d\d$/.test(g.adjust.fecha)
      ? { from: Number(g.adjust.from), to: Number(g.adjust.to), kg: Number(g.adjust.kg), fecha: g.adjust.fecha } : null,
    kcal: Number(g.kcal) > 0 ? Math.round(Number(g.kcal)) : 0,
    protein: Number(g.protein) > 0 ? Math.round(Number(g.protein)) : 0
  };
}

// =====================================================================
// INICIO
// =====================================================================

function initFood(initSettings, initLog) {
  foodLog = (Array.isArray(initLog) ? initLog : []).map(normalizeFoodEntry).filter(Boolean);
  customFoods = (Array.isArray(initSettings.food_custom) ? initSettings.food_custom : []).map(normalizeFood).filter(Boolean);
  foodFavs = Array.isArray(initSettings.food_favs) ? initSettings.food_favs.map(String) : [];
  foodGoal = normalizeGoal(initSettings.food_goal);
  foodDays = readFoodDays(initSettings.food_days);

  const el = (id) => document.getElementById(id);
  const on = (id, ev, fn) => el(id).addEventListener(ev, fn);

  // Diario
  on('foodDay', 'click', (e) => {
    const shift = e.target.closest('[data-food-shift]');
    const day = e.target.closest('[data-food-day]');
    if (shift) setFoodDate(shiftISO(viewDate(), Number(shift.dataset.foodShift)));
    else if (day) setFoodDate(day.dataset.foodDay);
    else if (e.target.closest('[data-food-goal]')) openFoodGoal();
    else {
      // En Android el calendario se abre solo al tocar el campo; en el navegador hay que pedirlo
      const date = e.target.closest('.fd-date');
      const input = date && date.querySelector('input');
      if (input && input.showPicker && e.target !== input) {
        try { input.showPicker(); } catch {}
      }
    }
  });
  on('foodDay', 'change', (e) => {
    if (e.target.matches('[data-food-date]') && parseISODate(e.target.value)) setFoodDate(e.target.value);
  });
  on('btnFoodSearch', 'click', () => openFoodPicker());
  on('foodFastStrip', 'click', () => switchTab('ayuno'));
  on('foodMeals', 'click', (e) => {
    const add = e.target.closest('[data-add-meal]');
    const entry = e.target.closest('[data-entry]');
    const repeat = e.target.closest('[data-repeat]');
    const menu = e.target.closest('[data-meal-menu]');
    if (add) openFoodPicker(add.dataset.addMeal);
    else if (entry) {
      const rec = foodLog.find((x) => x.id === entry.dataset.entry);
      if (rec) {
        fp = null;
        openFoodDetail((rec.foodId && findFood(rec.foodId)) || foodFromEntry(rec), rec);
      }
    } else if (repeat) repeatMeal(repeat.dataset.repeat);
    else if (menu) openMealMenu(menu.dataset.mealMenu);
  });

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
  on('foodQty', 'input', (e) => {
    fd.qty = parseNumberFlexible(e.target.value);
    syncFoodDetail();
  });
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
  overlayCloseHooks.sheetFoodForm = () => { ff = null; };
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
  on('foodGoalBody', 'click', (e) => {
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
    if (['goalWeight', 'goalBirth', 'goalHeight', 'goalFat'].includes(id)) { goalDataChanged(); return; }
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
  on('foodStreak', 'click', () => {
    renderStreakSheet();
    openOverlay('sheetStreak');
  });
  on('streakBody', 'click', async (e) => {
    const b = e.target.closest('[data-streak-step]');
    if (!b) return;
    foodDays = clamp(foodDays + Number(b.dataset.streakStep), 1, 7);
    haptic('tick');
    renderStreakSheet();
    renderFoodStreak();
    await window.WTDB.setSetting('food_days', foodDays);
  });
}
