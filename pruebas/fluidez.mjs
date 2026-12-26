import { PKG, adb, sh, sleep, connect, ev, webviewOrigin, launch, shot } from './lib.mjs';
// Cuánto cuesta dibujar cada pantalla en el WebView de Android, apagando de a una las piezas del diseño
const apk = process.argv[2]; sh('settings put global window_animation_scale 0');
adb('install', '-r', '-g', apk); await sleep(1500); await launch(); await connect(); await sleep(3500); webviewOrigin();
await ev(`(async () => {
  const plan = [['Press Banca', 70, 6], ['Remo Con Barra', 60, 8], ['Sentadilla Con Barra', 90, 5], ['Press Militar', 42.5, 6], ['Curl Con Barra', 32.5, 8]]; const l = [];
  for (let d = 40; d > 0; d -= 2) for (const [ex, kg, r] of plan) for (let s = 0; s < 3; s++) l.push({ id: 'p' + d + ex + s, fecha: shiftISO(todayISO(), -d), ejercicio: ex, peso: kg, reps: r, createdAt: 1e12 + d * 1000 + s }); records = l;
  profile = { sex: 'male', birthYear: 2003, heightCm: 178 }; bodyLog = Array.from({ length: 8 }, (_, i) => ({ id: 'b' + i, fecha: shiftISO(todayISO(), i * 5 - 35), peso: 81.5 - i * 0.35, grasa: null, musculo: null, cintura: null, createdAt: i }));
  const s = document.createElement('style'); s.id = 'variante'; document.head.append(s);
  window.medir = async (tab) => { switchTab(tab === 'comida' ? 'ajustes' : 'comida'); await new Promise((r) => setTimeout(r, 900)); const t0 = performance.now(); let last = t0, max = 0, n = 0, listo = 0; switchTab(tab);
    await new Promise((done) => { const f = (t) => { const now = performance.now(); max = Math.max(max, now - last); last = now; n++; if (n === 3) listo = now - t0; if (now - t0 < 1500) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }); return [Math.round(listo), Math.round(max), n]; }; })()`);
const V = { 'tal cual': '', 'sin cantos': '*{--edges:none!important}', 'sin luces': '*{--light:none!important}', 'sin cantos ni luces': '*{--edges:none!important;--light:none!important}', 'sin emblemas': '.emblem polygon,.emblem g{display:none}', 'sin fondo': 'body::before,body::after{display:none!important}', 'sin sombras': '*,*::before,*::after{box-shadow:none!important;filter:none!important;text-shadow:none!important}', 'tal cual otra vez': '' };
console.log('versión', await ev('APP_VERSION'), '(ms hasta el tercer cuadro / hueco más largo / cuadros en 1,5 s)');
for (const [name, css] of Object.entries(V)) {
  await ev(`document.getElementById('variante').textContent = ${JSON.stringify(css)}`); await sleep(1200); const out = [];
  for (const tab of ['comida', 'ajustes', 'entrenar', 'musculos', 'historial']) { const r = []; for (let i = 0; i < 3; i++) r.push(await ev(`medir('${tab}')`)); r.sort((a, b) => a[0] - b[0]); out.push(`${tab} ${r[1].join('/')}`); }
  sh(`dumpsys gfxinfo ${PKG} reset`); console.log(name.padEnd(20), out.join('   '));
}
shot('60-fluidez'); console.log('Todo OK'); process.exit(0);
