import { PKG, sh, sleep, connect, ev, back, until, tapEl, webviewOrigin, launch, shot, check, fallas, consola } from './lib.mjs';
import { readFileSync } from 'node:fs';
// v2.5: las pantallas nuevas en el WebView de Android, con datos de ejemplo
sh(`am force-stop ${PKG}`); await sleep(800); await launch(); await connect(); await sleep(3000); webviewOrigin();
await ev(`(async () => {
  profile = { sex: 'male', birthYear: 2003, heightCm: 178 }; await saveProfile(); settings.lastBackupAt = Date.now(); fasting.active = null; fasting.history = []; await saveFasting();
  bodyLog = Array.from({ length: 8 }, (_, i) => ({ id: 'b' + i, fecha: shiftISO(todayISO(), i * 5 - 35), peso: 81.5 - i * 0.35, grasa: null, musculo: null, cintura: null, createdAt: i })); await saveBodyLog();
  const plan = [['Press Banca', 70, 6], ['Remo Con Barra', 60, 8], ['Sentadilla Con Barra', 90, 5], ['Press Militar', 42.5, 6], ['Curl Con Barra', 32.5, 8], ['Peso Muerto Rumano', 95, 8]]; const l = [];
  for (let d = 40; d > 0; d -= 2) for (const [ex, kg, r] of plan.slice(d % 3, d % 3 + 4)) for (let s = 0; s < 3; s++) l.push({ id: 'p' + d + ex + s, fecha: shiftISO(todayISO(), -d), ejercicio: ex, peso: kg, reps: r, createdAt: 1e12 + d * 1000 + s });
  records = l; await WTDB.replaceAllRecords(l);
  await removeEntries(foodLog.map((e) => e.id)); const by = (q) => { const r = FOODS().search(allFoods(), q)[0]; return r.food || r; }; const f = [];
  for (let d = -10; d <= 0; d++) for (const [m, q] of [['desayuno', 'avena'], ['desayuno', 'leche descremada'], ['almuerzo', 'pechuga de pollo'], ['almuerzo', 'arroz'], ['once', 'marraqueta'], ['colacion', 'platano']]) if (d || m === 'desayuno') { const x = by(q); f.push(makeEntry(x, { fecha: shiftISO(todayISO(), d), meal: m, ...defaultAmount(x) })); }
  await addEntries(f); foodGoal = normalizeGoal({ objective: 'bajar', daily: 'mixto', trainDays: 3, trainMin: 60, rates: { bajar: 0.6 }, target: 74 }); const s = suggestGoal(foodGoal); foodGoal.kcal = s.kcal; foodGoal.protein = s.protein; await WTDB.setSetting('food_goal', foodGoal);
  switchTab('comida'); })()`); await sleep(900); shot('40-hoy');
const pie = await ev("[document.querySelector('.day-line').getBoundingClientRect().bottom, document.querySelector('.bottom-nav').getBoundingClientRect().top, innerWidth, innerHeight].map(Math.round).join(' ')");
const [fin, barra] = pie.split(' ').map(Number); check('Comida vacía en menos de dos pantallas', fin <= barra * 2, pie);
await tapEl('#btnQuickAdd', 700); shot('41-mas'); await back(); await until('overlayStack.length === 0');
await tapEl('[data-meal="desayuno"]', 700); shot('42-comida'); await back(); await until('overlayStack.length === 0');
await tapEl('.nav-btn[data-tab="entrenar"]', 700); shot('43-entrenar'); await tapEl('.rs-row', 900); shot('44-historial'); check('la sesión queda abierta', (await ev("document.querySelectorAll('.day-card.open').length")) === 1);
await tapEl('#btnHeaderBack', 600); check('la flecha vuelve a Entrenar', (await ev('activeTab')) === 'entrenar');
await tapEl('.nav-btn[data-tab="progreso"]', 900); shot('45-rango'); await tapEl('#headerMenu', 400); await back(); check('atrás cierra el menú', await ev("document.getElementById('headerMenuList').classList.contains('hidden') && activeTab === 'musculos'")); await tapEl('#headerMenu', 400); await tapEl('[data-range="7"]', 700); shot('46-semana'); await tapEl('#headerMenu', 400); await tapEl('[data-range="rank"]', 400); await tapEl('[data-subtab="cuerpo"]', 900); shot('47-peso');
await tapEl('.nav-btn[data-tab="ajustes"]', 700); shot('48-perfil'); await tapEl('#pfDatos summary', 700); shot('49-datos'); check('se abre Mis datos', await ev("document.getElementById('pfDatos').open"));
await tapEl('#pfGoal [data-food-goal]', 900); await ev("document.querySelector('.goal-panel').scrollTop = 500"); await sleep(400); shot('50-meta'); check('calorías fijas al bajar', await ev("(() => { const r = document.querySelector('#goalNow b').getBoundingClientRect(), p = document.querySelector('.goal-panel').getBoundingClientRect(); return document.querySelector('.goal-panel').scrollTop > 200 && r.top >= p.top && r.bottom < innerHeight / 2; })()")); await back();
await ev("(async () => { if (!routines.length) await applySplit(WTCatalog.SPLITS.find((s) => s.id === 'ppl'), true); startSessionFromRoutine(routines[0]); })()"); await sleep(900); shot('51-sesion'); const j = await ev("(() => { scrollTo(0, 400); return document.querySelector('.sv-head').getBoundingClientRect().top - document.querySelector('.app-header').getBoundingClientRect().bottom; })()"); check('la barra de la sesión queda pegada al título', Math.abs(j) < 2, j); await sleep(300); shot('52-sesion-abajo');
const kb = () => sh('dumpsys input_method').includes('mInputShown=true'); const barra2 = "getComputedStyle(document.querySelector('.bottom-nav')).display !== 'none'";
await tapEl('#sessionExercises input', 1800); check('escribiendo una serie, la barra de abajo se esconde', kb() && !(await ev(barra2)), await ev("innerHeight + ' ' + document.body.className")); shot('52b-sesion-teclado');
await back(1200); check('al bajar el teclado vuelve', !kb() && (await ev(barra2)) && (await ev('activeTab')) === 'entrenar');
await tapEl('.nav-btn[data-tab="comida"]', 700); shot('53-hoy-sesion'); await ev('closeSession()');
// Foto de la tabla nutricional: el lector entero corriendo en el WebView
const foto = readFileSync(new URL('../etiqueta.jpg', import.meta.url)).toString('base64');
await ev(`(() => { window.__et = null; const b = Uint8Array.from(atob('${foto}'), (c) => c.charCodeAt(0)); readLabel(new Blob([b], { type: 'image/jpeg' })).then((r) => { window.__et = r.result ? [r.result.kcal, r.result.p, r.result.c, r.result.f, r.result.basis].join() : 'nada'; }, (e) => { window.__et = 'error ' + e.message; }); })()`);
for (let i = 0; i < 90 && !(await ev('window.__et')); i++) await sleep(2000);
const et = await ev('window.__et'); check('lee la foto de la tabla nutricional', et === '367,13.5,58,7.2,g', et);
const malos = consola.filter((c) => !c.includes('Error injecting safe area CSS')); check('sin errores en la consola', malos.length === 0, malos.slice(0, 5).join(' | '));
console.log(fallas() ? `\n${fallas()} fallas` : '\nTodo OK'); process.exit(fallas() ? 1 : 0);
