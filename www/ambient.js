'use strict';

/**
 * Movimiento constante: lo que se mueve solo mientras miras una pantalla. Cada cosa se mueve como lo que es:
 * el agua ondea, la luna gira, el pulso corre, alguien camina, la barra se carga. La figura viva está en
 * bodymap.js (rig). Los movimientos están al final de styles.css y obedecen a `--amb`, que corre solo con
 * `body.live`. Gasta batería, así que se detiene donde iba si llevas un rato sin tocar, si la app no está a
 * la vista, con una ventana abierta o con el teclado. En la sesión solo se mueven los relojes.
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

/** A la comida que recién se le anotó algo le dan un mordisco: las dos mitades se cierran sobre la franja y se abren. */
function biteMeal(head) {
  if (!head || !moves(head)) return;
  // Los dientes de abajo van corridos medio diente, para que calcen con los de arriba
  const teeth = (odd) => Array.from({ length: 19 }, (_, i) => `${((i / 18) * 100).toFixed(1)}% ${i % 2 === odd ? 100 : 60}%`).reverse().join(',');
  head.insertAdjacentHTML('beforeend', `<span class="bite" aria-hidden="true">${['up', 'down'].map((c, i) => `<i class="${c}" style="clip-path:polygon(0 0,100% 0,${teeth(i)})"></i>`).join('')}</span>`);
  const box = head.lastElementChild;
  // Muerde, mastica una vez y suelta. La de abajo es la misma, dada vuelta
  const at = (flip, y) => `${flip} translateY(${y}%)`;
  ['scaleY(1)', 'scaleY(-1)'].forEach((flip, i) => box.children[i].animate([
    { transform: at(flip, -105), easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' }, { transform: at(flip, 0), offset: 0.24, easing: 'ease-out' },
    { transform: at(flip, -38), offset: 0.42, easing: 'ease-in' }, { transform: at(flip, 0), offset: 0.56 }, { transform: at(flip, 0), offset: 0.66, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' },
    { transform: at(flip, -105) }], { duration: 950, fill: 'both' }));
  motion(head.querySelector('.mc-kcal'), [{ transform: 'none' }, { transform: 'scale(0.86)', offset: 0.3 }, { transform: 'scale(1.12)', offset: 0.65 }, { transform: 'none' }], { duration: 420, delay: 560, easing: 'ease-out' });
  setTimeout(() => box.remove(), 950);
}

/** La luna del sueño: gira sobre sí misma y se llena según lo que dormiste (llena = la parte alta de lo ideal). */
let moonSkin = '';
function moonHtml(part) {
  if (!moonSkin) {
    // Una malla de triángulos que calza consigo misma, para que dé la vuelta sin corte
    const W = 200;
    const rnd = (n) => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); };
    const dot = (c, r) => { const k = ((c % 8) + 8) % 8; return [c * 25 + (rnd(k * 7 + r * 13) - 0.5) * 15, r * 20 + (r % 5 ? (rnd(k * 17 + r * 5) - 0.5) * 13 : 0)]; };
    const tone = (n) => ['#b9b5ff', '#a7a3ff', '#9a95ff', '#8a84f5', '#7b75e6'][Math.floor(rnd(n) * 5)];
    let mesh = '';
    for (let c = 0; c < 12; c++) for (let r = 0; r < 5; r++) {
      const q = [dot(c, r), dot(c + 1, r), dot(c + 1, r + 1), dot(c, r + 1)];
      const t = (a, b, d, n) => `<path d="M${[a, b, d].map((z) => z.map((v) => v.toFixed(1)).join(' ')).join('L')}z" fill="${tone(n)}" stroke="${tone(n)}" stroke-width=".6"/>`;
      mesh += t(q[0], q[1], q[2], (c % 8) * 11 + r * 3 + 1) + t(q[0], q[2], q[3], (c % 8) * 5 + r * 19 + 2);
    }
    const hole = (x, y, r) => [0, W].map((d) => `<path transform="translate(${x + d} ${y}) scale(${r})" d="M-1-.3L-.3-1 .6-.9 1-.1 .7.7-.2 1-.9.5z" fill="#6660cf"/><path transform="translate(${x + d + r * 0.14} ${y + r * 0.18}) scale(${r * 0.72})" d="M-1-.3L-.3-1 .6-.9 1-.1 .7.7-.2 1-.9.5z" fill="#7770dd"/>`).join('');
    moonSkin = `<svg viewBox="0 0 300 100" aria-hidden="true">${mesh}${hole(34, 34, 12)}${hole(72, 68, 8)}${hole(112, 30, 7)}${hole(150, 62, 14)}${hole(186, 24, 6)}</svg>`;
  }
  return `<span class="moon" style="--lit:${Math.max(0.06, Math.min(1, part)).toFixed(3)}" aria-hidden="true"><i>${moonSkin}</i><u></u></span>`;
}

