'use strict';

/**
 * Catálogo offline: músculos, equipo, ejercicios y rutinas predefinidas.
 * Los nombres de ejercicio ya están en el formato que guarda la app (toTitleCase),
 * para que un ejercicio del catálogo y uno escrito a mano coincidan.
 *
 * Grupos de músculos con los colores de los discos de competición:
 *   empuje = rojo (25 kg), tirón = azul (20 kg), pierna = amarillo (15 kg), core = verde (10 kg).
 */
(function (global) {
  const GROUPS = [
    { id: 'empuje', name: 'Empuje', color: '#E0483E' },
    { id: 'tiron', name: 'Tirón', color: '#3D74E0' },
    { id: 'pierna', name: 'Pierna', color: '#EDBB2C' },
    { id: 'core', name: 'Core', color: '#3FA463' }
  ];

  const MUSCLES = [
    { id: 'pectoral', name: 'Pectoral', group: 'empuje' },
    { id: 'deltFront', name: 'Hombro frontal', group: 'empuje' },
    { id: 'deltLateral', name: 'Hombro lateral', group: 'empuje' },
    { id: 'deltRear', name: 'Hombro posterior', group: 'tiron' },
    { id: 'triceps', name: 'Tríceps', group: 'empuje' },
    { id: 'dorsales', name: 'Dorsales', group: 'tiron' },
    { id: 'trapecio', name: 'Trapecio y romboides', group: 'tiron' },
    { id: 'biceps', name: 'Bíceps', group: 'tiron' },
    { id: 'antebrazos', name: 'Antebrazos', group: 'tiron' },
    { id: 'cuadriceps', name: 'Cuádriceps', group: 'pierna' },
    { id: 'isquios', name: 'Isquiotibiales', group: 'pierna' },
    { id: 'gluteos', name: 'Glúteos', group: 'pierna' },
    { id: 'aductores', name: 'Aductores', group: 'pierna' },
    { id: 'gemelos', name: 'Gemelos', group: 'pierna' },
    { id: 'abdominales', name: 'Abdominales', group: 'core' },
    { id: 'oblicuos', name: 'Oblicuos', group: 'core' },
    { id: 'lumbares', name: 'Lumbares', group: 'core' }
  ];

  const EQUIPMENT = [
    { id: 'barra', name: 'Barra' },
    { id: 'mancuernas', name: 'Mancuernas' },
    { id: 'banco', name: 'Banco' },
    { id: 'trx', name: 'TRX' },
    { id: 'corporal', name: 'Peso corporal' }
  ];

  // p = músculos principales, s = secundarios, eq = equipo necesario (todo lo listado)
  const E = (name, p, s, eq, extra = {}) => ({ name, primary: p, secondary: s, equipment: eq, ...extra });

  const EXERCISES = [
    // Barra
    E('Press Banca', ['pectoral'], ['triceps', 'deltFront'], ['barra', 'banco'], { compound: true }),
    E('Press Banca Inclinado', ['pectoral', 'deltFront'], ['triceps'], ['barra', 'banco'], { compound: true }),
    E('Press Cerrado', ['triceps'], ['pectoral', 'deltFront'], ['barra', 'banco'], { compound: true }),
    E('Press Militar', ['deltFront', 'deltLateral'], ['triceps', 'trapecio', 'abdominales'], ['barra'], { compound: true }),
    E('Remo Con Barra', ['dorsales', 'trapecio'], ['deltRear', 'biceps', 'lumbares', 'antebrazos'], ['barra'], { compound: true }),
    E('Peso Muerto', ['isquios', 'gluteos', 'lumbares'], ['trapecio', 'antebrazos', 'cuadriceps'], ['barra'], { compound: true }),
    E('Peso Muerto Rumano', ['isquios', 'gluteos'], ['lumbares', 'antebrazos'], ['barra'], { compound: true }),
    E('Sentadilla Con Barra', ['cuadriceps', 'gluteos'], ['aductores', 'lumbares', 'abdominales'], ['barra'], { compound: true }),
    E('Sentadilla Frontal', ['cuadriceps'], ['gluteos', 'abdominales'], ['barra'], { compound: true }),
    E('Hip Thrust', ['gluteos'], ['isquios'], ['barra', 'banco'], { compound: true }),
    E('Zancadas Con Barra', ['cuadriceps', 'gluteos'], ['aductores', 'isquios'], ['barra'], { compound: true }),
    E('Buenos Días', ['isquios', 'lumbares'], ['gluteos'], ['barra'], { compound: true }),
    E('Curl Con Barra', ['biceps'], ['antebrazos'], ['barra']),
    E('Press Francés', ['triceps'], [], ['barra', 'banco']),
    E('Remo Al Mentón', ['deltLateral', 'trapecio'], ['biceps'], ['barra']),
    E('Elevación De Gemelos Con Barra', ['gemelos'], [], ['barra']),

    // Mancuernas
    E('Press Banca Con Mancuernas', ['pectoral'], ['triceps', 'deltFront'], ['mancuernas', 'banco'], { compound: true }),
    E('Press Inclinado Con Mancuernas', ['pectoral', 'deltFront'], ['triceps'], ['mancuernas', 'banco'], { compound: true }),
    E('Aperturas Con Mancuernas', ['pectoral'], ['deltFront'], ['mancuernas', 'banco']),
    E('Pullover Con Mancuerna', ['dorsales', 'pectoral'], ['triceps'], ['mancuernas', 'banco']),
    E('Press De Hombros Con Mancuernas', ['deltFront', 'deltLateral'], ['triceps'], ['mancuernas'], { compound: true }),
    E('Elevaciones Laterales', ['deltLateral'], ['trapecio'], ['mancuernas']),
    E('Pájaros Con Mancuernas', ['deltRear', 'trapecio'], [], ['mancuernas']),
    E('Remo Con Mancuerna', ['dorsales'], ['deltRear', 'trapecio', 'biceps'], ['mancuernas', 'banco'], { compound: true }),
    E('Encogimientos Con Mancuernas', ['trapecio'], ['antebrazos'], ['mancuernas']),
    E('Curl Con Mancuernas', ['biceps'], ['antebrazos'], ['mancuernas']),
    E('Curl Martillo', ['biceps', 'antebrazos'], [], ['mancuernas']),
    E('Curl Concentrado', ['biceps'], [], ['mancuernas', 'banco']),
    E('Extensión De Tríceps Sobre La Cabeza', ['triceps'], [], ['mancuernas']),
    E('Patada De Tríceps', ['triceps'], [], ['mancuernas']),
    E('Sentadilla Goblet', ['cuadriceps', 'gluteos'], ['aductores', 'abdominales'], ['mancuernas'], { compound: true }),
    E('Zancadas Con Mancuernas', ['cuadriceps', 'gluteos'], ['aductores'], ['mancuernas'], { compound: true }),
    E('Sentadilla Búlgara', ['cuadriceps', 'gluteos'], ['aductores', 'isquios'], ['mancuernas', 'banco'], { compound: true }),
    E('Peso Muerto Rumano Con Mancuernas', ['isquios', 'gluteos'], ['lumbares', 'antebrazos'], ['mancuernas'], { compound: true }),
    E('Step-Up Al Banco', ['cuadriceps', 'gluteos'], [], ['mancuernas', 'banco'], { compound: true }),
    E('Elevación De Gemelos', ['gemelos'], [], ['mancuernas']),
    E('Elevación De Gemelos A Una Pierna', ['gemelos'], [], ['mancuernas']),

    // TRX
    E('Remo TRX', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['trx'], { compound: true }),
    E('Flexiones TRX', ['pectoral'], ['triceps', 'deltFront', 'abdominales'], ['trx'], { compound: true }),
    E('Press De Pecho TRX', ['pectoral'], ['triceps', 'deltFront'], ['trx'], { compound: true }),
    E('Y-T TRX', ['deltRear', 'trapecio'], [], ['trx']),
    E('Curl De Bíceps TRX', ['biceps'], [], ['trx']),
    E('Extensión De Tríceps TRX', ['triceps'], [], ['trx']),
    E('Sentadilla TRX', ['cuadriceps', 'gluteos'], [], ['trx'], { compound: true }),
    E('Zancada Suspendida TRX', ['cuadriceps', 'gluteos'], ['aductores'], ['trx'], { compound: true }),
    E('Curl Femoral TRX', ['isquios'], ['gluteos'], ['trx']),
    E('Puente De Glúteos TRX', ['gluteos', 'isquios'], [], ['trx']),
    E('Rodillas Al Pecho TRX', ['abdominales'], ['deltFront'], ['trx']),
    E('Pike TRX', ['abdominales'], ['deltFront'], ['trx']),
    E('Plancha Lateral TRX', ['oblicuos'], ['abdominales'], ['trx'], { unit: 's' }),

    // Peso corporal
    E('Flexiones', ['pectoral'], ['triceps', 'deltFront'], ['corporal'], { compound: true }),
    E('Fondos En Banco', ['triceps'], ['pectoral', 'deltFront'], ['banco'], { compound: true }),
    E('Plancha', ['abdominales'], ['oblicuos', 'deltFront'], ['corporal'], { unit: 's' }),
    E('Crunch', ['abdominales'], [], ['corporal']),
    E('Elevación De Piernas', ['abdominales'], ['oblicuos'], ['banco']),
    E('Giros Rusos', ['oblicuos'], ['abdominales'], ['corporal']),
    E('Superman', ['lumbares'], ['gluteos'], ['corporal']),
    E('Puente De Glúteos', ['gluteos'], ['isquios'], ['corporal'])
  ];

  // Rutinas para barra + mancuernas + banco + TRX. reps es texto (rango), rest en segundos.
  const R = (ex, sets, reps, rest = 90) => ({ name: ex, sets, reps, rest });

  const ROUTINES = [
    {
      id: 'full-a',
      name: 'Cuerpo completo A',
      desc: 'Lo básico en 50 minutos. Alterna con la B dos o tres veces por semana.',
      minutes: 50,
      items: [
        R('Sentadilla Goblet', 3, '8–10', 120),
        R('Press Banca', 4, '6–8', 150),
        R('Remo Con Mancuerna', 3, '8–12'),
        R('Press De Hombros Con Mancuernas', 3, '8–10'),
        R('Curl Martillo', 2, '10–12', 60),
        R('Rodillas Al Pecho TRX', 3, '10–15', 60)
      ]
    },
    {
      id: 'full-b',
      name: 'Cuerpo completo B',
      desc: 'Bisagra de cadera, empuje inclinado y tirón con TRX.',
      minutes: 50,
      items: [
        R('Peso Muerto Rumano', 3, '6–8', 150),
        R('Press Inclinado Con Mancuernas', 3, '8–10'),
        R('Remo TRX', 3, '10–12'),
        R('Sentadilla Búlgara', 3, '8–10', 90),
        R('Press Francés', 3, '10–12', 60),
        R('Plancha', 3, '30–45 s', 60)
      ]
    },
    {
      id: 'empuje',
      name: 'Empuje',
      desc: 'Pectoral, hombros y tríceps.',
      minutes: 55,
      items: [
        R('Press Banca', 4, '5–8', 150),
        R('Press Inclinado Con Mancuernas', 3, '8–10'),
        R('Press Militar', 3, '6–8', 120),
        R('Elevaciones Laterales', 3, '12–15', 60),
        R('Fondos En Banco', 3, '10–15', 60),
        R('Extensión De Tríceps TRX', 3, '10–12', 60)
      ]
    },
    {
      id: 'tiron',
      name: 'Tirón',
      desc: 'Espalda, hombro posterior y bíceps.',
      minutes: 50,
      items: [
        R('Remo Con Barra', 4, '6–8', 150),
        R('Remo Con Mancuerna', 3, '8–12'),
        R('Remo TRX', 3, '10–15'),
        R('Pájaros Con Mancuernas', 3, '12–15', 60),
        R('Curl Con Barra', 3, '8–10', 60),
        R('Curl Martillo', 2, '10–12', 60)
      ]
    },
    {
      id: 'pierna',
      name: 'Pierna',
      desc: 'Cuádriceps, isquios, glúteos y gemelos.',
      minutes: 55,
      items: [
        R('Sentadilla Frontal', 4, '6–8', 150),
        R('Peso Muerto Rumano', 3, '8–10', 120),
        R('Sentadilla Búlgara', 3, '8–10'),
        R('Hip Thrust', 3, '8–12'),
        R('Curl Femoral TRX', 3, '10–12', 60),
        R('Elevación De Gemelos Con Barra', 4, '10–15', 60)
      ]
    },
    {
      id: 'trx',
      name: 'TRX en 25 minutos',
      desc: 'Solo con el TRX, para días con poco tiempo o fuera de casa.',
      minutes: 25,
      items: [
        R('Remo TRX', 3, '12', 45),
        R('Flexiones TRX', 3, '10–12', 45),
        R('Sentadilla TRX', 3, '15', 45),
        R('Curl Femoral TRX', 3, '12', 45),
        R('Y-T TRX', 2, '12', 45),
        R('Rodillas Al Pecho TRX', 3, '12', 45)
      ]
    }
  ];

  const foldName = (s) => String(s || '')
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const byFold = new Map(EXERCISES.map((e) => [foldName(e.name), e]));
  const muscleById = new Map(MUSCLES.map((m) => [m.id, m]));
  const groupById = new Map(GROUPS.map((g) => [g.id, g]));

  global.WTCatalog = {
    GROUPS,
    MUSCLES,
    EQUIPMENT,
    EXERCISES,
    ROUTINES,
    foldName,
    findExercise: (name) => byFold.get(foldName(name)) || null,
    muscle: (id) => muscleById.get(id) || null,
    group: (id) => groupById.get(id) || null,
    muscleColor: (id) => {
      const m = muscleById.get(id);
      return m ? groupById.get(m.group).color : '#888';
    }
  };
})(window);
