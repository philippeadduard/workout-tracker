'use strict';

/**
 * Catálogo offline: músculos, equipo, ejercicios y rutinas predefinidas.
 * Los nombres de ejercicio ya están en el formato que guarda la app (toTitleCase),
 * para que un ejercicio del catálogo y uno escrito a mano coincidan.
 *
 * Grupos de músculos con los colores de los discos de competición:
 *   empuje = rojo (25 kg), tirón = azul (20 kg), pierna = amarillo (15 kg), abdominales = verde (10 kg),
 *   espalda baja = blanco (5 kg).
 */
(function (global) {
  const GROUPS = [
    { id: 'empuje', name: 'Empuje', color: '#ff4655' },
    { id: 'tiron', name: 'Tirón', color: '#ff4655' },
    { id: 'pierna', name: 'Pierna', color: '#ff4655' },
    { id: 'core', name: 'Abdominales', color: '#ff4655' },
    { id: 'espalda', name: 'Espalda baja', color: '#ff4655' }
  ];

  const MUSCLES = [
    { id: 'pectoral', name: 'Pectoral', group: 'empuje' },
    { id: 'serratos', name: 'Serratos', group: 'empuje' },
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
    { id: 'abductores', name: 'Abductores', group: 'pierna' },
    { id: 'gemelos', name: 'Gemelos', group: 'pierna' },
    { id: 'abdominales', name: 'Abdominales', group: 'core' },
    { id: 'oblicuos', name: 'Oblicuos', group: 'core' },
    { id: 'lumbares', name: 'Lumbares', group: 'espalda' }
  ];

  // `group`: bajo qué título va en Mi equipo y en la bienvenida. `alt`: qué incluye, si el nombre no basta
  const EQUIPMENT = [
    { id: 'barra', name: 'Barra', group: 'Lo básico' },
    { id: 'mancuernas', name: 'Mancuernas', group: 'Lo básico' },
    { id: 'pesarusa', name: 'Pesa rusa', group: 'Lo básico' },
    { id: 'banco', name: 'Banco', group: 'Lo básico' },
    { id: 'dominadas', name: 'Barra de dominadas', group: 'Lo básico' },
    { id: 'polea', name: 'Polea', alt: 'Jalones, remo, tríceps', group: 'Lo básico' },
    { id: 'trx', name: 'TRX', group: 'Lo básico' },
    { id: 'banda', name: 'Banda elástica', group: 'Lo básico' },
    { id: 'corporal', name: 'Peso corporal', group: 'Lo básico' },
    // Cada máquina va aparte: hay quien tiene una sola en la casa. `alt` también sirve para buscarla
    { id: 'caminadora', name: 'Caminadora', alt: 'O trotadora', group: 'Máquinas de cardio' },
    { id: 'eliptica', name: 'Elíptica', group: 'Máquinas de cardio' },
    { id: 'spinning', name: 'Bici de spinning', group: 'Máquinas de cardio' },
    { id: 'bici', name: 'Bici estática', alt: 'Vertical o reclinada', group: 'Máquinas de cardio' },
    { id: 'remoerg', name: 'Remo de cardio', alt: 'Ergómetro', group: 'Máquinas de cardio' },
    { id: 'escaladora', name: 'Escaladora', alt: 'De peldaños', group: 'Máquinas de cardio' },
    { id: 'airbike', name: 'Air bike', alt: 'Con aspas, Assault', group: 'Máquinas de cardio' },
    { id: 'ski', name: 'SkiErg', alt: 'Esquí de tirar', group: 'Máquinas de cardio' },
    { id: 'cuerda', name: 'Cuerda para saltar', group: 'Máquinas de cardio' },
    { id: 'prensa', name: 'Prensa', alt: 'De piernas', group: 'Máquinas de fuerza' },
    { id: 'hack', name: 'Sentadilla guiada', alt: 'Hack, péndulo, en V', group: 'Máquinas de fuerza' },
    { id: 'cuadmaq', name: 'Extensión de piernas', alt: 'Cuádriceps', group: 'Máquinas de fuerza' },
    { id: 'femoralmaq', name: 'Curl femoral', alt: 'Sentado, acostado o de pie', group: 'Máquinas de fuerza' },
    { id: 'aductormaq', name: 'Aductor y abductor', alt: 'Cerrar y abrir piernas', group: 'Máquinas de fuerza' },
    { id: 'gluteomaq', name: 'Glúteos', alt: 'Patada y hip thrust', group: 'Máquinas de fuerza' },
    { id: 'gemelomaq', name: 'Gemelos', alt: 'De pie, sentado, tibiales', group: 'Máquinas de fuerza' },
    { id: 'pechomaq', name: 'Press de pecho', alt: 'Plano, inclinado, declinado', group: 'Máquinas de fuerza' },
    { id: 'pecdeck', name: 'Pec deck', alt: 'Mariposa', group: 'Máquinas de fuerza' },
    { id: 'hombromaq', name: 'Hombros', alt: 'Press, laterales, trapecio', group: 'Máquinas de fuerza' },
    { id: 'remomaq', name: 'Remo con peso', alt: 'Para la espalda', group: 'Máquinas de fuerza' },
    { id: 'jalonmaq', name: 'Jalón con palancas', alt: 'Y pullover, sin polea', group: 'Máquinas de fuerza' },
    { id: 'asistida', name: 'Dominadas asistidas', alt: 'Y fondos, gravitron', group: 'Máquinas de fuerza' },
    { id: 'brazomaq', name: 'Brazos', alt: 'Bíceps, tríceps, agarre', group: 'Máquinas de fuerza' },
    { id: 'abdomenmaq', name: 'Abdomen', alt: 'Crunch y rotación', group: 'Máquinas de fuerza' },
    { id: 'lumbarmaq', name: 'Espalda baja', alt: 'Lumbares, GHD', group: 'Máquinas de fuerza' },
    { id: 'smith', name: 'Máquina Smith', alt: 'Multipower, barra con guías', group: 'Máquinas de fuerza' },
    { id: 'barraz', name: 'Barra Z', group: 'Barras especiales' },
    { id: 'hexagonal', name: 'Barra hexagonal', group: 'Barras especiales' },
    { id: 'paralelas', name: 'Paralelas', group: 'Calistenia' },
    { id: 'anillas', name: 'Anillas', group: 'Calistenia' },
    { id: 'rueda', name: 'Rueda abdominal', group: 'Calistenia' },
    { id: 'cajon', name: 'Cajón de salto', group: 'CrossFit y Hyrox' },
    { id: 'balon', name: 'Balón medicinal', group: 'CrossFit y Hyrox' },
    { id: 'saco', name: 'Saco de arena', group: 'CrossFit y Hyrox' },
    { id: 'trineo', name: 'Trineo', group: 'CrossFit y Hyrox' },
    { id: 'neumatico', name: 'Neumático', group: 'CrossFit y Hyrox' },
    { id: 'cuerdas', name: 'Cuerdas de batalla', group: 'CrossFit y Hyrox' },
    { id: 'trepar', name: 'Cuerda para trepar', group: 'CrossFit y Hyrox' }
  ];

  const MACHINES = EQUIPMENT.filter((e) => e.group === 'Máquinas de fuerza' && e.id !== 'smith').map((e) => e.id);
  /** Hasta la v3.23 había una sola pieza, 'maquinas': quien la tenía marcada queda con todas las de fuerza. */
  const splitMachines = (eq) => (eq.includes('maquinas') ? [...new Set(eq.filter((id) => id !== 'maquinas').concat(MACHINES))] : eq);

  // p = músculos principales, s = secundarios, eq = equipo necesario (todo lo listado)
  const E = (name, p, s, eq, extra = {}) => ({ name, primary: p, secondary: s, equipment: eq, ...extra });

  const EXERCISES = [
    // Barra
    E('Press Banca', ['pectoral'], ['triceps', 'deltFront'], ['barra', 'banco'], { compound: true }),
    E('Press Banca Inclinado', ['pectoral', 'deltFront'], ['triceps'], ['barra', 'banco'], { compound: true }),
    E('Press Cerrado', ['triceps'], ['pectoral', 'deltFront'], ['barra', 'banco'], { compound: true }),
    E('Press Militar', ['deltFront', 'deltLateral'], ['triceps', 'trapecio', 'abdominales', 'serratos'], ['barra'], { compound: true }),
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
    E('Remo Pendlay', ['dorsales', 'trapecio'], ['deltRear', 'biceps', 'lumbares'], ['barra'], { compound: true }),
    E('Push Press', ['deltFront', 'deltLateral'], ['triceps', 'cuadriceps', 'trapecio'], ['barra'], { compound: true }),
    E('Peso Muerto Sumo', ['gluteos', 'aductores', 'cuadriceps'], ['isquios', 'lumbares', 'trapecio'], ['barra'], { compound: true }),
    E('Puente De Glúteos Con Barra', ['gluteos'], ['isquios'], ['barra'], { compound: true }),
    E('Zancada Inversa Con Barra', ['gluteos', 'cuadriceps'], ['isquios', 'aductores'], ['barra'], { compound: true }),
    E('Encogimientos Con Barra', ['trapecio'], ['antebrazos'], ['barra']),
    E('Curl Inverso Con Barra', ['antebrazos', 'biceps'], [], ['barra']),
    E('Curl De Muñeca Con Barra', ['antebrazos'], [], ['barra', 'banco']),
    E('Extensión De Muñeca Con Barra', ['antebrazos'], [], ['barra', 'banco']),
    E('Curl De Muñeca Tras La Espalda', ['antebrazos'], [], ['barra']),
    E('Elevación De Gemelos Sentado Con Barra', ['gemelos'], [], ['barra', 'banco']),
    E('Rueda Abdominal Con Barra', ['abdominales'], ['dorsales', 'deltFront'], ['barra']),

    // Mancuernas
    E('Press Banca Con Mancuernas', ['pectoral'], ['triceps', 'deltFront'], ['mancuernas', 'banco'], { compound: true }),
    E('Press Inclinado Con Mancuernas', ['pectoral', 'deltFront'], ['triceps'], ['mancuernas', 'banco'], { compound: true }),
    E('Aperturas Con Mancuernas', ['pectoral'], ['deltFront'], ['mancuernas', 'banco']),
    E('Pullover Con Mancuerna', ['dorsales', 'pectoral'], ['triceps', 'serratos'], ['mancuernas', 'banco']),
    E('Press De Hombros Con Mancuernas', ['deltFront', 'deltLateral'], ['triceps', 'serratos'], ['mancuernas'], { compound: true }),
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
    E('Sentadilla Búlgara', ['cuadriceps', 'gluteos'], ['aductores', 'isquios', 'abductores'], ['mancuernas', 'banco'], { compound: true }),
    E('Sentadilla Búlgara Con Barra', ['cuadriceps', 'gluteos'], ['aductores', 'isquios', 'abductores'], ['barra', 'banco'], { compound: true }),
    E('Peso Muerto Rumano Con Mancuernas', ['isquios', 'gluteos'], ['lumbares', 'antebrazos'], ['mancuernas'], { compound: true }),
    E('Step-Up Al Banco', ['cuadriceps', 'gluteos'], [], ['mancuernas', 'banco'], { compound: true }),
    E('Elevación De Gemelos', ['gemelos'], [], ['mancuernas']),
    E('Elevación De Gemelos A Una Pierna', ['gemelos'], [], ['mancuernas']),
    E('Press En El Suelo Con Mancuernas', ['pectoral'], ['triceps', 'deltFront'], ['mancuernas'], { compound: true }),
    E('Aperturas Inclinadas Con Mancuernas', ['pectoral'], ['deltFront'], ['mancuernas', 'banco']),
    E('Press Arnold', ['deltFront', 'deltLateral'], ['triceps'], ['mancuernas'], { compound: true }),
    E('Elevaciones Frontales', ['deltFront'], ['deltLateral'], ['mancuernas']),
    E('Remo Con Pecho Apoyado', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['mancuernas', 'banco'], { compound: true }),
    E('Remo Renegado', ['dorsales'], ['abdominales', 'oblicuos', 'biceps'], ['mancuernas'], { compound: true }),
    E('Pájaros En Banco Inclinado', ['deltRear'], ['trapecio'], ['mancuernas', 'banco']),
    E('Curl Inclinado Con Mancuernas', ['biceps'], [], ['mancuernas', 'banco']),
    E('Curl Zottman', ['biceps', 'antebrazos'], [], ['mancuernas']),
    E('Curl De Muñeca Con Mancuernas', ['antebrazos'], [], ['mancuernas', 'banco']),
    E('Extensión De Muñeca Con Mancuernas', ['antebrazos'], [], ['mancuernas', 'banco']),
    E('Curl Inverso Con Mancuernas', ['antebrazos', 'biceps'], [], ['mancuernas']),
    E('Giro De Muñeca Con Mancuerna', ['antebrazos'], [], ['mancuernas', 'banco']),
    E('Press Francés Con Mancuernas', ['triceps'], [], ['mancuernas', 'banco']),
    E('Press Cerrado Con Mancuernas', ['triceps', 'pectoral'], ['deltFront'], ['mancuernas', 'banco'], { compound: true }),
    E('Sentadilla Sumo Con Mancuerna', ['aductores', 'gluteos'], ['cuadriceps'], ['mancuernas'], { compound: true }),
    E('Zancada Inversa Con Mancuernas', ['gluteos', 'cuadriceps'], ['isquios', 'aductores'], ['mancuernas'], { compound: true }),
    E('Zancada Lateral Con Mancuerna', ['aductores', 'cuadriceps'], ['gluteos'], ['mancuernas'], { compound: true }),
    E('Peso Muerto A Una Pierna Con Mancuerna', ['isquios', 'gluteos'], ['lumbares', 'abductores'], ['mancuernas']),
    E('Hip Thrust Con Mancuerna', ['gluteos'], ['isquios'], ['mancuernas', 'banco']),
    E('Paseo Del Granjero', ['antebrazos', 'trapecio'], ['abdominales', 'oblicuos'], ['mancuernas'], { unit: 's' }),
    E('Leñador Con Mancuerna', ['oblicuos'], ['abdominales'], ['mancuernas']),
    E('Flexión Lateral Con Mancuerna', ['oblicuos'], [], ['mancuernas']),
    E('Elevación De Gemelos Sentado Con Mancuernas', ['gemelos'], [], ['mancuernas', 'banco']),

    // TRX
    E('Remo TRX', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['trx'], { compound: true }),
    E('Flexiones TRX', ['pectoral'], ['triceps', 'deltFront', 'abdominales', 'serratos'], ['trx'], { compound: true }),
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
    E('Plancha Lateral TRX', ['oblicuos'], ['abdominales', 'abductores'], ['trx'], { unit: 's' }),
    E('Face Pull TRX', ['deltRear', 'trapecio'], [], ['trx']),
    E('Remo Ancho TRX', ['deltRear', 'trapecio'], ['dorsales'], ['trx'], { compound: true }),
    E('Remo A Un Brazo TRX', ['dorsales'], ['biceps', 'oblicuos'], ['trx'], { compound: true }),
    E('Pullover TRX', ['dorsales'], ['abdominales', 'triceps'], ['trx']),
    E('Aperturas TRX', ['pectoral'], ['deltFront'], ['trx']),
    E('Sentadilla Pistol TRX', ['cuadriceps', 'gluteos'], ['aductores', 'abductores'], ['trx'], { compound: true }),
    E('Peso Muerto A Una Pierna TRX', ['isquios', 'gluteos'], ['lumbares', 'abductores'], ['trx']),
    E('Escaladores TRX', ['abdominales'], ['deltFront', 'oblicuos'], ['trx']),
    E('Rotación De Tronco TRX', ['oblicuos'], ['abdominales'], ['trx']),
    E('Elevación De Gemelos TRX', ['gemelos'], [], ['trx']),

    // Peso corporal
    E('Flexiones', ['pectoral'], ['triceps', 'deltFront', 'serratos'], ['corporal'], { compound: true }),
    E('Fondos En Banco', ['triceps'], ['pectoral', 'deltFront'], ['banco'], { compound: true }),
    E('Plancha', ['abdominales'], ['oblicuos', 'deltFront'], ['corporal'], { unit: 's' }),
    E('Crunch', ['abdominales'], [], ['corporal']),
    E('Abdominal Completo', ['abdominales'], [], ['corporal']),
    E('Elevación De Piernas', ['abdominales'], ['oblicuos'], ['banco']),
    E('Giros Rusos', ['oblicuos'], ['abdominales'], ['corporal']),
    E('Superman', ['lumbares'], ['gluteos'], ['corporal']),
    E('Puente De Glúteos', ['gluteos'], ['isquios'], ['corporal']),
    E('Flexiones Diamante', ['triceps'], ['pectoral', 'deltFront'], ['corporal'], { compound: true }),
    E('Flexiones Declinadas', ['pectoral', 'deltFront'], ['triceps', 'serratos'], ['banco'], { compound: true }),
    E('Flexiones Pike', ['deltFront'], ['triceps', 'deltLateral', 'serratos'], ['corporal'], { compound: true }),
    E('Crunch Inverso', ['abdominales'], [], ['corporal']),
    E('Bicicleta', ['oblicuos', 'abdominales'], [], ['corporal']),
    E('Hollow Hold', ['abdominales'], [], ['corporal'], { unit: 's' }),
    E('Escaladores', ['abdominales'], ['deltFront', 'oblicuos'], ['corporal']),
    E('Plancha Lateral', ['oblicuos'], ['abdominales', 'abductores'], ['corporal'], { unit: 's' }),
    E('Hiperextensiones En Banco', ['lumbares', 'gluteos'], ['isquios'], ['banco']),
    E('Bird Dog', ['lumbares'], ['gluteos', 'abdominales'], ['corporal']),

    // v2.7.1. Colgado de una barra fija: cuenta como peso corporal; los kilos son el lastre
    E('Dominadas', ['dorsales'], ['biceps', 'trapecio', 'antebrazos'], ['dominadas'], { compound: true }),
    E('Dominadas Supinas', ['dorsales', 'biceps'], ['trapecio', 'antebrazos'], ['dominadas'], { compound: true }),
    E('Dominadas Neutras', ['dorsales'], ['biceps', 'trapecio', 'antebrazos'], ['dominadas'], { compound: true }),
    E('Dominadas Negativas', ['dorsales'], ['biceps', 'trapecio'], ['dominadas'], { compound: true }),
    E('Elevación De Piernas Colgado', ['abdominales'], ['oblicuos', 'antebrazos'], ['dominadas']),
    E('Rodillas Al Pecho Colgado', ['abdominales'], ['antebrazos'], ['dominadas']),
    E('Colgarse De La Barra', ['antebrazos'], ['dorsales'], ['dominadas'], { unit: 's' }),
    E('Colgarse Con Toalla', ['antebrazos'], ['dorsales'], ['dominadas'], { unit: 's' }),
    E('Remo Invertido', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['barra'], { compound: true }),
    // Flexiones
    E('Flexiones Inclinadas', ['pectoral'], ['triceps', 'deltFront'], ['banco'], { compound: true }),
    E('Flexiones Abiertas', ['pectoral'], ['deltFront', 'triceps'], ['corporal'], { compound: true }),
    E('Flexiones De Rodillas', ['pectoral'], ['triceps', 'deltFront'], ['corporal'], { compound: true }),
    E('Flexiones Arquero', ['pectoral'], ['triceps', 'deltFront', 'abdominales'], ['corporal'], { compound: true }),
    E('Flexiones Profundas Con Mancuernas', ['pectoral'], ['triceps', 'deltFront'], ['mancuernas'], { compound: true }),
    // Pierna sin peso
    E('Sentadilla Libre', ['cuadriceps', 'gluteos'], ['aductores'], ['corporal'], { compound: true }),
    E('Sentadilla Búlgara Sin Peso', ['cuadriceps', 'gluteos'], ['aductores', 'isquios', 'abductores'], ['banco'], { compound: true }),
    E('Sentadilla Pistol', ['cuadriceps', 'gluteos'], ['aductores', 'abductores'], ['corporal'], { compound: true }),
    E('Sentadilla Cosaca', ['aductores', 'cuadriceps'], ['gluteos'], ['corporal'], { compound: true }),
    E('Sentadilla Con Salto', ['cuadriceps', 'gluteos'], ['gemelos'], ['corporal'], { compound: true }),
    E('Sentadilla En La Pared', ['cuadriceps'], ['gluteos'], ['corporal'], { unit: 's' }),
    E('Zancadas Sin Peso', ['cuadriceps', 'gluteos'], ['aductores'], ['corporal'], { compound: true }),
    E('Zancada Inversa Sin Peso', ['gluteos', 'cuadriceps'], ['isquios', 'aductores'], ['corporal'], { compound: true }),
    E('Puente De Glúteos A Una Pierna', ['gluteos'], ['isquios', 'abductores'], ['corporal']),
    E('Hip Thrust A Una Pierna', ['gluteos'], ['isquios', 'abductores'], ['banco']),
    E('Curl Nórdico', ['isquios'], ['gluteos'], ['corporal']),
    E('Elevación De Gemelos Sin Peso', ['gemelos'], [], ['corporal']),
    // Más con mancuernas
    E('Sentadilla Con Mancuernas', ['cuadriceps', 'gluteos'], ['aductores'], ['mancuernas'], { compound: true }),
    E('Zancadas Caminando Con Mancuernas', ['cuadriceps', 'gluteos'], ['aductores', 'isquios'], ['mancuernas'], { compound: true }),
    E('Peso Muerto Con Mancuernas', ['isquios', 'gluteos', 'lumbares'], ['trapecio', 'antebrazos', 'cuadriceps'], ['mancuernas'], { compound: true }),
    E('Puente De Glúteos Con Mancuerna', ['gluteos'], ['isquios'], ['mancuernas']),
    E('Remo Inclinado Con Mancuernas', ['dorsales', 'trapecio'], ['deltRear', 'biceps', 'lumbares'], ['mancuernas'], { compound: true }),
    E('Press De Hombros Sentado Con Mancuernas', ['deltFront', 'deltLateral'], ['triceps', 'serratos'], ['mancuernas', 'banco'], { compound: true }),
    E('Remo Al Mentón Con Mancuernas', ['deltLateral', 'trapecio'], ['biceps'], ['mancuernas']),
    E('Thruster Con Mancuernas', ['cuadriceps', 'deltFront'], ['gluteos', 'triceps'], ['mancuernas'], { compound: true }),
    E('Curl Araña Con Mancuernas', ['biceps'], [], ['mancuernas', 'banco']),
    E('Curl Predicador Con Mancuerna', ['biceps'], [], ['mancuernas', 'banco']),
    E('Rotación Externa Con Mancuerna', ['deltRear'], [], ['mancuernas']),
    E('Crunch Con Mancuerna', ['abdominales'], [], ['mancuernas']),
    E('Abdominal Completo Con Mancuerna', ['abdominales'], [], ['mancuernas']),
    // Abdominales
    // Pesa rusa (kettlebell)
    E('Swing Con Pesa Rusa', ['gluteos', 'isquios'], ['lumbares', 'trapecio'], ['pesarusa'], { compound: true }),
    E('Sentadilla Goblet Con Pesa Rusa', ['cuadriceps', 'gluteos'], ['aductores', 'abdominales'], ['pesarusa'], { compound: true }),
    E('Peso Muerto Con Pesa Rusa', ['gluteos', 'isquios'], ['lumbares', 'antebrazos'], ['pesarusa'], { compound: true }),
    E('Peso Muerto A Una Pierna Con Pesa Rusa', ['isquios', 'gluteos'], ['lumbares', 'abductores'], ['pesarusa'], { compound: true }),
    E('Zancadas Con Pesa Rusa', ['cuadriceps', 'gluteos'], ['aductores', 'isquios'], ['pesarusa'], { compound: true }),
    E('Zancada Inversa Con Pesa Rusa', ['gluteos', 'cuadriceps'], ['isquios', 'aductores'], ['pesarusa'], { compound: true }),
    E('Zancada Lateral Con Pesa Rusa', ['aductores', 'cuadriceps'], ['gluteos'], ['pesarusa'], { compound: true }),
    E('Remo Con Pesa Rusa', ['dorsales'], ['deltRear', 'trapecio', 'biceps'], ['pesarusa'], { compound: true }),
    E('Press De Hombros Con Pesa Rusa', ['deltFront', 'deltLateral'], ['triceps'], ['pesarusa'], { compound: true }),
    E('Press En El Suelo Con Pesa Rusa', ['pectoral'], ['triceps', 'deltFront'], ['pesarusa'], { compound: true }),
    E('Clean Con Pesa Rusa', ['gluteos', 'trapecio'], ['isquios', 'antebrazos'], ['pesarusa'], { compound: true }),
    E('Clean Y Press Con Pesa Rusa', ['deltFront', 'gluteos'], ['triceps', 'trapecio'], ['pesarusa'], { compound: true }),
    E('Snatch Con Pesa Rusa', ['gluteos', 'deltFront'], ['trapecio', 'isquios'], ['pesarusa'], { compound: true }),
    E('Levantamiento Turco Con Pesa Rusa', ['abdominales', 'deltFront'], ['gluteos', 'oblicuos'], ['pesarusa'], { compound: true }),
    E('Halo Con Pesa Rusa', ['deltLateral'], ['trapecio', 'abdominales'], ['pesarusa']),
    E('Encogimientos Con Pesa Rusa', ['trapecio'], ['antebrazos'], ['pesarusa']),
    E('Curl Con Pesa Rusa', ['biceps'], ['antebrazos'], ['pesarusa']),
    E('Extensión De Tríceps Con Pesa Rusa', ['triceps'], [], ['pesarusa']),
    E('Puente De Glúteos Con Pesa Rusa', ['gluteos'], ['isquios'], ['pesarusa']),
    E('Elevación De Gemelos Con Pesa Rusa', ['gemelos'], [], ['pesarusa']),
    E('Giros Rusos Con Pesa Rusa', ['oblicuos'], ['abdominales'], ['pesarusa']),
    E('Paseo Del Granjero Con Pesa Rusa', ['antebrazos', 'trapecio'], ['abdominales', 'oblicuos'], ['pesarusa'], { unit: 's' }),
    E('Dead Bug', ['abdominales'], ['oblicuos'], ['corporal']),
    E('Abdominales En V', ['abdominales'], [], ['corporal']),
    E('Toques De Talón', ['oblicuos'], ['abdominales'], ['corporal']),

    // v3.1.0. Polea: van al final para que las sugerencias no cambien
    E('Jalón Al Pecho', ['dorsales'], ['biceps', 'trapecio'], ['polea'], { compound: true }),
    E('Jalón Agarre Cerrado', ['dorsales'], ['biceps', 'trapecio'], ['polea'], { compound: true }),
    E('Jalón Supino', ['dorsales'], ['biceps', 'trapecio'], ['polea'], { compound: true }),
    E('Jalón A Un Brazo', ['dorsales'], ['biceps'], ['polea'], { compound: true }),
    E('Pullover En Polea', ['dorsales'], ['triceps', 'abdominales'], ['polea']),
    E('Remo Sentado En Polea', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['polea'], { compound: true }),
    E('Remo A Un Brazo En Polea', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['polea'], { compound: true }),
    E('Face Pull En Polea', ['deltRear', 'trapecio'], ['biceps'], ['polea']),
    E('Pájaros En Polea', ['deltRear'], ['trapecio'], ['polea']),
    E('Rotación Externa En Polea', ['deltRear'], [], ['polea']),
    E('Encogimientos En Polea', ['trapecio'], ['antebrazos'], ['polea']),
    E('Remo Al Mentón En Polea', ['deltLateral', 'trapecio'], ['biceps'], ['polea']),
    E('Cruce De Poleas', ['pectoral'], ['deltFront'], ['polea']),
    E('Cruce De Polea Alta A Baja', ['pectoral'], ['deltFront'], ['polea']),
    E('Cruce De Polea Baja A Alta', ['pectoral'], ['deltFront'], ['polea']),
    E('Press De Pecho En Polea', ['pectoral'], ['triceps', 'deltFront'], ['polea'], { compound: true }),
    E('Elevación Lateral En Polea', ['deltLateral'], [], ['polea']),
    E('Elevación Frontal En Polea', ['deltFront'], [], ['polea']),
    E('Extensión De Tríceps En Polea', ['triceps'], [], ['polea']),
    E('Extensión De Tríceps Con Cuerda', ['triceps'], [], ['polea']),
    E('Extensión De Tríceps Sobre La Cabeza En Polea', ['triceps'], [], ['polea']),
    E('Extensión De Tríceps A Un Brazo En Polea', ['triceps'], [], ['polea']),
    E('Patada De Tríceps En Polea', ['triceps'], [], ['polea']),
    E('Curl En Polea', ['biceps'], ['antebrazos'], ['polea']),
    E('Curl Martillo Con Cuerda', ['biceps', 'antebrazos'], [], ['polea']),
    E('Curl A Un Brazo En Polea', ['biceps'], ['antebrazos'], ['polea']),
    E('Curl Bayesian En Polea', ['biceps'], ['antebrazos'], ['polea']),
    E('Curl Inverso En Polea', ['antebrazos', 'biceps'], [], ['polea']),
    E('Curl De Muñeca En Polea', ['antebrazos'], [], ['polea']),
    E('Crunch En Polea', ['abdominales'], ['oblicuos'], ['polea']),
    E('Leñador En Polea', ['oblicuos'], ['abdominales'], ['polea']),
    E('Press Pallof', ['oblicuos'], ['abdominales'], ['polea']),
    E('Patada De Glúteo En Polea', ['gluteos'], ['isquios'], ['polea']),
    E('Pull Through En Polea', ['gluteos', 'isquios'], ['lumbares'], ['polea'], { compound: true }),
    E('Abducción De Cadera En Polea', ['abductores'], ['gluteos'], ['polea']),
    E('Aducción De Cadera En Polea', ['aductores'], [], ['polea']),
    E('Curl Femoral En Polea', ['isquios'], ['gemelos'], ['polea']),

    // v3.8.0. Serratos y abductores son músculos aparte. También van al final
    E('Flexión Escapular', ['serratos'], ['pectoral'], ['corporal']),
    E('Plancha Escapular', ['serratos'], ['abdominales'], ['corporal']),
    E('Press Escapular Con Mancuernas', ['serratos'], ['pectoral'], ['mancuernas', 'banco']),
    E('Press Escapular En Polea', ['serratos'], ['pectoral'], ['polea']),
    E('Abducción De Cadera Acostado', ['abductores'], ['gluteos'], ['corporal']),
    E('Almeja', ['abductores'], ['gluteos'], ['corporal']),
    E('Abducción De Cadera Con Mancuerna', ['abductores'], ['gluteos'], ['mancuernas']),
    E('Plancha Lateral Con Pierna Arriba', ['abductores', 'oblicuos'], ['abdominales'], ['corporal'], { unit: 's' }),
    E('Plancha Copenhagen', ['aductores'], ['oblicuos', 'abductores'], ['banco'], { unit: 's' }),

    // Máquinas, calistenia, CrossFit y Hyrox. Al final, para que las sugerencias no cambien.
    // El cardio (remo, SkiErg, bicicleta, saltar la cuerda) no va: se mide en distancia o minutos, no en series
    // Máquinas
    E('Prensa De Piernas', ['cuadriceps', 'gluteos'], ['aductores', 'isquios'], ['prensa'], { compound: true }),
    E('Prensa De Piernas A Una Pierna', ['cuadriceps', 'gluteos'], ['aductores', 'abductores'], ['prensa'], { compound: true }),
    E('Sentadilla Hack En Máquina', ['cuadriceps'], ['gluteos', 'aductores'], ['hack'], { compound: true }),
    E('Sentadilla Péndulo En Máquina', ['cuadriceps'], ['gluteos'], ['hack'], { compound: true }),
    E('Sentadilla Con Cinturón En Máquina', ['cuadriceps', 'gluteos'], ['aductores'], ['hack'], { compound: true }),
    E('Extensión De Cuádriceps En Máquina', ['cuadriceps'], [], ['cuadmaq']),
    E('Extensión De Cuádriceps A Una Pierna En Máquina', ['cuadriceps'], [], ['cuadmaq']),
    E('Curl Femoral Sentado En Máquina', ['isquios'], ['gemelos'], ['femoralmaq']),
    E('Curl Femoral Acostado En Máquina', ['isquios'], ['gemelos'], ['femoralmaq']),
    E('Curl Femoral De Pie En Máquina', ['isquios'], ['gemelos'], ['femoralmaq']),
    E('Aducción De Cadera En Máquina', ['aductores'], [], ['aductormaq']),
    E('Abducción De Cadera En Máquina', ['abductores'], ['gluteos'], ['aductormaq']),
    E('Patada De Glúteo En Máquina', ['gluteos'], ['isquios'], ['gluteomaq']),
    E('Hip Thrust En Máquina', ['gluteos'], ['isquios'], ['gluteomaq'], { compound: true }),
    E('Elevación De Gemelos En Máquina', ['gemelos'], [], ['gemelomaq']),
    E('Elevación De Gemelos Sentado En Máquina', ['gemelos'], [], ['gemelomaq']),
    E('Elevación De Gemelos En Prensa', ['gemelos'], [], ['prensa']),
    E('Press De Pecho En Máquina', ['pectoral'], ['triceps', 'deltFront'], ['pechomaq'], { compound: true }),
    E('Press Inclinado En Máquina', ['pectoral', 'deltFront'], ['triceps'], ['pechomaq'], { compound: true }),
    E('Aperturas En Máquina', ['pectoral'], ['deltFront'], ['pecdeck']),
    E('Press De Hombros En Máquina', ['deltFront', 'deltLateral'], ['triceps'], ['hombromaq'], { compound: true }),
    E('Elevación Lateral En Máquina', ['deltLateral'], [], ['hombromaq']),
    E('Pájaros En Máquina', ['deltRear'], ['trapecio'], ['pecdeck']),
    E('Remo En Máquina', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['remomaq'], { compound: true }),
    E('Remo Alto En Máquina', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['remomaq'], { compound: true }),
    E('Remo En T Con Pecho Apoyado', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['remomaq'], { compound: true }),
    E('Jalón En Máquina', ['dorsales'], ['biceps', 'trapecio'], ['jalonmaq'], { compound: true }),
    E('Pullover En Máquina', ['dorsales'], ['triceps', 'abdominales'], ['jalonmaq']),
    E('Encogimientos En Máquina', ['trapecio'], ['antebrazos'], ['hombromaq']),
    E('Curl De Bíceps En Máquina', ['biceps'], ['antebrazos'], ['brazomaq']),
    E('Curl Predicador En Máquina', ['biceps'], ['antebrazos'], ['brazomaq']),
    E('Extensión De Tríceps En Máquina', ['triceps'], [], ['brazomaq']),
    E('Fondos En Máquina', ['triceps'], ['pectoral', 'deltFront'], ['brazomaq'], { compound: true }),
    E('Crunch En Máquina', ['abdominales'], ['oblicuos'], ['abdomenmaq']),
    E('Rotación De Tronco En Máquina', ['oblicuos'], ['abdominales'], ['abdomenmaq']),
    E('Extensión Lumbar En Máquina', ['lumbares'], ['gluteos'], ['lumbarmaq']),
    // Máquina Smith
    E('Sentadilla En Smith', ['cuadriceps', 'gluteos'], ['aductores', 'lumbares'], ['smith'], { compound: true }),
    E('Sentadilla Búlgara En Smith', ['cuadriceps', 'gluteos'], ['aductores', 'isquios', 'abductores'], ['smith', 'banco'], { compound: true }),
    E('Zancada Inversa En Smith', ['gluteos', 'cuadriceps'], ['isquios', 'aductores'], ['smith'], { compound: true }),
    E('Peso Muerto Rumano En Smith', ['isquios', 'gluteos'], ['lumbares', 'antebrazos'], ['smith'], { compound: true }),
    E('Hip Thrust En Smith', ['gluteos'], ['isquios'], ['smith', 'banco'], { compound: true }),
    E('Elevación De Gemelos En Smith', ['gemelos'], [], ['smith']),
    E('Press Banca En Smith', ['pectoral'], ['triceps', 'deltFront'], ['smith', 'banco'], { compound: true }),
    E('Press Inclinado En Smith', ['pectoral', 'deltFront'], ['triceps'], ['smith', 'banco'], { compound: true }),
    E('Press Cerrado En Smith', ['triceps'], ['pectoral', 'deltFront'], ['smith', 'banco'], { compound: true }),
    E('Press De Hombros En Smith', ['deltFront', 'deltLateral'], ['triceps'], ['smith', 'banco'], { compound: true }),
    E('Remo En Smith', ['dorsales', 'trapecio'], ['deltRear', 'biceps', 'lumbares'], ['smith'], { compound: true }),
    E('Encogimientos En Smith', ['trapecio'], ['antebrazos'], ['smith']),
    // Barra Z y barra hexagonal
    E('Curl Con Barra Z', ['biceps'], ['antebrazos'], ['barraz']),
    E('Curl Predicador Con Barra Z', ['biceps'], ['antebrazos'], ['barraz', 'banco']),
    E('Curl Inverso Con Barra Z', ['antebrazos', 'biceps'], [], ['barraz']),
    E('Press Francés Con Barra Z', ['triceps'], [], ['barraz', 'banco']),
    E('Extensión De Tríceps Sobre La Cabeza Con Barra Z', ['triceps'], [], ['barraz']),
    E('Remo Al Mentón Con Barra Z', ['deltLateral', 'trapecio'], ['biceps'], ['barraz']),
    E('Peso Muerto Con Barra Hexagonal', ['gluteos', 'cuadriceps'], ['isquios', 'lumbares', 'trapecio', 'antebrazos'], ['hexagonal'], { compound: true }),
    E('Encogimientos Con Barra Hexagonal', ['trapecio'], ['antebrazos'], ['hexagonal']),
    E('Paseo Del Granjero Con Barra Hexagonal', ['antebrazos', 'trapecio'], ['abdominales', 'oblicuos'], ['hexagonal'], { unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    // Más con barra: levantamientos olímpicos, banca declinada y barra apoyada en una esquina
    E('Power Clean', ['gluteos', 'trapecio'], ['isquios', 'cuadriceps', 'antebrazos'], ['barra'], { compound: true, dose: { sets: 3, reps: '3–5', rest: 150 } }),
    E('Clean Con Barra', ['gluteos', 'cuadriceps'], ['isquios', 'trapecio', 'antebrazos'], ['barra'], { compound: true, dose: { sets: 3, reps: '3–5', rest: 150 } }),
    E('Hang Clean', ['gluteos', 'trapecio'], ['isquios', 'cuadriceps', 'antebrazos'], ['barra'], { compound: true, dose: { sets: 3, reps: '3–5', rest: 150 } }),
    E('Clean And Jerk', ['gluteos', 'deltFront'], ['cuadriceps', 'isquios', 'trapecio', 'triceps'], ['barra'], { compound: true, dose: { sets: 3, reps: '3–5', rest: 150 } }),
    E('Push Jerk', ['deltFront', 'deltLateral'], ['triceps', 'cuadriceps'], ['barra'], { compound: true, dose: { sets: 3, reps: '3–5', rest: 150 } }),
    E('Snatch Con Barra', ['gluteos', 'trapecio'], ['isquios', 'cuadriceps', 'deltFront', 'deltLateral'], ['barra'], { compound: true, dose: { sets: 3, reps: '3–5', rest: 150 } }),
    E('Power Snatch', ['gluteos', 'trapecio'], ['isquios', 'cuadriceps', 'deltFront', 'deltLateral'], ['barra'], { compound: true, dose: { sets: 3, reps: '3–5', rest: 150 } }),
    E('Sentadilla Overhead', ['cuadriceps', 'gluteos'], ['deltFront', 'trapecio', 'abdominales'], ['barra'], { compound: true, dose: { sets: 3, reps: '3–5', rest: 150 } }),
    E('Thruster Con Barra', ['cuadriceps', 'deltFront'], ['gluteos', 'triceps'], ['barra'], { compound: true }),
    E('Sentadilla Zercher', ['cuadriceps', 'gluteos'], ['abdominales', 'biceps', 'lumbares'], ['barra'], { compound: true }),
    E('Sentadilla Al Cajón Con Barra', ['cuadriceps', 'gluteos'], ['aductores', 'isquios'], ['barra', 'cajon'], { compound: true }),
    E('Press Banca Declinado', ['pectoral'], ['triceps', 'deltFront'], ['barra', 'banco'], { compound: true }),
    E('Remo En T Con Barra', ['dorsales', 'trapecio'], ['deltRear', 'biceps', 'lumbares'], ['barra'], { compound: true }),
    E('Press Landmine', ['deltFront', 'pectoral'], ['triceps', 'serratos'], ['barra'], { compound: true }),
    E('Sentadilla Landmine', ['cuadriceps', 'gluteos'], ['aductores', 'abdominales'], ['barra'], { compound: true }),
    E('Rotación Landmine', ['oblicuos'], ['abdominales', 'deltFront'], ['barra']),
    // Más con mancuernas
    E('Press Declinado Con Mancuernas', ['pectoral'], ['triceps', 'deltFront'], ['mancuernas', 'banco'], { compound: true }),
    E('Clean Con Mancuernas', ['gluteos', 'trapecio'], ['isquios', 'cuadriceps', 'antebrazos'], ['mancuernas'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Snatch Con Mancuerna', ['gluteos', 'deltFront'], ['trapecio', 'isquios'], ['mancuernas'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Clean Y Press Con Mancuernas', ['deltFront', 'gluteos'], ['triceps', 'trapecio'], ['mancuernas'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Devil Press', ['deltFront', 'gluteos'], ['pectoral', 'triceps', 'isquios'], ['mancuernas'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Subida Al Cajón Con Mancuernas', ['cuadriceps', 'gluteos'], ['gemelos'], ['mancuernas', 'cajon'], { compound: true }),
    // Calistenia sin equipo
    E('Flexiones De Pino', ['deltFront'], ['triceps', 'deltLateral', 'trapecio', 'serratos'], ['corporal'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Flexiones Pike En Cajón', ['deltFront'], ['triceps', 'deltLateral', 'serratos'], ['cajon'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Pino Contra La Pared', ['deltFront'], ['trapecio', 'triceps', 'abdominales'], ['corporal'], { unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    E('Subida A La Pared', ['deltFront'], ['triceps', 'abdominales'], ['corporal'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Flexiones Pseudo Plancha', ['pectoral', 'deltFront'], ['triceps', 'serratos', 'abdominales'], ['corporal'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Flexiones A Un Brazo', ['pectoral'], ['triceps', 'deltFront', 'abdominales', 'oblicuos'], ['corporal'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Flexiones Con Palmada', ['pectoral'], ['triceps', 'deltFront'], ['corporal'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Flexiones Hindú', ['pectoral', 'deltFront'], ['triceps'], ['corporal'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('L-Sit', ['abdominales'], ['cuadriceps', 'triceps'], ['corporal'], { unit: 's', dose: { sets: 3, reps: '10–30', rest: 90 } }),
    E('Dragon Flag', ['abdominales'], ['oblicuos', 'dorsales'], ['banco'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Abdominal Mariposa', ['abdominales'], [], ['corporal'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Caminata Del Oso', ['deltFront', 'abdominales'], ['cuadriceps', 'triceps'], ['corporal'], { unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    E('Burpees', ['cuadriceps', 'pectoral'], ['triceps', 'deltFront', 'gluteos', 'abdominales'], ['corporal'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Burpees Con Salto Largo', ['cuadriceps', 'gluteos'], ['pectoral', 'triceps', 'gemelos'], ['corporal'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Zancada Con Salto', ['cuadriceps', 'gluteos'], ['gemelos', 'isquios'], ['corporal'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Sentadilla Sissy', ['cuadriceps'], [], ['corporal'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Sentadilla Camarón', ['cuadriceps', 'gluteos'], ['aductores', 'abductores'], ['corporal'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Nórdico Inverso', ['cuadriceps'], ['abdominales'], ['corporal'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Patada De Burro', ['gluteos'], ['isquios'], ['corporal'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Hidrante', ['abductores'], ['gluteos'], ['corporal'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    // Barra de dominadas
    E('Muscle-Up', ['dorsales', 'triceps'], ['pectoral', 'biceps', 'abdominales'], ['dominadas'], { compound: true, dose: { sets: 3, reps: '1–3', rest: 150 } }),
    E('Pies A La Barra', ['abdominales'], ['oblicuos', 'antebrazos', 'dorsales'], ['dominadas'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Limpiaparabrisas Colgado', ['oblicuos'], ['abdominales', 'antebrazos'], ['dominadas'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Dominadas Abiertas', ['dorsales'], ['trapecio', 'biceps', 'antebrazos'], ['dominadas'], { compound: true }),
    E('Dominadas Arquero', ['dorsales'], ['biceps', 'trapecio', 'antebrazos'], ['dominadas'], { compound: true, dose: { sets: 3, reps: '5–8', rest: 150 } }),
    E('Dominadas Comando', ['dorsales'], ['biceps', 'oblicuos', 'antebrazos'], ['dominadas'], { compound: true }),
    E('Dominadas Con Toalla', ['dorsales', 'antebrazos'], ['biceps', 'trapecio'], ['dominadas'], { compound: true, dose: { sets: 3, reps: '5–8', rest: 150 } }),
    E('Dominadas Escapulares', ['trapecio'], ['dorsales'], ['dominadas'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Dominadas Asistidas Con Banda', ['dorsales'], ['biceps', 'trapecio'], ['dominadas', 'banda'], { compound: true }),
    E('Front Lever Agrupado', ['dorsales'], ['abdominales', 'antebrazos'], ['dominadas'], { unit: 's', dose: { sets: 3, reps: '10–30', rest: 90 } }),
    // Paralelas
    E('Fondos En Paralelas', ['triceps', 'pectoral'], ['deltFront'], ['paralelas'], { compound: true }),
    E('Flexiones En Paralelas', ['pectoral'], ['triceps', 'deltFront'], ['paralelas'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('L-Sit En Paralelas', ['abdominales'], ['cuadriceps', 'triceps'], ['paralelas'], { unit: 's', dose: { sets: 3, reps: '10–30', rest: 90 } }),
    E('Rodillas Al Pecho En Paralelas', ['abdominales'], ['oblicuos'], ['paralelas'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Elevación De Piernas En Paralelas', ['abdominales'], ['oblicuos', 'cuadriceps'], ['paralelas'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    // Anillas
    E('Fondos En Anillas', ['triceps', 'pectoral'], ['deltFront', 'abdominales'], ['anillas'], { compound: true }),
    E('Apoyo En Anillas', ['triceps'], ['pectoral', 'deltFront', 'abdominales'], ['anillas'], { unit: 's', dose: { sets: 3, reps: '10–30', rest: 90 } }),
    E('Muscle-Up En Anillas', ['dorsales', 'triceps'], ['pectoral', 'biceps'], ['anillas'], { compound: true, dose: { sets: 3, reps: '1–3', rest: 150 } }),
    E('Dominadas En Anillas', ['dorsales'], ['biceps', 'trapecio', 'antebrazos'], ['anillas'], { compound: true }),
    E('Remo En Anillas', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['anillas'], { compound: true }),
    E('Flexiones En Anillas', ['pectoral'], ['triceps', 'deltFront', 'abdominales', 'serratos'], ['anillas'], { compound: true }),
    E('Aperturas En Anillas', ['pectoral'], ['deltFront', 'abdominales'], ['anillas'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Curl De Bíceps En Anillas', ['biceps'], [], ['anillas'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Extensión De Tríceps En Anillas', ['triceps'], ['abdominales'], ['anillas'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Face Pull En Anillas', ['deltRear', 'trapecio'], [], ['anillas'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    // Rueda abdominal
    E('Rueda Abdominal De Rodillas', ['abdominales'], ['dorsales', 'deltFront'], ['rueda'], { dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Rueda Abdominal De Pie', ['abdominales'], ['dorsales', 'deltFront'], ['rueda'], { dose: { sets: 3, reps: '5–8', rest: 150 } }),
    // Cajón de salto
    E('Salto Al Cajón', ['cuadriceps', 'gluteos'], ['gemelos', 'isquios'], ['cajon'], { compound: true, dose: { sets: 3, reps: '6–10', rest: 120 } }),
    E('Subida Al Cajón', ['cuadriceps', 'gluteos'], ['gemelos'], ['cajon'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Burpees Con Salto Al Cajón', ['cuadriceps', 'gluteos'], ['pectoral', 'triceps', 'gemelos'], ['cajon'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    // Balón medicinal
    E('Wall Ball', ['cuadriceps', 'deltFront'], ['gluteos', 'triceps'], ['balon'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Slam Con Balón', ['abdominales', 'dorsales'], ['deltFront', 'oblicuos'], ['balon'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Lanzamiento Lateral Con Balón', ['oblicuos'], ['abdominales'], ['balon'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Giros Rusos Con Balón', ['oblicuos'], ['abdominales'], ['balon'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Abdominal Completo Con Balón', ['abdominales'], [], ['balon'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Flexiones Sobre Balón', ['pectoral', 'triceps'], ['deltFront', 'abdominales'], ['balon'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    // Saco de arena
    E('Sentadilla Con Saco De Arena', ['cuadriceps', 'gluteos'], ['abdominales', 'lumbares'], ['saco'], { compound: true }),
    E('Zancadas Con Saco De Arena', ['cuadriceps', 'gluteos'], ['aductores', 'isquios'], ['saco'], { compound: true }),
    E('Clean Con Saco De Arena', ['gluteos', 'trapecio'], ['isquios', 'lumbares', 'biceps'], ['saco'], { compound: true, dose: { sets: 3, reps: '5–8', rest: 150 } }),
    E('Saco De Arena Al Hombro', ['gluteos', 'lumbares'], ['isquios', 'trapecio', 'biceps'], ['saco'], { compound: true, dose: { sets: 3, reps: '5–8', rest: 150 } }),
    E('Remo Con Saco De Arena', ['dorsales', 'trapecio'], ['biceps', 'lumbares'], ['saco'], { compound: true }),
    E('Press Con Saco De Arena', ['deltFront', 'deltLateral'], ['triceps', 'abdominales'], ['saco'], { compound: true }),
    E('Paseo Con Saco De Arena', ['lumbares'], ['abdominales', 'gluteos', 'biceps'], ['saco'], { unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    // Trineo
    E('Empuje De Trineo', ['cuadriceps', 'gluteos'], ['gemelos', 'triceps'], ['trineo'], { compound: true, unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    E('Arrastre De Trineo Con Cuerda', ['dorsales', 'biceps'], ['antebrazos', 'isquios', 'lumbares'], ['trineo'], { compound: true, unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    E('Arrastre De Trineo Hacia Atrás', ['cuadriceps'], ['gluteos', 'gemelos'], ['trineo'], { compound: true, unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    // Neumático
    E('Voltear Neumático', ['gluteos', 'isquios'], ['cuadriceps', 'lumbares', 'trapecio', 'biceps', 'antebrazos', 'deltFront'], ['neumatico'], { compound: true, dose: { sets: 3, reps: '5–8', rest: 150 } }),
    E('Arrastre De Neumático', ['gluteos', 'cuadriceps'], ['isquios', 'gemelos'], ['neumatico'], { compound: true, unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    E('Mazo Al Neumático', ['oblicuos', 'abdominales'], ['dorsales', 'deltFront', 'antebrazos'], ['neumatico'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    // Cuerdas
    E('Olas Alternadas Con Cuerdas', ['deltFront'], ['deltLateral', 'antebrazos', 'abdominales'], ['cuerdas'], { unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    E('Olas Dobles Con Cuerdas', ['deltFront'], ['dorsales', 'antebrazos', 'abdominales'], ['cuerdas'], { unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    E('Golpes Con Cuerdas', ['abdominales', 'dorsales'], ['deltFront', 'gluteos'], ['cuerdas'], { unit: 's', dose: { sets: 3, reps: '20–40', rest: 90 } }),
    E('Subida A La Cuerda', ['dorsales', 'antebrazos'], ['biceps', 'abdominales'], ['trepar'], { compound: true, dose: { sets: 3, reps: '1–3', rest: 150 } }),
    // Banda elástica: la marca son las repeticiones
    E('Remo Con Banda', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['banda'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Jalón Con Banda', ['dorsales'], ['biceps', 'trapecio'], ['banda'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Face Pull Con Banda', ['deltRear', 'trapecio'], [], ['banda'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Separación De Banda', ['deltRear', 'trapecio'], [], ['banda'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Press De Pecho Con Banda', ['pectoral'], ['triceps', 'deltFront'], ['banda'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Press De Hombros Con Banda', ['deltFront', 'deltLateral'], ['triceps'], ['banda'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Elevación Lateral Con Banda', ['deltLateral'], [], ['banda'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Curl Con Banda', ['biceps'], ['antebrazos'], ['banda'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Extensión De Tríceps Con Banda', ['triceps'], [], ['banda'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Sentadilla Con Banda', ['cuadriceps', 'gluteos'], ['aductores'], ['banda'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Peso Muerto Con Banda', ['isquios', 'gluteos'], ['lumbares'], ['banda'], { compound: true, dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Curl Femoral Con Banda', ['isquios'], ['gemelos'], ['banda'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Patada De Glúteo Con Banda', ['gluteos'], ['isquios'], ['banda'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Caminata Lateral Con Banda', ['abductores'], ['gluteos'], ['banda'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    E('Press Pallof Con Banda', ['oblicuos'], ['abdominales'], ['banda'], { dose: { sets: 3, reps: '10–20', rest: 90 } }),
    // Lo que faltaba de un gimnasio comercial (Life Fitness, Hammer Strength, Technogym y Matrix).
    // help: los kilos son la ayuda de la máquina, menos es mejor. body: en máquina, pero sin peso
    E('Dominadas Asistidas En Máquina', ['dorsales'], ['biceps', 'trapecio'], ['asistida'], { compound: true, help: true }),
    E('Fondos Asistidos En Máquina', ['triceps'], ['pectoral', 'deltFront'], ['asistida'], { compound: true, help: true }),
    E('Press Declinado En Máquina', ['pectoral'], ['triceps', 'deltFront'], ['pechomaq'], { compound: true }),
    E('Remo Bajo En Máquina', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['remomaq'], { compound: true }),
    E('Remo A Un Brazo En Máquina', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['remomaq'], { compound: true }),
    E('Prensa Horizontal En Máquina', ['cuadriceps', 'gluteos'], ['aductores', 'isquios'], ['prensa'], { compound: true }),
    E('Sentadilla En V En Máquina', ['cuadriceps', 'gluteos'], ['aductores'], ['hack'], { compound: true }),
    E('Curl Femoral De Rodillas En Máquina', ['isquios'], ['gemelos'], ['femoralmaq']),
    E('Glute Ham Raise', ['isquios'], ['gluteos', 'gemelos', 'lumbares'], ['lumbarmaq'], { body: true }),
    E('Hiperextensión Inversa En Máquina', ['gluteos'], ['isquios', 'lumbares'], ['lumbarmaq']),
    E('Abducción De Cadera De Pie En Máquina', ['abductores'], ['gluteos'], ['aductormaq']),
    E('Elevación De Gemelos Tipo Burro En Máquina', ['gemelos'], [], ['gemelomaq']),
    E('Crunch Oblicuo En Máquina', ['oblicuos'], ['abdominales'], ['abdomenmaq']),
    E('Agarre En Máquina', ['antebrazos'], [], ['brazomaq']),
    E('Sentadilla Frontal En Smith', ['cuadriceps'], ['gluteos', 'abdominales'], ['smith'], { compound: true }),
    E('Sentadilla Dividida En Smith', ['cuadriceps', 'gluteos'], ['aductores', 'isquios'], ['smith'], { compound: true }),
    E('Peso Muerto En Smith', ['isquios', 'gluteos', 'lumbares'], ['trapecio', 'antebrazos', 'cuadriceps'], ['smith'], { compound: true }),
    E('Press Declinado En Smith', ['pectoral'], ['triceps', 'deltFront'], ['smith', 'banco'], { compound: true }),
    E('Remo Al Mentón En Smith', ['deltLateral', 'trapecio'], ['biceps'], ['smith'], { compound: true }),
    E('Jalón Agarre Neutro', ['dorsales'], ['biceps', 'trapecio'], ['polea'], { compound: true }),
    E('Remo Sentado Agarre Ancho En Polea', ['dorsales', 'trapecio'], ['deltRear', 'biceps'], ['polea'], { compound: true }),
    E('Aperturas En Polea Con Banco', ['pectoral'], ['deltFront'], ['polea', 'banco']),
    E('Press De Hombros En Polea', ['deltFront', 'deltLateral'], ['triceps'], ['polea'], { compound: true }),
    E('Curl En Polea Alta', ['biceps'], [], ['polea']),
    E('Curl Predicador En Polea', ['biceps'], ['antebrazos'], ['polea', 'banco']),
    E('Extensión De Tríceps Agarre Inverso En Polea', ['triceps'], [], ['polea'])
  ];

  // ------------------------------------------------------------------
  // Cardio. Va aparte de los ejercicios de músculo, como los tendones: sin rango, series por músculo,
  // volumen ni 1RM. Cada registro guarda los minutos en `reps` y los kilómetros en `peso` (0 si no hay):
  // así entra igual en historial, tabla, respaldo y Excel. `km: false` = no mide distancia.
  // ------------------------------------------------------------------
  const CARDIO = [
    ['Trote En Caminadora', 'caminadora', 'treadmill running', 'trotadora correr cinta', '20'],
    ['Caminata En Caminadora', 'caminadora', 'treadmill walking', 'trotadora caminar cinta', '30'],
    ['Caminata Inclinada En Caminadora', 'caminadora', 'treadmill incline walk', 'trotadora caminar subida cinta 12 3 30', '30'],
    ['Elíptica', 'eliptica', 'elliptical machine', 'elliptical', '20'],
    ['Spinning', 'spinning', 'spin bike', 'bicicleta bici indoor cycling', '30'],
    ['Bicicleta Estática', 'bici', 'stationary bike', 'bici', '30'],
    ['Bicicleta Reclinada', 'bici', 'recumbent bike', 'bici', '30'],
    ['Remo En Ergómetro', 'remoerg', 'rowing machine', 'remadora concept2 row erg', '15'],
    ['Escaladora', 'escaladora', 'stairmaster', 'escalera peldaños stair climber stairmaster', '15', false],
    ['Air Bike', 'airbike', 'assault bike', 'bicicleta bici aspas', '10'],
    ['Esquí En Máquina', 'ski', 'ski erg', 'skierg esqui', '10'],
    ['Saltar La Cuerda', 'cuerda', 'jump rope', 'salto comba skipping', '10', false],
    ['Trote Al Aire Libre', 'corporal', '', 'trotar correr running calle', '30'],
    ['Caminata Al Aire Libre', 'corporal', '', 'caminar calle walking', '30'],
    ['Bicicleta Al Aire Libre', 'corporal', '', 'bici calle cycling', '45']
  ].map(([name, eq, en, gym, reps, km]) => ({ name, cardio: true, primary: [], secondary: [], equipment: [eq], english: en, gym, km: km !== false, dose: { sets: 1, reps, rest: 90 } }));

  // ------------------------------------------------------------------
  // Tendones. Van aparte de los ejercicios de músculo: no dan rango ni suman series por músculo.
  // Lo que más pesa es la carga, no el tipo de contracción (Bohm 2015): por eso aguantar pesado
  // es la base y cada día cierra con uno lento. Tiempos y descansos: 30 a 45 s con pausas de
  // hasta 2 min, unas 3 veces por semana y nunca a diario. Fuentes:
  // sportsmedicine-open.springeropen.com 10.1186/s40798-015-0009-9 (carga), nature.com s41598-024-56840-6 (Aquiles),
  // bjsm.bmj.com 57/20/1327 (frecuencia), ijspt.scholasticahq.com 138308 (isquios), healthonline.washington.edu
  // Isometric-Exercises-Patellar-Tendinopathy (rodilla). Brazos y aductores: adaptado de lo mismo.
  // figs: los tendones que se encienden en la figura (`TENDONS` en bodymap.js)
  // ------------------------------------------------------------------
  const TENDONS = [
    { id: 'aquiles', name: 'Aquiles', figs: ['aquiles'], part: 'legBack', what: 'Une el gemelo con el talón. Te impulsa al caminar, correr y saltar.' },
    { id: 'rodilla', name: 'Cuádriceps y rotuliano', figs: ['cuadriceps', 'rotuliano'], part: 'legFront', what: 'Unen el muslo con la tibia pasando por la rótula. Te frenan al bajar y al caer de un salto.' },
    { id: 'isquios', name: 'Isquiotibiales', figs: ['isquios'], part: 'legBack', what: 'Van del hueso donde te sientas a la rodilla. Aguantan la carga al correr y en el peso muerto.' },
    { id: 'aductor', name: 'Aductores', figs: ['aductor'], part: 'legFront', what: 'Unen el pubis con el muslo. Sostienen la cadera en los cambios de dirección.' },
    { id: 'manguito', name: 'Manguito rotador', figs: ['manguito'], part: 'armBack', what: 'Mantiene el brazo centrado en el hombro cuando empujas, tiras o lanzas.' },
    { id: 'codoFuera', name: 'Codo, por fuera', figs: ['codoFuera', 'muneca'], part: 'armBack', what: 'Une el codo con los músculos que levantan la mano. Trabaja en todo agarre fuerte.' },
    { id: 'codoDentro', name: 'Codo, por dentro', figs: ['codoDentro', 'muneca'], part: 'armFront', what: 'Une el codo con los músculos que cierran la mano. Aguanta dominadas, remos y barras pesadas.' },
    { id: 'biceps', name: 'Bíceps', figs: ['biceps'], part: 'armFront', what: 'Une el bíceps con el antebrazo. Recibe la carga en curls, remos y dominadas.' },
    { id: 'triceps', name: 'Tríceps', figs: ['triceps'], part: 'armBack', what: 'Une el tríceps con la punta del codo. Recibe la carga en todos los empujes.' },
    { id: 'gluteo', name: 'Glúteo medio', figs: ['gluteo'], part: 'legBack', what: 'Une la cadera con el fémur por el costado. Evita que la pelvis se caiga cuando te apoyas en un pie.' },
    { id: 'lumbar', name: 'Espalda baja', figs: ['lumbar'], part: 'back', what: 'Une los músculos que enderezan la espalda con la pelvis. Recibe la carga al levantar algo pesado del suelo, como un neumático, un saco o la barra.' },
    { id: 'psoas', name: 'Psoas', figs: ['psoas'], part: 'legFront', what: 'Une la columna con el fémur por delante. Levanta la rodilla al correr, subir y patear.' },
    { id: 'tibial', name: 'Tibial anterior', figs: ['tibial'], part: 'legFront', what: 'Une la canilla con el pie. Levanta la punta y frena el pie en cada paso.' },
    { id: 'pecho', name: 'Pectoral', figs: ['pecho'], part: 'armFront', what: 'Une el pecho con el brazo. Recibe mucha carga en press banca y aperturas, sobre todo abajo.' },
    { id: 'deltoides', name: 'Deltoides', figs: ['deltoides'], part: 'armFront', what: 'Une el hombro con la mitad del brazo. Recibe la carga en presses y elevaciones.' },
    { id: 'dorsal', name: 'Dorsal ancho', figs: ['dorsal'], part: 'armBack', what: 'Une la espalda con la parte de arriba del brazo. Recibe la carga en dominadas, jalones y remos.' },
    { id: 'peroneos', name: 'Peroneos', figs: ['peroneos'], part: 'legFront', what: 'Bajan por fuera del tobillo hasta el pie. Frenan el pie cuando se tuerce hacia adentro, que es el esguince más común.' },
    { id: 'tibialPost', name: 'Tibial posterior', figs: ['tibialPost'], part: 'legBack', what: 'Baja por dentro del tobillo hasta el pie. Sostiene el arco al caminar y correr.' },
    { id: 'planta', name: 'Planta del pie', figs: ['planta'], part: 'legBack', what: 'Une el talón con los dedos por debajo. Sostiene el arco y te ayuda a impulsarte.' }
  ];
  const HOLD = { unit: 's', reps: '30–45', sets: 4, rest: 120 };
  const HOLD_BW = { unit: 's', reps: '20–40', sets: 4, rest: 90 };   // sin peso, o más difícil de graduar
  const SLOW = { reps: '6–8', sets: 3, rest: 150, slow: true };
  const SLOW_BW = { reps: '10–15', sets: 3, rest: 90, slow: true };
  const HOLD_HIP = { unit: 's', reps: '30–45', sets: 4, rest: 60 };   // glúteo medio: 30 s y 60 de pausa (Clifford 2019, PMC6797310)
  // Cada casilla: tendones, músculos, cómo se hace y sus versiones [nombre, equipo, dosis, inglés, cómo propio]
  const TENDON_SLOTS = [
    [['aquiles'], ['gemelos'], 'De pie, rodillas estiradas. Sube los talones a media altura y quédate ahí.', [
      ['Talones Arriba Con Barra', ['barra'], HOLD, 'isometric standing calf raise barbell'],
      ['Talones Arriba Con Mancuernas', ['mancuernas'], HOLD, 'isometric standing calf raise dumbbell'],
      ['Talones Arriba Con Pesa Rusa', ['pesarusa'], HOLD, 'isometric standing calf raise kettlebell'],
      ['Talón Arriba A Una Pierna', ['corporal'], HOLD_BW, 'isometric single leg calf raise hold', 'Apóyate en la pared, en un solo pie y con la rodilla estirada. Sube el talón a media altura y quédate ahí. Las dos piernas son una serie.']]],
    [['rodilla'], ['cuadriceps'], 'Espalda en la pared y rodillas dobladas entre 60 y 90 grados. El peso, sobre los muslos o a los lados.', [
      ['Pared Sostenida Con Mancuernas', ['mancuernas'], HOLD, 'dumbbell wall sit'],
      ['Pared Sostenida Con Pesa Rusa', ['pesarusa'], HOLD, 'kettlebell wall sit'],
      ['Pared Sostenida A Una Pierna', ['corporal'], HOLD_BW, 'single leg wall sit', 'Espalda en la pared, rodilla doblada entre 60 y 90 grados y el otro pie en el aire. Las dos piernas son una serie.'],
      ['Pared Sostenida Sin Peso', ['corporal'], HOLD_BW, 'wall sit', 'Espalda en la pared y rodillas en 90 grados, con los dos pies en el suelo. Aguanta.']]],
    [['isquios'], ['isquios'], 'Acostado, con el peso en la cadera y los talones lejos de los glúteos. Sube la cadera y aguanta.', [
      ['Puente Largo Con Barra', ['barra'], HOLD, 'long lever glute bridge hold'],
      ['Puente Largo Con Mancuerna', ['mancuernas'], HOLD, 'long lever glute bridge hold'],
      ['Puente Largo Con Pesa Rusa', ['pesarusa'], HOLD, 'long lever glute bridge hold'],
      ['Puente Largo A Una Pierna', ['corporal'], HOLD_BW, 'single leg long lever bridge hold', 'Acostado, con el talón lejos del glúteo y la otra pierna en el aire. Sube la cadera y aguanta. Las dos piernas son una serie.']]],
    [['aductor'], ['aductores'], '', [
      ['Copenhagen Sostenida', ['banco'], { unit: 's', reps: '15–30', sets: 3, rest: 90 }, 'copenhagen plank', 'De lado, con la rodilla de arriba apoyada en el banco. Sube la cadera y aguanta. Los dos lados son una serie.'],
      ['Apretón De Aductores', ['corporal'], HOLD_BW, 'isometric adductor squeeze', 'Acostado, rodillas dobladas y un cojín entre ellas. Apriétalo fuerte sin soltar.']]],
    [['rodilla', 'aquiles'], ['cuadriceps', 'gluteos'], 'Baja en 3 segundos y sube en 3, sin rebotar abajo.', [
      ['Sentadilla Lenta Con Barra', ['barra'], SLOW, 'tempo barbell squat'],
      ['Sentadilla Lenta Con Mancuerna', ['mancuernas'], SLOW, 'tempo goblet squat'],
      ['Sentadilla Lenta Con Pesa Rusa', ['pesarusa'], SLOW, 'tempo kettlebell goblet squat'],
      ['Sentadilla Dividida Lenta', ['corporal'], SLOW, 'tempo split squat', 'Un pie adelante y otro atrás. Baja en 3 segundos y sube en 3. Las dos piernas son una serie.']]],
    [['manguito'], ['deltRear'], 'Codo doblado y pegado al cuerpo. Gira la mano hacia afuera y quédate ahí.', [
      ['Rotación Externa Sostenida En Polea', ['polea'], HOLD, 'isometric cable external rotation'],
      ['Rotación Externa Sostenida Con Mancuerna', ['mancuernas'], HOLD, 'side lying external rotation hold', 'Acostado de lado, codo doblado y pegado al cuerpo. Levanta la mancuerna hasta la horizontal y aguanta. Los dos lados son una serie.'],
      ['Rotación Externa Contra La Pared', ['corporal'], HOLD_BW, 'isometric shoulder external rotation wall', 'Codo doblado y pegado al cuerpo. Empuja la pared con el dorso de la mano, sin moverte. Los dos lados son una serie.']]],
    [['codoFuera'], ['antebrazos'], 'Antebrazo apoyado y palma hacia abajo. Levanta la mano con el peso y aguanta.', [
      ['Muñeca Arriba Con Mancuerna', ['mancuernas'], HOLD, 'isometric wrist extension dumbbell'],
      ['Muñeca Arriba Con Barra', ['barra'], HOLD, 'isometric wrist extension barbell'],
      ['Muñeca Arriba Con Pesa Rusa', ['pesarusa'], HOLD, 'isometric wrist extension kettlebell'],
      ['Muñeca Arriba Sin Peso', ['corporal'], HOLD_BW, 'isometric wrist extension', 'Antebrazo apoyado y palma hacia abajo. Empuja la mano hacia arriba mientras la otra la frena. Los dos lados son una serie.']]],
    [['codoDentro'], ['antebrazos'], 'Antebrazo apoyado y palma hacia arriba. Sube la mano con el peso y aguanta.', [
      ['Colgado Sostenido', ['dominadas'], HOLD_BW, 'dead hang', 'Cuélgate de la barra con los hombros activos, sin dejarte caer. Si es mucho, apoya los pies.'],
      ['Agarre Sostenido Con Mancuerna', ['mancuernas'], HOLD, 'isometric wrist flexion dumbbell'],
      ['Agarre Sostenido Con Barra', ['barra'], HOLD, 'isometric wrist flexion barbell'],
      ['Agarre Sostenido Con Pesa Rusa', ['pesarusa'], HOLD, 'isometric wrist flexion kettlebell'],
      ['Agarre Sostenido Sin Peso', ['corporal'], HOLD_BW, 'isometric wrist flexion', 'Antebrazo apoyado y palma hacia arriba. Empuja la mano hacia arriba mientras la otra la frena. Los dos lados son una serie.']]],
    [['biceps'], ['biceps'], 'Codos doblados en 90 grados, pegados al cuerpo. Quédate ahí sin balancearte.', [
      ['Curl Sostenido Con Barra', ['barra'], HOLD, 'isometric barbell curl hold'],
      ['Curl Sostenido Con Mancuernas', ['mancuernas'], HOLD, 'isometric dumbbell curl hold'],
      ['Curl Sostenido En Polea', ['polea'], HOLD, 'isometric cable curl hold'],
      ['Curl Sostenido Con Pesa Rusa', ['pesarusa'], HOLD, 'isometric kettlebell curl hold'],
      ['Curl Sostenido TRX', ['trx'], HOLD_BW, 'TRX biceps curl hold'],
      ['Curl Sostenido Con Toalla', ['corporal'], HOLD_BW, 'isometric towel curl', 'Pisa una toalla por el medio, tómala de las puntas y tira hacia arriba con los codos en 90 grados.']]],
    [['triceps'], ['triceps'], 'Baja en 3 segundos y sube en 3, con los codos quietos.', [
      ['Extensión De Tríceps Lenta En Polea', ['polea'], SLOW, 'tempo cable triceps pushdown'],
      ['Extensión De Tríceps Lenta Con Mancuerna', ['mancuernas'], SLOW, 'tempo dumbbell overhead triceps extension'],
      ['Extensión De Tríceps Lenta Con Pesa Rusa', ['pesarusa'], SLOW, 'tempo kettlebell overhead triceps extension'],
      ['Extensión De Tríceps Lenta TRX', ['trx'], SLOW, 'tempo TRX triceps extension'],
      ['Flexiones Diamante Lentas', ['corporal'], SLOW, 'tempo diamond push up', 'Manos juntas bajo el pecho. Baja en 3 segundos y sube en 3. Si es mucho, apoya las rodillas.']]],
    [['aquiles'], ['gemelos'], 'Sentado, con el peso sobre las rodillas y dobladas en 90 grados. Sube los talones a media altura y quédate ahí.', [
      ['Sóleo Sostenido Con Barra', ['barra'], HOLD, 'isometric seated calf raise barbell'],
      ['Sóleo Sostenido Con Mancuernas', ['mancuernas'], HOLD, 'isometric seated calf raise dumbbell'],
      ['Sóleo Sostenido Con Pesa Rusa', ['pesarusa'], HOLD, 'isometric seated calf raise kettlebell']]],
    [['aquiles'], ['gemelos'], 'Rodillas estiradas. Sube los talones en 3 segundos y baja en 3, hasta abajo.', [
      ['Talones Lentos Con Barra', ['barra'], SLOW, 'tempo standing calf raise barbell'],
      ['Talones Lentos Con Mancuernas', ['mancuernas'], SLOW, 'tempo standing calf raise dumbbell'],
      ['Talón Lento A Una Pierna', ['corporal'], SLOW_BW, 'tempo single leg calf raise', 'Apóyate en la pared, en un solo pie. Sube en 3 segundos y baja en 3. Las dos piernas son una serie.']]],
    [['rodilla'], ['cuadriceps'], 'Baja hasta la mitad de la sentadilla y quédate ahí, con la espalda firme.', [
      ['Media Sentadilla Sostenida Con Barra', ['barra'], HOLD, 'isometric barbell half squat hold'],
      ['Zancada Sostenida Con Mancuernas', ['mancuernas'], HOLD, 'isometric dumbbell split squat hold', 'Un pie adelante y otro atrás. Baja a la mitad y quédate ahí. Las dos piernas son una serie.'],
      ['Zancada Sostenida', ['corporal'], HOLD_BW, 'isometric split squat hold', 'Un pie adelante y otro atrás. Baja a la mitad y quédate ahí. Las dos piernas son una serie.']]],
    [['rodilla'], ['cuadriceps', 'gluteos'], 'El pie de atrás en el banco. Baja en 3 segundos y sube en 3. Las dos piernas son una serie.', [
      ['Sentadilla Búlgara Lenta', ['mancuernas', 'banco'], SLOW, 'tempo bulgarian split squat'],
      ['Sentadilla Lenta A Una Pierna Al Banco', ['banco'], SLOW, 'tempo single leg squat to bench', 'De espaldas al banco y en un solo pie. Siéntate en 3 segundos y párate en 3. Las dos piernas son una serie.']]],
    [['isquios'], ['isquios', 'gluteos'], 'Rodillas casi estiradas y espalda recta. Lleva la cadera atrás en 3 segundos y vuelve en 3.', [
      ['Peso Muerto Rumano Lento Con Barra', ['barra'], SLOW, 'tempo barbell romanian deadlift'],
      ['Peso Muerto Rumano Lento Con Mancuernas', ['mancuernas'], SLOW, 'tempo dumbbell romanian deadlift'],
      ['Peso Muerto Rumano Lento Con Pesa Rusa', ['pesarusa'], SLOW, 'tempo kettlebell romanian deadlift'],
      ['Peso Muerto Rumano Sostenido Con Barra', ['barra'], HOLD, 'isometric romanian deadlift hold', 'Rodillas casi estiradas y espalda recta. Baja la barra hasta las rodillas y quédate ahí.']]],
    [['isquios'], ['isquios'], '', [
      ['Curl Femoral Sostenido TRX', ['trx'], HOLD_BW, 'TRX hamstring curl isometric hold', 'Acostado, con los talones en el TRX y la cadera arriba. Dobla las rodillas a la mitad y quédate ahí.'],
      ['Deslizamiento De Talones Lento', ['corporal'], SLOW, 'hamstring slider eccentric', 'Acostado, con la cadera arriba y los talones sobre un paño. Estira las piernas en 3 segundos y vuelve en 3.']]],
    [['isquios'], ['isquios'], '', [
      ['Nórdico Sostenido', ['corporal'], { unit: 's', reps: '10–20', sets: 3, rest: 90 }, 'nordic hamstring isometric hold', 'De rodillas, con los talones sujetos bajo algo firme. Inclínate hacia adelante sin doblar la cadera y aguanta antes de caer.']]],
    [['aductor'], ['aductores'], '', [
      ['Copenhagen Larga Sostenida', ['banco'], { unit: 's', reps: '15–30', sets: 3, rest: 90 }, 'copenhagen plank long lever', 'De lado, con el tobillo de arriba en el banco y la pierna estirada. Sube la cadera y aguanta. Los dos lados son una serie.'],
      ['Aducción Lenta En Polea', ['polea'], SLOW, 'tempo cable hip adduction', 'De pie, con la polea en el tobillo. Cruza la pierna por delante en 3 segundos y vuelve en 3. Las dos piernas son una serie.'],
      ['Sentadilla Cosaca Lenta', ['corporal'], SLOW, 'tempo cossack squat', 'Piernas bien abiertas. Baja hacia un lado en 3 segundos y sube en 3. Los dos lados son una serie.']]],
    [['gluteo'], ['abductores'], '', [
      ['Pierna Arriba De Lado', ['corporal'], HOLD_HIP, 'side lying hip abduction hold', 'Acostado de lado, con la pierna de arriba estirada. Súbela unos 30 grados y aguanta. Los dos lados son una serie.'],
      ['Plancha Lateral Sostenida Con Pierna Arriba', ['corporal'], HOLD_BW, 'side plank with leg raise hold', 'En plancha lateral, levanta la pierna de arriba y aguanta. Los dos lados son una serie.'],
      ['Abducción Sostenida En Polea', ['polea'], HOLD_HIP, 'isometric cable hip abduction', 'De pie, con la polea en el tobillo de afuera. Abre la pierna un poco y aguanta. Las dos piernas son una serie.'],
      ['Bajada De Cadera Lenta', ['corporal'], SLOW_BW, 'pelvic drop hip hike', 'De pie sobre un escalón, en un solo pie. Deja caer la cadera del otro lado en 3 segundos y súbela en 3. Las dos piernas son una serie.']]],
    [['psoas'], ['cuadriceps'], '', [
      ['Rodilla Arriba De Pie', ['corporal'], HOLD_BW, 'standing isometric hip flexion', 'De pie, sube una rodilla sobre la cadera. Empújala hacia abajo con las manos sin que se mueva. Las dos piernas son una serie.'],
      ['Rodilla Arriba Con Pesa Rusa', ['pesarusa'], HOLD, 'standing kettlebell hip flexion hold', 'De pie, con la pesa colgando del pie. Sube la rodilla a la altura de la cadera y aguanta. Las dos piernas son una serie.'],
      ['Rodilla Arriba En Polea', ['polea'], HOLD, 'standing cable hip flexion hold', 'De pie, con la polea en el tobillo. Sube la rodilla a la altura de la cadera y aguanta. Las dos piernas son una serie.'],
      ['Rodillas Arriba Sostenidas Colgado', ['dominadas'], HOLD_BW, 'hanging knee raise hold', 'Colgado de la barra, sube las rodillas sobre la cadera y aguanta.']]],
    [['tibial'], ['gemelos'], '', [
      ['Puntas Arriba Contra La Pared', ['corporal'], HOLD_BW, 'tibialis raise wall hold', 'Espalda en la pared y pies un paso adelante. Levanta las puntas de los pies y aguanta.'],
      ['Puntas Arriba Lentas', ['corporal'], SLOW_BW, 'tempo tibialis raise wall', 'Espalda en la pared y pies un paso adelante. Levanta las puntas en 3 segundos y baja en 3.'],
      ['Punta Arriba Con Pesa Rusa', ['pesarusa'], HOLD, 'seated kettlebell tibialis raise hold', 'Sentado en alto, con la pesa colgando de la punta del pie. Levanta la punta y aguanta. Los dos pies son una serie.'],
      ['Punta Arriba En Polea', ['polea'], HOLD, 'cable tibialis raise hold', 'Sentado frente a la polea, con el agarre en la punta del pie. Llévala hacia ti y aguanta. Los dos pies son una serie.'],
      ['Punta Arriba En Máquina', ['gemelomaq'], HOLD, 'machine tibialis raise hold', 'Sentado en la máquina de tibiales. Lleva las puntas de los pies hacia ti y aguanta.']]],
    [['pecho'], ['pectoral'], '', [
      ['Flexión Sostenida De Rodillas', ['corporal'], HOLD_BW, 'isometric knee push up hold', 'En flexión con las rodillas apoyadas. Baja hasta doblar los codos en 90 grados y aguanta.'],
      ['Flexión Sostenida', ['corporal'], HOLD_BW, 'isometric push up hold', 'Baja hasta doblar los codos en 90 grados y aguanta, con el cuerpo recto.'],
      ['Aperturas Sostenidas Con Mancuernas', ['mancuernas'], HOLD, 'isometric dumbbell chest fly hold', 'Acostado, con los codos un poco doblados. Abre los brazos hasta la altura del pecho y aguanta.'],
      ['Cruce Sostenido En Polea', ['polea'], HOLD, 'isometric cable fly hold', 'De pie, con los codos un poco doblados. Junta las manos al frente y aguanta.'],
      ['Press Banca Lento Con Barra', ['barra', 'banco'], SLOW, 'tempo barbell bench press', 'Baja en 3 segundos y sube en 3, sin rebotar en el pecho.'],
      ['Press Banca Lento Con Mancuernas', ['mancuernas', 'banco'], SLOW, 'tempo dumbbell bench press', 'Baja en 3 segundos y sube en 3, sin rebotar abajo.']]],
    [['manguito'], ['deltRear'], 'Codo doblado y pegado al cuerpo. Gira la mano hacia afuera en 3 segundos y vuelve en 3. Los dos lados son una serie.', [
      ['Rotación Externa Lenta En Polea', ['polea'], SLOW_BW, 'tempo cable external rotation'],
      ['Rotación Externa Lenta Con Mancuerna', ['mancuernas'], SLOW_BW, 'tempo side lying external rotation'],
      ['Rotación Interna Sostenida En Polea', ['polea'], HOLD, 'isometric cable internal rotation', 'Codo doblado y pegado al cuerpo. Gira la mano hacia el ombligo y aguanta. Los dos lados son una serie.'],
      ['Elevación Diagonal Sostenida', ['mancuernas'], HOLD, 'isometric scaption hold', 'Sube los brazos en diagonal, entre el frente y el lado, hasta la altura del hombro. Aguanta con los pulgares arriba.']]],
    [['codoFuera'], ['antebrazos'], 'Antebrazo apoyado y palma hacia abajo. Sube la mano en 3 segundos y baja en 3.', [
      ['Muñeca Arriba Lenta Con Mancuerna', ['mancuernas'], SLOW_BW, 'tempo dumbbell wrist extension'],
      ['Muñeca Arriba Lenta Con Barra', ['barra'], SLOW_BW, 'tempo barbell wrist extension'],
      ['Muñeca Arriba Lenta Con Pesa Rusa', ['pesarusa'], SLOW_BW, 'tempo kettlebell wrist extension']]],
    [['codoDentro'], ['antebrazos'], 'Antebrazo apoyado y palma hacia arriba. Sube la mano en 3 segundos y baja en 3.', [
      ['Muñeca Lenta Con Barra', ['barra'], SLOW_BW, 'tempo barbell wrist curl'],
      ['Muñeca Lenta Con Mancuerna', ['mancuernas'], SLOW_BW, 'tempo dumbbell wrist curl'],
      ['Colgado Con Toalla Sostenido', ['dominadas'], HOLD_BW, 'towel hang', 'Pasa una toalla por la barra, tómala de las puntas y cuélgate con los hombros activos.'],
      ['Colgado A Un Brazo Asistido', ['dominadas'], HOLD_BW, 'assisted one arm dead hang', 'Cuélgate de un brazo, con los pies apoyados o la otra mano ayudando. Los dos brazos son una serie.']]],
    [['biceps'], ['biceps'], 'Codos pegados al cuerpo. Sube en 3 segundos y baja en 3, hasta estirar.', [
      ['Curl Lento Con Barra', ['barra'], SLOW, 'tempo barbell curl'],
      ['Curl Lento Con Mancuernas', ['mancuernas'], SLOW, 'tempo dumbbell curl'],
      ['Curl Lento En Polea', ['polea'], SLOW, 'tempo cable curl'],
      ['Dominada Supina Sostenida', ['dominadas'], HOLD_BW, 'chin up isometric hold', 'Palmas hacia ti. Sube hasta doblar los codos en 90 grados y aguanta. Si es mucho, apoya los pies.'],
      ['Brazo Recto Contra La Pared', ['corporal'], HOLD_BW, 'straight arm wall press isometric biceps', 'De pie frente a la pared, brazo estirado al frente y palma hacia arriba. Empuja la pared hacia arriba sin doblar el codo. Los dos brazos son una serie.'],
      ['Giro De Palma Sostenido', ['mancuernas'], HOLD, 'isometric dumbbell supination hold', 'Antebrazo apoyado. Toma la mancuerna de un extremo, con el pulgar arriba, y aguanta sin que gire. Los dos brazos son una serie.']]],
    [['triceps'], ['triceps'], 'Codos quietos y a medio estirar. Aguanta sin que el peso los doble.', [
      ['Tríceps Sostenido En Polea', ['polea'], HOLD, 'isometric triceps pushdown hold'],
      ['Tríceps Sostenido Con Mancuerna', ['mancuernas'], HOLD, 'isometric overhead triceps extension hold'],
      ['Tríceps Sostenido Con Pesa Rusa', ['pesarusa'], HOLD, 'isometric overhead kettlebell triceps extension hold'],
      ['Flexión Diamante Sostenida', ['corporal'], HOLD_BW, 'isometric diamond push up hold', 'Manos juntas bajo el pecho. Baja a la mitad y aguanta.'],
      ['Fondo Sostenido En Banco', ['banco'], HOLD_BW, 'isometric bench dip hold', 'Manos en el banco, detrás de ti. Dobla los codos sin pasar de 90 grados y aguanta.']]],
    // Tobillo y pie. La planta es una fascia, no un tendón, pero se entrena igual (toalla bajo los dedos: Riel 2018, vbn.aau.dk 287166711)
    [['planta', 'aquiles'], ['gemelos'], 'En un escalón, con una toalla enrollada bajo los dedos. Sube en 3 segundos, aguanta 2 y baja en 3. Las dos piernas son una serie.', [
      ['Talón Lento Con Toalla Y Mancuerna', ['mancuernas'], SLOW, 'towel heel raise plantar fascia dumbbell'],
      ['Talón Lento Con Toalla', ['corporal'], SLOW_BW, 'towel heel raise plantar fascia'],
      ['Pie Corto Sostenido', ['corporal'], HOLD_BW, 'short foot exercise', 'De pie y descalzo. Acerca la base del dedo gordo al talón para subir el arco, sin doblar los dedos. Los dos pies son una serie.']]],
    [['peroneos'], ['gemelos'], 'Sentado, con la pierna quieta. Gira la planta del pie hacia afuera y aguanta. Los dos pies son una serie.', [
      ['Pie Hacia Afuera Con Banda', ['banda'], HOLD, 'banded ankle eversion hold'],
      ['Pie Hacia Afuera En Polea', ['polea'], HOLD, 'cable ankle eversion hold'],
      ['Pie Hacia Afuera Contra La Pared', ['corporal'], HOLD_BW, 'isometric ankle eversion wall', 'Sentado, con el borde de afuera del pie contra la pared. Empújala sin mover la pierna. Los dos pies son una serie.'],
      ['Equilibrio En Un Pie', ['corporal'], HOLD_BW, 'single leg balance', 'Descalzo y en un pie, con la rodilla un poco doblada. Para hacerlo más difícil, cierra los ojos. Los dos pies son una serie.']]],
    [['tibialPost'], ['gemelos'], 'Sentado, con la pierna quieta. Gira la planta del pie hacia adentro y aguanta. Los dos pies son una serie.', [
      ['Pie Hacia Adentro Con Banda', ['banda'], HOLD, 'banded ankle inversion hold'],
      ['Pie Hacia Adentro En Polea', ['polea'], HOLD, 'cable ankle inversion hold'],
      ['Pies Uno Contra Otro', ['corporal'], HOLD_BW, 'isometric ankle inversion', 'Sentado, junta los bordes de adentro de los pies. Empuja uno contra el otro y aguanta.'],
      ['Talones Arriba Apretando Una Pelota', ['corporal'], HOLD_BW, 'calf raise ball squeeze tibialis posterior', 'De pie, con una pelota o un cojín entre los talones. Sube a media altura, aprieta y aguanta.']]],
    [['dorsal'], ['dorsales'], '', [
      ['Brazo Recto Sostenido En Polea', ['polea'], HOLD, 'isometric straight arm pulldown hold', 'De pie, con los brazos estirados. Baja la barra hasta la cadera y aguanta.'],
      ['Brazo Recto Sostenido Con Banda', ['banda'], HOLD, 'banded straight arm pulldown hold', 'De pie, con la banda amarrada arriba y los brazos estirados. Bájala hasta la cadera y aguanta.'],
      ['Dominada Sostenida Arriba', ['dominadas'], HOLD_BW, 'pull up top isometric hold', 'Sube hasta pasar la barbilla y aguanta. Si es mucho, apoya los pies.'],
      ['Pullover Sostenido Con Mancuerna', ['mancuernas'], HOLD, 'isometric dumbbell pullover hold', 'Acostado, con la mancuerna sobre el pecho. Llévala hacia atrás de la cabeza hasta donde no se arquee la espalda y aguanta.'],
      ['Remo Sostenido TRX', ['trx'], HOLD_BW, 'TRX row isometric hold', 'Inclinado hacia atrás, lleva el pecho a las manos y aguanta con el cuerpo recto.'],
      ['Brazos Contra El Piso', ['corporal'], HOLD_BW, 'isometric shoulder extension floor', 'Acostado boca arriba, con los brazos estirados junto al cuerpo. Empuja el piso con las manos y aguanta.'],
      ['Jalón Lento En Polea', ['polea'], SLOW, 'tempo lat pulldown', 'Baja la barra al pecho en 3 segundos y sube en 3.'],
      ['Remo Lento Con Barra', ['barra'], SLOW, 'tempo barbell row', 'Espalda recta e inclinada. Lleva la barra al ombligo en 3 segundos y baja en 3.']]],
    [['deltoides'], ['deltLateral'], 'Sube los brazos por el lado hasta un poco antes de la altura del hombro y aguanta.', [
      ['Elevación Lateral Sostenida Con Mancuernas', ['mancuernas'], HOLD, 'isometric dumbbell lateral raise hold'],
      ['Elevación Lateral Sostenida Con Banda', ['banda'], HOLD, 'banded lateral raise hold'],
      ['Elevación Lateral Sostenida En Polea', ['polea'], HOLD, 'isometric cable lateral raise hold', 'De lado a la polea. Sube el brazo hasta un poco antes de la altura del hombro y aguanta. Los dos brazos son una serie.'],
      ['Brazo Contra La Pared', ['corporal'], HOLD_BW, 'isometric shoulder abduction wall', 'De lado a la pared, brazo pegado al cuerpo. Empuja la pared con el dorso de la mano. Los dos brazos son una serie.'],
      ['Pike Sostenido', ['corporal'], HOLD_BW, 'pike push up hold', 'Cadera arriba, en forma de V invertida. Dobla los codos a la mitad y aguanta.'],
      ['Press Militar Lento Con Barra', ['barra'], SLOW, 'tempo barbell overhead press', 'De pie. Sube la barra en 3 segundos y baja en 3.'],
      ['Press De Hombros Lento Con Mancuernas', ['mancuernas'], SLOW, 'tempo dumbbell overhead press', 'Sube en 3 segundos y baja en 3, sin arquear la espalda.']]],
    // La espalda baja ya estaba en la figura, pero no se podía entrenar
    [['lumbar'], ['lumbares', 'gluteos'], 'Boca abajo, con la cadera en el borde del banco y los pies sujetos. Deja el tronco recto en el aire y aguanta.', [
      ['Espalda Recta Sostenida En Banco', ['banco'], HOLD_BW, 'biering sorensen back extension hold'],
      ['Extensión Lumbar Sostenida En Máquina', ['lumbarmaq'], HOLD, 'isometric machine back extension hold', 'Sentado en la máquina. Lleva el tronco atrás hasta quedar derecho y aguanta.'],
      ['Barra Sostenida Bajo La Rodilla', ['barra'], HOLD, 'isometric deadlift hold below knee', 'Levanta la barra hasta justo bajo las rodillas, con la espalda recta, y aguanta.'],
      ['Saco De Arena Abrazado', ['saco'], HOLD, 'sandbag bear hug hold', 'De pie, abraza el saco contra el pecho con la espalda recta y aguanta.'],
      ['Superman Sostenido', ['corporal'], HOLD_BW, 'superman hold', 'Boca abajo, con los brazos adelante. Levanta el pecho y las piernas y aguanta.'],
      ['Buenos Días Lentos Con Barra', ['barra'], SLOW, 'tempo barbell good morning', 'Barra en la espalda y rodillas un poco dobladas. Inclínate en 3 segundos y vuelve en 3.']]],
    // En máquina: la extensión de cuádriceps sostenida es la prueba clásica para el tendón de la rodilla
    [['rodilla'], ['cuadriceps'], 'Rodillas a 60 grados, a medio camino. Empuja y quédate ahí.', [
      ['Extensión De Cuádriceps Sostenida En Máquina', ['cuadmaq'], HOLD, 'isometric leg extension hold'],
      ['Prensa Lenta En Máquina', ['prensa'], SLOW, 'tempo leg press', 'Baja en 3 segundos y sube en 3, sin despegar la cadera del asiento.']]],
    [['isquios'], ['isquios'], 'Dobla las rodillas a la mitad y quédate ahí.', [
      ['Curl Femoral Sostenido En Máquina', ['femoralmaq'], HOLD, 'isometric machine leg curl hold']]],
    [['aquiles'], ['gemelos'], 'Rodillas estiradas. Sube los talones a media altura y quédate ahí.', [
      ['Talones Arriba En Máquina', ['gemelomaq'], HOLD, 'isometric machine calf raise hold']]],
    // Con banda, para quien la tiene
    [['rodilla'], ['cuadriceps'], '', [
      ['Sentadilla Española Sostenida', ['banda'], HOLD, 'spanish squat isometric hold', 'Banda gruesa amarrada a algo firme y detrás de las rodillas. Siéntate hacia atrás con la canilla vertical y aguanta.']]],
    [['isquios'], ['isquios'], '', [
      ['Curl Femoral Sostenido Con Banda', ['banda'], HOLD, 'banded hamstring curl isometric hold', 'Boca abajo, con la banda en el tobillo. Dobla la rodilla a la mitad y aguanta. Las dos piernas son una serie.']]],
    [['aductor'], ['aductores'], '', [
      ['Aducción Sostenida Con Banda', ['banda'], HOLD, 'banded hip adduction hold', 'De pie, con la banda en el tobillo. Cruza la pierna un poco por delante y aguanta. Las dos piernas son una serie.']]],
    [['gluteo'], ['abductores'], '', [
      ['Abducción Sostenida Con Banda', ['banda'], HOLD_HIP, 'banded standing hip abduction hold', 'De pie, con la banda en los tobillos. Abre una pierna y aguanta. Las dos piernas son una serie.']]],
    [['psoas'], ['cuadriceps'], '', [
      ['Rodilla Arriba Con Banda', ['banda'], HOLD, 'banded hip flexion hold', 'De pie, con la banda en los pies. Sube una rodilla a la altura de la cadera y aguanta. Las dos piernas son una serie.'],
      ['Piernas Arriba Sostenidas Sentado', ['corporal'], HOLD_BW, 'seated straight leg raise hold', 'Sentado en el piso, piernas estiradas y manos a los lados. Levanta los talones y aguanta.']]],
    [['tibial'], ['gemelos'], '', [
      ['Punta Arriba Con Banda', ['banda'], HOLD, 'banded ankle dorsiflexion hold', 'Sentado, con la banda en la punta del pie y amarrada al frente. Lleva la punta hacia ti y aguanta. Los dos pies son una serie.']]],
    [['pecho'], ['pectoral'], '', [
      ['Cruce Sostenido Con Banda', ['banda'], HOLD, 'banded chest fly hold', 'Banda amarrada atrás y codos un poco doblados. Junta las manos al frente y aguanta.']]],
    [['manguito'], ['deltRear'], '', [
      ['Rotación Externa Sostenida Con Banda', ['banda'], HOLD, 'banded external rotation hold', 'Codos doblados y pegados al cuerpo. Abre la banda con las manos hacia afuera y aguanta.'],
      ['Rotación Interna Contra La Pared', ['corporal'], HOLD_BW, 'isometric shoulder internal rotation wall', 'En el marco de una puerta, codo doblado y pegado al cuerpo. Empuja con la palma hacia adentro. Los dos brazos son una serie.']]],
    [['codoFuera'], ['antebrazos'], '', [
      ['Muñeca Arriba Con Banda', ['banda'], HOLD, 'banded wrist extension hold', 'Banda pisada, antebrazo apoyado y palma hacia abajo. Levanta la mano y aguanta. Los dos lados son una serie.'],
      ['Apoyo Sobre El Dorso De La Mano', ['corporal'], HOLD_BW, 'back of hand weight shift', 'De rodillas, con el dorso de las manos en el piso y los codos estirados. Carga poco peso y aguanta.']]],
    [['codoDentro'], ['antebrazos'], '', [
      ['Agarre Sostenido Con Banda', ['banda'], HOLD, 'banded wrist flexion hold', 'Banda pisada, antebrazo apoyado y palma hacia arriba. Sube la mano y aguanta. Los dos lados son una serie.'],
      ['Apretón De Toalla', ['corporal'], HOLD_BW, 'towel squeeze grip isometric', 'Enrolla una toalla, apriétala con fuerza y aguanta. Las dos manos son una serie.']]],
    [['biceps'], ['biceps'], '', [
      ['Curl Sostenido Con Banda', ['banda'], HOLD, 'banded biceps curl hold', 'Pisa la banda. Dobla los codos en 90 grados y aguanta sin balancearte.']]],
    [['triceps'], ['triceps'], '', [
      ['Tríceps Sostenido Con Banda', ['banda'], HOLD, 'banded triceps pushdown hold', 'Banda amarrada arriba y codos pegados al cuerpo. Estira a la mitad y aguanta.']]]
  ].map(([tendons, muscles, how, list]) => ({ list: list.map(([name, eq, dose, en, own]) => ({ name, equipment: eq, primary: muscles, secondary: [], tendons, how: own || how, sides: (own || how).includes('son una serie'), dose, english: en, ...(dose.unit ? { unit: dose.unit } : {}) })) }));
  const TENDON_EXERCISES = TENDON_SLOTS.flatMap((s) => s.list);
  // Los que cargan bien otro tendón además del suyo. El primero es el principal: solo ese da rango por comparación
  const ALSO = {
    'Colgado Sostenido': ['dorsal'], 'Colgado Con Toalla Sostenido': ['dorsal'], 'Colgado A Un Brazo Asistido': ['dorsal'], 'Dominada Supina Sostenida': ['dorsal'], 'Dominada Sostenida Arriba': ['biceps'], 'Remo Sostenido TRX': ['biceps'],
    'Elevación Diagonal Sostenida': ['deltoides'], 'Flexión Sostenida': ['triceps'], 'Press Banca Lento Con Barra': ['triceps'], 'Press Banca Lento Con Mancuernas': ['triceps'], 'Press Militar Lento Con Barra': ['triceps'], 'Pike Sostenido': ['triceps'],
    'Talón Arriba A Una Pierna': ['tibialPost'], 'Talón Lento A Una Pierna': ['tibialPost'], 'Equilibrio En Un Pie': ['tibialPost'], 'Talones Arriba Apretando Una Pelota': ['aquiles'],
    'Rodillas Arriba Sostenidas Colgado': ['codoDentro'], 'Plancha Lateral Sostenida Con Pierna Arriba': ['aductor']
  };
  ['Peso Muerto Rumano Sostenido Con Barra', 'Peso Muerto Rumano Lento Con Barra'].forEach((n) => { ALSO[n] = ['lumbar']; });
  TENDON_EXERCISES.forEach((e) => { if (ALSO[e.name]) e.tendons = e.tendons.concat(ALSO[e.name]); });
  // Sin peso no se puede cargar más: al llegar al tope se pasa a la versión que sigue
  const HARDER = {
    'Pared Sostenida Sin Peso': 'Pared Sostenida A Una Pierna', 'Zancada Sostenida': 'Pared Sostenida A Una Pierna', 'Sentadilla Dividida Lenta': 'Sentadilla Lenta A Una Pierna Al Banco',
    'Apretón De Aductores': 'Copenhagen Sostenida', 'Copenhagen Sostenida': 'Copenhagen Larga Sostenida', 'Pierna Arriba De Lado': 'Plancha Lateral Sostenida Con Pierna Arriba',
    'Pies Uno Contra Otro': 'Talones Arriba Apretando Una Pelota', 'Pie Hacia Afuera Contra La Pared': 'Equilibrio En Un Pie',
    'Rodilla Arriba De Pie': 'Rodillas Arriba Sostenidas Colgado', 'Flexión Sostenida De Rodillas': 'Flexión Sostenida',
    'Colgado Sostenido': 'Colgado Con Toalla Sostenido', 'Colgado Con Toalla Sostenido': 'Colgado A Un Brazo Asistido', 'Curl Sostenido Con Toalla': 'Dominada Supina Sostenida'
  };

  /*
   * Días sugeridos: qué lleva cada uno, en orden, con [versiones, series, descanso].
   * Los ejercicios salen de rutinas de tendones para gente sana: la de cuerpo completo de BoxLife
   * (boxlifemagazine.com/total-body-isometric-tendon-strengthening: 20 a 45 s, 3 a 5 series, 2 a 5 días por semana)
   * y la de Built With Science (how-to-strengthen-weak-tendons: aguantar 30 s, 3 series). El último de cada día es lento
   * y pesado, como en los programas HSR (6 a 8 s por repetición, PMC9124646; hasta 6 RM, physiotutors.com hsr-for-lateral-elbow-tendinopathy). Lo principal lleva 3 series y lo chico 2, para no pasar de una hora.
   * No se copiaron las dosis diarias de rehabilitación (Alfredson: 180 repeticiones diarias por pierna).
   */
  const versions = (name) => TENDON_SLOTS.find((s) => s.list.some((e) => e.name === name)).list.map((e) => e.name);
  const TENDON_PLAN = {
    piernas: [
      [versions('Talones Arriba Con Barra'), 3, 120],
      [versions('Pared Sostenida Con Mancuernas'), 3, 120],
      [versions('Puente Largo Con Barra'), 3, 90],
      [versions('Copenhagen Sostenida').slice(0, 2), 2, 60],
      [['Pierna Arriba De Lado'], 2, 60],
      [['Rodilla Arriba Con Pesa Rusa', 'Rodilla Arriba En Polea', 'Rodilla Arriba De Pie'], 2, 60],
      [versions('Sentadilla Lenta Con Barra'), 3, 150]
    ],
    tobillos: [
      [['Talón Lento Con Toalla Y Mancuerna', 'Talón Lento Con Toalla'], 3, 90],
      [['Pie Hacia Afuera Con Banda', 'Pie Hacia Afuera En Polea', 'Pie Hacia Afuera Contra La Pared'], 3, 60],
      [['Pie Hacia Adentro Con Banda', 'Pie Hacia Adentro En Polea', 'Pies Uno Contra Otro'], 3, 60],
      [['Puntas Arriba Contra La Pared'], 3, 60]
    ],
    brazos: [
      [['Flexión Sostenida'], 3, 90],
      [versions('Rotación Externa Sostenida En Polea'), 3, 60],
      [['Elevación Diagonal Sostenida'], 2, 60],
      [versions('Muñeca Arriba Con Mancuerna'), 3, 60],
      [versions('Colgado Sostenido'), 3, 90],
      [versions('Curl Sostenido Con Barra'), 3, 90],
      [versions('Extensión De Tríceps Lenta En Polea'), 3, 150]
    ],
    // Un solo día, con las zonas de la rutina de BoxLife
    completo: [
      [versions('Talones Arriba Con Barra'), 3, 60],
      [versions('Pared Sostenida Con Mancuernas'), 3, 60],
      [versions('Puente Largo Con Barra'), 3, 60],
      [['Pierna Arriba De Lado'], 2, 60],
      [['Flexión Sostenida'], 3, 60],
      [versions('Rotación Externa Sostenida En Polea'), 2, 60],
      [versions('Curl Sostenido Con Barra'), 3, 60],
      [versions('Muñeca Arriba Con Mancuerna'), 2, 60]
    ],
    // Pocos minutos al terminar de entrenar, como el mantenimiento de Built With Science (30 s, 3 series)
    'corto-arriba': [
      [['Flexión Sostenida'], 3, 45],
      [versions('Curl Sostenido Con Barra'), 3, 45],
      [versions('Tríceps Sostenido En Polea').slice(0, 4), 3, 45]
    ],
    'corto-piernas': [
      [versions('Pared Sostenida Con Mancuernas').concat('Pared Sostenida Sin Peso'), 3, 45],
      [versions('Puente Largo Con Barra'), 3, 45],
      [versions('Talones Arriba Con Barra'), 3, 45]
    ],
    // Todo lento y con peso, como los programas HSR: 3 series y 2 minutos de descanso
    'lento-piernas': [
      [versions('Sentadilla Lenta Con Barra'), 3, 120],
      [versions('Peso Muerto Rumano Lento Con Barra').slice(0, 3).concat('Deslizamiento De Talones Lento'), 3, 120],
      [versions('Talones Lentos Con Barra'), 3, 120]
    ],
    'lento-brazos': [
      [['Press Banca Lento Con Barra', 'Press Banca Lento Con Mancuernas', 'Flexión Sostenida'], 3, 120],
      [['Remo Lento Con Barra', 'Jalón Lento En Polea', 'Remo Sostenido TRX', 'Brazos Contra El Piso'], 3, 120],
      [['Curl Lento Con Barra', 'Curl Lento Con Mancuernas', 'Curl Lento En Polea', 'Curl Sostenido Con Toalla'], 3, 120],
      [versions('Extensión De Tríceps Lenta En Polea'), 3, 120],
      [versions('Muñeca Arriba Lenta Con Mancuerna').concat('Muñeca Arriba Sin Peso'), 3, 120]
    ]
  };

  // Zonas para elegir tendones: agrupan la lista de "Por tendones" y son las partes de "Haz tu split"
  const TENDON_ZONES = [
    { name: 'Pecho y hombro', ids: ['pecho', 'deltoides', 'manguito', 'dorsal'], sets: [4, 3, 2, 1], slots: [
      ['Flexión Sostenida'], versions('Rotación Externa Sostenida En Polea'),
      ['Colgado Sostenido', 'Brazo Recto Sostenido En Polea', 'Remo Sostenido TRX', 'Pullover Sostenido Con Mancuerna', 'Brazos Contra El Piso'],
      versions('Elevación Lateral Sostenida Con Mancuernas')] },
    { name: 'Codo y brazo', ids: ['biceps', 'triceps', 'codoFuera', 'codoDentro'], sets: [4, 3, 2, 2], slots: [
      versions('Curl Sostenido Con Barra'), versions('Extensión De Tríceps Lenta En Polea'),
      versions('Muñeca Arriba Con Mancuerna'), versions('Agarre Sostenido Con Mancuerna')] },
    { name: 'Cadera y espalda baja', ids: ['gluteo', 'psoas', 'aductor', 'lumbar'], sets: [4, 3, 2, 1], slots: [
      ['Pierna Arriba De Lado'], versions('Copenhagen Sostenida').slice(0, 2),
      ['Rodilla Arriba Con Pesa Rusa', 'Rodilla Arriba En Polea', 'Rodilla Arriba De Pie'],
      ['Espalda Recta Sostenida En Banco', 'Superman Sostenido']] },
    { name: 'Rodilla', ids: ['rodilla', 'isquios'], sets: [3, 3, 2, 2], slots: [
      versions('Pared Sostenida Con Mancuernas'), versions('Puente Largo Con Barra'), versions('Sentadilla Lenta Con Barra')] },
    { name: 'Tobillo y pie', ids: ['aquiles', 'planta', 'peroneos', 'tibialPost', 'tibial'], sets: [5, 4, 2, 1], slots: [
      versions('Talones Arriba Con Barra'), ['Talón Lento Con Toalla Y Mancuerna', 'Talón Lento Con Toalla'],
      TENDON_PLAN.tobillos[1][0], TENDON_PLAN.tobillos[2][0], ['Puntas Arriba Contra La Pared']] }
  ];

  const WEEKLY = 'Hazlo 2 o 3 veces por semana, con al menos un día de por medio.';

  /** Los splits de tendones con lo que se puede hacer con ese equipo: la primera versión que calce de cada ejercicio. */
  function tendonSplits(equipment) {
    const can = (n) => TENDON_EXERCISES.find((e) => e.name === n).equipment.every((x) => x === 'corporal' || equipment.includes(x));
    const day = (id, name, what) => ({
      id: `tendon-${id}`, tendon: true, name, desc: `${what} ${WEEKLY}`,
      items: TENDON_PLAN[id].map(([names, sets, rest]) => ({ name: names.find(can), sets, reps: TENDON_EXERCISES.find((e) => e.name === names.find(can))?.dose.reps, rest })).filter((it) => it.name)
    });
    return [
      { id: 't-zonas', name: 'Por zonas', days: '3 días, cada uno 2 veces por semana', routines: [
        day('piernas', 'Piernas', 'Aquiles, rodilla, isquiotibiales, aductores, glúteo medio y psoas.'),
        day('brazos', 'Brazos', 'Pecho, hombro, dorsal, codo, bíceps y tríceps.'),
        day('tobillos', 'Tobillos', 'Planta del pie, peroneos y tibiales.')] },
      { id: 't-completo', name: 'Todo en un día', days: '2 o 3 días por semana', routines: [
        day('completo', 'Cuerpo completo', 'Los tendones principales en una sesión.')] },
      { id: 't-corto', name: 'Corto', days: '13 minutos, al terminar de entrenar', routines: [
        day('corto-arriba', 'Arriba', 'Pecho, bíceps y tríceps. Para el final de Push o Pull.'),
        day('corto-piernas', 'Abajo', 'Rodilla, isquiotibiales y Aquiles. Para el final de Legs.')] },
      { id: 't-lento', name: 'Lento y pesado', days: '2 o 3 días por semana', routines: [
        day('lento-piernas', 'Piernas lento', 'Rodilla, isquiotibiales y Aquiles, 3 segundos al bajar y 3 al subir.'),
        day('lento-brazos', 'Brazos lento', 'Pecho, dorsal, codo, bíceps y tríceps, 3 segundos al bajar y 3 al subir.')] }
    ];
  }

  // Rutinas para barra + mancuernas + banco + TRX. reps es texto (rango), rest en segundos.
  const R = (ex, sets, reps, rest = 90) => ({ name: ex, sets, reps, rest });

  // Push / Pull / Legs de bajo volumen y alta intensidad, al estilo de Jeff Nippard:
  // todas las series al fallo, como máximo 3 por ejercicio. El calentamiento no se anota.
  const FAILURE = 'Todas las series al fallo, máximo 3 por ejercicio. Calienta antes con 1 o 2 series ligeras que no se anotan.';
  const ROUTINES = [
    {
      id: 'ppl-push',
      name: 'Push',
      failure: true,
      desc: `Pecho, hombro y tríceps. ${FAILURE}`,
      minutes: 50,
      items: [
        R('Press Banca', 3, '6–8', 180),
        R('Press Inclinado Con Mancuernas', 2, '8–10', 150),
        R('Press De Hombros Con Mancuernas', 2, '8–10', 120),
        R('Elevaciones Laterales', 3, '10–15', 75),
        R('Aperturas Con Mancuernas', 2, '10–12', 90),
        R('Extensión De Tríceps Sobre La Cabeza', 2, '10–12', 75)
      ]
    },
    {
      id: 'ppl-pull',
      name: 'Pull',
      failure: true,
      desc: `Espalda, hombro posterior y bíceps. ${FAILURE}`,
      minutes: 50,
      items: [
        R('Remo Con Barra', 3, '6–8', 180),
        R('Remo Con Mancuerna', 2, '8–10', 120),
        R('Pullover Con Mancuerna', 2, '10–12', 90),
        R('Pájaros Con Mancuernas', 2, '12–15', 75),
        R('Curl Con Barra', 2, '8–10', 90),
        R('Curl Martillo', 2, '10–12', 75)
      ]
    },
    {
      id: 'ppl-legs',
      name: 'Legs',
      failure: true,
      desc: `Cuádriceps, isquios, glúteos, gemelos y abdomen. ${FAILURE}`,
      minutes: 55,
      items: [
        R('Sentadilla Con Barra', 3, '6–8', 180),
        R('Peso Muerto Rumano', 3, '8–10', 150),
        R('Sentadilla Búlgara', 2, '8–10', 120),
        R('Curl Femoral TRX', 2, '10–12', 90),
        R('Elevación De Gemelos Con Barra', 3, '10–15', 75),
        R('Rodillas Al Pecho TRX', 2, '10–15', 60)
      ]
    }
  ];
  // Divisiones para elegir al empezar. Mismo criterio: al fallo, máximo 3 series y solo el equipo de la casa.
  const S = (id, name, what, minutes, items) => ({ id, name, failure: true, desc: `${what}. ${FAILURE}`, minutes, items });
  const LEGS = ROUTINES[2].items;
  const SPLIT_ROUTINES = [
    ...ROUTINES,
    S('fb-a', 'Full Body A', 'Todo el cuerpo', 55, [
      R('Sentadilla Con Barra', 3, '6–8', 180), R('Press Banca', 3, '6–8', 180), R('Remo Con Barra', 3, '6–8', 180),
      R('Elevaciones Laterales', 2, '10–15', 75), R('Curl Con Barra', 2, '8–10', 90), R('Extensión De Tríceps Sobre La Cabeza', 2, '10–12', 75)]),
    S('fb-b', 'Full Body B', 'Todo el cuerpo', 55, [
      R('Peso Muerto Rumano', 3, '8–10', 180), R('Press Militar', 3, '6–8', 180), R('Remo Con Mancuerna', 3, '8–10', 120),
      R('Press Inclinado Con Mancuernas', 2, '8–10', 150), R('Sentadilla Búlgara', 2, '8–10', 120), R('Elevación De Gemelos Con Barra', 2, '10–15', 75)]),
    S('ul-upper-a', 'Upper A', 'Pecho, espalda, hombro y brazos', 55, [
      R('Press Banca', 3, '6–8', 180), R('Remo Con Barra', 3, '6–8', 180), R('Press De Hombros Con Mancuernas', 2, '8–10', 120),
      R('Pullover Con Mancuerna', 2, '10–12', 90), R('Curl Con Barra', 2, '8–10', 90), R('Extensión De Tríceps Sobre La Cabeza', 2, '10–12', 75)]),
    S('ul-lower-a', 'Lower A', 'Cuádriceps, isquios, glúteos, gemelos y abdomen', 55, LEGS),
    S('ul-upper-b', 'Upper B', 'Hombro, espalda, pecho y bíceps', 55, [
      R('Press Militar', 3, '6–8', 180), R('Remo Con Mancuerna', 3, '8–10', 120), R('Press Inclinado Con Mancuernas', 3, '8–10', 150),
      R('Pájaros Con Mancuernas', 2, '12–15', 75), R('Elevaciones Laterales', 3, '10–15', 75), R('Curl Martillo', 2, '10–12', 75)]),
    S('ul-lower-b', 'Lower B', 'Glúteos, isquios, cuádriceps, gemelos y abdomen', 55, [
      R('Peso Muerto', 3, '6–8', 180), R('Hip Thrust', 3, '8–10', 150), R('Zancadas Con Mancuernas', 2, '8–10', 120),
      R('Sentadilla Goblet', 2, '10–12', 90), R('Elevación De Gemelos', 3, '10–15', 75), R('Crunch Inverso', 2, '10–15', 60)]),
    S('bro-pecho', 'Pecho', 'Pecho', 45, [
      R('Press Banca', 3, '6–8', 180), R('Press Inclinado Con Mancuernas', 3, '8–10', 150), R('Aperturas Con Mancuernas', 3, '10–12', 90), R('Flexiones', 2, '10–20', 75)]),
    S('bro-espalda', 'Espalda', 'Dorsales, trapecio y hombro posterior', 50, [
      R('Remo Con Barra', 3, '6–8', 180), R('Remo Con Mancuerna', 3, '8–10', 120), R('Pullover Con Mancuerna', 3, '10–12', 90), R('Encogimientos Con Mancuernas', 3, '10–12', 75)]),
    S('bro-piernas', 'Piernas', 'Cuádriceps, isquios, glúteos, gemelos y abdomen', 55, LEGS),
    S('bro-hombros', 'Hombros', 'Hombro frontal, lateral y posterior', 45, [
      R('Press Militar', 3, '6–8', 180), R('Press De Hombros Con Mancuernas', 2, '8–10', 120), R('Elevaciones Laterales', 3, '10–15', 75), R('Pájaros Con Mancuernas', 3, '12–15', 75)]),
    S('bro-brazos', 'Brazos', 'Bíceps, tríceps y antebrazos', 45, [
      R('Curl Con Barra', 3, '8–10', 90), R('Press Cerrado', 3, '6–8', 150), R('Curl Martillo', 3, '10–12', 75), R('Extensión De Tríceps Sobre La Cabeza', 3, '10–12', 75), R('Curl De Muñeca Con Mancuernas', 2, '12–15', 60)])
  ];
  // goal: días por semana con que parte la racha; days: lo que se lee en la lista
  const SPLITS = [
    { id: 'full', name: 'Full Body', days: '2 o 3 días por semana', goal: 3, routines: ['fb-a', 'fb-b'] },
    { id: 'upper', name: 'Upper Lower', days: '4 días por semana', goal: 4, routines: ['ul-upper-a', 'ul-lower-a', 'ul-upper-b', 'ul-lower-b'] },
    { id: 'ppl', name: 'Push Pull Legs', days: '3 o 6 días por semana', goal: 3, routines: ['ppl-push', 'ppl-pull', 'ppl-legs'] },
    { id: 'bro', name: 'Bro Split', days: '5 días por semana', goal: 5, routines: ['bro-pecho', 'bro-espalda', 'bro-piernas', 'bro-hombros', 'bro-brazos'] }
  ].map((s) => ({ ...s, routines: s.routines.map((id) => SPLIT_ROUTINES.find((r) => r.id === id)) }));

  // Rutinas sugeridas de versiones anteriores, que la v1.7 reemplaza por Push / Pull / Legs
  const OLD_ROUTINE_IDS = ['full-a', 'full-b', 'empuje', 'tiron', 'pierna', 'trx'];

  const foldName = (s) => String(s || '')
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const byFold = new Map(EXERCISES.concat(TENDON_EXERCISES, CARDIO).map((e) => [foldName(e.name), e]));
  const muscleById = new Map(MUSCLES.map((m) => [m.id, m]));
  const groupById = new Map(GROUPS.map((g) => [g.id, g]));

  // Videos cortos de MuscleWiki en YouTube, para abrirlos directo
  const VIDEOS = {
    'Pullover Con Mancuerna': '_SMllwNTV3g',
    'Curl Inclinado Con Mancuernas': 'mZRAbmsJwQc',
    'Leñador En Polea': 'GhmJSUnJP98',
    'Crunch En Polea': 'ASLUTrxV0E0',
    'Press Pallof': 'fDKZtozsPws',
    'Plancha': 'LUFoCNU0dRY',
    'Sentadilla Goblet': '_0N-TnN8J1E',
    'Remo Con Barra': '10XXqWgndZE',
    'Peso Muerto': 'KuZSlDBgKGM',
    'Pájaros En Banco Inclinado': '1ma44QZzLuo',
    'Sentadilla TRX': 'lFFwHKY92BE',
    'Y-T TRX': 'FJaVBH7K3f8',
    'Remo TRX': 'Oj9GjYg5r4k',
    'Aperturas TRX': 'm-eEBhPOHvM',
    'Remo Ancho TRX': 'UKU9ItdNbcc',
    'Almeja': 'LDEaeyVeGvg',
    'Giros Rusos': 'j_0I-O9qQiA',
    'Buenos Días': '-9B8ye0mjho',
    'Curl Martillo': 'fD9GIlnyAos',
    'Press Banca': '4uSFvPyZI7I',
    'Press Banca Inclinado': '_aJHyS_JAaY',
    'Press Cerrado': 'f3Ucx8HEZ_Y',
    'Press Militar': 'fwc913-Yrns',
    'Peso Muerto Rumano': 'v7Dc3lcct3M',
    'Sentadilla Con Barra': 'tqNOKlID5tM',
    'Sentadilla Frontal': '7kgpPaxVOtE',
    'Hip Thrust': 'H_0G6HjEh7g',
    'Curl Con Barra': 'bcHKFteJa_A',
    'Press Francés': 'PmzD06M6juc',
    'Remo Al Mentón': 'Dt8mk0StgrM',
    'Elevación De Gemelos Con Barra': '-A8RDjOi_Rw',
    'Peso Muerto Sumo': 'pcu3TJNP7tE',
    'Curl Inverso Con Barra': 'Zi9cM4icoyk',
    'Curl De Muñeca Con Barra': 'ipmHI_LoWqA',
    'Curl De Muñeca Tras La Espalda': 'oNdAuKbeKnI',
    'Rueda Abdominal Con Barra': 'oAkHoqmkWIk',
    'Press Banca Con Mancuernas': 'EQGRX3nZOYg',
    'Press Inclinado Con Mancuernas': '1ChxmaTBQM0',
    'Aperturas Con Mancuernas': 'KIxb2_1ycmo',
    'Press De Hombros Con Mancuernas': 'Ndw1hWDhs8w',
    'Press De Hombros Sentado Con Mancuernas': 'U8gFooqv0WU',
    'Elevaciones Laterales': 'WAoUNUkni9Y',
    'Pájaros Con Mancuernas': '4BXsClWuPrM',
    'Remo Con Mancuerna': 'lOsU4wCPY2o',
    'Curl Con Mancuernas': 'lzwKqikyYlY',
    'Extensión De Tríceps Sobre La Cabeza': 'M5PPfzTvbnY',
    'Sentadilla Búlgara': 'ruay3opK2mE',
    'Sentadilla Búlgara Con Barra': 'qdzgByB7Te8',
    'Zancada Inversa Con Pesa Rusa': 'C_aDqJafECE',
    'Zancada Lateral Con Pesa Rusa': '20DUEusp-AA',
    'Zancadas Con Pesa Rusa': 'jpdh_SWjTX4',
    'Encogimientos Con Pesa Rusa': '0cZV2Xkd_xs',
    'Giros Rusos Con Pesa Rusa': 'pxIi1wVIrE0',
    'Abdominal Completo Con Mancuerna': 'LIq_YQqiOtY',
    'Peso Muerto Rumano Con Mancuernas': 'G6JfppwXge4',
    'Elevación De Gemelos': 'n6LP4UC_L80',
    'Elevaciones Frontales': 'vp_4BaApbGw',
    'Curl De Muñeca Con Mancuernas': 'dNSMyoplyy4',
    'Extensión De Muñeca Con Mancuernas': 'xOdhxL4vMAs',
    'Curl Inverso Con Mancuernas': 'mEQLEDenxsI',
    'Leñador Con Mancuerna': 'etl87SX_itM',
    'Puente De Glúteos Con Mancuerna': 'aV4Kje5Bv-0',
    'Flexiones': 'FA5KifI5IyU',
    'Fondos En Banco': 'AsK5U_vJ5eQ',
    'Crunch': 'NOq1MHw8dYo',
    'Elevación De Piernas': '9pZQ75l7Y00',
    'Superman': 'p6bK1_Jo0b8',
    'Puente De Glúteos': '94maRL127Ig',
    'Flexiones Diamante': 'MhMP_BXge2I',
    'Flexiones Declinadas': '1Y5GGmnDHOA',
    'Flexiones Pike': 'xxWbfDg9oS0',
    'Plancha Lateral': 'WJ-hdGm0gtQ',
    'Dominadas': 'H6bK3EaV5AM',
    'Dominadas Supinas': 'v7BuGTumRUg',
    'Elevación De Piernas Colgado': 'FlJVzEoh24g',
    'Rodillas Al Pecho Colgado': 'jOZpm-kMt7w',
    'Remo Invertido': 'I0kAwWhJIeY',
    'Flexiones Inclinadas': 'GexnJbURDq4',
    'Sentadilla Libre': 'GA0vp0LxaVM',
    'Sentadilla Búlgara Sin Peso': 'O8FVKazzTPo',
    'Sentadilla Con Salto': '3HuUPYBaFMA',
    'Zancadas Sin Peso': 'hRyH9tVwMjU',
    'Puente De Glúteos A Una Pierna': 'chhwS20_MLU',
    'Curl Nórdico': 'gFsWDA_y1Po',
    'Elevación De Gemelos Sin Peso': 'iHj4ytLHZFU',
    'Jalón Supino': 'unJj0NLFzvw',
    'Pullover En Polea': 'F8b9LUfrmSs',
    'Remo Sentado En Polea': 'G70PxKg1LTs',
    'Face Pull En Polea': 'pUPG1QE8q0U',
    'Pájaros En Polea': 'aF62FpXWqBc',
    'Encogimientos En Polea': 'DwFuFwAS7lU',
    'Remo Al Mentón En Polea': 'u3gupaNKlgI',
    'Cruce De Poleas': 'bOrlph-nOus',
    'Press De Pecho En Polea': 'TX4eBcU84uc',
    'Elevación Lateral En Polea': 'lriPaZuOsfs',
    'Extensión De Tríceps En Polea': '_eb4RdNXS8Y',
    'Curl Bayesian En Polea': 'VlACMxVsaF8',
    'Curl Inverso En Polea': '2Ew1zTntbDY',
    'Patada De Glúteo En Polea': 'k-urR-Ytel4',
    'Pull Through En Polea': 'd3qdFa4kc4E',
    'Abducción De Cadera En Polea': 'ZPmQ-SUD8_g',
    'Curl Femoral En Polea': 'ZKb8dHjQOag',
  };

  // Nombre en inglés: así se busca el video de los demás
  const ENGLISH = {
    'Dominadas Asistidas En Máquina': 'machine assisted pull up', 'Fondos Asistidos En Máquina': 'machine assisted dip', 'Press Declinado En Máquina': 'machine decline chest press', 'Remo Bajo En Máquina': 'machine low row', 'Remo A Un Brazo En Máquina': 'machine single arm row', 'Prensa Horizontal En Máquina': 'horizontal leg press', 'Sentadilla En V En Máquina': 'machine v squat', 'Curl Femoral De Rodillas En Máquina': 'machine kneeling leg curl', 'Glute Ham Raise': 'glute ham raise', 'Hiperextensión Inversa En Máquina': 'reverse hyperextension machine', 'Abducción De Cadera De Pie En Máquina': 'machine standing hip abduction', 'Elevación De Gemelos Tipo Burro En Máquina': 'machine donkey calf raise', 'Crunch Oblicuo En Máquina': 'machine oblique crunch', 'Agarre En Máquina': 'plate loaded gripper machine', 'Sentadilla Frontal En Smith': 'smith machine front squat', 'Sentadilla Dividida En Smith': 'smith machine split squat', 'Peso Muerto En Smith': 'smith machine deadlift', 'Press Declinado En Smith': 'smith machine decline bench press', 'Remo Al Mentón En Smith': 'smith machine upright row', 'Jalón Agarre Neutro': 'neutral grip lat pulldown', 'Remo Sentado Agarre Ancho En Polea': 'wide grip seated cable row', 'Aperturas En Polea Con Banco': 'cable bench chest fly', 'Press De Hombros En Polea': 'cable shoulder press', 'Curl En Polea Alta': 'overhead cable curl', 'Curl Predicador En Polea': 'cable preacher curl', 'Extensión De Tríceps Agarre Inverso En Polea': 'reverse grip cable triceps pushdown',
    'Press Banca': 'barbell bench press', 'Press Banca Inclinado': 'incline barbell bench press', 'Press Cerrado': 'close grip bench press', 'Press Militar': 'barbell overhead press',
    'Remo Con Barra': 'barbell bent over row', 'Peso Muerto': 'barbell deadlift', 'Peso Muerto Rumano': 'barbell romanian deadlift', 'Sentadilla Con Barra': 'barbell squat',
    'Sentadilla Frontal': 'barbell front squat', 'Hip Thrust': 'barbell hip thrust', 'Zancadas Con Barra': 'barbell lunge', 'Buenos Días': 'barbell good morning',
    'Curl Con Barra': 'barbell curl', 'Press Francés': 'barbell skullcrusher', 'Remo Al Mentón': 'barbell upright row', 'Elevación De Gemelos Con Barra': 'barbell calf raise',
    'Remo Pendlay': 'pendlay row', 'Push Press': 'barbell push press', 'Peso Muerto Sumo': 'barbell sumo deadlift', 'Puente De Glúteos Con Barra': 'barbell glute bridge',
    'Zancada Inversa Con Barra': 'barbell reverse lunge', 'Encogimientos Con Barra': 'barbell shrug', 'Curl Inverso Con Barra': 'barbell reverse curl',
    'Curl De Muñeca Con Barra': 'barbell wrist curl', 'Extensión De Muñeca Con Barra': 'barbell wrist extension', 'Curl De Muñeca Tras La Espalda': 'barbell behind the back wrist curl',
    'Elevación De Gemelos Sentado Con Barra': 'barbell seated calf raise', 'Rueda Abdominal Con Barra': 'barbell ab rollout', 'Press Banca Con Mancuernas': 'dumbbell bench press',
    'Press Inclinado Con Mancuernas': 'dumbbell incline bench press', 'Aperturas Con Mancuernas': 'dumbbell chest fly', 'Pullover Con Mancuerna': 'dumbbell pullover',
    'Press De Hombros Con Mancuernas': 'dumbbell overhead press', 'Elevaciones Laterales': 'dumbbell lateral raise', 'Pájaros Con Mancuernas': 'dumbbell rear delt fly',
    'Remo Con Mancuerna': 'dumbbell single arm row', 'Encogimientos Con Mancuernas': 'dumbbell shrug', 'Curl Con Mancuernas': 'dumbbell curl', 'Curl Martillo': 'dumbbell hammer curl',
    'Curl Concentrado': 'dumbbell concentration curl', 'Extensión De Tríceps Sobre La Cabeza': 'dumbbell overhead tricep extension', 'Patada De Tríceps': 'dumbbell tricep kickback',
    'Sentadilla Goblet': 'dumbbell goblet squat', 'Zancadas Con Mancuernas': 'dumbbell forward lunge', 'Sentadilla Búlgara': 'dumbbell bulgarian split squat',
    'Peso Muerto Rumano Con Mancuernas': 'dumbbell romanian deadlift', 'Step-Up Al Banco': 'dumbbell step up', 'Elevación De Gemelos': 'dumbbell calf raise',
    'Elevación De Gemelos A Una Pierna': 'single leg calf raise', 'Press En El Suelo Con Mancuernas': 'dumbbell floor press',
    'Aperturas Inclinadas Con Mancuernas': 'dumbbell incline chest fly', 'Press Arnold': 'dumbbell arnold press', 'Elevaciones Frontales': 'dumbbell front raise',
    'Remo Con Pecho Apoyado': 'dumbbell chest supported row', 'Remo Renegado': 'dumbbell renegade row', 'Pájaros En Banco Inclinado': 'dumbbell chest supported rear delt fly',
    'Curl Inclinado Con Mancuernas': 'dumbbell incline curl', 'Curl Zottman': 'dumbbell zottman curl', 'Curl De Muñeca Con Mancuernas': 'dumbbell wrist curl',
    'Extensión De Muñeca Con Mancuernas': 'dumbbell wrist extension', 'Curl Inverso Con Mancuernas': 'dumbbell reverse curl',
    'Giro De Muñeca Con Mancuerna': 'dumbbell wrist pronation supination', 'Press Francés Con Mancuernas': 'dumbbell skullcrusher',
    'Press Cerrado Con Mancuernas': 'dumbbell close grip bench press', 'Sentadilla Sumo Con Mancuerna': 'dumbbell sumo squat', 'Zancada Inversa Con Mancuernas': 'dumbbell reverse lunge',
    'Zancada Lateral Con Mancuerna': 'dumbbell lateral lunge', 'Peso Muerto A Una Pierna Con Mancuerna': 'dumbbell single leg deadlift', 'Hip Thrust Con Mancuerna': 'dumbbell hip thrust',
    'Paseo Del Granjero': 'dumbbell farmers carry', 'Leñador Con Mancuerna': 'dumbbell wood chopper', 'Flexión Lateral Con Mancuerna': 'dumbbell side bend',
    'Elevación De Gemelos Sentado Con Mancuernas': 'dumbbell seated calf raise', 'Remo TRX': 'TRX row', 'Flexiones TRX': 'TRX push up', 'Press De Pecho TRX': 'TRX chest press',
    'Y-T TRX': 'TRX Y raise T raise', 'Curl De Bíceps TRX': 'TRX bicep curl', 'Extensión De Tríceps TRX': 'TRX tricep extension', 'Sentadilla TRX': 'TRX squat',
    'Zancada Suspendida TRX': 'TRX suspended lunge', 'Curl Femoral TRX': 'TRX hamstring curl', 'Puente De Glúteos TRX': 'TRX glute bridge', 'Rodillas Al Pecho TRX': 'TRX knee tuck',
    'Pike TRX': 'TRX pike', 'Plancha Lateral TRX': 'TRX side plank', 'Face Pull TRX': 'TRX face pull', 'Remo Ancho TRX': 'TRX high row wide grip',
    'Remo A Un Brazo TRX': 'TRX single arm row', 'Pullover TRX': 'TRX pullover', 'Aperturas TRX': 'TRX chest fly', 'Sentadilla Pistol TRX': 'TRX pistol squat',
    'Peso Muerto A Una Pierna TRX': 'TRX single leg deadlift', 'Escaladores TRX': 'TRX mountain climber', 'Rotación De Tronco TRX': 'TRX torso rotation',
    'Elevación De Gemelos TRX': 'TRX calf raise', 'Flexiones': 'push up', 'Fondos En Banco': 'bench dips', 'Plancha': 'forearm plank', 'Crunch': 'crunch',
    'Elevación De Piernas': 'lying leg raise', 'Giros Rusos': 'russian twist', 'Superman': 'superman exercise', 'Puente De Glúteos': 'glute bridge', 'Flexiones Diamante': 'diamond push up',
    'Flexiones Declinadas': 'decline push up', 'Flexiones Pike': 'pike push up', 'Crunch Inverso': 'reverse crunch', 'Bicicleta': 'bicycle crunch', 'Hollow Hold': 'hollow hold',
    'Escaladores': 'mountain climber', 'Plancha Lateral': 'side plank', 'Hiperextensiones En Banco': 'hyperextension on bench', 'Bird Dog': 'bird dog', 'Dominadas': 'pull up',
    'Dominadas Supinas': 'chin up', 'Dominadas Neutras': 'neutral grip pull up', 'Dominadas Negativas': 'negative pull up', 'Elevación De Piernas Colgado': 'hanging leg raise',
    'Rodillas Al Pecho Colgado': 'hanging knee raise', 'Colgarse De La Barra': 'dead hang', 'Colgarse Con Toalla': 'towel hang grip', 'Remo Invertido': 'inverted row',
    'Flexiones Inclinadas': 'incline push up', 'Flexiones Abiertas': 'wide push up', 'Flexiones De Rodillas': 'knee push up', 'Flexiones Arquero': 'archer push up',
    'Flexiones Profundas Con Mancuernas': 'dumbbell deficit push up', 'Sentadilla Libre': 'bodyweight squat', 'Sentadilla Búlgara Sin Peso': 'bodyweight bulgarian split squat',
    'Sentadilla Pistol': 'pistol squat', 'Sentadilla Cosaca': 'cossack squat', 'Sentadilla Con Salto': 'jump squat', 'Sentadilla En La Pared': 'wall sit',
    'Zancadas Sin Peso': 'bodyweight forward lunge', 'Zancada Inversa Sin Peso': 'bodyweight reverse lunge', 'Puente De Glúteos A Una Pierna': 'single leg glute bridge',
    'Hip Thrust A Una Pierna': 'single leg hip thrust', 'Curl Nórdico': 'nordic hamstring curl', 'Elevación De Gemelos Sin Peso': 'bodyweight calf raise',
    'Sentadilla Con Mancuernas': 'dumbbell squat', 'Zancadas Caminando Con Mancuernas': 'dumbbell walking lunge', 'Peso Muerto Con Mancuernas': 'dumbbell deadlift',
    'Puente De Glúteos Con Mancuerna': 'dumbbell glute bridge', 'Remo Inclinado Con Mancuernas': 'dumbbell bent over row',
    'Press De Hombros Sentado Con Mancuernas': 'dumbbell seated overhead press', 'Remo Al Mentón Con Mancuernas': 'dumbbell upright row', 'Thruster Con Mancuernas': 'dumbbell thruster',
    'Swing Con Pesa Rusa': 'kettlebell swing', 'Sentadilla Goblet Con Pesa Rusa': 'kettlebell goblet squat', 'Peso Muerto Con Pesa Rusa': 'kettlebell deadlift', 'Peso Muerto A Una Pierna Con Pesa Rusa': 'kettlebell single leg deadlift', 'Zancadas Con Pesa Rusa': 'kettlebell forward lunge', 'Zancada Inversa Con Pesa Rusa': 'kettlebell reverse lunge', 'Zancada Lateral Con Pesa Rusa': 'kettlebell lateral lunge', 'Remo Con Pesa Rusa': 'kettlebell single arm row', 'Press De Hombros Con Pesa Rusa': 'kettlebell single arm overhead press', 'Press En El Suelo Con Pesa Rusa': 'kettlebell single arm floor press', 'Clean Con Pesa Rusa': 'kettlebell clean', 'Clean Y Press Con Pesa Rusa': 'kettlebell clean and press', 'Snatch Con Pesa Rusa': 'kettlebell snatch', 'Levantamiento Turco Con Pesa Rusa': 'kettlebell turkish get up', 'Halo Con Pesa Rusa': 'kettlebell halo', 'Encogimientos Con Pesa Rusa': 'kettlebell shrug', 'Curl Con Pesa Rusa': 'kettlebell curl', 'Extensión De Tríceps Con Pesa Rusa': 'kettlebell overhead tricep extension', 'Puente De Glúteos Con Pesa Rusa': 'kettlebell glute bridge', 'Elevación De Gemelos Con Pesa Rusa': 'kettlebell calf raise', 'Giros Rusos Con Pesa Rusa': 'kettlebell russian twist', 'Paseo Del Granjero Con Pesa Rusa': 'kettlebell farmers carry',
    'Sentadilla Búlgara Con Barra': 'barbell bulgarian split squat', 'Abdominal Completo': 'sit up', 'Abdominal Completo Con Mancuerna': 'dumbbell sit up',
    'Curl Predicador Con Mancuerna': 'dumbbell preacher curl', 'Rotación Externa Con Mancuerna': 'dumbbell external rotation', 'Rotación Externa En Polea': 'cable external rotation',
    'Curl Araña Con Mancuernas': 'dumbbell spider curl', 'Crunch Con Mancuerna': 'dumbbell crunch', 'Dead Bug': 'dead bug', 'Abdominales En V': 'v up', 'Toques De Talón': 'heel touches abs',
    'Jalón Al Pecho': 'lat pulldown', 'Jalón Agarre Cerrado': 'close grip lat pulldown', 'Jalón Supino': 'underhand lat pulldown', 'Jalón A Un Brazo': 'single arm lat pulldown',
    'Pullover En Polea': 'cable lat pullover', 'Remo Sentado En Polea': 'cable seated row', 'Remo A Un Brazo En Polea': 'cable single arm row', 'Face Pull En Polea': 'cable face pull',
    'Pájaros En Polea': 'cable rear delt fly', 'Encogimientos En Polea': 'cable shrug', 'Remo Al Mentón En Polea': 'cable upright row', 'Cruce De Poleas': 'cable crossover chest fly',
    'Cruce De Polea Alta A Baja': 'high to low cable fly', 'Cruce De Polea Baja A Alta': 'low to high cable fly', 'Press De Pecho En Polea': 'cable chest press',
    'Elevación Lateral En Polea': 'cable lateral raise', 'Elevación Frontal En Polea': 'cable front raise', 'Extensión De Tríceps En Polea': 'cable tricep pushdown',
    'Extensión De Tríceps Con Cuerda': 'cable rope pushdown', 'Extensión De Tríceps Sobre La Cabeza En Polea': 'cable overhead tricep extension',
    'Extensión De Tríceps A Un Brazo En Polea': 'cable single arm tricep pushdown', 'Patada De Tríceps En Polea': 'cable tricep kickback', 'Curl En Polea': 'cable bar curl',
    'Curl Martillo Con Cuerda': 'cable rope hammer curl', 'Curl A Un Brazo En Polea': 'cable single arm curl', 'Curl Bayesian En Polea': 'bayesian curl',
    'Curl Inverso En Polea': 'cable reverse curl', 'Curl De Muñeca En Polea': 'cable wrist curl', 'Crunch En Polea': 'cable crunch', 'Leñador En Polea': 'cable wood chopper',
    'Press Pallof': 'cable pallof press', 'Patada De Glúteo En Polea': 'cable glute kickback', 'Pull Through En Polea': 'cable pull through',
    'Abducción De Cadera En Polea': 'cable hip abduction', 'Aducción De Cadera En Polea': 'cable hip adduction', 'Curl Femoral En Polea': 'cable standing leg curl',
    'Flexión Escapular': 'scapular push up', 'Plancha Escapular': 'scapular plank', 'Press Escapular Con Mancuernas': 'dumbbell serratus press',
    'Press Escapular En Polea': 'cable serratus press', 'Abducción De Cadera Acostado': 'side lying hip abduction', 'Almeja': 'clamshell exercise',
    'Abducción De Cadera Con Mancuerna': 'dumbbell side lying hip abduction', 'Plancha Lateral Con Pierna Arriba': 'side plank leg raise', 'Plancha Copenhagen': 'copenhagen plank',
    'Prensa De Piernas': 'machine leg press', 'Prensa De Piernas A Una Pierna': 'machine single leg press', 'Sentadilla Hack En Máquina': 'machine hack squat', 'Sentadilla Péndulo En Máquina': 'pendulum squat machine',
    'Sentadilla Con Cinturón En Máquina': 'belt squat machine', 'Extensión De Cuádriceps En Máquina': 'machine leg extension', 'Extensión De Cuádriceps A Una Pierna En Máquina': 'machine single leg extension', 'Curl Femoral Sentado En Máquina': 'machine seated leg curl',
    'Curl Femoral Acostado En Máquina': 'machine lying leg curl', 'Curl Femoral De Pie En Máquina': 'machine standing leg curl', 'Aducción De Cadera En Máquina': 'machine hip adduction', 'Abducción De Cadera En Máquina': 'machine hip abduction',
    'Patada De Glúteo En Máquina': 'machine glute kickback', 'Hip Thrust En Máquina': 'machine hip thrust', 'Elevación De Gemelos En Máquina': 'machine standing calf raise', 'Elevación De Gemelos Sentado En Máquina': 'machine seated calf raise',
    'Elevación De Gemelos En Prensa': 'leg press calf raise', 'Press De Pecho En Máquina': 'machine chest press', 'Press Inclinado En Máquina': 'machine incline chest press', 'Aperturas En Máquina': 'machine pec fly',
    'Press De Hombros En Máquina': 'machine overhead press', 'Elevación Lateral En Máquina': 'machine lateral raise', 'Pájaros En Máquina': 'machine reverse fly', 'Remo En Máquina': 'machine seated row',
    'Remo Alto En Máquina': 'machine high row', 'Remo En T Con Pecho Apoyado': 'chest supported t bar row', 'Jalón En Máquina': 'machine lat pulldown plate loaded', 'Pullover En Máquina': 'machine pullover',
    'Encogimientos En Máquina': 'machine shrug', 'Curl De Bíceps En Máquina': 'machine bicep curl', 'Curl Predicador En Máquina': 'machine preacher curl', 'Extensión De Tríceps En Máquina': 'machine tricep extension',
    'Fondos En Máquina': 'machine seated dip', 'Crunch En Máquina': 'machine crunch', 'Rotación De Tronco En Máquina': 'machine torso rotation', 'Extensión Lumbar En Máquina': 'machine back extension',
    'Sentadilla En Smith': 'smith machine squat', 'Sentadilla Búlgara En Smith': 'smith machine bulgarian split squat', 'Zancada Inversa En Smith': 'smith machine reverse lunge', 'Peso Muerto Rumano En Smith': 'smith machine romanian deadlift',
    'Hip Thrust En Smith': 'smith machine hip thrust', 'Elevación De Gemelos En Smith': 'smith machine calf raise', 'Press Banca En Smith': 'smith machine bench press', 'Press Inclinado En Smith': 'smith machine incline bench press',
    'Press Cerrado En Smith': 'smith machine close grip bench press', 'Press De Hombros En Smith': 'smith machine overhead press', 'Remo En Smith': 'smith machine bent over row', 'Encogimientos En Smith': 'smith machine shrug',
    'Curl Con Barra Z': 'ez bar curl', 'Curl Predicador Con Barra Z': 'ez bar preacher curl', 'Curl Inverso Con Barra Z': 'ez bar reverse curl', 'Press Francés Con Barra Z': 'ez bar skullcrusher',
    'Extensión De Tríceps Sobre La Cabeza Con Barra Z': 'ez bar overhead tricep extension', 'Remo Al Mentón Con Barra Z': 'ez bar upright row', 'Peso Muerto Con Barra Hexagonal': 'trap bar deadlift', 'Encogimientos Con Barra Hexagonal': 'trap bar shrug',
    'Paseo Del Granjero Con Barra Hexagonal': 'trap bar farmers carry', 'Power Clean': 'barbell power clean', 'Clean Con Barra': 'barbell clean', 'Hang Clean': 'barbell hang clean',
    'Clean And Jerk': 'clean and jerk', 'Push Jerk': 'barbell push jerk', 'Snatch Con Barra': 'barbell snatch', 'Power Snatch': 'barbell power snatch',
    'Sentadilla Overhead': 'barbell overhead squat', 'Thruster Con Barra': 'barbell thruster', 'Sentadilla Zercher': 'barbell zercher squat', 'Sentadilla Al Cajón Con Barra': 'barbell box squat',
    'Press Banca Declinado': 'barbell decline bench press', 'Remo En T Con Barra': 'landmine t bar row', 'Press Landmine': 'landmine press', 'Sentadilla Landmine': 'landmine squat',
    'Rotación Landmine': 'landmine rotation', 'Press Declinado Con Mancuernas': 'dumbbell decline bench press', 'Clean Con Mancuernas': 'dumbbell clean', 'Snatch Con Mancuerna': 'dumbbell snatch',
    'Clean Y Press Con Mancuernas': 'dumbbell clean and press', 'Devil Press': 'devil press', 'Subida Al Cajón Con Mancuernas': 'dumbbell box step up', 'Flexiones De Pino': 'handstand push up',
    'Flexiones Pike En Cajón': 'elevated pike push up', 'Pino Contra La Pared': 'wall handstand hold', 'Subida A La Pared': 'wall walk', 'Flexiones Pseudo Plancha': 'pseudo planche push up',
    'Flexiones A Un Brazo': 'one arm push up', 'Flexiones Con Palmada': 'clap push up', 'Flexiones Hindú': 'hindu push up', 'L-Sit': 'l sit',
    'Dragon Flag': 'dragon flag', 'Abdominal Mariposa': 'butterfly sit up', 'Caminata Del Oso': 'bear crawl', 'Burpees': 'burpee',
    'Burpees Con Salto Largo': 'burpee broad jump', 'Zancada Con Salto': 'jumping lunge', 'Sentadilla Sissy': 'sissy squat', 'Sentadilla Camarón': 'shrimp squat',
    'Nórdico Inverso': 'reverse nordic curl', 'Patada De Burro': 'donkey kick', 'Hidrante': 'fire hydrant exercise', 'Muscle-Up': 'bar muscle up',
    'Pies A La Barra': 'toes to bar', 'Limpiaparabrisas Colgado': 'hanging windshield wipers', 'Dominadas Abiertas': 'wide grip pull up', 'Dominadas Arquero': 'archer pull up',
    'Dominadas Comando': 'commando pull up', 'Dominadas Con Toalla': 'towel pull up', 'Dominadas Escapulares': 'scapular pull up', 'Dominadas Asistidas Con Banda': 'band assisted pull up',
    'Front Lever Agrupado': 'tuck front lever', 'Fondos En Paralelas': 'parallel bar dips', 'Flexiones En Paralelas': 'parallette push up', 'L-Sit En Paralelas': 'parallel bar l sit',
    'Rodillas Al Pecho En Paralelas': 'captains chair knee raise', 'Elevación De Piernas En Paralelas': 'captains chair leg raise', 'Fondos En Anillas': 'ring dips', 'Apoyo En Anillas': 'ring support hold',
    'Muscle-Up En Anillas': 'ring muscle up', 'Dominadas En Anillas': 'ring pull up', 'Remo En Anillas': 'ring row', 'Flexiones En Anillas': 'ring push up',
    'Aperturas En Anillas': 'ring fly', 'Curl De Bíceps En Anillas': 'ring bicep curl', 'Extensión De Tríceps En Anillas': 'ring tricep extension', 'Face Pull En Anillas': 'ring face pull',
    'Rueda Abdominal De Rodillas': 'ab wheel rollout kneeling', 'Rueda Abdominal De Pie': 'standing ab wheel rollout', 'Salto Al Cajón': 'box jump', 'Subida Al Cajón': 'box step up',
    'Burpees Con Salto Al Cajón': 'burpee box jump over', 'Wall Ball': 'wall ball', 'Slam Con Balón': 'medicine ball slam', 'Lanzamiento Lateral Con Balón': 'medicine ball rotational throw',
    'Giros Rusos Con Balón': 'medicine ball russian twist', 'Abdominal Completo Con Balón': 'medicine ball sit up', 'Flexiones Sobre Balón': 'medicine ball push up', 'Sentadilla Con Saco De Arena': 'sandbag squat',
    'Zancadas Con Saco De Arena': 'sandbag lunge', 'Clean Con Saco De Arena': 'sandbag clean', 'Saco De Arena Al Hombro': 'sandbag over shoulder', 'Remo Con Saco De Arena': 'sandbag row',
    'Press Con Saco De Arena': 'sandbag overhead press', 'Paseo Con Saco De Arena': 'sandbag carry', 'Empuje De Trineo': 'sled push', 'Arrastre De Trineo Con Cuerda': 'sled pull rope',
    'Arrastre De Trineo Hacia Atrás': 'backward sled drag', 'Voltear Neumático': 'tire flip', 'Arrastre De Neumático': 'tire drag', 'Mazo Al Neumático': 'sledgehammer tire slam',
    'Olas Alternadas Con Cuerdas': 'battle rope alternating waves', 'Olas Dobles Con Cuerdas': 'battle rope double waves', 'Golpes Con Cuerdas': 'battle rope slams', 'Subida A La Cuerda': 'rope climb',
    'Remo Con Banda': 'resistance band row', 'Jalón Con Banda': 'resistance band lat pulldown', 'Face Pull Con Banda': 'resistance band face pull', 'Separación De Banda': 'resistance band pull apart',
    'Press De Pecho Con Banda': 'resistance band chest press', 'Press De Hombros Con Banda': 'resistance band overhead press', 'Elevación Lateral Con Banda': 'resistance band lateral raise', 'Curl Con Banda': 'resistance band bicep curl',
    'Extensión De Tríceps Con Banda': 'resistance band tricep pushdown', 'Sentadilla Con Banda': 'resistance band squat', 'Peso Muerto Con Banda': 'resistance band deadlift', 'Curl Femoral Con Banda': 'resistance band leg curl',
    'Patada De Glúteo Con Banda': 'resistance band glute kickback', 'Caminata Lateral Con Banda': 'resistance band lateral walk', 'Press Pallof Con Banda': 'resistance band pallof press'
  };

  // Donde los kilos son solo lo que te cuelgas. En la banda no hay kilos: cuentan las repeticiones
  const BODYWEIGHT = ['corporal', 'dominadas', 'paralelas', 'anillas', 'rueda', 'cajon', 'cuerdas', 'trepar', 'banda'];

  /** Cómo les dicen en el gimnasio: el buscador también entiende esto, aparte del nombre en inglés. */
  const GYM_NAMES = {
    'Aperturas En Máquina': 'pec deck peck fly pec dec mariposa contractora butterfly', 'Pájaros En Máquina': 'pec deck inverso mariposa inversa reverse fly rear delt',
    'Cruce De Poleas': 'crossover cable fly', 'Cruce De Polea Alta A Baja': 'crossover cable fly', 'Cruce De Polea Baja A Alta': 'crossover cable fly', 'Aperturas Con Mancuernas': 'fly',
    'Prensa De Piernas': '45 inclinada', 'Prensa Horizontal En Máquina': 'sentado', 'Extensión De Cuádriceps En Máquina': 'sillon camilla',
    'Curl Femoral Sentado En Máquina': 'camilla isquios', 'Curl Femoral Acostado En Máquina': 'camilla isquios', 'Sentadilla En V En Máquina': 'vsquat v-squat',
    'Aducción De Cadera En Máquina': 'aductor cerrar piernas', 'Abducción De Cadera En Máquina': 'abductor abrir piernas', 'Jalón Al Pecho': 'dorsalera polea', 'Jalón En Máquina': 'dorsalera',
    'Dominadas Asistidas En Máquina': 'gravitron pull up chin', 'Fondos Asistidos En Máquina': 'gravitron dips', 'Fondos En Máquina': 'dips triceps press', 'Fondos En Paralelas': 'dips',
    'Hiperextensiones En Banco': 'banco romano 45 back extension', 'Glute Ham Raise': 'ghd ghr', 'Rodillas Al Pecho En Paralelas': 'silla romana captain chair', 'Elevación De Piernas En Paralelas': 'silla romana captain chair',
    'Curl Predicador En Máquina': 'scott banco', 'Curl Predicador Con Barra Z': 'scott', 'Patada De Glúteo En Máquina': 'glutera', 'Remo En T Con Pecho Apoyado': 'tbar t-bar', 'Remo En Máquina': 'hammer', 'Press De Pecho En Máquina': 'hammer'
  };

  global.WTCatalog = {
    BODYWEIGHT,
    GYM_NAMES,
    ENGLISH,
    VIDEOS,
    GROUPS,
    MUSCLES,
    EQUIPMENT,
    MACHINES,
    splitMachines,
    EXERCISES,
    CARDIO,
    TENDONS,
    TENDON_SLOTS,
    HARDER,
    TENDON_EXERCISES,
    tendonSplits,
    TENDON_ZONES,
    tendonsOf: (name) => (byFold.get(foldName(name))?.tendons || []).map((id) => TENDONS.find((t) => t.id === id)),
    ROUTINES,
    SPLITS,
    OLD_ROUTINE_IDS,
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
