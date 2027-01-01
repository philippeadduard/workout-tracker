'use strict';

/**
 * Figura humana facetada (frente y espalda) con músculos tocables.
 *
 * Estilo: polígonos de líneas rectas, como bloques tallados. Cada músculo grande se divide
 * en secciones (p. ej. el cuádriceps en vasto externo, recto y vasto interno), todas con el
 * mismo data-muscle.
 *
 * Hay dos cuerpos, hombre y mujer, con las mismas piezas: `build(female)` los arma y se usa el
 * que diga el sexo del perfil. Las medidas de aquí abajo son las del hombre.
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
  const FORE_ANGLE = -7;   // el antebrazo cae un poco hacia el cuerpo (codo relajado)
  const PAD = 16;          // margen entre vistas
  const H = 540;           // alto del lienzo
  const FLOOR = 498;       // altura de los pies, donde va la plataforma
  const BEAM = '<defs><radialGradient id="bmBeam" cx="0.5" cy="1" r="1" gradientTransform="translate(0.25 0) scale(0.5 1)"><stop offset="0" stop-color="currentColor" stop-opacity="0.42"/><stop offset="0.6" stop-color="currentColor" stop-opacity="0.12"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs>';
  const mx = (pts) => pts.map(([x, y]) => [FW - x, y]);
  const pts = (p) => p.map(([x, y]) => `${x},${y}`).join(' ');
  const poly = (p, cls = '', muscle = '') =>
    `<polygon${cls ? ` class="${cls}"` : ''}${muscle ? ` data-muscle="${muscle}"` : ''} points="${pts(p)}"/>`;
  const bodyPolys = (list, f, cls = 'bm-body') => `<g class="${cls}">${list.map((p) => poly(f(p))).join('')}</g>`;
  const allPolys = (list, f) => list.map(([id, p]) => poly(f(p), 'bm-muscle', id)).join('');

  // ------------------------------------------------------------------
  // Mujer: las mismas piezas del hombre con otras proporciones. Cada tabla dice, por altura,
  // cuánto se angosta o ensancha el cuerpo respecto de su eje; así todo sigue encajando.
  // Lo que es distinto de verdad (cabeza, pelo, pecho con su trapecio, contorno) se dibuja aparte en `F`.
  // ------------------------------------------------------------------
  const table = (rows) => (y) => {
    if (y <= rows[0][0]) return rows[0][1];
    for (let i = 1; i < rows.length; i += 1) {
      const [y1, v1] = rows[i];
      const [y0, v0] = rows[i - 1];
      if (y <= y1) return v0 + (v1 - v0) * (y - y0) / (y1 - y0);
    }
    return rows[rows.length - 1][1];
  };
  const r1 = (n) => Math.round(n * 10) / 10;
  const TORSO_W = table([[50, 0.84], [66, 0.81], [78, 0.783], [100, 0.768], [116, 0.762], [130, 0.776], [150, 0.815], [170, 0.83], [186, 0.83], [200, 0.87], [212, 0.94], [224, 0.99], [245, 0.99], [270, 0.95]]);
  const TORSO_Y = table([[0, 0], [124, 123], [156, 151], [200, 187], [212, 199], [224, 213.5], [240, 231], [250, 240.5], [270, 257]]);
  const LEG_W = table([[214, 0.98], [254, 0.97], [292, 0.94], [325, 0.89], [342, 0.85], [358, 0.83], [381, 0.83], [408, 0.81], [432, 0.78], [453, 0.76], [490, 0.8]]);
  const LEG_C = table([[214, 118], [260, 118], [300, 113], [342, 104], [490, 104]]);
  const LEG_UP = table([[290, 8], [360, 7], [453, 0]]);
  const F = {
    head: [[111.5, 9], [128.5, 9], [136, 19], [137.5, 34], [133.5, 47], [125, 59.5], [120, 62], [115, 59.5], [106.5, 47], [102.5, 34], [104, 19]],
    neck: [[110, 48], [130, 48], [131, 62], [135, 74], [105, 74], [109, 62]],
    torso: [[105.8, 67], [96.4, 72.6], [88, 76.5], [85.6, 96], [82.4, 107], [81.4, 118], [84.6, 126], [84.4, 132], [87, 144.4], [89.6, 157], [93.2, 167], [95.4, 177], [95, 187], [90.6, 199], [85.4, 212.6], [120, 240], [154.6, 212.6], [149.4, 199], [145, 187], [144.6, 177], [146.8, 167], [150.4, 157], [153, 144.4], [155.6, 132], [155.4, 126], [158.6, 118], [157.6, 107], [154.4, 96], [152, 76.5], [143.6, 72.6], [134.2, 67]],
    torsoBack: [[105, 62.5], [95.5, 69.8], [87.6, 75.5], [86, 102], [87.6, 120], [83.4, 132], [85.4, 140], [89.8, 157], [95.4, 173.6], [97, 182], [95.4, 190], [91, 199], [84.4, 213], [82.8, 220], [120, 247], [157.2, 220], [155.6, 213], [149, 199], [144.6, 190], [143, 182], [144.6, 173.6], [150.2, 157], [154.6, 140], [156.6, 132], [152.4, 120], [154, 102], [152.4, 75.5], [144.5, 69.8], [135, 62.5]],
    chest: [['trapecio', [[88.6, 79], [97.4, 74.4], [105.4, 69.6], [107.8, 63.6], [110.6, 73], [106.6, 79.4]]], ['pectoral', [[100, 83], [119.5, 92], [119.5, 100.5], [108, 96.5], [95.4, 98], [90, 92]]], ['pectoral', [[87.6, 103], [95.4, 98], [108, 96.5], [119.5, 100.5], [119.5, 113.5], [111, 120.8], [102, 123], [93.8, 120.4], [88.6, 112.8]]], ['pectoral', [[87.6, 103], [84.2, 109.6], [83.6, 118.2], [87.2, 126.2], [94.8, 131.4], [104.8, 131.4], [113.2, 127.2], [118.4, 120.4], [119.5, 113.5], [111, 120.8], [102, 123], [93.8, 120.4], [88.6, 112.8]]]],
    hairFront: [[[110, 3.5], [130, 3.5], [139.5, 14], [141, 32], [137.5, 46], [133.5, 53], [131.5, 46], [108.5, 46], [106.5, 53], [102.5, 46], [99, 32], [100.5, 14]]],
    faceFront: [[[115, 3.5], [110, 3.5], [100.5, 14], [99, 32], [102.5, 46], [106.5, 53], [105.6, 38], [107.5, 25], [115.5, 14]], [[115, 3.5], [130, 3.5], [139.5, 14], [141, 32], [137.5, 46], [133.5, 53], [134.6, 38], [132.5, 27], [125, 20.5], [115.5, 14]]],
    hairBack: [[[110, 3.5], [130, 3.5], [139.5, 14], [141, 34], [136.5, 48], [127, 54.5], [120, 56.5], [113, 54.5], [103.5, 48], [99, 34], [100.5, 14]], [[115, 27], [125, 27], [130, 43], [130.5, 62], [127, 84], [121, 104], [116.5, 90], [111.5, 73], [110, 50]]],
    hairLines: [[[110, 3.5], [100.5, 14], [99, 34], [115, 24], [117, 20]], [[130, 3.5], [139.5, 14], [141, 34], [125, 24], [123, 20]], [[114, 20], [126, 20], [126.5, 28], [113.5, 28]], [[120, 28], [125, 28], [130, 43], [130.5, 62], [127, 84], [121, 104], [122.5, 78], [121.5, 52]]]
  };

  /**
   * Tendón: una cinta que sigue `path` ([x, y, ancho]) partida en `n` fibras a lo largo.
   * Se ensancha donde nace del músculo y se angosta hacia el hueso.
   */
  function cord(id, path, n = 2) {
    const rails = Array.from({ length: n + 1 }, () => []);
    path.forEach(([x, y, w], i) => {
      const [ax, ay] = path[Math.max(0, i - 1)];
      const [bx, by] = path[Math.min(path.length - 1, i + 1)];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      rails.forEach((rail, k) => {
        const o = w * (k / n - 0.5);
        rail.push([r1(x - (by - ay) / len * o), r1(y + (bx - ax) / len * o)]);
      });
    });
    return rails.slice(1).map((rail, k) => [id, rails[k].concat([...rail].reverse())]);
  }

  /** Arma un cuerpo completo: las dos vistas y las partes sueltas. */
  function build(female) {
    // Torso y pierna según el cuerpo; en el hombre quedan tal cual
    const T = (p) => (female ? p.map(([x, y]) => [r1(CX + (x - CX) * TORSO_W(y)), r1(TORSO_Y(y))]) : p);
    const TT = (list) => list.map(([id, p, central]) => [id, p ? T(p) : DELTS()[id], central]);
    const DELTS = () => ({ deltRear: DELT_REAR, deltLateral: DELT_OUTER });
    const G = (p) => (female ? p.map(([x, y]) => [r1(LEG_C(y) + (x - LEG_C(y)) * LEG_W(y)), y]) : p);
    const SHOULDER = [female ? 78.4 : 66, 96];
    const ELBOW = [SHOULDER[0], 173];
    const HIP = [110, 234];
    const ARM_ANGLE = female ? 11.5 : 11;
    const LEG_ANGLE = female ? 3.2 : 4.5;

    // Las piernas se dibujan con la rodilla en y≈348 y luego se alargan: muslo y pierna
    // crecen ~16 % por debajo de la unión con el glúteo, el pie se desplaza entero.
    const K = 1.16;
    const legY = (y) => (y <= 260 ? y : y <= 452 ? 260 + (y - 260) * K : 260 + 192 * K + (y - 452));
    const L = (p) => G(p).map(([x, y]) => [x, r1(legY(y) - (female ? LEG_UP(y) : 0))]);

    // ------------------------------------------------------------------
    // Cuerpo base (sin músculo asignado)
    // ------------------------------------------------------------------
    const HEAD = female ? F.head : [[109, 7], [131, 7], [140, 20], [141, 38], [135, 52], [126, 61], [114, 61], [105, 52], [99, 38], [100, 20]];
    const NECK = female ? F.neck : [[106, 50], [134, 50], [141, 74], [99, 74]];
    // La cadera baja en V (línea inguinal) y el muslo arranca justo debajo, sin escalón
    const TORSO = female ? F.torso : [[99.6, 64], [88, 70.6], [77, 77], [74, 104], [77.6, 122], [75.6, 134], [84, 166], [91.4, 186.4], [92, 197.4], [85, 222.2], [120, 249.6], [155, 222.2], [148, 197.4], [148.6, 186.4], [156, 166], [164.4, 134], [162.4, 122], [166, 104], [163, 77], [152, 70.6], [140.4, 64]];

    const TORSO_BACK = female ? F.torsoBack : [[99.6, 63.4], [77.4, 74.6], [74, 104], [80, 124], [77, 140], [88, 172], [96, 196], [90, 212], [82.8, 228], [120, 256], [157.2, 228], [150, 212], [144, 196], [152, 172], [163, 140], [160, 124], [166, 104], [162.6, 74.6], [140.4, 63.4]];
    // Piel del hombro: rodea al deltoides y sigue la línea del brazo
    const CAP = T([[88, female ? 77 : 72.8], [79.4, female ? 76.2 : 75.5], [62.6, 76.5], [50.2, 92.8], [51.4, 110], [48, 116.5], [66.8, 131], [82, 116], [92, 84]]);

    // Brazo izquierdo en su marco vertical: el brazo gira desde el hombro y el antebrazo
    // (con la mano) gira además desde el codo.
    // Brazos un 15 % más delgados: se dibujan con el ancho original y se estrechan
    // hacia el eje del brazo (x = 66)
    const ARM_K = female ? 0.595 : 0.85;
    const A = (p) => p.map(([x, y]) => [r1(SHOULDER[0] + (x - 66) * ARM_K), y]);

    // Contorno del brazo con más vértices: curva del bíceps/tríceps y codo más fino
    const UPPER_BASE = [[[54, 96], [66, 92], [78, 96], [81.4, 110], [86.2, 133], [81.8, 153], [76.6, 174], [66, 178], [54.4, 178], [51.8, 158], [46.8, 137], [46.6, 126], [52.6, 112]]].map(A);
    const FORE_BASE = [
      // Antebrazo: ancho bajo el codo (braquiorradial) y afinándose hacia la muñeca
      [[55.4, 166], [66, 164], [77.8, 166], [81.8, 185], [80.6, 201], [76.4, 231], [73.6, 251], [58.4, 251], [54.6, 231], [50.8, 201], [50.8, 184]],
      // Mano relajada, dedos juntos y el pulgar pegado
      [[58, 249], [74, 249], [79, 257], [81, 267], [77.5, 271], [78, 280], [73, 289], [64, 292], [57, 284], [55, 266]]
    ].map(A);

    // Pierna izquierda en su marco vertical (antes de alargar y rotar desde la cadera)
    const LEG_BASE = [
      [[92, 214], [120, 244], [119.5, 272], [114, 338], [90, 342], [82, 325], [75.6, 292], [75.4, 254], ...(female ? [[79.4, 238], [83.4, 222]] : [[81.8, 232], [84.6, 223.4]])],
      [[91.5, 330], [114.4, 330], [113.8, 348], [113.5, 360], [89, 360], [89, 348]],
      // Pierna: abombada donde están los gemelos y fina desde donde terminan hasta el tobillo
      [[90, 349], [113.4, 349], [117, 358], [121.4, 381], [119, 406], [111.4, 432], [109.4, 453], [99.2, 453], [96.4, 433], [87.6, 412], [84.4, 384], [87.4, 358]],
    ].map(L);

    // Pies. De frente: el tobillo angosto se abre hacia los dedos, con el lado del dedo
    // gordo (adentro) más largo. De espalda: el talón redondeado y el antepié asomando a
    // los lados.
    const FOOT_FRONT = [
      [[99, 449], [109.8, 449], [111.6, 458], [115.4, 467], [118.4, 476], [116.6, 481], [109, 483.5], [92, 483], [84.6, 480.5], [83.6, 476], [90, 466.5], [96.2, 458]]
    ].map(L);
    const FOOT_BACK = [
      [[99.2, 449], [109.8, 449], [110.8, 460], [114, 469], [114.4, 478], [110, 482.5], [99.6, 482.5], [95, 480.5], [86, 481], [83, 478], [90.6, 470], [97, 460]]
    ].map(L);
    // Relieve del pie: el empeine de frente y el talón de espalda
    const FOOT_FRONT_FACET = [
      [[101, 455], [108, 455], [111.4, 466], [113.4, 475], [102, 471.5], [90.4, 476], [97.4, 464.5]]
    ].map(L);
    const FOOT_BACK_FACET = [
      [[100.6, 461], [108.6, 461], [111.6, 470], [111.8, 477], [108.6, 480], [100.4, 480], [97.4, 477], [98, 469]]
    ].map(L);

    // ------------------------------------------------------------------
    // Músculos (lado izquierdo). Cada entrada: [id, puntos]
    // ------------------------------------------------------------------
    // Deltoide: la faceta interna es la cabeza frontal (de frente) o la posterior (de
    // espalda); la faceta externa es la cabeza lateral y se ve en las dos vistas.
    // De frente la cabeza frontal es más angosta para dejar ver el pectoral; de espalda la
    // posterior llega hasta el trapecio y el dorsal, sin hueco entre los tres.
    const DELT_INNER = T([[80, 78], [92.5, 81], [88, 98], [79, 114], [66.8, 126.4], [71, 100]]);
    const DELT_REAR = T([[80, 78], [98, 88], [99.8, 92], [93, 101], [81, 116], [66.8, 126.4], [71, 100]]);
    const DELT_OUTER = T([[80, 78], [71, 100], [66.8, 126.4], [54.4, 116.6], [52.6, 93.6], [63.6, 79]]);

    // Brazo (marco vertical). Bíceps: cabeza corta y larga. Tríceps: cabeza lateral
    // (afuera), larga (adentro) y medial abajo, las tres convergiendo en el codo.
    const BICEPS = [
      // Cabeza larga (afuera) y corta (adentro) en huso, que convergen en el tendón del codo
      ['biceps', [[57, 112], [63.5, 106], [62, 136], [66, 166.4], [61.4, 166.4], [55, 156.5], [49.8, 137], [49.6, 126.6]]],
      ['biceps', [[63.5, 106], [78, 108], [83.4, 133], [79, 151], [71, 166.4], [66, 166.4], [62, 136]]]
    ].map(([id, p]) => [id, A(p)]);
    const TRICEPS = [
      ['triceps', [[56.6, 111], [64.8, 105.5], [63.7, 128], [58.4, 150], [52.5, 141], [49, 126]]],
      ['triceps', [[64.8, 105.5], [78.9, 107.5], [83, 130], [79.5, 151], [71.3, 160], [66.6, 139], [63.7, 128]]],
      ['triceps', [[58.4, 150], [63.7, 128], [66.6, 139], [71.3, 160], [65.4, 172], [56.1, 162]]]
    ].map(([id, p]) => [id, A(p)]);
    // Codo, de espalda: solo relieve, como la rótula
    const ELBOW_FACET = [[[62.4, 171.5], [70.6, 171.5], [74, 177.5], [70.4, 185.5], [63.2, 185.5], [59, 177.5]]].map(A);
    const FOREARM = [
      // Como los gemelos: dos cabezas largas que terminan en punta y el tendón a la muñeca
      ['antebrazos', [[56.4, 172.6], [67, 175.4], [67.4, 214], [61.6, 229], [55.4, 216], [52.6, 191]]],
      ['antebrazos', [[67, 175.4], [77.2, 172], [80, 188], [78.4, 209], [72.6, 235], [67.4, 214]]],
      ['antebrazos', [[55.4, 216], [61.6, 229], [67.4, 214], [72.6, 235], [78.4, 209], [73.8, 236], [71.4, 248], [60.2, 248], [57.4, 234]]]
    ].map(([id, p]) => [id, A(p)]);

    const FRONT_BASE = [
      // Trapecio superior: la pendiente del cuello al hombro, pegada al contorno
      ...(female ? [] : [['trapecio', [[79.4, 78.8], [89.4, 71.8], [100.8, 65.4], [104, 57.5], [109.6, 71.6], [103.4, 79.6]]]]),
      // El dorsal asoma por el costado
      ['dorsales', [[79.4, 124.6], [87.4, 129.4], [85.4, 150], [90.8, 170], [92, 180], [85.6, 165.4], [77.4, 134.4]]],
      // Serratos: tres puntas bajo el pectoral que encajan con el oblicuo
      ['serratos', [[87.4, 129.4], [94, 132.5], [103, 136], [101.6, 143.4], [95, 144.2], [86.3, 139]]],
      ['serratos', [[86.3, 139], [95, 144.2], [101.6, 143.4], [99, 151], [93.6, 152.4], [85.4, 147.6]]],
      ['serratos', [[85.4, 147.6], [93.6, 152.4], [99, 151], [96.4, 158.6], [92.4, 160.4], [86.2, 155.8]]],
      // Oblicuos: en diagonal hacia la ingle
      ['oblicuos', [[86.2, 155.8], [92.4, 160.4], [96.4, 158.6], [99, 151], [101.6, 143.4], [103, 136], [103.2, 154], [104, 176.4], [88.8, 168.6]]],
      // Mitad de abajo: un corte en la cintura y una línea recta a la ingle nacen del mismo punto,
      // el más angosto, y dejan aparte la pieza de la cadera
      ...(female ? [
        ['oblicuos', [[88.8, 168.6], [104, 176.4], [105, 199], [93.2, 188], [90.8, 178]]],
        ['oblicuos', [[93.2, 188], [105, 199], [106.6, 217], [109.8, 239.7]]],
        ['oblicuos', [[93.2, 188], [109.8, 239.7], [87.4, 223.5], [91.2, 212.4], [94, 200]]]
      ] : [
        ['oblicuos', [[88.8, 168.6], [104, 176.4], [105, 199], [93.7, 188.4], [90.8, 178]]],
        ['oblicuos', [[93.7, 188.4], [105, 199], [106.6, 217], [109.8, 239.7]]],
        ['oblicuos', [[93.7, 188.4], [109.8, 239.7], [87.2, 223.4], [94.4, 197.8]]]
      ]),
      // Abdomen: tres pares de bloques con las esquinas cortadas y la parte baja en una pieza
      ['abdominales', [[104.6, 136.6], [119.4, 129.6], [119.4, 153.4], [111.8, 155.4], [104.6, 151.2]]],
      ['abdominales', [[104.6, 153.6], [111.8, 157.8], [119.4, 155.8], [119.4, 176.6], [111.8, 178.6], [105.2, 174.6]]],
      ['abdominales', [[105.3, 177], [111.8, 181], [119.4, 179], [119.4, 199.4], [112.2, 201.4], [106.2, 197.6]]],
      ['abdominales', [[106.4, 200], [112.2, 203.8], [120, 201.8], [127.8, 203.8], [133.6, 200], [131.8, 217], [128.2, 240.4], [120, 247], [111.8, 240.4], [108.2, 217]], true]
    ];
    const PECS = [
      // Pectoral en abanico: tres haces (clavicular, esternal y bajo) que convergen en la
      // axila bajo el deltoide, como los vastos convergen en la rodilla
      ['pectoral', [[99, 83], [119.5, 83], [119.5, 99], [98, 103], [74, 108], [78.5, 90]]],
      ['pectoral', [[119.5, 99], [119.5, 116], [103, 121], [86, 118], [74, 108], [98, 103]]],
      ['pectoral', [[119.5, 116], [119.5, 126], [107, 133.5], [94, 132.5], [80, 124], [74, 108], [86, 118], [103, 121]]]
    ];
    // El pecho va encima del abdomen, y los deltoides al final: cubren el borde del pectoral
    const FRONT_TORSO = TT(FRONT_BASE).concat(female ? F.chest : PECS, [['deltFront', DELT_INNER], ['deltLateral', DELT_OUTER]]);

    // Muslo teselado. Los tres vastos y el recto convergen sobre la rótula; el aductor es
    // una franja larga y fina por todo el borde interno, de la ingle a la rodilla.
    const FRONT_LEG = [
      ['abductores', [[86.4, 219], [89.4, 221], [84.6, 262], [77.2, 282], [77, 252]]],
      ['cuadriceps', [[89.4, 221], [93, 224], [94, 290], [97, 333], [92, 339], [84, 325], [77, 288], [77.2, 282], [84.6, 262]]],
      ['cuadriceps', [[93, 224], [107, 234], [107, 290], [104, 314], [100, 335], [97, 333], [94, 290]]],
      ['cuadriceps', [[107, 290], [112, 305], [115.2, 315], [113, 333], [107, 342], [100, 335], [104, 314]]],
      ['aductores', [[107, 234], [118.6, 246], [118.4, 274], [116.6, 296], [115.2, 315], [112, 305], [107, 290]]],
      ['gemelos', [[104.5, 360.5], [113.2, 358], [119.4, 381], [117, 404], [108.8, 435], [106.2, 410], [107.8, 384]]],
      ['gemelos', [[89, 359.6], [95, 362], [95.6, 392], [98.4, 434], [89.6, 411], [86.4, 384]]]
    ].map(([id, p]) => [id, L(p)]);
    // Rótula y tibial anterior: solo relieve, no se tocan
    const FRONT_KNEE = [
      [[93, 339], [100, 335], [107, 342], [110, 349], [104, 357], [96, 357], [90, 349]],
      [[95, 362], [104.5, 360.5], [107.8, 384], [106.2, 410], [108.8, 435], [106.4, 446], [101, 446], [98.4, 434], [95.6, 392]]
    ].map(L);

    const BACK_TORSO = TT([
      // Dorsal en dos facetas. El borde interno sigue exacto el rombo del trapecio y,
      // más abajo, la columna de los lumbares: las piezas encajan sin huecos.
      ['dorsales', [[80, 100], [99.8, 92], [106, 106], [109.4, 121], [113.6, 138], [80, 142], [76, 135], [76, 114]]],
      ['dorsales', [[80, 142], [113.6, 138], [115.5, 146], [112.5, 166], [106, 190], [104.5, 204], [99, 202], [95, 188], [86, 163]]],
      ['deltRear', null],
      ['deltLateral', null],
      // Lumbares: la columna larga junto al centro y la externa, que se afina hacia arriba
      ['lumbares', [[115.5, 147], [119.5, 156.5], [119.5, 213], [113.5, 210], [112, 198], [112.5, 168]]],
      ['lumbares', [[112.5, 166.5], [112, 198], [113.5, 210], [107.5, 206], [104.5, 204], [106, 190]]],
      // Trapecio en dos mitades, separadas por la columna, con una abertura en la base del
      // cuello; arriba se abre en V para recibir la cabeza y abajo la punta tapa los lumbares
      ['trapecio', [[119.2, 66], [113, 62.3], [106, 54.5], [100.6, 65], [78, 76], [98, 88], [106, 106], [109.4, 121], [111.4, 138], [112.8, 155], [119.5, 176], [119.4, 97], [117.2, 82]]],
      // Glúteo medio, que toca al dorsal en la cintura, y glúteo mayor
      ['gluteos', [[97.2, 202.6], [99, 202], [104.5, 204], [113.5, 210], [119.5, 213.5], [119.5, 226], [101, 229], [86.4, 224], [91.4, 211.4]]],
      ['gluteos', [[86.4, 224], [101, 229], [119.5, 226], [119.5, 259], [113, 267], [103, 269], [93, 265.4], [85.8, 255.4], [83.8, 238]]]
    ]);
    const BACK_LEG = [
      // Isquiotibiales teselados como el cuádriceps: bíceps femoral afuera, semitendinoso
      // al centro y semimembranoso como gota baja por dentro; convergen a los lados de la
      // rodilla. Arrancan bajo el pliegue del glúteo, que los tapa arriba.
      ['abductores', [[84.4, 231], [92, 234], [91, 256], [86, 268], [77.4, 290], [76.8, 254]]],
      ['isquios', [[91, 240], [93, 236], [95, 290], [96, 330], [91, 338], [84, 326], [77.4, 290], [86, 268]]],
      ['isquios', [[93, 236], [107, 244], [106, 290], [103, 318], [100, 336], [96, 330], [95, 290]]],
      ['isquios', [[106, 290], [111.5, 304], [115.2, 316], [113, 333], [106, 341], [100, 336], [103, 318]]],
      ['aductores', [[107, 244], [118.6, 246], [118.4, 276], [116.6, 298], [115.2, 316], [111.5, 304], [106, 290]]],
      ['gemelos', [[89.4, 360], [103.3, 355.5], [103.6, 407], [97, 424], [89.4, 410], [86.4, 384]]],
      ['gemelos', [[103.3, 355.5], [114, 358.6], [119.4, 381], [117.2, 403], [109.6, 429], [103.6, 407]]],
      ['gemelos', [[89.4, 410], [97, 424], [103.6, 407], [109.6, 429], [117.2, 403], [110, 432], [107.4, 447], [101.2, 447], [97.4, 432]]]
    ].map(([id, p]) => [id, L(p)]);

    // ------------------------------------------------------------------
    // Tendones: van encima de todo, en los mismos marcos que los músculos
    // ------------------------------------------------------------------
    const lay = (list, f) => list.flat().map(([id, p]) => [id, f(p)]);
    const WRIST = [
      cord('muneca', [[61.5, 214, 2], [61.5, 234, 3.6], [62, 252, 3.6], [59.5, 280, 2.6]], 1),
      cord('muneca', [[66.6, 210, 2], [66.4, 234, 3.8], [66.2, 252, 3.8], [65.4, 286, 2.8]], 1),
      cord('muneca', [[72, 214, 2], [71.2, 234, 3.6], [70.6, 252, 3.6], [72, 282, 2.6]], 1)
    ];
    const TENDONS = {
      front: {
        torso: lay([
          cord('manguito', [[94, 87, 12], [81, 90, 10], [66, 97, 8]], 3),
          cord('dorsal', [[83, 134, 9], [76, 121, 7], [69, 108, 3.4]], 2),
          cord('pecho', [[93, 112, 17], [80, 111, 11], [67, 111, 9]], 3)
        ], T),
        // Línea alba y sus cortes: tejido tendinoso del abdomen, una sola pieza al centro
        core: lay([
          cord('abdomen', [[120, 130, 3], [120, 200, 4], [120, 244, 3]], 1),
          ...[[152.4, 154.6], [175.6, 177.8], [198.6, 200.6]].map(([a, b]) => cord('abdomen', [[104.6, a, 2.6], [111.8, b + 2, 3], [120, b, 3], [128.2, b + 2, 3], [135.4, a, 2.6]], 1))
        ], T),
        upper: lay([
          cord('deltoides', [[54.6, 106, 7], [56, 120, 6], [60.6, 135, 2.4]], 2),
          cord('biceps', [[59.5, 96, 4], [60, 108, 4.6], [61, 122, 2]], 1),
          cord('biceps', [[66, 144, 3], [65.6, 156, 12], [64, 169, 8.5], [61.4, 184, 5.5]], 3)
        ], A),
        fore: lay([cord('codoDentro', [[77, 171, 7], [75, 186, 7.5], [71, 203, 3]], 2), ...WRIST], A),
        leg: lay([
          cord('psoas', [[106, 219, 8], [106.6, 234, 7], [102.4, 249, 4.4]], 2),
          cord('aductor', [[117, 246, 5], [114.6, 264, 6.4], [112.4, 288, 2.4]], 2),
          cord('banda', [[85.6, 230, 8], [80.4, 260, 6], [79.8, 290, 6], [85.4, 320, 6], [89.6, 342, 5], [94, 359, 4]], 2),
          cord('cuadriceps', [[100.6, 288, 3], [101, 312, 11], [100, 334, 14]], 4),
          cord('rotuliano', [[100, 356, 12], [101, 368, 9], [101.6, 382, 6]], 3),
          cord('ganso', [[114.6, 326, 4], [113.2, 348, 6], [105.8, 368, 7]], 3),
          cord('tibial', [[95.4, 392, 2.4], [98.4, 424, 4.6], [103.4, 448, 5], [112, 470, 4]], 2),
          cord('peroneos', [[90, 386, 2.6], [91.4, 416, 4.4], [94.4, 444, 4], [94.4, 456, 3.4], [91, 466, 2.6]], 2),
          cord('tibialPost', [[107.8, 438, 2.2], [107.6, 451, 3], [111, 461, 2.4]], 1),
          ...[[108.6, 481], [102.4, 481.6], [96.2, 481.2], [90, 479.6]].map(([x, y], i) => cord('tibial', [[101.6 - i * 0.9, 455, 2], [x - (x - 100) * 0.35, 468, 2.4], [x, y, 2.2]], 1))
        ], L)
      },
      back: {
        torso: lay([
          cord('manguito', [[101, 81, 4], [82, 80.5, 7], [65, 89, 6]], 2),
          cord('manguito', [[101, 104, 17], [83, 98.4, 11], [66, 98.6, 9]], 3),
          cord('dorsal', [[92, 134, 13], [81, 121, 10], [67, 110, 4]], 3),
          cord('gluteo', [[102, 211, 17], [92, 224, 11], [86, 240, 7]], 3),
          // Fascia toracolumbar: el rombo donde se amarran los dorsales
          [[[119.4, 142], [112.6, 168], [119.4, 160]], [[112, 170], [106.4, 188], [119.4, 182], [119.4, 162]], [[105.8, 190], [100.8, 205], [119.4, 208], [119.4, 184]], [[101.4, 207], [110, 222], [119.4, 238], [119.4, 210]]].map((p) => ['lumbar', p])
        ], T),
        core: [],
        upper: lay([cord('deltoides', [[56, 108, 8], [57, 121, 6.4], [61, 135, 2.4]], 2), cord('triceps', [[66, 114, 3], [65.4, 138, 12], [65.6, 158, 11], [66.4, 178, 9]], 4)], A),
        fore: lay([cord('codoFuera', [[55.6, 171, 7], [57.6, 187, 7.5], [61.6, 203, 3]], 2), ...WRIST], A),
        leg: lay([
          cord('isquios', [[107.6, 262, 10], [103.6, 280, 8.6], [101, 302, 3]], 3),
          cord('isquios', [[93.4, 298, 2.6], [90.4, 324, 6.6], [90, 348, 6], [92, 364, 4]], 2),
          cord('isquios', [[107.6, 298, 2.6], [110.8, 324, 7.4], [111.4, 348, 6.6], [108.6, 366, 4]], 2),
          cord('peroneos', [[90, 392, 2.6], [92, 418, 4.6], [95.6, 444, 4], [95.4, 458, 3.6], [91.6, 470, 2.6]], 2),
          cord('tibialPost', [[114, 398, 2.4], [111.2, 424, 3.8], [109.4, 446, 3], [109.6, 457, 3], [112, 467, 2.4]], 2),
          cord('planta', [[104.5, 477, 7], [104.2, 483, 11]], 3),
          cord('banda', [[81.6, 248, 6], [79.4, 284, 5.6], [83.4, 316, 3]], 2),
          cord('aquiles', [[103.6, 378, 3], [103.5, 402, 19], [103.8, 420, 14], [104.4, 440, 9], [104.5, 456, 9], [104.5, 472, 13]], 4)
        ], L)
      }
    };

    // Huesos: apagados, debajo de los tendones, para ver de dónde a dónde va cada uno
    const strip = (path) => cord('', path, 1)[0][1];
    const block = (y, w, h) => [[120 - w, y], [120 + w, y], [120 + w - 1.4, y + h], [120 - w + 1.4, y + h]];
    const RIBS = [92, 101, 110, 119, 128];
    const LEG_BONES = [
      [[90.6, 236], [94, 229], [106, 232], [110, 238], [106, 243.6], [101.4, 247], [101.6, 300], [102.4, 320], [108.6, 334], [107.6, 343], [93, 343], [91.6, 334], [96.4, 320], [95.6, 300], [93.4, 250]],
      [[91.6, 347], [109.4, 347], [108.6, 357], [105.4, 372], [105.8, 430], [109, 453], [100.4, 453], [101.4, 430], [98.6, 372]],
      strip([[93, 358, 4], [92.8, 400, 2.8], [97.4, 452, 4.4]])
    ];
    const BONES = {
      upper: [[[60, 95], [67, 91.6], [73, 97], [70, 108], [68.6, 150], [73.6, 162], [72, 169], [59.6, 169], [58.4, 162], [63.2, 150], [62, 108]]].map(A),
      fore: [strip([[70.6, 174, 6.4], [71.6, 212, 4], [70.8, 248, 4.6]]), strip([[61, 176, 5], [60.4, 212, 4], [61.6, 248, 6.4]])].map(A),
      front: {
        torso: [
          [[117, 83.6], [100, 79.6], [80, 79], [80, 83.4], [100, 84.6], [117, 89.6]],
          ...RIBS.map((y, i) => strip([[115, y, 3.4], [103, y - 1, 4], [91 + (i === 4), y + 9, 3.4]])),
          [[113, 213], [101, 203], [91, 207], [88.6, 217], [95, 228], [106, 236], [119.2, 241], [119.2, 248.6], [111, 247], [103.4, 239], [112, 232], [114.6, 222]]
        ].map(T),
        core: [[[114.6, 86], [125.4, 86], [123.6, 112], [123, 126], [120, 134], [117, 126], [116.4, 112]],
          ...[141, 153, 165, 177, 189, 201].map((y) => block(y, 5.4, 10)), [[113.6, 213], [126.4, 213], [124, 226], [120, 232], [116, 226]]].map(T),
        leg: LEG_BONES.concat([[[100, 336], [106.4, 340.6], [106, 350], [100, 356], [94, 350], [93.6, 340.6]]]).map(L)
      },
      back: {
        torso: [
          [[105, 90], [86, 82.6], [76.6, 83], [76, 89], [86, 95], [93, 110], [101, 126], [106, 112]],
          ...[132, 141, 150].map((y, i) => strip([[113.4, y - 4, 3.4], [103, y - 2, 4], [92 + i * 2, y + 6, 3.4]])),
          [[113, 213], [101, 203], [91, 208], [89, 219], [98, 230], [104, 240], [103.6, 256], [109, 262], [113.4, 254], [112, 240], [115.4, 228]]
        ].map(T),
        core: [...Array.from({ length: 11 }, (_, i) => block(68 + i * 7, 3.8, 5.6)), ...[146, 157, 168, 179, 190, 201].map((y) => block(y, 5.4, 9)),
          [[113.6, 212], [126.4, 212], [124, 228], [120, 240], [116, 228]]].map(T),
        leg: LEG_BONES.map(L)
      }
    };

    // ------------------------------------------------------------------
    // Armado de cada vista
    // ------------------------------------------------------------------
    function side(mirror, pivot, angle, inner) {
      const a = mirror ? -angle : angle;
      const cx = mirror ? FW - pivot[0] : pivot[0];
      return `<g transform="rotate(${a} ${cx} ${pivot[1]})">${inner(mirror ? mx : (p) => p)}</g>`;
    }

    // Con `bare` van solo las piezas del cuerpo: es el fondo de la figura de los tendones
    let bare = false;
    const musclePolys = (list, f) => (bare ? '' : allPolys(list, f));

    function legs(front, outline = false) {
      const base = LEG_BASE.concat(front ? FOOT_FRONT : FOOT_BACK);
      const one = (mirror) => side(mirror, HIP, LEG_ANGLE, (f) => outline ? bodyPolys(base, f, 'bm-outline') :
        bodyPolys(base, f) +
        bodyPolys(front ? FRONT_KNEE.concat(FOOT_FRONT_FACET) : FOOT_BACK_FACET, f, 'bm-facet') +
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
        return fore + bodyPolys(UPPER_BASE, f) + (front ? '' : bodyPolys(ELBOW_FACET, f, 'bm-facet')) + musclePolys(upperMuscles, f);
      });
      return one(false) + one(true);
    }

    /** Huesos y tendones de una vista, listos para aparecer en lugar de los músculos. */
    function tendons(front) {
      const v = front ? 'front' : 'back';
      const layer = (cls, t, draw) => {
        const one = (mirror) => side(mirror, HIP, LEG_ANGLE, (f) => draw(t.leg, f)) +
          side(mirror, SHOULDER, ARM_ANGLE, (f) => side(mirror, ELBOW, FORE_ANGLE, (g) => draw(t.fore, g)) + draw(t.upper, f)) +
          draw(t.torso, mirror ? mx : (p) => p);
        return `<g class="${cls}">${draw(t.core, (p) => p)}${one(false)}${one(true)}</g>`;
      };
      return layer('bm-bones', { ...BONES[v], upper: BONES.upper, fore: BONES.fore }, (list, f) => list.map((p) => poly(f(p), 'bm-bone')).join('')) +
        layer('bm-tendons', TENDONS[v], (list, f) => list.map(([id, p]) => `<polygon class="bm-tendon" data-tendon="${id}" points="${pts(f(p))}"/>`).join(''));
    }

    /** Plataforma de luz bajo los pies, del color del rango: solo en la figura de Progreso. */
    const stage = () => `<path class="bm-beam" d="M${CX - 104} ${FLOOR}a104 330 0 0 1 208 0z" fill="url(#bmBeam)"/>
      <ellipse class="bm-pad" cx="${CX}" cy="${FLOOR}" rx="94" ry="15"/>
      <ellipse class="bm-ring" cx="${CX}" cy="${FLOOR}" rx="94" ry="15"/>
      <ellipse class="bm-ring in" cx="${CX}" cy="${FLOOR}" rx="70" ry="10"/>`;

    function figure(view, offsetX, staged, onlyTendons) {
      bare = Boolean(onlyTendons);
      const front = view === 'front';
      let out = `<g transform="translate(${offsetX + PAD} 0)">${staged ? stage() : ''}`;
      // Contorno de la silueta: la misma figura con un trazo ancho, debajo de todo; las
      // piezas de encima tapan las uniones internas y solo queda el borde exterior
      out += `<g class="bm-silhouette">${legs(front, true)}${arms(front, true)}<g class="bm-outline">${poly(NECK)}${poly(front ? TORSO : TORSO_BACK)}${poly(CAP)}${poly(mx(CAP))}${poly(HEAD)}${female ? (front ? F.hairFront : F.hairBack).map((p) => poly(p)).join('') : ''}</g></g>`;
      out += `<g class="bm-body">${poly(CAP)}${poly(mx(CAP))}</g>`;
      // Piernas y brazos primero: el torso y los deltoides quedan encima de sus uniones
      out += legs(front);
      out += arms(front);
      out += `<g class="bm-body">${poly(NECK)}${poly(front ? TORSO : TORSO_BACK)}${poly(HEAD)}</g>`;
      for (const [id, p, central] of bare ? [] : front ? FRONT_TORSO : BACK_TORSO) {
        out += poly(p, 'bm-muscle', id);
        // Las piezas centrales (el trapecio de espalda) ya son simétricas
        if (!central) out += poly(mx(p), 'bm-muscle', id);
      }
      if (bare) out += tendons(front);
      if (female) out += `<g class="bm-hair">${(front ? F.faceFront : F.hairBack.concat(F.hairLines)).map((p) => poly(p)).join('')}</g>`;
      return out + '</g>';
    }

    /** Cada músculo suelto: la parte del cuerpo que lo rodea y sus piezas. */
    const both = (list) => list.flatMap(([id, p, central]) => central ? [[id, p]] : [[id, p], [id, mx(p)]]);
    // Torso con los hombros y la cadera recta, sin punta
    const bust = (torso) => [NECK, CAP, mx(CAP), torso.flatMap(([x, y]) => y > 235 ? [[104, 250], [136, 250]] : [[x, y]])];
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
    const arm = () => FORE_BASE.map(fore).concat(UPPER_BASE.map(upper), [CAP]);
    const glute = BACK_TORSO.filter(([id]) => id === 'gluteos');
    const PARTS = {
      armFront: [arm(), turn(BICEPS, upper).concat(turn(FOREARM, fore))],
      armBack: [arm(), turn(TRICEPS, upper)],
      legFront: [LEG_BASE.concat(FOOT_FRONT).map(leg), turn(FRONT_LEG, leg)],
      legBack: [LEG_BASE.concat(FOOT_BACK).map(leg).concat(glute.map(([, p]) => p)), turn(BACK_LEG, leg).concat(glute)],
      front: [bust(TORSO), both(FRONT_TORSO)],
      back: [bust(TORSO_BACK), both(BACK_TORSO)]
    };
    // Lo mismo para los tendones: la parte del cuerpo, sus huesos y sus tendones
    const wrap = (list, f) => list.map((p) => f(p));
    const tarm = (v) => [arm(), wrap(BONES.upper, upper).concat(wrap(BONES.fore, fore)), turn(TENDONS[v].upper, upper).concat(turn(TENDONS[v].fore, fore), TENDONS[v].torso)];
    const HIP_CORDS = ['psoas', 'gluteo'];
    const tleg = (v, foot) => [LEG_BASE.concat(foot).map(leg), wrap(BONES[v].leg, leg), turn(TENDONS[v].leg, leg).concat(Object.values(TENDONS[v]).flat().filter(([id]) => HIP_CORDS.includes(id)))];
    const TPARTS = { armFront: tarm('front'), armBack: tarm('back'), legFront: tleg('front', FOOT_FRONT), legBack: tleg('back', FOOT_BACK),
      back: [bust(TORSO_BACK), BONES.back.torso.flatMap((p) => [p, mx(p)]).concat(BONES.back.core), both(TENDONS.back.torso)] };

    /**
     * La misma figura en piezas sueltas, para la de Progreso: cada una gira en su articulación y se ve igual
     * que `figure` cuando está quieta. De atrás hacia adelante: [articulación, lado, dibujo, puntos].
     */
    function pieces(view, tendonsOnly) {
      const front = view === 'front';
      const out = [];
      const add = (joint, mirror, groups) => out.push([joint, mirror, groups.map(([cls, list]) => `<g class="${cls}">${list.map((x) => (typeof x[0] === 'string' ? (x[1].length ? (cls === 'bm-tendons' ? `<polygon class="bm-tendon" data-tendon="${x[0]}" points="${pts(x[1])}"/>` : poly(x[1], 'bm-muscle', x[0])) : '') : poly(x, cls === 'bm-bones' ? 'bm-bone' : ''))).join('')}</g>`).join(''),
        groups.flatMap(([, list]) => list.flatMap((x) => (typeof x[0] === 'string' ? x[1] : x)))]);
      const pair = (fn) => [false, true].forEach((m) => fn(m, m ? mx : (q) => q));
      const all = (list, f) => list.map((x) => (typeof x[0] === 'string' ? [x[0], f(x[1])] : f(x)));
      const torso = front ? TORSO : TORSO_BACK;
      const hair = female ? (front ? F.hairFront : F.hairBack) : [];
      const isDelt = ([id]) => id.startsWith('delt');
      const core = front ? FRONT_TORSO : BACK_TORSO;
      const sides = (list) => list.flatMap(([id, q, central]) => (central ? [[id, q]] : [[id, q], [id, mx(q)]]));
      const muscles = (list) => (tendonsOnly ? [] : list);
      const legBase = LEG_BASE.concat(front ? FOOT_FRONT : FOOT_BACK);
      add('torso', false, [['bm-outline', [NECK, torso, HEAD, ...hair]]]);
      pair((m, k) => add('delt', m, [['bm-outline', [k(CAP)]]]));
      pair((m, k) => add('upper', m, [['bm-outline', all(UPPER_BASE, (q) => k(upper(q)))]]));
      pair((m, k) => add('leg', m, [['bm-outline', all(legBase, (q) => k(leg(q)))], ['bm-body', all(legBase, (q) => k(leg(q)))],
        ['bm-facet', all(front ? FRONT_KNEE.concat(FOOT_FRONT_FACET) : FOOT_BACK_FACET, (q) => k(leg(q)))], ['', all(muscles(front ? FRONT_LEG : BACK_LEG), (q) => k(leg(q)))]]));
      pair((m, k) => add('fore', m, [['bm-outline', all(FORE_BASE, (q) => k(fore(q)))], ['bm-body', all(FORE_BASE, (q) => k(fore(q)))], ['', all(muscles(FOREARM), (q) => k(fore(q)))]]));
      pair((m, k) => add('delt', m, [['bm-body', [k(CAP)]]]));
      pair((m, k) => add('upper', m, [['bm-body', all(UPPER_BASE, (q) => k(upper(q)))], ['bm-facet', front ? [] : all(ELBOW_FACET, (q) => k(upper(q)))], ['', all(muscles(front ? BICEPS : TRICEPS), (q) => k(upper(q)))]]));
      add('torso', false, [['bm-body', [NECK, torso, HEAD]], ['', muscles(sides(core.filter((x) => !isDelt(x))))],
        ...(female ? [['bm-hair', front ? F.faceFront : F.hairBack.concat(F.hairLines)]] : [])]);
      if (!tendonsOnly) { pair((m, k) => add('delt', m, [['', all(core.filter(isDelt), k)]])); return out; }
      const v = front ? 'front' : 'back';
      const B = BONES[v];
      const C = TENDONS[v];
      add('torso', false, [['bm-bones', [...B.core, ...B.torso, ...B.torso.map(mx)]], ['bm-tendons', [...C.core, ...C.torso, ...all(C.torso, mx)]]]);
      pair((m, k) => add('leg', m, [['bm-bones', all(B.leg, (q) => k(leg(q)))], ['bm-tendons', all(C.leg, (q) => k(leg(q)))]]));
      pair((m, k) => add('fore', m, [['bm-bones', all(BONES.fore, (q) => k(fore(q)))], ['bm-tendons', all(C.fore, (q) => k(fore(q)))]]));
      pair((m, k) => add('upper', m, [['bm-bones', all(BONES.upper, (q) => k(upper(q)))], ['bm-tendons', all(C.upper, (q) => k(upper(q)))]]));
      return out;
    }
    const joints = { shoulder: SHOULDER, elbow: upper([ELBOW])[0], foot: [leg([[104, 480]])[0][0], FLOOR - 8] };
    return { stage, figure, pieces, joints, PARTS, TPARTS };
  }

  // Cada cuerpo se arma una vez, la primera que se usa. Sin sexo en el perfil, el hombre.
  const bodies = {};
  function body(sex = typeof profile !== 'undefined' ? profile.sex : '') {
    const key = sex === 'female' ? 'female' : 'male';
    if (!bodies[key]) bodies[key] = build(key === 'female');
    return bodies[key];
  }

  const PART_OF = {
    biceps: 'armFront', antebrazos: 'armFront', triceps: 'armBack',
    cuadriceps: 'legFront', aductores: 'legFront', abductores: 'legFront', isquios: 'legBack', gemelos: 'legBack', gluteos: 'legBack',
    deltRear: 'back', dorsales: 'back', trapecio: 'back', lumbares: 'back'
  };

  // ------------------------------------------------------------------
  // Figura viva (Progreso): respira, se balancea y posa. Cada pieza es una capa ya pintada y solo cambia
  // su `transform`, así el teléfono no vuelve a dibujar nada. La coreografía se escribe una vez como CSS.
  // ------------------------------------------------------------------
  const LOOP = 18;                  // segundos; la espalda va medio ciclo después, para no chocar los codos
  const PELVIS = [CX, 232];
  // segundo, balanceo, giro del torso, respiración, hombro, codo, hinchado del brazo, largo a la vista del antebrazo
  const MOVES = [
    [0, 0, 0, 0, 0, 0, 1, 1], [0.7, 0, 0, 2, -3, 4, 1, 1], [1.25, 0, 0, 2.3, 26, 74, 1.02, 0.42], [1.8, 0, 0, 2.5, 72, 112, 1.05, 1], [2.4, 0, 0, 3, 74, 124, 1.13, 1],
    [3, 0, 0, 2, 72, 113, 1.05, 1], [3.6, 0, 0, 3, 74, 125, 1.13, 1], [4.1, 0, 0, 3, 74, 124, 1.12, 1], [4.7, 0, 0, 1.5, 26, 72, 1.02, 0.45], [5.4, 0, 0, 0, 2, 2, 1, 1],
    [6.8, 4, 1.1, 2, 4, 0, 1, 1], [8.5, -4, -1.1, 0, 0, 0, 1, 1], [9.9, 0, 0, 2, 2, 2, 1, 1], [10.8, 0, 0, 3, 22, -56, 1.03, 1], [11.7, 0, 0, 5, 25, -60, 1.07, 1],
    [12.6, 0, 0, 4, 22, -56, 1.03, 1], [13.6, 0, 0, 0, 2, 0, 1, 1], [15.2, 4, 1.1, 2, 4, 0, 1, 1], [16.7, -3, -0.9, 0, 0, 0, 1, 1], [18, 0, 0, 0, 0, 0, 1, 1]];

  /** Dónde queda una pieza en cada momento. Siempre la misma lista de giros, para que el arco salga exacto. */
  function posture(joint, mirror, at, size, origin, [, sway, lean, breath, arm, elbow, pump, reach]) {
    const out = mirror ? -1 : 1;
    const X = (p) => (mirror ? [FW - p[0], p[1]] : p);
    const spot = ([x, y]) => `${(((x - origin[0]) / size[0]) * 100).toFixed(2)}%,${(((y - origin[1]) / size[1]) * 100).toFixed(2)}%`;
    const back = ([x, y]) => `${((-(x - origin[0]) / size[0]) * 100).toFixed(2)}%,${((-(y - origin[1]) / size[1]) * 100).toFixed(2)}%`;
    const about = (p, turn) => `translate(${spot(p)}) ${turn} translate(${back(p)})`;
    const shift = (x, y) => `translate(${((x / size[0]) * 100).toFixed(2)}%,${((y / size[1]) * 100).toFixed(2)}%)`;
    // Los pies no se mueven: la pierna gira en el tobillo lo justo para seguir a la cadera
    if (joint === 'leg') return about(X(at.foot), `rotate(${((sway / 250) * 57.3).toFixed(2)}deg)`);
    const trunk = `${shift(sway, 0)} ${about(PELVIS, `rotate(${lean}deg)`)}`;
    if (joint === 'torso') return `${trunk} ${about(PELVIS, `scale(${(1 + breath * 0.003).toFixed(4)},${(1 + breath * 0.0045).toFixed(4)})`)}`;
    const lift = shift(-out * breath * 0.16, -breath * 0.6);
    const turn = (deg) => `rotate(${(out * deg).toFixed(2)}deg)`;
    if (joint === 'delt') return `${trunk} ${lift} ${about(X(at.shoulder), turn(Math.max(0, arm) * 0.5))}`;
    const upper = `${trunk} ${lift} ${about(X(at.shoulder), turn(arm))}`;
    return joint === 'upper' ? `${upper} ${about(X([(at.shoulder[0] + at.elbow[0]) / 2, (at.shoulder[1] + at.elbow[1]) / 2]), `scale(${pump})`)}` : `${upper} ${about(X(at.elbow), `${turn(elbow)} scale(1,${reach})`)}`;
  }

  const rigs = {};                  // por sexo: la figura en piezas y sus movimientos, hechos una vez
  function rig(tendonsOnly) {
    const sex = typeof profile !== 'undefined' && profile.sex === 'female' ? 'female' : 'male';
    const key = `${sex}${tendonsOnly ? 'T' : ''}`;
    if (rigs[key]) return rigs[key];
    const { pieces, joints } = body(sex);
    const W = FW * 2 + 3 * PAD;
    const css = [];
    const html = ['front', 'back'].map((view, v) => pieces(view, tendonsOnly).map(([joint, mirror, draw, points], i) => {
      if (!points.length) return '';
      const xs = points.map((q) => q[0]);
      const ys = points.map((q) => q[1]);
      const origin = [Math.min(...xs) - 3, Math.min(...ys) - 3];
      const size = [Math.max(...xs) + 3 - origin[0], Math.max(...ys) + 3 - origin[1]];
      const name = `rg-${key}-${v}-${i}`;
      css.push(`@keyframes ${name}{${MOVES.map((m) => `${((m[0] / LOOP) * 100).toFixed(2)}%{transform:${posture(joint, mirror, joints, size, origin, m)}}`).join('')}}`);
      const left = origin[0] + PAD + v * (FW + PAD);
      const pct = (n, of) => `${((n / of) * 100).toFixed(3)}%`;
      return `<svg class="bodymap-svg rg-p" style="left:${pct(left, W)};top:${pct(origin[1], H)};width:${pct(size[0], W)};height:${pct(size[1], H)};animation-name:${name}${v ? `;animation-delay:-${LOOP / 2}s` : ''}" viewBox="${origin.map(r1).join(' ')} ${size.map(r1).join(' ')}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${draw}</svg>`;
    }).join('')).join('');
    const sheet = document.createElement('style');
    sheet.textContent = css.join('\n');
    document.head.appendChild(sheet);
    rigs[key] = `<div class="rg">${html}</div>`;
    return rigs[key];
  }

  /**
   * opts.fill(id) → { color, opacity, role? }   role: 'primary' | 'secondary'
   * opts.selected: Set de ids con contorno
   * opts.onSelect(id)
   * opts.labels: false para ocultar "Frente" y "Espalda"
   */
  function render(container, opts) {
    const { figure } = body();
    const labels = opts.labels === false ? '' :
      `<text class="bm-label" x="${PAD + CX}" y="${H - 8}" text-anchor="middle">Frente</text>
       <text class="bm-label" x="${FW + 2 * PAD + CX}" y="${H - 8}" text-anchor="middle">Espalda</text>`;
    const view = `viewBox="0 0 ${FW * 2 + 3 * PAD} ${H}"`;
    const both = (staged, tendons) => figure('front', 0, staged, tendons) + figure('back', FW + PAD, staged, tendons);
    const over = opts.tendons ? `<svg class="bodymap-svg" ${view} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${both(false, true)}</svg>` : '';
    if (opts.stage) {
      const top = opts.tendons ? rig(true) : '';
      const ground = `<g transform="translate(${PAD} 0)">${body().stage()}</g><g transform="translate(${FW + 2 * PAD} 0)">${body().stage()}</g>`;
      container.classList.toggle('bm-duo', opts.tendons === true);
      container.classList.remove('bm-on', 'bm-arm');
      container.innerHTML = `<div class="rg-box"><svg class="bodymap-svg" ${view} role="group" aria-label="Figura del cuerpo, frente y espalda" xmlns="http://www.w3.org/2000/svg">${BEAM}${ground}${labels}</svg>${
        opts.tendons === 'only' ? top : rig(false)}</div>${opts.tendons === true ? `<div class="bm-wipe"><div class="bm-in">${top}</div></div><i class="bm-line"></i>` : ''}`;
    }
    container.classList.toggle('bm-duo', opts.tendons === true);
    container.classList.remove('bm-on', 'bm-arm');
    // Solo tendones: una figura. `tendons: true`: la de los músculos y, encima, la de los tendones, para pasar de una a otra
    if (!opts.stage) container.innerHTML = opts.tendons === 'only' ? over
      : `<svg class="bodymap-svg" ${view} role="group" aria-label="Figura del cuerpo, frente y espalda" xmlns="http://www.w3.org/2000/svg">
      ${opts.stage ? BEAM : ''}${both(opts.stage)}${labels}
    </svg>${over ? `<div class="bm-wipe"><div class="bm-in">${over}</div></div><i class="bm-line"></i>` : ''}`;
    paint(container, opts);
    container.onclick = opts.onSelect || opts.onTendon ? (e) => {
      const p = e.target.closest('.bm-muscle');
      if (p && opts.onSelect) opts.onSelect(p.dataset.muscle);
      const t = e.target.closest('.bm-tendon');
      if (t && opts.onTendon) opts.onTendon(t.dataset.tendon);
    } : null;
    return container.firstElementChild;
  }

  /** Solo la parte del cuerpo del músculo principal. Los de `soft` (secundarios) que caen ahí van apagados. */
  function renderPart(container, ids, color, soft = []) {
    const [base, muscles] = body().PARTS[PART_OF[ids[0] || soft[0]] || 'front'];
    const lit = muscles.filter(([id]) => ids.includes(id) || soft.includes(id));
    const all = base.concat(lit.map(([, p]) => p)).flat();
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    const x = Math.min(...xs) - 3;
    const y = Math.min(...ys) - 3;
    container.innerHTML = `<svg class="bodymap-svg" viewBox="${x} ${y} ${Math.max(...xs) + 3 - x} ${Math.max(...ys) + 3 - y}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${
      bodyPolys(base, (p) => p, 'bm-outline')}${bodyPolys(base, (p) => p)}${allPolys(lit, (p) => p)}</svg>`;
    paint(container.firstElementChild, { fill: (id) => ({ color, opacity: ids.includes(id) ? 1 : 0.42 }) });
  }

  /** Una pierna o un brazo con sus tendones: encendidos los de `figs`, los demás apagados. */
  function renderTendonPart(container, part, figs) {
    const [base, bones, tendons] = body().TPARTS[part];
    const lit = tendons.filter(([id]) => figs.includes(id));
    const list = tendons.filter(([id]) => !figs.includes(id) && !['manguito', 'pecho', 'gluteo', 'psoas', 'dorsal', 'lumbar'].includes(id)).concat(lit);
    const all = base.concat(lit.map(([, p]) => p)).flat();
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    const x = Math.min(...xs) - 3;
    const y = Math.min(...ys) - 3;
    container.innerHTML = `<svg class="bodymap-svg tendons still picked" viewBox="${x} ${y} ${Math.max(...xs) + 3 - x} ${Math.max(...ys) + 3 - y}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${
      bodyPolys(base, (p) => p, 'bm-outline')}${bodyPolys(base, (p) => p)}<g class="bm-bones">${bones.map((p) => poly(p, 'bm-bone')).join('')}</g><g class="bm-tendons">${
      list.map(([id, p]) => `<polygon class="bm-tendon${figs.includes(id) ? ' lit' : ''}" points="${pts(p)}"/>`).join('')}</g></svg>`;
  }

  /** Solo el frente, en gris y del sexo que se pida: para elegir en la bienvenida. */
  function renderFront(container, sex) {
    const { figure } = body(sex);
    container.innerHTML = `<svg class="bodymap-svg" viewBox="${PAD + CX - 95} 0 190 ${H - 18}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${figure('front', 0)}</svg>`;
    paint(container.firstElementChild, { fill: () => ({ color: 'var(--steel)', opacity: 0.55 }) });
  }

  function paint(el, opts) {
    if (opts.lit) {
      el.querySelectorAll('.bm-tendon').forEach((p) => p.classList.toggle('lit', opts.lit.includes(p.dataset.tendon)));
      el.querySelectorAll('.bm-tendons').forEach((g) => g.closest('svg').classList.add('picked'));
    }
    if (opts.fill) el.querySelectorAll('.bm-muscle').forEach((p) => {
      const id = p.dataset.muscle;
      const f = opts.fill(id);
      p.style.setProperty('--bm-color', f.color);
      p.style.setProperty('--bm-alpha', String(f.opacity));
      p.classList.toggle('worked', f.opacity > 0);
      p.classList.toggle('secondary', f.role === 'secondary');
      p.classList.toggle('selected', Boolean(opts.selected && opts.selected.has(id)));
    });
  }

  const WIPE = { duration: 720, easing: 'cubic-bezier(0.45, 0.05, 0.35, 1)' };
  const EDGE = 14;                  // lo que la franja sobra arriba y abajo de la figura, por su inclinación
  const TILT = 'skewY(-3.2deg)';
  const BACK = 'skewY(3.2deg)';
  const wipes = new WeakMap();

  /**
   * Pasa la figura entre músculos y tendones. Hace falta haberla dibujado con `tendons: true`.
   *
   * La figura de los tendones ya está pintada encima de la otra. Una ventana inclinada baja y la
   * deja ver; lo de adentro sube lo mismo, así que se ve quieto. Solo se mueven capas ya pintadas
   * (`transform`): el teléfono no vuelve a dibujar ninguna pieza. No animar las piezas del SVG, que
   * son cientos y se pintan todas en cada cuadro.
   */
  function showTendons(el, on, animate = true) {
    wipes.get(el)?.();
    const [, win, line] = el.children;
    const inner = win.firstElementChild;
    const h = win.offsetHeight;
    if (!animate || !win.animate || !h) { el.classList.toggle('bm-on', on); return; }
    let anims = [];
    let live = true;
    const end = () => {
      if (!live) return;
      live = false;
      wipes.delete(el);
      el.classList.toggle('bm-on', on);
      el.classList.remove('bm-arm');
      anims.forEach((a) => a.cancel());
    };
    wipes.set(el, end);
    // Para entrar, la ventana parte arriba; para irse, sigue de largo hacia abajo
    const [from, to] = on ? [-h, 0] : [0, h];
    const move = (y) => `translateY(${y}px) ${TILT}`;
    const still = (y) => `${BACK} translateY(${-y}px)`;
    win.style.transform = move(from);
    inner.style.transform = still(from);
    el.classList.add('bm-arm');
    // Dos cuadros para que las capas queden pintadas antes de moverlas
    requestAnimationFrame(() => requestAnimationFrame(() => {
      win.style.transform = '';
      inner.style.transform = '';
      if (!live) return;
      const run = (x, frames) => x.animate(frames, { ...WIPE, fill: 'both' });
      anims = [
        run(win, [{ transform: move(from) }, { transform: move(to) }]),
        run(inner, [{ transform: still(from) }, { transform: still(to) }]),
        run(line, [{ transform: `translateY(0px) ${TILT}` }, { transform: `translateY(${h}px) ${TILT}` }])
      ];
      anims[0].onfinish = end;
    }));
  }

  global.WTBodyMap = { showTendons, renderTendonPart, render, renderPart, renderFront, paint };
})(window);
