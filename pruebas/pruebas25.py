import os
"""v2.5: lo prometido del reorden, medido. Uso: python3 pruebas25.py [ancho alto]"""
import sys, re
from base import App
from v25a import SEED
W=int(sys.argv[1]) if len(sys.argv)>1 else 384; H=int(sys.argv[2]) if len(sys.argv)>2 else 832
a=App('http://localhost:8765/index.html','/tmp/wt-fotos',w=W,h=H); P,ev=a.page,a.ev
nav=lambda t: (P.click('#btnPerfil' if t=='ajustes' else f'.nav-btn[data-tab="{t}"]'), a.wait(150))
back=lambda: (ev('window.wtHandleBack()'), a.wait(120))[0]
bottom=lambda sel: ev(f"document.querySelector('{sel}').getBoundingClientRect().bottom")
navtop=ev("document.querySelector('.bottom-nav').getBoundingClientRect().top")
pant=lambda: ev("document.documentElement.scrollHeight/innerHeight")

# --- Hoy
a.check('sin meta ofrece calcularla', P.is_visible('#foodDay [data-food-goal]'))
ev(SEED); a.wait(250)
ev("()=>{foodLowSeen=todayISO();renderFoodDay()}"); a.check('Comida en menos de 2,3 pantallas', pant()<2.3, f'{pant():.2f}')
a.check('las 4 comidas y el ayuno, sin ejercicio', P.locator('#foodMeals .mc').count()==4 and P.locator('.fd-fast').count()==1 and P.locator('#view-comida .up, #view-comida [data-today="train"]').count()==0, P.inner_text('#fastCorner').replace('\n',' | '))
n=ev('foodLog.length'); P.click('[data-add-meal="almuerzo"] >> nth=-1'); a.wait(); P.click('#foodPickerList [data-quick] >> nth=0'); a.wait(); P.click('#btnFoodPickerDone'); a.wait()
a.check('almuerzo en 3 toques', ev('foodLog.length')==n+1 and ev("dayEntries(todayISO(),'almuerzo').length")==1 and ev('overlayStack.length')==0)
q=ev("(() => { const g=currentGoal(), t=sumEntries(dayEntries(todayISO())); return [fmtInt(Math.round(g.kcal)-Math.round(t.kcal)), fmtInt(t.p), 'Comiste '+fmtInt(t.kcal)]; })()")
a.check('lo comido y lo que queda', [P.inner_text('.fd-big b'),P.inner_text('.fd-macro.prot b'),P.inner_text('.fd-foot span >> nth=0')]==q, q)
a.check('la zona rodea la meta sin bajar del mínimo', ev("(() => { const g=currentGoal(), z=goalZone(g); return z.low<=g.kcal && z.high>g.kcal && z.low>=Math.min(g.kcal,minKcal()); })()"))
P.click('.mc-food >> nth=0'); a.wait(); a.check('tocar un alimento lo abre', ev("overlayStack.length")==1); ev('wtHandleBack()'); a.wait()
ev('scrollTo(0,document.documentElement.scrollHeight)'); a.wait(300); a.check('resumen fijo al bajar', ev("document.getElementById('foodSticky').classList.contains('on')")); ev('scrollTo(0,0)'); a.wait(300); a.check('y se va arriba', not ev("document.getElementById('foodSticky').classList.contains('on')"))
P.click('[data-menu="once"]'); a.wait(); P.click('[data-meal-menu="repeat"]'); a.wait(); P.click('[data-repeat-day] >> nth=0'); a.wait(); a.check('repetir la once de ayer', ev("dayEntries(todayISO(),'once').length")==2); P.click('#toastAction'); a.wait(); a.check('y deshacer', ev("dayEntries(todayISO(),'once').length")==0)
# días
ayer=ev('yesterdayISO()'); P.click(f'[data-food-day="{ayer}"]'); a.wait(); a.check('elegir ayer', P.inner_text('#headerSubtitle')=='Ayer' and P.inner_text('#headerStreak')=='Ir a hoy' and P.locator('.td-row, .fd-fast').count()==0)
P.click('#headerStreak'); a.wait(); a.check('Ir a hoy', P.inner_text('#headerSubtitle')=='Hoy' and P.inner_text('#headerTitle')=='Comida')
x0=ev("document.getElementById('foodWeek').scrollLeft"); ev("document.getElementById('foodWeek').scrollBy(-innerWidth,0)"); a.wait(400)
viejo=ev("(() => { const w=document.getElementById('foodWeek').getBoundingClientRect(); return [...document.querySelectorAll('[data-food-day]')].find((b) => b.getBoundingClientRect().left >= w.left-1).dataset.foodDay; })()")
a.check('la tira se desliza a la semana anterior', viejo==ev("shiftISO(isoOf(weekStart(todayISO())),-7)") and x0>0, viejo)
P.click(f'[data-food-day="{viejo}"]'); a.wait(); a.check('y se puede abrir ese día', ev('viewDate()')==viejo, P.inner_text('#headerTitle')+' '+P.inner_text('#headerSubtitle'))
back(); a.check('atrás vuelve a hoy antes de salir', ev('foodDate')=='' and ev('activeTab')=='comida')
P.fill('#headerDate', ev("shiftISO(todayISO(),-40)")); a.wait(); a.check('calendario desde el título', ev("viewDate()===shiftISO(todayISO(),-40)")); a.check('la tira llega hasta esa semana', P.locator('.fd-week button.sel').count()==1); ev('setFoodDate(todayISO())')

# --- Lo que hacía el botón +, en su lugar
P.click('[data-add-meal="once"] >> nth=0'); a.wait(); a.check('escáner desde Agregar', P.is_visible('#btnScanPicker') and P.is_visible('#foodSearch')); back()
nav('progreso'); P.click('[data-subtab="cuerpo"]'); a.wait(); P.click('#btnAddBodyEntry'); a.wait(); P.fill('#bodyPeso','78,2'); P.click('#btnSaveBodyEntry'); a.wait(); a.check('peso desde Progreso', ev('currentBodyweight()')==78.2)
nav('entrenar'); P.click('.alt-row [data-train-mode]'); a.wait(); a.check('serie suelta desde Entrenar', P.is_visible('#formRegistro')); back(); a.check('atrás vuelve a las rutinas', P.is_visible('#paneRutinas'))
P.click('.alt-row [data-train-mode]'); nav('comida'); nav('entrenar'); a.check('al salir, Entrenar vuelve a la rutina', P.is_visible('#paneRutinas'))
nav('comida'); a.check('la primera comida se ve al entrar', bottom('.mc-head')<=navtop, f"{bottom('.mc-head'):.0f} de {navtop:.0f}")
a.check('sin sesión no hay franja', not P.is_visible('#sessionBar')); nav('entrenar'); P.click('.slab-go'); a.wait(); nav('comida')
a.check('sesión abierta: franja en las otras pestañas', P.is_visible('#sessionBar') and ' series' in P.inner_text('#sessionBarSets')); P.click('#sessionBar'); a.wait()
a.check('la franja vuelve a la sesión', P.is_visible('#sessionView') and not P.is_visible('#sessionBar')); P.click('#btnDiscardSession'); P.click('#btnConfirmYes'); a.wait(500)

# --- Cada pestaña queda donde se dejó
y=lambda: round(ev('scrollY')); baja=lambda n: (ev(f"window.scrollTo({{top:{n},behavior:'instant'}})"), a.wait(100))
nav('comida'); ev('tabScroll.clear()'); baja(300); nav('entrenar'); a.check('la primera vez abre arriba', y()==0, y()); baja(200); nav('comida'); a.check('Comida vuelve a donde estaba', y()==300, y())
nav('entrenar'); a.check('Entrenar también', y()==200, y()); nav('comida'); P.click('.hd-user'); a.wait(); a.check('Perfil abre arriba', y()==0, y()); back(); a.check('atrás vuelve al mismo lugar', y()==300, y())
nav('comida'); a.wait(300); a.check('tocar la pestaña en la que estás sube', y()==0, y())
chicos=lambda q: ev(f"[...document.querySelectorAll('{q}')].filter((e)=>e.offsetWidth&&e.offsetHeight<44).length")
nav('progreso'); P.click('[data-subtab="cuerpo"]'); a.wait(); a.check('selectores de 44 px', chicos('.seg-btn')==0); nav('entrenar'); P.click('.slab-go'); a.wait(); a.check('series, pesos y botones de la sesión de 44 px', chicos('#sessionView button:not(.sx-between):not(.btn-text), #sessionView input')==0, ev("[...document.querySelectorAll('#sessionView button, #sessionView input')].filter((e)=>e.offsetWidth&&e.offsetHeight<44).map((e)=>e.className+e.id+' '+e.offsetHeight).slice(0,8)")); P.click('#btnDiscardSession'); P.click('#btnConfirmYes'); a.wait(500)

