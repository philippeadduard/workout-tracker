"""IA con respuestas inventadas (nunca llama a Google): clave, coach, foto del plato y errores. python3 ia.py url carpeta"""
import sys, json, io
from PIL import Image, ImageDraw
from base import App
a = App(sys.argv[1], sys.argv[2], perms=[]); P, ev = a.page, a.ev
def plato(f): P.click('#btnPlateCamera'); a.wait(250); P.set_input_files('#inputGallery', f)
sent, reply = [], {'status': 200, 'out': {}}
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
def google(route):
    q = route.request
    if q.method == 'OPTIONS': return route.fulfill(status=200, headers=CORS)
    if q.method == 'GET':
        ok = q.headers.get('x-goog-api-key', '').startswith('buena')
        return route.fulfill(status=200 if ok else 400, headers=CORS, json={'models': []} if ok else {'error': {'details': [{'reason': 'API_KEY_INVALID'}]}})
    sent.append((q.url, q.post_data_json))
    if '/servidor' in q.url:
        reply['heads'] = q.headers
        return route.fulfill(status=429 if 'error' in reply['server'] else 200, headers=CORS, json=reply['server'])
    s = reply['status'](len(sent)) if callable(reply['status']) else reply['status']
    if s != 200: return route.fulfill(status=s, headers=CORS, json={'error': {'message': 'x'}})
    route.fulfill(status=200, headers=CORS, json={'candidates': [{'content': {'parts': [{'text': 'pienso', 'thought': True}, {'text': json.dumps(reply['out'])}]}}]})
P.route('https://generativelanguage.googleapis.com/**', google)
im = Image.new('RGB', (1600, 1200), '#6b4a32'); d = ImageDraw.Draw(im)
d.ellipse((330, 130, 1270, 1070), fill='#f4f1ea'); d.ellipse((420, 220, 1180, 980), fill='#e6e1d6')
d.ellipse((470, 330, 820, 800), fill='#fbfaf4'); d.rounded_rectangle((810, 350, 1100, 640), 90, fill='#b9773a'); d.ellipse((760, 670, 1080, 900), fill='#7fa544')
b = io.BytesIO(); im.save(b, 'JPEG'); foto = {'name': 'plato.jpg', 'mimeType': 'image/jpeg', 'buffer': b.getvalue()}
a.check('la app parte con el servidor puesto', ev("AI_SERVER.startsWith('https://')")); ev("AI_SERVER='';renderAi()")   # primero, el camino con clave propia
real = lambda: [e for e in a.errors if 'Failed to load resource' not in e]

tab = lambda: (P.click('#navCoach'), a.wait(350))
ev("(()=>{window._p=profile;profile={...profile,birthYear:0}})()"); tab(); a.check('sin edad la pide', 'edad' in P.inner_text('#coachLog') and not P.is_visible('#coachFoot')); P.click('[data-coach-gate]'); a.wait(300); a.check('y lleva a Mis datos', ev("document.getElementById('pfDatos').open&&activeTab==='ajustes'")); ev("profile=_p")
tab(); P.click('[data-coach-gate]'); a.wait(400); a.check('sin clave ni servidor lleva a Perfil', ev("activeTab") == 'ajustes' and P.is_visible('#aiKeyInput'))
ev("document.getElementById('pfIA').scrollIntoView()"); ev("scrollBy(0,-90)"); a.shot('ia-perfil')
P.fill('#aiKeyInput', 'mala-clave-de-mentira-123'); P.click('#btnAiKey'); a.wait(400); a.check('una clave mala no se guarda', ev("aiKey") == '' and 'no sirve' in P.inner_text('#toast'))
P.fill('#aiKeyInput', 'buena-clave-de-mentira-123'); P.click('#btnAiKey'); a.wait(400); a.check('la buena sí, y no va en el respaldo', ev("aiKey").startswith('buena') and P.is_visible('#aiKeySaved') and 'buena-clave' not in ev("buildJsonBackup()"))
P.reload(); a.wait(900); a.check('sigue al volver a abrir', ev("aiKey").startswith('buena'))

