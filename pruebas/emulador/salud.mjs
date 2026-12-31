import { PKG, sh, sleep, connect, ev, back, until, untilNative, tapEl, foreground, launch, shot, check, fallas, consola } from './lib.mjs';

// Samsung Health por Health Connect, con el Health Connect de verdad de Android
// El emulador instala con los permisos dados: se quitan para ver la pregunta
for (const p of ['READ_STEPS', 'READ_WEIGHT', 'READ_BODY_FAT']) sh(`pm revoke ${PKG} android.permission.health.${p}`);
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
check('permiso dado', (await ev('AndroidNative.healthStatus()')) === 'ok', await ev('AndroidNative.healthStatus()'));
await ev("(() => { const f = window.wtHealth; window.wtHealth = (m) => { window.ultimo = m; return f(m); }; connectHealth(); })()");
check('responde pasos y pesos sin error', await until("window.ultimo && Array.isArray(ultimo.steps) && Array.isArray(ultimo.weights) && Array.isArray(ultimo.fats) && !ultimo.error"), await ev('JSON.stringify(window.ultimo || null)'));
check('queda conectado', await until('health.on && health.at > 0')); await ev("openPerfilSection('pfSalud')"); await sleep(900); shot('42-conectado');
const malos = consola.filter((c) => !c.includes('Error injecting safe area CSS'));
check('sin errores en la consola', malos.length === 0, malos.slice(0, 5).join(' | '));
console.log(fallas() ? `\n${fallas()} fallas` : '\nTodo OK');
process.exit(fallas() ? 1 : 0);
