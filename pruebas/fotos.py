import os
from base import App
from v25a import SEED
OUT='/tmp/wt-fotos'; os.makedirs(OUT,exist_ok=True)
a=App('http://localhost:8765/index.html',OUT,w=384,h=832); P,ev=a.page,a.ev; ev(SEED)
ev("""async()=>{ const F=(s)=>FOODS().find('b:'+s); await addEntries([makeEntry(F('pechuga'),{fecha:todayISO(),meal:'almuerzo',amount:180,portion:null,qty:180}),makeEntry(F('arroz-blanco'),{fecha:todayISO(),meal:'almuerzo',amount:200,portion:null,qty:200})]);
 records=records.concat([]); let n=0; const names=['ppl-pull','ppl-push','ppl-legs']; records=[]; for(let i=0;i<20;i++){ const r=routines[i%3===0?0:i%3===1?2:1]; const d=shiftISO(todayISO(),-(2+i*2)); r.items.forEach((it,k)=>{ for(let s=0;s<it.sets;s++) records.push({id:'q'+(n++),fecha:d,ejercicio:it.name,peso:[62.5,30,17.5,12,25,10][k%6]-i*0.5,reps:8-(s===2?1:0),createdAt:1e12-i*1e6+k*100+s}); }); }
 for(const [e,kg,r] of [['Press Banca',77.5,6],['Remo Con Barra',67.5,8],['Sentadilla Con Barra',97.5,5],['Curl Con Barra',40,8],['Press Militar',50,6],['Peso Muerto Rumano',102.5,8]]) records.push({id:'w'+e,fecha:shiftISO(todayISO(),-4),ejercicio:e,peso:kg,reps:r,createdAt:1e12+5});
 renderBackupStatus(); renderFood(); }"""); a.shot('1')
P.click('.nav-btn[data-tab="entrenar"]'); a.shot('2'); P.click('.nav-btn[data-tab="progreso"]'); a.shot('3'); P.click('.nav-btn[data-tab="ajustes"]'); a.shot('4'); a.end()
