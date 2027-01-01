'use strict';

/**
 * Emblemas: un hexágono, la pieza de las insignias de rango, con un icono en línea. Desde la v3
 * van todos del mismo color: en la app solo tienen color propio los rangos.
 */
const TINTS = Object.fromEntries(['desayuno', 'almuerzo', 'once', 'colacion', 'comida', 'ayuno', 'peso', 'escaner', 'entreno',
  'datos', 'semana', 'equipo', 'rutinas', 'salud', 'respaldo', 'update', 'pantalla', 'fuentes'].map((k) => [k, 'var(--steel)']));
// Mismo código de color que el resto: verde comida, rojo entrenar, dorado rachas
Object.assign(TINTS, Object.fromEntries(['desayuno', 'almuerzo', 'once', 'colacion', 'comida', 'ayuno', 'escaner'].map((k) => [k, 'var(--food)'])),
  Object.fromEntries(['entreno', 'equipo', 'rutinas'].map((k) => [k, 'var(--accent)'])), { semana: 'var(--gold)' });

// Trazos en una caja de 24 × 24
const EMBLEM_ICONS = {
  mas: '<path d="M12 4.5v15M4.5 12h15"/>',
  amanecer: '<path d="M12 3.5v4M5 8.5l1.8 1.8M19 8.5l-1.8 1.8M2.5 16.5h19M7 16.5a5 5 0 0 1 10 0M8 20.5h8"/>',
  plato: '<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 14.5V3c-2.7 1-4 3.5-4 6.5v5h4Zm0 0V21"/>',
  taza: '<path d="M4 10h12.5v4.5A5.5 5.5 0 0 1 11 20H9.5A5.5 5.5 0 0 1 4 14.5zM16.5 11.5h1.3a2.7 2.7 0 0 1 0 5.4h-1.8M8 3v3.2M12.5 3v3.2"/>',
  manzana: '<path d="M12 7.8c-1.7-1.3-3.6-1.5-5.2-.6C4.7 8.4 4 10.9 4.5 13.5 5.2 17.2 7.4 21 9.6 21c1 0 1.5-.5 2.4-.5s1.4.5 2.4.5c2.2 0 4.4-3.8 5.1-7.5.5-2.6-.2-5.1-2.3-6.3-1.6-.9-3.5-.7-5.2.6ZM12 7.8c0-2.5 1.1-4.2 3.4-5.1"/>',
  pasos: '<path d="M4 16v-2.4C4 11.5 3 10.5 3 8c0-2.7 1.5-6 4.5-6C9.4 2 10 3.8 10 5.5c0 3.1-2 5.7-2 8.7V16a2 2 0 1 1-4 0ZM4 13h4"/><path d="M20 20v-2.4c0-2.1 1-3.1 1-5.6 0-2.7-1.5-6-4.5-6C14.6 6 14 7.8 14 9.5c0 3.1 2 5.7 2 8.7V20a2 2 0 1 0 4 0ZM16 17h4"/>',
  luna: '<path d="M20.3 14.4A8.6 8.6 0 1 1 9.6 3.7a7 7 0 0 0 10.7 10.7Z"/>',
  pesa: '<path d="M6.5 6v12M17.5 6v12M2.8 9.5v5M21.2 9.5v5M6.5 12h11"/>',
  balanza: '<path d="M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM8 10a4 4 0 0 1 8 0M12 10l1.8-2.3"/>',
  barras: '<path d="M4 5v14M8 5v14M11.5 5v14M16 5v14M20 5v14"/>',
  persona: '<path d="M16 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  rayo: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>',
  lista: '<path d="M9 6h11.5M9 12h11.5M9 18h11.5M4 6h.1M4 12h.1M4 18h.1"/>',
  escudo: '<path d="M12 2.8 4.5 5.6v6c0 4.7 3.2 8 7.5 9.6 4.3-1.6 7.5-4.9 7.5-9.6v-6zM8.7 12l2.4 2.4 4.3-4.6"/>',
  descarga: '<path d="M12 3.5v11.5M7 10.5l5 5 5-5M4 20.5h16"/>',
  sol: '<path d="M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5"/>',
  corazon: '<path d="M12 20.5C6.5 16.700 3 13.400 3 9.300A4.800 4.800 0 0 1 12 7a4.800 4.800 0 0 1 9 2.300c0 4.100-3.500 7.400-9 11.200ZM6.500 12h2.800l1.500-2.800 2.400 5 1.500-2.200h2.800"/>',
  gota: '<path d="M12 2.8c3.7 4.300 6 7.400 6 10.700a6 6 0 0 1-12 0c0-3.300 2.300-6.400 6-10.700ZM9.300 14a2.800 2.800 0 0 0 2.700 2.700"/>',
  termo: '<path d="M14.200 13.800V5.200a2.200 2.200 0 0 0-4.400 0v8.600a4.400 4.400 0 1 0 4.400 0ZM12 9v8"/>',
  presion: '<path d="M19.500 12a7.500 7.500 0 1 1-15 0 7.500 7.500 0 0 1 15 0ZM12 12l3-3.200M12 2v2.500M8.500 21.500h7"/>',
  aire: '<path d="M3 9h10.500a2.700 2.700 0 1 0-2.700-2.700M3 13h15a2.700 2.700 0 1 1-2.700 2.700M3 17h7.500a2.200 2.200 0 1 1-2.200 2.200"/>',
  chispa: '<path d="M10 4l1.9 6.100L18 12l-6.1 1.900L10 20l-1.9-6.100L2 12l6.1-1.900zM19 3v4M17 5h4"/>',
  libro: '<path d="M12 6.5C10 5 7.3 4.5 3.5 4.5v14c3.8 0 6.5.5 8.5 2 2-1.5 4.7-2 8.5-2v-14c-3.8 0-6.5.5-8.5 2ZM12 6.5v14"/>'
};

const MEAL_ICONS = { desayuno: 'amanecer', almuerzo: 'plato', once: 'taza', colacion: 'manzana' };

const HEX_OUT = [[20, 1.5], [37.5, 11.7], [37.5, 32.3], [20, 42.5], [2.5, 32.3], [2.5, 11.7]];
const hexPoints = (list) => list.map(([x, y]) => `${x},${y}`).join(' ');

function emblem(icon, color, size = 38) {
  return `<svg class="emblem" width="${size}" height="${Math.round(size * 1.1)}" viewBox="0 0 40 44" aria-hidden="true">
    <polygon class="hex" points="${hexPoints(HEX_OUT)}"/>
    <g transform="translate(9.9 11.9) scale(0.84)" fill="none" style="stroke:${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${EMBLEM_ICONS[icon]}</g>
  </svg>`;
}

/** Los emblemas que van fijos en la página: <… data-emblem="icono" data-tint="color">. */
function paintEmblems(root = document) {
  root.querySelectorAll('[data-emblem]').forEach((el) => {
    const color = TINTS[el.dataset.tint];
    el.style.setProperty('--tint', color);
    const host = el.matches('details') ? el.querySelector('summary') : el;
    host.insertAdjacentHTML('afterbegin', emblem(el.dataset.emblem, color, Number(el.dataset.size) || 38));
  });
}
