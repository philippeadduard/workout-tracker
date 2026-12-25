'use strict';

/**
 * Alimentos precargados y buscador.
 *
 * Valores por 100 g (o 100 ml). Salvo que diga otra cosa vienen de la tabla de composición
 * del Departamento de Agricultura de EE. UU. (USDA SR, dominio público), con nombres y
 * porciones de acá. Fuente de cada fila:
 *   'u' USDA, 'a' aproximado (receta típica o etiquetas comunes), 'm' publicado por la marca
 *
 * Fila: [id, nombre, categoría, kcal, proteína, carbohidratos, grasa, unidad, porciones, alias, fuente, marca, título]
 *   unidad: 'g', 'ml' o 'u' (valores por unidad)
 *   porciones: 'etiqueta:gramos;etiqueta:gramos', la primera es la habitual
 *   título: separa las filas dentro de la categoría; la comida rápida va por marca
 */
(function (global) {
  // Orden de los filtros del buscador
  const CATEGORIES = [
    { id: 'plato', name: 'Platos preparados' },
    { id: 'rapida', name: 'Comida rápida' },
    { id: 'carne', name: 'Carnes y pollo' },
    { id: 'lacteo', name: 'Huevos y lácteos' },
    { id: 'pan', name: 'Pan y masas' },
    { id: 'cereal', name: 'Arroz, pastas y cereales' },
    { id: 'legumbre', name: 'Legumbres' },
    { id: 'pescado', name: 'Pescados y mariscos' },
    { id: 'fruta', name: 'Frutas' },
    { id: 'verdura', name: 'Verduras' },
    { id: 'grasa', name: 'Aceites y frutos secos' },
    { id: 'snack', name: 'Dulces y snacks' },
    { id: 'bebida', name: 'Bebidas' },
    { id: 'salsa', name: 'Salsas' },
    { id: 'suple', name: 'Suplementos' }
  ];

  const ROWS = [
    ["marraqueta", "Marraqueta", "pan", 270, 9, 56, 1, "g", "unidad:100;1/2 unidad:50;unidad sin miga:70", "pan batido frances", "a", "", "Pan"],
    ["hallulla", "Hallulla", "pan", 303, 8.5, 56, 5, "g", "unidad:80;1/2 unidad:40;unidad grande:100", "pan", "a", "", "Pan"],
    ["pan-amasado", "Pan amasado", "pan", 327, 7.5, 54, 9, "g", "unidad:90;1/2 unidad:45", "casero", "a", "", "Pan"],
    ["dobladita", "Dobladita", "pan", 345, 7.3, 52, 12, "g", "unidad:80", "pan", "a", "", "Pan"],
    ["pan-molde-blanco", "Pan de molde blanco", "pan", 265, 9.2, 49.1, 3.2, "g", "rebanada:28;2 rebanadas:56", "ideal", "u", "", "Pan"],
    ["pan-molde-integral", "Pan de molde integral", "pan", 252, 12.5, 42.7, 3.5, "g", "rebanada:28;2 rebanadas:56", "ideal", "u", "", "Pan"],
    ["baguette", "Pan baguette o francés", "pan", 289, 11.8, 56.4, 1.8, "g", "trozo:50;1/4 de baguette:65", "flauta batido", "u", "", "Pan"],
    ["pan-pita", "Pan pita", "pan", 275, 9.1, 55.7, 1.2, "g", "unidad grande:60;unidad chica:30", "arabe", "u", "", "Pan"],
    ["pan-hamburguesa", "Pan de hamburguesa", "pan", 278, 9.9, 50.2, 3.8, "g", "unidad:50", "", "u", "", "Pan"],
    ["pan-hotdog", "Pan de completo", "pan", 278, 9.9, 50.2, 3.8, "g", "unidad:60;unidad grande:80", "hot dog vienesa", "u", "", "Pan"],
    ["bagel", "Bagel", "pan", 257, 10, 50.5, 1.6, "g", "unidad:100", "", "u", "", "Pan"],
    ["croissant", "Croissant o medialuna", "pan", 406, 8.2, 45.8, 21, "g", "unidad:57;unidad chica:28", "", "u", "", "Pan"],
    ["sopaipilla", "Sopaipilla", "pan", 315, 5.5, 42, 14, "g", "unidad chica:50;unidad grande:80", "zapallo frita", "a", "", "Masas y tortillas"],
    ["panqueque", "Panqueque", "pan", 227, 6.4, 28.3, 9.7, "g", "unidad:38;2 unidades:76", "hot cake", "u", "", "Masas y tortillas"],
    ["tortilla-trigo", "Tortilla de trigo", "pan", 301, 8, 51.2, 6.7, "g", "unidad mediana (20 cm):45;unidad grande (25 cm):65", "wrap burrito taco", "u", "", "Masas y tortillas"],
    ["tortilla-maiz", "Tortilla de maíz", "pan", 218, 5.7, 44.6, 2.9, "g", "unidad:25", "taco", "u", "", "Masas y tortillas"],
    ["arepa", "Arepa sola", "pan", 205, 4.2, 42, 1.6, "g", "unidad:110", "maiz venezolana", "a", "", "Masas y tortillas"],
    ["galleta-agua", "Galletas de agua o soda", "pan", 418, 9.5, 74.1, 8.7, "g", "unidad:6;5 unidades:30", "cracker saladas", "u", "", "Galletas saladas y harina"],
    ["galleta-arroz", "Galletas de arroz", "pan", 387, 8.2, 81.5, 2.8, "g", "unidad:9;3 unidades:27", "tortitas inflado", "u", "", "Galletas saladas y harina"],
    ["tostada-crispbread", "Tostadas crujientes integrales", "pan", 366, 7.9, 82.2, 1.3, "g", "unidad:10;3 unidades:30", "crispbread centeno", "u", "", "Galletas saladas y harina"],
    ["pan-rallado", "Pan rallado", "pan", 395, 13.4, 72, 5.3, "g", "cucharada:7;1/4 de taza:27", "", "u", "", "Galletas saladas y harina"],
    ["harina", "Harina de trigo", "pan", 364, 10.3, 76.3, 1, "g", "cucharada:8;taza:125", "", "u", "", "Galletas saladas y harina"],
    ["arroz-blanco", "Arroz blanco cocido", "cereal", 130, 2.7, 28.2, 0.3, "g", "taza:158;3/4 de taza:120;plato:200", "graneado", "u", "", "Arroz"],
    ["arroz-integral", "Arroz integral cocido", "cereal", 111, 2.6, 23, 0.9, "g", "taza:195;3/4 de taza:145", "", "u", "", "Arroz"],
    ["arroz-crudo", "Arroz blanco crudo", "cereal", 365, 7.1, 80, 0.7, "g", "1/4 de taza:46;taza:185", "seco", "u", "", "Arroz"],
    ["arroz-graneado", "Arroz graneado con aceite", "cereal", 151, 2.6, 26.7, 3.4, "g", "taza:158;3/4 de taza:120;plato:200", "arroz blanco casero", "a", "", "Arroz"],
    ["fideos", "Fideos o tallarines cocidos", "cereal", 158, 5.8, 30.9, 0.9, "g", "taza:140;plato:220", "pasta spaghetti espagueti", "u", "", "Pastas"],
    ["fideos-integrales", "Fideos integrales cocidos", "cereal", 124, 5.3, 26.5, 0.5, "g", "taza:140;plato:220", "pasta tallarines", "u", "", "Pastas"],
    ["fideos-crudos", "Fideos crudos", "cereal", 371, 13, 74.7, 1.5, "g", "porción:80;1/4 de paquete:100", "pasta tallarines seco", "u", "", "Pastas"],
    ["fideos-arroz", "Fideos de arroz cocidos", "cereal", 108, 1.8, 24, 0.2, "g", "taza:176", "", "u", "", "Pastas"],
    ["ramen", "Fideos instantáneos (seco)", "cereal", 440, 10.2, 60.3, 17.6, "g", "sobre:85", "ramen maruchan sopa", "u", "", "Pastas"],
    ["ravioles", "Ravioles o tortellini de queso (sin cocer)", "cereal", 307, 13.5, 47, 7.2, "g", "taza:108", "ravioles pasta rellena", "u", "", "Pastas"],
    ["papa-cocida", "Papa cocida sin cáscara", "cereal", 86, 1.7, 20, 0.1, "g", "unidad mediana:150;unidad chica:80", "patata", "u", "", "Papas, choclo y camote"],
    ["papa-horno", "Papa asada con cáscara", "cereal", 93, 2.5, 21.2, 0.1, "g", "unidad mediana:170", "horno patata", "u", "", "Papas, choclo y camote"],
    ["pure", "Puré de papas con leche y mantequilla", "cereal", 113, 1.9, 16.8, 4.2, "g", "taza:210;3/4 de taza:155", "patata", "u", "", "Papas, choclo y camote"],
    ["papas-fritas-caseras", "Papas fritas caseras", "cereal", 290, 3.4, 38, 14, "g", "porción:120;porción grande:180", "patatas fritas", "a", "", "Papas, choclo y camote"],
    ["papas-horno-cong", "Papas prefritas al horno", "cereal", 164, 2.7, 27.7, 5.2, "g", "porción:120", "congeladas airfryer", "u", "", "Papas, choclo y camote"],
    ["camote", "Camote asado", "cereal", 90, 2, 20.7, 0.2, "g", "unidad mediana:115", "batata boniato", "u", "", "Papas, choclo y camote"],
    ["choclo", "Choclo cocido", "cereal", 96, 3.4, 21, 1.5, "g", "unidad (granos):100;taza de granos:145", "maiz elote", "u", "", "Papas, choclo y camote"],
    ["choclo-lata", "Choclo en conserva", "cereal", 79, 2.5, 17.8, 1.1, "g", "1/2 taza:82;lata chica:200", "maiz", "u", "", "Papas, choclo y camote"],
    ["yuca", "Yuca cocida", "cereal", 160, 1.4, 38, 0.3, "g", "trozo:100", "mandioca", "a", "", "Papas, choclo y camote"],
    ["platano-verde", "Plátano macho cocido", "cereal", 116, 0.8, 31.2, 0.2, "g", "1/2 taza:77", "platano verde", "u", "", "Papas, choclo y camote"],
    ["avena", "Avena en hojuelas (cruda)", "cereal", 379, 13.2, 67.7, 6.5, "g", "1/2 taza:40;cucharada:10;taza:80", "quaker", "u", "", "Avena y cereales"],
    ["avena-cocida", "Avena cocida en agua", "cereal", 71, 2.5, 12, 1.5, "g", "taza:234", "porridge", "u", "", "Avena y cereales"],
    ["granola", "Granola", "cereal", 489, 14.9, 53.3, 24.1, "g", "1/2 taza:55;1/4 de taza:28", "", "u", "", "Avena y cereales"],
    ["muesli", "Muesli", "cereal", 340, 9.7, 77.8, 4.9, "g", "1/2 taza:45", "", "u", "", "Avena y cereales"],
    ["corn-flakes", "Corn flakes", "cereal", 357, 7.5, 84.1, 0.4, "g", "taza:28;taza y media:42", "hojuelas de maiz", "u", "", "Avena y cereales"],
    ["cereal-chocolate", "Cereal de chocolate", "cereal", 383, 5.6, 83.7, 5.2, "g", "taza:30", "chocapic cocoa puffs", "u", "", "Avena y cereales"],
    ["cereal-arroz", "Arroz inflado", "cereal", 381, 6.8, 85.1, 2.1, "g", "taza:26", "rice krispies", "u", "", "Avena y cereales"],
    ["all-bran", "Cereal de fibra tipo All Bran", "cereal", 260, 13.1, 74.2, 4.9, "g", "1/2 taza:31", "salvado", "u", "", "Avena y cereales"],
    ["quinoa", "Quínoa cocida", "cereal", 120, 4.4, 21.3, 1.9, "g", "taza:185;3/4 de taza:140", "quinua", "u", "", "Otros granos"],
    ["cuscus", "Cuscús cocido", "cereal", 112, 3.8, 23.2, 0.2, "g", "taza:157", "", "u", "", "Otros granos"],
    ["mote", "Mote de trigo cocido", "cereal", 83, 3.1, 18.6, 0.2, "g", "taza:180;1/2 taza:90", "bulgur trigo", "u", "", "Otros granos"],
    ["polenta", "Polenta cocida", "cereal", 71, 1.6, 15, 0.5, "g", "taza:240", "maiz", "a", "", "Otros granos"],
    ["porotos", "Porotos cocidos", "legumbre", 136, 9.3, 24.5, 0.5, "g", "taza:177;plato:250", "frijoles cranberry burros", "u"],
    ["porotos-negros", "Porotos negros cocidos", "legumbre", 132, 8.9, 23.7, 0.5, "g", "taza:172;1/2 taza:86", "frijoles", "u"],
    ["porotos-blancos", "Porotos blancos cocidos", "legumbre", 142, 9, 25.8, 0.6, "g", "taza:179", "alubias coscorrones", "u"],
    ["lentejas", "Lentejas cocidas", "legumbre", 116, 9, 20.1, 0.4, "g", "taza:198;plato:250", "", "u"],
    ["garbanzos", "Garbanzos cocidos", "legumbre", 164, 8.9, 27.4, 2.6, "g", "taza:164;1/2 taza:82", "", "u"],
    ["arvejas", "Arvejas cocidas", "legumbre", 84, 5.4, 15.6, 0.2, "g", "1/2 taza:80", "guisantes chicharos", "u"],
    ["arvejas-partidas", "Arvejas partidas cocidas", "legumbre", 118, 8.3, 21.1, 0.4, "g", "taza:196", "", "u"],
    ["habas", "Habas cocidas", "legumbre", 62, 4.8, 10.1, 0.5, "g", "1/2 taza:85", "", "u"],
    ["edamame", "Edamame", "legumbre", 122, 10.9, 9.9, 5.2, "g", "1/2 taza:78", "soya", "u"],
    ["hummus", "Hummus", "legumbre", 166, 7.9, 14.3, 9.6, "g", "cucharada:15;1/4 de taza:62", "garbanzos", "u"],
    ["tofu", "Tofu firme", "legumbre", 145, 15.8, 4.3, 8.7, "g", "trozo:85", "soya", "u"],
    ["soya-texturizada", "Carne de soya (seca)", "legumbre", 330, 47, 38.4, 1.2, "g", "1/4 de taza:25", "texturizada proteina", "u"],
    ["pechuga", "Pechuga de pollo a la plancha", "carne", 165, 31, 0, 3.6, "g", "unidad mediana:120;filete chico:90;unidad grande:170", "sin piel cocida", "u", "", "Pollo y pavo"],
    ["pechuga-cruda", "Pechuga de pollo cruda", "carne", 120, 22.5, 0, 2.6, "g", "unidad mediana:170;filete:120", "sin piel filetitos", "u", "", "Pollo y pavo"],
    ["truto-entero", "Trutro entero de pollo asado", "carne", 184, 24, 0, 9, "g", "trutro entero:140", "tuto muslo pierna", "u", "", "Pollo y pavo"],
    ["truto-corto", "Trutro corto de pollo sin piel", "carne", 155, 24.2, 0, 5.7, "g", "unidad (carne):52;2 unidades:104", "tuto pierna", "u", "", "Pollo y pavo"],
    ["truto-largo", "Trutro largo de pollo sin piel", "carne", 196, 24.1, 0, 11.1, "g", "unidad (carne):75", "tuto muslo", "u", "", "Pollo y pavo"],
    ["ala-pollo", "Alitas de pollo asadas", "carne", 254, 23.8, 0, 16.9, "g", "unidad (carne):30;4 unidades:120", "", "u", "", "Pollo y pavo"],
    ["pollo-asado", "Pollo asado con piel", "carne", 184, 27.5, 0, 8.2, "g", "1/4 de pollo (carne):150", "a las brasas rostizado", "u", "", "Pollo y pavo"],
    ["pollo-molido", "Pollo molido cocido", "carne", 189, 23.3, 0, 10.9, "g", "porción:100", "", "u", "", "Pollo y pavo"],
    ["pavo", "Pechuga de pavo asada", "carne", 136, 29.5, 0, 2, "g", "porción:100", "", "u", "", "Pollo y pavo"],
    ["pavo-molido", "Pavo molido cocido", "carne", 213, 27.1, 0, 11.6, "g", "porción:100", "", "u", "", "Pollo y pavo"],
    ["posta", "Posta de vacuno cocida", "carne", 199, 36.1, 0, 5, "g", "bistec:100;porción:120", "carne magra asiento posta negra rosada", "u", "", "Vacuno"],
    ["lomo-liso", "Lomo liso a la parrilla", "carne", 178, 29.4, 0, 5.8, "g", "bistec:150;porción:100", "carne vacuno asado sirloin", "u", "", "Vacuno"],
    ["lomo-vetado", "Lomo vetado a la parrilla", "carne", 249, 27.3, 0, 14.7, "g", "bistec:200;porción:100", "carne vacuno asado ribeye", "u", "", "Vacuno"],
    ["filete", "Filete de vacuno a la plancha", "carne", 200, 29, 0, 8.4, "g", "medallón:120", "carne lomo tenderloin", "u", "", "Vacuno"],
    ["sobrecostilla", "Sobrecostilla cocida", "carne", 216, 30.5, 0, 10.5, "g", "trozo:120", "carne vacuno", "u", "", "Vacuno"],
    ["asado-tira", "Asado de tira", "carne", 305, 25.5, 0, 22.6, "g", "trozo:120", "costillas vacuno carne", "u", "", "Vacuno"],
    ["abastero", "Abastero o choclillo cocido", "carne", 214, 34, 0, 7.7, "g", "trozo:120", "carne vacuno mechada", "u", "", "Vacuno"],
    ["entrana", "Entraña a la parrilla", "carne", 202, 27.6, 0, 9.3, "g", "porción:150", "carne vacuno asado", "u", "", "Vacuno"],
    ["carne-molida-magra", "Carne molida 5 % grasa, cocida", "carne", 193, 29.2, 0, 7.6, "g", "porción:100;1/2 taza:70", "vacuno tartaro", "u", "", "Vacuno"],
    ["carne-molida-10", "Carne molida 10 % grasa, cocida", "carne", 230, 28.5, 0, 12, "g", "porción:100;1/2 taza:70", "vacuno", "u", "", "Vacuno"],
    ["carne-molida-20", "Carne molida 20 % grasa, cocida", "carne", 272, 27, 0, 17.4, "g", "porción:100;1/2 taza:70", "vacuno corriente", "u", "", "Vacuno"],
    ["carne-molida-cruda", "Carne molida 10 % grasa, cruda", "carne", 176, 20, 0, 10, "g", "porción:120;1/4 de kilo:250", "vacuno", "u", "", "Vacuno"],
    ["hamburguesa-casera", "Hamburguesa de vacuno (solo la carne)", "carne", 230, 28.5, 0, 12, "g", "unidad:90;unidad grande:130", "carne", "u", "", "Vacuno"],
    ["higado", "Hígado de vacuno", "carne", 175, 26.5, 5.2, 4.7, "g", "bistec:80", "pana", "u", "", "Vacuno"],
    ["guatitas", "Guatitas cocidas", "carne", 94, 11.7, 2, 4.1, "g", "porción:150", "mondongo callos", "u", "", "Vacuno"],
    ["charqui", "Charqui de vacuno", "carne", 153, 31.1, 2.8, 1.9, "g", "porción:30", "carne seca jerky", "u", "", "Vacuno"],
    ["lomo-cerdo", "Lomo de cerdo cocido", "carne", 209, 28.6, 0, 9.6, "g", "porción:120", "chancho", "u", "", "Cerdo y cordero"],
    ["filete-cerdo", "Filete de cerdo cocido", "carne", 143, 26.2, 0, 3.5, "g", "porción:120", "chancho solomillo", "u", "", "Cerdo y cordero"],
    ["chuleta-cerdo", "Chuleta de cerdo", "carne", 209, 25.6, 0, 11.1, "g", "unidad (carne):110", "chancho", "u", "", "Cerdo y cordero"],
    ["costillar", "Costillar de cerdo", "carne", 361, 20.9, 0, 30.9, "g", "2 costillas (carne):100;porción:180", "chancho costillitas", "u", "", "Cerdo y cordero"],
    ["pulpa-cerdo", "Pulpa de cerdo cocida", "carne", 211, 29.4, 0, 9.4, "g", "porción:120", "chancho pierna", "u", "", "Cerdo y cordero"],
    ["cordero", "Cordero asado", "carne", 191, 28.3, 0, 7.7, "g", "porción:120", "", "u", "", "Cerdo y cordero"],
    ["jamon-pavo", "Jamón de pavo", "carne", 105, 17, 3, 2.7, "g", "rebanada:20;3 rebanadas:60", "fiambre cecina", "a", "", "Cecinas"],
    ["jamon-pierna", "Jamón de pierna", "carne", 131, 16.9, 1, 3.5, "g", "rebanada:20;3 rebanadas:60", "sandwich fiambre cecina cerdo", "u", "", "Cecinas"],
    ["vienesa", "Vienesa", "carne", 290, 10.3, 4.2, 25.8, "g", "unidad:45;unidad grande:60", "salchicha", "u", "", "Cecinas"],
    ["vienesa-pavo", "Vienesa de pavo o pollo", "carne", 223, 12.2, 3.8, 17.3, "g", "unidad:45", "salchicha", "u", "", "Cecinas"],
    ["longaniza", "Longaniza o chorizo parrillero", "carne", 344, 19.1, 4.3, 27.3, "g", "unidad:90;trozo:50", "choripan", "u", "", "Cecinas"],
    ["tocino", "Tocino frito", "carne", 468, 33.9, 1.7, 35.1, "g", "tira:8;3 tiras:24", "panceta", "u", "", "Cecinas"],
    ["salame", "Salame", "carne", 378, 20.9, 0.6, 31.8, "g", "rebanada:8;5 rebanadas:40", "fiambre", "u", "", "Cecinas"],
    ["mortadela", "Mortadela", "carne", 311, 16.4, 3.1, 25.4, "g", "rebanada:20", "fiambre cecina", "u", "", "Cecinas"],
    ["prieta", "Prieta", "carne", 379, 14.6, 1.3, 34.5, "g", "unidad:90", "morcilla", "u", "", "Cecinas"],
    ["pate", "Paté", "carne", 319, 14.2, 1.5, 28, "g", "cucharada:15", "", "u", "", "Cecinas"],
    ["salmon", "Salmón al horno", "pescado", 206, 22.1, 0, 12.4, "g", "filete:150;filete chico:100", "", "u", "", "Pescados"],
    ["salmon-crudo", "Salmón crudo", "pescado", 208, 20.4, 0, 13.4, "g", "porción:100", "sashimi", "u", "", "Pescados"],
    ["salmon-ahumado", "Salmón ahumado", "pescado", 117, 18.3, 0, 4.3, "g", "2 láminas:40", "", "u", "", "Pescados"],
    ["merluza", "Merluza cocida", "pescado", 116, 23.5, 0, 1.7, "g", "filete:120", "pescada", "u", "", "Pescados"],
    ["reineta", "Reineta cocida", "pescado", 130, 24, 0, 3.2, "g", "filete:150", "", "a", "", "Pescados"],
    ["tilapia", "Tilapia cocida", "pescado", 128, 26.2, 0, 2.7, "g", "filete:120", "", "u", "", "Pescados"],
    ["pescado-frito", "Pescado frito con batido", "pescado", 232, 14.7, 17, 12.3, "g", "presa:150", "", "u", "", "Pescados"],
    ["caldillo-congrio", "Caldillo de congrio", "pescado", 71, 7.8, 5.7, 1.9, "g", "plato:555", "sopa pescado", "a", "", "Pescados"],
    ["atun-agua", "Atún en agua, escurrido", "pescado", 116, 25.5, 0, 0.8, "g", "lata (escurrida):104;1/2 lata:52", "lomitos", "u", "", "En conserva"],
    ["atun-aceite", "Atún en aceite, escurrido", "pescado", 198, 29.1, 0, 8.2, "g", "lata (escurrida):104;1/2 lata:52", "lomitos", "u", "", "En conserva"],
    ["jurel", "Jurel en conserva, escurrido", "pescado", 156, 23.2, 0, 6.3, "g", "1/2 taza:95;lata (escurrida):280", "tipo salmon", "u", "", "En conserva"],
    ["sardinas", "Sardinas en aceite, escurridas", "pescado", 208, 24.6, 0, 11.5, "g", "lata chica:90", "", "u", "", "En conserva"],
    ["camarones", "Camarones cocidos", "pescado", 99, 24, 0.2, 0.3, "g", "taza:145;porción:85", "gambas", "u", "", "Mariscos"],
    ["choritos", "Choritos cocidos", "pescado", 172, 23.8, 7.4, 4.5, "g", "10 unidades:80", "mejillones cholgas", "u", "", "Mariscos"],
    ["almejas", "Almejas o machas cocidas", "pescado", 148, 25.6, 5.1, 2, "g", "porción:85", "", "u", "", "Mariscos"],
    ["kanikama", "Kanikama", "pescado", 95, 7.6, 15, 0.5, "g", "barrita:17;4 barritas:68", "surimi cangrejo", "u", "", "Mariscos"],
    ["pulpo", "Pulpo cocido", "pescado", 164, 29.8, 4.4, 2.1, "g", "porción:85", "", "u", "", "Mariscos"],
    ["calamar-frito", "Calamares fritos", "pescado", 175, 17.9, 7.8, 7.5, "g", "porción:100", "rabas", "u", "", "Mariscos"],
    ["machas-parmesana", "Machas a la parmesana", "pescado", 210, 21.8, 4.2, 11.3, "g", "10 unidades:125", "mariscos queso entrada", "a", "", "Mariscos"],
    ["huevo-duro", "Huevo cocido", "lacteo", 155, 12.6, 1.1, 10.6, "g", "unidad:50;2 unidades:100;3 unidades:150", "duro a la copa pasado", "u", "", "Huevos"],
    ["huevo-frito", "Huevo frito", "lacteo", 196, 13.6, 0.8, 14.8, "g", "unidad:46;2 unidades:92", "", "u", "", "Huevos"],
    ["huevo-revuelto", "Huevos revueltos", "lacteo", 149, 10, 1.6, 11, "g", "2 huevos:120;3 huevos:180", "paila", "u", "", "Huevos"],
    ["omelette", "Omelette de huevo", "lacteo", 154, 10.6, 0.6, 11.7, "g", "2 huevos:122;3 huevos:183", "tortilla", "u", "", "Huevos"],
    ["clara", "Clara de huevo", "lacteo", 52, 10.9, 0.7, 0.2, "g", "unidad:33;4 claras:132", "", "u", "", "Huevos"],
    ["leche-entera", "Leche entera", "lacteo", 63, 3.2, 4.9, 3.3, "ml", "taza:200;vaso:250", "", "u", "", "Leche y bebidas vegetales"],
    ["leche-semi", "Leche semidescremada", "lacteo", 52, 3.4, 4.9, 2, "ml", "taza:200;vaso:250", "semi", "u", "", "Leche y bebidas vegetales"],
    ["leche-descremada", "Leche descremada", "lacteo", 35, 3.5, 5.1, 0.1, "ml", "taza:200;vaso:250", "", "u", "", "Leche y bebidas vegetales"],
    ["leche-soya", "Bebida de soya", "lacteo", 56, 3.4, 6.5, 1.8, "ml", "taza:200;vaso:250", "leche vegetal", "u", "", "Leche y bebidas vegetales"],
    ["leche-almendra", "Bebida de almendras sin azúcar", "lacteo", 15, 0.4, 0.6, 1.2, "ml", "taza:200;vaso:250", "leche vegetal", "a", "", "Leche y bebidas vegetales"],
    ["leche-polvo", "Leche entera en polvo", "lacteo", 496, 26.3, 38.4, 26.7, "g", "2 cucharadas:16", "", "u", "", "Leche y bebidas vegetales"],
    ["leche-chocolate", "Leche con chocolate", "lacteo", 80, 3.1, 12.7, 2, "ml", "caja:200;vaso:250", "chocolatada", "u", "", "Leche y bebidas vegetales"],
    ["yogurt-natural", "Yogurt natural entero", "lacteo", 61, 3.5, 4.7, 3.3, "g", "pote:125;taza:245", "yoghurt", "u", "", "Yogurt"],
    ["yogurt-descremado", "Yogurt natural descremado", "lacteo", 56, 5.7, 7.7, 0.2, "g", "pote:125;taza:245", "yoghurt", "u", "", "Yogurt"],
    ["yogurt-griego", "Yogurt griego natural descremado", "lacteo", 59, 10.2, 3.6, 0.4, "g", "pote:125;taza:245", "yoghurt proteina", "u", "", "Yogurt"],
    ["yogurt-batido", "Yogurt batido con sabor", "lacteo", 99, 4, 18.6, 1.2, "g", "pote:125;pote grande:165", "yoghurt frutilla vainilla", "u", "", "Yogurt"],
    ["yogurt-light", "Yogurt con sabor sin azúcar", "lacteo", 43, 3.9, 7.5, 0.2, "g", "pote:125", "yoghurt light diet", "u", "", "Yogurt"],
    ["queso-gauda", "Queso gauda o mantecoso", "lacteo", 356, 24.9, 2.2, 27.4, "g", "lámina:20;2 láminas:40", "laminado chanco", "u", "", "Quesos y crema"],
    ["queso-mozzarella", "Queso mozzarella", "lacteo", 300, 22.2, 2.2, 22.4, "g", "lámina:20;1/4 de taza rallado:28", "", "u", "", "Quesos y crema"],
    ["quesillo", "Quesillo", "lacteo", 110, 13, 3, 5, "g", "rebanada:40;1/2 unidad:160", "", "a", "", "Quesos y crema"],
    ["queso-fresco", "Queso fresco", "lacteo", 299, 18.1, 3, 23.8, "g", "rebanada:40", "cabra", "u", "", "Quesos y crema"],
    ["queso-parmesano", "Queso parmesano rallado", "lacteo", 431, 38.5, 4.1, 28.6, "g", "cucharada:5", "", "u", "", "Quesos y crema"],
    ["queso-crema", "Queso crema", "lacteo", 342, 5.9, 4.1, 34.2, "g", "cucharada:15", "philadelphia", "u", "", "Quesos y crema"],
    ["queso-cheddar", "Queso cheddar", "lacteo", 403, 24.9, 1.3, 33.1, "g", "lámina:20", "", "u", "", "Quesos y crema"],
    ["cottage", "Queso cottage", "lacteo", 86, 11.8, 3.7, 2.5, "g", "1/2 taza:113", "", "u", "", "Quesos y crema"],
    ["ricotta", "Ricota", "lacteo", 138, 11.4, 5.1, 7.9, "g", "1/2 taza:124;cucharada:15", "ricotta", "u", "", "Quesos y crema"],
    ["crema", "Crema de leche", "lacteo", 195, 2.7, 3.7, 19.3, "g", "cucharada:15", "", "u", "", "Quesos y crema"],
    ["crema-acida", "Crema ácida", "lacteo", 193, 2.1, 2.9, 19.7, "g", "cucharada:12", "", "u", "", "Quesos y crema"],
    ["helado", "Helado de crema", "snack", 207, 3.5, 23.6, 11, "g", "bola:66;2 bolas:132", "vainilla", "u", "", "Postres"],
    ["helado-agua", "Helado de agua", "snack", 79, 0, 19.2, 0.2, "g", "unidad:75", "paleta", "u", "", "Postres"],
    ["flan", "Flan de caramelo", "snack", 145, 4.5, 22.8, 4, "g", "unidad:120", "", "u", "", "Postres"],
    ["jalea", "Jalea", "snack", 62, 1.2, 14.2, 0, "g", "pote:110;1/2 taza:135", "gelatina", "u", "", "Postres"],
    ["pudin-chocolate", "Pudín de chocolate", "snack", 142, 2.1, 23, 4.6, "g", "pote:110", "postre leche nevada", "u", "", "Postres"],
    ["arroz-leche", "Arroz con leche", "snack", 146, 3.2, 24.9, 3.7, "g", "pote:150", "", "u", "", "Postres"],
    ["leche-asada", "Leche asada", "snack", 145, 5.5, 20.5, 4.6, "g", "porción:150", "postre flan", "a", "", "Postres"],
    ["semola-leche", "Sémola con leche", "snack", 125, 3.6, 22, 2.6, "g", "porción:160", "postre caramelo", "a", "", "Postres"],
    ["leche-nevada", "Leche nevada", "snack", 115, 4.6, 17, 3.2, "g", "porción:180", "postre merengue", "a", "", "Postres"],
    ["mote-huesillo", "Mote con huesillo", "snack", 55, 0.8, 13.7, 0.1, "g", "vaso:460", "postre bebida", "a", "", "Postres"],
    ["queque", "Queque", "snack", 353, 5, 53.6, 14, "g", "rebanada:60", "bizcocho", "u", "", "Pasteles y masas dulces"],
    ["brownie", "Brownie", "snack", 405, 4.8, 63.9, 16.3, "g", "unidad:56", "", "u", "", "Pasteles y masas dulces"],
    ["muffin", "Muffin", "snack", 377, 4.5, 54, 15.9, "g", "unidad:110;unidad chica:55", "", "u", "", "Pasteles y masas dulces"],
    ["torta-chocolate", "Torta de chocolate", "snack", 389, 3.5, 52.8, 20.1, "g", "trozo:100", "pastel", "u", "", "Pasteles y masas dulces"],
    ["torta-milhojas", "Torta de mil hojas", "snack", 395, 5.5, 56, 16.5, "g", "trozo:110", "manjar pastel", "a", "", "Pasteles y masas dulces"],
    ["cheesecake", "Cheesecake", "snack", 321, 5.5, 25.5, 22.5, "g", "trozo:100", "", "u", "", "Pasteles y masas dulces"],
    ["kuchen-manzana", "Pie o kuchen de manzana", "snack", 237, 1.9, 34, 11, "g", "trozo:125", "", "u", "", "Pasteles y masas dulces"],
    ["pie-limon", "Pie de limón", "snack", 268, 1.5, 47.2, 8.7, "g", "trozo:115", "", "u", "", "Pasteles y masas dulces"],
    ["dona", "Dona glaseada", "snack", 421, 6.1, 47.9, 22.7, "g", "unidad:60", "donut rosquilla", "u", "", "Pasteles y masas dulces"],
    ["berlin", "Berlín con crema o manjar", "snack", 345, 6.5, 46, 15, "g", "unidad:90", "dona rellena", "a", "", "Pasteles y masas dulces"],
    ["alfajor", "Alfajor con manjar", "snack", 425, 5.2, 63, 17, "g", "unidad:45", "chocolate", "a", "", "Pasteles y masas dulces"],
    ["cuchufli", "Cuchuflí", "snack", 430, 5.5, 68, 15.5, "g", "unidad:15;3 unidades:45", "manjar", "a", "", "Pasteles y masas dulces"],
    ["calzones-rotos", "Calzones rotos", "snack", 410, 6.5, 54, 19, "g", "unidad:35", "frito azucar", "a", "", "Pasteles y masas dulces"],
    ["sopaipilla-pasada", "Sopaipilla pasada", "snack", 265, 3.8, 42, 9.5, "g", "unidad:95", "chancaca", "a", "", "Pasteles y masas dulces"],
    ["galleta-chip", "Galletas con chips de chocolate", "snack", 490, 5.1, 65.8, 24.3, "g", "unidad:12;3 unidades:36", "", "u", "", "Galletas y barras"],
    ["galleta-rellena", "Galletas de chocolate rellenas", "snack", 463, 5.2, 71, 19.1, "g", "unidad:11;3 unidades:33", "oreo", "u", "", "Galletas y barras"],
    ["galleta-mantequilla", "Galletas de mantequilla", "snack", 467, 6.1, 68.9, 18.8, "g", "unidad:8;4 unidades:32", "", "u", "", "Galletas y barras"],
    ["galleta-dulce", "Galletas dulces simples", "snack", 446, 6.9, 74.1, 13.8, "g", "unidad:7;5 unidades:35", "vino marie maria", "u", "", "Galletas y barras"],
    ["galleta-avena", "Galletas de avena", "snack", 450, 6.2, 68.7, 18.1, "g", "unidad:18", "", "u", "", "Galletas y barras"],
    ["oblea", "Oblea bañada en chocolate", "snack", 518, 6.5, 64.6, 26, "g", "unidad:42", "super 8 kit kat", "u", "", "Galletas y barras"],
    ["barra-cereal", "Barra de cereal", "snack", 471, 10.1, 64.4, 19.8, "g", "unidad:21", "granola", "u", "", "Galletas y barras"],
    ["chocolate-leche", "Chocolate de leche", "snack", 535, 7.7, 59.4, 29.7, "g", "barra chica:30;trozo:10", "", "u", "", "Chocolates y dulces"],
    ["chocolate-amargo", "Chocolate amargo 70 %", "snack", 598, 7.8, 45.9, 42.6, "g", "2 cuadros:20;barra chica:30", "bitter negro", "u", "", "Chocolates y dulces"],
    ["gomitas", "Gomitas", "snack", 396, 0, 98.9, 0, "g", "puñado:30", "dulces caramelos", "u", "", "Chocolates y dulces"],
    ["caramelo", "Caramelos", "snack", 394, 0, 98, 0.2, "g", "unidad:6", "dulces", "u", "", "Chocolates y dulces"],
    ["marshmallow", "Malvaviscos", "snack", 318, 1.8, 81.3, 0.2, "g", "unidad:7", "", "u", "", "Chocolates y dulces"],
    ["papas-chips", "Papas fritas de paquete", "snack", 542, 6.6, 50.8, 36.4, "g", "bolsa chica:42;puñado:28", "chips lays", "u", "", "Snacks salados"],
    ["nachos", "Nachos de maíz", "snack", 473, 7, 67.5, 20.8, "g", "puñado:28", "tortilla chips doritos", "u", "", "Snacks salados"],
    ["suflitos", "Suflés de queso", "snack", 563, 5.9, 53, 36.6, "g", "bolsa chica:30", "cheezels ramitas cheetos", "u", "", "Snacks salados"],
    ["pretzel", "Pretzels", "snack", 384, 10, 80, 3.5, "g", "puñado:30", "", "u", "", "Snacks salados"],
    ["cabritas", "Cabritas sin aceite", "snack", 387, 12.9, 77.8, 4.5, "g", "3 tazas:24", "palomitas popcorn", "u", "", "Snacks salados"],
    ["cabritas-aceite", "Cabritas saladas con aceite", "snack", 500, 9, 57.2, 28.1, "g", "3 tazas:33;bolsa microondas:85", "palomitas popcorn", "u", "", "Snacks salados"],
    ["azucar", "Azúcar", "snack", 387, 0, 100, 0, "g", "cucharadita:4;cucharada:12", "", "u", "", "Para endulzar y untar"],
    ["miel", "Miel", "snack", 304, 0.3, 82.4, 0, "g", "cucharada:21;cucharadita:7", "", "u", "", "Para endulzar y untar"],
    ["mermelada", "Mermelada", "snack", 278, 0.4, 68.9, 0.1, "g", "cucharada:20;cucharadita:7", "", "u", "", "Para endulzar y untar"],
    ["manjar", "Manjar", "snack", 315, 6.8, 55.4, 7.4, "g", "cucharada:20", "dulce de leche", "u", "", "Para endulzar y untar"],
    ["leche-condensada", "Leche condensada", "snack", 321, 7.9, 54.4, 8.7, "g", "cucharada:19", "", "u", "", "Para endulzar y untar"],
    ["chocolate-polvo", "Chocolate en polvo para la leche", "snack", 405, 3.3, 90.9, 3.1, "g", "2 cucharadas:20;cucharada:10", "milo nesquik cola cao cacao", "u", "", "Para endulzar y untar"],
    ["manzana", "Manzana", "fruta", 52, 0.3, 13.8, 0.2, "g", "unidad mediana:180;unidad chica:140", "", "u"],
    ["platano", "Plátano", "fruta", 89, 1.1, 22.8, 0.3, "g", "unidad mediana (sin cáscara):118;unidad chica:95;unidad grande:136", "banana", "u"],
    ["naranja", "Naranja", "fruta", 47, 0.9, 11.8, 0.1, "g", "unidad:140", "", "u"],
    ["mandarina", "Mandarina o clementina", "fruta", 53, 0.8, 13.3, 0.3, "g", "unidad:80;2 unidades:160", "", "u"],
    ["pera", "Pera", "fruta", 57, 0.4, 15.2, 0.1, "g", "unidad:178", "", "u"],
    ["uva", "Uva", "fruta", 69, 0.7, 18.1, 0.2, "g", "taza:150;racimo chico:100", "", "u"],
    ["frutilla", "Frutillas", "fruta", 32, 0.7, 7.7, 0.3, "g", "taza:150;5 unidades:90", "fresa", "u"],
    ["arandanos", "Arándanos", "fruta", 57, 0.7, 14.5, 0.3, "g", "1/2 taza:74;taza:148", "blueberries", "u"],
    ["frambuesa", "Frambuesas", "fruta", 52, 1.2, 11.9, 0.7, "g", "1/2 taza:62", "", "u"],
    ["mora", "Moras", "fruta", 43, 1.4, 9.6, 0.5, "g", "1/2 taza:72", "", "u"],
    ["kiwi", "Kiwi", "fruta", 61, 1.1, 14.7, 0.5, "g", "unidad:75", "", "u"],
    ["durazno", "Durazno", "fruta", 39, 0.9, 9.5, 0.3, "g", "unidad:150", "melocoton", "u"],
    ["damasco", "Damasco", "fruta", 48, 1.4, 11.1, 0.4, "g", "unidad:35;3 unidades:105", "albaricoque", "u"],
    ["ciruela", "Ciruela", "fruta", 46, 0.7, 11.4, 0.3, "g", "unidad:66", "", "u"],
    ["sandia", "Sandía", "fruta", 30, 0.6, 7.6, 0.2, "g", "rebanada:280;taza en cubos:152", "", "u"],
    ["melon", "Melón tuna", "fruta", 36, 0.5, 9.1, 0.1, "g", "rebanada:125;taza en cubos:170", "", "u"],
    ["melon-calameno", "Melón calameño", "fruta", 34, 0.8, 8.2, 0.2, "g", "rebanada:125;taza en cubos:160", "", "u"],
    ["pina", "Piña", "fruta", 50, 0.5, 13.1, 0.1, "g", "rodaja:84;taza en cubos:165", "", "u"],
    ["mango", "Mango", "fruta", 60, 0.8, 15, 0.4, "g", "unidad (sin cuesco):200;taza en cubos:165", "", "u"],
    ["palta", "Palta", "fruta", 167, 2, 8.6, 15.4, "g", "1/2 unidad:70;unidad:140;cucharada molida:20", "aguacate hass", "u"],
    ["limon", "Limón", "fruta", 29, 1.1, 9.3, 0.3, "g", "unidad:58", "", "u"],
    ["pomelo", "Pomelo", "fruta", 42, 0.8, 10.7, 0.1, "g", "1/2 unidad:123", "", "u"],
    ["cereza", "Cerezas", "fruta", 63, 1.1, 16, 0.2, "g", "taza:138;10 unidades:80", "", "u"],
    ["higo", "Higo", "fruta", 74, 0.8, 19.2, 0.3, "g", "unidad:50", "", "u"],
    ["chirimoya", "Chirimoya", "fruta", 75, 1.6, 17.7, 0.7, "g", "1/2 unidad:150;taza:160", "", "u"],
    ["papaya", "Papaya", "fruta", 43, 0.5, 10.8, 0.3, "g", "taza en cubos:145", "", "u"],
    ["caqui", "Caqui", "fruta", 70, 0.6, 18.6, 0.2, "g", "unidad:168", "", "u"],
    ["tuna", "Tuna", "fruta", 41, 0.7, 9.6, 0.5, "g", "unidad:100", "", "u"],
    ["granada", "Granada", "fruta", 83, 1.7, 18.7, 1.2, "g", "1/2 taza:87", "", "u"],
    ["membrillo", "Membrillo", "fruta", 57, 0.4, 15.3, 0.1, "g", "unidad:92", "", "u"],
    ["pasas", "Pasas", "fruta", 299, 3.1, 79.2, 0.5, "g", "puñado:30", "", "u"],
    ["datil", "Dátiles", "fruta", 282, 2.5, 75, 0.4, "g", "unidad:8;3 unidades:24", "", "u"],
    ["ciruela-seca", "Ciruelas secas", "fruta", 240, 2.2, 63.9, 0.4, "g", "unidad:9;4 unidades:36", "", "u"],
    ["duraznos-conserva", "Duraznos en conserva", "fruta", 74, 0.5, 19.9, 0.1, "g", "2 mitades:130", "tarro almibar", "u"],
    ["tomate", "Tomate", "verdura", 18, 0.9, 3.9, 0.2, "g", "unidad:120;unidad grande:180", "", "u"],
    ["lechuga", "Lechuga", "verdura", 15, 1.4, 2.9, 0.2, "g", "taza:36;plato:70", "ensalada", "u"],
    ["cebolla", "Cebolla", "verdura", 40, 1.1, 9.3, 0.1, "g", "1/2 unidad:55;unidad:110", "", "u"],
    ["zanahoria", "Zanahoria", "verdura", 41, 0.9, 9.6, 0.2, "g", "unidad:60;taza rallada:110", "", "u"],
    ["brocoli", "Brócoli cocido", "verdura", 35, 2.4, 7.2, 0.4, "g", "taza:156;1/2 taza:78", "brocoli", "u"],
    ["coliflor", "Coliflor cocida", "verdura", 23, 1.8, 4.1, 0.5, "g", "taza:124", "", "u"],
    ["espinaca", "Espinaca cruda", "verdura", 23, 2.9, 3.6, 0.4, "g", "taza:30", "", "u"],
    ["espinaca-cocida", "Espinaca cocida", "verdura", 23, 3, 3.8, 0.3, "g", "1/2 taza:90", "", "u"],
    ["acelga", "Acelga cocida", "verdura", 20, 1.9, 4.1, 0.1, "g", "1/2 taza:88", "", "u"],
    ["repollo", "Repollo", "verdura", 25, 1.3, 5.8, 0.1, "g", "taza:89", "col", "u"],
    ["pepino", "Pepino", "verdura", 15, 0.7, 3.6, 0.1, "g", "1/2 unidad:150;taza:104", "", "u"],
    ["pimenton", "Pimentón", "verdura", 31, 1, 6, 0.3, "g", "1/2 unidad:75", "pimiento morron", "u"],
    ["zapallo", "Zapallo cocido", "verdura", 37, 0.9, 8.9, 0.4, "g", "taza:205;trozo:100", "calabaza", "u"],
    ["zapallo-italiano", "Zapallo italiano cocido", "verdura", 15, 1.1, 2.7, 0.4, "g", "taza:180;unidad:200", "zucchini calabacin", "u"],
    ["berenjena", "Berenjena cocida", "verdura", 35, 0.8, 8.7, 0.2, "g", "taza:99", "", "u"],
    ["champinon", "Champiñones salteados", "verdura", 26, 3.6, 4, 0.3, "g", "1/2 taza:54;taza:108", "hongos setas", "u"],
    ["champinon-crudo", "Champiñones crudos", "verdura", 22, 3.1, 3.3, 0.3, "g", "taza:70", "hongos setas", "u"],
    ["esparrago", "Espárragos cocidos", "verdura", 22, 2.4, 4.1, 0.2, "g", "6 unidades:90", "", "u"],
    ["betarraga", "Betarraga cocida", "verdura", 44, 1.7, 10, 0.2, "g", "1/2 taza:85;unidad:100", "remolacha", "u"],
    ["apio", "Apio", "verdura", 16, 0.7, 3, 0.2, "g", "taza:101;tallo:40", "", "u"],
    ["ajo", "Ajo", "verdura", 149, 6.4, 33.1, 0.5, "g", "diente:3", "", "u"],
    ["alcachofa", "Alcachofa cocida", "verdura", 53, 2.9, 12, 0.3, "g", "unidad:120", "", "u"],
    ["porotos-verdes", "Porotos verdes cocidos", "verdura", 35, 1.9, 7.9, 0.3, "g", "taza:125", "ejotes judias", "u"],
    ["palmitos", "Palmitos", "verdura", 28, 2.5, 4.6, 0.6, "g", "1/2 taza:73", "", "u"],
    ["rucula", "Rúcula", "verdura", 25, 2.6, 3.7, 0.7, "g", "taza:20", "", "u"],
    ["puerro", "Puerro cocido", "verdura", 31, 0.8, 7.6, 0.2, "g", "1/2 taza:52", "", "u"],
    ["rabano", "Rábano", "verdura", 16, 0.7, 3.4, 0.1, "g", "5 unidades:25", "", "u"],
    ["pepinillo", "Pepinillos encurtidos", "verdura", 12, 0.6, 2.6, 0.1, "g", "unidad:35", "pickles", "u"],
    ["chucrut", "Chucrut", "verdura", 19, 0.9, 4.3, 0.1, "g", "1/2 taza:71", "", "u"],
    ["jardinera", "Arvejas con zanahoria", "verdura", 48, 3.1, 10.1, 0.4, "g", "1/2 taza:80", "jardinera primavera", "u"],
    ["ensalada-papas", "Ensalada de papas con mayonesa", "verdura", 143, 2.7, 11.2, 8.2, "g", "taza:250;1/2 taza:125", "papas mayo", "u"],
    ["salsa-tomate", "Salsa de tomate", "verdura", 24, 1.3, 5.4, 0.2, "g", "1/2 taza:122;1/4 de taza:61", "", "u"],
    ["aceitunas", "Aceitunas", "verdura", 115, 0.8, 6.3, 10.7, "g", "5 unidades:22;10 unidades:44", "", "u"],
    ["ensalada-chilena", "Ensalada chilena con aceite", "verdura", 53, 0.9, 4.9, 3.7, "g", "plato:197", "tomate cebolla", "a"],
    ["aceite-oliva", "Aceite de oliva", "grasa", 884, 0, 0, 100, "g", "cucharada:14;cucharadita:5", "", "u", "", "Aceites y untables"],
    ["aceite", "Aceite vegetal", "grasa", 884, 0, 0, 100, "g", "cucharada:14;cucharadita:5", "maravilla canola", "u", "", "Aceites y untables"],
    ["mantequilla", "Mantequilla", "grasa", 717, 0.9, 0.1, 81.1, "g", "cucharadita:5;cucharada:14", "", "u", "", "Aceites y untables"],
    ["margarina", "Margarina", "grasa", 526, 0.6, 0, 59.2, "g", "cucharadita:5;cucharada:14", "", "u", "", "Aceites y untables"],
    ["mantequilla-mani", "Mantequilla de maní", "grasa", 588, 25.1, 19.6, 50.4, "g", "cucharada:16;2 cucharadas:32", "crema de mani", "u", "", "Aceites y untables"],
    ["mayonesa", "Mayonesa", "grasa", 680, 1, 0.6, 74.9, "g", "cucharada:14;sachet:8", "", "u", "", "Aceites y untables"],
    ["mayonesa-light", "Mayonesa light", "grasa", 361, 0.4, 0, 40, "g", "cucharada:15", "", "u", "", "Aceites y untables"],
    ["aderezo-frances", "Aderezo tipo francés", "grasa", 457, 0.8, 15.6, 44.8, "g", "cucharada:16", "salsa ensalada", "u", "", "Aceites y untables"],
    ["mani", "Maní tostado", "grasa", 585, 23.7, 21.5, 49.7, "g", "puñado:30", "cacahuate", "u", "", "Frutos secos"],
    ["almendras", "Almendras", "grasa", 579, 21.2, 21.6, 49.9, "g", "puñado:30;10 unidades:12", "", "u", "", "Frutos secos"],
    ["nueces", "Nueces", "grasa", 654, 15.2, 13.7, 65.2, "g", "puñado:30;4 mitades:8", "", "u", "", "Frutos secos"],
    ["castanas-caju", "Castañas de cajú", "grasa", 574, 15.3, 32.7, 46.4, "g", "puñado:30", "", "u", "", "Frutos secos"],
    ["pistachos", "Pistachos", "grasa", 567, 21, 29.4, 44.8, "g", "puñado (sin cáscara):30", "", "u", "", "Frutos secos"],
    ["avellanas", "Avellanas", "grasa", 628, 15, 16.7, 60.8, "g", "puñado:30", "", "u", "", "Frutos secos"],
    ["mix-frutos", "Mix de frutos secos", "grasa", 594, 17.3, 25.4, 51.5, "g", "puñado:30", "", "u", "", "Frutos secos"],
    ["chia", "Semillas de chía", "grasa", 486, 16.5, 42.1, 30.7, "g", "cucharada:12", "", "u", "", "Semillas y coco"],
    ["linaza", "Linaza", "grasa", 534, 18.3, 28.9, 42.2, "g", "cucharada:10", "", "u", "", "Semillas y coco"],
    ["maravilla", "Semillas de maravilla", "grasa", 584, 20.8, 20, 51.5, "g", "puñado:30", "girasol pepas", "u", "", "Semillas y coco"],
    ["zapallo-semillas", "Semillas de zapallo", "grasa", 559, 30.2, 10.7, 49.1, "g", "puñado:30", "calabaza pepas", "u", "", "Semillas y coco"],
    ["coco-rallado", "Coco rallado", "grasa", 660, 6.9, 23.7, 64.5, "g", "cucharada:5", "", "u", "", "Semillas y coco"],
    ["agua", "Agua", "bebida", 0, 0, 0, 0, "ml", "vaso:250;botella:500", "mineral con gas", "", "", "Agua, jugos y bebidas"],
    ["bebida-cola", "Bebida cola", "bebida", 43, 0, 11, 0, "ml", "lata:350;vaso:250;botella:591", "coca pepsi gaseosa", "u", "", "Agua, jugos y bebidas"],
    ["bebida-zero", "Bebida cola sin azúcar", "bebida", 1, 0.1, 0.2, 0, "ml", "lata:350;vaso:250", "coca pepsi zero light diet gaseosa", "u", "", "Agua, jugos y bebidas"],
    ["bebida-lima", "Bebida de limón", "bebida", 43, 0.1, 10.8, 0, "ml", "lata:350;vaso:250", "sprite 7up gaseosa", "u", "", "Agua, jugos y bebidas"],
    ["bebida-naranja", "Bebida de naranja", "bebida", 50, 0, 12.9, 0, "ml", "lata:350;vaso:250", "fanta crush gaseosa", "u", "", "Agua, jugos y bebidas"],
    ["jugo-naranja", "Jugo de naranja natural", "bebida", 47, 0.7, 10.9, 0.2, "ml", "vaso:250", "exprimido", "u", "", "Agua, jugos y bebidas"],
    ["jugo-manzana", "Jugo de manzana", "bebida", 48, 0.1, 11.8, 0.1, "ml", "vaso:250;caja:200", "nectar", "u", "", "Agua, jugos y bebidas"],
    ["isotonica", "Bebida isotónica", "bebida", 33, 0, 8.1, 0.1, "ml", "botella:500;vaso:250", "gatorade powerade", "u", "", "Agua, jugos y bebidas"],
    ["energetica", "Bebida energética", "bebida", 47, 0.3, 11.4, 0.1, "ml", "lata chica:250;lata grande:473", "red bull monster score", "u", "", "Agua, jugos y bebidas"],
    ["energetica-zero", "Bebida energética sin azúcar", "bebida", 5, 0.3, 0.7, 0.1, "ml", "lata chica:250;lata grande:473", "red bull monster zero", "u", "", "Agua, jugos y bebidas"],
    ["batido-helado", "Milkshake", "bebida", 112, 3.9, 17.8, 3, "ml", "vaso:300", "leche con helado", "u", "", "Agua, jugos y bebidas"],
    ["cafe", "Café sin azúcar", "bebida", 1, 0.1, 0, 0, "ml", "taza:200", "negro americano", "u", "", "Café, té y leche"],
    ["cafe-leche", "Café con leche", "bebida", 34, 1.8, 2.7, 1.8, "ml", "taza:200;vaso grande:350", "latte cortado capuchino", "a", "", "Café, té y leche"],
    ["te", "Té sin azúcar", "bebida", 1, 0, 0.3, 0, "ml", "taza:200", "agua de hierbas", "u", "", "Café, té y leche"],
    ["leche-milo", "Leche con chocolate en polvo", "bebida", 86, 3.2, 12, 2.6, "ml", "taza:200;vaso grande:300", "milo nesquik chocolatada", "a", "", "Café, té y leche"],
    ["cerveza", "Cerveza", "bebida", 43, 0.5, 3.6, 0, "ml", "lata:350;lata grande:473;schop:500;botella:330", "beer", "u", "", "Con alcohol"],
    ["cerveza-light", "Cerveza light", "bebida", 29, 0.2, 1.6, 0, "ml", "lata:350", "", "u", "", "Con alcohol"],
    ["vino-tinto", "Vino tinto", "bebida", 84, 0.1, 2.6, 0, "ml", "copa:150;1/2 botella:375", "", "u", "", "Con alcohol"],
    ["vino-blanco", "Vino blanco", "bebida", 81, 0.1, 2.6, 0, "ml", "copa:150", "espumante champagne", "u", "", "Con alcohol"],
    ["destilado", "Pisco, ron, vodka o whisky", "bebida", 219, 0, 0, 0, "ml", "medida:45;doble:90", "licor gin tequila", "u", "", "Con alcohol"],
    ["piscola", "Piscola", "bebida", 82, 0, 8.1, 0, "ml", "vaso:260", "pisco bebida trago combinado roncola", "a", "", "Con alcohol"],
    ["pisco-sour", "Pisco sour", "bebida", 191, 0.7, 15.9, 0.1, "ml", "copa:112", "trago", "a", "", "Con alcohol"],
    ["terremoto", "Terremoto", "bebida", 104, 0.3, 11.6, 0.5, "ml", "vaso:302", "pipeño trago helado piña", "a", "", "Con alcohol"],
    ["fanschop", "Fanschop", "bebida", 45, 0.3, 6.5, 0, "ml", "vaso:500", "cerveza fanta schop trago", "a", "", "Con alcohol"],
    ["whey", "Proteína whey en polvo", "suple", 390, 75, 9, 6, "g", "scoop:30;2 scoops:60", "suero batido shake", "a"],
    ["whey-iso", "Proteína whey isolate en polvo", "suple", 370, 86, 3, 1.5, "g", "scoop:30", "suero aislada batido shake", "a"],
    ["gainer", "Ganador de peso en polvo", "suple", 380, 20, 73, 2, "g", "scoop:75;2 scoops:150", "gainer mass", "a"],
    ["creatina", "Creatina", "suple", 0, 0, 0, 0, "g", "scoop:5", "monohidrato"],
    ["barra-proteina", "Barra de proteína", "suple", 360, 33, 38, 11, "g", "unidad:60;unidad chica:45", "protein", "a"],
    ["caseina", "Caseína en polvo", "suple", 365, 80, 5, 2, "g", "scoop:33", "", "a"],
    ["ketchup", "Ketchup", "salsa", 112, 1.3, 26.2, 0.2, "g", "cucharada:17;sachet:10", "", "u"],
    ["mostaza", "Mostaza", "salsa", 67, 4.4, 5.3, 4, "g", "cucharada:15;cucharadita:5", "", "u"],
    ["salsa-soya", "Salsa de soya", "salsa", 53, 8.1, 4.9, 0.6, "g", "cucharada:16", "", "u"],
    ["salsa-bbq", "Salsa barbecue", "salsa", 172, 0.8, 40.8, 0.6, "g", "cucharada:17", "bbq", "u"],
    ["salsa-teriyaki", "Salsa teriyaki", "salsa", 89, 5.9, 15.6, 0, "g", "cucharada:18", "", "u"],
    ["vinagre", "Vinagre", "salsa", 19, 0, 0.3, 0, "g", "cucharada:15", "aceto", "u"],
    ["vinagre-balsamico", "Vinagre balsámico", "salsa", 88, 0.5, 17, 0, "g", "cucharada:16", "aceto", "u"],
    ["pebre", "Pebre", "salsa", 66, 1, 4.9, 5.1, "g", "cucharada:15;1/4 de taza:60", "salsa tomate cebolla cilantro", "a"],
    ["completo-italiano", "Completo italiano", "plato", 248, 5.8, 18.1, 17.1, "g", "unidad:205;grande:290", "hot dog palta tomate mayo", "a", "", "Completos y sándwiches"],
    ["completo-completo", "Completo con chucrut, tomate y mayo", "plato", 224, 5.7, 17.6, 14.5, "g", "unidad:200", "hot dog completo completo americano", "a", "", "Completos y sándwiches"],
    ["completo-simple", "Hot dog solo con vienesa", "plato", 283, 10, 30.4, 13.2, "g", "unidad:105", "completo pan con vienesa", "a", "", "Completos y sándwiches"],
    ["as-italiano", "As italiano", "plato", 226, 12.9, 16.3, 12, "g", "unidad:250", "ass churrasco palta tomate mayo", "a", "", "Completos y sándwiches"],
    ["churrasco-italiano", "Churrasco italiano", "plato", 224, 13.3, 16.8, 11.5, "g", "unidad:345", "sandwich palta tomate mayo frica", "a", "", "Completos y sándwiches"],
    ["lomito-italiano", "Lomito italiano", "plato", 222, 12.7, 15.8, 11.9, "g", "unidad:365", "sandwich cerdo palta tomate mayo", "a", "", "Completos y sándwiches"],
    ["barros-luco", "Barros Luco", "plato", 268, 23.1, 19.3, 10.3, "g", "unidad:240", "sandwich churrasco queso", "a", "", "Completos y sándwiches"],
    ["barros-jarpa", "Barros Jarpa", "plato", 253, 15.9, 21.9, 10.2, "g", "unidad:140", "sandwich jamon queso caliente tostado", "a", "", "Completos y sándwiches"],
    ["chacarero", "Chacarero", "plato", 197, 14.4, 17.8, 7.3, "g", "unidad:315", "sandwich churrasco porotos verdes aji", "a", "", "Completos y sándwiches"],
    ["aliado", "Aliado de jamón y queso", "plato", 256, 14.1, 29.3, 8.3, "g", "unidad:96", "sandwich frio", "a", "", "Completos y sándwiches"],
    ["ave-palta", "Sándwich ave palta", "plato", 199, 14.9, 19.2, 7, "g", "unidad:166", "sandwich pollo", "a", "", "Completos y sándwiches"],
    ["ave-mayo", "Sándwich ave mayo", "plato", 282, 17.6, 20.3, 13.9, "g", "unidad:136", "sandwich pollo", "a", "", "Completos y sándwiches"],
    ["pan-palta", "Marraqueta con palta (media)", "plato", 218, 5.5, 32.3, 8.2, "g", "media:100", "pan con palta tostada", "a", "", "Completos y sándwiches"],
    ["pan-huevo", "Marraqueta con huevo (media)", "plato", 233, 11.3, 28.4, 7.9, "g", "media:100", "pan con huevo", "a", "", "Completos y sándwiches"],
    ["pan-queso", "Marraqueta con queso (media)", "plato", 302, 15, 35.8, 10.9, "g", "media:80", "pan con queso", "a", "", "Completos y sándwiches"],
    ["hamburguesa-italiana", "Hamburguesa italiana casera", "plato", 223, 12.3, 13.5, 13.3, "g", "unidad:270", "sandwich palta tomate mayo carne", "a", "", "Completos y sándwiches"],
    ["choripan", "Choripán", "plato", 318, 15.5, 22.8, 17.9, "g", "unidad:140", "longaniza asado", "a", "", "Completos y sándwiches"],
    ["cazuela-vacuno", "Cazuela de vacuno", "plato", 79, 5.4, 8.8, 2.8, "g", "plato:694", "sopa carne", "a", "", "Platos caseros"],
    ["cazuela-ave", "Cazuela de ave", "plato", 73, 5.3, 8.6, 2.1, "g", "plato:713", "sopa pollo", "a", "", "Platos caseros"],
    ["carbonada", "Carbonada", "plato", 74, 5.6, 9.6, 1.6, "g", "plato:570", "sopa carne verduras", "a", "", "Platos caseros"],
    ["charquican", "Charquicán", "plato", 111, 6.4, 12.8, 4, "g", "plato:407", "guiso papas zapallo carne", "a", "", "Platos caseros"],
    ["pastel-choclo", "Pastel de choclo", "plato", 137, 9.3, 13.7, 5.7, "g", "plato:467", "pastelera pino", "a", "", "Platos caseros"],
    ["pastel-papa", "Pastel de papa", "plato", 146, 8.1, 10.9, 7.6, "g", "plato:391", "pino pure", "a", "", "Platos caseros"],
    ["humita", "Humita", "plato", 112, 3.1, 20.3, 3.6, "g", "unidad:211", "choclo", "a", "", "Platos caseros"],
    ["porotos-riendas", "Porotos con riendas", "plato", 127, 6.9, 17.9, 3.3, "g", "plato:405", "legumbres tallarines longaniza", "a", "", "Platos caseros"],
    ["porotos-granados", "Porotos granados", "plato", 101, 4.9, 16.6, 2.3, "g", "plato:397", "legumbres mazamorra choclo", "a", "", "Platos caseros"],
    ["lentejas-guisadas", "Lentejas guisadas", "plato", 115, 6.8, 15.6, 3.1, "g", "plato:375", "legumbres arroz longaniza", "a", "", "Platos caseros"],
    ["garbanzos-guisados", "Garbanzos guisados", "plato", 132, 6.1, 18.5, 4, "g", "plato:350", "legumbres", "a", "", "Platos caseros"],
    ["pollo-arvejado", "Pollo arvejado (sin acompañamiento)", "plato", 116, 10.8, 5.6, 5.4, "g", "plato:316", "guiso arvejas", "a", "", "Platos caseros"],
    ["carne-mechada", "Carne mechada con salsa", "plato", 185, 25.2, 1.5, 8.1, "g", "porción:164", "vacuno guiso", "a", "", "Platos caseros"],
    ["arroz-pollo", "Arroz con pollo", "plato", 143, 8.2, 17.7, 4, "g", "plato:348", "guiso", "a", "", "Platos caseros"],
    ["fideos-bolonesa", "Tallarines con salsa boloñesa", "plato", 130, 6.6, 16, 4.2, "g", "plato:350", "pasta spaghetti carne", "a", "", "Platos caseros"],
    ["lasana", "Lasaña con carne", "plato", 126, 6.6, 14.3, 4.7, "g", "trozo:250", "", "u", "", "Platos caseros"],
    ["macarrones-queso", "Macarrones con queso", "plato", 164, 6.7, 17, 7.6, "g", "taza:200", "", "a", "", "Platos caseros"],
    ["tortilla-verduras", "Tortilla de verduras", "plato", 89, 6.3, 3.3, 5.8, "g", "trozo:130", "porotos verdes acelga huevo", "a", "", "Platos caseros"],
    ["budin-zapallo", "Budín de zapallo italiano", "plato", 82, 5.6, 4.6, 4.8, "g", "trozo:180", "verduras huevo queso", "a", "", "Platos caseros"],
    ["palta-reina", "Palta reina", "plato", 198, 8.7, 5.4, 16.5, "g", "unidad:170", "pollo mayo entrada", "a", "", "Platos caseros"],
    ["ensalada-cesar", "Ensalada César con pollo", "plato", 127, 10, 6, 7.2, "g", "plato:300", "", "a", "", "Platos caseros"],
    ["sopa-pollo", "Sopa de pollo con fideos", "plato", 25, 1.3, 3, 1, "ml", "plato:250", "caldo", "u", "", "Platos caseros"],
    ["sopa-verduras", "Sopa de verduras", "plato", 33, 1.2, 5.4, 0.8, "ml", "plato:250", "", "u", "", "Platos caseros"],
    ["crema-tomate", "Crema de tomate", "plato", 55, 2.5, 9, 1.3, "ml", "plato:250", "sopa", "u", "", "Platos caseros"],
    ["lomo-pobre", "Bistec a lo pobre", "plato", 229, 14.4, 15.4, 12, "g", "plato:542", "lomo a lo pobre papas huevos cebolla", "a", "", "De restaurante"],
    ["pollo-papas", "1/4 de pollo asado con papas fritas", "plato", 245, 13.7, 21.7, 11.5, "g", "plato:350", "pollo a las brasas", "a", "", "De restaurante"],
    ["lomo-saltado", "Lomo saltado con arroz", "plato", 186, 10.7, 18.6, 7.3, "g", "plato:460", "peruano", "a", "", "De restaurante"],
    ["arroz-chaufa", "Arroz chaufa", "plato", 166, 8.7, 18.4, 6, "g", "plato:347", "chino peruano frito", "a", "", "De restaurante"],
    ["aji-gallina", "Ají de gallina con arroz", "plato", 165, 10.3, 14.6, 7, "g", "plato:411", "peruano", "a", "", "De restaurante"],
    ["ceviche", "Ceviche", "plato", 81, 12.8, 5, 1.1, "g", "plato:230", "pescado limon", "a", "", "De restaurante"],
    ["arepa-reina", "Arepa reina pepiada", "plato", 211, 10, 23.7, 8.2, "g", "unidad:210", "venezolana pollo palta", "a", "", "De restaurante"],
    ["burrito-carne", "Burrito con carne y porotos", "plato", 191, 11.5, 19.5, 7.5, "g", "unidad:230", "", "u", "", "De restaurante"],
    ["empanada-pino", "Empanada de pino al horno", "plato", 242, 8.1, 31.5, 9.3, "g", "unidad:220;grande:280;cóctel:50", "carne cebolla fiestas patrias", "a", "", "Empanadas y picoteo"],
    ["empanada-queso", "Empanada de queso frita", "plato", 330, 11, 30, 18.5, "g", "unidad:100;cóctel:35", "napolitana jamon queso", "a", "", "Empanadas y picoteo"],
    ["empanada-mariscos", "Empanada de mariscos frita", "plato", 270, 9, 30, 12.5, "g", "unidad:130;cóctel:40", "camaron queso", "a", "", "Empanadas y picoteo"],
    ["anticucho", "Anticucho", "plato", 205, 20, 2, 13, "g", "unidad:150", "brocheta asado carne longaniza", "a", "", "Empanadas y picoteo"],
    ["tequenos", "Tequeños", "plato", 325, 12, 29, 18, "g", "unidad:35;3 unidades:105", "queso frito venezolano", "a", "", "Empanadas y picoteo"],
    ["chorrillana", "Chorrillana", "plato", 246, 11.8, 19.1, 13.4, "g", "1/3 de fuente:290;media:430;entera:870", "papas carne huevo cebolla", "a", "", "Empanadas y picoteo"],
    ["salchipapas", "Salchipapas", "plato", 290, 5, 30.2, 16.7, "g", "porción:260", "papas fritas vienesa", "a", "", "Empanadas y picoteo"],
    ["nuggets", "Nuggets de pollo", "plato", 307, 15.9, 14.9, 20.4, "g", "unidad:16;6 unidades:96", "", "u", "", "Empanadas y picoteo"],
    ["aros-cebolla", "Aros de cebolla fritos", "plato", 411, 3.9, 43.6, 25.2, "g", "porción:90", "", "u", "", "Empanadas y picoteo"],
    ["handroll-frito", "Handroll frito de pollo y palta", "plato", 223, 8.4, 21.1, 11.5, "g", "unidad:178", "sushi panko queso crema", "a", "", "Sushi"],
    ["handroll", "Handroll sin freír", "plato", 169, 6.9, 17.4, 7.9, "g", "unidad:158", "sushi salmon palta", "a", "", "Sushi"],
    ["roll-frito", "Sushi: roll frito en panko", "plato", 237, 7.7, 22.2, 12.9, "g", "10 piezas:290;pieza:29", "panko tempura sushi queso crema", "a", "", "Sushi"],
    ["roll-palta", "Sushi: roll envuelto en palta", "plato", 167, 5.4, 17.5, 8.5, "g", "10 piezas:280;pieza:28", "sushi salmon queso crema", "a", "", "Sushi"],
    ["sushi-roll", "Sushi: roll con salmón y palta", "plato", 170, 6, 25, 5, "g", "8 piezas:240;pieza:30", "roll california", "a", "", "Sushi"],
    ["pizza-queso", "Pizza de queso", "plato", 268, 10.4, 29, 12.3, "g", "trozo:110;2 trozos:220;1/2 pizza mediana:330", "muzzarella margarita", "u", "", "Pizza"],
    ["pizza-carne", "Pizza con carne y verduras", "plato", 276, 11.3, 25.1, 14.4, "g", "trozo:130;2 trozos:260", "", "u", "", "Pizza"],
    ["pizza-pepperoni", "Pizza de pepperoni", "plato", 296, 11.2, 28.5, 15.2, "g", "trozo:110;2 trozos:220", "", "u", "", "Pizza"],
    ["mcd-big-mac", "Big Mac", "rapida", 562, 27, 49, 30, "u", "unidad (213 g):1", "mcdonalds mac hamburguesa", "m", "McDonald's"],
    ["mcd-cuarto-libra", "Cuarto de Libra con Queso", "rapida", 580, 32, 37, 33, "u", "unidad (205 g):1", "mcdonalds mac hamburguesa quarter", "m", "McDonald's"],
    ["mcd-doble-cuarto", "Doble Cuarto de Libra con Queso", "rapida", 845, 53, 38, 54, "u", "unidad (295 g):1", "mcdonalds mac hamburguesa", "m", "McDonald's"],
    ["mcd-mcnifica", "McNífica", "rapida", 577, 31, 40, 32, "u", "unidad (254 g):1", "mcdonalds mac hamburguesa", "m", "McDonald's"],
    ["mcd-mcfiesta", "McFiesta", "rapida", 299, 13, 33, 12, "u", "unidad (135 g):1", "mcdonalds mac hamburguesa", "m", "McDonald's"],
    ["mcd-hamburguesa", "Hamburguesa simple", "rapida", 287, 14, 37, 10, "u", "unidad (99 g):1", "mcdonalds mac regular", "m", "McDonald's"],
    ["mcd-hamburguesa-queso", "Hamburguesa con queso", "rapida", 330, 15, 35, 15, "u", "unidad (110 g):1", "mcdonalds mac cheeseburger", "m", "McDonald's"],
    ["mcd-doble-queso", "Doble hamburguesa con queso", "rapida", 437, 24, 29.1, 25, "u", "unidad (155 g):1", "mcdonalds mac cheeseburger", "a", "McDonald's"],
    ["mcd-mcpollo", "McPollo", "rapida", 400, 15, 41, 19, "u", "unidad:1", "mcdonalds mac mcchicken hamburguesa pollo", "a", "McDonald's"],
    ["mcd-egg-muffin", "Egg Muffin Carne", "rapida", 562, 35, 33, 32, "u", "unidad (215 g):1", "mcdonalds mac desayuno huevo mcmuffin", "m", "McDonald's"],
    ["mcd-nuggets", "McNuggets", "rapida", 37.4, 2.6, 2, 2.1, "u", "10 unidades:10;6 unidades:6;4 unidades:4;unidad:1", "mcdonalds mac nuggets pollo", "m", "McDonald's"],
    ["mcd-papas-chicas", "Papas fritas pequeñas", "rapida", 234, 3, 26, 13, "u", "porción (80 g):1", "mcdonalds mac", "m", "McDonald's"],
    ["mcd-papas-medianas", "Papas fritas medianas", "rapida", 339, 5, 38, 19, "u", "porción (116 g):1", "mcdonalds mac", "m", "McDonald's"],
    ["mcd-papas-grandes", "Papas fritas grandes", "rapida", 374, 5, 42, 20, "u", "porción (128 g):1", "mcdonalds mac", "m", "McDonald's"],
    ["mcd-mcflurry-oreo", "McFlurry Oreo", "rapida", 368, 6, 62, 11, "u", "unidad (183 g):1", "mcdonalds mac helado postre", "m", "McDonald's"],
    ["mcd-mcflurry-mm", "McFlurry M&M", "rapida", 381, 6, 60, 13, "u", "unidad (176 g):1", "mcdonalds mac helado postre", "m", "McDonald's"],
    ["mcd-sundae", "Sundae de chocolate o manjar", "rapida", 338, 7, 57.5, 9.8, "u", "unidad (180 g):1", "mcdonalds mac helado postre", "a", "McDonald's"],
    ["mcd-cono", "Cono de vainilla", "rapida", 157, 3, 28, 4, "u", "unidad (101 g):1", "mcdonalds mac helado postre", "m", "McDonald's"],
    ["bk-whopper", "Whopper", "rapida", 660, 28, 49, 40, "u", "unidad (270 g):1", "bk hamburguesa", "a", "Burger King"],
    ["bk-whopper-queso", "Whopper con queso", "rapida", 740, 32, 50, 46, "u", "unidad (290 g):1", "bk hamburguesa", "a", "Burger King"],
    ["bk-whopper-doble", "Whopper Doble", "rapida", 900, 48, 49, 58, "u", "unidad (354 g):1", "bk hamburguesa", "a", "Burger King"],
    ["bk-whopper-jr", "Whopper Jr.", "rapida", 310, 13, 27, 18, "u", "unidad (134 g):1", "bk hamburguesa junior", "a", "Burger King"],
    ["bk-whopper-vegetal", "Whopper Vegetal", "rapida", 630, 25, 58, 34, "u", "unidad (280 g):1", "bk hamburguesa rebel vegana", "a", "Burger King"],
    ["bk-stacker-doble", "Stacker Doble", "rapida", 622, 37, 40, 33, "u", "unidad con 2 carnes chicas:1", "bk hamburguesa staker", "a", "Burger King"],
    ["bk-stacker-triple", "Stacker Triple", "rapida", 775, 49.5, 40.5, 45, "u", "unidad con 3 carnes chicas:1", "bk hamburguesa staker", "a", "Burger King"],
    ["bk-stacker-cuadruple", "Stacker Cuádruple", "rapida", 930, 62, 41, 56.5, "u", "unidad con 4 carnes chicas:1", "bk hamburguesa staker", "a", "Burger King"],
    ["bk-stacker-xl", "Stacker XL", "rapida", 700, 35, 48, 42, "u", "unidad con 1 carne grande:1", "bk hamburguesa staker king", "a", "Burger King"],
    ["bk-stacker-xl-doble", "Stacker XL Doble", "rapida", 1050, 61, 49, 68, "u", "unidad con 2 carnes grandes:1", "bk hamburguesa staker king", "a", "Burger King"],
    ["bk-stacker-xl-triple", "Stacker XL Triple", "rapida", 1370, 87, 50, 94, "u", "unidad con 3 carnes grandes:1", "bk hamburguesa staker king", "a", "Burger King"],
    ["bk-hamburguesa", "Hamburguesa simple", "rapida", 240, 13, 26, 10, "u", "unidad (100 g):1", "bk", "a", "Burger King"],
    ["bk-cheeseburger", "Hamburguesa con queso", "rapida", 280, 15, 27, 13, "u", "unidad (112 g):1", "bk cheeseburger", "a", "Burger King"],
    ["bk-cheeseburger-doble", "Doble hamburguesa con queso", "rapida", 390, 23, 27, 21, "u", "unidad (150 g):1", "bk cheeseburger", "a", "Burger King"],
    ["bk-nuggets", "Nuggets", "rapida", 43, 2, 2.7, 2.7, "u", "10 unidades:10;6 unidades:6;4 unidades:4", "bk pollo", "a", "Burger King"],
    ["bk-chicken-fries", "Chicken Fries", "rapida", 280, 13, 20, 17, "u", "9 unidades:1", "bk pollo", "a", "Burger King"],
    ["bk-papas-chicas", "Papas fritas chicas", "rapida", 207, 2.4, 28.6, 9.2, "u", "porción (74 g):1", "bk", "a", "Burger King"],
    ["bk-papas-medianas", "Papas fritas medianas", "rapida", 328, 3.8, 45.3, 14.6, "u", "porción (117 g):1", "bk", "a", "Burger King"],
    ["bk-papas-grandes", "Papas fritas grandes", "rapida", 448, 5.2, 61.9, 20, "u", "porción (160 g):1", "bk", "a", "Burger King"],
    ["bk-aros", "Aros de cebolla", "rapida", 410, 4, 45, 24, "u", "porción:1", "bk", "a", "Burger King"],
    ["kfc-trutro-largo", "Presa de pollo: trutro largo", "rapida", 395, 28.6, 10.9, 26.5, "u", "unidad:1", "pollo frito kentucky receta original tuto", "a", "KFC"],
    ["kfc-trutro-corto", "Presa de pollo: trutro corto", "rapida", 179, 16.7, 4, 10.6, "u", "unidad:1", "pollo frito kentucky receta original tuto", "a", "KFC"],
    ["kfc-pechuga", "Presa de pollo: pechuga", "rapida", 444, 45.2, 11, 24.1, "u", "unidad:1", "pollo frito kentucky receta original", "a", "KFC"],
    ["kfc-ala", "Presa de pollo: ala", "rapida", 186, 14.2, 5.7, 11.8, "u", "unidad:1", "pollo frito kentucky receta original alita", "a", "KFC"],
    ["kfc-tiras", "Tiras de pechuga crujientes", "rapida", 129, 9.5, 6.4, 7.2, "u", "3 unidades:3;5 unidades:5;unidad:1", "pollo frito kentucky tenders strips", "a", "KFC"],
    ["kfc-popcorn", "Pop Corn de pollo", "rapida", 351, 17.7, 21.2, 21.7, "g", "porción:114;porción chica:80", "pollo frito kentucky pop corn", "a", "KFC"],
    ["taco-bell-crunchy", "Taco crujiente de carne", "rapida", 158, 6.1, 13.7, 8.8, "u", "unidad (69 g):1", "taco bell crunchy", "a", "Taco Bell"],
    ["taco-bell-soft", "Taco suave de carne", "rapida", 210, 9.4, 20.6, 9.9, "u", "unidad (102 g):1", "taco bell soft", "a", "Taco Bell"],
    ["taco-bell-burrito", "Burrito Supreme de carne", "rapida", 441, 16.9, 56.3, 16.4, "u", "unidad (241 g):1", "taco bell", "a", "Taco Bell"],
    ["papa-johns-queso", "Pizza familiar de queso", "rapida", 304, 13.5, 38.3, 10.8, "u", "trozo (117 g):1;2 trozos:2;3 trozos:3", "pizza papa johns", "a", "Papa John's"],
    ["papa-johns-pepperoni", "Pizza familiar de pepperoni", "rapida", 338, 14.7, 36.9, 14.6, "u", "trozo (123 g):1;2 trozos:2;3 trozos:3", "pizza papa johns", "a", "Papa John's"],
    ["papa-johns-works", "Pizza familiar con todo", "rapida", 367, 15.7, 40.8, 15.6, "u", "trozo (153 g):1;2 trozos:2;3 trozos:3", "pizza papa johns the works", "a", "Papa John's"],
    ["dominos-queso", "Pizza familiar de queso", "rapida", 278, 11.7, 35.9, 9.7, "u", "trozo (108 g):1;2 trozos:2;3 trozos:3", "pizza dominos", "a", "Domino's"],
    ["dominos-pepperoni", "Pizza familiar de pepperoni", "rapida", 308, 12.7, 36, 12.6, "u", "trozo (113 g):1;2 trozos:2;3 trozos:3", "pizza dominos", "a", "Domino's"],
    ["pizza-hut-queso", "Pizza mediana de queso", "rapida", 260, 11.5, 30, 10.5, "u", "trozo (96 g):1;2 trozos:2;3 trozos:3", "pizza hut", "a", "Pizza Hut"],
    ["pizza-hut-pepperoni", "Pizza mediana de pepperoni", "rapida", 269, 12.3, 30.3, 10.9, "u", "trozo (96 g):1;2 trozos:2;3 trozos:3", "pizza hut", "a", "Pizza Hut"],
    ["subway-pollo-teriyaki", "Sub 15 cm pollo teriyaki", "rapida", 370, 25, 57, 4.5, "u", "sub de 15 cm:1;sub de 30 cm:2", "sandwich", "a", "Subway"],
    ["subway-pavo", "Sub 15 cm pavo", "rapida", 280, 18, 46, 3.5, "u", "sub de 15 cm:1;sub de 30 cm:2", "sandwich pechuga", "a", "Subway"],
    ["subway-bmt", "Sub 15 cm Italian BMT", "rapida", 410, 20, 46, 16, "u", "sub de 15 cm:1;sub de 30 cm:2", "sandwich salame", "a", "Subway"],
    ["subway-atun", "Sub 15 cm atún", "rapida", 480, 20, 44, 25, "u", "sub de 15 cm:1;sub de 30 cm:2", "sandwich", "a", "Subway"],
    ["subway-carne-queso", "Sub 15 cm carne y queso", "rapida", 380, 26, 48, 10, "u", "sub de 15 cm:1;sub de 30 cm:2", "sandwich steak cheese", "a", "Subway"],
    ["subway-veggie", "Sub 15 cm vegetariano", "rapida", 230, 8, 44, 2.5, "u", "sub de 15 cm:1;sub de 30 cm:2", "sandwich veggie delite", "a", "Subway"],
    ["sbux-latte", "Caffè Latte grande", "rapida", 190, 13, 19, 7, "u", "vaso grande (473 ml):1", "cafe con leche", "a", "Starbucks"],
    ["sbux-capuchino", "Cappuccino grande", "rapida", 140, 9, 14, 5, "u", "vaso grande (473 ml):1", "cafe", "a", "Starbucks"],
    ["sbux-caramel-macchiato", "Caramel Macchiato grande", "rapida", 250, 10, 35, 7, "u", "vaso grande (473 ml):1", "cafe", "a", "Starbucks"],
    ["sbux-mocha", "Caffè Mocha grande con crema", "rapida", 370, 14, 43, 15, "u", "vaso grande (473 ml):1", "cafe chocolate", "a", "Starbucks"],
    ["sbux-frappuccino", "Frappuccino Caramel grande con crema", "rapida", 380, 4, 55, 16, "u", "vaso grande (473 ml):1", "cafe helado", "a", "Starbucks"]
  ];

  function parsePortions(txt) {
    return String(txt || '').split(';').filter(Boolean).map((p) => {
      const i = p.lastIndexOf(':');
      return { label: p.slice(0, i), g: Number(p.slice(i + 1)) };
    });
  }

  const BASE = ROWS.map(([slug, name, cat, kcal, p, c, f, unit, portions, alias, src, brand, group]) => ({
    id: `b:${slug}`,
    name,
    brand: brand || '',
    cat,
    kcal,
    p,
    c,
    f,
    unit,
    basis: unit === 'u' ? 1 : 100,
    portions: parsePortions(portions),
    alias: alias || '',
    source: src || '',
    group: group || brand || ''
  }));
  const byId = new Map(BASE.map((x) => [x.id, x]));
  const catName = new Map(CATEGORIES.map((c) => [c.id, c.name]));

  // --- Buscador ---

  const SKIP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'y', 'o', 'a', 'al', 'en', 'un', 'una', 'por', 'para']);
  const SOFT = new Set(['sin']);

  function fold(str) {
    return String(str ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  /** "huevos" y "huevo" son la misma palabra: se compara sin la terminación de plural. */
  function stem(w) {
    if (w.length > 5 && w.endsWith('es')) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith('s')) return w.slice(0, -1);
    return w;
  }

  // Formas distintas de escribir lo mismo (las etiquetas dicen "yoghurt")
  const SAME = { yoghurt: 'yogurt', yogur: 'yogurt', yoghourt: 'yogurt', yogourt: 'yogurt', sanguche: 'sandwich', sanduche: 'sandwich', catsup: 'ketchup', keke: 'queque', cheeseburguer: 'cheeseburger' };
  const words = (str) => fold(str).split(/[^a-z0-9%]+/).filter(Boolean).map((w) => SAME[w] || w);

  const indexCache = new WeakMap();
  function indexOf(food) {
    let ix = indexCache.get(food);
    if (!ix) {
      ix = { name: words(food.name), extra: words(`${food.brand || ''} ${food.alias || ''}`), cat: words(catName.get(food.cat) || '') };
      indexCache.set(food, ix);
    }
    return ix;
  }

  function matchIn(list, tok) {
    let best = 0;
    for (const w of list) {
      if (w === tok || stem(w) === tok) return 3;
      if (w.startsWith(tok)) best = Math.max(best, 2);
      else if (tok.length >= 4 && w.includes(tok)) best = Math.max(best, 1);
    }
    return best;
  }

  function scoreFood(food, tokens) {
    const ix = indexOf(food);
    let total = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const n = matchIn(ix.name, tok);
      const e = matchIn(ix.extra, tok);
      const c = matchIn(ix.cat, tok);
      const s = Math.max(n * 2, e * 1.5, c * 0.5);
      if (s === 0) {
        if (SOFT.has(tok)) continue;
        return 0;
      }
      total += s;
      if (i === 0 && n && stem(ix.name[0]).startsWith(tok)) total += 2;
    }
    return total;
  }

  /** Distancia de edición con letras cambiadas de lugar (pollo / plolo), con tope. */
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev2 = null;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let low = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v;
        low = Math.min(low, v);
      }
      if (low > max) return max + 1;
      prev2 = prev;
      prev = cur;
    }
    return prev[b.length];
  }

  /**
   * Cambia las palabras que no existen en la lista por la más parecida ("brocli" → "brocoli")
   * y descarta las que no se parecen a nada ("leche colun" → "leche").
   */
  function fixTypos(list, tokens) {
    const vocab = new Set();
    for (const f of list) {
      const ix = indexOf(f);
      ix.name.forEach((w) => vocab.add(stem(w)));
      ix.extra.forEach((w) => vocab.add(stem(w)));
    }
    let changed = false;
    let dropped = false;
    const fixed = tokens.map((tok) => {
      if (tok.length < 3 || SOFT.has(tok)) return tok;
      let best = null;
      const max = tok.length >= 7 ? 2 : 1;
      for (const w of vocab) {
        if (w.startsWith(tok)) return tok;
        const d = distance(tok, w, max);
        if (d <= max && (!best || d < best.d)) best = { w, d };
      }
      changed = true;
      if (!best) dropped = true;
      return best ? best.w : null;
    }).filter(Boolean);
    return changed && fixed.length ? { tokens: fixed, dropped } : null;
  }

  function tokenize(query) {
    const all = words(query).map(stem);
    const main = all.filter((w) => !SKIP.has(w));
    return main.length ? main : all;
  }

  /** Lo que calza con la mayor cantidad de palabras, al menos la mitad ("whopper doble con tocino"). */
  function partialHits(list, tokens, boost) {
    if (tokens.length < 2) return [];
    let most = Math.ceil(tokens.length / 2);
    let out = [];
    list.forEach((food, i) => {
      let n = 0;
      let s = 0;
      tokens.forEach((tok, k) => {
        const one = SOFT.has(tok) ? 0 : scoreFood(food, [tok]);
        if (one > 1.5) { n++; s += k === 0 ? one + 3 : one; }
      });
      if (n < most) return;
      if (n > most) { most = n; out = []; }
      out.push({ food, i, s: s + boost(food) });
    });
    return out.sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.food);
  }

  /**
   * Busca en `list`. boost(food) suma puntos a lo que más usas; a igual puntaje manda el
   * orden de la lista, que va de lo más común a lo menos común.
   * Si nada calza, corrige errores de tipeo y, si aun así no hay, muestra lo más parecido:
   * en ese caso el resultado lleva `loose = true`.
   */
  function search(list, query, boost = () => 0) {
    const run = (tokens) => list
      .map((food, i) => ({ food, i, s: scoreFood(food, tokens) }))
      .filter((x) => x.s > 0)
      .map((x) => ({ food: x.food, i: x.i, s: x.s + boost(x.food) }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((x) => x.food);
    const tokens = tokenize(query);
    if (!tokens.length) return [];
    const hits = run(tokens);
    if (hits.length) return hits;
    const fixed = fixTypos(list, tokens);
    const again = fixed ? run(fixed.tokens) : [];
    const out = again.length ? again : partialHits(list, fixed ? fixed.tokens : tokens, boost);
    out.loose = !again.length || fixed.dropped;
    return out;
  }

  global.WTFoods = { CATEGORIES, BASE, find: (id) => byId.get(id) || null, categoryName: (id) => catName.get(id) || '', search, fold };
})(window);
