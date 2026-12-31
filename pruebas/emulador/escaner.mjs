import fs from 'node:fs';
import { PKG, sh, dump, sleep, connect, ev, back, until, untilNative, tapEl, webviewOrigin, foreground, launch, shot, check, fallas, consola } from './lib.mjs';

const n = 'overlayStack.length';
sh(`am force-stop ${PKG}`); await sleep(800);
sh(`pm revoke ${PKG} android.permission.CAMERA`);
await launch(); await connect(); await sleep(3000); webviewOrigin();
await ev("(async () => { fasting.active = null; await saveFasting(); })()");

// Permiso de cámara de Android y video real
await tapEl('.nav-btn[data-tab="comida"]'); await until("activeTab === 'comida'");
await tapEl('[data-add-meal]', 700); await tapEl('#btnScanPicker', 2500); shot('20-permiso');
const dlg = dump;
let x = dlg();
const m = /text="(While using the app|Mientras[^"]*|Only this time)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/i.exec(x);
check('Android pregunta por la cámara', Boolean(m), m ? m[1] : x.slice(0, 200));
if (m) sh(`input tap ${(+m[2] + +m[4]) >> 1} ${(+m[3] + +m[5]) >> 1}`);
check('se ve la cámara', await until("Boolean(scan && scan.stream) && document.getElementById('scanVideo').videoWidth > 0", 20000), await ev("(() => { const v = document.getElementById('scanVideo'); return v.videoWidth + 'x' + v.videoHeight + ' ' + document.getElementById('scanStatus').textContent; })()"));
await sleep(2500); shot('21-camara');
check('el lector queda buscando', /Apunta al código|borroso/.test(await ev("document.getElementById('scanStatus').textContent")) && (await ev('Boolean(scan)')));

// El lector dentro del WebView de Android
const jpg = fs.readFileSync(new URL('./codigo.b64', import.meta.url), 'utf8').trim();
await ev(`window.__jpg = 'data:image/jpeg;base64,${jpg}'`);
const leido = await ev("(async () => { const i = new Image(); i.src = window.__jpg; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const t = performance.now(); const code = await readFrame(g.getImageData(0, 0, c.width, c.height)); return code + ' en ' + Math.round(performance.now() - t) + ' ms'; })()");
check('lee el código de barras', leido.startsWith('7802920011400'), leido);

// Open Food Facts de verdad, con el plugin nativo
await tapEl('#scanCode', 1200); sh('input text 7802920011400'); await sleep(700); await tapEl('#btnScanCode', 500);
const ok = await until("!document.getElementById('sheetFoodDetail').classList.contains('hidden')", 25000);
check('encuentra el producto en internet', ok, await ev("document.getElementById(document.getElementById('scanScreen').classList.contains('hidden') ? 'foodDetailTitle' : 'scanStatus').textContent"));
check('la cámara queda apagada', await ev('scan === null'));
await sleep(600); shot('22-producto');
if (ok) { await tapEl('#btnFoodSave', 900); check('queda en el diario y guardado', await until("foodLog.at(-1).name.includes('Protein') && customFoods.length > 0"), await ev('JSON.stringify(foodLog.at(-1))')); }

// El escáner se abre desde el buscador de alimentos, que sigue abierto para agregar más
await back(); await until(`${n} === 0`);
await tapEl('.mc-btn[data-add-meal="colacion"]', 900); await tapEl('#foodSearch', 1200); sh('input text "galletas%striton"'); await sleep(1200);
if (sh('dumpsys input_method').includes('mInputShown=true')) await back(900);
await tapEl('[data-off-search]', 500);
check('busca productos por nombre', await until("fp.online && fp.online.state !== 'loading'", 30000) && (await ev("fp.online.state === 'done' && fp.online.foods.length > 0")), await ev("fp.online.state + ': ' + fp.online.foods.slice(0, 3).map((f) => f.name + ' ' + f.kcal).join(' | ')"));
await sleep(500); shot('23-internet');
await back(); await until(`${n} === 0`);

// Comida rápida precargada, con el teclado abierto y por secciones
await tapEl('.mc-btn[data-add-meal="almuerzo"]', 900); await tapEl('#foodSearch', 1200); sh('input text "burger%sking%sstacker"'); await sleep(1200); shot('24-stacker');
check('burger king stacker', (await ev("[...document.querySelectorAll('#foodPickerList .fp-name')].slice(0, 6).map((x) => x.textContent).join(' | ')")).startsWith('Stacker Doble'), await ev("document.querySelectorAll('#foodPickerList .fp-item').length"));
if (sh('dumpsys input_method').includes('mInputShown=true')) await back(900);
await tapEl('#btnClearFoodSearch', 900); if (sh('dumpsys input_method').includes('mInputShown=true')) await back(900);
await tapEl('[data-food-filter="rapida"]', 1200); shot('25-rapida');
check('comida rápida por marca', (await ev("[...document.querySelectorAll('#foodPickerList .picker-group')].map((x) => x.textContent).join(', ')")).startsWith("McDonald's, Burger King"));
await back(700); check('atrás vuelve a las categorías', (await ev('document.querySelectorAll(".cat-block").length')) === 15 && (await ev(n)) === 1); shot('26-categorias');
await back(); await until(`${n} === 0`);

// Atrás con la cámara abierta
await tapEl('[data-add-meal]', 700); await tapEl('#btnScanPicker', 2500); await until('Boolean(scan && scan.stream)', 15000);
await back(); check('atrás cierra el escáner, suelta la cámara y deja el buscador', (await until(`${n} === 1 && scan === null`)) && foreground());
await back(); check('y luego el buscador', (await until(`${n} === 0`)) && foreground());

const malos = consola.filter((c) => !c.includes('Error injecting safe area CSS'));
check('sin errores en la consola', malos.length === 0, malos.slice(0, 5).join(' | '));
console.log(fallas() ? `\n${fallas()} fallas` : '\nTodo OK');
process.exit(fallas() ? 1 : 0);