# --- Entrenar
nombres=[ev("document.querySelector('.mission-name').textContent")]+ev("[...document.querySelectorAll('.slab-side b')].map((e)=>e.textContent)")
a.check('cada rutina aparece una vez', sorted(nombres)==sorted(ev('routines.map((r)=>r.name)')), nombres)
a.check('Empezar siempre a la vista', bottom('.slab-go')<=navtop+1, f"{bottom('.slab-go'):.0f} de {navtop:.0f}")
otra=nombres[1]; P.click('.slab-side >> nth=0', position={'x':60,'y':200}); a.wait(); a.check('tocar una franja la pasa al frente', P.inner_text('.mission-name').lower()==otra.lower() and P.inner_text('.mission-kicker').startswith('Elegida'), P.inner_text('.mission-name')); ev("pickedRoutine='';renderTrain()")
a.check('Entrenar en menos de 2,1 pantallas', pant()<2.1, f'{pant():.2f}'); a.check('3 últimas sesiones cerradas', P.locator('.rs-row').count()==3 and P.locator('#recentSessions .hx').count()==0)
P.click('.mission-more'); a.wait(); a.check('opciones de la que toca', all(t in P.inner_text('#actionsList') for t in ('Editar','Duplicar','Eliminar')))
P.click('text=Duplicar'); a.wait(400); a.check('duplicar la muestra', P.locator('.slab-side').count()==3 and ev('routines.length')==4); P.click('.mission-more'); a.wait(); P.click('#actionsList .danger'); a.wait(300); P.click('#btnConfirmYes'); a.wait(300); a.check('eliminar la quita', P.locator('.slab-side').count()==2 and ev('routines.length')==3, ev("routines.map(r=>r.name).join()"))
f=ev("groupByDate(records)[1][0]"); P.click('.rs-row >> nth=1'); a.wait(400)
r=ev(f"(() => {{ const c=document.querySelector('[data-day=\"{f}\"]'); return [c.classList.contains('open'), c.getBoundingClientRect().top, document.querySelector('.app-header').getBoundingClientRect().bottom]; }})()")
a.check('tocar una sesión la abre en Historial', r[0] and r[1]>=r[2] and P.locator('.day-card.open').count()==1, r)
P.click('.day-card.open .day-head'); a.wait(); a.check('20 entrenos en menos de 3 pantallas', pant()<3 and P.locator('.day-card').count()==0 and P.locator('.hw-days .on').count()==ev('groupByDate(records).length'), f'{pant():.2f} pantallas, {P.locator(".hw").count()} semanas')
P.fill('#historySearch','press banca'); a.wait(); a.check('buscar muestra las series', P.locator('.day-card.open').count()==P.locator('.day-card').count()>0); P.click('#btnClearSearch'); a.wait()
a.check('al limpiar se cierran', P.locator('.day-card.open').count()==0); P.click('.hw-days .on >> nth=0'); a.wait(); P.click('.hx-set >> nth=0'); a.wait(); a.check('editar una serie', P.is_visible('#sheetEditSet')); back()
P.click('#btnModeTable'); a.wait(); a.check('la tabla sigue', P.locator('#tablaBody tr').count()==ev('records.length')); P.click('#btnModeCards'); P.click('#btnHeaderBack'); a.wait(); a.check('la flecha vuelve a Entrenar', ev('activeTab')=='entrenar')
ev("""async()=>{const l=[];for(let i=50;i<85;i++)l.push({id:'z'+i,fecha:shiftISO(todayISO(),-i),ejercicio:'Press Banca',peso:50,reps:8,createdAt:i});window.__r=records;records=records.concat(l);}"""); P.click('#btnAllHistory'); a.wait(); a.check('historial largo por partes', P.locator('.hw').count()==8 and P.is_visible('#btnMoreHistory')); P.click('#btnMoreHistory'); a.wait(); a.check('Ver más semanas', P.locator('.hw').count()>8); ev("records=window.__r"); back()
P.click('#btnGoBuildSession'); a.wait(); a.check('Por músculos: pantalla propia', P.inner_text('#headerTitle')=='Arma tu sesión' and not P.is_visible('[data-subnav]') and 'active' in P.get_attribute('.nav-btn[data-tab="entrenar"]','class'))
ev("onMuscleTap('pectoral')"); P.click('#btnBuildSession'); a.wait(); P.click('#btnMusclePickCreate'); a.wait(500); a.check('arma la sesión y queda en Entrenar', ev('activeTab')=='entrenar' and P.is_visible('#sheetRoutine')); back()
P.click('#btnGoBuildSession'); nav('progreso'); a.check('tocar Progreso sale del modo', not ev('multiMode') and P.is_visible('[data-subnav]'))

# --- v2.7: subir de peso, nota y crear ejercicio
R=ev("""async()=>{const keep=records,t={sets:3,reps:'6–8'};const s=(kg,rs)=>rs.map((reps)=>({peso:kg,reps}));const f=(p)=>nextStep({name:'Press Banca',target:t},p);
 return [f(s(60,[8,7,6])),f(s(60,[8,5])),f(s(60,[7,6])),f(s(0,[12])),f([]),nextStep({name:'Press Banca',target:{sets:3,reps:'10'}},s(60,[10,10]))];}""")
a.check('sube solo al llegar al tope', R[0]=={'up':True,'kg':62.5,'low':6} and (R[1]['up'],R[1]['reps'])==(False,8) and R[2]['reps']==8 and not R[3]['up'] and R[4] is None and R[5]['up'], R)
ev("(async()=>{window.__r=records.slice();await startSession({name:'Prueba',items:[{name:'Press Banca',sets:1,reps:'6–8',rest:90}]});})()"); a.wait(300)
P.fill('#sessionNote','Nota <b>de prueba</b>'); P.fill('.sx.open .sx-grid .sx-kg >> nth=0','50'); P.fill('.sx.open .sx-grid .sx-reps >> nth=0','6'); P.click('.sx.open .sx-grid .sx-check >> nth=0'); a.wait(300); P.click('#btnFinishSession'); a.wait(400); ev("closeOverlay('modalSummary')"); ev('openHistoryDay(todayISO())'); a.wait(300)
a.check('la nota queda en Historial y en el respaldo', P.input_value('.day-card .train-note')=='Nota <b>de prueba</b>' and ev("JSON.parse(buildJsonBackup()).settings.train_notes[todayISO()]")=='Nota <b>de prueba</b>')
a.check('la nota queda guardada', ev("(async()=>(await WTDB.init(normalizeRecord,INITIAL_SEED,DEFAULT_REPO)).settings.train_notes[todayISO()])()")=='Nota <b>de prueba</b>')
P.fill('.day-card .train-note',''); a.wait(200); a.check('borrar la nota', ev('Object.keys(trainNotes).length')==0)
ev("(async()=>{records=window.__r;await WTDB.replaceAllRecords(records);switchTab('entrenar');multiSelected.clear();multiSelected.add('pectoral');buildSessionFromMuscles();})()"); a.wait(400)
P.click('#btnMusclePickNew'); a.wait(400); P.fill('#exFormName','Press Inventado'); P.click('#btnSaveExerciseForm'); a.wait(600)
a.check('crear un ejercicio lo deja marcado', P.locator('.mp-item.on',has_text='Press Inventado').count()==1)
ev("(async()=>{closeOverlay('sheetMusclePick');dropMuscleSelection();customExercises=customExercises.filter((c)=>c.name!=='Press Inventado');delete exerciseMeta['Press Inventado'];await saveCustomExercises();await saveExerciseMeta();switchTab('progreso');})()"); a.wait(300)

