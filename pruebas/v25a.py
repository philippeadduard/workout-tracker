"""Capturas de todas las pantallas de la v2.5 con datos de ejemplo."""
import sys
from base import App
W=int(sys.argv[1]) if len(sys.argv)>1 else 384; H=int(sys.argv[2]) if len(sys.argv)>2 else 832
OUT=f'/tmp/wt-fotos/{W}'
import os; os.makedirs(OUT,exist_ok=True)
SEED="""async () => {
  const by=(q)=>{const r=FOODS().search(allFoods(),q)[0]; if(!r) throw new Error("sin "+q); return r.food||r;};
  const add=(d,meal,q)=>{const f=by(q); const a=defaultAmount(f); return makeEntry(f,{fecha:shiftISO(todayISO(),d),meal,...a});};
  const L=[];
  for(let d=-12;d<0;d++){ if(d===-5) continue;
    L.push(add(d,'desayuno','avena'),add(d,'desayuno','leche descremada'),add(d,'almuerzo','pechuga de pollo'),add(d,'almuerzo','arroz'),add(d,'once','marraqueta'),add(d,'once','palta'));
    if(d%2) L.push(add(d,'colacion','platano')); }
  L.push(add(0,'desayuno','avena'),add(0,'desayuno','leche descremada'),add(0,'desayuno','platano'));
  await addEntries(L.map((e,i)=>({...e,createdAt:Date.now()-1e8+i})));
  foodGoal = normalizeGoal({objective:'bajar',daily:'poco',trainDays:3,trainMin:60,rates:{bajar:0.6},target:74});
  const s=suggestGoal(foodGoal); foodGoal.kcal=s.kcal; foodGoal.protein=s.protein; await WTDB.setSetting('food_goal',foodGoal);
  switchTab('comida'); }"""
if __name__=='__main__':
    a=App('http://localhost:8765/index.html',OUT,w=W,h=H)
    a.shot('00-vacio')
    a.ev(SEED)
    a.shot('01-hoy'); 
    P=a.page
    P.click('.nav-btn[data-tab="entrenar"]'); a.shot('02-entrenar'); a.shot('02b-entrenar',full=True)
    P.click('.nav-btn[data-tab="progreso"]'); a.shot('03-rango'); a.shot('03b-rango',full=True)
    P.click('#headerMenu'); P.click('[data-range="7"]'); a.shot('04-semana')
    P.click('[data-subtab="progreso"]'); a.shot('05-ejercicios')
    P.click('[data-subtab="cuerpo"]'); a.shot('06-peso',full=True)
    P.click('.nav-btn[data-tab="ajustes"]'); a.shot('07-perfil',full=True)
    a.end()