# Coach: cambios buenos y malos mezclados
tab(); a.check('la primera vez avisa qué se manda', 'Google' in P.inner_text('#coachLog') and not P.is_visible('#coachFoot')); a.shot('ia-aviso'); P.click('[data-coach-gate]'); a.wait(400); a.check('y después deja conversar', P.is_visible('#coachFoot') and ev("document.querySelector('.coach-foot').getBoundingClientRect().bottom<=document.querySelector('.bottom-nav').getBoundingClientRect().top")); a.shot('ia-coach-inicio')
r = ev("(()=>{const r=routines.find(x=>x.id==='ppl-push');const L=CAT().EXERCISES.filter(e=>coachFits(e)&&!e.equipment.includes('polea')&&!r.items.some(i=>i.name===e.name));return {id:r.id,it:r.items.map(i=>i.name),libre:L.filter(e=>e.primary[0]==='pectoral').map(e=>e.name),polea:CAT().EXERCISES.find(e=>e.equipment.includes('polea')).name}})()")
antes = ev("JSON.stringify(routines)")
C = lambda accion, ej, **k: {'accion': accion, 'rutina': r['id'], 'ejercicio': ej, 'motivo': k.pop('motivo', 'Prueba.'), **k}
reply['out'] = {'respuesta': 'Tu press banca lleva tres semanas en el mismo peso. Yo cambiaría un ejercicio de pecho para darle un estímulo distinto y subiría las repeticiones en hombros.', 'cambios': [
    C('cambiar', r['it'][1], nuevo=r['libre'][0], motivo='Trabaja el pecho en otro ángulo y descansa el hombro.'),
    C('ajustar', r['it'][2], series=9, reps='10-12', descanso=100, motivo='Subes repeticiones antes que peso.'),
    C('cambiar', r['it'][0], nuevo='Ejercicio Inventado'), C('agregar', r['polea']), C('quitar', 'No Está'), {**C('quitar', r['it'][0]), 'rutina': 'otra'}, 'basura']}
P.click('[data-coach-ask]'); a.wait(700)
a.check('muestra solo los cambios posibles', P.locator('.cc').count() == 2, P.locator('.cc').count())
a.shot('ia-coach')
q = json.dumps(sent[-1][1], ensure_ascii=False)
a.check('manda rutinas y series, no datos personales', 'Press Banca' in q and '2003' not in q and '178' not in q and '79.' not in q and 'male' not in q)
a.check('con todo el equipo, el catálogo entero cabe en lo que se manda', ev("(()=>{const q=settings.equipment;settings.equipment=ALL_EQUIPMENT.slice();const t=coachContext();settings.equipment=q;return CAT().EXERCISES.every(e=>t.includes(e.name))&&t.length<20000})()"))
P.locator('[data-coach-yes]').first.click(); a.wait(400); a.check('aplicar cambia ese ejercicio', ev(f"routines.find(x=>x.id==='{r['id']}').items[1].name") == r['libre'][0])
P.click('#toastAction'); a.wait(400); a.check('deshacer lo devuelve igual', ev("JSON.stringify(routines)") == antes)
P.locator('[data-coach-yes]').nth(1).click(); a.wait(400); it = ev(f"routines.find(x=>x.id==='{r['id']}').items[2]"); a.check('nunca más de 3 series, con reps y descanso válidos', it['sets'] == 3 and it['reps'] == '10–12' and it['rest'] in (90, 120), it)
P.locator('[data-coach-no]').first.click(); a.wait(200); a.check('descartar no cambia nada', ev(f"routines.find(x=>x.id==='{r['id']}').items[1].name") == r['it'][1])
reply['out'] = {'respuesta': 'Es un press inclinado. <b>Ojo</b> con los hombros.', 'cambios': []}
P.click('#btnCoachPhoto'); a.wait(500); a.check('sin cámara queda la galería', 'elige una foto' in P.inner_text('#camStatus') and P.is_visible('#btnCamGallery') and not P.is_visible('#btnCamShoot')); a.shot('ia-camara-sin')
P.set_input_files('#inputGallery', foto); a.wait(500); a.check('la foto elegida queda puesta', not P.is_visible('#camScreen') and P.locator('#coachShots img').count() == 1); P.fill('#coachText', '¿Qué es esto?'); P.click('#btnCoachSend'); a.wait(600)
a.check('ve una foto y no interpreta HTML', 'inlineData' in json.dumps(sent[-1][1]) and P.locator('.cm.coach b').count() == 0); a.shot('ia-coach-foto')
n = len(sent); reply['status'] = lambda i: 429 if i == n + 1 else 200
P.fill('#coachText', 'Otra'); P.click('#btnCoachSend'); a.wait(600); a.check('si un modelo se agota, usa el siguiente', len(sent) == n + 2 and sent[-1][0] != sent[-2][0] and P.locator('.cm.coach').count() == 3)
reply['status'] = 429; P.fill('#coachText', 'Más'); P.click('#btnCoachSend'); a.wait(600); a.check('límite agotado: lo dice y deja reintentar', 'uso gratis' in P.inner_text('#coachLog') and P.is_enabled('#btnCoachSend'))
reply['status'] = 200; P.click('[data-coach-retry]'); a.wait(600); a.check('reintentar sirve', P.locator('.cm.coach').count() == 4)
P.click('.nav-btn[data-tab="progreso"]'); tab(); a.check('la conversación sigue al volver', P.locator('.cm.coach').count() == 4); P.click('#headerStreak'); a.wait(200); a.check('empezar de nuevo la borra', ev("aiChat.length") == 0 and P.locator('#coachChips button').count() == 4)

