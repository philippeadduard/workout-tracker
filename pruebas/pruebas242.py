import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from base import App
a=App(sys.argv[1],sys.argv[2],w=384,h=832); P,ev=a.page,a.ev
for grasa in (None,28):
    ev("async(g)=>{bodyLog=[];profile={sex:'male',birthYear:2003,heightCm:178};await setTodayWeight(93.3);if(g)await setTodayFat(g);foodGoal=null;switchTab('comida');openFoodGoal()}" if False else "void 0")
    P.evaluate("async(g)=>{bodyLog=[];profile={sex:'male',birthYear:2003,heightCm:178};bodyLog.push({id:uid(),fecha:shiftISO(todayISO(),-20),peso:93.3,grasa:g,musculo:null,cintura:null,createdAt:1});await saveBodyLog();foodGoal=null;switchTab('comida');openFoodGoal()}",grasa); a.wait(300)
    P.click('[data-goal-objective="bajar"]'); P.evaluate("(v)=>{const e=document.getElementById('goalRate');e.value=.6;e.dispatchEvent(new Event('input',{bubbles:true}))}",0); P.fill('#goalTarget','75'); a.wait(100)
    f=ev("goalSteps(goalDraft,projectWeight(goalDraft))"); print([(r['when'],round(r['kg'],1),r['kcal'],r['protein']) for r in f])
    a.check('calorías bajan en cada etapa', len(f)>=4 and all(f[i]['kcal']>=f[i+1]['kcal'] for i in range(len(f)-2)) and f[0]['kcal']-f[-2]['kcal']>=80 and f[-1]['kcal']>f[-2]['kcal'])
    a.check('hoy = la meta mostrada', f[0]['kcal']==ev('goalDraft.kcal'))
    if grasa is None: ev("document.querySelector('.steps').scrollIntoView({block:'center'})"); a.shot('p1-tabla')
    P.click('[data-goal-save]'); a.wait(300); a.check('sin aviso al guardar', P.locator('.fd-adjust').count()==0)
    m=f[2]; r=P.evaluate("async(kg)=>{await setTodayWeight(kg);renderFood();return currentGoal()}",round(m['kg'],1)); a.check('registrar el peso da lo que decía la tabla', abs(r['kcal']-m['kcal'])<=10 and r['protein']==m['protein'],(r,m))
    a.check('avisa el ajuste', str(f'{r["kcal"]:,}').replace(',','.') in P.inner_text('.fd-adjust'), P.inner_text('.fd-adjust'))
    if grasa is None: a.shot('p2-aviso')
P.reload(); a.wait(900); a.check('el aviso queda guardado', ev("Boolean(foodGoal.adjust)"))
ev('openFoodGoal()'); a.wait(300); P.click('[data-goal-kcal="-50"]'); a.wait(100); a.check('a mano avisa que queda fija', 'queda fija' in P.inner_text('#goalLive') and P.locator('.steps').count()==0)
a.end()
