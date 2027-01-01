import sys, json; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from base import App
a = App(sys.argv[1], sys.argv[2], extra_args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=/tmp/cam/codigo.mjpeg'], perms=['camera'])
P, ev = a.page, a.ev
YOG = {"code": "7802920011400", "product_name": "Yoghurt Protein Plus! Natural Endulzado", "product_name_es": "Yoghurt Protein Plus! Natural Endulzado", "brands": "Colun", "quantity": "150g", "product_quantity": 150, "product_quantity_unit": "g", "serving_quantity": 150, "serving_size": "150g",
       "nutriments": {"energy-kcal_100g": 56, "proteins_100g": 7.4, "carbohydrates_100g": 5.6, "fat_100g": 0.2, "energy_100g": 228.4}}
N = {"energy-kcal_100g": 100.0, "energy-kj_100g": 418.33, "fat_100g": 0.375, "carbohydrates_100g": 14.9166666666667, "proteins_100g": 9.25}
RAPIDO = [{"code": "0842000037606", "brands": ["xx:soprole"], "quantity": "200 ml", "product_name": "Soprole protein+ Leche Semidescremada Con Cacao", "nutriments": N},
          {"code": "1818860004897", "brands": ["xx:soprole"], "quantity": "170 ml", "product_name": "Soprole Protein+ Leche Cultivada Sabor Frutilla", "nutriments": N},
          {"code": "7802900004897", "brands": ["xx:soprole"], "quantity": "170 ml", "product_name": "Soprole Protein+ Leche Cultivada Sabor Frutilla", "nutriments": N},
          {"code": "8445291716841", "brands": ["xx:MCKAY"], "quantity": "116g", "product_name": "TRITON SABOR VAINILLA", "nutriments": N},
          {"code": "7802230086976", "product_name": "Triton Chocolate"}]
modo = {'v': 'ok'}; pedidos = []
def off(route):
    u = route.request.url; pedidos.append(u)
    if modo['v'] == 'caido': return route.fulfill(status=503, body='<html>Service unavailable</html>')
    if 'search.openfoodfacts.org' in u:
        if modo['v'] == 'todo-caido': return route.fulfill(status=502, body='bad gateway')
        hits = RAPIDO if 'leche' in u or 'triton' in u else []
        return route.fulfill(json={"hits": hits, "count": len(hits), "timed_out": False})
    if 'search.pl' in u and modo['v'] in ('saturado', 'todo-caido'): return route.fulfill(status=503, body='<html>Service Temporarily Unavailable</html>')
    if 'search.pl' in u:
        prods = [YOG, {"code": "7802920009803", "brands": "Colun"}, {**YOG, "code": "7802920010199", "product_name_es": "yoghurt Protein 18g Chirimoya", "nutriments": {"energy_100g": 360.26, "proteins_100g": "9.47", "carbohydrates_100g": 10, "fat_100g": 0.79}}] if 'chile' in u else []
        return route.fulfill(json={"count": len(prods), "products": prods})
    if '7802920011400' in u: return route.fulfill(json={"status": 1, "product": YOG})
    if '7802920009803' in u: return route.fulfill(json={"status": 1, "product": {"code": "7802920009803", "product_name": "leche cultivada", "brands": "COLUN", "quantity": "1 L", "nutriments": {}}})
    return route.fulfill(status=404, json={"status": 0, "status_verbose": "product not found"})
P.route('**/openfoodfacts.org/**', off); P.route('**/world.openfoodfacts.org/**', off); P.route('**/search.openfoodfacts.org/**', off)

# utilidades puras
a.check('dígito verificador', ev("validBarcode('7802920011400') && !validBarcode('7802920011401') && validBarcode('96385074') && validBarcode('036000291452')"))
a.check('UPC-A pasa a 13 dígitos', ev("normalizeBarcode('036000291452','UPCA')") == '0036000291452')
a.check('UPC-E se expande', ev("normalizeBarcode('04252614','UPCE')") == '0042100005264', ev("normalizeBarcode('04252614','UPCE')"))

for raw, marca, cant, esperado in [('Colun • Yoghurt Protein Plus Sabor Frutilla 150G', 'Colun', '150G', 'Yoghurt Protein Plus Sabor Frutilla'), ('TRITON SABOR VAINILLA', 'Mckay', '116g', 'Triton sabor vainilla'),
        ('Yoghurt Platano Colún', 'Colun', '125g', 'Yoghurt Platano'), ('yoghurt Protein 18g Chirimoya', 'Colun', '150g', 'Yoghurt Protein 18g Chirimoya'), ('Leche entera 1 L', 'Soprole', '1 L', 'Leche entera'),
        ('Coca-Cola', 'Coca-Cola', '350 ml', 'Coca-Cola'), ('Coca Cola Zero', 'Coca-Cola', '1.5 l', 'Coca Cola Zero'), ('', 'X', '', ''), ('Milo', 'Nestlé', '400 g', 'Milo'), ('7 Up', '', '', '7 Up')]:
    r = a.page.evaluate('([n, m, c]) => tidyOffName(n, m, c)', [raw, marca, cant]); a.check(f'nombre: {raw or "(vacío)"}', r == esperado, r)
for raw, esperado in [(['xx:soprole'], 'Soprole'), ('McKay', 'McKay'), ('COLUN, Protein', 'Colun'), (None, ''), ('la crianza', 'La Crianza')]:
    r = a.page.evaluate('(b) => tidyOffBrand(b)', raw); a.check(f'marca: {raw}', r == esperado, r)
P.click('.nav-btn[data-tab="comida"]'); a.shot('s1-diario')
# La cámara con galería: se ve, saca la foto y se apaga
ev("window.__foto=null;takePhoto((f)=>{window.__foto=f})"); P.wait_for_selector('#camScreen.live'); a.wait(400); P.screenshot(path=f'{a.out}/camara.png')
ev("window.__pista=cam.stream.getTracks()[0]"); P.click('#btnCamShoot'); a.wait(500)
a.check('saca la foto y suelta la cámara', ev("Boolean(__foto&&__foto.size>1000)&&__pista.readyState==='ended'&&cam===null&&!overlayStack.includes('camScreen')"))
ev("takePhoto(()=>{})"); P.wait_for_selector('#camScreen.live'); ev('wtHandleBack()'); a.wait(200); a.check('atrás la cierra', ev("cam===null&&!overlayStack.includes('camScreen')"))
ev('openScanner()'); a.wait(700); P.screenshot(path=f'{a.out}/s2-camara.png')
P.wait_for_function("document.getElementById('scanScreen').classList.contains('hidden') && !document.getElementById('sheetFoodDetail').classList.contains('hidden')", timeout=15000)
a.check('lee el código con la cámara y abre el producto', 'Protein Plus' in P.inner_text('#foodDetailTitle'), P.inner_text('#foodDetailTitle'))
a.check('una porción de 150 g = 84 kcal y 11,1 g', P.inner_text('#foodDetailNums .fdn-main b') == '84' and '11,1' in P.inner_text('#foodDetailNums'), P.inner_text('#foodDetailNums').replace('\n', ' '))
a.check('la cámara queda apagada', ev("scan === null && document.getElementById('scanVideo').srcObject === null"))
a.check('sin usar no se guarda', ev('customFoods.length') == 0); a.shot('s3-producto')
P.click('#btnFoodSave'); a.wait(400); a.check('al agregarlo queda guardado', ev("customFoods.length === 1 && customFoods[0].barcode === '7802920011400' && foodLog.length === 1"))
a.check('muestra la fuente ODbL', 'ODbL' in P.text_content('#pfFuentes'))

n = len(pedidos); modo['v'] = 'caido'
ev('openScanner()'); P.wait_for_selector('#sheetFoodDetail:not(.hidden)', timeout=15000); a.wait(300)
a.check('la segunda vez no necesita internet', len(pedidos) == n)
P.click('[data-close-sheet="sheetFoodDetail"]')

# número a mano y casos malos (sin cámara delante: se tapa el lector)
ev("readFrame = async () => ''")
ev('openScanner()'); a.wait(600); P.fill('#scanCode', '7802920011401'); P.click('#btnScanCode'); a.wait(150)
a.check('número mal escrito avisa', 'no calza' in P.inner_text('#scanStatus'), P.inner_text('#scanStatus'))
P.fill('#scanCode', '7801620001285'); P.click('#btnScanCode'); a.wait(600)
a.check('servidor caído: avisa y deja reintentar', 'no respondió' in P.inner_text('#scanStatus') and P.is_visible('#btnScanCode'), P.inner_text('#scanStatus')); a.shot('s4-caido')
modo['v'] = 'ok'; P.click('#btnScanCode'); a.wait(600)
a.check('producto desconocido abre el formulario con el código', P.is_visible('#sheetFoodForm') and '7801620001285' in P.inner_text('#foodFormNote'), P.inner_text('#foodFormNote')); a.shot('s5-desconocido')
P.fill('#foodFormName', 'Bebida de prueba'); P.click('[data-food-basis="ml"]'); P.fill('#foodFormKcal', '42'); P.fill('#foodFormC', '10,5'); P.fill('#foodFormGrams', '350'); P.click('#btnSaveFood'); a.wait(500)
a.check('creado: pasa a elegir cantidad', P.is_visible('#sheetFoodDetail') and P.inner_text('#foodDetailNums .fdn-main b') == '147', P.inner_text('#foodDetailNums .fdn-main b'))
P.click('[data-close-sheet="sheetFoodDetail"]'); ev('openScanner()'); a.wait(400); P.fill('#scanCode', '7801620001285'); P.click('#btnScanCode'); a.wait(500)
a.check('la próxima vez se reconoce solo', P.inner_text('#foodDetailTitle') == 'Bebida de prueba'); P.click('[data-close-sheet="sheetFoodDetail"]')
ev('openScanner()'); a.wait(400); P.fill('#scanCode', '7802920009803'); P.click('#btnScanCode'); a.wait(600)
a.check('producto sin tabla: formulario con nombre y marca', P.input_value('#foodFormName') == 'Leche cultivada' and P.input_value('#foodFormBrand') == 'Colun' and ev("ff.basis") == 'ml', P.input_value('#foodFormName') + ' / ' + P.input_value('#foodFormBrand'))
P.click('[data-close-sheet="sheetFoodForm"]')
cod = '200123400' + '000'; cod += str((10 - sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(cod)) % 10) % 10)
ev('openScanner()'); a.wait(400); P.fill('#scanCode', cod); P.click('#btnScanCode'); a.wait(600)
a.check('código interno del supermercado', 'interno' in P.inner_text('#foodFormNote') and ev('ff.barcode') == ''); P.click('[data-close-sheet="sheetFoodForm"]')

