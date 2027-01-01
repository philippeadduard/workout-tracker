'use strict';

/**
 * Cámara dentro de la app, con la galería al lado (lo pidió así: un solo icono). La cámara del
 * teléfono, abierta desde otra app, no deja entrar a la galería. La usan el coach y la foto del plato.
 * La tabla nutricional y el código siguen con la del teléfono, que enfoca mejor de cerca.
 */

let cam = null;              // { stream, use }

/** Abre la cámara; `use` recibe la foto, recién sacada o elegida de la galería. many: ahí se pueden elegir varias. */
function takePhoto(use, { many = false } = {}) {
  document.getElementById('inputGallery').multiple = many;
  document.getElementById('camScreen').classList.remove('no-camera');
  openOverlay('camScreen');
  startPhotoCamera(use);
}

async function startPhotoCamera(use) {
  stopPhotoCamera();
  const mine = { stream: null, use };
  cam = mine;
  const screen = document.getElementById('camScreen');
  const video = document.getElementById('camVideo');
  const status = document.getElementById('camStatus');
  status.textContent = '';
  try {
    const stream = await openRearCamera();
    // Si se cerró mientras Android pedía el permiso, no dejar la cámara prendida
    if (cam !== mine) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    mine.stream = stream;
    const [track] = stream.getVideoTracks();
    if (canFocus(track)) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    video.srcObject = stream;
    await video.play().catch(() => {});
    if (cam === mine) screen.classList.add('live');
  } catch (err) {
    if (cam !== mine) return;
    const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    screen.classList.add('no-camera');
    status.textContent = denied ? 'Falta el permiso de cámara. Actívalo en los ajustes del teléfono, o elige una foto.' : 'No se pudo abrir la cámara. Ciérrala en otras apps, o elige una foto.';
  }
}

function stopPhotoCamera() {
  if (cam && cam.stream) cam.stream.getTracks().forEach((t) => t.stop());
  cam = null;
  document.getElementById('camVideo').srcObject = null;
  document.getElementById('camScreen').classList.remove('live');
}

/** Lo mismo que se ve: la imagen llena la pantalla recortada, y la foto sale con ese recorte. */
function shootPhoto() {
  const video = document.getElementById('camVideo');
  if (!cam || !cam.stream || !video.videoWidth) return;
  const { use } = cam;
  const k = Math.max(video.clientWidth / video.videoWidth, video.clientHeight / video.videoHeight);
  const w = Math.round(video.clientWidth / k);
  const h = Math.round(video.clientHeight / k);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(video, (video.videoWidth - w) / 2, (video.videoHeight - h) / 2, w, h, 0, 0, w, h);
  haptic('light');
  closeOverlay('camScreen');
  canvas.toBlob((blob) => { if (blob) use(blob); else showToast('No se pudo sacar la foto. Prueba otra vez.', 'error'); }, 'image/jpeg', 0.92);
}

function initCamera() {
  const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);
  const screen = document.getElementById('camScreen');
  overlayCloseHooks.camScreen = stopPhotoCamera;
  on('btnCamClose', 'click', () => closeOverlay('camScreen'));
  on('btnCamShoot', 'click', shootPhoto);
  on('btnCamGallery', 'click', () => document.getElementById('inputGallery').click());
  on('inputGallery', 'change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length || !cam) return;
    const { use } = cam;
    closeOverlay('camScreen');
    // Seis bastan para que avise el máximo: no abrir la galería entera
    for (const file of files.slice(0, e.target.multiple ? 6 : 1)) await use(file);
  });
  // Con la app en segundo plano la cámara se suelta, y al volver se abre de nuevo
  document.addEventListener('visibilitychange', () => {
    if (screen.classList.contains('hidden') || !cam || screen.classList.contains('no-camera')) return;
    if (document.visibilityState === 'visible') startPhotoCamera(cam.use);
    else if (cam.stream) { cam.stream.getTracks().forEach((t) => t.stop()); cam.stream = null; screen.classList.remove('live'); }
  });
}