# --- Progreso
P.click('[data-subtab="musculos"]')
def rango(r): P.click(f'[data-range="{r}"]'); a.wait(300)
rango('rank'); vista="(() => { const l=document.querySelector('#groupLegend .or-ladder').getBoundingClientRect(), n=document.querySelector('.bottom-nav').getBoundingClientRect(); return scrollY===0 && l.top>0 && l.bottom<=n.top+1; })()"
a.check('los 8 rangos se ven sin bajar', ev(vista))
P.click('[data-subtab="tendones"]'); a.wait(400); a.check('Tendones, al lado de Músculos', ev('tendonView') and P.locator('.subnav-btn.active').inner_text()=='Tendones' and not P.is_visible('[data-range="rank"]')); P.click('[data-subtab="progreso"]'); P.click('[data-subtab="musculos"]'); rango('7'); a.check('de Tendones a Músculos', not ev('tendonView') and P.locator('.subnav-btn.active').inner_text()=='Músculos' and ev("!document.querySelector('#bodyMap').classList.contains('bm-on')")); a.check('las cinco secciones caben', ev("(()=>{const s=document.querySelector('.subnav');return s.scrollWidth<=s.clientWidth&&[...s.children].every((b,i,l)=>!i||b.offsetLeft>=l[i-1].offsetLeft+l[i-1].offsetWidth)})()")); rango('rank')
c1=ev("[...document.querySelectorAll('#bodyMap .bm-muscle')].map((e)=>e.getAttribute('style')+e.innerHTML.slice(0,80)).join().length"); a.check('una sola figura', P.locator('#bodyMap > svg.bodymap-svg').count()==1, P.locator('#bodyMap > svg.bodymap-svg').count())
a.check('rango, escalera y lo que te frena', P.is_visible('.or-tier') and P.locator('.or-ladder li').count()==8 and P.locator('#rankLow .rank-row').count()==3 and P.locator('#rankLow .low-miss').count()==3 and '+' in P.inner_text('#rankLow'))
h1=ev("document.getElementById('bodyMap').innerHTML"); rango('7'); a.check('7 días cambia la misma figura', ev("document.getElementById('bodyMap').innerHTML")!=h1 and P.locator('.or-ladder.work li').count()==4 and P.is_visible('#muscleHelp') and ev(vista))
a.check('meta de 4 series por semana', ev("[0,1.5,2,3.5,4,9].map((n)=>workLevel(n).name).join()")=='Nada,Poco,Casi,Casi,Bien,Bien' and '4 series o más' in P.inner_text('.or-pts'), P.inner_text('.or-pts'))
rango('30'); a.check('30 días va por semana', 'por semana' in P.inner_text('.or-pts') and ev(vista)); rango('rank')
rango('rest'); a.check('Listos: figura, tres niveles y que es una estimación', P.locator('.or-ladder.rest li').count()==3 and P.locator('#muscleList .mt-row.rest').count()==19 and 'estimado' in P.inner_text('.or-pts') and 'no se mide' in P.inner_text('#muscleList') and ev(vista)); rango('rank')
r=ev("""(()=>{ const real=records, now=Date.now(), at=(h)=>({fecha:localISOFromTs(now-h*36e5),createdAt:now-h*36e5,peso:60,reps:8,ejercicio:'Press Banca'});
  const st=(n,h)=>{ records=Array.from({length:n},()=>at(h)); return muscleRest(now).get('pectoral').level.key; };
  const out=[st(1,2),st(1,25),st(3,2),st(3,30),st(3,49),st(7,49),st(7,73)]; records=[at(2)]; out.push(muscleRest(now).get('cuadriceps').level.key); records=real; return out.join(); })()""")
a.check('recuperación: 1, 2 y 3 días según las series', r=='almost,ready,tired,almost,ready,almost,ready,ready', r)
ev("saveExerciseNote('Press Banca','  Banco en el 3  ')"); a.check('nota fija: se guarda y va al respaldo', ev("JSON.parse(buildJsonBackup()).settings.exercise_notes['Press Banca']")=='Banco en el 3'); ev("saveExerciseNote('Press Banca','')"); a.check('nota vacía se borra', ev("!('Press Banca' in exerciseNotes)"))
P.click('#muscleList .mt-row >> nth=0'); a.wait(); a.check('tocar un músculo abre su escalera', P.locator('.ladder-row').count()==8); back()
P.click('[data-subtab="cuerpo"]'); a.wait(300); a.check('peso con su proyección', P.is_visible('#bodyGoal .proj') and '74' in P.inner_text('#bodyGoal .mc-kcal')); a.check('5 mediciones y Ver todas', P.locator('#bodyLogList .history-item').count()==5); P.click('#btnAllBodyLog'); a.check('todas', P.locator('#bodyLogList .history-item').count()==ev('bodyLog.length'))
P.click('#bodyLogList .history-item >> nth=0'); a.wait(); a.check('editar una medición', P.is_visible('#btnDeleteBodyEntry')); back()

# --- Meta
P.click('#bodyGoal [data-food-goal]'); a.wait(300)
def vis(): return ev("(() => { const b=document.querySelector('#goalNow b').getBoundingClientRect(), p=document.querySelector('.goal-panel').getBoundingClientRect(), s=document.getElementById('btnGoalSave').getBoundingClientRect(); return b.top>=p.top && b.bottom<=innerHeight && s.bottom<=innerHeight+1 && s.top>b.bottom; })()")
v=[]; alto=ev("document.querySelector('.goal-panel').scrollHeight")
for y in range(0,int(alto),250): ev(f"document.querySelector('.goal-panel').scrollTop={y}"); a.wait(40); v.append(vis())
a.check('calorías y Guardar siempre a la vista', all(v) and len(v)>2, v)
k=P.inner_text('#goalNow b >> nth=0'); P.eval_on_selector('#goalRate',"e=>{e.value=0.3;e.dispatchEvent(new Event('input',{bubbles:true}))}"); a.wait(80); a.check('el slider mueve el número de arriba', P.inner_text('#goalNow b >> nth=0')!=k, (k,P.inner_text('#goalNow b >> nth=0'))); back()

# --- Perfil: todo sigue y se llega
nav('ajustes')
donde={'pfDatos':['[data-sex="male"]','#profileAge','#profileHeight'],'pfEquipo':['#equipmentChips .eqchip'],'pfRutinas':['#btnOpenManageExercises','#btnRestoreRoutines'],
 'pfRespaldo':['#btnExportarJson','label[for=inputImportJson]','#btnExportarCsv','label[for=inputImportCsv]'],'pfUpdate':['#btnBuscarUpdate','#repoInput'],'pfPantalla':['#toggleKeepAwake + .slider','#toggleHaptics + .slider','[data-theme-choice="charcoal"]'],'pfFuentes':[]}
for sec,sels in donde.items():
    P.click(f'#{sec} summary'); a.wait(80); a.check(f'{sec} abre con todo', all(P.is_visible(f'#{sec} {x}') for x in sels) and P.locator('details.pf[open]').count()==1)
P.click('#pfDatos summary'); P.fill('#profileHeight','180'); P.press('#profileHeight','Tab'); a.wait(); a.check('cambiar la estatura actualiza Perfil', '180 cm' in P.inner_text('#pfDatosSub') and ev('profile.heightCm')==180); P.fill('#profileHeight','178'); P.press('#profileHeight','Tab')
P.click('#pfSemana'); a.wait(); P.click('[data-streak-kind="train"][data-streak-step="1"]'); a.wait(); a.check('días de entreno desde Mi semana', ev('weekGoal')==4 and '4 entrenos' in P.inner_text('#pfSemanaSub'), P.inner_text('#pfSemanaSub')); P.click('[data-streak-kind="train"][data-streak-step="-1"]'); a.wait(); back()
ev("void (settings.lastBackupAt=0, renderBackupStatus())"); a.check('respaldo pendiente se nota', 'warn' in P.get_attribute('#pfRespaldoSub','class') and 'Nunca' in P.inner_text('#pfRespaldoSub')); nav('comida'); ev('goToBackup()'); a.wait(500); a.check('el aviso lleva al respaldo', P.is_visible('#btnExportarJson') and ev('activeTab')=='ajustes'); ev("void (settings.lastBackupAt=Date.now(), renderBackupStatus())")

