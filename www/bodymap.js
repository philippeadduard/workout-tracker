'use strict';

/**
 * Mapa corporal en SVG (frente y espalda), dibujado como segmentos geométricos.
 * Cada zona muscular es un <path> tocable con data-muscle. Las mitades izquierdas se
 * definen una vez y se reflejan sobre el eje x = 100.
 */
(function (global) {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 200;

  // [músculo, puntos, reflejar]
  const FRONT = [
    ['trapecio', [[89, 50], [96, 57], [80, 65], [70, 65]], true],
    ['hombros', [[66, 68], [79, 68], [72, 84], [65, 98], [53, 100], [51, 86], [57, 74]], true],
    ['pectoral', [[83, 70], [98, 72], [98, 107], [85, 112], [73, 104], [71, 92], [76, 79]], true],
    ['biceps', [[52, 104], [64, 102], [66, 118], [62, 140], [54, 144], [48, 128]], true],
    ['antebrazos', [[48, 148], [62, 146], [61, 170], [55, 193], [47, 193], [44, 170]], true],
    ['oblicuos', [[73, 110], [84, 117], [86, 150], [86, 186], [79, 182], [72, 160], [70, 130]], true],
    ['cuadriceps', [[70, 200], [92, 208], [93, 236], [89, 281], [80, 289], [72, 283], [66, 240]], true],
    ['aductores', [[95, 211], [99, 209], [99, 244], [96, 256]], true]
  ];
  // Abdominales como seis bloques
  const ABS = [];
  [[116, 137], [141, 162], [166, 188]].forEach(([y1, y2]) => {
    ABS.push(['abdominales', [[88, y1], [98.5, y1], [98.5, y2], [88, y2]], true]);
  });

  const BACK = [
    ['trapecio', [[100, 50], [110, 52], [128, 66], [112, 78], [106, 104], [100, 116], [94, 104], [88, 78], [72, 66], [90, 52]], false],
    ['hombros', [[66, 68], [79, 68], [72, 84], [65, 98], [53, 100], [51, 86], [57, 74]], true],
    ['dorsales', [[75, 80], [86, 82], [92, 111], [96, 127], [94, 147], [82, 153], [72, 128], [68, 100]], true],
    ['triceps', [[52, 104], [64, 102], [66, 118], [62, 140], [54, 144], [48, 128]], true],
    ['antebrazos', [[48, 148], [62, 146], [61, 170], [55, 193], [47, 193], [44, 170]], true],
    ['lumbares', [[88, 157], [112, 157], [114, 187], [100, 193], [86, 187]], false],
    ['gluteos', [[76, 197], [98, 199], [99, 235], [86, 240], [72, 230], [70, 211]], true],
    ['isquios', [[70, 243], [86, 246], [97, 246], [93, 283], [82, 291], [72, 282], [66, 257]], true],
    ['gemelos', [[74, 304], [90, 304], [94, 324], [90, 350], [80, 354], [74, 332]], true]
  ];

  // Partes sin músculo asignado (cabeza, cuello, manos, rodillas, tibias, pies)
  function neutralShapes(view) {
    const shapes = [
      `<ellipse cx="100" cy="29" rx="14" ry="17"/>`,
      `<rect x="94" y="45" width="12" height="9" rx="3"/>`,
      `<ellipse cx="51" cy="205" rx="6" ry="10"/>`,
      `<ellipse cx="149" cy="205" rx="6" ry="10"/>`,
      `<ellipse cx="82" cy="297" rx="7" ry="5"/>`,
      `<ellipse cx="118" cy="297" rx="7" ry="5"/>`,
      `<ellipse cx="84" cy="371" rx="9" ry="5"/>`,
      `<ellipse cx="116" cy="371" rx="9" ry="5"/>`
    ];
    if (view === 'front') {
      shapes.push(`<path d="M76 306 L90 306 L88 360 L80 362 L76 340 Z"/>`);
      shapes.push(`<path d="M124 306 L110 306 L112 360 L120 362 L124 340 Z"/>`);
    } else {
      shapes.push(`<path d="M80 356 L90 354 L88 364 L82 364 Z"/>`);
      shapes.push(`<path d="M120 356 L110 354 L112 364 L118 364 Z"/>`);
    }
    return shapes.join('');
  }

  const toPath = (pts) => 'M' + pts.map(([x, y]) => `${x} ${y}`).join(' L') + ' Z';
  const mirror = (pts) => pts.map(([x, y]) => [W - x, y]);

  function figure(view, offsetX) {
    const regions = view === 'front' ? FRONT.concat(ABS) : BACK;
    let out = `<g transform="translate(${offsetX} 0)">`;
    out += `<g class="bm-neutral">${neutralShapes(view)}</g>`;
    for (const [muscle, pts, mir] of regions) {
      const paths = [toPath(pts)];
      if (mir) paths.push(toPath(mirror(pts)));
      for (const d of paths) {
        out += `<path class="bm-muscle" data-muscle="${muscle}" d="${d}"/>`;
      }
    }
    out += '</g>';
    return out;
  }

  /**
   * opts.fill(muscleId) → { color, opacity }  (opacity 0 = sin trabajar)
   * opts.selected: Set de ids resaltados
   * opts.onSelect(muscleId)
   */
  function render(container, opts) {
    const svg = `<svg class="bodymap-svg" viewBox="0 0 420 384" role="group" aria-label="Mapa de músculos, frente y espalda" xmlns="${NS}">
      ${figure('front', 0)}
      ${figure('back', 220)}
    </svg>`;
    container.innerHTML = svg;
    const el = container.firstElementChild;

    el.querySelectorAll('.bm-muscle').forEach((p) => {
      const id = p.dataset.muscle;
      const f = opts.fill(id);
      p.style.setProperty('--bm-color', f.color);
      p.style.setProperty('--bm-alpha', String(f.opacity));
      p.classList.toggle('worked', f.opacity > 0);
      p.classList.toggle('selected', Boolean(opts.selected && opts.selected.has(id)));
    });

    el.addEventListener('click', (e) => {
      const p = e.target.closest('.bm-muscle');
      if (p && opts.onSelect) opts.onSelect(p.dataset.muscle);
    });
    return el;
  }

  global.WTBodyMap = { render };
})(window);
