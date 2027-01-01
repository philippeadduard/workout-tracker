"""Fibra del día (con alimentos sin dato) y crudo o cocido al anotar."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from base import App
a = App(sys.argv[1], sys.argv[2], w=384, h=832)
P = a.page
def ok(name, cond, extra=''):
    if not cond: a.fails += 1
    print(('ok    ' if cond else 'FALLA ') + name, extra if not cond else '')
a.ev("""async () => { foodGoal = { objective: 'ganar', daily: 'mixto', trainDays: 4, trainMin: 60, rates: {}, manual: false }; 
  const F = (s) => WTFoods.find('b:' + s), d = todayISO();
  const old = makeEntry(F('palta'), { fecha: d, meal: 'desayuno', amount: 50, portion: null, qty: 50 }); delete old.fib;   // anotado con una versión anterior
  await addEntries([old, makeEntry(F('marraqueta'), { fecha: d, meal: 'desayuno', amount: 100, portion: null, qty: 100 }), makeEntry(F('lentejas'), { fecha: d, meal: 'almuerzo', amount: 150, portion: null, qty: 150 })]); }""")
P.click('.nav-btn[data-tab="comida"]'); a.wait()
text = lambda s: P.inner_text(s)
# 50 g de palta (3,4) + marraqueta (2,4) + lentejas (11,9) = 17,7
ok('fibra del día', '18' in text('.fd-fiber p'), text('.fd-fiber'))
ok('todos con dato, sin aviso', P.locator('.fd-fiber .gap').count() == 0)
a.ev("addEntries([normalizeFoodEntry({ fecha: todayISO(), meal: 'once', name: 'Algo', kcal: 200, p: 1, c: 2, f: 3 })]).then(renderFood)"); a.wait()
ok('avisa lo que no tiene dato', '1 alimento sin dato' in text('.fd-fiber'), text('.fd-fiber'))
ok('sin dato no es cero', a.ev("sumEntries([normalizeFoodEntry({ fecha: todayISO(), name: 'x', kcal: 1 })]).noFib === 1 && normalizeFood({ id: 'c:1', name: 'x', kcal: 1 }).fib === null"))
ok('producto guardado antes la busca en la lista', a.ev("""(() => { const p = WTFoods.products().find((x) => x.fib > 1); customFoods.push(normalizeFood({ ...p, fib: undefined }));
  const r = fibOf({ foodId: p.id, unit: p.unit, amount: 100 }); customFoods.pop(); return r === p.fib; })()"""))
# crudo o cocido
P.click('[data-add-meal="almuerzo"]'); a.wait(); P.fill('#foodSearch', 'arroz blanco'); a.wait(400)
P.click('[data-food="b:arroz-blanco"]'); a.wait()
P.click('[data-portion="-1"]'); P.click('#foodQty'); P.fill('#foodQty', '80'); P.click('[data-weighed="crudo"]'); a.wait()
ok('lo escrito se respeta', P.input_value('#foodQty') == '80', P.input_value('#foodQty'))
ok('explica la conversión', '225 g ya cocido' in text('#foodWeighedText'), text('#foodWeighedText'))
ok('calorías del arroz crudo', text('.fdn-main b') == '292', text('.fdn-main b'))
a.shot('fibra-2-crudo'); P.click('#btnFoodSave'); a.wait(400)
e = a.ev("foodLog[foodLog.length - 1]")
ok('se guarda', e.get('weighed') == 'crudo' and e['qty'] == 80 and round(e['amount']) == 225, e)
ok('se guarda con su respaldo', a.ev("(() => { const e = foodLog[foodLog.length - 1], r = normalizeFoodEntry(JSON.parse(JSON.stringify(e))); return r.weighed === 'crudo' && r.fib === e.fib; })()"))
ok('la próxima vez propone lo mismo', '80 g en crudo' in P.inner_text('[data-food="b:arroz-blanco"]'), P.inner_text('[data-food="b:arroz-blanco"]'))
a.ev("closeOverlay('sheetFoodPicker')"); a.wait()
ok('en el diario', '80 g en crudo' in text('#foodMeals'))
a.shot('fibra-1-dia', full=True)
P.click(f'[data-entry="{e["id"]}"]'); a.wait()
ok('al editar sigue en crudo', P.input_value('#foodQty') == '80' and 'active' in P.get_attribute('[data-weighed="crudo"]', 'class'))
P.click('[data-weighed="cocido"]'); a.wait(); ok('corregir a cocido', text('.fdn-main b') == '104', text('.fdn-main b'))
P.click('[data-portion="0"]'); ok('por porción es como está', 'active' in P.get_attribute('[data-weighed="cocido"]', 'class'))
P.click('[data-weighed="crudo"]'); ok('desde la porción pasa al equivalente', P.input_value('#foodQty') == str(round(a.ev('fd.portions[0].g') / 2.81)), P.input_value('#foodQty'))
a.ev("closeOverlay('sheetFoodDetail')")
a.ev("openFoodDetail(WTFoods.find('b:palta'))"); a.wait(); ok('solo donde corresponde', P.locator('#foodWeighed').is_hidden()); a.ev("closeOverlay('sheetFoodDetail')")
a.ev("openFoodDetail(WTFoods.find('b:pechuga-cruda'))"); a.wait(); P.click('[data-portion="-1"]'); P.fill('#foodQty', '73'); P.click('[data-weighed="cocido"]')
ok('de cocido a crudo', '100 g en crudo' in text('#foodWeighedText'), text('#foodWeighedText')); a.ev("closeOverlay('sheetFoodDetail')")
a.ev("openFoodForm({ name: 'Mi pan' })"); a.wait()
for k, v in {'Kcal': '250', 'P': '9', 'C': '45', 'F': '3', 'Fib': '6,5'}.items(): P.fill(f'#foodForm{k}', v)
a.shot('fibra-3-crear'); P.click('#btnSaveFood'); a.wait(); ok('fibra en alimento propio', a.ev("customFoods.at(-1).fib") == 6.5)
a.end()
