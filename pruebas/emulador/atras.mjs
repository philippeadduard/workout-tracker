import { PKG, adb, sh, sleep, connect, ev, back, until, untilNative, tapEl, webviewOrigin, foreground, pidof, launch, shot, check, fallas, consola } from './lib.mjs';

const apk = process.argv[2];
console.log('Android', sh('getprop ro.build.version.release'), 'API', sh('getprop ro.build.version.sdk'));
await sleep(15000); // que el teléfono recién encendido se calme
console.log(adb('install', '-r', '-g', apk));
await launch(); await connect(); await sleep(4000);
console.log(await ev('navigator.userAgent'), 'origen del WebView', webviewOrigin().join());
check('la app abre', foreground());
shot('01-inicio');
const n = 'overlayStack.length';

await ev("openExercisePicker('entry')"); await until(`${n} === 1`);
await back(); check('atrás cierra la ventana abierta', (await until(`${n} === 0`)) && foreground());

await ev("renderManageExercises(); openOverlay('sheetManageExercises'); openExerciseForm({})"); await until(`${n} === 2`);
await back(); check('con dos ventanas cierra solo la de arriba', (await until(`${n} < 2`)) && (await ev('overlayStack.join()')) === 'sheetManageExercises');
await sleep(2500); // esa ventana abre el teclado sola; mientras Android lo termina de esconder, el siguiente atrás es para el teclado
await back(); { const ok = (await until(`${n} === 0`)) && foreground(); check('y luego la otra', ok, ok ? '' : `ventanas ${await ev('overlayStack.join()')}, teclado ${sh('dumpsys input_method').includes('mInputShown=true')}`); }

// La bienvenida: atrás vuelve una pantalla y en la primera no la cierra
await ev("openWelcome()"); await ev("document.querySelector('[data-wl-skip]').click()"); await until("wl.page === 'meta'");
await back(); check('atrás en la bienvenida vuelve una pantalla', (await until("wl && wl.page === 'yo'")) && foreground());
await ev('closeWelcome()'); await until(`${n} === 0`);

check('parte en Hoy', (await ev('activeTab')) === 'comida');
await ev("switchTab('ajustes'); switchTab('cuerpo')"); await sleep(400);
await back(); check('atrás vuelve a la pestaña anterior', await until("activeTab === 'ajustes'"));
await back(); check('y al final a Hoy', (await until("activeTab === 'comida'")) && foreground());
await ev("document.querySelector('[data-today=\"fast\"]').click()"); await until("activeTab === 'ayuno'");
await back(); check('Ayuno vuelve a Hoy', (await until("activeTab === 'comida'")) && foreground());

await ev("switchTab('entrenar'); document.querySelector('.alt-row [data-train-mode=\"suelta\"]').click()"); await until("trainMode === 'suelta'");
await back(); check('serie suelta vuelve a rutinas', (await until("trainMode === 'rutinas'")) && foreground());
await ev("document.getElementById('btnGoBuildSession').click()"); await until('multiMode === true');
await back(); check('"Por músculos" vuelve a Entrenar', (await until("activeTab === 'entrenar' && !multiMode")) && foreground());

// Salir con doble toque
const aviso = "document.getElementById('toast').classList.contains('show') && document.getElementById('toastText').textContent.includes('Atrás otra vez')";
await sleep(3000);
const pid = pidof();
await ev("switchTab('comida')"); await sleep(400);
await back(); check('un toque en Hoy avisa y no cierra', (await until(aviso)) && foreground());
shot('02-aviso-salir');
await until(`!(${aviso})`); await sleep(500);
await back(); check('después de un rato vuelve a pedir confirmación', (await until(aviso)) && foreground());
await until(`!(${aviso})`); await sleep(500);
sh('input keyevent 4; input keyevent 4');
check('dos toques seguidos salen', await untilNative(() => !foreground()));
check('la app sigue viva en segundo plano', pidof() === pid, `${pid} → ${pidof()}`);

// Entrenamiento en curso
await launch(); await sleep(1500);
check('al volver sigue donde estaba', foreground() && (await ev('activeTab')) === 'comida');
await ev("(async () => { if (!routines.length) await applySplit(WTCatalog.SPLITS.find((s) => s.id === 'ppl'), true); startSessionFromRoutine(routines[0]); })()"); await until('Boolean(session)');
const ini = await ev('session.startedAt'); await sleep(2500);
await back(); check('desde el entrenamiento, atrás va a Hoy', await until("activeTab === 'comida'"));
await back(); check('con un entrenamiento abierto avisa que queda guardado', await until("document.getElementById('toastText').textContent.includes('guardado')"));
shot('03-sesion-aviso'); await until(`!(${aviso})`); await sleep(500);
sh('input keyevent 4; input keyevent 4');
check('sale con dos toques', await untilNative(() => !foreground()));
sh(`am force-stop ${PKG}`); await sleep(1500);
await launch(); await connect(); await sleep(2500);
check('aunque Android cierre la app, el entrenamiento sigue', (await ev('session && session.startedAt')) === ini && (await ev('activeTab')) === 'entrenar');
await ev('closeSession()'); await sleep(500);

// Teclado: atrás cierra primero el teclado
const kb = () => sh('dumpsys input_method').includes('mInputShown=true');
await ev("openExercisePicker('entry')"); await until(`${n} === 1`); await sleep(500);
await tapEl('#pickerSearch');
check('se abre el teclado', await untilNative(kb)); await sleep(800); shot('04-teclado');
await back(); check('con teclado abierto, atrás solo baja el teclado', (await untilNative(() => !kb())) && (await ev(n)) === 1);
await sleep(900); // Android sigue animando la bajada del teclado y se traga un atrás inmediato
await back(); const cerro = await until(`${n} === 0`, 5000); check('el segundo atrás cierra la ventana', cerro && foreground(), cerro ? '' : `ventanas ${await ev('overlayStack.join()')}, teclado ${kb()}, foco ${await ev('document.activeElement.id')}`);

// Gesto desde el borde (navegación por gestos)
console.log('modo de navegación:', sh('settings get secure navigation_mode'));
const [w, h] = sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number);
// La primera vez que se dibuja cada pantalla el emulador compila los gráficos por software y se atrasa segundos:
// ahí el sistema toma la deslizada como un toque (pasa igual con la v2.5.0). Se abre antes y se deja quieto.
for (let i = 0; i < 3; i++) { await ev("switchTab('comida')"); await sleep(1200); await ev("switchTab('ajustes')"); await sleep(1200); }
let gesto = 0;
for (const [x1, x2, ms] of [[4, 0.7, 400], [w - 4, 0.3, 400]]) {
  await ev("switchTab('comida'); switchTab('ajustes')"); await sleep(700);
  sh(`input touchscreen swipe ${x1} ${Math.round(h * 0.45)} ${Math.round(w * x2)} ${Math.round(h * 0.45)} ${ms}`);
  const ok = (await until("activeTab === 'comida'", 4000)) && foreground();
  console.log('  gesto desde', x1, '→', ok, ok ? '' : `pestaña ${await ev('activeTab')}, scroll ${await ev('scrollY')}, ventanas [${await ev('overlayStack.join()')}], al frente ${foreground()}`);
  if (!ok) shot('09-gesto'); if (ok) gesto++;
}
check('el gesto desde los bordes también vuelve', gesto > 0);

const malos = consola.filter((c) => !c.includes('Error injecting safe area CSS'));
check('sin errores en la consola', malos.length === 0, malos.slice(0, 5).join(' | '));
console.log(fallas() ? `\n${fallas()} fallas` : '\nTodo OK');
process.exit(fallas() ? 1 : 0);