# --- Estados de Hoy
ev("async()=>{ fasting.noticeSeen=true; await startSessionFromRoutine(routines[0]); }"); a.wait(300); a.check('empezar lleva a la sesión', P.is_visible('#sessionView') and P.inner_text('#headerSubtitle')=='en curso')
g=ev("(() => { scrollTo(0,300); return [document.querySelector('.sv-head').getBoundingClientRect().top, document.querySelector('.app-header').getBoundingClientRect().bottom]; })()"); a.check('la barra de la sesión queda pegada al título', abs(g[0]-g[1])<1.5, g)
a.check('un solo ejercicio abierto', P.locator('.sx.open').count()==1 and P.locator('.sx.open .sx-num').inner_text()=='1'); P.locator('.sx-toggle').nth(2).click(); a.wait(150); a.check('tocar otro lo abre', P.locator('.sx.open').count()==1 and P.locator('.sx.open .sx-num').inner_text()=='3')
P.locator('.sx-toggle').nth(0).click(); a.wait(150)
while P.locator('.sx').nth(0).locator('.sx-grid .sx-row:not(.done) .sx-check').count(): P.locator('.sx').nth(0).locator('.sx-grid .sx-row:not(.done) .sx-check').first.click(); a.wait(250)
a.check('al completar se abre el siguiente', P.locator('.sx.open .sx-num').inner_text()=='2' and '×' in P.locator('.sx').nth(0).locator('.sx-line').inner_text(), P.locator('.sx').nth(0).locator('.sx-line').inner_text())
ev("(async()=>{for(const x of session.exercises[0].sets)await removeLoggedSet(x);renderSession();})()"); a.wait(300)
nav('comida'); a.check('Comida no mezcla el entreno', 'en curso' not in P.inner_text('#view-comida').lower()); nav('entrenar'); a.check('Entrenar vuelve a la sesión', P.is_visible('#sessionView'))
P.reload(); a.wait(900); a.check('con una sesión abierta la app parte ahí', ev('activeTab')=='entrenar' and P.is_visible('#sessionView')); ev("async()=>{ session=null; await saveSession(); renderTrain(); }")
P.reload(); a.wait(900); a.check('sin sesión parte en Comida', ev('activeTab')=='comida' and P.is_visible('#foodMeals'))
ev("async()=>{ bodyLog=[{id:'x',fecha:shiftISO(todayISO(),-9),peso:78,grasa:null,musculo:null,cintura:null}]; renderFood(); }"); a.check('recuerda pesarse', 'Toca pesarte' in P.inner_text('#todayRows'))

# --- v3.9: Samsung Health (Android simulado)
a.check('sin Android no aparece Samsung Health', ev("(() => { switchTab('ajustes'); return document.getElementById('pfSalud').classList.contains('hidden'); })()"))
ev("""() => { window.guarda=JSON.stringify(bodyLog); bodyLog=[{id:'m1',fecha:todayISO(),peso:80,grasa:null,musculo:null,cintura:null,createdAt:1}]; let st='ask'; window.AndroidNative={haptic(){},setKeepAwake(){},setSystemBars(){},healthStatus:()=>st,healthConnect(){st='ok';wtHealth({permission:'ok'})},healthSettings(){},healthRead(){ window.leyo=(window.leyo||0)+1; }}; renderPerfil(); openPerfilSection('pfSalud'); }"""); a.wait(300)
P.click('label:has(#toggleHealth)'); a.wait(300); a.check('conectar pide los datos', ev('leyo')==1 and ev('health.on'))
W="(async () => { const t=(d,h)=>new Date(shiftISO(todayISO(),d)+'T'+h+':00').getTime(); await wtHealth({steps:[{d:todayISO(),n:5000},{d:yesterdayISO(),n:7000}],weights:[{t:t(0,'00:00'),v:90},{t:t(-3,'08:00'),v:81.04},{t:t(-3,'20:00'),v:81.46},{t:t(-5,'08:00'),v:900}],fats:[{t:t(0,'00:00'),v:21.37},{t:t(-3,'20:00'),v:22},{t:t(-4,'20:00'),v:0}]}); })()"
ev(W); ev(W); a.wait(200)
a.check('un valor por día, sin pisar lo tuyo', ev("JSON.stringify(bodyLog.map((e)=>[e.peso,e.grasa,(e.hc||[]).join()]))")=='[[80,21.4,"grasa"],[81.5,22,"peso,grasa"]]', ev("JSON.stringify(bodyLog)"))
ev("skipHealthDay(bodyLog[1]); bodyLog=bodyLog.slice(0,1)"); ev(W); a.wait(200); a.check('lo borrado no vuelve', ev('bodyLog.length')==1)
ev("switchTab('cuerpo')"); a.wait(200); a.check('pasos en Peso', '5.000' in P.inner_text('#bodySteps') and '7.000' in P.inner_text('#bodySteps'), P.inner_text('#bodySteps'))
a.check('pide el músculo de la medición nueva', ev("(() => { bodyLog.push({id:'mu',fecha:shiftISO(todayISO(),-9),peso:80,grasa:22,musculo:36,cintura:null,createdAt:1}); renderBody(); return document.getElementById('bodyComp').innerText; })()").count('Anota tu músculo')==1 and '45' in P.inner_text('#bodyComp .mus b'), P.inner_text('#bodyComp')); ev("bodyLog.pop()")
ev("() => { AndroidNative.bodyApp=()=>true; AndroidNative.bodyRead=()=>{window.directo=(window.directo||0)+1}; AndroidNative.bodyOpen=()=>{}; syncHealth(true); renderHealthRow(); }"); a.check('pregunta a la app acompañante', ev('directo')==1 and P.locator('#rowSamsung.hidden').count()==0)
D="(async () => { const t=(d)=>new Date(shiftISO(todayISO(),d)+'T00:00:00').getTime(); await wtHealth({body:{state:'ok',data:JSON.stringify([{t:t(0),peso:79,grasa:21,musculo:35.2},{t:t(-2),peso:80.5,musculo:34.96},{t:t(-60),grasa:23}])}}); })()"
ev(D); ev(D); a.wait(200); a.check('llega el músculo directo, sin pisar lo tuyo', ev("JSON.stringify([bodyLog.length,bodyLog[0].peso,bodyLog[0].musculo,latestWith('musculo').musculo,bodyLog.filter((e)=>e.musculo===35).length])")=='[3,80,35.2,35.2,1]', ev("JSON.stringify(bodyLog)"))
ev("(async () => { await wtHealth({steps:[{d:todayISO(),n:5100}],weights:[],fats:[{t:new Date(shiftISO(todayISO(),-1)+'T08:00:00').getTime(),v:30}]}); })()"); a.wait(150); a.check('con lo directo, de Health Connect solo los pasos', ev("bodyLog.length===3 && health.steps[todayISO()]===5100"))
ev("(async () => { await wtHealth({body:{state:'error',data:'<b>x</b>'}}); renderHealthRow(); })()"); a.wait(150); a.check('error a la vista y sin HTML', '<b>x</b>' in P.text_content('#healthNote') and not ev('directOn()'))
ev("(async () => { await wtHealth({body:{state:'ok',data:'[]'}}); AndroidNative.bodyOpen=()=>{window.abrio=(window.abrio||0)+1}; openPerfilSection('pfSalud'); renderHealthRow(); })()"); a.wait(400)
a.check('interruptores encendidos', ev("toggleHealth.checked && toggleSamsung.checked && healthNote.classList.contains('hidden')"))
P.click('label:has(#toggleSamsung)'); a.wait(150); ev(D); a.wait(150); a.check('apagar Samsung Health deja de leer', ev("!toggleSamsung.checked && !directOn() && health.directOff && health.direct===''"))
P.click('label:has(#toggleSamsung)'); a.wait(150); ev("wtHealth({body:{state:'permiso',data:''}})"); a.wait(150); a.check('encender sin permiso abre la app acompañante', ev("window.abrio===1 && !toggleSamsung.checked"))
ev("bodyLog=bodyLog.slice(0,1); switchTab('cuerpo')"); a.wait(200)
ev("disconnectHealth()"); a.wait(200); a.check('desconectar quita los pasos', P.inner_text('#bodySteps')=='' and ev('bodyLog.length')==1)
ev("(async () => { delete window.AndroidNative; bodyLog=JSON.parse(guarda); health.skip=[]; health.direct=''; await saveHealth(); await saveBodyLog(); switchTab('comida'); })()"); ev("document.getElementById('toast').classList.remove('show')"); a.wait(500)

