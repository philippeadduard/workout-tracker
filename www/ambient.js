'use strict';

/**
 * Movimiento constante: lo que se mueve solo mientras miras una pantalla (agua, pulso, marea del sueño,
 * emblemas, Coach) y los líquidos del descanso y de las comidas. Los movimientos están al final de
 * styles.css y obedecen a `--amb`, que corre solo con `body.live`. Gasta batería, así que se detiene donde
 * iba si llevas un rato sin tocar, si la app no está a la vista, con una ventana abierta o con el teclado.
 * En la sesión solo se mueve el descanso.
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

/** El líquido sube por la franja de la comida a la que recién se le anotó algo, y se va. */
function pourMeal(head) {
  if (!head || calmMotion()) return;
  head.insertAdjacentHTML('afterbegin', waveHtml());
  const box = head.firstElementChild;
  box.classList.add('pour');
  motion(box.firstElementChild, [{ transform: 'translateY(75%)' }, { transform: 'translateY(-60%)', offset: 0.4, easing: 'ease-in-out' }, { transform: 'translateY(-38%)', offset: 0.6, easing: 'ease-in' }, { transform: 'translateY(75%)' }], { duration: 1700, easing: 'ease-out', fill: 'forwards' });
  setTimeout(() => box.remove(), 1700);
}

/** Salud: la marea del sueño sube y baja como al respirar dormido, y el trazo del pulso corre a tu ritmo (`--beat`). */
const tideHtml = () => `<span class="liq tide" aria-hidden="true"><span><i style="animation-delay:${wavePhase(9)}"></i><i style="animation-delay:${wavePhase(13)}"></i></span></span>`;
const ecgHtml = () => '<span class="ecg" aria-hidden="true"><i></i></span>';

/** El Coach esperando tu pregunta. */
const coachOrbHtml = () => `<span class="coach-orb" aria-hidden="true">
    <svg viewBox="0 0 100 100"><path d="M50 5 89 27.5v45L50 95 11 72.5v-45z"/></svg>
    <svg viewBox="0 0 24 24"><path d="M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z"/></svg></span>`;

// ---------- Descanso ----------
// El líquido llena la caja y baja parejo hasta cero, en un solo movimiento y no de a saltos
const restLevel = (left) => 100 - (rest.total ? Math.min(1, left / rest.total) : 0) * 100;
let restPour = null;

/** `fresh`: descanso nuevo. Con +15 y −15, el nivel va a su nuevo lugar y sigue bajando. */
function pourRest(fresh = false) {
  const el = document.getElementById('restFill');
  const left = (rest.end - Date.now()) / 1000;
  if (!el.animate || calmMotion() || left <= 0.6) return;
  const from = fresh ? 'translateY(100%)' : getComputedStyle(el).transform;
  if (restPour) restPour.cancel();
  restPour = el.animate([{ transform: from, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }, { transform: `translateY(${restLevel(left - 0.6)}%)`, offset: 0.6 / left }, { transform: 'translateY(100%)' }], { duration: left * 1000, fill: 'forwards' });
}

/** Solo rueda el número que cambió. */
function rollRest(text) {
  const el = document.getElementById('restTime');
  const was = el.textContent;
  if (was === text) return;
  const same = was.length === text.length;
  el.innerHTML = [...text].map((c, i) => (same && c !== was[i] ? `<b class="roll" data-was="${was[i]}">${c}</b>` : `<b>${c}</b>`)).join('');
}

function initAmbient() {
  for (const ev of ['pointerdown', 'scroll', 'keydown']) window.addEventListener(ev, syncAmbient, { passive: true });
  document.addEventListener('visibilitychange', syncAmbient);
  // Un emblema de rango gira al tocarlo
  document.addEventListener('click', (e) => {
    const badge = e.target.closest('#pfCard .rank-badge, .ms-tier .rank-badge, .or-ladder .rank-badge');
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
