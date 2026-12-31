"""Salud: sueño que llega de Health Connect (Android simulado) o a mano, y Progreso en tres partes."""
import sys
from base import App
a = App(sys.argv[1], sys.argv[2]); P, ev = a.page, a.ev; P.set_default_timeout(5000)
back = lambda: (ev('window.wtHandleBack()'), a.wait(150))
tab = lambda: ev('activeTab')

# --- Pantallas
P.click('.nav-btn[data-tab="salud"]'); a.check('en la web no ofrece conectar', P.is_visible('[data-sleep-add]') and P.locator('[data-sleep-link], [data-health-link]').count() == 0)
P.click('#btnPerfil'); a.check('Perfil se abre arriba, con flecha', tab() == 'ajustes' and P.is_visible('#btnHeaderBack') and not P.is_visible('#btnPerfil'))
back(); a.check('atrás: Perfil → Salud', tab() == 'salud')
for _ in range(3): P.click('#btnPerfil'); P.click('.nav-btn[data-tab="entrenar"]')
back(); back(); back(); a.check('entrar varias veces a Perfil no alarga el atrás', tab() == 'comida', tab())
P.click('.nav-btn[data-tab="progreso"]'); a.check('Progreso parte en Entrenamiento, Músculos', tab() == 'musculos' and P.is_visible('#trainSubnav'))
P.click('[data-subtab="progreso"]'); P.click('[data-subtab="nutricion"]'); a.check('Comida sin la segunda fila', not P.is_visible('#trainSubnav'))
P.click('[data-subtab="entreno"]'); a.check('Entrenamiento vuelve a la que mirabas', tab() == 'progreso')
P.click('[data-subtab="cuerpo"]'); a.wait(200); a.check('Salud conserva el peso', P.is_visible('#btnAddBodyEntry') and P.is_visible('#bodyLogList'))

# --- A mano
ev("switchTab('salud')"); P.click('[data-sleep-add]'); a.wait()
P.fill('#sleepFrom', '00:20'); P.fill('#sleepTo', '00:50'); a.check('despertar el mismo día', '30' in P.inner_text('#sleepFormTotal') and '24' not in P.inner_text('#sleepFormTotal'))
ev("sleepFecha.value = shiftISO(todayISO(), -1)"); P.fill('#sleepFrom', '23:40'); P.fill('#sleepTo', '07:10'); a.check('cruza la medianoche', P.inner_text('#sleepFormTotal') == '7 h 30 min', P.inner_text('#sleepFormTotal'))
P.click('#btnSaveSleep'); a.wait(); a.check('guarda la noche de ayer', ev("sleepOf(yesterdayISO()).min") == 450 and P.is_visible('.st-bars'))
ev("openSleepEntry()"); P.fill('#sleepTo', '23:59'); P.fill('#sleepFrom', '23:00'); ahora = ev("new Date().getHours()*60+new Date().getMinutes()")
P.click('#btnSaveSleep'); a.wait(150); a.check('no deja anotar una noche que no termina', ahora >= 1434 or ev("!sleepOf(todayISO())")); ev("closeOverlay('sheetSleep')")

# --- Desde Android. t(día, 'hh:mm') en hora local
ev("""() => { window.t=(d,h)=>new Date(shiftISO(todayISO(),d)+'T'+h+':00').getTime(); window.st='part'; window.sl='ask'; window.pidio=0; window.ajustes=0;
 window.AndroidNative={haptic(){},setKeepAwake(){},setSystemBars(){},healthStatus:()=>st,sleepStatus:()=>sl,healthConnect(){pidio++},healthSettings(){ajustes++},healthRead(){window.leyo=(window.leyo||0)+1}}; health.on=true; renderSalud(); }""")
a.check('ya conectado y sin este permiso: ofrece traerlo', P.inner_text('[data-sleep-link]') == 'Traerlo de mi reloj')
P.click('[data-sleep-link]'); ev("wtHealth({permission:'part'})"); a.wait(200); a.check('si lo niega, lo demás sigue conectado', ev("pidio===1 && health.on && health.denied && leyo===1"))
P.click('[data-sleep-link]'); a.check('la segunda vez abre los ajustes', ev("pidio===1 && ajustes===1"))
ev("connectHealth()"); a.check('encender en Perfil no lo manda a los ajustes', ev("ajustes===1"))
ev("st='ok'; sl='ok'"); H = 3600000
M = """(async () => { const h=3600000; await wtHealth({steps:[{d:todayISO(),n:5000}],weights:[],fats:[],sleep:[
 {s:t(-3,'23:00'),e:t(-2,'03:00'),aw:0,de:h,re:h,li:2*h}, {s:t(-2,'04:00'),e:t(-2,'07:00'),aw:h/2,de:h/2,re:h/2,li:1.5*h}, {s:t(-2,'15:00'),e:t(-2,'15:40'),aw:0},
 {s:t(-3,'23:30'),e:t(-2,'06:00'),aw:0,app:'otra'},
 {s:t(-2,'22:00'),e:t(-1,'06:00'),aw:0},
 {s:t(-4,'23:00'),e:t(-3,'07:00'),aw:0}, {s:t(-3,'09:00'),e:t(-3,'09:05'),aw:0}, {s:5,e:'x'} ]}); })()"""