# --- Bordes: ningún texto pegado a su tarjeta y nada se sale
CARDS=".mission,.fd-sum,.mc,.pf-goal,.qa-btn,.sp-row"
PEGADO=f"""() => {{ const bad=[]; const nx=innerWidth; document.querySelectorAll('.view.active {CARDS.replace(',',', .view.active ')}').forEach((c) => {{ const r=c.getBoundingClientRect(); if(!r.width) return;
  const w=document.createTreeWalker(c,4); let n; while((n=w.nextNode())) {{ if(!n.data.trim()) continue; if(n.parentElement.closest('svg')) continue; const g=document.createRange(); g.selectNodeContents(n); for(const q of g.getClientRects()) {{ if(q.width<2) continue; if(q.left-r.left<7 || r.right-Math.min(q.right,n.parentElement.getBoundingClientRect().right)<3) bad.push(n.data.trim().slice(0,30)+' '+Math.round(q.left-r.left)); }} }} }}); return bad.slice(0,4); }}"""
for t in ('comida','ayuno','entrenar','historial','musculos','progreso','nutricion','cuerpo','salud','ajustes'):
    ev(f"switchTab('{t}')"); a.wait(200)
    if t=='ajustes': ev("document.querySelectorAll('details.pf').forEach((d)=>d.open=true)"); a.wait(100)
    if t=='historial': ev("document.querySelector('.hw-days .on').click()")
    TAP="() => { const bad=[]; document.querySelectorAll('.view.active button, .view.active summary, .view.active .file-btn, .view.active select, .view.active input:not([type=file])').forEach((b) => { if (b.closest('details:not([open])') && !b.closest('summary')) return; let r=b.getBoundingClientRect(); if(r.width<4||r.height<4||b.disabled) return; if (b.closest('[inert]')) return; if (b.matches('.switch input')) return; b.scrollIntoView({block:'center',inline:'nearest'}); r=b.getBoundingClientRect(); const x=r.left+r.width/2; if(x<0||x>innerWidth) return; const e=document.elementFromPoint(x,r.top+r.height/2); if(!e||!(b===e||b.contains(e)||e.contains(b)&&e.tagName==='LABEL')) bad.push((b.id||b.className||b.textContent).slice(0,40)+' tapado por '+(e&&(e.className.baseVal??e.className)||e&&e.tagName)); }); scrollTo(0,0); return [...new Set(bad)].slice(0,5); }"
    tap=P.evaluate(TAP)
    if t=='ajustes':
        for sec in donde:
            ev(f"void (document.getElementById('{sec}').open=true)"); a.wait(120); tap+=P.evaluate(TAP)
    a.check(f'{t}: todo se puede tocar', not tap, tap)
    p=P.evaluate(PEGADO); w=ev('document.documentElement.scrollWidth-innerWidth'); a.check(f'{t}: textos con margen y sin desborde', not p and w<=0, (p,w))
# --- v3.1: al actualizar, la polea se suma una vez y después manda lo que elijas
ev("async()=>{await WTDB.setSetting('equipment',['barra','banco']);await WTDB.setSetting('equipment_version',1);}"); P.reload(); a.wait(900); a.check('la polea se suma al equipo guardado', ev('settings.equipment.join()')=='barra,banco,polea')
ev("WTDB.setSetting('equipment',['barra','banco'])"); P.reload(); a.wait(900); a.check('si la apagas, queda apagada', ev('settings.equipment.join()')=='barra,banco')
# --- v3.2: el músculo de cada ejercicio y cuándo subir de peso
a.check('cada músculo tiene su dibujo', ev("WTCatalog.MUSCLES.every(m=>{const d=document.createElement('div');WTBodyMap.renderPart(d,[m.id],'red');return d.querySelector('.bm-muscle.worked') && [...d.querySelectorAll('.bm-muscle')].every(p=>p.dataset.muscle===m.id) && !/NaN/.test(d.innerHTML)})"))
ev("""async()=>{ settings.weightStep=2.5; const d=shiftISO(todayISO(),-5); const mk=(e,k,r,n)=>({id:'v32'+n,fecha:d,ejercicio:e,peso:k,reps:r,createdAt:n});
  records=[mk('Press Banca',60,8,1),mk('Press Banca',60,7,2),mk('Curl Con Barra',30,8,3)]; await WTDB.replaceAllRecords(records);
  const it=(name,reps)=>({name,sets:1,reps,rest:60}); await startSession({name:'Prueba',items:[it('Press Banca','6–8'),it('Curl Con Barra','8–10'),it('Press Militar','6–8')]}); switchTab('entrenar'); }"""); a.wait(300)
abre=lambda i: (ev(f"()=>{{sxFocus=session.exercises[{i}];renderSession()}}"), a.wait(150), P.inner_text('.sx.open'))[2]
t=abre(0); a.check('dice que toca subir y por qué', 'Llegaste a 8 reps con 60 kg' in t and '62,5 kg' in t, t); a.check('dibuja el músculo', P.is_visible('.sx.open .sx-zone svg'))
t=abre(1); a.check('dice qué falta para subir', 'Subes a 32,5 kg cuando hagas 10 reps y ninguna serie baje de 8' in t, t)
t=abre(2); a.check('la primera vez ayuda a elegir el peso', 'Primera vez' in t, t)
ev("async()=>{const e=session.exercises[0];await toggleSet(e,e.sets[0],'62.5','8');stopRest();sxFocus=session.exercises[1];renderSession()}"); a.wait(200)
a.check('al terminar dice la próxima', 'La próxima: sube a 65 kg' in P.inner_text('.sx.complete'), P.inner_text('.sx.complete')); a.check('sesión sin desborde', ev('document.documentElement.scrollWidth-innerWidth')<=0)
ev("()=>{selectedExerciseFilter='Curl Con Barra';switchTab('progreso')}"); a.wait(250); a.check('Progreso dice la próxima vez', '30 kg × 9' in P.inner_text('#progressNext'), P.inner_text('#progressNext'))
ev("async()=>{session=null;await saveSession()}")
# --- v3.3: splits, próxima vez y animaciones
ev("async()=>{settings.equipment=ALL_EQUIPMENT.slice();await WTDB.setSetting('equipment',settings.equipment);await applySplit(WTCatalog.SPLITS.find(s=>s.id==='ppl'),true);switchTab('entrenar')}"); a.wait(200)
a.check('dice el split que usas', 'Push Pull Legs' in P.inner_text('.sp-switch')); P.click('.sp-switch'); a.wait(200); a.check('Cambiar split ofrece las 4 y la tuya', ev("document.querySelectorAll('#splitList [data-split]').length")==5)
P.click('#splitList [data-split="own"]'); a.wait(200)
P.click('#btnMySplitSave'); a.check('no deja un día vacío', ev('routines.length')==3 and P.is_visible('#sheetMySplit'))
for i,ps in enumerate((['Pecho','Tríceps'],['Espalda','Bíceps'],['Piernas','Abdominales'])):
    for q in ps: P.click(f'.ms-day[data-day="{i}"] [data-part="{q}"]')
