'use strict';

/**
 * Movimiento constante: lo que se mueve solo mientras miras una pantalla (figura, emblemas, chispas,
 * agua, sueño, pulso). Los movimientos están al final de styles.css y todos obedecen a `--amb`, que
 * corre solo con `body.live`. Gasta batería, así que se detiene donde iba si llevas un rato sin tocar,
 * si la app no está a la vista, con una ventana abierta o con el teclado. No hay nada en la sesión.
 */

const AMBIENT_IDLE = 45000;
let ambientTimer = null;

function syncAmbient() {
  const on = settings.ambient && !document.hidden;
  clearTimeout(ambientTimer);
  document.body.classList.toggle('still', !settings.ambient);
  document.body.classList.toggle('live', on);
  if (on) ambientTimer = setTimeout(() => document.body.classList.remove('live'), AMBIENT_IDLE);
}

/** Chispas que suben: puntos ya puestos en la página, cada uno con su lugar y su ritmo. */
const SPARKS = [[7, 6.2, 0, 6], [18, 4.8, 2.1, 4], [30, 7.1, 4.4, 7], [43, 5.4, 1.2, 5], [56, 6.6, 3.3, 6], [68, 5, 0.6, 4], [80, 7.4, 5.2, 7], [91, 5.7, 2.8, 5]];
const sparksHtml = () => SPARKS.map(([x, secs, late, size], i) => `<i style="left:${x}%;--t:${secs}s;--d:-${late}s;--s:${size}px;--dx:${i % 2 ? 14 : -12}px"></i>`).join('');

/** En Entrenar van sobre la rutina: su lugar y su alto son los de la fila, que se mide al dibujarla. */
function sparksOver(stage) {
  const el = stage.parentElement.querySelector('.dust');
  if (!el) return;
  el.style.top = stage.style.top;
  el.style.height = stage.style.height;
}

/** Cuánto lleva una ola, para que al dibujar de nuevo siga donde iba. */
const wavePhase = (secs) => `-${((performance.now() / 1000) % secs).toFixed(2)}s`;
const waveHtml = () => `<span class="wa-wave" aria-hidden="true"><span><i style="animation-delay:${wavePhase(4)}"></i><i style="animation-delay:${wavePhase(6.5)}"></i></span></span>`;

/** Un vaso más: el agua sube y se calma. Uno menos: baja y vuelve. */
function splash(glasses) {
  const box = document.getElementById('foodWater');
  const up = glasses > 0;
  motion(box.querySelector('.wa-wave > span'), [{ transform: 'none' }, { transform: `translateY(${up ? -46 : 30}%)`, offset: 0.3 }, { transform: `translateY(${up ? 12 : -8}%)`, offset: 0.65 }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out' });
  popIn(box.querySelector('.mc-kcal b'));
  if (up) motion(box.querySelector('.mc-btn.add svg'), [{ transform: 'none' }, { transform: 'rotate(90deg)' }], { duration: 260, easing: 'ease-out' });
}

const STARS = [[62, 0, 11, 0], [18, 26, 7, 1.1], [88, 38, 8, 2.3], [44, 58, 10, 0.6], [4, 76, 6, 1.8], [74, 80, 7, 2.9]];
const starsHtml = () => `<span class="sl-sky" aria-hidden="true">${STARS.map(([x, y, size, late]) => `<i style="left:${x}%;top:${y}%;--s:${size}px;--d:-${late}s"></i>`).join('')}</span>`;

/** El Coach esperando tu pregunta. */
const coachOrbHtml = () => `<div class="coach-orb" aria-hidden="true">
    <svg viewBox="0 0 100 100"><path d="M50 5 89 27.5v45L50 95 11 72.5v-45z"/></svg>
    <svg viewBox="0 0 24 24"><path d="M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z"/></svg></div>`;

/** Los últimos segundos del descanso laten, para volver a tiempo. */
let restBeat = 0;
function beatRest(left) {
  const secs = Math.ceil(left);
  if (secs === restBeat) return;
  restBeat = secs;
  if (secs > 0 && secs <= 5) popIn(document.getElementById('restTime'));
}

function initAmbient() {
  document.querySelectorAll('.dust').forEach((el) => { el.innerHTML = sparksHtml(); });
  for (const ev of ['pointerdown', 'scroll', 'keydown']) window.addEventListener(ev, syncAmbient, { passive: true });
  document.addEventListener('visibilitychange', syncAmbient);
  // Tu emblema, en Perfil, gira al tocarlo
  document.getElementById('pfCard').addEventListener('click', (e) => {
    const badge = e.target.closest('.rank-badge');
    if (!badge) return;
    haptic('tick');
    motion(badge.querySelector('img'), [{ transform: 'perspective(420px) rotateY(0deg)' }, { transform: 'perspective(420px) rotateY(360deg)' }], { duration: 850, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  });
  const toggle = document.getElementById('toggleAmbient');
  toggle.checked = settings.ambient;
  toggle.addEventListener('change', async () => {
    settings.ambient = toggle.checked;
    syncAmbient();
    haptic('light');
    await window.WTDB.setSetting('ambient', settings.ambient);
  });
  syncAmbient();
}