# Comida contada al coach: la app saca la cuenta y se agrega con un toque
N = lambda nombre, g, kcal, p, c, f, s=True: {'nombre': nombre, 'cantidad': g, 'unidad': 'g', 'kcal': kcal, 'proteinas': p, 'carbohidratos': c, 'grasas': f, 'seguro': s}
FL = "foodLog.map(e=>e.name+' '+e.amount)"; antes = ev(FL)
reply['out'] = {'alimentos': [N('Papas fritas de bolsa', 50, 536, 6, 53, 34), N('Picoteo raro', 40, 480, 20, 40, 25, False)], 'respuesta': '¿Era ese picoteo?', 'cambios': []}
P.click('#btnCoachPhoto'); a.wait(400); P.set_input_files('#inputGallery', foto); a.wait(400); P.fill('#coachText', 'anoche cené una porción de papas y de eso'); P.click('#btnCoachSend'); a.wait(600)
a.check('calcula lo que dice que comió', ev("aiChat.at(-1).food.items.length") == 2 and 'Once o cena' in P.inner_text('.cc-food') and 'Revísalo' in P.inner_text('.cc-food') and ev(FL) == antes, P.inner_text('.cc-food')); a.shot('ia-coach-comida')
M = lambda n, c, m, g, k: ev(f"readPlateItem({json.dumps({'nombre': n, 'cuantas': c, 'medida': m, 'cantidad': g, 'kcal': k, 'unidad': 'g', 'proteinas': 1, 'carbohidratos': 1, 'grasas': 1, 'seguro': True})}).amount")
pesos = [M('aceitunas verdes', 2, 'unidad', 30, 145), M('cerezas', 18, 'unidad', 100, 55), M('papas fritas de paquete', 1, 'puñado', 50, 536), M('palta', .5, 'unidad', 75, 160), M('huevo duro', 2, 'unidad', 90, 150), M('marraqueta con palta', 1, 'unidad', 170, 220)]
a.check('unidades y medidas pesan lo del catálogo', pesos == [9, 144, 28, 70, 100, 200], pesos); a.check('no confunde snacks de maní con galletas ni chocolate', ev("plateMatch('snacks de maní','g',500)") is None and ev("plateMatch('papas fritas','g',536).id+plateMatch('té','ml',1).id") == 'b:papas-chipsb:te'); a.check('sin medida, o muy lejos, queda lo estimado', [M('palta', 0, '', 62, 160), M('cerezas', 1, 'taza', 20, 55), M('cosa rara', 2, 'unidad', 60, 200)] == [60, 20, 60])
D = lambda t: ev(f"(()=>{{const m=mealSaid({json.dumps(t)});return m.meal+(m.fecha?' ayer':'')}})()"); dichos = [D('ayer almorcé cazuela'), D('anoche 2 completos'), D('tomé once: té'), D('once aceitunas'), D('un puñado de papas'), D('desayuné huevos')]
a.check('en qué comida y qué día, según lo escrito', dichos == ['almuerzo ayer', 'once ayer', 'once', '', '', 'desayuno'] and 'Ayer, Once o cena' in P.inner_text('.cc-food'), dichos)
P.click('[data-coach-edit]'); a.wait(300); a.shot('ia-coach-ajustar'); a.check('ajustar trae solo los gramos', P.locator('#plateList .pl-row').count() == 2 and not P.is_visible('#btnPlateCamera') and not P.is_visible('#btnPlateAgain') and not P.is_visible('#plateNote'))
P.locator('#plateList [data-plate-step][data-d="10"]').first.click(); P.click('#btnPlateSave'); a.wait(500); a.check('en Comida quedan las mismas calorías y macros', ev("(()=>{const f=aiChat.filter(m=>m.food).pop().food,l=foodLog.filter(e=>f.ids.includes(e.id)),t=sumEntries(l),c=plateSum(f.items);return l.length===f.items.length&&['kcal','p','c','f'].every(k=>Math.abs(t[k]-c[k])<0.5)&&l.every(e=>e.meal==='once'&&e.fecha===shiftISO(todayISO(),-1))})()")); a.check('queda en el diario con lo ajustado', len(ev(FL)) == len(antes) + 2 and ev(FL)[-2].endswith(' 60') and 'Agregado' in P.inner_text('.cc-food'), ev(FL))
reply['out'] = {'alimentos': [N('Papas fritas de bolsa', 30, 536, 6, 53, 34)], 'corrige': True, 'respuesta': 'Corregido.', 'cambios': []}
P.fill('#coachText', 'eran menos papas'); P.click('#btnCoachSend'); a.wait(600); a.check('le recuerda lo calculado', 'Alimentos calculados' in json.dumps(sent[-1][1])); P.click('[data-coach-eat]'); a.wait(500); a.check('corregir reemplaza, no suma', len(ev(FL)) == len(antes) + 1, ev(FL))
P.click('#toastAction'); a.wait(500); a.check('deshacer devuelve lo de antes', len(ev(FL)) == len(antes) + 2 and P.is_visible('[data-coach-eat]'), ev(FL)); ev("(async()=>{await removeEntries(foodLog.filter(e=>e.name.startsWith('Papas fritas')||e.name==='Picoteo raro').map(e=>e.id));newCoachChat()})()"); a.wait(200)