P.fill('#mySplitName','Mi <b>split'); a.check('Haz tu split sin desborde', ev('document.documentElement.scrollWidth-innerWidth')<=0)
P.click('#btnMySplitSave'); a.wait(200); P.click('text=Cambiar a Mi'); a.wait(200); P.click('#btnConfirmYes'); a.wait(400)
a.check('la semana sigue los días del split', ev("weekGoal")==3)
# --- cada split con sus días: la semana los sigue, la racha no se corta y el que ya usas cambia solo los días
racha = ev("()=>{const s=weekStats();const m=s.days[0];records=records.filter(r=>r.fecha<m);weekGoals=[];weekGoal=1;return weekStats().streak}")
ev("async()=>{await applySplit(WTCatalog.SPLITS.find(s=>s.id==='bro'),true)}"); a.check('Bro Split son 5 días y la racha sigue', racha>0 and ev('weekGoal')==5 and ev('weekStats().streak')==racha and ev("weekStreak((d)=>records.some(r=>r.fecha===d),weekGoalOn,'2000-01-01').streak")==racha, (racha, ev('weekStats().streak')))
ev("applySplit(WTCatalog.SPLITS.find(s=>s.id==='ppl'),true,3)"); a.wait(300); ev("async()=>{routines[0].items.pop();await saveRoutines();openSplitSheet()}"); a.wait(200); r=ev('JSON.stringify(routines)')
P.click('#splitList [data-split="ppl"]'); a.wait(200); P.click('text=Pasar a 6 días'); a.wait(400); a.check('pasar a 6 días no toca las rutinas', ev('weekGoal')==6 and ev('JSON.stringify(routines)')==r)
ev("applySplit(WTCatalog.SPLITS.find(s=>s.id==='full'),false)"); a.wait(300); a.check('agregar rutinas no cambia la semana', ev('weekGoal')==6 and ev('routines.length')==5)
ev("async()=>{await setWeekGoal(4);openMySplit();splitDraft=[['Pecho','Tríceps'],['Espalda','Bíceps'],['Piernas','Abdominales']].map(parts=>({name:'',parts}));trainKind='muscle';await applySplit({name:'Mi <b>split',week:[3],routines:splitDraft.map((d,i)=>({id:newId('r'),name:splitDayName(d,i),desc:'',split:'Mi <b>split',items:splitDayItems(d)}))},true)}"); a.wait(300)
a.check('crea el split', ev("routines.map(r=>r.name).join('|')")=='Pecho y tríceps|Espalda y bíceps|Piernas y abdominales' and 'Mi <b>split' in P.inner_text('.sp-switch'), ev("routines.map(r=>r.name).join('|')"))
a.check('máximo 3 series y sin repetir', ev("routines.every(r=>r.items.every(i=>i.sets<=3)&&new Set(r.items.map(i=>i.name)).size===r.items.length&&r.items.length>=5)"))
a.check('cada parte tiene ejercicios con cualquier equipo', ev("""()=>{const q=settings.equipment;const ok=[['corporal'],['mancuernas'],['trx'],['polea'],['barra']].every(e=>{settings.equipment=e;return SPLIT_PARTS.every(([n])=>{const l=splitDayItems({name:'',parts:[n]});return (l.length||(e[0]==='corporal'&&n==='Bíceps'))&&l.every(i=>WTCatalog.findExercise(i.name).equipment.every(x=>x==='corporal'||e.includes(x)))})});settings.equipment=q;return ok}"""))
P.reload(); a.wait(900); a.check('el split queda guardado', ev('routines.length')==3 and ev('currentSplit().name')=='Mi <b>split')
ev("()=>switchTab('entrenar')"); a.wait(150); P.click('.slab-side.s0'); a.wait(150); a.check('tocar una franja la elige', P.inner_text('.mission-name').lower()=='espalda y bíceps' and ev("document.querySelectorAll('.sw-panel.now').length")==1)
a.check('nunca pide más reps que el tope', ev("(()=>{const s=nextStep({name:'Press Banca',target:{reps:'6–8'}},[{peso:40,reps:8},{peso:40,reps:5}]);return !s.up&&s.reps===8})()"))
P.emulate_media(reduced_motion='no-preference')
c=a.ctx.new_cdp_session(P); T=lambda k,p: c.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':p})
antes=P.inner_text('.mission-name'); T('touchStart',[{'x':290,'y':400}])
for x in (270,220,160,100): T('touchMove',[{'x':x,'y':401}]); a.wait(20)
ev("()=>{window.__sw=[...document.querySelectorAll('.sw-panel')]}"); a.wait(30); medio=ev("document.querySelectorAll('.sw-panel.now').length"); T('touchEnd',[]); a.wait(900)
a.check('deslizar cambia de rutina sin abrir nada', medio==0 and P.inner_text('.mission-name')!=antes and ev("document.querySelector('.sw-panel.now .mission-name').textContent===document.querySelector('.slabs .mission-name').textContent && [...document.querySelectorAll('.sw-panel')].every((x,i)=>x===window.__sw[i])") and ev('overlayStack.length')==0, (antes,P.inner_text('.mission-name')))
ev("()=>{selectedExerciseFilter='Press Banca';switchTab('progreso')}"); a.wait(1300); a.check('los números terminan en su valor', P.inner_text('#kpiMaxPeso').startswith('62,5'), P.inner_text('#kpiMaxPeso'))
P.emulate_media(reduced_motion='reduce'); ev("async()=>{await applySplit(WTCatalog.SPLITS.find(s=>s.id==='ppl'),true)}")
# --- v3.3.1: editar las series de un ejercicio desde Progreso
ev("""async()=>{const mk=(k,r,n)=>({id:'v331'+n,fecha:shiftISO(todayISO(),-1),ejercicio:'Press Banca',peso:k,reps:r,createdAt:n});records=[mk(40,4,1),mk(40,4,2),mk(40,3,3)];await WTDB.replaceAllRecords(records);selectedExerciseFilter='Press Banca';switchTab('entrenar');switchTab('progreso')}"""); a.wait(250)
ev("()=>{window._f=selectedExerciseFilter; selectedExerciseFilter='Press Banca'; renderProgressMuscles('Press Banca')}")
a.check('músculos del ejercicio', ev("[...document.querySelectorAll('#progressMuscles dd')].map(x=>x.textContent).join()")=='Pectoral,Tríceps,Hombro frontal' and ev("[...new Set([...document.querySelectorAll('#progressMuscles .bm-muscle.worked')].map(x=>x.dataset.muscle))].sort().join()")=='deltFront,pectoral')
ev("renderProgressMuscles('Sentadilla Con Barra')"); a.check('otra zona si ahí no cabe un principal', P.locator('#progressMuscles .px-body > div').count()==2)
ev("renderProgressMuscles('Inventado Mío')"); a.check('sin músculos, se pueden elegir', P.locator('#progressMuscles .px-ask').count()==1)
ev("()=>{selectedExerciseFilter=window._f; renderProgressMuscles(window._f)}")
P.click('#btnExerciseSets'); a.wait(200); KG='.es-row >> nth=%d >> .es-kg'
P.fill(KG%0,'20'); P.click(KG%1); a.wait(200); a.check('editar guarda sin quitarte el campo siguiente', ev("records.find(r=>r.id==='v3311').peso")==20 and ev("document.activeElement.closest('.es-row').dataset.set")=='v3312')
P.fill(KG%1,'22,5'); P.keyboard.press('Enter'); a.wait(200); a.check('acepta coma', ev("records.find(r=>r.id==='v3312').peso")==22.5)
P.click('#toastAction'); a.wait(200); a.check('deshacer vuelve al peso anterior', P.input_value(KG%1)=='40' and ev("records.find(r=>r.id==='v3312').peso")==40)
P.fill(KG%1,'abc'); P.keyboard.press('Enter'); a.wait(150); a.check('un peso inválido no se guarda', P.input_value(KG%1)=='40' and ev("records.find(r=>r.id==='v3312').peso")==40)
a.check('Editar series sin desborde', ev("(()=>{const p=document.querySelector('#sheetExerciseSets .sheet-panel');return p.scrollWidth<=p.clientWidth})()"))
P.fill(KG%1,'20'); P.keyboard.press('Enter'); P.fill(KG%2,'20'); P.keyboard.press('Enter'); a.wait(200); ev("closeOverlay('sheetExerciseSets')"); a.wait(150); a.check('el récord se recalcula', P.inner_text('#kpiMaxPeso').startswith('20 '), P.inner_text('#kpiMaxPeso'))
P.reload(); a.wait(900); a.check('la corrección queda guardada', ev("records.map(r=>r.peso).join()")=='20,20,20', ev("records.map(r=>r.peso).join()"))
# --- v3.3.2: aviso de versión nueva
GH=lambda tag,apk: """async()=>{const f=window.fetch;let n=0;window.fetch=async()=>{n++;return{ok:true,json:async()=>({tag_name:'%s',assets:%s})}};updateCheckedAt=0;await autoCheckUpdate();await autoCheckUpdate();window.fetch=f;return n}"""%(tag,"[{name:'app.apk',browser_download_url:'https://example.com/a.apk'}]" if apk else '[]')
luz=lambda: ev("document.querySelector('#btnPerfil').classList.contains('has-update')")
ev(GH('v99.0.0',False)); a.check('sin el APK subido no avisa', not luz())
n=ev(GH('v99.0.0',True)); a.check('con versión nueva enciende Perfil y no repite la consulta', luz() and n==1, n)
nav('ajustes'); a.check('Perfil ofrece descargarla', P.is_visible('#updateCard a') and P.get_attribute('#updateCard a','href')=='https://example.com/a.apk' and ev('document.documentElement.scrollWidth-innerWidth')<=0)
P.reload(); a.wait(900); a.check('lo recuerda sin internet', luz())
ev("async()=>{updateCheckedAt=0;const f=window.fetch;window.fetch=async()=>{throw new Error('sin red')};await autoCheckUpdate();window.fetch=f}"); a.check('sin internet no falla', luz() and ev('updateCheckedAt')==0)
ev(GH('v'+ev('APP_VERSION'),True)); nav('ajustes'); a.check('al día se apaga', not luz() and not P.is_visible('#updateCard'))
# --- v3.3.3: reps de la meta, Hierro y la barra del rango a la vista
ev("""async()=>{profile={sex:'male',birthYear:2002,heightCm:183};await saveProfile();bodyLog=[{id:'b',fecha:todayISO(),peso:93.4,grasa:null,musculo:null,cintura:null,createdAt:1}];records=[{id:'q',fecha:todayISO(),ejercicio:'Press Banca',peso:60,reps:6,createdAt:1}];await WTDB.replaceAllRecords(records);ladderLift.pectoral='bench';switchTab('entrenar');switchTab('musculos')}"""); a.wait(300)
a.check('la barra del rango se ve sin bajar', ev("document.querySelector('.or-bar').getBoundingClientRect().bottom<=document.querySelector('.bottom-nav').getBoundingClientRect().top"))
ev("openMuscleSheet('pectoral')"); a.wait(200); L=lambda: P.inner_text('#muscleSheetHead .ladder').replace('\n',' ')
t=L(); a.check('parte en 8 reps y muestra Hierro superado', '8 reps' in t and 'Hierro' in t and 'Superado' in t, t)
P.click('[data-ladder-step="1"]'); P.click('[data-ladder-step="1"]'); a.wait(150); a.check('elegir 10 reps', '10 reps' in L() and ev('settings.rankReps')==10)
P.reload(); a.wait(900); ev("()=>{selectedExerciseFilter='Press Banca';switchTab('progreso')}"); a.wait(200); a.check('la elección queda guardada y vale en Progreso', '× 10' in P.inner_text('#progressRank'), P.inner_text('#progressRank'))
ev("async()=>{settings.rankReps=8;await WTDB.setSetting('rankReps',8)}")
# --- v3.3.4: Empezar no se vuelve a dibujar al cambiar de rutina
ev("async()=>{await applySplit(WTCatalog.SPLITS.find((s)=>s.id==='ppl'),true);switchTab('entrenar');window.__go=document.querySelector('#trainHero .slab-go')}"); a.wait(300)
antes=P.inner_text('#trainHero .slab-go'); P.click('.slab-side >> nth=0'); a.wait(500)
a.check('Empezar cambia de rutina sin parpadear', ev("window.__go===document.querySelector('#trainHero .slab-go')") and P.inner_text('#trainHero .slab-go')!=antes, antes+' / '+P.inner_text('#trainHero .slab-go'))
# --- v3.3.5: nada queda debajo de Empezar, y los botones calzan con lo dibujado
ev("scrollTo(0,0)"); a.wait(200)
m=ev("(()=>{const q=(s)=>document.querySelector(s).getBoundingClientRect(),g=q('#trainHero .slab-go');return [q('.sw-panel.now .slab-view').bottom,q('#trainHero .slab-view').bottom,g.top,g.bottom,q('.bottom-nav').top]})()")
a.check('la lista termina antes de Empezar', m[0]<=m[2], m); a.check('Empezar pegado a la barra', abs(m[3]-m[4])<=1, m); a.check('los botones calzan con el dibujo', abs(m[0]-m[1])<=1, m)
# --- v3.5.0: lastre en flexiones y quien instala parte de cero
m=ev("(()=>{const f=(n,kg,r)=>{const l=WTStandards.liftForSet(n,kg,foldText);return WTStandards.mark(l.id,l.kg,r,80,calcular1RM)};return [f('Flexiones',0,20),f('Flexiones',10,20),f('Flexiones',20,8),f('Flexiones',0,50),f('Flexiones',10,50),f('Flexiones Profundas Con Mancuernas',10,20),f('Flexiones Diamante',10,10)]})()")
a.check('el lastre suma en flexiones', m[0]==20 and 20<m[1]<26 and 8<m[2]<20 and m[3]==50<=m[4] and m[5]==20 and m[6]>10, m)
a.check('sin serie de ejemplo', ev('INITIAL_SEED.length')==0)
# --- v3.3.6: respaldo dañado, copia automática completa, pantalla encendida y seguridad
import json, tempfile
def importar(aj):
    with tempfile.NamedTemporaryFile('w',suffix='.json',delete=False) as t: json.dump({'records':[{'id':'z1','fecha':ev('todayISO()'),'ejercicio':'Press Banca','peso':60,'reps':8}],'settings':aj},t)
    P.set_input_files('#inputImportJson',t.name); a.wait(300); P.click('#btnImportReplace'); a.wait(500); os.unlink(t.name)