ev(M); n = ev("sleepOf(shiftISO(todayISO(),-2))")
a.check('dos apps la misma noche: queda la más larga', n['min'] == 390 and n['nap'] == 40, n)
ev("""(async () => { sleepLog=sleepLog.filter((e)=>!e.hc); const h=3600000; await takeSleep([{s:t(-3,'23:00'),e:t(-2,'03:00'),aw:0,de:h,re:h,li:2*h}, {s:t(-2,'04:00'),e:t(-2,'07:00'),aw:h/2,de:h/2,re:h/2,li:1.5*h}, {s:t(-2,'15:00'),e:t(-2,'15:40'),aw:0},{s:t(-4,'23:00'),e:t(-3,'07:00'),aw:0}]); })()""")
n = ev("(() => { const e=sleepOf(shiftISO(todayISO(),-2)); return [e.min,e.nap,e.deep,e.rem,e.light,clockText(e.start),clockText(e.end)].join() })()")
a.check('una noche partida se junta, sin lo despierto, y la siesta aparte', n == '390,40,90,90,210,23:00,07:00', n)
a.check('no pisa lo anotado a mano', ev("sleepOf(yesterdayISO()).min===450 && !sleepOf(yesterdayISO()).hc"))
a.check('hora típica cruzando la medianoche', ev("usualClock([t(-1,'23:50'),t(0,'00:10')])") == '00:00')
ev("switchTab('salud')"); P.click('[data-sleep-day] >> nth=3'); a.wait(); a.check('tocar un día abre esa noche', P.input_value('#sleepFrom') == '23:00' and P.is_visible('#btnDeleteSleep'))
P.click('#btnSaveSleep'); a.wait(); a.check('guardar sin cambios no la vuelve manual', ev("sleepOf(shiftISO(todayISO(),-3)).hc"))
P.click('[data-sleep-day] >> nth=3'); a.wait(); P.click('#btnDeleteSleep'); a.wait(); P.click('#btnConfirmYes'); a.wait(); ev(M); a.check('lo borrado no vuelve', ev("!sleepOf(shiftISO(todayISO(),-3))"))
ev("""takeSleep([{s:t(-1,'23:10'),e:t(-1,'23:10')+7.5*3600000,aw:0,de:3600000,re:3600000,li:5.5*3600000}])"""); ev("renderSalud()")
a.check('anoche con sus etapas', P.inner_text('.sl-hero .fd-big') == '7 h 30 min' and P.is_visible('.sl-stages'), P.inner_text('.sl-hero'))
a.check('menores: otra recomendación', ev("(() => { const p=profile; profile={...p,age:15,ageOn:todayISO()}; const r=sleepIdeal().join(); profile=p; return r+'|'+sleepIdeal().join(); })()") == '8,10|7,9')
P.click('[data-go-sleep]'); a.wait(400); a.check('evolución en Progreso, Salud', tab() == 'cuerpo' and 'de' in P.inner_text('#bodySleep .nb >> nth=0')); a.shot('salud-progreso')

# --- Respaldo y datos dañados
n = ev("sleepLog.length"); ev("window.copia=JSON.parse(JSON.stringify(settingsBackup()))")
ev("(async () => { const d=yesterdayISO(); sleepLog=sleepLog.filter((e)=>e.fecha===d).map((e)=>({...e,min:300})); await applySettingsBackup(copia); })()")
a.check('importar suma noches y manda este teléfono', ev("sleepLog.length") == n and ev("sleepOf(yesterdayISO()).min") == 300)
ev("applySettingsBackup(copia,{exact:true})"); a.wait(100); a.check('restaurar deja la copia exacta', ev("sleepOf(yesterdayISO()).min") == 450)
ev("delete copia.sleep_log; applySettingsBackup(copia,{exact:true})"); a.check('un respaldo viejo no borra el sueño', ev("sleepLog.length") == n)
a.check('un dato dañado no entra', ev("readSleepLog([null,{fecha:'x'},{fecha:'2026-01-01',start:5,end:3,min:9},{fecha:'2026-01-02',start:1,end:9,min:'<b>'}]).length") == 0 and ev("readSleepLog('x').length") == 0)
P.reload(); a.wait(900); a.check('sigue ahí al volver a abrir', ev("sleepLog.length") == n)

# --- Progreso, Comida
ev("""async()=>{ const F=FOODS().find('b:arroz-blanco'); foodLog=[]; await addEntries([[0,900],[1,200],[2,400],[20,600]].map(([d,g])=>makeEntry(F,{fecha:shiftISO(todayISO(),-d),meal:'almuerzo',amount:g,portion:null,qty:g}))); window.k=(g)=>fmtInt(nutrientsFor(F,g).kcal); switchTab('nutricion'); }"""); a.wait(200)
num = lambda: P.inner_text('#foodTrend .fd-big b')
a.check('promedio sin hoy y solo con días anotados', num() == ev("k(300)") and '2 de 7' in P.inner_text('#foodTrend'), num())
P.click('[data-trend="30"]'); a.check('30 días', num() == ev("k(400)") and P.locator('.ft-bars i').count() == 30, num())
P.click('[data-trend="90"]'); a.check('90 días, por semana', P.locator('.ft-bars i').count() == 13)
ev("(async () => { await removeEntries(foodLog.map((e)=>e.id)); renderFoodTrend(); })()"); a.wait(150); a.check('sin comidas lo dice', 'Sin comidas' in P.inner_text('#foodTrend'))
a.end()
