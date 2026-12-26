'use strict';

/**
 * Emblemas: la misma pieza hexagonal de las insignias de rango, con un icono y un color propio
 * para cada cosa de la app. Las comidas siguen el cielo del día: ámbar al amanecer, naranja a
 * mediodía, rosa al atardecer, y violeta de noche para el ayuno. Los entrenos llevan el color
 * de su grupo muscular.
 */
const TINTS = {
  desayuno: '#ffb52e', almuerzo: '#ff7b3a', once: '#ff6fa8', colacion: '#35d49b',
  comida: '#ff9a3d', ayuno: '#9a8cff', peso: '#38c6ff', escaner: '#35d49b', entreno: '#ff4655',
  datos: '#c58bff', semana: '#ffb52e', equipo: '#ff4655', rutinas: '#ff7b3a',
  respaldo: '#35d49b', update: '#38c6ff', pantalla: '#ff6fa8', fuentes: '#93a4c4'
};

// Trazos en una caja de 24 × 24
const EMBLEM_ICONS = {
  mas: '<path d="M12 4.5v15M4.5 12h15"/>',
  amanecer: '<path d="M12 3.5v4M5 8.5l1.8 1.8M19 8.5l-1.8 1.8M2.5 16.5h19M7 16.5a5 5 0 0 1 10 0M8 20.5h8"/>',
  plato: '<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 14.5V3c-2.7 1-4 3.5-4 6.5v5h4Zm0 0V21"/>',
  taza: '<path d="M4 10h12.5v4.5A5.5 5.5 0 0 1 11 20H9.5A5.5 5.5 0 0 1 4 14.5zM16.5 11.5h1.3a2.7 2.7 0 0 1 0 5.4h-1.8M8 3v3.2M12.5 3v3.2"/>',
  manzana: '<path d="M12 7.8c-1.7-1.3-3.6-1.5-5.2-.6C4.7 8.4 4 10.9 4.5 13.5 5.2 17.2 7.4 21 9.6 21c1 0 1.5-.5 2.4-.5s1.4.5 2.4.5c2.2 0 4.4-3.8 5.1-7.5.5-2.6-.2-5.1-2.3-6.3-1.6-.9-3.5-.7-5.2.6ZM12 7.8c0-2.5 1.1-4.2 3.4-5.1"/>',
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
  libro: '<path d="M12 6.5C10 5 7.3 4.5 3.5 4.5v14c3.8 0 6.5.5 8.5 2 2-1.5 4.7-2 8.5-2v-14c-3.8 0-6.5.5-8.5 2ZM12 6.5v14"/>'
};

const MEAL_ICONS = { desayuno: 'amanecer', almuerzo: 'plato', once: 'taza', colacion: 'manzana' };

// Canto biselado: seis caras entre el hexágono de afuera y el de adentro, con la luz arriba a la izquierda
const HEX_OUT = [[20, 1.5], [37.5, 11.7], [37.5, 32.3], [20, 42.5], [2.5, 32.3], [2.5, 11.7]];
const HEX_IN = HEX_OUT.map(([x, y]) => [20 + (x - 20) * 0.77, 22 + (y - 22) * 0.77]);
const HEX_LIGHT = ['255,255,255,0.3', '0,0,0,0.1', '0,0,0,0.34', '0,0,0,0.24', '255,255,255,0.12', '255,255,255,0.46'];
const hexPoints = (list) => list.map(([x, y]) => `${+x.toFixed(1)},${+y.toFixed(1)}`).join(' ');
const HEX_FACES = HEX_LIGHT.map((rgba, i) => {
  const j = (i + 1) % 6;
  return `<polygon points="${hexPoints([HEX_OUT[i], HEX_OUT[j], HEX_IN[j], HEX_IN[i]])}" fill="rgba(${rgba})"/>`;
}).join('');

function emblem(icon, color, size = 38) {
  return `<svg class="emblem" width="${size}" height="${Math.round(size * 1.1)}" viewBox="0 0 40 44" aria-hidden="true">
    <polygon points="${hexPoints(HEX_OUT)}" style="fill:${color}"/>${HEX_FACES}
    <polygon points="${hexPoints([HEX_IN[5], HEX_IN[0], HEX_IN[1], [20, 22]])}" fill="rgba(255,255,255,0.13)"/>
    <g transform="translate(9.9 11.9) scale(0.84)" fill="none" stroke="#0a0e18" stroke-opacity="0.9" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${EMBLEM_ICONS[icon]}</g>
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
