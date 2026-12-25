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
let foodGoal = null;     // { objective, activity, manual, kcal, protein }
let foodDate = '';       // '' = hoy; si no, el día que se está mirando
let fp = null;           // buscador abierto: { meal, fecha, filter, added, online }
let fd = null;           // detalle abierto: { food, entry, meal, portions, idx, qty }
let ff = null;           // formulario de alimento propio: { food, basis, barcode, onSaved }
let goalDraft = null;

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

const ACTIVITY = [
  { id: 'poca', name: 'Poca', desc: 'Sentado casi todo el día, casi sin entrenar', f: 1.2 },
  { id: 'ligera', name: 'Ligera', desc: 'Entrenas 1 a 3 días', f: 1.375 },
  { id: 'media', name: 'Media', desc: 'Entrenas 4 a 5 días o caminas mucho', f: 1.55 },
  { id: 'alta', name: 'Alta', desc: 'Entrenas 6 a 7 días o tienes trabajo físico', f: 1.725 }
];

const OBJECTIVES = {
  bajar: { name: 'Bajar grasa', prot: 2 },
  mantener: { name: 'Mantener', prot: 1.6 },
  ganar: { name: 'Ganar músculo', prot: 1.8 }
};

const minKcal = () => (profile.sex === 'female' ? 1200 : 1500);

function defaultActivity() {
  if (weekGoal >= 6) return 'alta';
  return weekGoal >= 4 ? 'media' : 'ligera';
}

/** Gasto en reposo: Mifflin-St Jeor en adultos y Schofield (10 a 18 años) en menores. */
function restingKcal(bw, cm, age, sex) {
  if (age < 18) return sex === 'female' ? 13.384 * bw + 692.6 : 17.686 * bw + 658.2;
  return 10 * bw + 6.25 * cm - 5 * age + (sex === 'female' ? -161 : 5);
}

function goalInputs() {
  const bw = currentBodyweight();
  const age = currentAge();
  if (!bw || !age || !profile.heightCm || !profile.sex) return null;
  return { bw, age, cm: profile.heightCm, sex: profile.sex };
}

/** Bajar de peso no se ofrece a menores ni a quien ya está bajo el peso saludable. */
function cutBlocked(x) {
  if (!x) return '';
  if (x.age < 18) return 'menor';
  if (bmi(x.bw, x.cm) < 18.5) return 'peso';
  return '';
}

function suggestGoal(objective, activity) {
  const x = goalInputs();
  if (!x) return null;
  const obj = objective === 'bajar' && cutBlocked(x) ? 'mantener' : objective;
  const rest = restingKcal(x.bw, x.cm, x.age, x.sex);
  const act = ACTIVITY.find((a) => a.id === activity) || ACTIVITY[1];
  const total = rest * act.f;
  let kcal = total;
  if (obj === 'bajar') kcal = total - Math.min(500, total * 0.15);
  if (obj === 'ganar') kcal = total + Math.min(300, total * 0.1);
  kcal = Math.max(kcal, rest, minKcal());
  // Con mucho sobrepeso la proteína se calcula sobre un peso de referencia (IMC 28)
  const refKg = Math.min(x.bw, 28 * Math.pow(x.cm / 100, 2));
  return {
    kcal: Math.round(kcal / 10) * 10,
    protein: Math.round((refKg * OBJECTIVES[obj].prot) / 5) * 5,
    maintenance: Math.round(total / 10) * 10
  };
}

/** Meta vigente. Si no la fijaste a mano, sigue a tu peso actual. */
function currentGoal() {
  if (!foodGoal) return null;
  if (!foodGoal.manual) {
    const s = suggestGoal(foodGoal.objective, foodGoal.activity);
    if (s) return { kcal: s.kcal, protein: s.protein };
  }
  return foodGoal.kcal > 0 ? { kcal: foodGoal.kcal, protein: foodGoal.protein } : null;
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
      <div class="fd-foot">
        <p class="caption">Carbohidratos ${fmtInt(t.c)} g, grasas ${fmtInt(t.f)} g.${avg ? ` Promedio de la semana: ${fmtInt(avg.kcal)} kcal y ${fmtInt(avg.p)} g de proteína.` : ''}</p>
        ${goal ? '<button type="button" class="btn-text small" data-food-goal>Cambiar meta</button>' : ''}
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
  ...FOODS().CATEGORIES.filter((c) => FOODS().BASE.some((x) => x.cat === c.id))
];

