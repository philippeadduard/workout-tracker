'use strict';

/**
 * Figura humana facetada (frente y espalda) con músculos tocables.
 *
 * Estilo: polígonos de líneas rectas, como bloques tallados. Cada músculo grande se divide
 * en secciones (p. ej. el cuádriceps en vasto externo, recto y vasto interno), todas con el
 * mismo data-muscle.
 *
 * Pose en X: brazos y piernas se dibujan rectos en su propio marco y luego se rotan desde
 * el hombro o la cadera. Solo se define el lado izquierdo de la imagen; el derecho se
 * refleja sobre el eje central (x = 120) con el ángulo invertido.
 *
 * Proporciones (~8,3 cabezas): cabeza 6–62, hombros 78, axila 124, cintura 196, cadera 214,
 * entrepierna 240, rodilla 348, tobillo 452, pie 471. Piernas ~50% de la altura,
 * hombros ~3,5 anchos de cabeza, gemelos casi tan largos como el cuádriceps.
 */
(function (global) {
  const FW = 240;          // ancho de cada figura
  const CX = FW / 2;       // eje central
  const ARM_ANGLE = 17;    // apertura de brazos (grados)
  const LEG_ANGLE = 6;     // apertura de piernas (grados)
  const PAD = 16;          // margen entre vistas
  const SHOULDER = [66, 96];
  const HIP = [110, 234];

  const mx = (pts) => pts.map(([x, y]) => [FW - x, y]);
  const pts = (p) => p.map(([x, y]) => `${x},${y}`).join(' ');
  const poly = (p, cls = '', muscle = '') =>
    `<polygon${cls ? ` class="${cls}"` : ''}${muscle ? ` data-muscle="${muscle}"` : ''} points="${pts(p)}"/>`;

  // ------------------------------------------------------------------
  // Cuerpo base (sin músculo asignado)
  // ------------------------------------------------------------------
  const HEAD = [[109, 7], [131, 7], [140, 20], [141, 38], [135, 52], [126, 61], [114, 61], [105, 52], [99, 38], [100, 20]];
  const NECK = [[106, 50], [134, 50], [141, 74], [99, 74]];
  const TORSO = [[78, 78], [100, 66], [140, 66], [162, 78], [166, 104], [160, 124], [163, 140], [152, 172], [144, 196], [147, 214], [145, 236], [120, 246], [95, 236], [93, 214], [96, 196], [88, 172], [77, 140], [80, 124], [74, 104]];

  // Brazo izquierdo en su marco vertical (antes de rotar desde el hombro)
  const ARM_BASE = {
    upper: [[53, 94], [79, 94], [81, 130], [77, 172], [55, 174], [51, 130]],
    fore: [[54, 172], [78, 172], [80, 190], [73, 244], [59, 244], [52, 190]],
    hand: [[58, 246], [73, 246], [77, 256], [76, 272], [70, 282], [61, 283], [55, 273], [53, 257]],
    thumb: [[74, 250], [80, 257], [79, 266], [75, 263]]
  };

  // Pierna izquierda en su marco vertical (antes de rotar desde la cadera)
  const LEG_BASE = {
    thigh: [[78, 222], [120, 234], [119.5, 270], [114, 338], [90, 342], [74, 292], [73, 250]],
    knee: [[91, 338], [113, 338], [116, 349], [111, 359], [94, 359], [88, 349]],
    shin: [[86, 356], [116, 356], [121, 380], [113, 452], [96, 454], [85, 396]],
    foot: [[93, 452], [113, 452], [118, 461], [117, 469], [97, 472], [87, 467], [89, 460]]
  };

  // ------------------------------------------------------------------
  // Músculos (lado izquierdo). Cada entrada: [id, puntos]
  // ------------------------------------------------------------------
  // Deltoide en dos facetas (cabeza anterior/posterior y lateral)
  const DELTOID = [
    ['hombros', [[80, 78], [97, 82], [93, 100], [81, 116], [67, 125], [71, 100]]],
    ['hombros', [[80, 78], [71, 100], [67, 125], [56, 114], [55, 94], [65, 81]]]
  ];
  // Brazo (marco vertical): dos cabezas en el brazo, dos facetas en el antebrazo
  const UPPER_ARM = (id) => [
    [id, [[56, 110], [66, 110], [66, 169], [57, 159], [52, 131]]],
    [id, [[66, 110], [76, 110], [80, 131], [75, 158], [66, 169]]]
  ];
  const FOREARM = [
    ['antebrazos', [[56, 179], [66, 179], [64, 210], [61, 238], [55, 195]]],
    ['antebrazos', [[66, 179], [76, 179], [78, 193], [72, 236], [61, 238], [64, 210]]]
  ];

  const FRONT_TORSO = [
    ['trapecio', [[108, 60], [113, 73], [99, 79], [80, 80], [93, 68]]],
    ...DELTOID,
    // Pectoral: porción clavicular (arriba) y esternal (abajo)
    ['pectoral', [[119.5, 84], [119.5, 102], [97, 104], [79, 108], [77, 105], [84, 91], [100, 84]]],
    ['pectoral', [[119.5, 102], [119.5, 125], [106, 133], [88, 131], [77, 121], [79, 108], [97, 104]]],
    // Serrato/oblicuo superior y oblicuo inferior
    ['oblicuos', [[80, 129], [92, 134], [105, 139], [106, 166], [89, 167], [82, 148]]],
    ['oblicuos', [[89, 167], [106, 166], [106, 207], [99, 213], [94, 197]]],
    // Abdominales: tres pares de bloques y uno inferior en punta
    ['abdominales', [[107.5, 137], [119.5, 137], [119.5, 155], [108, 155]]],
    ['abdominales', [[108, 158], [119.5, 158], [119.5, 176], [108.5, 176]]],
    ['abdominales', [[108.5, 179], [119.5, 179], [119.5, 197], [109, 197]]],
    ['abdominales', [[109, 200], [119.5, 200], [119.5, 232], [113, 224]]]
  ];
  const FRONT_ARM = [...UPPER_ARM('biceps'), ...FOREARM];
  // Muslo teselado: las secciones comparten bordes, como piezas de armadura
  const FRONT_LEG = [
    // Cuádriceps: vasto externo, recto femoral y vasto interno (gota sobre la rodilla)
    ['cuadriceps', [[77, 232], [93, 238], [95, 290], [94, 328], [88, 338], [79, 312], [75, 280], [75, 250]]],
    ['cuadriceps', [[93, 238], [108, 244], [107, 291], [104, 331], [99, 338], [94, 328], [95, 290]]],
    ['cuadriceps', [[107, 291], [113, 297], [116, 306], [113, 334], [106, 340], [104, 331]]],
    // Aductor: largo y fino en la parte alta e interna del muslo
    ['aductores', [[108, 244], [119.5, 241], [119.5, 273], [113, 297], [107, 291]]],
    // Pierna: gemelo externo e interno; la tibia queda al centro
    ['gemelos', [[86, 364], [96, 360], [98, 392], [95, 424], [89, 420], [85, 386]]],
    ['gemelos', [[104, 360], [115, 364], [120, 384], [117, 416], [110, 430], [104, 428], [102, 396]]]
  ];

  const BACK_TORSO = [
    // Dorsal en dos facetas (alta y baja)
    ['dorsales', [[80, 100], [97, 92], [108, 120], [113, 138], [80, 142], [76, 135], [76, 114]]],
    ['dorsales', [[80, 142], [113, 138], [116, 146], [116, 174], [106, 199], [96, 189], [86, 163]]],
    // Trapecio: porción alta y media/baja
    ['trapecio', [[120, 55], [134, 61], [162, 76], [142, 88], [98, 88], [78, 76], [106, 61]], true],
    ['trapecio', [[98, 88], [142, 88], [130, 116], [120, 140], [110, 116]], true],
    ...DELTOID,
    // Lumbares a cada lado de la columna
    ['lumbares', [[108, 179], [119.5, 179], [119.5, 221], [104, 207]]],
    // Glúteo medio (arriba) y mayor
    ['gluteos', [[93, 215], [119.5, 219], [119.5, 232], [90, 236], [89, 227]]],
    ['gluteos', [[90, 236], [119.5, 232], [119.5, 252], [110, 263], [96, 261], [88, 245]]]
  ];
  const BACK_ARM = [...UPPER_ARM('triceps'), ...FOREARM];
  const BACK_LEG = [
    // Isquiotibiales: bíceps femoral (externo) y semitendinoso (interno), teselados
    ['isquios', [[77, 266], [99, 269], [99, 316], [95, 338], [86, 334], [78, 300]]],
    ['isquios', [[99, 269], [118.5, 265], [117, 300], [110, 334], [101, 338], [99, 316]]],
    // Gemelos: dos cabezas largas que terminan en el tendón
    ['gemelos', [[86, 357], [102, 354], [103, 396], [99, 424], [91, 420], [85, 390]]],
    ['gemelos', [[103, 354], [117, 357], [121, 381], [118, 414], [110, 426], [103, 424], [103, 396]]]
  ];

  // ------------------------------------------------------------------
  // Armado de cada vista
  // ------------------------------------------------------------------
  function limb(baseParts, muscles, pivot, angle) {
    const [px, py] = pivot;
    const one = (mirror) => {
      const a = mirror ? -angle : angle;
      const cx = mirror ? FW - px : px;
      const f = mirror ? mx : (p) => p;
      let g = `<g transform="rotate(${a} ${cx} ${py})"><g class="bm-body">`;
      baseParts.forEach((p) => { g += poly(f(p)); });
      g += '</g>';
      muscles.forEach(([id, p]) => { g += poly(f(p), 'bm-muscle', id); });
      return g + '</g>';
    };
    return one(false) + one(true);
  }

  function figure(view, offsetX) {
    const front = view === 'front';
    let out = `<g transform="translate(${offsetX + PAD} 0)">`;
    // Piernas y brazos primero: el torso y los deltoides quedan encima de sus uniones
    out += limb(Object.values(LEG_BASE), front ? FRONT_LEG : BACK_LEG, HIP, LEG_ANGLE);
    out += limb(Object.values(ARM_BASE), front ? FRONT_ARM : BACK_ARM, SHOULDER, ARM_ANGLE);
    out += `<g class="bm-body">${poly(NECK)}${poly(TORSO)}${poly(HEAD)}</g>`;
    for (const [id, p, central] of front ? FRONT_TORSO : BACK_TORSO) {
      out += poly(p, 'bm-muscle', id);
      // Las piezas centrales (el trapecio de espalda) ya son simétricas
      if (!central) out += poly(mx(p), 'bm-muscle', id);
    }
    return out + '</g>';
  }

  /**
   * opts.fill(id) → { color, opacity, role? }   role: 'primary' | 'secondary'
   * opts.selected: Set de ids con contorno
   * opts.onSelect(id)
   * opts.labels: false para ocultar "Frente" y "Espalda"
   */
  function render(container, opts) {
    const labels = opts.labels === false ? '' :
      `<text class="bm-label" x="${PAD + CX}" y="496" text-anchor="middle">Frente</text>
       <text class="bm-label" x="${FW + 2 * PAD + CX}" y="496" text-anchor="middle">Espalda</text>`;
    container.innerHTML = `<svg class="bodymap-svg" viewBox="0 0 ${FW * 2 + 3 * PAD} 504" role="group" aria-label="Figura del cuerpo, frente y espalda" xmlns="http://www.w3.org/2000/svg">
      ${figure('front', 0)}${figure('back', FW + PAD)}${labels}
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
