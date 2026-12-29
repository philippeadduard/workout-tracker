'use strict';

/**
 * Versión web (la del iPhone): el mismo código que el APK, publicado en GitHub Pages.
 * Aquí va solo lo que cambia: funcionar sin internet, actualizarse sola y cómo agregarla al inicio.
 * En las pruebas locales se activa con ?web.
 */
const isApk = () => Boolean(window.AndroidNative || window.Capacitor?.isNativePlatform?.());
const isWeb = () => !isApk() && (location.protocol === 'https:' || new URLSearchParams(location.search).has('web'));
const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

let webReg = null;           // service worker que guarda la app
let webCheckedAt = 0;

/** Cambia a la versión ya descargada. Sola, únicamente si no hay nada a medias. */
function useNewVersion(force = false) {
  if (!webReg?.waiting || (!force && (session || overlayStack.length))) return false;
  webReg.waiting.postMessage('activar');
  return true;
}

/**
 * Si la versión cambió justo mientras se abría, la página pudo quedar vieja o a medias: se abre
 * otra vez. index.html es lo primero que se lee y app.js lo último; si calzan, calza todo.
 */
async function reloadIfMixed() {
  const page = document.querySelector('meta[name="app-version"]').content;
  const saved = (await caches.keys()).filter((k) => k.startsWith('wt-'));
  const ok = page === APP_VERSION && (!saved.length || saved.includes(`wt-${APP_VERSION}`));
  try {
    if (ok) return sessionStorage.removeItem('wt_again');
    if (sessionStorage.getItem('wt_again')) return;     // una sola vez: nunca en bucle
    sessionStorage.setItem('wt_again', '1');
    location.reload();
  } catch {}
}

/** Espera a que termine de bajar la versión nueva, si hay una. */
function downloaded(reg) {
  const sw = reg.installing;
  if (!sw) return Promise.resolve();
  return new Promise((resolve) => sw.addEventListener('statechange', () => {
    if (sw.state !== 'installing') resolve();
  }));
}

/** Después del primer uso, el lector de etiquetas queda en el teléfono (mismo nombre que en sw.js). */
async function keepReader() {
  if (!isWeb() || !window.caches) return;
  const box = await caches.open('lector-1');
  for (const f of ['lector.js', 'ort-wasm.wasm', 'zonas.onnx', 'letras.onnx']) {
    const url = new URL(`vendor/ocr/${f}`, document.baseURI).href;
    if (!(await box.match(url))) await box.add(url);
  }
}

async function checkWebUpdate() {
  const el = document.getElementById('updateStatus');
  el.classList.remove('hidden');
  if (!webReg) {
    el.textContent = 'Este navegador no guarda la app: siempre abre la última versión.';
    return;
  }
  el.textContent = 'Buscando…';
  try {
    await webReg.update();
    await downloaded(webReg);
    if (useNewVersion(true)) el.textContent = 'Hay una versión nueva. Abriéndola…';
    else el.textContent = `App al día (tienes la v${APP_VERSION}).`;
  } catch {
    el.textContent = 'No se pudo comprobar. Revisa tu conexión.';
  }
}

async function initWeb() {
  if (!isWeb()) return;
  document.body.classList.add('is-web');
  if (!navigator.vibrate) {
    document.body.classList.add('no-vibra');
    document.querySelector('#pfPantalla .pf-t').textContent = 'Pantalla';
  }
  document.getElementById('btnInstallOk').addEventListener('click', () => closeOverlay('modalInstall'));
  // En iPhone, lo anotado en Safari no pasa a la app del inicio: por eso el aviso sale antes que nada
  if (isIphone() && !isInstalled()) {
    if (overlayStack.includes('modalMoved')) closeOverlay('modalMoved');
    openOverlay('modalInstall');
  }
  navigator.storage?.persist?.().catch(() => {});

  if (!('serviceWorker' in navigator)) return;
  const first = !navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (first || reloading) return;
    reloading = true;
    location.reload();
  });
  try {
    webReg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  } catch (err) {
    console.warn('La app no quedó guardada para usarla sin internet:', err);
    return;
  }
  webCheckedAt = Date.now();
  if (!useNewVersion()) reloadIfMixed();
  document.addEventListener('visibilitychange', () => {
    // Con pausa: si la página se está cerrando no alcanza a correr, y el cambio queda para la próxima vez
    if (document.hidden) setTimeout(() => { if (document.hidden) useNewVersion(); }, 1000);
    else if (Date.now() - webCheckedAt > 3600000) {
      webCheckedAt = Date.now();
      webReg.update().catch(() => {});
    }
  });
}