ev("async()=>{bodyLog=[{id:'b9',fecha:todayISO(),peso:81.5,grasa:null,musculo:null,cintura:null,createdAt:1}];await saveBodyLog()}")
R0=ev("JSON.stringify([routines,bodyLog.map((e)=>e.peso),records.length])")
MAL='<img src=x onerror="window.__xss=1">'
importar({'routines':[{},None,{'id':'q','name':MAL,'items':[None,{},{'name':'Press Banca','sets':'x'}]}],'custom_exercises':[None,{},{'name':MAL}],'body_log':[None,{},{'fecha':ev('todayISO()'),'peso':MAL}],'exercise_meta':{'Press Banca':None},'profile':{'birthYear':'x'},'train_notes':{'x':{}}})
P.reload(); a.wait(900); roto=[]
for t in ('comida','entrenar','musculos','progreso','nutricion','cuerpo','salud','historial','ajustes','ayuno'):
    try: ev(f"switchTab('{t}')"); a.wait(80)
    except Exception as e: roto.append(t)
a.check('un respaldo dañado no deja pantallas sin abrir', not roto and ev('routines.length')==1 and ev('routines[0].items.length')==1 and ev('bodyLog.length')==0, roto)
a.check('el texto de un respaldo no se ejecuta', ev("window.__xss===undefined && !document.querySelector('img[src=x]')"))
ev('restoreSnapshot()'); a.wait(500); a.check('la copia devuelve rutinas, peso y series', ev("JSON.stringify([routines,bodyLog.map((e)=>e.peso),records.length])")==R0)
ev("window.__on=[];window.AndroidNative={setKeepAwake:(v)=>__on.push(v),haptic(){},setSystemBars(){}};syncScreen()"); ev("startSessionFromRoutine(routines[0])"); a.wait(200); ev('closeSession()'); a.wait(200); ev('delete window.AndroidNative')
a.check('pantalla encendida solo entrenando', ev('__on')[0]==False and True in ev('__on') and ev('__on')[-1]==False, ev('__on'))
antes_csp=len(a.errors)
a.check('no corre código ajeno ni se conecta a otros sitios', ev("""async()=>{const s=document.createElement('script');s.textContent='window.__malo=1';document.head.append(s);let red=false;const h=new Promise((r)=>document.addEventListener('securitypolicyviolation',(e)=>{if(e.effectiveDirective==='connect-src')r(true)}));fetch('https://example.com/').catch(()=>{});red=await Promise.race([h,new Promise((r)=>setTimeout(()=>r(false),800))]);return window.__malo===undefined&&red}"""))
# --- v3.6.0: Ejercicios reordenado, gráfico con números y carta de Perfil
ev("""async()=>{records=[60,62.5,65].map((p,i)=>({id:'gr'+i,fecha:shiftISO(todayISO(),-7*(2-i)),ejercicio:'Press Banca',peso:p,reps:8,createdAt:i}));bodyLog=[{id:'b1',fecha:todayISO(),peso:80,grasa:20,musculo:null,cintura:null,createdAt:1}];await saveBodyLog();profile={sex:'male',birthYear:2002,heightCm:180};selectedExerciseFilter='Press Banca';switchTab('progreso');scrollTo(0,0)}"""); a.wait(400)
y=ev("['#kpiMaxPeso','#progressRank','#progressChart','#kpi1RM'].map((q)=>document.querySelector(q).getBoundingClientRect().top)")
a.check('orden: peso, rango, gráfico y 1RM al final', y==sorted(y) and y[1]>0, y)
a.check('peso máximo y próxima vez, lado a lado', abs(ev("document.querySelector('.px-top .kpi-label').getBoundingClientRect().top-document.querySelector('#progressNext span').getBoundingClientRect().top"))<3)
a.check('muestra cuánto subió', '2,5 kg' in P.inner_text('#kpiDelta'), P.inner_text('#kpiDelta'))
for m in ('rm_dia','volumen_dia','todas','peso_dia'): P.click(f'[data-mode="{m}"]'); a.wait(80)
t=ev("(()=>{const l=[],o=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(x){l.push(x);return o.apply(this,arguments)};progressChart.redraw();CanvasRenderingContext2D.prototype.fillText=o;return l})()")
a.check('el gráfico escribe cada valor y cada día', all(x in t for x in ('60','62,5','65 kg')) and all(str(d) in t for d in ev("[0,7,14].map((n)=>parseISODate(shiftISO(todayISO(),-n)).getDate())")), t)
ev("()=>{switchTab('ajustes');scrollTo(0,0)}"); a.wait(200); a.check('Perfil: carta con el rango y la meta en la lista', P.inner_text('#pfCard h2').strip()!='' and P.locator('.pc-stat').count()==3 and P.is_visible('#pfGoal [data-food-goal]'), P.inner_text('#pfCard'))
for t in ('progreso','cuerpo','musculos','ajustes'):
    ev(f"()=>switchTab('{t}')"); a.wait(150); a.check(f'{t} no se sale de ancho', ev('document.documentElement.scrollWidth<=innerWidth'))
