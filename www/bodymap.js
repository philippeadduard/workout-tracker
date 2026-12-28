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
  const ARM_ANGLE = 11;    // apertura del brazo desde el hombro (grados)
  const FORE_ANGLE = -7;   // el antebrazo cae un poco hacia el cuerpo (codo relajado)
  const LEG_ANGLE = 4.5;   // apertura de piernas (grados)
  const PAD = 16;          // margen entre vistas
  const H = 540;           // alto del lienzo
  const FLOOR = 498;       // altura de los pies, donde va la plataforma
  const BEAM = '<defs><radialGradient id="bmBeam" cx="0.5" cy="1" r="1" gradientTransform="translate(0.25 0) scale(0.5 1)"><stop offset="0" stop-color="currentColor" stop-opacity="0.42"/><stop offset="0.6" stop-color="currentColor" stop-opacity="0.12"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs>';
  const SHOULDER = [66, 96];
  const ELBOW = [66, 173];
  const HIP = [110, 234];

  const mx = (pts) => pts.map(([x, y]) => [FW - x, y]);
  const pts = (p) => p.map(([x, y]) => `${x},${y}`).join(' ');
  const poly = (p, cls = '', muscle = '') =>
    `<polygon${cls ? ` class="${cls}"` : ''}${muscle ? ` data-muscle="${muscle}"` : ''} points="${pts(p)}"/>`;

  // Las piernas se dibujan con la rodilla en y≈348 y luego se alargan: muslo y pierna
  // crecen ~16 % por debajo de la unión con el glúteo, el pie se desplaza entero.
  const K = 1.16;
  const legY = (y) => (y <= 260 ? y : y <= 452 ? 260 + (y - 260) * K : 260 + 192 * K + (y - 452));
  const L = (p) => p.map(([x, y]) => [x, Math.round(legY(y) * 10) / 10]);

  // ------------------------------------------------------------------
  // Cuerpo base (sin músculo asignado)
  // ------------------------------------------------------------------
  const HEAD = [[109, 7], [131, 7], [140, 20], [141, 38], [135, 52], [126, 61], [114, 61], [105, 52], [99, 38], [100, 20]];
  const NECK = [[106, 50], [134, 50], [141, 74], [99, 74]];
  // La cadera baja en V (línea inguinal) y el muslo arranca justo debajo, sin escalón
  const TORSO = [[78, 78], [100, 66], [140, 66], [162, 78], [166, 104], [160, 124], [163, 140], [152, 172], [144, 196], [150, 212], [154, 224], [120, 256], [86, 224], [90, 212], [96, 196], [88, 172], [77, 140], [80, 124], [74, 104]];

  // Brazo izquierdo en su marco vertical: el brazo gira desde el hombro y el antebrazo
  // (con la mano) gira además desde el codo.
  // Brazos un 15 % más delgados: se dibujan con el ancho original y se estrechan
  // hacia el eje del brazo (x = 66)
  const ARM_K = 0.85;
  const A = (p) => p.map(([x, y]) => [Math.round((66 + (x - 66) * ARM_K) * 10) / 10, y]);

  // Contorno del brazo con más vértices: curva del bíceps/tríceps y codo más fino
  const UPPER_BASE = [[[54, 96], [66, 92], [78, 96], [81.5, 116], [81.2, 136], [78.6, 156], [76.6, 174], [66, 178], [55.6, 174], [52.2, 154], [51, 132], [52, 110]]].map(A);
  const FORE_BASE = [
    // Antebrazo: ancho bajo el codo (braquiorradial) y afinándose hacia la muñeca
    [[54.5, 168], [66, 166], [77.5, 168], [80.6, 184], [79.6, 200], [75.6, 232], [73.6, 251], [58.4, 251], [55.4, 232], [52, 198], [52.6, 182]],
    // Mano relajada, dedos juntos y el pulgar pegado
    [[58, 249], [74, 249], [79, 257], [81, 267], [77.5, 271], [78, 280], [73, 289], [64, 292], [57, 284], [55, 266]]
  ].map(A);

  // Pierna izquierda en su marco vertical (antes de alargar y rotar desde la cadera)
  const LEG_BASE = [
    [[88.5, 215], [120, 252], [119.5, 272], [114, 338], [90, 342], [75, 292], [76, 250]],
    [[91, 336], [113, 336], [116, 348], [111, 358], [94, 358], [88, 348]],
    // Pierna: abombada donde están los gemelos y fina desde donde terminan hasta el tobillo
    [[89, 351], [114, 351], [121, 372], [121.5, 388], [118, 410], [112, 425], [110, 452], [99, 454], [96.5, 430], [90, 412], [85.5, 392], [85.5, 372]],
  ].map(L);

  // Pies. De frente: el tobillo angosto se abre hacia los dedos, con el lado del dedo
  // gordo (adentro) más largo. De espalda: el talón redondeado y el antepié asomando a
  // los lados.
  const FOOT_FRONT = [
    [[98.5, 451], [110.5, 451], [114, 458], [121, 465], [125, 472], [123, 479], [106, 481], [90, 479.5], [86, 473.5], [92, 463]]
  ].map(L);
  const FOOT_BACK = [
    [[89, 468], [121, 468], [124, 474], [119, 480], [93, 480], [86, 474]],
    [[98, 451], [111, 451], [114, 461], [115, 471], [112, 478], [104.5, 481], [97, 478], [94, 471], [95, 461]]
  ].map(L);
  // Relieve del pie: solo la almohadilla del talón, de espalda
  const FOOT_BACK_FACET = [
    [[99, 468], [110, 468], [112, 474], [104.5, 478.5], [97, 474]]
  ].map(L);

  // ------------------------------------------------------------------
  // Músculos (lado izquierdo). Cada entrada: [id, puntos]
  // ------------------------------------------------------------------
  // Deltoide: la faceta interna es la cabeza frontal (de frente) o la posterior (de
  // espalda); la faceta externa es la cabeza lateral y se ve en las dos vistas.
  // De frente la cabeza frontal es más angosta para dejar ver el pectoral; de espalda la
  // posterior llega hasta el trapecio y el dorsal, sin hueco entre los tres.
  const DELT_INNER = [[80, 78], [92.5, 81], [88, 98], [79, 114], [68, 124], [71, 100]];
  const DELT_REAR = [[80, 78], [98, 88], [99.8, 92], [93, 101], [81, 116], [68, 124], [71, 100]];
  const DELT_OUTER = [[80, 78], [71, 100], [68, 124], [57, 115], [55, 94], [65, 81]];

  // Brazo (marco vertical). Bíceps: cabeza corta y larga. Tríceps: cabeza lateral
  // (afuera), larga (adentro) y medial abajo, las tres convergiendo en el codo.
  const BICEPS = [
    // Cabeza larga (afuera) y corta (adentro) en huso, que convergen en el tendón del codo
    ['biceps', [[53.5, 111], [65, 107.5], [66, 150], [64, 166], [58, 157], [52.5, 132]]],
    ['biceps', [[65, 107.5], [76.5, 110.5], [80, 131], [75, 155], [67, 167], [66, 150]]]
  ].map(([id, p]) => [id, A(p)]);
  const TRICEPS = [
    ['triceps', [[53, 107], [65, 105.5], [64, 128], [59.5, 150], [54.5, 141], [51.5, 126]]],
    ['triceps', [[65, 105.5], [77, 107.5], [80.5, 130], [77.5, 151], [70.5, 160], [66.5, 139], [64, 128]]],
    ['triceps', [[59.5, 150], [64, 128], [66.5, 139], [70.5, 160], [65.5, 172], [57.5, 162]]]
  ].map(([id, p]) => [id, A(p)]);
  const FOREARM = [
    ['antebrazos', [[55.2, 178], [66, 176], [64.5, 212], [61, 246], [56.6, 226], [53.2, 196]]],
    ['antebrazos', [[66, 176], [77, 178], [79.4, 192], [78.6, 204], [74.6, 234], [71.6, 246], [61, 246], [64.5, 212]]]
  ].map(([id, p]) => [id, A(p)]);

  const FRONT_TORSO = [
    // Trapecio superior: la pendiente del cuello al hombro, pegada al contorno
    ['trapecio', [[79, 77.5], [100, 66], [103.6, 60.5], [106.5, 66.5], [107.5, 73], [97, 78], [85, 80]]],
    // Pectoral en abanico: tres haces (clavicular, esternal y bajo) que convergen en la
    // axila bajo el deltoide, como los vastos convergen en la rodilla
    ['pectoral', [[99, 83], [119.5, 83], [119.5, 99], [98, 103], [74, 108], [78.5, 90]]],
    ['pectoral', [[119.5, 99], [119.5, 116], [103, 121], [86, 118], [74, 108], [98, 103]]],
    ['pectoral', [[119.5, 116], [119.5, 126], [107, 133.5], [94, 132.5], [80, 124], [74, 108], [86, 118], [103, 121]]],
    // Oblicuo en tres haces largos, teselados como el cuádriceps: uno pegado al contorno
    // que nace bajo el pectoral y se afina en la cintura, uno central que baja hasta la
    // cadera y uno junto al abdomen; los dos últimos convergen en la línea inguinal
    ['oblicuos', [[79.8, 125.5], [88, 129.5], [90, 150], [94, 172], [96.4, 197], [87.2, 168.5], [84.2, 160], [80.4, 149.5], [78, 137]]],
    ['oblicuos', [[88, 129.5], [100.5, 133.5], [101.5, 160], [103.5, 186], [105.5, 212], [107.5, 237.5], [104, 237], [88.5, 223.5], [91.2, 211], [96.4, 197], [94, 172], [90, 150]]],
    ['oblicuos', [[100.5, 133.5], [106.5, 135.5], [106.5, 166.5], [107.5, 206], [111, 238], [107.5, 237.5], [105.5, 212], [103.5, 186], [101.5, 160]]],
    // Recto abdominal: el bloque alto sigue el borde inferior del pectoral y es el más
    // ancho; los bloques se estrechan hacia abajo y el último es una sola pieza larga
    ['abdominales', [[106.5, 135.5], [119.5, 128.5], [119.5, 154], [107.5, 155]]],
    ['abdominales', [[108, 158], [119.5, 158], [119.5, 176], [108.5, 176]]],
    ['abdominales', [[108.5, 179], [119.5, 179], [119.5, 197], [109, 197]]],
    ['abdominales', [[109.5, 200], [130.5, 200], [129.5, 213], [128.5, 236], [125.5, 241], [114.5, 241], [111.5, 236], [110.5, 213]], true],
    // Deltoides al final: cubren el borde del pectoral
    ['deltFront', DELT_INNER],
    ['deltLateral', DELT_OUTER]
  ];

  // Muslo teselado. Los tres vastos y el recto convergen sobre la rótula; el aductor es
  // una franja larga y fina por todo el borde interno, de la ingle a la rodilla.
  const FRONT_LEG = [
    // Vasto externo
    ['cuadriceps', [[85, 224.5], [93, 234], [94, 290], [97, 333], [92, 339], [84, 325], [77, 288], [77, 252]]],
    // Recto femoral
    ['cuadriceps', [[93, 234], [107, 246], [107, 290], [104, 314], [100, 335], [97, 333], [94, 290]]],
    // Vasto interno: gota corta justo encima de la rodilla
    ['cuadriceps', [[104, 314], [109, 308], [112.5, 322], [113.5, 333], [107, 342], [100, 335]]],
    // Aductores: de la ingle hasta la rodilla, afinándose hacia abajo
    ['aductores', [[107, 246], [119.5, 257], [119.5, 272], [117.5, 298], [116, 320], [114.5, 333], [113.5, 333], [112.5, 322], [109, 308], [107, 290]]]
  ].map(([id, p]) => [id, L(p)]);
  // Rótula y tibial anterior: solo relieve, no se tocan
  const FRONT_KNEE = [
    [[93, 339], [100, 335], [107, 342], [110, 349], [104, 357], [96, 357], [90, 349]],
    [[91, 364], [100, 361], [101, 404], [100, 432], [97.5, 432], [90, 392]]
  ].map(L);

  const BACK_TORSO = [
    // Dorsal en dos facetas. El borde interno sigue exacto el rombo del trapecio y,
    // más abajo, la columna de los lumbares: las piezas encajan sin huecos.
    ['dorsales', [[80, 100], [99.8, 92], [106, 106], [109.4, 121], [113.6, 138], [80, 142], [76, 135], [76, 114]]],
    ['dorsales', [[80, 142], [113.6, 138], [115.5, 146], [112.5, 166], [106, 190], [104.5, 204], [99, 202], [95, 188], [86, 163]]],
    ['deltRear', DELT_REAR],
    ['deltLateral', DELT_OUTER],
    // Trapecio en una sola pieza (alto, medio e inferior en rombo hasta media espalda),
    // encima de los deltoides para que se vea entero al seleccionarlo
    ['trapecio', [[120, 55], [134, 61], [162, 76], [142, 88], [134, 106], [124.5, 146], [120, 156], [115.5, 146], [106, 106], [98, 88], [78, 76], [106, 61]], true],
    // Lumbares (erectores de la columna): una columna larga junto a la columna vertebral
    // que nace bajo el trapecio y otra externa que se afina hacia arriba
    ['lumbares', [[115.5, 147], [119.5, 156.5], [119.5, 213], [113.5, 210], [112, 198], [112.5, 168]]],
    ['lumbares', [[112.5, 166.5], [112, 198], [113.5, 210], [107.5, 206], [104.5, 204], [106, 190]]],
    // Glúteo medio (arriba, hacia la cadera) y glúteo mayor, que llena el ancho de la cadera
    ['gluteos', [[91, 211], [107.5, 206], [119.5, 214], [119.5, 225], [101, 228], [88, 223]]],
    ['gluteos', [[88, 225.5], [101, 230], [119.5, 227], [119.5, 259], [113, 266.5], [103, 268.5], [94, 265], [87, 255], [85.5, 237]]]
  ];
  const BACK_LEG = [
    // Isquiotibiales teselados como el cuádriceps: bíceps femoral afuera, semitendinoso
    // al centro y semimembranoso como gota baja por dentro; convergen a los lados de la
    // rodilla. Arrancan bajo el pliegue del glúteo, que los tapa arriba.
    ['isquios', [[87.5, 218], [93, 236], [95, 290], [96, 330], [91, 338], [84, 326], [77.5, 292], [76.6, 252], [81.5, 236]]],
    ['isquios', [[93, 236], [107, 244], [106, 290], [103, 318], [100, 336], [96, 330], [95, 290]]],
    ['isquios', [[106, 290], [111, 300], [113.5, 322], [112, 334], [106, 341], [100, 336], [103, 318]]],
    // Aductor mayor: franja interna, la misma que se ve de frente
    ['aductores', [[107, 244], [118.5, 246], [118, 280], [116, 300], [114.2, 318], [113.5, 322], [111, 300], [106, 290]]],
    // Gemelos: cabeza externa (más corta) e interna (más baja), con forma de rombo
    ['gemelos', [[88.6, 357.5], [101, 355.5], [101.5, 390], [97.5, 413], [90.8, 410], [86.3, 392], [86.3, 372]]],
    ['gemelos', [[102.5, 355.5], [115.2, 357], [120.3, 372], [120.7, 388], [117.3, 409], [111.5, 422.5], [104, 414], [102, 390]]]
].map(([id, p]) => [id, L(p)]);

  // ------------------------------------------------------------------
  // Armado de cada vista
  // ------------------------------------------------------------------
  function side(mirror, pivot, angle, inner) {
    const a = mirror ? -angle : angle;
    const cx = mirror ? FW - pivot[0] : pivot[0];
    return `<g transform="rotate(${a} ${cx} ${pivot[1]})">${inner(mirror ? mx : (p) => p)}</g>`;
  }
  const bodyPolys = (list, f, cls = 'bm-body') => `<g class="${cls}">${list.map((p) => poly(f(p))).join('')}</g>`;
  const musclePolys = (list, f) => list.map(([id, p]) => poly(f(p), 'bm-muscle', id)).join('');

  function legs(front, outline = false) {
    const base = LEG_BASE.concat(front ? FOOT_FRONT : FOOT_BACK);
    const one = (mirror) => side(mirror, HIP, LEG_ANGLE, (f) => outline ? bodyPolys(base, f, 'bm-outline') :
      bodyPolys(base, f) +
      bodyPolys(front ? FRONT_KNEE : FOOT_BACK_FACET, f, 'bm-facet') +
      musclePolys(front ? FRONT_LEG : BACK_LEG, f));
    return one(false) + one(true);
  }

  function arms(front, outline = false) {
    const upperMuscles = front ? BICEPS : TRICEPS;
    const one = (mirror) => side(mirror, SHOULDER, ARM_ANGLE, (f) => {
      if (outline) {
        return side(mirror, ELBOW, FORE_ANGLE, (g) => bodyPolys(FORE_BASE, g, 'bm-outline')) + bodyPolys(UPPER_BASE, f, 'bm-outline');
      }
      // Antebrazo primero: el brazo tapa la unión del codo
      const fore = side(mirror, ELBOW, FORE_ANGLE, (g) => bodyPolys(FORE_BASE, g) + musclePolys(FOREARM, g));
      return fore + bodyPolys(UPPER_BASE, f) + musclePolys(upperMuscles, f);
    });
    return one(false) + one(true);
  }

  /** Plataforma de luz bajo los pies, del color del rango: solo en la figura de Progreso. */
  const stage = () => `<path class="bm-beam" d="M${CX - 104} ${FLOOR}a104 330 0 0 1 208 0z" fill="url(#bmBeam)"/>
    <ellipse class="bm-pad" cx="${CX}" cy="${FLOOR}" rx="94" ry="15"/>
    <ellipse class="bm-ring" cx="${CX}" cy="${FLOOR}" rx="94" ry="15"/>
    <ellipse class="bm-ring in" cx="${CX}" cy="${FLOOR}" rx="70" ry="10"/>`;

  function figure(view, offsetX, staged) {
    const front = view === 'front';
    let out = `<g transform="translate(${offsetX + PAD} 0)">${staged ? stage() : ''}`;
    // Contorno de la silueta: la misma figura con un trazo ancho, debajo de todo; las
    // piezas de encima tapan las uniones internas y solo queda el borde exterior
    out += `<g class="bm-silhouette">${legs(front, true)}${arms(front, true)}<g class="bm-outline">${poly(NECK)}${poly(TORSO)}${poly(HEAD)}</g></g>`;
    // Piernas y brazos primero: el torso y los deltoides quedan encima de sus uniones
    out += legs(front);
    out += arms(front);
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
      `<text class="bm-label" x="${PAD + CX}" y="${H - 8}" text-anchor="middle">Frente</text>
       <text class="bm-label" x="${FW + 2 * PAD + CX}" y="${H - 8}" text-anchor="middle">Espalda</text>`;
    container.innerHTML = `<svg class="bodymap-svg" viewBox="0 0 ${FW * 2 + 3 * PAD} ${H}" role="group" aria-label="Figura del cuerpo, frente y espalda" xmlns="http://www.w3.org/2000/svg">
      ${opts.stage ? BEAM : ''}${figure('front', 0, opts.stage)}${figure('back', FW + PAD, opts.stage)}${labels}
    </svg>`;
    const el = container.firstElementChild;
    paint(el, opts);
    el.addEventListener('click', (e) => {
      const p = e.target.closest('.bm-muscle');
      if (p && opts.onSelect) opts.onSelect(p.dataset.muscle);
    });
    return el;
  }

  /** Cada músculo suelto: la parte del cuerpo que lo rodea y sus piezas. */
  const both = (list) => list.flatMap(([id, p, central]) => central ? [[id, p]] : [[id, p], [id, mx(p)]]);
  const BUST = [NECK, TORSO.flatMap(([x, y]) => y > 224 ? [[137, 241], [103, 241]] : [[x, y]])];   // cadera recta, sin punta
  // Mismos giros que en la figura, para que el brazo y la pierna caigan igual
  const spin = ([cx, cy], deg) => (p) => {
    const a = deg * Math.PI / 180;
    return p.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
  };
  const upper = spin(SHOULDER, ARM_ANGLE);
  const fore = (p) => upper(spin(ELBOW, FORE_ANGLE)(p));
  const leg = spin(HIP, LEG_ANGLE);
  const turn = (list, f) => list.map(([id, p]) => [id, f(p)]);
  // Del hombro a la mano y de la cadera al pie
  const arm = (cap) => FORE_BASE.map(fore).concat(UPPER_BASE.map(upper), [cap, DELT_OUTER]);
  const glute = BACK_TORSO.filter(([id]) => id === 'gluteos');
  const PARTS = {
    armFront: [arm(DELT_INNER), turn(BICEPS, upper).concat(turn(FOREARM, fore))],
    armBack: [arm(DELT_REAR), turn(TRICEPS, upper)],
    legFront: [LEG_BASE.concat(FOOT_FRONT).map(leg), turn(FRONT_LEG, leg)],
    legBack: [LEG_BASE.concat(FOOT_BACK).map(leg).concat(glute.map(([, p]) => p)), turn(BACK_LEG, leg).concat(glute)],
    front: [BUST, both(FRONT_TORSO)],
    back: [BUST, both(BACK_TORSO)]
  };
  const PART_OF = {
    biceps: 'armFront', antebrazos: 'armFront', triceps: 'armBack',
    cuadriceps: 'legFront', aductores: 'legFront', isquios: 'legBack', gemelos: 'legBack', gluteos: 'legBack',
    deltRear: 'back', dorsales: 'back', trapecio: 'back', lumbares: 'back'
  };

  /** Solo la parte del cuerpo del músculo principal, sin ningún otro músculo. */
  function renderPart(container, ids, color) {
    const [base, muscles] = PARTS[PART_OF[ids[0]] || 'front'];
    const lit = muscles.filter(([id]) => ids.includes(id));
    const all = base.concat(lit.map(([, p]) => p)).flat();
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    const x = Math.min(...xs) - 3;
    const y = Math.min(...ys) - 3;
    container.innerHTML = `<svg class="bodymap-svg" viewBox="${x} ${y} ${Math.max(...xs) + 3 - x} ${Math.max(...ys) + 3 - y}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${
      bodyPolys(base, (p) => p, 'bm-outline')}${bodyPolys(base, (p) => p)}${musclePolys(lit, (p) => p)}</svg>`;
    paint(container.firstElementChild, { fill: () => ({ color, opacity: 1 }) });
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

  global.WTBodyMap = { render, renderPart, paint };
})(window);