function openFoodPicker(meal, { query = '' } = {}) {
  fp = { meal: meal || mealForNow(), fecha: viewDate(), filter: 'todos', added: [], online: null };
  document.getElementById('foodPickerTitle').textContent = `Agregar a ${mealName(fp.meal)}`;
  document.getElementById('foodSearch').value = query;
  document.getElementById('foodFilters').innerHTML = FOOD_FILTERS().map((f) => `<button type="button" class="filter-chip${f.id === fp.filter ? ' active' : ''}" data-food-filter="${f.id}">${f.name}</button>`).join('');
  document.getElementById('foodFilters').scrollLeft = 0;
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
    const recent = recentFoods(fp.meal);
    const shown = new Set(recent.map((x) => x.id));
    html = foodGroupHtml('Recientes', recent) + foodGroupHtml('Lo más común', FOOD_STAPLES.map((id) => FOODS().find(id)).filter((x) => x && !shown.has(x.id)));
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
  const g = foodGoal || {};
  goalDraft = {
    objective: g.objective || 'mantener',
    activity: g.activity || defaultActivity(),
    manual: Boolean(g.manual),
    kcal: g.kcal || 0,
    protein: g.protein || 0
  };
  renderFoodGoal();
  openOverlay('sheetFoodGoal');
}

function renderFoodGoal() {
  const x = goalInputs();
  const body = document.getElementById('foodGoalBody');
  if (!x) {
    const bw = currentBodyweight();
    body.innerHTML = `
      <p class="caption">Con estos datos calculo cuánto gastas al día. Son los mismos de Cuerpo.</p>
      <div class="stack">
        <div class="segmented slim" role="group" aria-label="Sexo">
          <button class="seg-btn${profile.sex === 'male' ? ' active' : ''}" type="button" data-goal-sex="male">Hombre</button>
          <button class="seg-btn${profile.sex === 'female' ? ' active' : ''}" type="button" data-goal-sex="female">Mujer</button>
        </div>
        <div class="grid-2">
          <div class="field"><label for="goalBirth">Año de nacimiento</label><input id="goalBirth" type="number" inputmode="numeric" placeholder="2002" value="${profile.birthYear || ''}"></div>
          <div class="field"><label for="goalHeight">Estatura (cm)</label><input id="goalHeight" type="number" inputmode="numeric" placeholder="175" value="${profile.heightCm || ''}"></div>
        </div>
        <div class="field"><label for="goalWeight">Peso (kg)</label><input id="goalWeight" type="text" inputmode="decimal" placeholder="75" value="${bw ? formatKg(bw) : ''}"></div>
        <button type="button" class="btn btn-primary btn-full" data-goal-profile>Calcular</button>
      </div>`;
    return;
  }

  const blocked = cutBlocked(x);
  if (blocked && goalDraft.objective === 'bajar') goalDraft.objective = 'mantener';
  const s = suggestGoal(goalDraft.objective, goalDraft.activity);
  if (!goalDraft.manual || !goalDraft.kcal) {
    goalDraft.kcal = s.kcal;
    goalDraft.protein = s.protein;
  }
  const diff = goalDraft.kcal - s.maintenance;
  const blockTxt = {
    menor: 'Con menos de 18 años la app no calcula déficit. Si quieres bajar de peso, hazlo con un nutricionista.',
    peso: 'Tu peso ya está bajo el rango saludable para tu estatura, así que la app no calcula déficit.'
  }[blocked];
  body.innerHTML = `
    <p class="form-label">Objetivo</p>
    <div class="segmented slim" role="group" aria-label="Objetivo">
      ${Object.entries(OBJECTIVES).map(([id, o]) => `<button class="seg-btn${id === goalDraft.objective ? ' active' : ''}" type="button" data-goal-objective="${id}"${id === 'bajar' && blocked ? ' disabled' : ''}>${o.name}</button>`).join('')}
    </div>
    ${blockTxt ? `<p class="caption goal-block">${blockTxt}</p>` : ''}
    <p class="form-label">Actividad</p>
    <div class="goal-activity">
      ${ACTIVITY.map((a) => `<button type="button" class="goal-act${a.id === goalDraft.activity ? ' on' : ''}" data-goal-activity="${a.id}"><b>${a.name}</b><span>${a.desc}</span></button>`).join('')}
    </div>
    <p class="form-label">Tu meta al día</p>
    <div class="goal-result">
      <div class="goal-row"><span>Calorías</span>
        <div class="goal-ctl"><button type="button" class="wk-step" data-goal-kcal="-50" aria-label="50 menos">−</button><b>${fmtInt(goalDraft.kcal)}<small> kcal</small></b><button type="button" class="wk-step" data-goal-kcal="50" aria-label="50 más">+</button></div>
      </div>
      <div class="goal-row"><span>Proteína</span>
        <div class="goal-ctl"><button type="button" class="wk-step" data-goal-prot="-5" aria-label="5 menos">−</button><b>${fmtInt(goalDraft.protein)}<small> g</small></b><button type="button" class="wk-step" data-goal-prot="5" aria-label="5 más">+</button></div>
      </div>
    </div>
    <p class="caption">Gastas unas ${fmtInt(s.maintenance)} kcal al día${Math.abs(diff) >= 10 ? `; esta meta son ${fmtInt(Math.abs(diff))} ${diff < 0 ? 'menos' : 'más'}` : ''}. Es una estimación: mira tu peso 2 o 3 semanas y ajusta.${goalDraft.manual ? ' <button type="button" class="btn-text small" data-goal-reset>Volver a la sugerida</button>' : ' Se actualiza sola cuando registras tu peso.'}</p>
    <button type="button" class="btn btn-primary btn-full" data-goal-save>Guardar meta</button>`;
}