# atrás cierra la cámara
ev('openScanner()'); a.wait(500); ev('window.wtHandleBack()'); a.wait(200)
a.check('atrás cierra el escáner y apaga la cámara', ev("overlayStack.length === 0 && scan === null"))

# búsqueda en internet
P.click('[data-add-meal="desayuno"]'); P.fill('#foodSearch', 'yogurt protein colun'); a.wait(); a.shot('s6-ofrece-internet')
P.click('[data-off-search]'); a.wait(600); a.shot('s7-internet')
txt = P.inner_text('#foodPickerList'); a.check('resultados de internet, sin los incompletos', 'Open Food Facts' in txt and 'Chirimoya' in txt, txt.replace('\n', ' ')[-160:])
a.check('kJ se pasa a kcal', ev("Math.round(offFoods.get('off:7802920010199').kcal)") == 86)
P.click('#foodPickerList [data-quick="off:7802920010199"]'); a.wait(400)
a.check('agregar desde internet lo guarda', ev("customFoods.some((x) => x.id === 'off:7802920010199') && foodLog.at(-1).name.includes('Chirimoya')"))
P.click('#foodPickerList [data-food="off:7802920010199"]'); a.wait(300); P.click('#btnFoodEdit'); a.wait(300); P.fill('#foodFormP', '9'); P.click('#btnSaveFood'); a.wait(400)
a.check('corregir con la etiqueta', ev("customFoods.find((x) => x.id === 'off:7802920010199').p === 9 && customFoods.find((x) => x.id === 'off:7802920010199').source === 'propio'"))
ev("while (overlayStack.length) closeTopOverlay()"); P.reload(); a.wait(900); a.check('todo queda guardado', ev('customFoods.length') == 3)
# permiso negado
ev("(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('x', 'NotAllowedError'); }; })()"); ev("switchTab('comida')"); ev('openScanner()'); a.wait(300)
a.check('sin permiso: explica y deja escribir', 'permiso' in P.inner_text('#scanStatus') and P.is_visible('#scanCode')); a.shot('s8-sin-permiso')
# porciones según el envase
for q, u, sv, esperado in [(1000, 'ml', None, 'vaso:200'), (350, 'ml', None, 'envase:350'), (1000, 'g', None, ''), (40, 'g', 40, 'porción:40'), (126, 'g', 31.5, 'porción:31.5,envase:126'), (1000, 'ml', 200, 'porción:200')]:
    r = a.page.evaluate("([q, u, s]) => foodFromOff({ code: '1', product_name: 'Cosa rica', brands: 'X', product_quantity: q, product_quantity_unit: u, serving_quantity: s, nutriments: { 'energy-kcal_100g': 50 } }).food.portions.map((p) => p.label + ':' + p.g).join(',')", [q, u, sv]); a.check(f'porciones {q} {u} / {sv}', r == esperado, r)