/** El trazo del pulso sale de un punto que sube y baja con él, como en un monitor (`--beat`, un latido). */
const ecgHtml = () => '<span class="ecg" aria-hidden="true"><span><i></i></span><b></b></span>';

/** Pasos: alguien camina. Cada hueso cuelga del anterior y solo gira. */
const walkerHtml = () => {
  const leg = (c) => `<i class="wk-thigh ${c}"><i class="wk-shin"><i class="wk-foot"></i></i></i>`;
  const arm = (c) => `<i class="wk-arm ${c}"><i class="wk-fore"></i></i>`;
  return `<span class="wk" aria-hidden="true"><span class="wk-man">${arm('far')}${leg('far')}<i class="wk-head"></i><i class="wk-body"></i>${leg('near')}${arm('near')}</span><span class="wk-road"><i></i></span></span>`;
};

/** La aguja de la balanza: parte en cero, se pasa, vuelve y queda temblando apenas. Da la vuelta cada 150 kg. */
const dialHtml = (kg) => `<span class="dial" style="--kg:${Math.round(-90 + Math.min(1, kg / 150) * 180)}deg" aria-hidden="true"><svg viewBox="0 0 64 36">${Array.from({ length: 9 }, (_, i) => `<path d="M32 3v${i % 4 ? 5 : 8}" transform="rotate(${-90 + i * 22.5} 32 33)"/>`).join('')}</svg><i><b></b></i></span>`;

/** El Coach esperando tu pregunta. */
const coachOrbHtml = () => `<span class="coach-orb" aria-hidden="true">
    <svg viewBox="0 0 100 100"><path d="M50 5 89 27.5v45L50 95 11 72.5v-45z"/></svg>
    <svg viewBox="0 0 24 24"><path d="M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z"/></svg></span>`;

// ---------- Descanso ----------
// Mientras descansas se carga la barra: los discos entran de a pares, repartidos en el tiempo que queda,
// y al final la barra sube. Arriba, la línea baja pareja en un solo movimiento.
const moves = (el) => Boolean(el && el.animate) && !calmMotion();
const restPart = (left) => (rest.total ? Math.min(1, Math.max(0, left / rest.total)) : 0);
const DISCS = 4;
let restRuns = [];
let discsOn = 0;