async function saveGoalProfile() {
  const val = (id) => parseNumberFlexible(document.getElementById(id).value);
  const year = Math.round(val('goalBirth'));
  const cm = Math.round(val('goalHeight'));
  const peso = optNumber(document.getElementById('goalWeight').value);
  const now = new Date().getFullYear();
  if (!profile.sex) return showToast('Elige hombre o mujer', 'error');
  if (!(year >= now - 100 && year <= now - 10)) return showToast('Revisa el año de nacimiento', 'error');
  if (!(cm >= 120 && cm <= 230)) return showToast('Anota la estatura en centímetros', 'error');
  if (peso === null || peso < 25 || peso > 350) return showToast('Anota tu peso en kg', 'error');
  profile.birthYear = year;
  profile.heightCm = cm;
  await saveProfile();
  await setTodayWeight(peso);
  haptic('success');
  renderFoodGoal();
}

function nudgeGoal(field, delta) {
  goalDraft.manual = true;
  if (field === 'kcal') {
    const next = goalDraft.kcal + delta;
    if (next < minKcal()) {
      showToast(`Menos de ${fmtInt(minKcal())} kcal al día no es seguro sin control profesional`, 'info');
      goalDraft.kcal = minKcal();
    } else goalDraft.kcal = Math.min(6000, next);
  } else {
    goalDraft.protein = Math.min(400, Math.max(30, goalDraft.protein + delta));
  }
  haptic('tick');
  renderFoodGoal();
}

async function saveFoodGoal() {
  foodGoal = { ...goalDraft };
  await window.WTDB.setSetting('food_goal', foodGoal);
  closeOverlay('sheetFoodGoal');
  haptic('success');
  showToast('Meta guardada');
  refreshFood();
}

// =====================================================================
// RESPALDO
// =====================================================================

function foodBackup() {
  return { log: foodLog, custom: customFoods, favs: foodFavs, goal: foodGoal, fasting: fastingBackup() };
}

function readFoodBackup(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    log: (Array.isArray(raw.log) ? raw.log : []).map(normalizeFoodEntry).filter(Boolean),
    custom: (Array.isArray(raw.custom) ? raw.custom : []).map(normalizeFood).filter(Boolean),
    favs: (Array.isArray(raw.favs) ? raw.favs : []).map(String),
    goal: raw.goal && typeof raw.goal === 'object' ? raw.goal : null,
    fasting: raw.fasting || null
  };
}

async function persistFoodAll() {
  await window.WTDB.replaceAllFood(foodLog);
  await saveCustomFoods();
  await window.WTDB.setSetting('food_favs', foodFavs);
  await window.WTDB.setSetting('food_goal', foodGoal);
}

async function replaceFoodData(data) {
  foodLog = data.log;
  customFoods = data.custom;
  foodFavs = data.favs;
  foodGoal = normalizeGoal(data.goal);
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
  return {
    objective: OBJECTIVES[g.objective] ? g.objective : 'mantener',
    activity: ACTIVITY.some((a) => a.id === g.activity) ? g.activity : defaultActivity(),
    manual: Boolean(g.manual),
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
    fp.filter = b.dataset.foodFilter;
    el('foodFilters').querySelectorAll('.filter-chip').forEach((x) => x.classList.toggle('active', x === b));
    b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    haptic('tick');
    renderFoodPicker();
  });
  on('foodPickerList', 'click', (e) => {
    const quick = e.target.closest('[data-quick]');
    const row = e.target.closest('[data-food]');
    if (e.target.closest('[data-off-search]')) searchFoodOnline();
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
      profile.sex = d.goalSex;
      saveProfile();
      b.parentElement.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b));
      haptic('tick');
    } else if ('goalProfile' in d) saveGoalProfile();
    else if (d.goalObjective) {
      goalDraft.objective = d.goalObjective;
      goalDraft.manual = false;
      haptic('tick');
      renderFoodGoal();
    } else if (d.goalActivity) {
      goalDraft.activity = d.goalActivity;
      goalDraft.manual = false;
      haptic('tick');
      renderFoodGoal();
    } else if (d.goalKcal) nudgeGoal('kcal', Number(d.goalKcal));
    else if (d.goalProt) nudgeGoal('protein', Number(d.goalProt));
    else if ('goalReset' in d) {
      goalDraft.manual = false;
      renderFoodGoal();
    } else if ('goalSave' in d) saveFoodGoal();
  });
}
