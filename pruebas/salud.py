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
P.click('.nav-btn[data-tab="progreso"]'); a.check('Progreso parte en Músculos, con una sola fila de secciones', tab() == 'musculos' and P.locator('.subnav-btn:visible').count() == 5 and P.is_visible('#figurePick'))
P.click('[data-subtab="progreso"]'); P.click('[data-subtab="nutricion"]'); a.check('el selector de la figura queda en Músculos', not P.is_visible('#figurePick'))
P.click('[data-subtab="cuerpo"]'); a.wait(200); a.check('Salud conserva el peso', P.is_visible('#btnAddBodyEntry') and P.is_visible('#bodyLogList'))

a.check('nombres: se muestran con minúsculas y se guardan igual', ev("[showName('Remo Con Barra'),showName('Remo En T Con Barra'),showName('Press Arnold'),showName('Elevaciones En Y TRX'),showName('Curl De Juan Con Barra')].join('|')") == 'Remo con barra|Remo en T con barra|Press Arnold|Elevaciones en Y TRX|Curl de Juan con barra' and ev("records.some((r)=>r.ejercicio==='Remo Con Barra')"), ev("[showName('Remo En T Con Barra'),showName('Elevaciones En Y TRX'),showName('Curl De Juan Con Barra')].join('|')"))
a.check('fechas cortas, con año solo si es lejana', ev("/^\\d{1,2} [a-z]{3}$/.test(formatDay(shiftISO(todayISO(),-40))) && /^\\d{1,2} [a-z]{3} \\d{4}$/.test(formatDay(shiftISO(todayISO(),-400)))"))
a.check('sin nada guardado, cada pantalla lleva a anotar', ev("(()=>{const r=records,f=foodLog; records=[];foodLog=[];renderHistory();renderFoodTrend(); const n=document.querySelectorAll('#historyCardsView [data-go=entrenar], #foodTrend [data-go=comida]').length; records=r;foodLog=f;renderHistory();renderFoodTrend(); return n===2})()"))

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
P.click('[data-go-sleep]'); a.wait(400); a.check('evolución en Progreso, Salud', tab() == 'cuerpo' and 'Te duermes' in P.inner_text('#bodySleep')); a.shot('salud-progreso')

# --- Lo que mide el reloj (vitals.js), por Health Connect y por la app acompañante
ev("switchTab('salud')"); a.wait(200)
ev("""async()=>{ const t0=parseISODate(todayISO()).getTime(), h=3600000, y=t0-24*h; window.t0=t0; window.y=y; window.noches=JSON.stringify(sleepLog);
 await takeSleep([{s:y-h,e:y+6*h,aw:0}]); sleepLog=sleepLog.filter((e)=>e.fecha!==yesterdayISO()); await takeSleep([{s:y-h,e:y+6*h,aw:0}]);
 window.pulso=[-1,0,1,2,3,4,5].map((i)=>({t:y+i*h,min:50,max:60,avg:54})).concat([{t:y+12*h,min:70,max:141,avg:90},{t:y+13*h,min:5,max:900,avg:90}]);
 await wtHealth({steps:[{d:todayISO(),n:5000}],pulse:pulso,last:{t:Date.now()-5*60000,v:72},oxygen:[{t:y+2*h,v:94},{t:y+5*h,v:97},{t:y+5*h,v:0}],pressure:[{t:y+9*h,s:118,d:76},{t:y+8*h,s:140,d:90}]}); renderSalud(); }""")
v = ev("vitals.days[yesterdayISO()]")
a.check('pulso del día y durmiendo, sin valores imposibles', [v.get(k) for k in ('lo','hi','rest')] == [50,141,54], v)
a.check('oxígeno promediado y la presión más nueva', [v.get(k) for k in ('ox','oxLo','sys','dia')] == [95.5,94,118,76], v)
a.check('en pantalla', all(x in P.inner_text('#saludMain') for x in ('Pulso','72','hace 5 min','118/76')) and 'Energía' not in P.inner_text('#saludMain'), P.inner_text('#saludMain')[:300])
ev("""async()=>{ st='part'; AndroidNative.vitalsStatus=()=>'ask'; AndroidNative.bodyApp=()=>true; AndroidNative.bodyOpen=()=>{window.abrio=(window.abrio||0)+1}; renderSalud(); }""")
P.click('[data-vitals-link]'); a.check('sin el permiso ofrece traerlo', ev('ajustes===2 || pidio===2'), ev('[pidio,ajustes]'))
ev("""wtHealth({body:{state:'ok',data:JSON.stringify([{t:t0,peso:79,grasa:20,musculo:36}])}})"""); a.wait(150)
a.check('con Workout Admin antigua: llega el cuerpo y avisa', ev("vitals.missing==='version' && latestWith('musculo').musculo===36") and 'Actualizar Workout Admin' in P.inner_text('#saludMain')); ev("closeOverlay && 0")
ev("""wtHealth({body:{state:'ok',data:JSON.stringify({body:[{t:t0,peso:79,grasa:20,musculo:36,agua:46.9,basal:1762}],missing:true})}})"""); a.wait(150)
a.check('sin permisos del reloj los ofrece', ev("vitals.missing==='permiso'")); P.click('[data-vitals-app]'); a.check('y abre la app acompañante', ev('abrio===1'))
ev("""wtHealth({body:{state:'ok',data:JSON.stringify({body:[],missing:false,pulse:[{t:t0,min:48,max:60,avg:55}],last:{t:Date.now(),v:66},oxygen:[],skin:[{t:y+6*3600000,v:34.2}],energy:[{d:todayISO(),v:81}],activity:[{d:todayISO(),km:5.44,min:64,kcal:412,floors:0}],vo2:{t:y,v:43.52}})}})"""); a.wait(150)
t = P.inner_text('#saludMain')
a.check('lo directo completo', all(x in t for x in ('66','81','34,2','5,4 km','1 h 4 min','43,5','46,9 L','1.762 kcal','Masa magra')) and 'Pisos' not in t and not P.locator('.vt-link').count(), t)
ev("wtHealth({pulse:[{t:t0,min:30,max:200,avg:99}],last:{t:Date.now(),v:99},oxygen:[{t:t0,v:92}]})"); a.wait(150)
a.check('manda lo directo; lo que no trae sí entra por Health Connect', ev("vitals.last.v===66 && vitals.days[todayISO()].hi===60 && vitals.days[todayISO()].ox===92"))
ev("switchTab('cuerpo')"); a.wait(200); a.check('pulso en Progreso, Salud', '14 días' in P.inner_text('#bodyVitals'), P.inner_text('#bodyVitals'))
a.check('no va en el respaldo', 'vitals' not in ev("Object.keys(settingsBackup()).join()"))
ev("async()=>{ await WTDB.setSetting('vitals',{days:{x:1,'2026-01-01':null},hours:[[1,2],'a'],last:{t:1,v:'<b>'},vo2:5}); initVitals({vitals:{days:{x:1,'2026-01-01':null},hours:[[1,2],'a'],last:{t:1,v:'<b>'},vo2:5}}); }"); a.check('un dato dañado no entra', ev("JSON.stringify([vitals.days,vitals.hours,vitals.last,vitals.vo2])") == '[{},[],null,null]', ev("JSON.stringify(vitals)"))
ev("async()=>{ await saveVitals(); AndroidNative.bodyApp=()=>false; health.direct=''; st='ok'; sleepLog=JSON.parse(noches); await saveSleepLog(); switchTab('salud'); }"); a.wait(200)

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