function loadBar(fresh = false) {
  const bar = document.getElementById('restBar');
  const line = document.getElementById('restFill');
  const ms = rest.end - Date.now();
  if (!bar.firstChild) bar.innerHTML = `<i class="rb-rod"></i>${['l', 'r'].map((s) => Array.from({ length: DISCS }, (_, k) => `<i class="rb-disc ${s} d${k}"></i>`).join('')).join('')}`;
  const discs = (k) => bar.querySelectorAll(`.d${k}`);
  // Los que ya entraron se quedan puestos, aunque se sume o se quite tiempo
  discsOn = fresh ? 0 : restRuns.filter((r) => r.disc && r.run.currentTime > r.at).length / 2 + discsOn;
  restRuns.forEach((r) => r.run.cancel());
  restRuns = [];
  for (let k = 0; k < DISCS; k++) discs(k).forEach((d) => d.classList.toggle('on', k < discsOn || !moves(d)));
  if (!moves(line) || ms < 300) return;
  const go = (el, frames, options, extra = {}) => restRuns.push({ run: el.animate(frames, { fill: 'both', ...options }), ...extra });
  go(line, [{ transform: `scaleX(${restPart(ms / 1000)})` }, { transform: 'scaleX(0)' }], { duration: ms });
  const gap = ms / (DISCS - discsOn + 1);
  for (let k = discsOn; k < DISCS; k++) {
    const at = gap * (k - discsOn + 1) - 380;
    discs(k).forEach((d, side) => {
      const out = side ? 1 : -1;
      go(d, [{ transform: `translateX(${out * 190}px)`, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: `translateX(${-out * 2}px)`, offset: 0.62, easing: 'ease-out' }, { transform: `translateX(${out * 5}px)`, offset: 0.8, easing: 'ease-in' }, { transform: 'none' }], { duration: 620, delay: Math.max(0, at) }, { disc: true, at: at + 400 });
    });
    // El golpe del disco mece la barra
    go(bar, [{ transform: 'none' }, { transform: 'translateY(3px)', offset: 0.35 }, { transform: 'translateY(-1px)', offset: 0.7 }, { transform: 'none' }], { duration: 260, delay: Math.max(0, at) + 380, fill: 'none' });
  }
  if (ms > 1500) go(bar, [{ transform: 'none', easing: 'ease-in' }, { transform: 'translateY(4px)', offset: 0.3, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' }, { transform: 'translateY(-15px)' }], { duration: 950, delay: ms - 950, fill: 'forwards' });
}

// ---------- Aguantar ----------
/**
 * El tendón: fibras sueltas que se van estirando mientras aguantas y tiemblan más cerca de la meta. Lo rojo es
 * lo que llevas y la marca, desde dónde cuenta. Es un lienzo chico y solo se dibuja mientras corre el reloj.
 */
let cordRun = 0;
function drawCord() {
  if (cordRun) return;
  const c = document.getElementById('holdCord');
  const g = c.getContext && c.getContext('2d');
  if (!g) return;
  let odd = false;
  const frame = () => {
    // Uno de cada dos cuadros: a 30 por segundo el temblor se ve igual y gasta la mitad
    odd = !odd;
    if (!odd && cordRun) { cordRun = requestAnimationFrame(frame); return; }
    const w = c.clientWidth;
    const h = c.clientHeight;
    cordRun = 0;
    if (!w || document.getElementById('holdTimer').classList.contains('hidden')) return;
    const k = Math.min(1.5, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    const calm = calmMotion() || !settings.ambient;
    const secs = Math.max(0, (Date.now() - hold.start) / 1000);
    const part = Math.min(1, secs / hold.top);
    const pull = Math.min(1, secs / Math.max(4, hold.low * 0.6));       // qué tan tirante está
    const t = calm ? 0 : performance.now() / 1000;
    const slack = (1 - pull) ** 2 * 15;
    const shake = calm ? 0 : pull * (0.5 + part * 1.7);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);
    const N = 7;
    // Cada fibra en un solo trazo: roja hasta donde vas y marfil lo que falta
    const paint = (red, ivory) => { const c2 = g.createLinearGradient(0, 0, w, 0); c2.addColorStop(part, red); c2.addColorStop(part, ivory); return c2; };
    const tones = [paint('#ff4655', '#b5ad9e'), paint('#d9304a', '#8f897d')];
    g.lineWidth = 3.4;
    for (let i = 0; i < N; i++) {
      const u = (i - (N - 1) / 2) / ((N - 1) / 2);
      g.beginPath();
      for (let s = 0; s <= 18; s++) {
        const x = s / 18;
        const belly = Math.sin(Math.PI * x);
        const y = h / 2 + u * (4 + belly ** 0.7 * (17 - pull * 5)) + belly * (Math.sin(x * 9 + i * 1.3 + t * 1.6) * slack + Math.sin(t * 47 + i * 2.1 + x * 13) * shake);
        if (s) g.lineTo(x * w, y); else g.moveTo(0, y);
      }
      g.strokeStyle = tones[i % 2];
      g.stroke();
    }
    g.fillStyle = '#16181c';
    g.fillRect(0, 0, 9, h); g.fillRect(w - 9, 0, 9, h);
    g.fillStyle = '#5b636d';
    g.fillRect(0, h / 2 - 15, 7, 30); g.fillRect(w - 7, h / 2 - 15, 7, 30);
    if (hold.low < hold.top) { g.fillStyle = '#f2f4f7'; g.fillRect((hold.low / hold.top) * w - 1.5, 2, 3, h - 4); }
    if (!calm) cordRun = requestAnimationFrame(frame);
  };
  frame();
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
