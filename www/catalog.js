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

  const EQUIPMENT = [
    { id: 'barra', name: 'Barra' },
    { id: 'mancuernas', name: 'Mancuernas' },
    { id: 'banco', name: 'Banco' },
    { id: 'dominadas', name: 'Barra de dominadas' },
    { id: 'polea', name: 'Polea' },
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
    E('Plancha Copenhagen', ['aductores'], ['oblicuos', 'abductores'], ['banco'], { unit: 's' })
  ];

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

  const byFold = new Map(EXERCISES.map((e) => [foldName(e.name), e]));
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
    'Abducción De Cadera Con Mancuerna': 'dumbbell side lying hip abduction', 'Plancha Lateral Con Pierna Arriba': 'side plank leg raise', 'Plancha Copenhagen': 'copenhagen plank'
  };

  global.WTCatalog = {
    ENGLISH,
    VIDEOS,
    GROUPS,
    MUSCLES,
    EQUIPMENT,
    EXERCISES,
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
