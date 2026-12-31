// Controla la app dentro del emulador: adb para los botones reales y CDP para mirar el WebView.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

export const PKG = 'cl.adduard.workouttracker';
export const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
export const sh = (cmd) => adb('shell', cmd);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const OUT = 'capturas';
fs.mkdirSync(OUT, { recursive: true });

let ws = null;
let seq = 0;
const pend = new Map();
export const consola = [];

export async function connect() {
  let sock = '';
  for (let i = 0; i < 90 && !sock; i++) {
    const pid = (() => { try { return sh(`pidof ${PKG}`); } catch { return ''; } })();
    const m = pid && sh('cat /proc/net/unix').match(new RegExp(`webview_devtools_remote_${pid}\\b`));
    if (m) sock = m[0]; else await sleep(1000);
  }
  if (!sock) throw new Error('No apareció el WebView');
  try { adb('forward', '--remove-all'); } catch {}
  adb('forward', 'tcp:9222', `localabstract:${sock}`);
  let page = null;
  for (let i = 0; i < 30 && !page; i++) {
    try { page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find((p) => p.type === 'page'); } catch {}
    if (!page) await sleep(500);
  }
  if (ws) try { ws.close(); } catch {}
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') consola.push('EXCEPCIÓN ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
    else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) consola.push(d.params.type + ' ' + d.params.args.map((a) => a.value || a.description).join(' '));
  };
  await send('Runtime.enable');
  for (let i = 0; i < 40; i++) {
    if (await ev("typeof records !== 'undefined' && document.querySelectorAll('#foodMeals .mc, .sx').length > 0")) {
      await ev("wl ? closeWelcome() : null"); // la bienvenida se prueba aparte, en atras.mjs
      return;
    }
    await sleep(500);
  }
  throw new Error('La app no terminó de iniciar');
}

export function send(method, params = {}) {
  const id = ++seq;
  return new Promise((ok, ko) => {
    pend.set(id, ok);
    setTimeout(() => { if (pend.has(id)) { pend.delete(id); ko(new Error('CDP sin respuesta: ' + method)); } }, 20000);
    ws.send(JSON.stringify({ id, method, params }));
  });
}
export async function ev(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.result?.exceptionDetails) throw new Error(`${expression.slice(0, 80)} → ${r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text}`);
  return r.result?.result?.value;
}

export const back = async (ms = 250) => { sh('input keyevent 4'); await sleep(ms); };
/** Espera hasta que la expresión sea verdadera en la app (el emulador a veces va lento). */
export const until = async (expr, ms = 8000) => {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await ev(expr)) return true; await sleep(150); }
  return false;
};
export const untilNative = async (fn, ms = 8000) => {
  const t = Date.now();
  while (Date.now() - t < ms) { if (fn()) return true; await sleep(300); }
  return false;
};
/** Origen del WebView en la pantalla: con WebView < 140 Capacitor lo corre bajo la barra de estado. */
let origin = null;
/** uiautomator falla si la pantalla no se queda quieta un momento: se reintenta. */
export const dump = () => {
  for (let i = 0; i < 6; i++) {
    try { sh('rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml'); const x = sh('cat /sdcard/u.xml'); if (x.includes('<hierarchy')) return x; } catch {}
    execFileSync('sleep', ['1']);
  }
  return '';
};
export const webviewOrigin = () => {
  dump();
  const m = /class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]/.exec(sh('cat /sdcard/u.xml'));
  origin = m ? [Number(m[1]), Number(m[2])] : [0, 0];
  return origin;
};
export const tapEl = async (sel, ms = 350) => {
  const q = JSON.stringify(sel);
  if (!(await until(`(() => { const e = document.querySelector(${q}); return Boolean(e && e.getClientRects().length); })()`))) throw new Error('No aparece ' + sel);
  // Al centro, para que no quede debajo de la barra de abajo, y se confirma que nada lo tape
  const punto = `(async () => { const e = document.querySelector(${q}); e.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 350)); const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const t = document.elementFromPoint(x, y); return [x, y, devicePixelRatio, Boolean(t && (e === t || e.contains(t) || t.contains(e))), t ? t.outerHTML.slice(0, 90) : '']; })()`;
  let b = await ev(punto);
  for (let i = 0; i < 20 && !b[3]; i++) { await sleep(300); b = await ev(punto); }
  if (!b[3]) throw new Error('Tapado ' + sel + ' por ' + b[4]);
  if (!origin) webviewOrigin();
  sh(`input tap ${Math.round(b[0] * b[2] + origin[0])} ${Math.round(b[1] * b[2] + origin[1])}`);
  await sleep(ms);
};
export const foreground = () => {
  const o = sh('dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity:" | head -2');
  return o.includes(PKG);
};
export const pidof = () => { try { return sh(`pidof ${PKG}`); } catch { return ''; } };
export const launch = async () => { sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(1500); };
export const shot = (name) => {
  const buf = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 });
  fs.writeFileSync(`${OUT}/${name}.png`, buf);
};
let fails = 0;
export const check = (label, cond, extra = '') => {
  console.log(`${cond ? 'OK  ' : 'FALLA'} ${label}${extra !== '' ? ' — ' + extra : ''}`);
  if (!cond) fails++;
};
export const fallas = () => fails;
