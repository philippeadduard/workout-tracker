import { PKG, sh, sleep, shot, check, fallas } from './lib.mjs';
// Logo: pantalla de carga, ícono entre las apps e ícono en los ajustes de Android
sh(`am force-stop ${PKG}`); await sleep(800);
sh('input keyevent KEYCODE_HOME'); await sleep(1500);
sh(`monkey -p ${PKG} -c android.intent.category.LAUNCHER 1`); await sleep(350); shot('01-carga');
await sleep(3500); check('la app abre después de la carga', sh(`pidof ${PKG}`).trim().length > 0);
sh('input keyevent KEYCODE_HOME'); await sleep(1500); sh('input swipe 540 1900 540 500 250'); await sleep(2000); shot('02-apps');
sh(`am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:${PKG}`); await sleep(2500); shot('03-ajustes');
sh('input keyevent KEYCODE_HOME'); await sleep(800); sh(`am force-stop ${PKG}`);
console.log(fallas() ? `\n${fallas()} fallas` : '\nTodo OK'); process.exit(fallas() ? 1 : 0);
