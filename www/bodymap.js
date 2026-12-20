'use strict';

/**
 * Figura humana en SVG (frente y espalda) con músculos tocables.
 * Cada forma se define con pocos puntos y se suaviza con una spline Catmull-Rom cerrada,
 * así las siluetas quedan orgánicas sin escribir curvas a mano. Las mitades se definen
 * para el lado izquierdo de la imagen y se reflejan sobre x = 100.
 */
(function (global) {
  const W = 200;

  // Spline Catmull-Rom cerrada → path de Béziers cúbicas
  function smoothPath(pts, tension = 0.5) {
    const n = pts.length;
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      const t = tension / 3;
      const c1x = p1[0] + (p2[0] - p0[0]) * t;
      const c1y = p1[1] + (p2[1] - p0[1]) * t;
      const c2x = p2[0] - (p3[0] - p1[0]) * t;
      const c2y = p2[1] - (p3[1] - p1[1]) * t;
      d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0]} ${p2[1]}`;
    }
    return d + ' Z';
  }
  const mirror = (pts) => pts.map(([x, y]) => [W - x, y]).reverse();

  // ---------- Proporciones ----------
  // Figura heroica de ~8,5 cabezas: hombros de ~4,5 anchos de cabeza, cintura de ~0,4 del
  // ancho de hombros (forma de V), trapecios altos, pecho ancho, piernas ~47% de la altura.
  // Referencias verticales: cabeza 7–57, hombros 74, axila 118, cintura 190, cadera 212,
  // entrepierna 236, rodilla 333, tobillo 420, pies 438. Codo a la altura de la cintura,
  // muñeca a la altura de la entrepierna.

  // ---------- Silueta (base del cuerpo) ----------
  const BODY = {
    torso: [[58, 74], [74, 64], [88, 55], [112, 55], [126, 64], [142, 74], [145, 100], [142, 118], [146, 134], [135, 166], [127, 190], [130, 212], [129, 232], [100, 242], [71, 232], [70, 212], [73, 190], [65, 166], [54, 134], [58, 118], [55, 100]],
    upperArm: [[44, 78], [60, 84], [57, 126], [50, 178], [26, 182], [22, 140], [29, 98]],
    forearm: [[25, 180], [50, 180], [48, 200], [37, 250], [23, 252], [18, 204]],
    thigh: [[68, 210], [100, 232], [99.5, 282], [95, 330], [74, 330], [61, 262]],
    shin: [[72, 336], [97, 336], [101, 362], [94, 420], [80, 421], [67, 366]]
  };
  function bodyShapes() {
    const parts = [];
    parts.push(`<ellipse cx="100" cy="32" rx="14.5" ry="25"/>`);
    parts.push(`<path d="M86 42 L114 42 L121 72 L79 72 Z"/>`);
    parts.push(`<path d="${smoothPath(BODY.torso, 0.35)}"/>`);
    for (const key of ['upperArm', 'forearm', 'thigh', 'shin']) {
      parts.push(`<path d="${smoothPath(BODY[key])}"/>`);
      parts.push(`<path d="${smoothPath(mirror(BODY[key]))}"/>`);
    }
    for (const x of [30, 170]) parts.push(`<ellipse cx="${x}" cy="267" rx="7.5" ry="16"/>`);
    for (const x of [85, 115]) parts.push(`<ellipse cx="${x}" cy="333" rx="10.5" ry="9"/>`);
    for (const x of [86, 114]) parts.push(`<ellipse cx="${x}" cy="432" rx="10.5" ry="6"/>`);
    return parts.join('');
  }

  // ---------- Músculos ----------
  // [id, puntos, reflejar, tensión]
  const DELTOID = [[62, 74], [77, 79], [71, 96], [58, 114], [46, 128], [33, 117], [29, 98], [35, 83], [48, 75]];
  const UPPER_ARM = [[56, 128], [53, 150], [47, 173], [37, 179], [27, 172], [24, 150], [28, 132], [42, 127]];
  const FOREARM = [[27, 186], [46, 184], [47, 197], [41, 222], [35, 246], [26, 248], [22, 226], [21, 201]];

  const FRONT = [
    ['trapecio', [[86, 49], [90, 57], [90, 70], [80, 74], [64, 75], [64, 69], [76, 59]], true, 0.25],
    ['hombros', DELTOID, true],
    ['pectoral', [[99, 81], [99, 121], [88, 128], [72, 126], [60, 118], [57, 104], [63, 90], [76, 81]], true, 0.42],
    ['biceps', UPPER_ARM, true],
    ['antebrazos', FOREARM, true],
    ['oblicuos', [[65, 130], [76, 134], [85, 138], [86, 170], [86, 206], [79, 212], [74, 198], [72, 170], [66, 147]], true, 0.4],
    ['cuadriceps', [[72, 216], [88, 226], [93, 240], [93, 265], [92, 300], [87, 320], [78, 323], [67, 305], [62, 263], [66, 233]], true],
    ['aductores', [[95, 236], [99.5, 239], [99.5, 286], [95.5, 296], [92.5, 270], [92.5, 248]], true, 0.4],
    ['gemelos', [[86, 345], [96, 349], [100, 366], [97, 387], [91, 395], [85, 374]], true, 0.5]
  ];
  [[135, 153], [156, 174], [177, 195]].forEach(([a, b]) => {
    FRONT.push(['abdominales', [[87.5, a], [98.5, a], [98.5, b], [88, b]], true, 0.15]);
  });
  FRONT.push(['abdominales', [[88.5, 198], [98.5, 198], [98.5, 229], [93, 224]], true, 0.2]);

  const BACK = [
    ['trapecio', [[100, 51], [112, 57], [138, 72], [120, 84], [110, 112], [100, 135], [90, 112], [80, 84], [62, 72], [88, 57]], false, 0.3],
    ['hombros', DELTOID, true],
    ['dorsales', [[62, 98], [80, 90], [92, 116], [98.5, 140], [97, 170], [86, 196], [76, 186], [66, 160], [56, 132], [56, 112]], true],
    ['triceps', UPPER_ARM, true],
    ['antebrazos', FOREARM, true],
    ['lumbares', [[88, 176], [112, 176], [116, 204], [100, 220], [84, 204]], false, 0.35],
    ['gluteos', [[70, 214], [98.5, 218], [99, 252], [90, 264], [76, 262], [66, 244], [66, 226]], true],
    ['isquios', [[66, 268], [84, 272], [97, 270], [95, 302], [88, 324], [78, 324], [68, 304]], true],
    ['gemelos', [[74, 340], [86, 338], [97, 342], [99.5, 362], [95, 388], [86, 398], [77, 392], [71, 366]], true]
  ];

  function figure(view, offsetX) {
    const regions = view === 'front' ? FRONT : BACK;
    let out = `<g transform="translate(${offsetX} 0)"><g class="bm-body">${bodyShapes()}</g>`;
    for (const [muscle, pts, mir, tension = 0.5] of regions) {
      out += `<path class="bm-muscle" data-muscle="${muscle}" d="${smoothPath(pts, tension)}"/>`;
      if (mir) out += `<path class="bm-muscle" data-muscle="${muscle}" d="${smoothPath(mirror(pts), tension)}"/>`;
    }
    return out + '</g>';
  }

  /**
   * opts.fill(id) → { color, opacity, role? }   role: 'primary' | 'secondary'
   * opts.selected: Set de ids con contorno
   * opts.onSelect(id)
   * opts.labels: muestra "Frente" y "Espalda" dentro del SVG
   */
  function render(container, opts) {
    const labels = opts.labels === false ? '' :
      `<text class="bm-label" x="100" y="462" text-anchor="middle">Frente</text>
       <text class="bm-label" x="320" y="462" text-anchor="middle">Espalda</text>`;
    container.innerHTML = `<svg class="bodymap-svg" viewBox="0 0 420 470" role="group" aria-label="Figura del cuerpo, frente y espalda" xmlns="http://www.w3.org/2000/svg">
      ${figure('front', 0)}${figure('back', 220)}${labels}
    </svg>`;
    const el = container.firstElementChild;
    paint(el, opts);
    el.addEventListener('click', (e) => {
      const p = e.target.closest('.bm-muscle');
      if (p && opts.onSelect) opts.onSelect(p.dataset.muscle);
    });
    return el;
  }

  function paint(el, opts) {
    el.querySelectorAll('.bm-muscle').forEach((p) => {
      const id = p.dataset.muscle;
      const f = opts.fill(id);
      p.style.setProperty('--bm-color', f.color);
      p.style.setProperty('--bm-alpha', String(f.opacity));
      p.classList.toggle('worked', f.opacity > 0);
      p.classList.toggle('secondary', f.role === 'secondary');
      p.classList.toggle('selected', Boolean(opts.selected && opts.selected.has(id)));
    });
  }

  global.WTBodyMap = { render, paint };
})(window);
