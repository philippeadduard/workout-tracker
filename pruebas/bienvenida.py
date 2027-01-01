"""Bienvenida: quien instala, quien ya la usaba, rutinas según equipo y la edad. python3 bienvenida.py url carpeta [ancho alto]"""
import sys
from base import App
U, O = sys.argv[1], sys.argv[2]; W, H = (int(x) for x in (sys.argv[3:5] or (384, 832)))
n = f'{W}-' if W != 384 else ''
nuevo = dict(w=W, h=H, welcome=True, records=False)
a = App(U, O, **nuevo); P, ev = a.page, a.ev
go = lambda: (P.click('[data-wl-go]'), a.wait(150))
page = lambda: ev('wl&&wl.page')
sin = lambda t: a.check(f'{t} sin desborde', ev("document.querySelector('#welcome').scrollWidth<=innerWidth && [...document.querySelectorAll('#welcome b,#welcome small,#welcome p,#welcome span,#welcome h1')].every(e=>e.getBoundingClientRect().right<=innerWidth+1&&e.scrollWidth<=e.clientWidth+2||getComputedStyle(e).display==='inline')"))
a.check('al instalar sale la bienvenida', P.is_visible('#welcome') and page() == 'yo'); go(); a.check('pide los datos', page() == 'yo')
P.click('[data-wl-sex="male"]'); P.fill('#wlAge', '28'); P.fill('#wlCm', '175'); P.fill('#wlKg', '82'); sin('datos'); a.shot(n+'b1'); go()
a.check('no elige el objetivo por ti', page() == 'meta' and ev("!document.querySelector('.wl-t.on')")); go(); a.check('y lo pide', page() == 'meta')
why = lambda: P.inner_text('.wl-target .target-why').replace('\xa0', ' ')
P.click('[data-wl-obj="ganar"]'); a.check('explica el peso al ganar', '¿Por qué 86 kg? Es 5 % más' in why() and 'saludable' not in why(), why()); a.shot(n+'b2g')
P.click('[data-wl-obj="bajar"]'); a.check('explica el peso meta', ev('wl.goal.target') == 76.5 and '¿Por qué 76,5 kg? Es 7 % menos' in why() and 'No es tu peso ideal' in why() and 'de 57 a 76 kg' in why(), why()); sin('objetivo'); a.shot(n+'b2')
ev("()=>{wl.goal.me.bw=90;renderWelcome()}"); a.check('si corrige su peso, se vuelve a proponer', ev('wl.goal.target') == 83.5); ev("()=>{wl.goal.me.bw=82;renderWelcome()}")
for _ in range(3): P.click('[data-wl-target="-0.5"]')
a.check('al ajustarlo cambia la explicación', '¿Por qué 75 kg? Es 9 % menos' in why() and 'sugería 76,5 kg' in why(), why()); a.shot(n+'b2a')
for _ in range(80): P.click('[data-wl-target="-0.5"]')
a.check('la meta no baja del peso saludable', ev('wl.goal.target') == 57 and 'lo más bajo' in why(), ev('wl.goal.target')); ev("()=>{wl.goal.target=75;renderWelcome()}"); go()
P.click('[data-wl-daily="mixto"]'); P.click('[data-wl-days="3"]'); sin('semana'); a.shot(n+'b3'); go()
a.check('parte por gimnasio', ev("document.querySelector('[data-wl-preset=\"0\"]').classList.contains('on')")); P.click('[data-wl-preset="1"]'); sin('equipo'); a.shot(n+'b4'); go()
a.check('recomienda cuerpo completo para 3 días', ev("wl.pick") == 'full'); sin('rutina'); a.shot(n+'b5'); go()
libre = "(rs,eq)=>rs.every(r=>r.items.length>=3&&new Set(r.items.map(i=>i.name)).size===r.items.length&&r.items.every(i=>WTCatalog.findExercise(i.name).equipment.every(x=>x==='corporal'||eq.includes(x))))"
a.check('solo ejercicios que puede hacer', ev(f"({libre})(wl.routines,['mancuernas','banco'])"), ev("wl.routines.map(r=>r.items.map(i=>i.name).join(', ')).join(' | ')"))
sin('así queda'); a.shot(n+'b6'); antes = ev('wl.routines[0].items[0].name'); P.click('[data-wl-swap="0,0"]'); a.wait(100); a.check('tocar un ejercicio lo cambia', ev('wl.routines[0].items[0].name') != antes and ev(f"({libre})(wl.routines,['mancuernas','banco'])"))
ev('handleBack()'); a.check('atrás vuelve una pantalla', page() == 'rutina'); go(); a.check('y no pierde lo cambiado', ev('wl.routines[0].items[0].name') != antes); go()
a.check('muestra el plan', page() == 'plan' and 'Llegas a 75 kg' in P.inner_text('#welcome'), P.inner_text('.wl-body').replace('\n', ' ')); sin('plan'); a.shot(n+'b7'); kcal = ev('wlGoal().kcal'); go(); a.wait(400)
a.check('queda todo guardado', not P.is_visible('#welcome') and ev("profile.sex==='male'&&currentAge()===28&&profile.heightCm===175&&currentBodyweight()===82&&weekGoal===3&&foodGoal.objective==='bajar'&&foodGoal.target===75&&routines.length===2&&activeTab==='entrenar'") and ev('foodGoal.kcal') == kcal)
P.reload(); a.wait(900); a.check('no vuelve a salir y los datos siguen', not P.is_visible('#welcome') and ev("currentAge()===28&&routines.length===2&&settings.equipment.join()==='mancuernas,banco,corporal'"))
ev("()=>{profile.ageOn=(+todayISO().slice(0,4)-2)+todayISO().slice(4)}"); a.check('la edad sube sola', ev('currentAge()') == 30)
ev("openWelcome()"); a.wait(150); ev("()=>{wl.page='rutina';renderWelcome()}"); a.check('al repetirla se queda con tu rutina', ev("wl.pick==='keep'") and P.is_visible('[data-wl-split="keep"]')); ev('closeWelcome()')
ev("openWelcome()"); ev("()=>{wl.objective='';wl.pick='full';wl.routines=null;routines[0].name='Mía';wl.page='plan';renderWelcome()}"); P.click('[data-wl-go]'); a.wait(200)
a.check('avisa antes de reemplazar tus rutinas', P.is_visible('#modalConfirm') and ev("routines[0].name")=='Mía'); a.shot(n+'b9'); ev('handleBack()'); a.wait(100); a.check('y se puede arrepentir', page()=='plan' and ev("routines[0].name")=='Mía')
P.click('[data-wl-go]'); a.wait(150); P.click('#btnConfirmYes'); a.wait(400); a.check('si confirma, las cambia', not P.is_visible('#welcome') and ev("routines[0].name")!='Mía')
a.check('la pesa rusa arma un día de cada parte', ev("()=>{const q=settings.equipment;settings.equipment=['corporal','pesarusa'];const ok=SPLIT_PARTS.every(([n])=>splitDayItems({name:'',parts:[n]}).length);settings.equipment=q;return ok}"))
dias = ev("""()=>{const q=settings.equipment;settings.equipment=ALL_EQUIPMENT.slice();openWelcome();const out=[[3,'full'],[3,'bro'],[5,'ppl'],[4,'ppl'],[6,'ppl'],[1,'full'],[7,'ppl'],[3,'free']].map(([d,p])=>{wl.goal.trainDays=d;wl.pick=p;wl.week=0;wl.page='rutina';renderWelcome();return wlDays()});
  wl.goal.trainDays=3;wl.pick='full';renderWelcome();out.push([...document.querySelectorAll('.wl-t em')].length);closeOverlay('welcome');settings.equipment=q;return out.join()}""")
