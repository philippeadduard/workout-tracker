// Smoke test: carga la app real (index.html + db.js + chart.js + app.js) en jsdom con IndexedDB falso
// y ejercita los arreglos. Uso: node smoke.js <carpeta www>
require('fake-indexeddb/auto');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const www = process.argv[2];
const html = fs.readFileSync(path.join(www, 'index.html'), 'utf8').replace(/<script src=.*?<\/script>/g, '');
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://localhost/' });
const { window } = dom;
window.indexedDB = indexedDB;
window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) });
window.scrollTo = () => {};
window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} });
const errors = [];
window.addEventListener('error', (e) => errors.push(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => errors.push(e.reason));

const vm = require('vm');
const vmCtx = dom.getInternalVMContext();
for (const f of ['db.js', 'catalog.js', 'standards.js', 'bodymap.js', 'chart.js', 'emblem.js', 'training.js', 'body.js', 'tendons.js', 'celebrate.js', 'ambient.js', 'health.js', 'sleep.js', 'vitals.js', 'water.js', 'foods.js', 'productos.js', 'food.js', 'fasting.js', 'scan.js', 'label.js', 'camera.js', 'fitia.js', 'ai.js', 'home.js', 'welcome.js', 'web.js', 'app.js']) new vm.Script(fs.readFileSync(path.join(www, f), 'utf8'), { filename: f }).runInContext(vmCtx);

const $ = (id) => window.document.getElementById(id);
const ev = (code) => new vm.Script(code).runInContext(vmCtx);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (label, cond, extra = '') => {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${label}${extra ? ' — ' + extra : ''}`);
  if (!cond) fails++;
};

(async () => {
  // jsdom dispara DOMContentLoaded solo
  await sleep(300);
  check('la primera vez sale la bienvenida', ev("wl && wl.page") === 'yo');
  await ev('closeWelcome()');
  check('init sin errores', errors.length === 0, errors.map(String).join(' | '));

  check('la polea llega activada', ev("settings.equipment.includes('polea')"));

  // Primera vez: Entrenar pregunta cómo entrenas
  ev("switchTab('entrenar')");
  check('primera vez ofrece las 4 divisiones y armar la propia', ev('routines.length') === 0 && window.document.querySelectorAll('#trainHero [data-split]').length === 5);
  check('divisiones con ejercicios del catálogo, al fallo y máximo 3 series', ev("WTCatalog.SPLITS.every((s) => s.routines.every((r) => r && r.failure && r.items.every((it) => WTCatalog.findExercise(it.name) && it.sets <= 3)))"));
  await ev("applySplit(WTCatalog.SPLITS.find((s) => s.id === 'bro'), true)");
  check('elegir Bro Split deja 5 rutinas y 5 días', ev('routines.length') === 5 && ev('weekGoal') === 5);
  await ev("applySplit(WTCatalog.SPLITS.find((s) => s.id === 'upper'), false)");
  check('agregar otra división no borra las tuyas ni cambia la meta', ev('routines.length') === 9 && ev('weekGoal') === 5);
  await ev("(async () => { await applySplit(WTCatalog.SPLITS.find((s) => s.id === 'ppl'), true); weekGoal = 3; pickedRoutine = ''; switchTab('comida'); })()");

  // 1RM y límite de reps
  check('1RM 20kg×30 ya no se calcula', ev('calcular1RM(20, 30)') === null);
  check('1RM 90kg×3 sigue igual', Math.abs(ev('calcular1RM(90, 3)') - 95.294) < 0.01);

  // Guardar serie de 40 reps desde el formulario
  ev("selectedExerciseEntry = 'Abdominales'");
  $('pesoInput').value = '0';
  $('repsInput').value = '40';
  $('formRegistro').dispatchEvent(new window.Event('submit', { cancelable: true }));
  await sleep(100);
  check('se puede guardar una serie de 40 reps', ev("records.some(r => r.ejercicio === 'Abdominales' && r.reps === 40)"));

  // Fechas y números
  check("JSON con fecha ISO completa conserva su día", ev("normalizeRecord({fecha:'2026-06-16T10:00:00Z', ejercicio:'x', peso:1, reps:1}).fecha") === '2026-06-16');
  check('JSON con fecha basura se descarta (no pasa a hoy)', ev("normalizeRecord({fecha:'ayer', ejercicio:'x', peso:1, reps:1})") === null);
  check("CSV ';' con '62.5' → 62.5", ev("parseCsvText('fecha;ejercicio;peso;reps\\n2026-06-16;Press Banca;62.5;8').rows[0].peso") === 62.5);
  check("CSV ';' con '62,5' → 62.5", ev("parseCsvText('fecha;ejercicio;peso;reps\\n2026-06-16;Press Banca;62,5;8').rows[0].peso") === 62.5);
  const csv = ev("parseCsvText('fecha,ejercicio,peso,reps\\n16/06/26,Remo,50,10\\nmalo,Remo,50,10\\n2026-06-17,Remo,abc,10')");
  check('CSV: año de 2 dígitos se acepta y filas malas se reportan', csv.rows.length === 1 && csv.skipped.length === 2, JSON.stringify(csv.skipped));

  // Merge JSON dos veces no duplica
  const before = ev('records.length');
  const backup = JSON.parse(ev('buildJsonBackup()')).records;
  for (let i = 0; i < 2; i++) {
    ev(`pendingImport = { kind: 'json', rows: ${JSON.stringify(backup)}.map(normalizeRecord).filter(Boolean), settings: null }`);
    $('btnImportMerge').click();
    await sleep(100);
  }
  check('agregar el mismo respaldo dos veces no duplica', ev('records.length') === before, `${before} → ${ev('records.length')}`);
  check('se guardó una copia automática', !!ev('settings.autoSnapshot'));

  // Reemplazar + restaurar copia
  ev(`pendingImport = { kind: 'csv', rows: parseCsvText('fecha,ejercicio,peso,reps\\n2026-01-01,Solo,10,5').rows }`);
  $('btnImportReplace').click();
  await sleep(100);
  check('reemplazar deja 1 serie', ev('records.length') === 1);
  check('botón de restaurar visible', !$('btnRestoreSnapshot').classList.contains('hidden'));
  await ev('restoreSnapshot()');
  check('restaurar recupera el historial', ev('records.length') === before, String(ev('records.length')));

  // Fecha pegada al volver de segundo plano
  ev("records.forEach(r => r.createdAt = Date.now() - 24*3600*1000)");
  $('fechaInput').value = ev('yesterdayISO()');
  Object.defineProperty(window.document, 'visibilityState', { value: 'visible', configurable: true });
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await sleep(50);
  check('al volver otro día la fecha pasa a hoy', $('fechaInput').value === ev('todayISO()'));
  check('etiqueta dice "Hoy"', $('fechaPreview').textContent === 'Hoy');

  // Fecha elegida a mano se respeta
  $('fechaInput').value = '2026-01-01';
  $('fechaInput').dispatchEvent(new window.Event('change'));
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await sleep(50);
  check('fecha elegida a mano no se pisa', $('fechaInput').value === '2026-01-01');

  // Sesión reciente que cruza la medianoche no se parte
  $('btnSetToday').click();
  ev("fechaElegidaManual = false; records.push({id:'z', fecha: yesterdayISO(), ejercicio:'X', peso:1, reps:1, createdAt: Date.now() - 20*60*1000})");
  $('fechaInput').value = ev('yesterdayISO()');
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await sleep(50);
  check('última serie hace 20 min: no cambia la fecha', $('fechaInput').value === ev('yesterdayISO()'));

  // Recorrer pestañas (progreso con 1RM nulos, historial tabla, ajustes)
  for (const tab of ['progreso', 'historial', 'ajustes', 'entrenar']) ev(`switchTab('${tab}')`);
  ev("chartMode = 'rm_dia'; renderProgress()");
  $('btnModeTable').click();
  await sleep(100);
  check('pestañas sin errores', errors.length === 0, errors.map(String).join(' | '));
  check('estado de respaldo visible', $('pfRespaldoSub').textContent.length > 0, $('pfRespaldoSub').textContent);

  // Export nativo simulado (Capacitor + Filesystem + Share)
  const calls = [];
  window.Capacitor = {
    isNativePlatform: () => true,
    isPluginAvailable: () => true,
    Plugins: {
      Filesystem: { writeFile: async (o) => { calls.push(['write', o.directory, o.path]); return { uri: 'file:///cache/' + o.path }; } },
      Share: { share: async (o) => { calls.push(['share', o.files[0]]); } }
    }
  };
  $('btnExportarJson').click();
  await sleep(100);
  check('APK: exporta con Filesystem + Share', calls.length === 2 && calls[1][1].startsWith('file:///cache/'), JSON.stringify(calls));
  check('APK: no abre el textarea de copia', $('modalExport').classList.contains('hidden'));
  check('registra fecha del último respaldo', ev('settings.lastBackupAt') > 0);


  // ---- v1.3: músculos, rutinas, catálogo ----
  check('TRX se mantiene en mayúsculas', ev("toTitleCase('remo TRX')") === 'Remo TRX');
  check('Press Banca toma músculos del catálogo', ev("getExerciseMuscles('Press Banca').primary.join()") === 'pectoral');
  ev("openMuscleEditor('Abdominales')");
  await sleep(50);
  check('editor de músculos abierto', !$('sheetMuscleEdit').classList.contains('hidden'));
  ev("muscleEditState = new Map([['abdominales','primary'],['oblicuos','secondary']])");
  await ev('saveMuscleEditor()');
  check('músculos propios guardados', ev("getExerciseMuscles('Abdominales').source") === 'user' && ev("exerciseMeta['Abdominales'].secondary[0]") === 'oblicuos');
  await ev("renameExerciseMeta('Abdominales', 'Crunch Con Peso')");
  check('renombrar mueve los músculos', !!ev("exerciseMeta['Crunch Con Peso']") && !ev("exerciseMeta['Abdominales']"));
  check('backup JSON incluye músculos', JSON.parse(ev('buildJsonBackup()')).settings.exercise_meta['Crunch Con Peso'] !== undefined);

  ev("switchTab('musculos')");
  await sleep(50);
  check('mapa dibuja zonas', window.document.querySelectorAll('#bodyMap .bm-muscle').length > 30);
  ev("multiSelected.add('pectoral'); multiSelected.add('biceps')");
  const items = ev("buildSessionItems(['pectoral','biceps'])");
  check('sesión por músculos: 4 ejercicios, primero multiarticular', items.length === 4 && items[0].rest === 150, JSON.stringify(items.map(i => i.name)));

  ev("settings.equipment = ['trx']");
  const trxOnly = ev("buildSessionItems(['pectoral'])");
  check('con solo TRX propone ejercicios TRX', trxOnly.every(i => /TRX/.test(i.name)), JSON.stringify(trxOnly.map(i => i.name)));
  ev("settings.equipment = ['barra','mancuernas','banco','trx','corporal']");

  // ---- v1.4: sesión con hoja de series ----
  ev("switchTab('entrenar')");
  check('hay 3 rutinas sugeridas (PPL)', ev('routines.map(r => r.name).join()') === 'Push,Pull,Legs');
  check('PPL: máximo 3 series por ejercicio', ev('routines.every(r => r.items.every(it => it.sets <= 3))'));
  check('PPL: ejercicios del catálogo', ev('routines.every(r => r.items.every(it => WTCatalog.findExercise(it.name)))'));
  const mig = ev("migrateRoutines([{ id: 'full-a', name: 'A', items: [] }, { id: 'mia', name: 'Mía', items: [] }, { id: 'trx', name: 'T', items: [] }]).map(r => r.id).join()");
  check('migración cambia sugeridas viejas y deja las tuyas', mig === 'ppl-push,ppl-pull,ppl-legs,mia', mig);
  ev("startSessionFromRoutine(routines.find(r => r.id === 'ppl-push'))");
  await sleep(100);
  check('sesión abierta con 6 ejercicios', !$('sessionView').classList.contains('hidden') && ev('session.exercises.length') === 6);
  const nBefore = ev('records.length');
  const firstCard = () => window.document.querySelector('#sessionExercises .sx');
  let row = firstCard().querySelectorAll('.sx-grid .sx-row:not(.sx-hdr)')[0];
  row.querySelector('.sx-kg').value = '0';
  row.querySelector('.sx-reps').value = '12';
  row.querySelector('.sx-check').click();
  await sleep(120);
  check('marcar ✓ guarda la serie', ev('records.length') === nBefore + 1 && ev('session.exercises[0].sets[0].done') === true);
  check('descanso arranca al marcar', !$('restTimer').classList.contains('hidden'));
  row = firstCard().querySelectorAll('.sx-grid .sx-row:not(.sx-hdr)')[1];
  check('segunda serie propone reps', /^\d+$/.test(row.querySelector('.sx-reps').placeholder), row.querySelector('.sx-reps').placeholder);
  row.querySelector('.sx-check').click();
  await sleep(120);
  check('✓ con placeholder usa los valores propuestos', ev('records.length') === nBefore + 2);
  // editar una serie ya marcada actualiza el registro
  row = firstCard().querySelectorAll('.sx-grid .sx-row:not(.sx-hdr)')[1];
  row.querySelector('.sx-reps').value = '10';
  row.querySelector('.sx-reps').dispatchEvent(new window.Event('change'));
  await sleep(100);
  check('editar serie marcada actualiza reps', ev("records.find(r => r.id === session.exercises[0].sets[1].recordId).reps") === 10);
  // desmarcar borra
  firstCard().querySelectorAll('.sx-grid .sx-row:not(.sx-hdr)')[1].querySelector('.sx-check').click();
  await sleep(100);
  check('desmarcar borra la serie', ev('records.length') === nBefore + 1);
  // agregar ejercicio
  ev("pickerMode = 'session-add'");
  await ev("selectExerciseFromPicker('Curl Martillo', false)");
  await sleep(100);
  check('agregar ejercicio a la sesión', ev('session.exercises.length') === 7 && ev('session.exercises[6].name') === 'Curl Martillo');
  // terminar
  await ev('finishSession()');
  await sleep(100);
  check('terminar muestra resumen y cierra', ev('session') === null && !$('modalSummary').classList.contains('hidden'));
  check('ofrece actualizar la rutina (cambió)', !$('btnSummaryUpdateRoutine').classList.contains('hidden'));
  $('btnSummaryUpdateRoutine').click();
  await sleep(100);
  check('rutina actualizada con el ejercicio nuevo', ev("routines.find(r => r.id === 'ppl-push').items.length") === 7);
  check('series quedan en el historial', ev('records.length') === nBefore + 1);

  // ---- rutinas: crear, eliminar ----
  ev('openRoutineEditor(null)');
  $('routineNameInput').value = 'Pecho y espalda';
  ev("pickerMode = 'routine-add'");
  await ev("selectExerciseFromPicker('Press Banca', false)");
  await ev("selectExerciseFromPicker('Remo TRX', true)");
  await ev('saveRoutineEditor()');
  await sleep(50);
  check('crear rutina', ev("routines[0].name") === 'Pecho y espalda' && ev('routines[0].items.length') === 2);
  ev("confirmDeleteRoutine(routines[0])");
  await sleep(50);
  $('btnConfirmYes').click();
  await sleep(100);
  check('eliminar rutina', !ev("routines.some(r => r.name === 'Pecho y espalda')"));

  // ---- editor de músculos sobre la figura ----
  ev("openMuscleEditor('Curl Martillo')");
  await sleep(50);
  const paths = window.document.querySelectorAll('#muscleEditMap .bm-muscle[data-muscle="triceps"]');
  check('editor muestra la figura', paths.length === 6, String(paths.length));
  paths[0].dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  paths[0].dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  check('tocar dos veces deja secundario', ev("muscleEditState.get('triceps')") === 'secondary');
  await ev('saveMuscleEditor()');
  check('guardado incluye tríceps secundario', ev("exerciseMeta['Curl Martillo'].secondary.includes('triceps')"));

  // ---- serie suelta ----
  window.document.querySelector('[data-train-mode="suelta"]').click();
  await sleep(50);
  check('modo serie suelta visible', !$('paneSuelta').classList.contains('hidden') && $('paneRutinas').classList.contains('hidden'));

  ev("pickerMode = 'entry'; pickerGroupFilter = 'pierna'; renderExercisePickerList('')");
  const names = [...window.document.querySelectorAll('#pickerList .picker-item-name')].map(e => e.textContent);
  check('filtro Pierna en el selector', names.includes('Sentadilla goblet') && !names.includes('Press banca'), names.slice(0, 5).join(', '));
  check('sin errores en las funciones nuevas', errors.length === 0, errors.map(String).join(' | '));


  // ---- v1.5: estándares, rangos, cuerpo, ejercicios propios ----
  const S = 'WTStandards';
  check('umbral press banca 80 kg hombre = 56/75/98/124/151', ev(`${S}.thresholds('bench', 80, 'male').map(Math.round).join()`) === '56,75,98,124,151');
  check('interpolación 85 kg ≈ tabla (60/80/104)', ev(`${S}.thresholds('bench', 85, 'male').map(Math.round).slice(0,3).join()`) === '61,80,104', ev(`${S}.thresholds('bench', 85, 'male').map(Math.round).join()`));
  check('98 kg en banca a 80 kg = Oro (intermedio)', ev(`${S}.tierFor(${S}.score('bench', 98, 80, 'male', 25)).name`) === 'Oro');
  check('151 kg = Leyenda', ev(`${S}.tierFor(${S}.score('bench', 151, 80, 'male', 25)).name`) === 'Leyenda');
  check('ajuste por edad 50 años = 1,13', Math.abs(ev(`${S}.ageFactor(50)`) - 1.13) < 1e-9 && ev(`${S}.ageFactor(30)`) === 1);
  check('kg para llegar a Oro = umbral intermedio', Math.round(ev(`${S}.kgForScore('bench', 3, 80, 'male', 25)`)) === 98);

  check('sin perfil no hay rango', ev("muscleRank('pectoral').status") === 'no-profile');
  ev("profile.sex = 'male'; bodyLog = [{ id: 'b1', fecha: '2026-12-01', peso: 80 }]; records.push({ id: 'sm1', fecha: '2026-06-16', ejercicio: 'Press Banca', peso: 60, reps: 8 })");
  const rk = ev("muscleRank('pectoral')");
  check('con perfil hay rango de pectoral', rk.status === 'ok', JSON.stringify({ s: rk.status, t: rk.tier && rk.tier.name, lift: rk.liftName }));
  check('los 19 músculos tienen tabla', ev(`WTCatalog.MUSCLES.every((m) => (${S}.MUSCLE_LIFTS[m.id] || []).length > 0 && muscleRank(m.id).status !== 'no-standard')`));
  check('guardar cualquier ejercicio mueve el rango de su músculo principal', ev(`(() => { const keep = records; const bad = WTCatalog.EXERCISES.filter((e) => { const id = ${S}.liftIdFor(e.name, foldText); if (!id) return true; const reps = ${S}.LIFTS[id].reps; records = [{ id: 'tx', fecha: '2026-12-01', ejercicio: e.name, peso: reps ? 0 : 20, reps: reps ? 30 : 10 }]; return !Object.keys(${S}.MUSCLE_LIFTS).some((m) => e.primary.includes(m) && muscleRank(m).status === 'ok'); }).map((e) => e.name); records = keep; return bad.join(', '); })()`) === '');
  check('plancha en segundos y marcada como aproximada', ev(`(() => { const keep = records; records = [{ id: 'px', fecha: '2026-12-01', ejercicio: 'Plancha', peso: 0, reps: 90 }]; const r = muscleRank('abdominales'); const h = rankLineHtml(r) + nextTierText(r) + rankLadderHtml('abdominales'); records = keep; return h.includes('90 s') && h.includes('(aprox.)') && h.includes('Meta aproximada') && !h.includes('90 reps'); })()`));
  check('polea: mitad por lado', ev(`${S}.score(${S}.liftIdFor('Jalón A Un Brazo', foldText), 42.5, 80, 'male', 25)`) === ev(`${S}.score('latPull', 85, 80, 'male', 25)`));
  check('45 ejercicios de polea', ev("WTCatalog.EXERCISES.filter((e) => e.equipment.includes('polea')).length") === 45);
  check('Push Pull Legs sin cambios', ev("WTCatalog.ROUTINES.map((r) => r.items.map((i) => i.name + i.sets).join()).join('|')") === 'Press Banca3,Press Inclinado Con Mancuernas2,Press De Hombros Con Mancuernas2,Elevaciones Laterales3,Aperturas Con Mancuernas2,Extensión De Tríceps Sobre La Cabeza2|Remo Con Barra3,Remo Con Mancuerna2,Pullover Con Mancuerna2,Pájaros Con Mancuernas2,Curl Con Barra2,Curl Martillo2|Sentadilla Con Barra3,Peso Muerto Rumano3,Sentadilla Búlgara2,Curl Femoral TRX2,Elevación De Gemelos Con Barra3,Rodillas Al Pecho TRX2');
  check('tablas ordenadas y con ejercicio en el catálogo', ev(`Object.entries(${S}.LIFTS).every(([id, l]) => WTCatalog.findExercise(l.name) && Object.values(${S}.MUSCLE_LIFTS).some((x) => x.includes(id)) && ['male', 'female'].every((x) => l[x].every((r) => r.length === 6 && r.every((v, i) => i < 2 || i === 1 || v >= r[i - 1]))))`));
  check('dominadas: 13 reps a 80 kg = Oro', ev(`${S}.score('pullUps', 13, 80, 'male', 25)`) === 3);
  check('dominadas con lastre valen más reps', ev(`${S}.mark('pullUps', 20, 8, 80, calcular1RM)`) === 13 && ev(`${S}.mark('pullUps', 0, 15, 80, calcular1RM)`) === 15);
  check('guardar gemelos y remo mueve su rango', ev(`(() => { const keep = records; const st = (e, kg, reps, m) => { records = [{ id: 'gx', fecha: '2026-12-01', ejercicio: e, peso: kg, reps }]; return muscleRank(m).status === 'ok'; };
    const out = WTCatalog.EXERCISES.filter((e) => e.primary.includes('gemelos')).every((e) => st(e.name, e.equipment.includes('corporal') || e.equipment.includes('trx') ? 0 : 20, 15, 'gemelos')) && st('Elevación De Gemelos', 0, 25, 'gemelos') && st('Remo Con Barra', 44, 6, 'trapecio') && st('Encogimientos Con Barra', 60, 15, 'trapecio'); records = keep; return out; })()`));
  check('más de 12 reps cuentan como 12', ev(`${S}.mark('calf', 60, 20, 80, calcular1RM) === calcular1RM(60, 12)`));
  check('rango por reps sin peso', ev(`(() => { const keep = records; records = [{ id: 'dx', fecha: '2026-12-01', ejercicio: 'Dominadas', peso: 0, reps: 10 }, { id: 'lx', fecha: '2026-12-01', ejercicio: 'Elevación De Piernas Colgado', peso: 0, reps: 12 }]; const a = muscleRank('dorsales'), b = muscleRank('abdominales'); const t = nextTierText(a), l = rankLadderHtml('dorsales'); records = keep; return a.status === 'ok' && a.tier.id === 'plata' && b.status === 'ok' && t.includes('3 reps') && !t.includes('kg') && l.includes('+3 reps'); })()`));

  ev("muscleRange = 'rank'; switchTab('musculos')");
  await sleep(80);
  check('Progreso: rango con escalera, una figura y músculos', window.document.querySelectorAll('#view-musculos .or-ladder li').length === 8 && window.document.querySelectorAll('#view-musculos .bodymap').length === 1 && window.document.querySelectorAll('#bodyMap .bm-muscle').length > 40 && window.document.querySelectorAll('#muscleList .mt-row').length > 12);
  ev("multiSelected.clear(); multiSelected.add('biceps'); multiSelected.add('pectoral'); buildSessionFromMuscles()");
  await sleep(40);
  check('por músculos muestra ejercicios para elegir', window.document.querySelectorAll('#musclePickBody .mp-section').length === 2 && window.document.querySelectorAll('#musclePickBody .mp-item.on').length >= 2);
  window.document.querySelector('#musclePickBody .mp-item:not(.on)').click();
  check('se puede sumar un ejercicio', ev('musclePick.chosen.size') >= 3);
  ev("closeOverlay('sheetMusclePick')");
  ev("pickerGroupFilter = 'all'; pickerMode = 'session-add'; renderExercisePickerList('')");
  const heads = [...window.document.querySelectorAll('#pickerList .picker-group')].map(h => h.textContent);
  check('selector agrupado por músculo en orden', heads[0] === 'Pectoral' && heads.includes('Bíceps') && heads.indexOf('Pectoral') < heads.indexOf('Gemelos'), heads.slice(0,4).join('|'));
  check('catálogo sin repetidos y con músculos y equipo válidos', ev(`(() => { const C = WTCatalog; const n = C.EXERCISES.map((e) => foldText(e.name)); return new Set(n).size === n.length && C.EXERCISES.every((e) => [...e.primary, ...e.secondary].every((id) => C.muscle(id)) && e.equipment.every((id) => C.EQUIPMENT.some((x) => x.id === id))); })()`));
  check('todo ejercicio tiene rango, video y nombre bien escrito', ev(`WTCatalog.EXERCISES.filter((e) => !${S}.liftIdFor(e.name, foldText) || !WTCatalog.ENGLISH[e.name] || toTitleCase(e.name) !== e.name).map((e) => e.name).join()`) === '');
  check('el equipo nuevo no se enciende solo y cada pieza trae ejercicios', ev("!settings.equipment.some((x) => ALL_EQUIPMENT.includes(x) && !FIRST_EQUIPMENT.includes(x)) && ALL_EQUIPMENT.length === WTCatalog.EQUIPMENT.length && WTCatalog.EQUIPMENT.every((q) => WTCatalog.EXERCISES.concat(WTCatalog.CARDIO).some((e) => e.equipment.includes(q.id)))"));
  check('lo que se aguanta sin peso no pide kilos', ev("WTCatalog.EXERCISES.filter((e) => e.unit === 's' && e.equipment.some((x) => ['anillas', 'paralelas', 'cuerdas', 'dominadas'].includes(x))).every((e) => isBodyweightExercise(e.name)) && !isBodyweightExercise('Empuje De Trineo') && !isBodyweightExercise('Voltear Neumático')"));
  check('el buscador entiende nombres de gimnasio', ev(`[['pec deck', 'Aperturas En Máquina'], ['flys', 'Aperturas En Máquina'], ['leg press', 'Prensa De Piernas'], ['lat pulldown', 'Jalón Al Pecho'], ['dips', 'Fondos En Paralelas'], ['gravitron', 'Dominadas Asistidas En Máquina']].filter(([q, n]) => !matchesSearch(CAT().findExercise(n), foldText(q))).join()`) === '');
  check('con ayuda de la máquina, menos kilos es mejor', ev(`(() => { const n = 'Dominadas Asistidas En Máquina'; const st = nextStep({ name: n, target: { reps: '6–10' } }, [{ peso: 30, reps: 10 }, { peso: 40, reps: 10 }]); const m = (kg, r) => ${S}.mark(${S}.liftIdFor(n, foldText), kg, r, 80, calcular1RM); return st.up && st.kg === 30 - settings.weightStep && setRm({ ejercicio: n, peso: 30, reps: 10 }) === null && setVolume({ ejercicio: n, peso: 30, reps: 10 }) === 0 && m(10, 8) > m(30, 8) && m(60, 8) < 0.5 && m(0, 8) === 8; })()`));
  check('buscar en plural y por equipo', ev(`['sentadillas bulgaras con mancuerna', 'dominada', 'flexiones con mancuernas'].every((q) => WTCatalog.EXERCISES.some((e) => matchesSearch(e, q))) && !WTCatalog.EXERCISES.some((e) => matchesSearch(e, 'xyz')) && !matchesSearch(WTCatalog.findExercise('Dominadas'), 'con')`));
  check('catálogo con más de 100 ejercicios', ev('WTCatalog.EXERCISES.length') > 100);
  check('nav: 5 pestañas, sin el botón +', window.document.querySelectorAll('.nav-btn').length === 5 && !$('btnQuickAdd'));
  ev("switchTab('historial')");
  check('historial vive dentro de Entrenar y tiene flecha', window.document.querySelector('.nav-btn[data-tab="entrenar"]').classList.contains('active') && !$('btnHeaderBack').classList.contains('hidden') && $('headerTitle').textContent === 'Historial');
  check('secciones ocultas fuera de Progreso', window.document.querySelector('[data-subnav="progreso"]').classList.contains('hidden'));

  // v1.6: escalera de metas
  ev("settings.rankReps = 1; openMuscleSheet('pectoral')");
  await sleep(60);
  const rows = [...window.document.querySelectorAll('#muscleSheetHead .ladder-row')];
  check('escalera con los 7 rangos y Hierro primero', rows.length === 8 && rows[0].textContent.includes('Hierro'), String(rows.length));
  check('escalera ordenada de Bronce a Leyenda', rows[7].textContent.includes('Leyenda') && rows[1].textContent.includes('Bronce'));
  const platinoKg = rows.find(r => r.textContent.includes('Platino')).querySelector('.lr-kg').textContent;
  check('platino pectoral 80 kg ≈ 115–125 kg', /^1[12]\d/.test(platinoKg), platinoKg);
  for (let i = 0; i < 7; i++) window.document.querySelector('[data-ladder-step="1"]').click();
  await sleep(40);
  const platino8 = window.document.querySelector('#muscleSheetHead .ladder-row:nth-child(5) .lr-kg').textContent;
  check('elegir 8 reps baja los kg y se guarda', parseFloat(platino8) < parseFloat(platinoKg) && ev('settings.rankReps') === 8, platino8);
  window.document.querySelector('[data-ladder-lift="dbBench"]').click();
  await sleep(40);
  check('cambia a press con mancuernas', window.document.querySelector('[data-ladder-lift="dbBench"]').classList.contains('active'));
  ev("closeOverlay('sheetMuscle')");

  // migración de 'hombros'
  ev("exerciseMeta = { 'Press Militar': { primary: ['hombros'], secondary: ['triceps'] }, 'Mi Press': { primary: ['pectoral'], secondary: ['hombros'] } }");
  ev("migrateExerciseMeta(exerciseMeta)");
  check('migra hombros del catálogo', JSON.stringify(ev("exerciseMeta['Press Militar'].primary")) === '["deltFront","deltLateral"]');
  check('migra hombros propio a frontal', JSON.stringify(ev("exerciseMeta['Mi Press'].secondary")) === '["deltFront"]');
  ev("exerciseMeta = {}");
  check('hombro posterior con tabla', ev("muscleRank('deltRear').status") === 'no-data');
  check('figura sin hombros viejos', !window.document.querySelector('[data-muscle="hombros"]'));
  const piezas = (id) => window.document.querySelectorAll(`#bodyMap [data-muscle="${id}"]`).length;
  check('serratos, oblicuos y abductores aparte', piezas('serratos') === 6 && piezas('oblicuos') === 8 && piezas('abductores') === 4);
  const partes = () => [...new Set([...window.document.querySelectorAll('#bodyMap .bm-muscle')].map((p) => p.dataset.muscle))].sort().join();
  const deHombre = partes();
  const sexoAntes = ev('profile.sex');
  ev("profile.sex = 'female'; renderMuscles()");
  check('mujer: figura propia con los mismos músculos', Boolean(window.document.querySelector('#bodyMap .bm-hair')) && partes() === deHombre);
  ev(`profile.sex = '${sexoAntes}'; renderMuscles()`);
  check('hombre: vuelve su figura', !window.document.querySelector('#bodyMap .bm-hair'));
  ev("exerciseMeta = { 'Flexiones': { primary: ['pectoral'], secondary: ['triceps', 'serratos'] } }");
  ev("migrateExerciseMeta(exerciseMeta)");
  check('los serratos guardados se conservan', JSON.stringify(ev("exerciseMeta['Flexiones'].secondary")) === '["triceps","serratos"]');
  ev("exerciseMeta = {}");
  check('abdomen: 3 pares y uno largo', window.document.querySelectorAll('#bodyMap [data-muscle="abdominales"]').length === 7);
  check('curl martillo tiene su tabla', ev("WTStandards.liftIdFor('Curl Martillo', WTCatalog.foldName)") === 'hammer');
  check('lateral sin presses', ev("WTStandards.MUSCLE_LIFTS.deltLateral.every((id) => !/press/i.test(WTStandards.LIFTS[id].name))"));
  check('mancuernas marcan kg c/u', ev("isDumbbellExercise('Remo Con Mancuerna')") === true && ev("isDumbbellExercise('Press Banca')") === false);
  ev("switchTab('entrenar')");
  check('Entrenar con semana y siguiente rutina', Boolean(window.document.querySelector('#trainHero .mission')) && window.document.querySelectorAll('#trainHero .wk-days li').length === 7);
  check('la que toca no se repite en las franjas', ev('session') ? true : window.document.querySelectorAll('#trainHero .slab-side').length === Math.min(3, ev('routines.length') - 1));
  check('rutina del día reconocida', ev("routineForDay(new Set(routines[0].items.map(i => i.name)))") === ev('routines[0].name'));
  ev("switchTab('progreso')");
  await sleep(60);
  check('progreso ya no repite el rango general', !window.document.querySelector('#view-progreso .or-ladder'));
  check('gemelos por los dos lados (2 piezas de frente, 3 de espalda)', window.document.querySelectorAll('#bodyMap [data-muscle="gemelos"]').length === 10);
  check('tríceps en 3 cabezas', window.document.querySelectorAll('#bodyMap [data-muscle="triceps"]').length === 6);
  check('isquios en 3 piezas', window.document.querySelectorAll('#bodyMap [data-muscle="isquios"]').length === 6);
  ev("weekGoal = 2; openStreaks()");
  window.document.querySelector('[data-streak-kind="train"][data-streak-step="-1"]').click();
  check('meta semanal ajustable', ev('weekGoal') === 1);
  ev("weekGoal = 3; closeOverlay('sheetStreak')");
  check('figura con 3 hombros', ['deltFront','deltLateral','deltRear'].every(id => window.document.querySelector(`#bodyMap [data-muscle="${id}"]`)));

  ev("openMuscleSheet('gemelos')");
  await sleep(60);
  const tiles = [...window.document.querySelectorAll('#muscleSheetBody .ex-tile .ex-name')].map(e => e.textContent);
  check('gemelos incluye elevación con barra', tiles.includes('Elevación De Gemelos Con Barra'), tiles.join(', '));
  check('hoja de músculo agrupa por equipo', window.document.querySelectorAll('#muscleSheetBody .ms-section').length >= 2);
  ev("closeOverlay('sheetMuscle')");

  // crear ejercicio propio
  ev("openExerciseForm({ primary: ['dorsales'] })");
  $('exFormName').value = 'remo invertido en barra';
  ev("exForm.equipment.add('barra'); exForm.muscles.set('biceps', 'secondary')");
  await ev('saveExerciseForm()');
  await sleep(80);
  check('ejercicio propio creado', ev("customExercises.some(c => c.name === 'Remo Invertido En Barra')") && ev("exerciseMeta['Remo Invertido En Barra'].primary[0]") === 'dorsales');
  ev("pickerMode = 'entry'; pickerGroupFilter = 'all'; renderExercisePickerList('remo inv')");
  check('aparece en el selector sin series', [...window.document.querySelectorAll('#pickerList .picker-item-name')].some(e => e.textContent === 'Remo invertido en barra'));
  check('aparece en dorsales', ev("exercisesForMuscle('dorsales').own.some(o => o.st.name === 'Remo Invertido En Barra')"));

  // medición corporal
  ev("switchTab('cuerpo')");
  await sleep(60);
  ev('openBodyEntry(null)');
  $('bodyPeso').value = '78,5'; $('bodyGrasa').value = '15';
  await ev('saveBodyEntry()');
  await sleep(60);
  check('medición guardada', ev("bodyLog.some(e => e.peso === 78.5 && e.grasa === 15)"));
  check('cuerpo muestra peso y masa magra', $('bodyHero').textContent.includes('78,5') && $('bodyComp').textContent.includes('66,7'), $('bodyComp').textContent.replace(/\s+/g,' ').slice(0,120));
  check('cuerpo ya no repite los rangos', !window.document.querySelector('#view-cuerpo .bm-muscle'));
  const bk = JSON.parse(ev('buildJsonBackup()')).settings;
  check('respaldo incluye perfil, mediciones y ejercicios propios', bk.profile.sex === 'male' && bk.body_log.length === 2 && bk.custom_exercises.length === 1);
  // formulario corto de perfil
  ev("profile.sex = ''; bodyLog = []; muscleRange = 'rank'; switchTab('musculos')");
  await sleep(40);
  check('sin perfil aparece el formulario corto', Boolean(window.document.querySelector('#rankNote [data-quick-save]')));
  window.document.querySelector('#rankNote [data-quick-sex="male"]').click();
  window.document.querySelector('#rankNote [data-quick-weight]').value = '82';
  window.document.querySelector('#rankNote [data-quick-save]').click();
  await sleep(120);
  check('formulario corto guarda sexo y peso', ev("profile.sex") === 'male' && ev("currentBodyweight()") === 82);
  check('después desaparece el formulario', $('rankNote').classList.contains('hidden'));
  check('sin errores v1.6', errors.length === 0, errors.map(String).join(' | '));

  console.log(fails ? `\n${fails} fallas` : '\nTodo OK');
  process.exit(fails ? 1 : 0);
})();
