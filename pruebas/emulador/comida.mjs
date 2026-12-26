import { PKG, sh, dump, sleep, connect, ev, back, until, untilNative, tapEl, webviewOrigin, foreground, launch, shot, check, fallas, consola } from './lib.mjs';

const kb = () => sh('dumpsys input_method').includes('mInputShown=true');
const n = 'overlayStack.length';
sh(`am force-stop ${PKG}`); await sleep(1000); await launch(); await connect(); await sleep(3000); webviewOrigin();
await ev("(async () => { profile = { sex: 'male', birthYear: 2003, heightCm: 178 }; await saveProfile(); await setTodayWeight(78); settings.lastBackupAt = Date.now(); })()");

// Diario con teclado de verdad
await tapEl('.nav-btn[data-tab="comida"]'); check('abre Hoy', await until("activeTab === 'comida'")); shot('10-comida');
// El calendario de Android desde el título, y la tira de días con el dedo
await tapEl('#headerDate', 1800); shot('10b-calendario'); const calendario = () => /date_picker|datePicker|DatePicker/.test(dump());
check('el título abre el calendario de Android', calendario()); await back(800); check('atrás lo cierra', !calendario() && foreground());
const tira = await ev("(() => { const r = document.getElementById('foodWeek').getBoundingClientRect(); return [r.x + r.width * 0.15, r.y + r.height / 2, r.x + r.width * 0.92, devicePixelRatio, document.getElementById('foodWeek').scrollLeft]; })()");
const org = webviewOrigin(); sh(`input swipe ${Math.round(tira[0] * tira[3] + org[0])} ${Math.round(tira[1] * tira[3] + org[1])} ${Math.round(tira[2] * tira[3] + org[0])} ${Math.round(tira[1] * tira[3] + org[1])} 250`); await sleep(1200);
check('la tira de días se desliza con el dedo', (await ev("document.getElementById('foodWeek').scrollLeft")) < tira[4] && (await ev('activeTab')) === 'comida', tira[4] + ' → ' + (await ev("document.getElementById('foodWeek').scrollLeft"))); await ev('renderFood()');
await tapEl('.fm-add[data-add-meal="almuerzo"]'); check('abre el buscador', await until(`${n} === 1`)); await sleep(600);
await tapEl('#foodSearch'); await untilNative(kb); await sleep(700);
sh('input text "pechuga"'); await until("document.querySelectorAll('#foodPickerList .fp-item').length > 0 && document.getElementById('foodSearch').value === 'pechuga'"); await sleep(600);
shot('11-buscador-teclado');
const vis = await ev("(() => { const p = document.querySelector('#sheetFoodPicker .sheet-panel').getBoundingClientRect(); return [Math.round(p.top), Math.round(p.bottom), innerHeight, Math.round(visualViewport.height)]; })()");
check('el buscador cabe sobre el teclado', vis[1] <= vis[3] + 2 && vis[0] >= 0, vis.join(' '));
await tapEl('#foodPickerList [data-quick]'); check('agrega con un toque', await until('foodLog.length === 1'), await ev('JSON.stringify(foodLog[0] || null)'));
if (kb()) { await back(); await untilNative(() => !kb()); }
await tapEl('#foodPickerList [data-food]'); await until(`${n} === 2`); await sleep(400); shot('12-detalle');
await back(); await until(`${n} === 1`); await back();
check('atrás cierra detalle y buscador', (await until(`${n} === 0`)) && (await ev('activeTab')) === 'comida' && foreground());
await sleep(300); shot('13-diario');

// Ayuno: aviso a la hora justa con la app en segundo plano
await tapEl('[data-today="fast"]'); await tapEl('[data-fast-start]'); await until(`${n} === 1`); shot('14-aviso');
await tapEl('#btnFastNoticeOk'); check('parte el ayuno', await until('Boolean(fasting.active)'));
await tapEl('[data-fast-edit]'); await until(`${n} === 1`); await sleep(400); await tapEl('#fastStartTime', 1800); shot('15-hora'); await back(800);
if (await ev(n)) { await back(); await until(`${n} === 0`); }
await ev("(async () => { fasting.active.start = Date.now() - 12 * 3600000 + 60000; await saveFasting(); renderFast(); await syncFastNotification(); })()");
const pend = await ev("(async () => JSON.stringify(await Capacitor.Plugins.LocalNotifications.getPending()))()");
check('aviso programado', pend.includes('Ayuno cumplido'), pend.slice(0, 220));
check('alarma exacta', (await ev("(async () => (await Capacitor.Plugins.LocalNotifications.checkExactNotificationSetting()).exact_alarm)()")) === 'granted');
const meta = await ev('fasting.active.start + 12 * 3600000'); const desfase = Date.now() - (await ev('Date.now()'));
await ev("switchTab('comida')"); await sleep(3500);
sh('input keyevent 4; input keyevent 4'); check('app en segundo plano', await untilNative(() => !foreground()));
const llego = await untilNative(() => sh('dumpsys notification --noredact').includes('Ayuno cumplido'), 100000);
check('la notificación llega con la app cerrada', llego, `a ${Math.round((Date.now() - desfase - meta) / 1000)} s de la hora`);
sh('cmd statusbar expand-notifications'); await sleep(2500); shot('16-notificacion');
const x = dump();
const m = /text="Ayuno cumplido"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(x);
if (m) { sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`); await untilNative(foreground); await sleep(1500); }
await connect();
check('tocar la notificación abre Ayuno', foreground() && (await until("activeTab === 'ayuno'")), await ev('activeTab'));
check('queda como cumplido', await until('fasting.active === null && fasting.history.length > 0 && fasting.history[0].done'));
await sleep(500); shot('17-cumplido');

const malos = consola.filter((c) => !c.includes('Error injecting safe area CSS'));
check('sin errores en la consola', malos.length === 0, malos.slice(0, 5).join(' | '));
console.log(fallas() ? `\n${fallas()} fallas` : '\nTodo OK');
process.exit(fallas() ? 1 : 0);