# Comidas con lo que hay en casa: varias fotos, un uso por cada una
tab(); ev("(()=>{window._g=foodGoal;foodGoal=normalizeGoal({manual:true,kcal:2200,protein:140,objective:'mantener'});window._l=foodLog;foodLog=[]})()"); P.click('[data-coach-cook]'); a.wait(400); P.set_input_files('#inputGallery', [foto, foto]); a.wait(700)
a.check('carga varias a la vez y dice cuánto gasta', P.locator('#coachShots img').count() == 2 and '2 fotos' in P.inner_text('#coachCost') and 'cocino' in P.input_value('#coachText'), P.inner_text('#coachCost'))
P.click('[data-shot-add]'); a.wait(400); P.set_input_files('#inputGallery', [foto] * 5); a.wait(1200); a.check('máximo cinco', ev('aiPhotos.length') == 5 and not P.locator('[data-shot-add]').count() and 'Máximo' in P.inner_text('#toast'))
for _ in range(2): P.locator('[data-shot-del]').last.click()
ev("(()=>{window._k=aiKey;aiKey='';AI_SERVER='https://generativelanguage.googleapis.com/servidor';aiUsed={day:aiDay(),n:8};renderCoach()})()"); n = len(sent); P.click('#btnCoachSend'); a.wait(300)
a.check('si no alcanza lo dice antes de mandar', len(sent) == n and 'No te alcanza' in P.inner_text('#coachCost') and 'Te quedan 2 usos' in P.inner_text('#toast') and ev('aiPhotos.length') == 3); a.shot('ia-refri-fotos')
ev("(()=>{aiUsed={day:aiDay(),n:2};renderCoach()})()"); D_ = lambda n, *f: {'nombre': n, 'minutos': 20, 'preparacion': 'Dora el pollo hasta que quede bien cocido. Mezcla con el arroz y la palta.', 'ingredientes': list(f)}
U = lambda n, c, m, *r: {**N(n, *r), 'cuantas': c, 'medida': m}
reply['server'] = {'text': json.dumps({'alimentos': [], 'tiene': ['pollo', 'huevos'], 'comidas': [D_('Arroz con pollo y palta', N('arroz blanco cocido', 180, 130, 2.7, 28, .3), N('pechuga de pollo a la plancha', 150, 165, 31, 0, 3.6), U('palta', .5, 'unidad', 70, 160, 2, 8.5, 14.7)), D_('Omelette con tomate', U('huevo duro', 3, 'unidad', 150, 155, 13, 1, 11), N('tomate', 100, 18, .9, 3.9, .2)), D_('Vacía'), 'basura'], 'respuesta': 'Vi pollo, arroz, huevos, tomate y palta.', 'cambios': []})}
P.click('#btnCoachSend'); a.wait(700); q = sent[-1][1]
a.check('van las tres y gasta tres', len(q['turns'][-1]['photos']) == 3 and ev('aiLeft()') == 5 and '2200' not in json.dumps(q))
a.check('arma las comidas', P.locator('.cc-food').count() == 2 and 'Te quedaban 2.200 kcal' in P.inner_text('.cc-left') and 'Dora el pollo' in P.inner_text('#coachLog')); a.shot('ia-refri')
a.check('la porción se ajusta a lo que queda, lo contado no', ev("(()=>{const [a,b]=aiChat.at(-1).meals;return a.items[0].amount!==180&&a.items[2].amount===70&&b.items[0].amount===150})()") and ev("(()=>{const i=[{food:{basis:100,kcal:100,p:0,c:0,f:0,unit:'g'},amount:200,said:null}];return [fitDish(i,0),fitDish(i,50),fitDish(i,240),fitDish(i,900)].map(x=>x[0].amount).join()})()") == '200,140,240,280')
P.locator('[data-coach-eat]').nth(1).click(); a.wait(500); a.check('agrega solo la elegida', ev('foodLog.length') == 2 and P.locator('[data-coach-eat]').count() == 1)
reply['server'] = {'text': json.dumps({'alimentos': [], 'comidas': [], 'respuesta': 'Claro.', 'cambios': []})}; P.fill('#coachText', 'sin huevo'); P.click('#btnCoachSend'); a.wait(600); q = sent[-1][1]
a.check('al seguir recuerda fotos y comidas, por un uso', ev('aiLeft()') == 4 and len(q['turns'][0]['photos']) == 3 and 'Tiene: pollo, huevos. Comidas propuestas: Arroz con pollo' in q['turns'][1]['text'])
reply['server'] = {'error': 'persona', 'quedan': 1}; P.click('#btnCoachPhoto'); a.wait(400); P.set_input_files('#inputGallery', [foto, foto]); a.wait(600); P.click('#btnCoachSend'); a.wait(600); a.check('el servidor manda en cuántos quedan', ev('aiLeft()') == 1 and 'Te queda 1 uso' in P.inner_text('#coachLog'))
ev("(async()=>{await removeEntries(foodLog.map(e=>e.id));foodLog=window._l;foodGoal=window._g;aiKey=window._k;AI_SERVER='';aiUsed={day:'',n:0};newCoachChat();renderAi()})()"); a.wait(200)

