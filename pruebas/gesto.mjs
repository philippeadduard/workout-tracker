import { PKG, sh, sleep, connect, ev, until, webviewOrigin, launch, shot } from './lib.mjs';
// Diagnóstico del gesto atrás: qué eventos le llegan a la página en cada deslizada
sh(`am force-stop ${PKG}`); await sleep(800); await launch(); await connect(); await sleep(2500); webviewOrigin();
await ev(`(() => { window.__ev = []; for (const t of ['pointerdown','pointermove','pointerup','pointercancel','touchstart','touchend','touchcancel','click']) document.addEventListener(t, (e) => { const x = Math.round(e.clientX ?? e.changedTouches?.[0]?.clientX ?? -1); if (t === 'pointermove' && __ev.at(-1)?.startsWith('pointermove')) { __ev[__ev.length - 1] = 'pointermove…' + x; return; } __ev.push(t + '@' + x + (t === 'click' ? ':' + (e.target.id || e.target.className || e.target.tagName) + (e.isTrusted ? '' : ' (código)') : '')); }, true);
  const h = window.wtHandleBack; window.wtHandleBack = () => { __ev.push('ATRÁS'); return h(); }; })()`);
const [w, h] = sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number);
const mode = () => sh('settings get secure navigation_mode').trim();
console.log('modo', mode(), 'versión', await ev('APP_VERSION'), 'tam', w, h, 'dentro', await ev('innerWidth + "x" + innerHeight'));
for (const tab of ['ajustes', 'musculos', 'entrenar', 'cuerpo']) for (const y of [0.3, 0.45, 0.6]) for (const [x1, x2] of [[4, 0.7], [w - 4, 0.3]]) {
  await ev(`switchTab('comida'); switchTab('${tab}'); __ev.length = 0`); await sleep(900);
  sh(`input touchscreen swipe ${x1} ${Math.round(h * y)} ${Math.round(w * x2)} ${Math.round(h * y)} 400`);
  const ok = await until("activeTab === 'comida'", 2500);
  console.log(`${tab} y=${y} x=${x1}: ${ok ? 'VOLVIÓ' : 'no'} | ${await ev("__ev.join(' ')")} | ${await ev('overlayStack.join()')}`);
}
console.log('Todo OK'); process.exit(0);
