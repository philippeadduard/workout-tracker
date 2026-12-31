"""Tendones: biblioteca, días, cronómetro, rango, molestia y respaldo. python3 tendones.py url carpeta"""
import sys
from base import App
a = App(sys.argv[1], sys.argv[2]); P = a.page; ev = a.ev
a.check('sin nombres repetidos y todo enlazado', ev("""()=>{const C=WTCatalog,E=C.TENDON_EXERCISES,n=E.map(e=>e.name);
  return new Set(n).size===n.length&&!n.some(x=>C.EXERCISES.some(e=>e.name===x))&&Object.entries(C.HARDER).flat().concat(Object.keys(WTTendons.USE)).every(x=>C.findExercise(x))
  &&E.every(e=>e.how&&e.tendons.every(t=>C.TENDONS.some(x=>x.id===t)))}"""))
a.check('cada tendón se puede trabajar sin equipo y está en la figura', ev("()=>{const d=document.createElement('div');WTBodyMap.render(d,{tendons:true,fill:()=>({color:'#fff',opacity:0})});return WTCatalog.TENDONS.every(t=>WTCatalog.TENDON_EXERCISES.some(e=>e.tendons[0]===t.id&&e.equipment.every(q=>q==='corporal'))&&t.figs.every(f=>d.querySelector(`[data-tendon=\"${f}\"]`)))}"))
a.check('los días calzan con cualquier equipo', ev("()=>[['corporal'],['corporal','banda'],['corporal','pesarusa'],['corporal','mancuernas'],ALL_EQUIPMENT].every(q=>WTCatalog.tendonDays(q).every(d=>d.items.length>=4&&d.items.every(i=>i.reps&&WTCatalog.findExercise(i.name).equipment.every(x=>q.includes(x)))))"))
a.check('más marca nunca da menos rango', ev("()=>{const c={bw:80,h:1.78,age:30,sex:'male'};return Object.entries(WTTendons.USE).every(([n,[,x]])=>{let p=-1;for(let i=1;i<=40;i++){const s=x.kg?WTTendons.score(n,i*3,x.lift?8:40,c):WTTendons.score(n,0,i*4,c);if(s===null||s<p-1e-9)return false;p=s}return true})}"))
P.click('.nav-btn[data-tab="entrenar"]'); a.wait(400); turno = ev("heroRoutine.id")
ev("switchTrainKind()"); a.wait(400); a.check('Entrenar pasa a tendones', ev("heroRoutine.tendon===true&&tendonRoutines.length===3"))
vol = ev("muscleVolume(7).get('aductores').sets"); ev("startSession({name:'T',items:[{name:'Copenhagen Sostenida',sets:1,reps:'15–30',rest:60},{name:'Curl Sostenido Con Barra',sets:1,reps:'30–45',rest:60}]})"); a.wait(400)
P.click('.sx.open .sx-hold'); a.wait(200); ev("hold.start-=35000"); a.wait(300); P.click('#btnHoldDone'); a.wait(200); ev("hold.start-=25000"); a.wait(300); P.click('#btnHoldDone'); a.wait(500)
a.check('el cronómetro anota el lado más bajo, sin pedir peso', 18 <= ev("records.at(-1).reps") <= 21, ev("records.at(-1).reps"))
ev("finishSession()"); a.wait(500); a.check('pregunta por la molestia', P.is_visible('#summaryPain')); P.click('[data-pain="7"]'); a.wait(300)
a.check('con molestia alta el día no da rango', ev("tendonRank('aductor').own.days===0&&tendonRank('aductor').kind==='avance'"))
P.click('[data-pain="2"]'); a.wait(300); a.check('con poca molestia sí', ev("tendonRank('aductor').kind==='conversion'")); P.click('#btnSummaryClose'); a.wait(300)
a.check('no suma series a los músculos', ev("muscleVolume(7).get('aductores').sets===%s&&!STD().liftForSet('Copenhagen Sostenida',0,foldText)" % vol))
ev("switchTab('musculos')"); a.wait(300); ev("toggleTendons()"); a.wait(400); a.check('Progreso muestra los 18', P.locator('.tendon-row').count() == 18)
P.locator('.tendon-row').first.click(); a.wait(300); a.check('abre un tendón', P.is_visible('.td-table')); ev("closeOverlay('sheetMuscle');toggleTendons()"); a.wait(300); a.check('y vuelve a los músculos', P.locator('.tendon-row').count() == 0)
P.reload(); a.wait(900); a.check('se guarda', ev("tendonRoutines.length===3&&Object.values(tendonPain)[0]===2"))
P.click('.nav-btn[data-tab="entrenar"]'); a.wait(400); a.check('el turno de los músculos no cambia', ev("heroRoutine.id") == turno)
a.end()