# Foto del plato
P.click('.nav-btn[data-tab="comida"]'); a.wait(300); ev("openFoodPicker('almuerzo')"); a.shot('ia-buscador')
reply['out'] = {'alimentos': [N('arr&oacute;z blanco cocido', 183, 130, 2.7, 28, .3), N('pechuga de pollo a la plancha', 150, 165, 31, 0, 3.6), N('Puré de arvejas de la casa', 90, 95, 5, 14, 2, False), N('Imposible', 100, 5000, 1, 1, 1)]}
P.click('#btnPlate'); a.wait(300); a.check('avisa el error antes de la foto', '30 %' in P.inner_text('#plateError')); a.shot('ia-error'); plato(foto); a.wait(900)
a.check('propone los alimentos con gramos', P.locator('.pl-row').count() == 3 and ev("plate.items[0].amount") == 185, ev("plate.items.map(i=>i.food.id+' '+i.food.name)")); a.shot('ia-plato')
a.check('usa los de la app si calzan', ev("plate.items[0].food.id.startsWith('b:')&&plate.items[2].food.id===''"))
a.check('la foto va achicada', ev("(async()=>{const i=new Image();i.src=plate.photo.url;await i.decode();return i.naturalWidth})()") == 1024)
P.fill('[data-plate-qty="1"]', '0'); a.check('sin cantidad no deja guardar', P.is_disabled('#btnPlateSave'))
P.fill('[data-plate-qty="1"]', '200'); P.locator('[data-plate-step="0"]').nth(1).click(); P.locator('[data-plate-del]').nth(2).click(); a.wait(200)
tot = ev("plateSum().kcal"); P.click('#btnPlateSave'); a.wait(500)
a.check('guarda lo ajustado en su comida', ev("dayEntries(todayISO(),'almuerzo').map(e=>e.amount).join()") == '195,200' and ev("sumEntries(dayEntries(todayISO(),'almuerzo')).kcal") == tot and P.is_visible('#btnFoodPickerDone'))
P.click('#toastAction'); a.wait(400); a.check('deshacer lo quita', ev("dayEntries(todayISO(),'almuerzo').length") == 0)
reply['out'] = {'alimentos': []}; P.click('#btnPlate'); a.wait(300); plato(foto); a.wait(700); a.check('sin comida lo dice', 'No encontré' in P.inner_text('#plateStatus') and not P.is_visible('#btnPlateSave'))
plato({'name': 'x.jpg', 'mimeType': 'image/jpeg', 'buffer': b'nada'}); a.wait(500); a.check('un archivo malo avisa', 'No pude abrir' in P.inner_text('#plateStatus'))
# Por el servidor compartido, sin clave
ev("(()=>{window._k=aiKey;aiKey='';AI_SERVER='https://generativelanguage.googleapis.com/servidor';renderAi()})()"); reply['server'] = {'text': json.dumps({'alimentos': [N('palta', 80, 160, 2, 8.5, 14.7)]})}
ev('renderAiLeft()'); a.check('parte con los 10', 'quedan 10 de 10' in P.inner_text('#sheetPlate .ai-left')); plato(foto); a.wait(800); a.check('una foto gasta uno', 'quedan 9 de 10' in P.inner_text('#sheetPlate .ai-left')); a.shot('ia-usos-plato')
reply['server'], ok_ = {'error': 'fallo'}, reply['server']; P.click('#btnPlateAgain'); a.wait(600); a.check('lo que falla no gasta', ev('aiLeft()') == 9); reply['server'] = ok_; P.click('#btnPlateAgain'); a.wait(600)
a.check('sin clave propia responde el servidor', P.locator('.pl-row').count() == 1 and 'x-goog-api-key' not in reply['heads'] and len(sent[-1][1]['id']) == 36 and 'sin poner nada' in ev("document.getElementById('aiKeyWhy').textContent"))
reply['server'] = {'error': 'persona'}; P.click('#btnPlateAgain'); a.wait(600); t = P.inner_text('#plateStatus'); a.check('tope por persona: en prueba y cuándo vuelve', '10 usos' in t and 'en prueba' in t and 'a las 0' in t, t); a.shot('ia-limite'); a.check('el contador queda en cero', ev('aiLeft()') == 0 and 'Sin usos' in P.inner_text('#sheetPlate .ai-left')); ev("aiUsed.day='2020-01-01'"); a.check('al otro día vuelven', ev('aiLeft()') == 10)
ev("aiUsed={day:aiDay(),n:3};switchTab('coach')"); ev("closeOverlay('sheetPlate');closeOverlay('sheetFoodPicker')"); a.wait(200); a.check('se ve en el coach', 'quedan 7 de 10' in P.inner_text('#coachFoot')); a.shot('ia-usos-coach'); ev("switchTab('comida')")
# El teléfono al que Workout Admin le quitó el tope ve el cupo de todos
n = len(sent); a.check('sin la app de admin no pregunta el cupo', ev("(async()=>{await checkAiPool();return aiPool})()") is None and len(sent) == n)
ev("window.AndroidNative={healthStatus:()=>'no',bodyApp:()=>true}"); reply['server'] = {'cupo': {'quedan': 929, 'de': 950}}; ev("switchTab('coach')"); a.wait(400); a.check('sin tope: ve el cupo de todos', 'Quedan 929 de 950 hoy' in P.inner_text('#coachFoot') and sent[-1][1] == {'id': ev('aiId')}, P.inner_text('#coachFoot')); a.shot('ia-sin-tope')
ev("window.AndroidNative.aiPhone=(id)=>{window._tel=id};document.dispatchEvent(new Event('visibilitychange'))"); a.check('al volver a la app le dice a la de admin cuál es este teléfono', ev('_tel===aiId'))
reply['server'] = {}; ev('checkAiPool()'); a.wait(300); a.check('si se lo devuelven, vuelven sus 10', 'quedan 7 de 10' in P.inner_text('#coachFoot')); ev("delete window.AndroidNative;switchTab('comida')")
# Un código de Workout Admin sube a 30
ev("switchTab('ajustes')"); a.wait(300); a.check('el código va cerrado en Perfil', P.is_visible('#pfCodigo') and not P.is_visible('#aiCodeInput')); P.locator('#pfCodigo').scroll_into_view_if_needed(); a.shot('ia-codigo-cerrado'); ev("openPerfilSection('pfCodigo')"); a.wait(400); P.fill('#aiCodeInput', 'abcd'); n = len(sent); P.click('#btnAiCode'); a.check('un código incompleto no se manda', len(sent) == n)
reply['server'] = {'error': 'codigo'}; P.fill('#aiCodeInput', 'abcd-efgh'); a.shot('ia-codigo'); P.click('#btnAiCode'); a.wait(400); a.check('un código malo lo dice', 'no sirve' in P.inner_text('#toast') and ev('aiCap') == 10 and sent[-1][1] == {'id': ev('aiId'), 'codigo': 'ABCDEFGH'}, P.inner_text('#toast'))
reply['server'] = {'tope': 30}; P.click('#btnAiCode'); a.wait(400); a.check('uno bueno lo sube a 30', ev('aiLeft()') == 27 and '30 usos' in P.inner_text('#pfCodigoSub') and not P.is_visible('#aiCodeForm') and ev("new Promise(r=>{const o=indexedDB.open('wt_db_v1');o.onsuccess=()=>{const g=o.result.transaction('settings').objectStore('settings').get('ai_cap');g.onsuccess=()=>{o.result.close();r(g.result?.value)}}})") == 30); a.shot('ia-codigo-listo')
ev("switchTab('coach')"); a.wait(300); a.check('y se ve en el coach', 'quedan 27 de 30' in P.inner_text('#coachFoot') and P.locator('#coachFoot .ai-left u.on').count() == 9); a.shot('ia-codigo-coach')
ev("setAiCap(undefined)"); a.wait(200); a.check('si se lo quitan, vuelve a 10', ev('aiLeft()') == 7); ev("switchTab('comida')")
a.check('la hora es la de Chile', ev("[aiRenews(new Date('2026-12-31T21:00:00Z')),aiRenews(new Date('2027-01-01T05:00:00Z'))].join()") == 'mañana a las 05:00,hoy a las 05:00')
a.check('cupo de todos: también en prueba', ev("aiErrorText(new AiError('todos'))").count('en prueba') == 1)
ev("(async()=>{setAge(16);await saveProfile();renderAi()})()"); a.wait(200); a.check('menores de 18 no la ven', ev("['pfIA','pfCodigo','navCoach','btnPlate'].every(i=>document.getElementById(i).classList.contains('hidden'))"))
P.click('.nav-btn[data-tab="comida"]'); a.wait(200); a.check('y la barra queda pareja', ev("[...document.querySelectorAll('.nav-btn:not(.hidden)')].map(b=>Math.round(b.getBoundingClientRect().width)).every((w,i,l)=>w===l[0]&&w>80)")); a.shot('ia-menor')
a.errors = real(); a.end()
