import { PKG, adb, sh, sleep, connect, ev, back, until, untilNative, tapEl, foreground, launch, shot, check, fallas, consola } from './lib.mjs';

// Samsung Health por Health Connect, con el Health Connect de verdad de Android
if (!sh('pm list packages').includes(PKG)) adb('install', '-r', '-g', process.argv[2]);   // si corre solo
// El emulador instala con los permisos dados: se quitan para ver la pregunta
for (const p of ['READ_STEPS', 'READ_WEIGHT', 'READ_BODY_FAT', 'READ_SLEEP', 'READ_HEART_RATE', 'READ_OXYGEN_SATURATION', 'READ_BLOOD_PRESSURE']) sh(`pm revoke ${PKG} android.permission.health.${p}`);
sh(`am force-stop ${PKG}`); await sleep(1000); await launch(); await connect(); await sleep(3000);
check('Android ofrece Health Connect', (await ev('AndroidNative.healthStatus()')) === 'ask', await ev('AndroidNative.healthStatus()'));
check('sin app acompañante no la ofrece', (await ev('AndroidNative.bodyApp()')) === false);
await ev("openPerfilSection('pfSalud')"); await sleep(900); shot('40-salud');
await tapEl('label:has(#toggleHealth)', 4000); shot('41-permiso');
const top = sh('dumpsys activity activities').split('\n').filter((l) => /ResumedActivity|mFocusedApp/.test(l)).join(' ');
check('pregunta Health Connect', /health/i.test(top), top.slice(0, 260));
await back(1500); if (!foreground()) await back(1500);
await untilNative(foreground); await sleep(800);
check('negarlo no conecta', !(await ev('health.on')));
sh(`pm grant ${PKG} android.permission.health.READ_STEPS`); sh(`pm grant ${PKG} android.permission.health.READ_WEIGHT`); sh(`pm grant ${PKG} android.permission.health.READ_BODY_FAT`); await sleep(800);
await launch(); await connect(); await sleep(2500);
// Como quien ya estaba conectado antes del sueño: falta solo ese permiso y lo demás sigue
check('sin el permiso de sueño, lo demás sigue', (await ev('AndroidNative.healthStatus() + AndroidNative.sleepStatus()')) === 'partask', await ev('AndroidNative.healthStatus() + AndroidNative.sleepStatus()'));
sh(`pm grant ${PKG} android.permission.health.READ_SLEEP`); for (const p of ['READ_HEART_RATE', 'READ_OXYGEN_SATURATION', 'READ_BLOOD_PRESSURE']) sh(`pm grant ${PKG} android.permission.health.${p}`); await sleep(800); await launch(); await connect(); await sleep(2500);
check('permiso dado', (await ev('AndroidNative.healthStatus()')) === 'ok', await ev('AndroidNative.healthStatus()'));
await ev("(() => { const f = window.wtHealth; window.wtHealth = (m) => { window.ultimo = m; return f(m); }; connectHealth(); })()");
check('responde pasos, pesos y sueño sin error', await until("window.ultimo && Array.isArray(ultimo.steps) && Array.isArray(ultimo.weights) && Array.isArray(ultimo.fats) && Array.isArray(ultimo.sleep) && !ultimo.error"), await ev('JSON.stringify(window.ultimo || null)'));
check('queda conectado', await until('health.on && health.at > 0')); check('lee pulso, oxígeno y presión sin error', await until('window.ultimo && Array.isArray(ultimo.pulse) && Array.isArray(ultimo.oxygen) && Array.isArray(ultimo.pressure) && !ultimo.error'), await ev('JSON.stringify(window.ultimo || null)').then((x) => String(x).slice(0, 300))); await ev("openPerfilSection('pfSalud')"); await sleep(900); shot('42-conectado'); await ev("switchTab('salud')"); await sleep(900); shot('43-salud');
const malos = consola.filter((c) => !c.includes('Error injecting safe area CSS'));
check('sin errores en la consola', malos.length === 0, malos.slice(0, 5).join(' | '));
console.log(fallas() ? `\n${fallas()} fallas` : '\nTodo OK');
process.exit(fallas() ? 1 : 0);
