import { PKG, adb, sh, sleep, connect, ev, webviewOrigin, launch } from './lib.mjs';
// Lo que cuesta dibujar cada pantalla la primera vez y las siguientes (el emulador dibuja por software)
const apk = process.argv[2]; await sleep(15000); adb('install', '-r', '-g', apk); const a0 = Date.now(); await launch(); const abre = Date.now() - a0; await connect(); await sleep(6000); webviewOrigin();
await ev(`(async () => {
  const plan = [['Press Banca', 70, 6], ['Remo Con Barra', 60, 8], ['Sentadilla Con Barra', 90, 5], ['Press Militar', 42.5, 6], ['Curl Con Barra', 32.5, 8]]; const l = [];
  for (let d = 40; d > 0; d -= 2) for (const [ex, kg, r] of plan) for (let s = 0; s < 3; s++) l.push({ id: 'p' + d + ex + s, fecha: shiftISO(todayISO(), -d), ejercicio: ex, peso: kg, reps: r, createdAt: 1e12 + d * 1000 + s }); records = l;
  profile = { sex: 'male', birthYear: 2003, heightCm: 178 }; bodyLog = Array.from({ length: 8 }, (_, i) => ({ id: 'b' + i, fecha: shiftISO(todayISO(), i * 5 - 35), peso: 81.5 - i * 0.35, grasa: null, musculo: null, cintura: null, createdAt: i }));
  window.medir = async (tab) => { const t0 = performance.now(); let last = t0, max = 0, n = 0, listo = 0; switchTab(tab);
    await new Promise((done) => { const f = () => { const now = performance.now(); max = Math.max(max, now - last); last = now; n++; if (n === 3) listo = now - t0; if (now - t0 < 2500 || n < 4) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }); return [Math.round(listo), Math.round(max), n]; }; })()`);
const tabs = ['comida', 'ajustes', 'entrenar', 'musculos', 'historial', 'ayuno', 'cuerpo']; const med = (l) => l.sort((a, b) => a - b)[l.length >> 1];
console.log('versión', await ev('APP_VERSION'), 'abre en', abre, 'ms');
for (let v = 1; v <= 4; v++) { const r = []; const a = Date.now(); for (const t of tabs) r.push([t, ...(await ev(`medir('${t}')`))]); console.log(`vuelta ${v}: ` + r.map((x) => `${x[0]} ${x[1]}/${x[2]}/${x[3]}`).join('  ') + `  | hueco mediano ${med(r.map((x) => x[2]))} ms, suma ${r.reduce((s, x) => s + x[2], 0)} ms, cuadros ${r.reduce((s, x) => s + x[3], 0)}`); }
const g = sh(`dumpsys gfxinfo ${PKG}`); console.log('   ' + ['Total frames rendered', '50th percentile', '90th percentile', '50th gpu percentile', '90th gpu percentile'].map((k) => (g.match(new RegExp(`${k}: .*`)) || [k + ': —'])[0].trim()).join(', '));
console.log('Todo OK'); process.exit(0);