ev("()=>switchTab('cuerpo')")
for m in ('grasa','cintura','peso'): ev(f"(m)=>document.querySelector('[data-body-chart=\"{m}\"]').click()") if False else ev(f"()=>document.querySelector('[data-body-chart=\"{m}\"]').click()")
a.wait(200); a.errors[antes_csp:]=[e for e in a.errors[antes_csp:] if 'Content Security Policy' not in e]   # esos avisos son el bloqueo que se acaba de probar
# --- v3.11: lista con filtros, calentamiento, descanso entre ejercicios e inicio de la meta
ev("""async()=>{records=[['Press Banca',60,6],['Curl Con Barra',45,8],['Sentadilla Con Barra',40,8]].map(([ejercicio,peso,reps],i)=>({id:'l'+i,fecha:shiftISO(todayISO(),-3+i),ejercicio,peso,reps,createdAt:i+1}));await WTDB.replaceAllRecords(records);progressMuscle='all';progressSort='reciente';switchTab('progreso');openExercisePicker('filter')}"""); a.wait(300)
a.check('la lista parte por lo más reciente', P.locator('.pl-row').count()==3 and 'Sentadilla' in P.inner_text('.pl-row >> nth=0'))
P.click('[data-sort="rango"]'); orden=ev("[...document.querySelectorAll('.pl-row b:first-child')].length && getExercisesSortedByRecent().map(s=>exerciseRank(s.name)?.score).filter(Number.isFinite).length"); a.check('ordena por rango y todos tienen el suyo', orden==3 and 'Curl' in P.inner_text('.pl-row >> nth=0'), P.inner_text('.pl-row >> nth=0'))
P.click('#pickerFilters button:has-text("Bíceps")'); a.check('filtra por músculo', P.locator('.pl-row').count()==1); ev("closeOverlay('sheetExercisePicker')"); a.wait()
ev("async()=>{session=null;await saveSession();stopRest();switchTab('entrenar');await startSession({name:'P',items:[{name:'Press Banca',sets:1,reps:'6–8',rest:120},{name:'Curl Con Barra',sets:1,reps:'8–10',rest:90}]})}"); a.wait(400); n=ev('records.length')
P.click('.sx.open .sx-warm .sx-check'); a.wait(); P.click('.sx.open .sw-add'); a.wait()
a.check('calentar no cuenta como serie', ev('records.length')==n and ev('sessionSetCount()')==0 and P.locator('.sx.open .sx-warm .sx-row').count()==2 and P.is_visible('#restTimer'))
P.click('.sx.open .sx-grid .sx-check'); a.wait(); a.check('al cambiar de ejercicio descansa y dice cuál sigue', P.inner_text('#restLabel')=='Sigue Curl Con Barra' and ev('rest.total')==180 and ev('records.length')==n+1, P.inner_text('#restLabel'))
P.click('.sx.open .sx-grid .sx-check'); a.wait(); a.check('con todo listo es un descanso normal', P.inner_text('#restLabel')=='Descanso'); ev("async()=>{stopRest();session=null;await saveSession();renderTrain()}")
ev("""async()=>{bodyLog=[['a',-60,95],['b',-20,94],['c',0,93.4]].map(([id,d,peso],i)=>({id,fecha:shiftISO(todayISO(),d),peso,grasa:null,musculo:null,cintura:null,createdAt:i}));foodGoal=normalizeGoal({objective:'bajar',target:75,daily:'sentado',trainDays:3});await saveBodyLog();switchTab('cuerpo')}"""); a.wait(300)
a.check('una meta sin fecha parte en el peso más alto', ev('goalStart().kg')==95 and 'con 95 kg' in P.inner_text('.bg-start'), P.inner_text('.bg-start'))
ev("setGoalSince(shiftISO(todayISO(),-20))"); a.wait(200); a.check('se cambia cuándo empezó', ev('goalStart().kg')==94 and 'Partiste en 94' in P.inner_text('#bodyHero')); P.reload(); a.wait(900); a.check('y queda guardado', ev('foodGoal.since===shiftISO(todayISO(),-20)'))
# --- v3.14: video de la técnica y Entrenar igual en todos los splits
a.check('todos los ejercicios tienen nombre en inglés y rango', ev("WTCatalog.EXERCISES.every((e)=>WTCatalog.ENGLISH[e.name] && WTStandards.liftForSet(e.name,10,foldText))") and ev("Object.keys(WTCatalog.ENGLISH).length===WTCatalog.EXERCISES.length"))
ev("async()=>{session=null;await saveSession();switchTab('entrenar');await startSession({name:'P',items:[{name:'Pullover Con Mancuerna',sets:1,reps:'10–12',rest:90}]})}"); a.wait(400)
a.check('el botón abre el video, o lo busca si no se conoce', P.is_visible('.sx.open .sx-video') and P.get_attribute('.sx.open .sx-video','href')=='https://www.youtube.com/watch?v=_SMllwNTV3g' and ev("videoLink('Press Arnold').includes('results?search_query=MuscleWiki%20dumbbell%20arnold%20press') && Object.keys(WTCatalog.VIDEOS).every((n)=>WTCatalog.findExercise(n))") and P.get_attribute('.sx.open .sx-video','target')=='_blank')
ev("async()=>{stopRest();session=null;await saveSession();renderTrain()}"); medidas=[]
for s_ in ev("WTCatalog.SPLITS.map((s)=>s.id)"):
    ev(f"applySplit(WTCatalog.SPLITS.find((s)=>s.id==='{s_}'),true)"); a.wait(400)
    medidas.append(ev("(()=>{const r=(q)=>document.querySelector('.sw-panel.now '+q).getBoundingClientRect(),b=r('.slab-body'),v=r('.slab-view'),t=r('.slab-top'),l=document.querySelector('.slab-side').getBoundingClientRect();return [b.y,b.width,b.height,v.x,v.y,v.width,t.height].map(Math.round)})()"))
a.check('misma figura y mismo botón con cualquier split', all(x==medidas[0] for x in medidas), medidas)
a.end()