# la lupa del teclado busca en internet solo si la app no lo tiene; favoritos mezclados no llevan títulos vacíos
ev("switchTab('comida')"); a.wait(200)
P.evaluate("while (overlayStack.length) closeTopOverlay()"); a.wait(300)
P.click('[data-add-meal="desayuno"]'); P.fill('#foodSearch', 'huevo'); P.press('#foodSearch', 'Enter'); a.wait(400); a.check('Enter con resultados no busca en internet', ev('fp.online === null') and ev("document.activeElement.id !== 'foodSearch'"))
P.fill('#foodSearch', 'zzqwx kfjr'); P.press('#foodSearch', 'Enter'); a.wait(600); a.check('Enter sin resultados busca en internet', ev("fp.online && fp.online.query === 'zzqwx kfjr'"))
P.fill('#foodSearch', ''); ev("void (foodFavs = ['b:pechuga', 'b:bk-stacker-doble', 'b:manzana', 'b:palta'])"); P.click('[data-food-filter="favoritos"]'); a.wait(300)
a.check('favoritos sin títulos', ev("document.querySelectorAll('#foodPickerList .picker-group').length === 0 && document.querySelectorAll('#foodPickerList .fp-item').length === 4"))
a.check('ninguna categoría tiene títulos vacíos', ev("FOODS().CATEGORIES.every((c) => { setFoodFilter(c.id); return [...document.querySelectorAll('#foodPickerList .picker-group')].every((x) => x.textContent.trim()); })"))
# buscador principal saturado: usa el rápido; con los dos caídos avisa
for m in ('saturado', 'todo-caido', 'ok'):
    modo['v'] = m; r = a.page.evaluate("async () => { offFoods.clear(); try { return (await searchOff('leche soprole')).map((f) => f.barcode + ' ' + f.name + ' (' + f.brand + ')'); } catch (e) { return String(e); } }")
    if m == 'saturado': a.check('buscador saturado usa el de respaldo', r[0].startswith('7802900004897 Protein+ Leche Cultivada') and len(r) == 3 and 'Mckay' in r[-1], r)
    elif m == 'todo-caido': a.check('los dos caídos: error', 'HTTP 50' in str(r), r)
    else: a.check('buscador normal', isinstance(r, list) and len(r) == 2, r)
modo['v'] = 'saturado'
a.errors = [e for e in a.errors if not any(x in e for x in ('502', '503', '404'))]
a.end()
