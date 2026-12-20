'use strict';

/**
 * Estándares de fuerza y rangos por músculo.
 *
 * Fuente de las tablas: Strength Level (strengthlevel.com/strength-standards), 1RM en kg
 * por peso corporal y sexo, con cinco niveles que corresponden aproximadamente a los
 * percentiles 5, 20, 50, 80 y 95 de sus usuarios: Principiante, Novato, Intermedio,
 * Avanzado y Élite. Aquí se guardan filas de referencia y se interpola linealmente
 * entre ellas. En mancuernas, el peso es el de UNA mancuerna.
 *
 * Ajuste por edad: menores de 21 con la curva de fuerza por edad (ver YOUTH_ANCHORS); a partir de los 40 años se multiplica el 1RM por el coeficiente de
 * McCulloch para masters (1,000 a los 40; 1,130 a los 50; 1,340 a los 60; 1,645 a los 70;
 * 2,050 a los 80), igual que en las competencias de powerlifting. Entre 18 y 39: sin ajuste.
 *
 * Formato de cada fila: [peso corporal, principiante, novato, intermedio, avanzado, élite]
 */
(function (global) {
  const M = (rows) => rows;
  const T = {
    bench: {
      name: 'Press Banca',
      male: M([[50, 27, 41, 58, 78, 101], [60, 37, 53, 72, 95, 119], [70, 47, 64, 85, 110, 136], [80, 56, 75, 98, 124, 151], [90, 65, 85, 109, 137, 165], [100, 73, 95, 120, 149, 179], [110, 81, 104, 131, 160, 191], [120, 89, 113, 140, 171, 203], [140, 104, 129, 158, 191, 225]]),
      female: M([[40, 10, 19, 33, 49, 68], [50, 14, 25, 40, 58, 79], [60, 19, 31, 47, 66, 88], [70, 22, 36, 53, 74, 96], [80, 26, 40, 59, 80, 104], [90, 30, 45, 64, 86, 111], [100, 33, 49, 69, 92, 117], [120, 39, 56, 77, 102, 128]])
    },
    squat: {
      name: 'Sentadilla Con Barra',
      male: M([[50, 36, 55, 78, 106, 137], [60, 49, 71, 98, 129, 162], [70, 62, 86, 116, 149, 185], [80, 75, 101, 132, 168, 206], [90, 87, 115, 148, 186, 226], [100, 98, 128, 163, 203, 244], [110, 109, 140, 177, 218, 261], [120, 120, 152, 191, 233, 278], [140, 140, 175, 215, 261, 307]]),
      female: M([[40, 19, 34, 53, 76, 102], [50, 26, 42, 63, 88, 116], [60, 32, 49, 72, 99, 129], [70, 37, 56, 80, 109, 140], [80, 42, 62, 88, 117, 149], [90, 47, 68, 94, 125, 158], [100, 52, 74, 101, 132, 166], [120, 60, 83, 112, 145, 181]])
    },
    frontSquat: {
      name: 'Sentadilla Frontal',
      male: M([[50, 30, 45, 64, 87, 112], [60, 40, 57, 79, 104, 130], [70, 50, 69, 92, 119, 147], [80, 59, 79, 104, 133, 163], [90, 68, 90, 116, 146, 177], [100, 76, 99, 127, 158, 190], [110, 84, 108, 137, 169, 203], [120, 91, 117, 147, 180, 215], [140, 106, 133, 165, 200, 236]]),
      female: M([[40, 22, 33, 47, 64, 82], [50, 26, 39, 54, 72, 91], [60, 31, 44, 60, 79, 99], [70, 35, 48, 65, 85, 106], [80, 38, 53, 70, 90, 112], [90, 41, 56, 75, 95, 118], [100, 44, 60, 79, 100, 123], [120, 50, 66, 86, 108, 132]])
    },
    deadlift: {
      name: 'Peso Muerto',
      male: M([[50, 46, 68, 96, 129, 164], [60, 61, 86, 117, 153, 191], [70, 75, 103, 137, 175, 216], [80, 89, 119, 155, 196, 239], [90, 102, 134, 172, 215, 260], [100, 114, 148, 188, 232, 279], [110, 126, 161, 203, 249, 298], [120, 137, 174, 217, 265, 315], [140, 159, 198, 243, 294, 346]]),
      female: M([[40, 26, 43, 65, 92, 121], [50, 34, 52, 76, 105, 136], [60, 40, 60, 86, 116, 149], [70, 46, 68, 95, 126, 160], [80, 52, 74, 102, 135, 170], [90, 57, 80, 109, 143, 180], [100, 61, 86, 116, 151, 188], [120, 70, 96, 128, 164, 203]])
    },
    rdl: {
      name: 'Peso Muerto Rumano',
      male: M([[50, 32, 51, 76, 106, 140], [60, 43, 65, 93, 127, 163], [70, 54, 79, 110, 145, 184], [80, 65, 92, 125, 163, 203], [90, 75, 104, 139, 179, 221], [100, 85, 115, 152, 194, 238], [110, 95, 126, 164, 208, 254], [120, 104, 137, 176, 221, 268], [140, 121, 156, 198, 245, 295]]),
      female: M([[40, 23, 37, 55, 77, 101], [50, 27, 42, 61, 84, 109], [60, 31, 47, 67, 90, 116], [70, 34, 51, 71, 96, 122], [80, 37, 54, 75, 100, 128], [90, 40, 57, 79, 105, 132], [100, 42, 60, 83, 109, 137], [120, 46, 65, 89, 116, 145]])
    },
    ohp: {
      name: 'Press Militar',
      male: M([[50, 15, 24, 36, 51, 67], [60, 21, 32, 45, 62, 79], [70, 27, 39, 54, 72, 90], [80, 33, 46, 62, 81, 101], [90, 38, 53, 70, 90, 111], [100, 44, 59, 77, 98, 120], [110, 49, 65, 84, 105, 128], [120, 54, 71, 90, 113, 136], [140, 63, 81, 102, 126, 151]]),
      female: M([[40, 7, 13, 22, 33, 45], [50, 10, 17, 27, 38, 51], [60, 12, 20, 31, 43, 57], [70, 15, 23, 34, 47, 62], [80, 17, 26, 37, 51, 66], [90, 19, 28, 40, 54, 70], [100, 21, 31, 43, 58, 74], [120, 24, 35, 48, 64, 80]])
    },
    row: {
      name: 'Remo Con Barra',
      male: M([[50, 23, 36, 52, 72, 94], [60, 31, 46, 65, 87, 111], [70, 40, 56, 77, 101, 127], [80, 48, 66, 88, 114, 141], [90, 56, 75, 99, 125, 154], [100, 63, 84, 108, 136, 166], [110, 70, 92, 118, 147, 178], [120, 77, 100, 127, 157, 188], [140, 90, 114, 143, 175, 208]]),
      female: M([[40, 12, 21, 33, 48, 65], [50, 15, 25, 38, 54, 72], [60, 18, 29, 43, 59, 78], [70, 20, 32, 46, 64, 83], [80, 23, 35, 50, 68, 87], [90, 25, 37, 53, 71, 91], [100, 27, 40, 56, 74, 95], [120, 30, 44, 61, 80, 102]])
    },
    curl: {
      name: 'Curl Con Barra',
      male: M([[50, 11, 19, 30, 43, 58], [60, 15, 24, 36, 50, 66], [70, 18, 28, 41, 57, 74], [80, 22, 33, 46, 63, 80], [90, 25, 36, 51, 68, 87], [100, 28, 40, 55, 73, 92], [110, 31, 44, 60, 78, 97], [120, 34, 47, 63, 82, 102], [140, 39, 53, 71, 90, 111]]),
      female: M([[40, 4, 10, 17, 27, 38], [50, 6, 12, 20, 31, 43], [60, 8, 14, 23, 34, 47], [70, 9, 16, 26, 37, 51], [80, 11, 18, 28, 40, 54], [90, 12, 20, 30, 43, 57], [100, 13, 21, 32, 45, 59], [120, 15, 24, 36, 49, 64]])
    },
    hipThrust: {
      name: 'Hip Thrust',
      male: M([[50, 20, 46, 85, 135, 193], [60, 32, 63, 107, 163, 227], [70, 44, 80, 129, 189, 257], [80, 56, 96, 149, 213, 285], [90, 68, 111, 168, 236, 311], [100, 80, 126, 186, 257, 335], [110, 91, 140, 203, 277, 358], [120, 102, 154, 219, 295, 379], [140, 123, 179, 249, 330, 419]]),
      female: M([[40, 25, 49, 83, 125, 174], [50, 30, 56, 92, 137, 187], [60, 35, 63, 100, 147, 199], [70, 39, 69, 108, 155, 209], [80, 43, 74, 114, 163, 218], [90, 47, 78, 120, 170, 226], [100, 50, 83, 125, 177, 234], [120, 57, 91, 135, 188, 247]])
    },
    closeGrip: {
      name: 'Press Cerrado',
      male: M([[50, 25, 37, 52, 69, 88], [60, 35, 49, 66, 86, 107], [70, 45, 61, 80, 101, 124], [80, 55, 72, 93, 116, 140], [90, 64, 83, 105, 129, 155], [100, 73, 93, 116, 142, 169], [110, 82, 103, 127, 154, 182], [120, 90, 112, 137, 165, 194], [140, 106, 129, 156, 186, 217]]),
      female: M([[40, 11, 20, 31, 46, 62], [50, 16, 26, 39, 55, 72], [60, 20, 31, 46, 63, 82], [70, 24, 37, 52, 70, 90], [80, 28, 41, 58, 77, 97], [90, 32, 46, 63, 83, 104], [100, 36, 50, 68, 88, 110], [120, 42, 58, 77, 99, 122]])
    },
    skull: {
      name: 'Press Francés',
      male: M([[50, 8, 15, 25, 37, 50], [60, 12, 20, 31, 45, 60], [70, 16, 25, 38, 52, 68], [80, 20, 30, 43, 59, 76], [90, 24, 35, 49, 65, 83], [100, 27, 39, 54, 71, 90], [110, 31, 44, 59, 77, 96], [120, 35, 48, 64, 83, 103], [140, 41, 56, 73, 93, 114]]),
      female: M([[40, 4, 9, 15, 23, 33], [50, 6, 11, 18, 27, 37], [60, 7, 12, 20, 29, 40], [70, 8, 14, 22, 32, 43], [80, 9, 15, 24, 34, 45], [90, 10, 17, 25, 36, 48], [100, 11, 18, 27, 38, 50], [120, 13, 20, 30, 41, 53]])
    },
    calf: {
      name: 'Elevación De Gemelos Con Barra',
      male: M([[50, 22, 45, 78, 120, 169], [60, 32, 59, 96, 143, 196], [70, 42, 72, 113, 163, 219], [80, 52, 85, 129, 182, 241], [90, 61, 97, 144, 199, 261], [100, 70, 108, 157, 215, 279], [110, 79, 119, 170, 231, 297], [120, 87, 130, 183, 245, 313], [140, 103, 149, 206, 271, 343]]),
      female: M([[40, 14, 31, 55, 87, 125], [50, 19, 39, 66, 101, 141], [60, 24, 46, 75, 112, 154], [70, 29, 52, 84, 122, 166], [80, 34, 58, 91, 131, 176], [90, 38, 64, 98, 140, 186], [100, 42, 69, 105, 147, 195], [120, 50, 79, 116, 161, 211]])
    },
    dbBench: {
      name: 'Press Banca Con Mancuernas',
      dumbbell: true,
      male: M([[50, 9, 16, 24, 35, 47], [60, 13, 20, 30, 42, 55], [70, 16, 24, 35, 48, 62], [80, 19, 28, 40, 53, 68], [90, 22, 32, 44, 58, 74], [100, 25, 36, 48, 63, 79], [110, 28, 39, 52, 68, 84], [120, 31, 42, 56, 72, 89], [140, 36, 48, 63, 80, 97]]),
      female: M([[40, 4, 8, 14, 21, 30], [50, 5, 10, 16, 25, 34], [60, 7, 12, 19, 28, 38], [70, 8, 14, 21, 30, 41], [80, 9, 15, 23, 33, 44], [90, 10, 17, 25, 35, 46], [100, 12, 18, 27, 37, 48], [120, 14, 21, 30, 41, 53]])
    },
    dbShoulder: {
      name: 'Press De Hombros Con Mancuernas',
      dumbbell: true,
      male: M([[50, 7, 12, 19, 27, 36], [60, 10, 15, 23, 32, 43], [70, 12, 19, 27, 37, 48], [80, 15, 22, 31, 42, 54], [90, 18, 25, 35, 46, 59], [100, 20, 28, 39, 50, 63], [110, 23, 31, 42, 54, 67], [120, 25, 34, 45, 58, 71], [140, 29, 39, 51, 64, 79]]),
      female: M([[40, 4, 7, 11, 16, 22], [50, 5, 8, 13, 18, 25], [60, 6, 10, 15, 20, 27], [70, 7, 11, 16, 22, 29], [80, 8, 12, 17, 24, 31], [90, 9, 13, 19, 25, 32], [100, 9, 14, 20, 27, 34], [120, 11, 16, 22, 29, 37]])
    },
    hammer: {
      name: 'Curl Martillo',
      dumbbell: true,
      male: M([[50, 5, 9, 15, 22, 30], [60, 7, 12, 18, 26, 34], [70, 9, 14, 21, 29, 39], [80, 11, 16, 24, 33, 42], [90, 12, 19, 27, 36, 46], [100, 14, 21, 29, 39, 49], [110, 16, 23, 31, 41, 52], [120, 17, 25, 34, 44, 55], [140, 20, 28, 38, 49, 61]]),
      female: M([[40, 3, 6, 9, 13, 18], [50, 4, 7, 11, 15, 20], [60, 5, 8, 12, 17, 22], [70, 6, 9, 13, 18, 24], [80, 6, 10, 14, 19, 25], [90, 7, 10, 15, 20, 26], [100, 7, 11, 16, 22, 28], [120, 9, 12, 17, 23, 30]])
    },
    dbCurl: {
      name: 'Curl Con Mancuernas',
      dumbbell: true,
      male: M([[50, 4, 9, 15, 23, 32], [60, 6, 11, 18, 26, 36], [70, 7, 12, 20, 29, 39], [80, 8, 14, 22, 32, 42], [90, 9, 16, 24, 34, 45], [100, 11, 17, 26, 36, 48], [110, 12, 19, 28, 38, 50], [120, 13, 20, 29, 40, 52], [140, 15, 22, 32, 44, 56]]),
      female: M([[40, 2, 5, 9, 14, 20], [50, 3, 6, 11, 16, 22], [60, 4, 7, 12, 18, 24], [70, 4, 8, 13, 19, 26], [80, 5, 9, 14, 20, 27], [90, 6, 10, 15, 22, 29], [100, 6, 10, 16, 23, 30], [120, 7, 12, 18, 25, 32]])
    },
    dbRow: {
      name: 'Remo Con Mancuerna',
      dumbbell: true,
      male: M([[50, 8, 16, 26, 38, 52], [60, 12, 21, 32, 46, 61], [70, 16, 25, 38, 53, 69], [80, 19, 30, 43, 59, 76], [90, 23, 34, 48, 65, 83], [100, 26, 38, 53, 70, 89], [110, 29, 42, 57, 75, 95], [120, 32, 45, 62, 80, 100], [140, 38, 52, 70, 89, 111]]),
      female: M([[40, 6, 11, 17, 24, 33], [50, 8, 12, 19, 27, 36], [60, 9, 14, 21, 29, 38], [70, 10, 15, 23, 31, 41], [80, 11, 17, 24, 33, 43], [90, 12, 18, 26, 35, 45], [100, 13, 19, 27, 36, 46], [120, 14, 21, 29, 39, 49]])
    },
    dbShrug: {
      name: 'Encogimientos Con Mancuernas',
      dumbbell: true,
      male: M([[50, 7, 15, 27, 42, 60], [60, 10, 20, 33, 50, 69], [70, 13, 24, 39, 57, 77], [80, 17, 28, 44, 63, 84], [90, 20, 32, 49, 69, 91], [100, 23, 36, 54, 74, 97], [110, 26, 40, 58, 80, 103], [120, 28, 43, 62, 84, 109], [140, 34, 50, 70, 93, 119]]),
      female: M([[40, 4, 9, 18, 29, 43], [50, 5, 11, 21, 33, 47], [60, 6, 14, 24, 37, 52], [70, 8, 15, 26, 40, 55], [80, 9, 17, 28, 42, 58], [90, 10, 19, 30, 45, 61], [100, 11, 20, 32, 47, 64], [120, 13, 23, 36, 51, 69]])
    },
    latRaise: {
      name: 'Elevaciones Laterales',
      dumbbell: true,
      male: M([[50, 2, 6, 11, 18, 26], [60, 3, 7, 13, 20, 29], [70, 4, 9, 15, 23, 32], [80, 5, 10, 16, 25, 34], [90, 6, 11, 18, 27, 37], [100, 7, 12, 19, 28, 39], [110, 8, 13, 21, 30, 40], [120, 8, 14, 22, 32, 42], [140, 10, 16, 25, 34, 46]]),
      female: M([[40, 2, 4, 7, 11, 15], [50, 3, 5, 8, 12, 16], [60, 3, 6, 9, 13, 17], [70, 3, 6, 9, 14, 18], [80, 4, 6, 10, 14, 19], [90, 4, 7, 10, 15, 20], [100, 4, 7, 11, 15, 20], [120, 5, 8, 12, 16, 21]])
    },
    goblet: {
      name: 'Sentadilla Goblet',
      dumbbell: true,
      male: M([[50, 9, 18, 30, 46, 64], [60, 11, 21, 34, 51, 70], [70, 13, 24, 38, 55, 75], [80, 15, 26, 41, 59, 80], [90, 17, 29, 44, 63, 84], [100, 19, 31, 47, 66, 88], [110, 21, 34, 50, 70, 91], [120, 23, 36, 52, 73, 95], [140, 26, 39, 57, 78, 101]]),
      female: M([[40, 9, 15, 23, 34, 46], [50, 9, 16, 25, 36, 48], [60, 10, 17, 26, 37, 49], [70, 11, 18, 27, 38, 51], [80, 11, 19, 28, 39, 52], [90, 12, 19, 29, 40, 53], [100, 12, 20, 30, 41, 54], [120, 13, 21, 31, 43, 56]])
    },
    bulgarian: {
      name: 'Sentadilla Búlgara',
      dumbbell: true,
      male: M([[50, 6, 12, 21, 32, 45], [60, 8, 15, 25, 38, 52], [70, 11, 19, 29, 43, 57], [80, 13, 22, 33, 47, 63], [90, 15, 25, 37, 52, 68], [100, 18, 28, 40, 56, 72], [110, 20, 30, 44, 59, 77], [120, 22, 33, 47, 63, 81], [140, 26, 38, 52, 69, 88]]),
      female: M([[40, 5, 10, 16, 25, 35], [50, 6, 11, 18, 28, 38], [60, 7, 12, 20, 30, 41], [70, 8, 14, 22, 32, 43], [80, 9, 15, 23, 33, 45], [90, 9, 16, 24, 35, 46], [100, 10, 17, 26, 36, 48], [120, 11, 18, 28, 39, 51]])
    },
    reverseFly: {
      name: 'Pájaros Con Mancuernas',
      dumbbell: true,
      male: M([[50, 1, 4, 10, 20, 31], [60, 2, 6, 13, 23, 35], [70, 2, 7, 15, 26, 39], [80, 3, 9, 17, 29, 42], [90, 4, 10, 19, 31, 45], [100, 5, 12, 21, 34, 48], [110, 6, 13, 23, 36, 51], [120, 7, 14, 25, 38, 53], [140, 9, 17, 28, 42, 58]]),
      female: M([[40, 2, 4, 8, 13, 19], [50, 2, 5, 9, 14, 20], [60, 3, 5, 10, 15, 21], [70, 3, 6, 10, 16, 22], [80, 3, 6, 11, 17, 23], [90, 4, 7, 12, 17, 24], [100, 4, 7, 12, 18, 25], [120, 4, 8, 13, 19, 26]])
    },
    dbRdl: {
      name: 'Peso Muerto Rumano Con Mancuernas',
      dumbbell: true,
      male: M([[50, 9, 17, 27, 41, 56], [60, 12, 21, 33, 48, 65], [70, 16, 26, 39, 55, 72], [80, 19, 30, 44, 61, 79], [90, 22, 34, 48, 66, 85], [100, 25, 37, 53, 71, 91], [110, 28, 41, 57, 76, 97], [120, 31, 44, 61, 81, 102], [140, 36, 50, 68, 89, 111]]),
      female: M([[40, 8, 14, 23, 33, 46], [50, 9, 16, 25, 36, 49], [60, 10, 17, 27, 39, 52], [70, 11, 19, 29, 41, 54], [80, 12, 20, 30, 43, 56], [90, 13, 21, 32, 44, 58], [100, 14, 22, 33, 46, 60], [120, 16, 24, 36, 49, 63]])
    }
  };

  // Otros nombres de ejercicio que usan la misma tabla
  const ALIASES = {};

  // Qué ejercicios de referencia definen el rango de cada músculo
  // Cada músculo se mide solo con ejercicios donde ese músculo es el que limita el peso.
  // Antes se usaban también básicos (p. ej. peso muerto para antebrazos o sentadilla para
  // aductores), y un buen básico inflaba el rango de músculos que casi no trabajan.
  const MUSCLE_LIFTS = {
    pectoral: ['bench', 'dbBench'],
    deltFront: ['ohp', 'dbShoulder'],
    deltLateral: ['latRaise'],
    deltRear: ['reverseFly'],
    triceps: ['closeGrip', 'skull'],
    dorsales: ['row', 'dbRow'],
    trapecio: ['dbShrug'],
    biceps: ['curl', 'dbCurl', 'hammer'],
    antebrazos: ['hammer'],
    cuadriceps: ['squat', 'frontSquat', 'goblet', 'bulgarian'],
    isquios: ['rdl', 'dbRdl'],
    gluteos: ['hipThrust', 'rdl'],
    gemelos: ['calf'],
    lumbares: ['deadlift', 'rdl']
    // abdominales, oblicuos y aductores: no hay un estándar con carga confiable
  };

  // Rangos: el puntaje es un nivel continuo (1 = principiante … 5 = élite)
  // Nombres y colores al estilo de las ligas de Apex Legends
  const TIERS = [
    { id: 'novato', name: 'Novato', min: 0, color: '#8c7f6e' },
    { id: 'bronce', name: 'Bronce', min: 1, color: '#b2703f' },
    { id: 'plata', name: 'Plata', min: 2, color: '#c3ccd6' },
    { id: 'oro', name: 'Oro', min: 3, color: '#eec04a' },
    { id: 'platino', name: 'Platino', min: 3.5, color: '#3fc4cc' },
    { id: 'diamante', name: 'Diamante', min: 4, color: '#4f8df5' },
    { id: 'maestro', name: 'Maestro', min: 4.5, color: '#a85cf2' },
    { id: 'depredador', name: 'Depredador', min: 5, color: '#e5333f' }
  ];

  // McCulloch hasta los 80. Después no hay valores publicados confiables: se sigue la
  // misma pendiente de los 70–80 (+0,04 por año) hasta los 95.
  const AGE_ANCHORS = [[40, 1.0], [45, 1.052], [50, 1.13], [55, 1.22], [60, 1.34], [70, 1.645], [80, 2.05], [90, 2.455], [95, 2.66]];

  function interp(anchors, x) {
    if (x <= anchors[0][0]) return anchors[0].slice(1);
    for (let i = 1; i < anchors.length; i++) {
      const [x0, ...a] = anchors[i - 1];
      const [x1, ...b] = anchors[i];
      if (x <= x1) {
        const t = (x - x0) / (x1 - x0);
        return a.map((v, k) => v + (b[k] - v) * t);
      }
    }
    // Más allá de la última fila: extrapola con la pendiente del último tramo
    const [x0, ...a] = anchors[anchors.length - 2];
    const [x1, ...b] = anchors[anchors.length - 1];
    const t = (x - x0) / (x1 - x0);
    return a.map((v, k) => v + (b[k] - v) * t);
  }

  // Jóvenes: la fuerza sigue subiendo hasta los ~21 años. Coeficiente = fuerza relativa
  // promedio en el pico (21 años) / la de esa edad, según la curva por edad de más de un
  // millón de participaciones en powerlifting raw (DOTS promedio, Fitness Volt).
  const YOUTH_ANCHORS = [[14, 1.77], [15, 1.48], [16, 1.31], [17, 1.18], [18, 1.106], [19, 1.046], [20, 1.01], [21, 1.0]];

  function ageFactor(age) {
    if (!Number.isFinite(age)) return 1;
    if (age < 21) return interp(YOUTH_ANCHORS, Math.max(age, 14))[0];
    if (age < 40) return 1;
    return interp(AGE_ANCHORS, Math.min(age, 95))[0];
  }

  function liftIdFor(exerciseName, foldFn) {
    const f = foldFn(exerciseName);
    for (const [id, l] of Object.entries(T)) if (foldFn(l.name) === f) return id;
    for (const [name, id] of Object.entries(ALIASES)) if (foldFn(name) === f) return id;
    return null;
  }

  /** Umbrales [princ, nov, int, av, élite] en kg para ese peso corporal y sexo. */
  function thresholds(liftId, bw, sex) {
    const lift = T[liftId];
    if (!lift) return null;
    return interp(lift[sex === 'female' ? 'female' : 'male'], bw).map((v) => Math.max(0.5, v));
  }

  /** Puntaje continuo: 0–1 bajo principiante, 1–5 entre niveles, >5 sobre élite. */
  function score(liftId, e1rm, bw, sex, age) {
    const th = thresholds(liftId, bw, sex);
    if (!th) return null;
    const v = e1rm * ageFactor(age);
    if (v < th[0]) return Math.max(0, v / th[0]);
    for (let i = 1; i < th.length; i++) {
      if (v < th[i]) return i + (v - th[i - 1]) / (th[i] - th[i - 1]);
    }
    const extra = th[4] - th[3];
    return Math.min(6, 5 + (v - th[4]) / extra);
  }

  function tierFor(s) {
    let t = TIERS[0];
    for (const tier of TIERS) if (s >= tier.min) t = tier;
    return t;
  }

  /** kg de 1RM (sin ajuste de edad) necesarios para llegar al puntaje dado. */
  function kgForScore(liftId, target, bw, sex, age) {
    const th = thresholds(liftId, bw, sex);
    if (!th) return null;
    let v;
    if (target <= 1) v = th[0] * target;
    else if (target >= 5) v = th[4] + (target - 5) * (th[4] - th[3]);
    else {
      const i = Math.floor(target);
      v = th[i - 1] + (target - i) * (th[i] - th[i - 1]);
    }
    return v / ageFactor(age);
  }

  global.WTStandards = { LIFTS: T, MUSCLE_LIFTS, TIERS, ageFactor, liftIdFor, thresholds, score, tierFor, kgForScore };
})(window);
