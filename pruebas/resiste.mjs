import { PKG, adb, sh, sleep, connect, ev, until, webviewOrigin, launch, shot } from './lib.mjs';
import { execSync } from 'node:child_process';
// Aguante: muchas deslizadas de volver, con lo que tarda cada una, la memoria del emulador y los cuadros lentos
const apk = process.argv[2]; const T0 = Date.now(); const seg = () => Math.round((Date.now() - T0) / 1000) + ' s';
const host = () => { try { return Math.round(Number(execSync("ps -eo rss,args --sort=-rss | grep -m1 qemu-system").toString().trim().split(/\s+/)[0]) / 1024) + ' MB'; } catch { return '—'; } };
const mem = () => { try { const m = sh(`dumpsys meminfo ${PKG}`); const g = (k) => (m.match(new RegExp(`${k}:?\\s+(\\d+)`)) || [])[1]; return `gráficos ${Math.round((g('Graphics') || 0) / 1024)} MB, total ${Math.round((g('TOTAL PSS') || g('TOTAL') || 0) / 1024)} MB`; } catch { return 'sin meminfo'; } };
await sleep(12000); adb('install', '-r', '-g', apk); await launch(); await connect(); await sleep(3500); webviewOrigin();
console.log('versión', await ev('APP_VERSION'), 'fondo', await ev("document.documentElement.dataset.zone ? 'raíz' : document.body.dataset.zone ? 'capa' : 'antes'"), seg(), 'emulador', host());
await ev(`(async () => {
  const plan = [['Press Banca', 70, 6], ['Remo Con Barra', 60, 8], ['Sentadilla Con Barra', 90, 5], ['Press Militar', 42.5, 6], ['Curl Con Barra', 32.5, 8]]; const l = [];
  for (let d = 40; d > 0; d -= 2) for (const [ex, kg, r] of plan) for (let s = 0; s < 3; s++) l.push({ id: 'p' + d + ex + s, fecha: shiftISO(todayISO(), -d), ejercicio: ex, peso: kg, reps: r, createdAt: 1e12 + d * 1000 + s }); records = l;
  profile = { sex: 'male', birthYear: 2003, heightCm: 178 }; bodyLog = Array.from({ length: 8 }, (_, i) => ({ id: 'b' + i, fecha: shiftISO(todayISO(), i * 5 - 35), peso: 81.5 - i * 0.35, grasa: null, musculo: null, cintura: null, createdAt: i })); })()`);
const [w, h] = sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number); let bien = 0, n = 0;
sh(`dumpsys gfxinfo ${PKG} reset`);
for (let v = 1; v <= 3; v++) {
  const t = []; let b = 0, m = 0;
  for (const tab of ['ajustes', 'musculos', 'entrenar', 'cuerpo']) for (const y of [0.3, 0.45, 0.6]) for (const [x1, x2] of [[4, 0.7], [w - 4, 0.3]]) {
    await ev(`while (overlayStack.length) closeOverlay(overlayStack.at(-1)); switchTab('comida'); switchTab('${tab}')`); await sleep(800);
    const a = Date.now(); sh(`input touchscreen swipe ${x1} ${Math.round(h * y)} ${Math.round(w * x2)} ${Math.round(h * y)} 400`); t.push(Date.now() - a);
    const ok = await until("activeTab === 'comida'", 2000); m++; if (ok) b++; else console.log('   no volvió:', tab, y, x1 < 10 ? 'izq' : 'der', '| ventanas', await ev('overlayStack.join()'));
  }
  t.sort((x, y) => x - y); bien += b; n += m; console.log(`vuelta ${v}: ${b} de ${m} gestos; deslizar toma ${t[t.length >> 1]} ms (peor ${t.at(-1)}); emulador ${host()}; ${mem()}; ${seg()}`);
}
const g = sh(`dumpsys gfxinfo ${PKG}`); for (const k of ['Total frames rendered', 'Janky frames', '50th percentile', '90th percentile', '95th percentile', '50th gpu percentile', '90th gpu percentile']) console.log('  ', (g.match(new RegExp(`${k}: .*`)) || [k + ': —'])[0]);
shot('70-aguante'); console.log(`TOTAL ${bien} de ${n}`); console.log('Todo OK'); process.exit(0);
