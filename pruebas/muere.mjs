import { PKG, adb, sh, sleep } from './lib.mjs';
import { execFileSync } from 'node:child_process';
// ¿Se cae el emulador? Aperturas en frío (sin datos ni gráficos guardados) y un paseo por las pestañas, muchas veces
const apk = process.argv[2]; const vivo = () => { try { return execFileSync('adb', ['shell', 'echo', 'vivo'], { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] }).includes('vivo'); } catch { return false; } };
await sleep(12000); adb('install', '-r', '-g', apk); const [w, h] = sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number); const T0 = Date.now(); let n = 0;
try {
  for (n = 1; n <= 25; n++) {
    sh(`pm clear ${PKG}`); sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(4500);
    for (const x of [0.3, 0.7, 0.9, 0.1]) { sh(`input tap ${Math.round(w * x)} ${h - 150}`); await sleep(1100); }
    if (!vivo()) throw new Error('murió'); if (n === 1) { const p = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 }); (await import('node:fs')).writeFileSync('capturas/80-vuelta.png', p); }
  }
  console.log(`AGUANTA ${n - 1} aperturas en ${Math.round((Date.now() - T0) / 1000)} s`);
} catch (e) { console.log(`MURIÓ en la apertura ${n} a los ${Math.round((Date.now() - T0) / 1000)} s`); process.exit(1); }
console.log('Todo OK'); process.exit(0);
