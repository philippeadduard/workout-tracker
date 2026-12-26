import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from base import App
a = App(sys.argv[1], sys.argv[2], w=360, h=740)
P = a.page
# una semana de datos
a.ev("""async () => {
  const F = (s) => WTFoods.find('b:' + s); const L = [];
  const add = (d, meal, s, i, q) => { const f = F(s), p = f.portions[i || 0], k = q || 1; const e = makeEntry(f, { fecha: d, meal, amount: p.g * k, portion: p, qty: k }); e.createdAt = parseISODate(d).getTime() + 9e7 / 3 + L.length * 1000; L.push(e); };
  for (let i = 9; i >= 0; i--) { const d = shiftISO(todayISO(), -i); if (i === 3) continue;
    add(d, 'desayuno', 'marraqueta'); add(d, 'desayuno', 'palta'); add(d, 'desayuno', 'huevo-revuelto'); add(d, 'desayuno', 'cafe-leche');
    if (i) { add(d, 'almuerzo', 'pechuga', 2); add(d, 'almuerzo', 'arroz-blanco', 0, 1.5); add(d, 'almuerzo', 'tomate'); add(d, 'almuerzo', 'aceite-oliva'); add(d, 'once', 'yogurt-griego', 1); add(d, 'once', 'avena'); add(d, 'colacion', 'whey'); if (i % 2) add(d, 'colacion', 'platano'); } }
  await addEntries(L); foodGoal = { objective: 'ganar', activity: 'media', manual: false, kcal: 0, protein: 0 }; renderBackupStatus(); }""")
P.click('.nav-btn[data-tab="comida"]'); a.shot('d1-dia'); a.shot('d2-dia-largo', full=True)
P.click(f"[data-food-day=\"{a.ev('yesterdayISO()')}\"]"); a.shot('d3-ayer', full=True)
P.click(f"[data-food-day=\"{a.ev('todayISO()')}\"]"); P.click('[data-meal="desayuno"]'); a.shot('d4-menu')
P.click('[data-close-sheet="sheetMeal"]'); P.click('[data-add-meal="almuerzo"]'); a.wait(); 
for n in (0, 1, 2): P.click(f'#foodPickerList [data-quick] >> nth={n}'); a.wait(80)
a.shot('d5-recientes'); P.click('[data-food-filter="fruta"]'); a.shot('d6-frutas')
a.ev("closeOverlay('sheetFoodPicker'); applyTheme('charcoal')"); P.click('[data-meal="desayuno"]'); a.wait(200); P.click('.fe >> nth=0'); a.shot('d7-grafito-detalle')
P.click('[data-close-sheet="sheetFoodDetail"]'); P.click('[data-close-sheet="sheetMeal"]'); a.shot('d8-grafito')
a.end()