a.check('la semana calza con la rutina elegida', dias == '3,5,6,3,6,1,7,3,2', dias)
malos = ev(f"""()=>{{const q=settings.equipment,out=[];for(const eq of [[],['barra'],['mancuernas'],['trx'],['polea'],['dominadas'],['mancuernas','banco'],['barra','banco'],['pesarusa']]){{settings.equipment=['corporal',...eq];
  openWelcome();wl.goal.trainDays=6;wl.pick='';wl.page='rutina';renderWelcome();for(const b of document.querySelectorAll('[data-wl-split]')){{const id=b.dataset.wlSplit;if(WL_SPLITS[id]&&!({libre})(wlRoutines(id),eq))out.push(eq+':'+id)}}closeOverlay('welcome')}}settings.equipment=q;return out}}""")
a.check('ninguna rutina ofrecida queda vacía ni pide equipo que falta', malos == [], malos)
a.check('con todo el equipo las rutinas no cambian', ev("()=>{const q=settings.equipment;settings.equipment=ALL_EQUIPMENT.slice();const ok=WTCatalog.SPLITS.every(s=>s.routines.every(r=>JSON.stringify(fitRoutine(r))===JSON.stringify(r)));settings.equipment=q;return ok}"))
a.end(); f = a.fails
# Saltarse todo, y un menor
a = App(U, O, **nuevo); P, ev = a.page, a.ev
for _ in range(6):
    if P.is_visible('[data-wl-skip]'): P.click('[data-wl-skip]'); a.wait(80)
P.click('[data-wl-go]'); a.wait(300); a.check('se puede saltar entera', not P.is_visible('#welcome') and ev('!foodGoal&&!routines.length&&!profile.sex'))
ev('openWelcome()'); a.wait(100); P.click('[data-wl-sex="female"]'); P.fill('#wlAge', '16'); P.fill('#wlCm', '165'); P.fill('#wlKg', '60'); P.click('[data-wl-go]'); a.check('a un menor no le ofrece bajar', ev("document.querySelector('[data-wl-obj=\"bajar\"]').disabled")); a.end(); f += a.fails
# Quien ya la usaba
a = App(U, O, w=W, h=H, welcome=True); P, ev = a.page, a.ev
a.check('a quien ya la usaba solo le pregunta el equipo', P.is_visible('#welcome') and ev('wl.only&&wl.equipment.has("dominadas")')); a.shot(n+'b8'); r = ev('records.length')
a.check('la pesa rusa viene apagada', not ev('wl.equipment.has("pesarusa")')); P.click('[data-wl-eq="trx"]'); P.click('[data-wl-go]'); a.wait(200); P.reload(); a.wait(900); a.check('una sola vez, sin tocar sus datos', not P.is_visible('#welcome') and ev("!settings.equipment.includes('trx')") and ev('records.length') == r); a.end(); f += a.fails
sys.exit(bool(f))
