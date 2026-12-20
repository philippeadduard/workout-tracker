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

  // ---------- Silueta (base del cuerpo) ----------
  const BODY = {
    torso: [[57, 80], [74, 70], [89, 62], [111, 62], [126, 70], [143, 80], [139, 118], [131, 158], [127, 198], [133, 226], [100, 238], [67, 226], [73, 198], [69, 158], [61, 118]],
    upperArm: [[49, 86], [63, 84], [68, 116], [65, 164], [47, 168], [43, 124]],
    forearm: [[45, 164], [63, 164], [62, 196], [53, 244], [39, 244], [36, 200]],
    thigh: [[67, 222], [100, 232], [99.5, 284], [95, 322], [75, 322], [64, 276]],
    shin: [[75, 334], [96, 334], [96, 372], [91, 416], [81, 416], [76, 374]]
  };
  function bodyShapes() {
    const parts = [];
    parts.push(`<ellipse cx="100" cy="34" rx="17" ry="22"/>`);
    parts.push(`<path d="M90 50 L110 50 L112 70 L88 70 Z"/>`);
    parts.push(`<path d="${smoothPath(BODY.torso, 0.35)}"/>`);
    for (const key of ['upperArm', 'forearm', 'thigh', 'shin']) {
      parts.push(`<path d="${smoothPath(BODY[key])}"/>`);
      parts.push(`<path d="${smoothPath(mirror(BODY[key]))}"/>`);
    }
    for (const x of [44, 156]) parts.push(`<ellipse cx="${x}" cy="259" rx="7.5" ry="14"/>`);
    for (const x of [85, 115]) parts.push(`<ellipse cx="${x}" cy="328" rx="10" ry="9"/>`);
    for (const x of [86, 114]) parts.push(`<ellipse cx="${x}" cy="426" rx="10" ry="6"/>`);
    return parts.join('');
  }

  // ---------- Músculos ----------
  // [id, puntos, reflejar, tensión]
  const SHOULDER = [[66, 76], [79, 79], [77, 93], [68, 110], [56, 116], [48, 104], [50, 88], [57, 79]];
  const FOREARM = [[46, 170], [57, 166], [61, 182], [57, 212], [51, 238], [42, 239], [38, 214], [40, 188]];

  const FRONT = [
    ['trapecio', [[91, 60], [94, 70], [80, 77], [68, 76], [78, 69]], true, 0.4],
    ['hombros', SHOULDER, true],
    ['pectoral', [[98.5, 82], [98.5, 124], [88, 131], [74, 127], [66, 115], [69, 98], [80, 84]], true, 0.45],
    ['biceps', [[52, 118], [62, 113], [66, 131], [64, 152], [57, 163], [48, 159], [46, 139]], true],
    ['antebrazos', FOREARM, true],
    ['oblicuos', [[70, 132], [84, 136], [86, 170], [86, 206], [80, 214], [73, 196], [69, 166]], true, 0.4],
    ['cuadriceps', [[70, 228], [86, 234], [95, 240], [96, 272], [92, 306], [84, 317], [76, 313], [70, 290], [66, 256]], true],
    ['aductores', [[97.5, 236], [99.5, 240], [99.5, 276], [96, 290], [94.5, 262]], true, 0.4]
  ];
  [[135, 154], [158, 178], [181, 201]].forEach(([a, b]) => {
    FRONT.push(['abdominales', [[88, a], [98.5, a], [98.5, b], [88.5, b]], true, 0.15]);
  });
  FRONT.push(['abdominales', [[89, 204], [98.5, 204], [98.5, 228], [93, 224]], true, 0.2]);

  const BACK = [
    ['trapecio', [[100, 58], [112, 64], [132, 76], [118, 87], [108, 112], [100, 134], [92, 112], [82, 87], [68, 76], [88, 64]], false, 0.3],
    ['hombros', SHOULDER, true],
    ['dorsales', [[72, 96], [83, 91], [94, 118], [98, 140], [96, 168], [86, 183], [77, 170], [69, 138], [66, 110]], true],
    ['triceps', [[48, 112], [60, 108], [66, 124], [64, 154], [56, 165], [46, 158], [44, 136]], true],
    ['antebrazos', FOREARM, true],
    ['lumbares', [[88, 170], [112, 170], [116, 198], [100, 212], [84, 198]], false, 0.35],
    ['gluteos', [[72, 214], [98.5, 216], [99, 250], [90, 263], [76, 259], [68, 240]], true],
    ['isquios', [[68, 266], [84, 270], [97, 268], [95, 300], [88, 321], [78, 321], [70, 300]], true],
    ['gemelos', [[76, 338], [94, 338], [98, 360], [92, 392], [82, 394], [76, 368]], true]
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
      `<text class="bm-label" x="100" y="456" text-anchor="middle">Frente</text>
       <text class="bm-label" x="320" y="456" text-anchor="middle">Espalda</text>`;
    container.innerHTML = `<svg class="bodymap-svg" viewBox="0 0 420 466" role="group" aria-label="Figura del cuerpo, frente y espalda" xmlns="http://www.w3.org/2000/svg">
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
