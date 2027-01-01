# Workout Tracker APK (Offline + Parches vía GitHub Releases)

App móvil offline (HTML/CSS/JS + Capacitor), sin dependencias externas y con compilación automática de APK en GitHub Actions.

## Funciones incluidas (paridad completa + correcciones)
- Registro de series (`fecha`, `ejercicio`, `peso`, `reps`) con normalización Title Case.
- `➕ Agregar nuevo` y `🗑️ Eliminar un ejercicio` (con purga total de historial).
- **Análisis de Progreso**: selector ordenado alfabéticamente, gráfico Canvas interactivo offline (`Peso máx./día`, `1RM máx./día`, `Todas las series`), tooltip táctil e indicador de **1RM Estimado Actual** (Brzycki, calculado solo con series de 1 a 12 reps; sobre eso la fórmula se dispara y no se usa para 1RM ni PRs). Se pueden registrar series de hasta 200 reps.
- **Modificar Historial**: tabla editable con añadir/eliminar filas y validación antes de guardar.
- **Exportar CSV para Excel** (`;`, coma decimal, UTF-8 BOM) y **respaldo JSON**. En el APK el archivo se escribe con `@capacitor/filesystem` y se abre el menú de compartir de Android con `@capacitor/share` (el WebView no tiene `navigator.share`). Perfil muestra cuándo fue el último respaldo y avisa si pasaron más de 14 días.
- **Importar CSV/JSON**: acepta `;` o `,`, decimales con punto o coma y fechas `AAAA-MM-DD`, `DD/MM/AAAA`, `DD-MM-AA` o ISO con hora. Avisa cuántas filas no se importarán y por qué. Al "Agregar" un respaldo JSON, las series que ya existen (mismo id) no se duplican.
- **Copia automática**: antes de reemplazar el historial, importar, guardar la tabla, renombrar o eliminar un ejercicio se guarda una copia que se puede restaurar desde Perfil, en Respaldo.
- **Buscador de parches dentro de la app**: consulta la última release en tu repo de GitHub y te muestra la descarga del APK nuevo.

## Novedades de la v3.27.0

- **Salud:** lo que está vacío dice para qué sirve y se anota siempre con el mismo botón.
- **Recién instalada:** Progreso e Historial llevan a anotar, y los datos para ver tu rango quedan a la vista.
- **Textos:** los ejercicios se leen "Remo con barra" y las fechas "27 dic". Lo guardado no cambia.
- **Perfil:** ya no aparece el campo del repositorio de GitHub; actualizar funciona igual.

## Novedades de la v3.26.0

- **Menús más simples:** abajo van Comida, Entrenar, Salud, Progreso y Coach. Progreso tiene una sola fila: Músculos, Tendones, Ejercicios, Comida y Salud.
- **Comida:** el + y los tres puntos van en el título de cada comida, y las vacías ocupan una sola franja.
- **Entrenando:** las series van primero; los músculos y el video, debajo. Tu nota fija se ve arriba.
- **Otro entrenamiento:** cada opción dice qué es. "Crear rutina" va aparte.
- **Perfil:** ordenado por temas.
- **Letra grande:** con la letra agrandada en el teléfono, los textos ya no se montan ni se cortan.

## Novedades de la v3.25.0

- **Menú de cada comida:** los tres puntos abren Copiar, Pegar, Repetir comida y Vaciar. Copias una comida a otra o a otro día, o eliges una de los últimos 60 días para repetirla. Pegar, repetir y vaciar se pueden deshacer.
- **Agua:** un bloque nuevo bajo las comidas para sumar o quitar vasos de 250 ml. Sin meta ni racha, y va en el respaldo.
- **Ayuno:** ahora va en la esquina de arriba, al lado de las calorías.

## Novedades de la v3.24.0

- **Fibra:** la del día va bajo los macros, y también sale en cada alimento, en Progreso y al crear uno tuyo. Si a un alimento le falta el dato, la app lo avisa y no lo cuenta como cero. En los platos preparados es aproximada.
- **Crudo o cocido:** en arroz, fideos, legumbres, carnes y pescados eliges cómo lo pesaste y la app convierte los gramos.
- **Comidas con lo que tienes:** mándale al Coach fotos de tu refrigerador y despensa, hasta 5 por mensaje, y te propone comidas con su preparación. Cada foto gasta un uso.
- **Nota fija por ejercicio:** aparece cada vez que lo haces.
- **Recuperación:** en Progreso, Músculos, Listos muestra qué músculos ya descansaron, estimado según tus series.
- **Tendones en Progreso:** sus ejercicios en segundos, con rango, gráfico y molestia.

## Novedades de la v3.23.3

- **Músculos de cada ejercicio:** en Progreso, Ejercicios, se ve de cerca solo la zona que trabaja, igual que en el entrenamiento. Si los principales no caben en una vista, salen dos.

## Novedades de la v3.23.2

- **Código:** una fila en Perfil, para quien recibió uno.
- **Usos de la IA:** el contador muestra los que tiene cada persona.

## Novedades de la v3.23.1

- **El Coach calcula lo que comiste:** mándale una foto o cuéntaselo, aunque sea con "un puñado" o "un par". Muestra calorías, macros y gramos de lo que dijiste, para ajustar o agregar a Comida con un toque.
- **Pesos conocidos:** si dices dos aceitunas, un puñado de maní o medio plato de cazuela, los gramos salen del catálogo y no de la IA. También entiende "ayer" y en qué comida fue.
- **Si corriges algo,** la cuenta nueva reemplaza a la anterior y no se suma dos veces.

## Novedades de la v3.23.0

- **Salud más completa:** bloque Tu cuerpo, con músculo, grasa, masa magra, agua, cintura, IMC, FFMI y metabolismo. Y del reloj, lo que mida: pulso por hora, oxígeno, temperatura de la piel, energía, presión y movimiento.
- **Mi equipo:** cada máquina por separado, 9 de cardio y 17 de fuerza, o "Tengo todas". Al elegir ejercicio puedes ver solo los de una máquina.
- **Cardio:** se anota en minutos y, si quieres, kilómetros: suelto, en la sesión o en la rutina. Cuenta para tu semana y tu racha.
- **Splits con sus días:** Full Body 2 o 3, Push Pull Legs 3 o 6, Upper Lower 4 y Bro Split 5. Tu semana los sigue al cambiar, sin cortar la racha, y la bienvenida destaca los que calzan con tus días.
- **Peso meta:** explica por qué sugiere ese número y lo vuelve a proponer si corriges tu peso.
- **Cámara en el Coach y en la foto del plato:** el icono abre la cámara directo, y desde ahí mismo entras a la galería. En la tabla nutricional y el código de barras, "Sacar foto" ahora sí abre la cámara del teléfono.
- **Botones más grandes:** filtros, cerrar, agregar, pesos, repeticiones y descanso miden 44 px o más.
- **Pestañas con memoria:** al volver a una, sigue donde la dejaste. Tocar la pestaña actual sube al inicio.

## Novedades de la v3.22.2

- **Músculos de cada ejercicio:** en Progreso, Ejercicios, la figura marca en rojo los que trabaja, con sus nombres: principales y secundarios. En los de tendones, sus tendones.
- **Durante el entrenamiento:** salen todos los músculos del ejercicio, no solo dos, y la figura marca también los secundarios de esa zona.
- **Figura gris:** la de "Por músculos" y "Por tendones" ya no va en rojo sobre rojo.

## Novedades de la v3.22.0

- **Salud con color:** violeta para el sueño, turquesa para los pasos y coral para el peso, también en Progreso.
- **Más ordenada:** el sueño va arriba con sus etapas en la misma barra; después pasos y peso, y al final tu semana.
- **Títulos claros:** Sueño, Pasos, Peso y Tu semana, grandes y con su icono.
- **Pasos y Peso:** muestran tus últimos 7 días y lo que llevas de tu meta.

## Novedades de la v3.21.0

- **Cambio de pestañas:** cada pantalla entra desde el lado de su pestaña y la marca de abajo se desliza.
- **Comida:** lo que anotas entra en su comida y el total avanza desde donde estaba.
- **Salud y Progreso:** las barras crecen y el emblema salta al abrir un músculo.
- **Coach y Perfil:** los mensajes entran de a uno y las opciones se despliegan.
- **Arreglo:** si un total cambiaba justo al entrar a Comida, podía quedar escrito el número anterior.

## Novedades de la v3.20.0

- **Subir de rango se celebra:** al terminar el entrenamiento, tu emblema se rompe y cae el nuevo. Dura unos 3 segundos y se salta con un toque.
- **Al marcar una serie,** el visto salta; si es récord o un músculo sube de rango, sale un aviso corto que no tapa los botones.
- **El resumen** dice qué subió de rango y si completaste tu semana.
- Con "reducir movimiento" activado en el teléfono no hay animaciones.

## Novedades de la v3.19.1

- **Todas las máquinas de un gimnasio comercial:** 26 ejercicios más (419 en total), comparados con las líneas de Life Fitness, Hammer Strength, Technogym y parte de Matrix. Entre ellos, dominadas y fondos asistidos, press declinado, remo bajo, prensa horizontal y más de Smith y polea.
- **Dominadas y fondos asistidos:** anotas los kilos de ayuda y la app te dice cuándo bajarla.
- **El buscador entiende nombres de gimnasio,** como fly, pec deck, leg press o lat pulldown.
- **Si buscas algo de un equipo sin marcar,** te lo muestra y lo sumas ahí mismo.

## Novedades de la v3.19.0

- **Salud, una pestaña nueva:** cuánto dormiste anoche contra lo recomendado para tu edad, tus pasos y tu peso de hoy, las etapas del sueño y tus últimos 7 días.
- **Sueño:** llega solo desde Samsung Health por Health Connect (hay que dar ese permiso una vez), o lo anotas a mano. Lo que anotas a mano manda.
- **Progreso, en tres:** Entrenamiento (Músculos y Ejercicios), Comida y Salud. Comida es nuevo: tus promedios de 7, 30 y 90 días. Salud tiene lo que había en Peso, más el sueño por semana.
- **Perfil** ahora se abre con el ícono de arriba a la derecha.

## Novedades de la v3.18.3

- **393 ejercicios** (antes 226): máquinas, máquina Smith, barra Z, barra hexagonal, paralelas, anillas, rueda abdominal, cajón, balón medicinal, saco, trineo, voltear neumático, cuerdas de batalla y cuerda para trepar. Todos con rango y video de la técnica.
- **Equipo nuevo por grupos,** en Perfil y en la bienvenida. Lo que ya elegiste no cambia: marca lo nuevo que uses y aparecen sus ejercicios.
- **Espalda baja en Tendones:** ya estaba en la figura y ahora se entrena. Son 154 ejercicios para 19 tendones.
- **20 suplementos** de MuscleTech, Mutant, Nutrex y Optimum Nutrition, por nombre o código de barras.

## Novedades de la v3.18.2

- **Comida más compacta:** proteínas, carbohidratos y grasas van en una fila, y tus comidas se ven al entrar.
- **Entrenamiento abierto:** si cambias de pestaña, una franja roja te muestra el tiempo y las series, y te devuelve a él.
- **Serie suelta:** usa la misma flecha de volver que las otras pantallas, y al cambiar de pestaña Entrenar vuelve a tu rutina.

## Novedades de la v3.18.1

- **Contador de usos de la IA:** el Coach y la foto del plato muestran cuántos de los 10 usos del día te quedan. Lo que falla no descuenta, y en cero dice a qué hora vuelve.

## Novedades de la v3.18.0

- **Coach:** una pestaña nueva con IA que mira tus rutinas, tus series y tu equipo, y propone cambios que aceptas o no. También ve fotos.
- **Foto del plato:** en Agregar de cada comida, propone alimentos y gramos para ajustar antes de guardar. Es una estimación: en 8 platos pesados falló cerca de un 30 % por alimento.
- **La IA está en prueba.** Sin registrarse: funciona al descargar, con 10 usos al día por persona. Es solo para mayores de 18, y avisa qué recibe Google antes de empezar.
- **Ya no está el botón +:** comida y escáner van en Agregar, el peso en Progreso y la serie suelta en Entrenar.

## Novedades de la v3.17.1

- **La animación entre músculos y tendones ahora va fluida**, en Progreso y en Entrenar.
- **Al cambiar no se mueve nada:** solo cambian la figura y los textos.
- **Progreso, Tendones:** muestra tu rango, tus puntos y la escalera como en Músculos. Sin datos dice "Sin rango" y parte en 0.
- Tocar un tendón en la figura abre su ficha.

## Novedades de la v3.17.0

- **Tendones:** un personaje nuevo, en hombre y mujer. El botón "Tendones" de Progreso y Entrenar cambia los músculos por los tendones con una animación.
- **Tres días de tendones** (Piernas, Brazos y Tobillos), según tu equipo. Con "Cambiar split" eliges entre cuatro ya hechos (Por zonas, Todo en un día, Corto, y Lento y pesado) o haces el tuyo, sin mover el turno de tus rutinas.
- **Otro entrenamiento** también sirve para tendones: Por tendones, Libre, Serie suelta y Nueva rutina.
- **144 ejercicios para 18 tendones,** con cómo se hacen y para qué sirven. Un cronómetro cuenta y anota los segundos.
- **Rango por tendón:** se compara con estudios donde hay datos y, donde no, sube con tu avance. Cada rango dice de dónde sale. Mide fuerza y aguante, no la salud del tendón.
- **Banda elástica** como un equipo más.

## Novedades de la v3.16.0

- **Entrenar, debajo del carrusel:** "Por músculos", "Libre", "Serie suelta" y "Nueva rutina" ahora son franjas grandes, con el mismo estilo de tus rutinas.
- **Tu semana** dice de frente cuántos días faltan, con los siete días a lo ancho: rojo es entrenado, blanco es hoy y pasa a dorado al cumplirla.

## Novedades de la v3.15.2

- **Conectar salud** en Perfil: un interruptor por conexión, Health Connect y Samsung Health (este último, solo con la app acompañante). Al apagar uno, la app deja de leer esos datos y lo que ya entró se queda.

## Novedades de la v3.15.1

- **Cada macro con su rango:** proteínas, carbohidratos y grasas muestran de cuánto a cuánto conviene. Al bajar de peso, la proteína se calcula con el peso meta.
- **Aviso si comes muy poco varios días:** solo cuando se repite 3 veces en una semana, y se puede cerrar.
- **Fitia** tiene su propia fila en Perfil.

## Novedades de la v3.15.0

- **Bienvenida:** al instalar, la app pregunta tus datos, qué buscas, cómo es tu semana y qué equipo tienes, y con eso arma tu rutina y tus calorías. Todo se puede saltar, y repetir desde Perfil.
- **Rutinas según tu equipo:** cada split cambia los ejercicios que no puedes hacer por otros parecidos.
- **Pesa rusa (kettlebell)** como equipo aparte, con 22 ejercicios: swing, goblet, clean, snatch, levantamiento turco y más.
- **Barra de dominadas** como equipo aparte. A quien ya usaba la app le pregunta su equipo una vez, sin tocar sus rutinas.
- **Edad** en vez de año de nacimiento, y opciones más claras para describir tu día.

## Novedades de la v3.14.0

- **Ver cómo se hace:** en cada ejercicio de la sesión, un botón abre en YouTube su video corto de MuscleWiki (97 ejercicios lo tienen directo); si no hay, lo busca.
- **7 ejercicios de antebrazo:** extensión, giro y curl de muñeca, curl inverso con mancuernas y colgarse con toalla.
- **6 ejercicios más:** rotación externa de hombro (mancuerna y polea), curl predicador, sentadilla búlgara con barra y abdominal completo (sin peso y con mancuerna).
- **Entrenar se ve igual con cualquier split:** misma figura, misma franja y el botón de ejercicios en el mismo lugar.

## Novedades de la v3.13.0

- **Pasarse desde Fitia:** con una captura del resumen del día, la app llena sus calorías y macros. Viene apagado; se enciende en Perfil, Respaldo. La captura se lee en el teléfono y no se guarda.

## Novedades de la v3.12.0

- **7.721 productos envasados de Chile** ya cargados, con su marca: se buscan sin internet y también los reconoce el escáner.
- **361 comidas más:** platos con acompañamiento, sándwiches, pastas, bowls y comida de otros países.
- Al buscar una marca salen primero sus productos; al buscar algo general, lo genérico.

Los productos son de [Open Food Facts](https://world.openfoodfacts.org) (© sus colaboradores), con licencia [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). `www/productos.js` se comparte con esa misma licencia.

## Novedades de la v3.11.0

- **Comida, Músculos y Peso más fáciles de leer:** un número grande arriba, barras de celdas y cada dato en su placa.
- **Ver progreso de:** tus ejercicios en una línea con su rango, con filtro por músculo y orden por mejor rango.
- **Entrenar:** la figura más grande y un botón para ver los ejercicios.
- **Calentamiento** opcional en cada ejercicio. No cuenta como serie, ni para récords ni para el rango.
- **Descanso entre ejercicios**, aparte del descanso entre series (3 minutos, se cambia al tocarlo).
- **Tu meta** muestra cuándo empezaste y con cuánto peso.
- **Proteínas, carbohidratos y grasas** con su nombre completo.
- **Cantidad de un alimento:** −5 y +5 siempre a la vista; con una porción elegida pasan a gramos.

## Novedades de la v3.10.0

- **Músculo directo de Samsung Health**, junto con el peso y la grasa, si está instalada la app acompañante. Sin ella todo sigue igual: Health Connect y el músculo a mano.

## Novedades de la v3.9.0

- **Comida en bloques:** cada comida muestra sus calorías, sus macros y sus alimentos. Tocar un alimento lo abre; ⋯ tiene lo demás.
- **Resumen nuevo:** lo que llevas de tu meta, con una zona ideal de 10 % alrededor. Al bajar, queda fijo arriba.
- **Prote, Carbs y Grasas** tienen su propio color.
- **Peso en bloques:** tu % de músculo al frente, con grasa, masa magra y FFMI, tu meta y tus pasos.
- **Cantidad de un alimento:** el número propuesto va en gris, se puede escribir encima, y hay botones para sumar de a 1 y de a 5.
- **Samsung Health:** la app lee tu peso, tu % de grasa y tus pasos por Health Connect (Perfil, Samsung Health; Android 14 o superior). Los pasos se ven en Progreso, Peso.

## Novedades de la v3.8.0

- **Emblemas nuevos para los 8 rangos:** cada uno tiene el suyo, con una barra que carga más discos y alas que crecen, desde Hierro hasta Leyenda. Novato ahora se llama **Hierro** y Depredador, **Leyenda**; lo que hay que levantar no cambia.
- **Serratos y Abductores** son músculos propios: se encienden solos en la figura, tienen su rango y cuentan sus series de la semana (ahora son 19 músculos).
- **9 ejercicios nuevos** con peso corporal, mancuernas, banco y polea: flexión, plancha y press escapular (mancuernas y polea) para serratos; abducción acostado y con mancuerna, almeja y plancha lateral con pierna arriba para abductores; y plancha Copenhagen para aductores.

## Novedades de la v3.7.0

- **Personaje redibujado**: el mismo cuerpo afilado de siempre, con más definición. Hombros con contorno propio, trapecio en dos mitades que se une a la cabeza en V, abdomen de seis bloques, serratos, antebrazos, bíceps y gemelos nuevos, y codos y pies con forma.
- **Más músculos a la vista**: de frente ahora también se ven los gemelos, el dorsal y el costado de la cadera (glúteo medio).
- **Personaje mujer**: mismo estilo y mismos músculos, con cuerpo propio. La app muestra el hombre o la mujer según el sexo del perfil.
- **Logo actualizado** con el personaje nuevo.
- El formulario corto de los rangos ya no puede devolver el sexo anterior si lo cambias después en Mis datos.
- Los dibujos chicos de cada músculo usan la figura nueva; los del torso incluyen los hombros.

## Novedades de la v3.6.0

- **Gráficos nuevos:** kilos a la izquierda, el día de cada sesión abajo y el valor sobre los puntos. Muestran la meta del próximo rango.
- **Ejercicios reordenado:** peso máximo y próxima vez juntos arriba, después el rango y el gráfico; el 1RM y las series, al final.
- **Peso:** avance hacia la meta, masa magra y grasa en barras, y la proyección por meses.
- **Rango:** "Lo que te frena" muestra el músculo, el rango que sigue y cuánto falta.
- **Perfil** parte con tu carta: rango, puntos, racha, entrenos y kilos levantados. La meta de calorías pasó a la lista.

## Novedades de la v3.5.0

- **Foto de la tabla nutricional:** en "Crear alimento", una foto llena calorías, proteínas, carbohidratos, grasas y porción. Se lee dentro del teléfono y solo se llena lo que se confirma.
- **El escáner enfoca mejor:** toca para enfocar, enfoque automático cada 3 segundos, más acercamiento y, si no hay caso, una foto del código.
- **El lastre cuenta en las flexiones** para el rango.
- Quien instala por primera vez parte sin la serie de ejemplo.

## Novedades de la v3.4.0

- **Versión web para iPhone:** el mismo código, publicado en `https://philippeadduard.github.io/workout-tracker/`. Se abre en Safari y se agrega al inicio (Compartir → Agregar a inicio). Funciona sin internet y se actualiza sola.
- En la web no hay vibración ni avisos de ayuno: iPhone no los permite así. Los datos quedan en cada teléfono; para pasarlos, usa el respaldo de Perfil.

## Novedades de la v3.3.6

- **Respaldos a prueba de fallas:** uno dañado ya no puede dejar Entrenar ni Historial sin abrir.
- **La copia automática también guarda** tus rutinas, ejercicios propios, peso corporal y ajustes cuando reemplazas todo con un respaldo.
- **Más segura:** solo corre el código de la app y solo se conecta a GitHub y Open Food Facts.
- **Menos batería:** la pantalla queda encendida solo mientras entrenas.
- Músculos abre más rápido con mucho historial.

## Novedades de la v3.3.5

- **Cambiar de rutina sin tirones:** las franjas se dibujan una vez y solo se mueven.
- **Empezar va pegado a la barra de abajo** y ya no tapa la lista. En pantallas chicas la figura se achica para que todo quepa.

## Novedades de la v3.3.4

- **Progreso cabe en una pantalla:** puntaje, figura, barra y los 8 rangos se ven sin bajar. Rango, 7 días y 30 días ahora están en un menú junto al título.
- **7 y 30 días rediseñados:** total de series, cuántos músculos llegaron a la meta y la lista de menos a más. El rojo es solo para los que llegaron.
- **Meta de 4 series al fallo por músculo a la semana** (antes 10), acorde a rutinas de pocas series.
- El botón Empezar ya no parpadea al cambiar de rutina.

## Novedades de la v3.3.3

- **Metas de rango para las reps que elijas** (8 si no cambias nada), en todos los músculos y en Progreso. Novato aparece al final de la lista.
- **Deslizar rutinas sin cuadros negros:** las de al lado ya están dibujadas antes de moverse.
- El puntaje y la barra del rango se ven sin bajar la pantalla.

## Novedades de la v3.3.2

- **Logo nuevo:** la figura de la app dentro del hexágono de rangos. Está en el ícono del celular (también en el temático de Android), en la pantalla de carga y en la web.
- **Avisa si hay versión nueva:** la app lo revisa sola al abrirla. El ícono de Perfil se enciende en rojo y arriba sale el botón para descargarla.
- El respaldo pendiente ya no pone un punto amarillo: se ve en Perfil, Respaldo.

## Novedades de la v3.3.1

- **Editar series desde Progreso:** debajo de "Series", toca Editar y corrige el peso o las reps ahí mismo. Se guarda solo, con opción de deshacer, y el rango se recalcula.

## Novedades de la v3.3.0

- **Cambiar split** a la vista en Entrenar, y **Haz tu split**: eliges los días y qué entrenas en cada uno, y los ejercicios se ponen según tu equipo.
- **Rutinas que se deslizan:** con el dedo o tocando la franja, en un solo movimiento. Rojo arriba, figura sobre oscuro y ejercicios más grandes.
- **Más color:** Comida en verde, el ejercicio elegido en rojo en Progreso e íconos con color en Perfil.
- **Animaciones cortas:** los números suben, las barras se llenan y el gráfico se dibuja. Ninguna si el teléfono pide menos movimiento.
- La cámara ya no muestra el ícono de reproducir al abrirse.
- "Próxima vez" ya no pide más reps que el tope.

## Novedades de la v3.2.0

- **Qué músculo trabajas:** cada ejercicio de la sesión muestra el brazo, la pierna o el torso con el músculo principal en rojo.
- **Cuándo subir de peso:** al abrir el ejercicio ves por qué toca subir o qué te falta, al terminarlo qué toca la próxima vez, y en Progreso, Ejercicios sale "Próxima vez".

## Novedades de la v3.1.0

- **Polea:** 35 ejercicios nuevos, 182 en total. Se apaga en Perfil, Mi equipo.
- **Todos los ejercicios suman a tu rango:** 39 tablas nuevas de Strength Level. Los que no tienen tabla usan la de uno parecido y dicen "aprox.". Oblicuos y aductores ahora tienen rango.
- Las rutinas no cambian.

## Novedades de la v3.0.0

- **Diseño nuevo:** fondo casi negro, franjas inclinadas y casi sin cajas. Rojo para entrenar y las acciones, dorado para los logros, verde para la comida; los rangos conservan sus colores.
- **Comida y ejercicio por separado:** la pestaña Hoy ahora es Comida (calorías, macros, comidas y ayuno) y todo el ejercicio está en Entrenar. Las rachas también van aparte.
- **¿Cómo entrenas?:** la primera vez se elige Full Body, Upper Lower, Push Pull Legs, Bro Split o armar la propia, con la figura de lo que entrena cada día. Después está en Nueva rutina.
- **Entrenar:** la rutina que toca va grande, con su figura y los pesos de hoy; las demás son franjas que se tocan.
- **Sesión:** solo queda abierto el ejercicio que haces; al terminarlo se abre el siguiente.
- **Progreso:** tu rango detrás de la figura y tus músculos del más fuerte al más débil.

## Novedades de la v2.7.2

- **Gemelos:** todas sus variantes suman al rango (mancuernas, a una pierna, sentado, TRX y sin peso).
- **Trapecio y romboides:** los remos y los encogimientos con barra ahora suman.
- **Series largas:** las de más de 12 reps no contaban para el rango; ahora cuentan como de 12.
- **Macros:** carbohidratos y grasas con su propia barra en Hoy, y también en tu meta y en el promedio de la semana.
- **Push completo:** press inclinado, aperturas con mancuernas y extensión de tríceps también suman.

## Novedades de la v2.7.1

- **38 ejercicios nuevos**, 147 en total: dominadas y colgado de la barra, más flexiones, pierna sin peso, mancuernas y abdominales. Las dominadas cuentan como peso corporal; en kilos va solo el lastre.
- **Rangos:** 13 ejercicios más suman a tu rango, con tablas por peso y sexo. Dominadas, flexiones, sentadilla libre, pistol y piernas colgado se miden en repeticiones, y abdominales ahora tiene rango.
- **Buscador:** encuentra por palabras sueltas y por equipo, aunque escribas en plural.

## Novedades de la v2.7.0

- **Cuándo subir de peso:** cada ejercicio de la sesión muestra en una franja lo que toca hoy, la meta y el descanso. Si la vez pasada llegaste al tope de reps sin bajar del mínimo en las demás series, dice "Sube a" con el peso nuevo; si no, qué buscar.
- **Nota del entrenamiento:** una por día, al final de la sesión. Se ve y se edita en Historial, y va en el respaldo.
- **Historial por semanas:** cada semana es un calendario de lunes a domingo con el color de la rutina; tocar un día lo abre ahí mismo.
- **Elige tus ejercicios:** fichas de a dos con lo que hiciste la última vez, y "Crear ejercicio" arriba de todo.

## Novedades de la v2.6.0

Más color y profundidad, con la misma distribución.

- **Emblemas:** cada cosa tiene su hexágono de color, como las insignias de rango. Las comidas siguen el cielo del día: ámbar al desayuno, naranja al almuerzo, rosa a la once y verde para las colaciones; el ayuno va en violeta y los entrenos en el color de su grupo muscular.
- **Una luz por pestaña:** ámbar en Hoy, roja en Entrenar, celeste en Progreso y violeta en Perfil.
- **Tarjetas con profundidad:** canto iluminado que sigue las esquinas cortadas, luz de su color y barras de energía por tramos.
- **Progreso:** la figura queda sobre una plataforma de luz del color de tu rango y los gráficos dejan el blanco sobre negro.
- **Entrenar e Historial:** cada día entrenado lleva el color de la rutina que hiciste, así se ve de un vistazo qué tocó.

## Novedades de la v2.5.0

La app se reordenó por completo. No se quitó ninguna función.

- **Hoy** (pantalla de inicio): lo que te queda de calorías y proteína, las cuatro comidas, el ayuno y el entreno que toca, sin bajar. Cada comida es una fila: + agrega, ↻ repite la anterior y tocarla abre su detalle. La tira de días se desliza hacia semanas anteriores y el título abre el calendario.
- **Entrenar**: la semana, la rutina que toca y las demás en filas, sin repetir. Abajo quedan las últimas sesiones cerradas; al tocar una se abre en el historial, que ahora muestra los días plegados.
- **Botón + al centro**: comida, escáner, peso o serie suelta desde cualquier pantalla.
- **Progreso**: una sola figura que cambia entre tu rango y lo trabajado en 7 o 30 días, con la escalera de rangos y los tres músculos que más te frenan; tus ejercicios; y tu peso con la proyección hacia la meta.
- **Perfil**: meta, datos, semana, equipo, ejercicios, ayuno, respaldo y ajustes, cada uno en su fila. Reemplaza a Cuerpo, al engranaje y al botón del sol.
- **Meta**: las calorías y la proteína quedan fijas arriba mientras la editas, y el botón de guardar, abajo. Al llegar a tu peso meta pasa sola a las calorías para mantenerte.
- La primera vez que se abre tras actualizar, un aviso dice dónde quedó cada cosa.
- Al escribir, la barra de abajo se esconde y deja más espacio sobre el teclado.
- Si registras dos pesos el mismo día, manda el último. Los textos ya no quedan pegados al borde de las tarjetas.

## Novedades de la v2.4.2

- **Calorías que bajan contigo**: la meta muestra una tabla con las calorías y la proteína que tocan en cada etapa y, al llegar, las de mantención.
- **Aviso de ajuste**: al registrar un peso que cambia tu meta, el diario dice de cuánto a cuánto pasó.
- Con % de grasa, el gasto se ajusta desde el peso que tenías al medirlo, así la meta real calza con la proyección.

## Novedades de la v2.4.1

- **Agregar comida**: las 15 categorías van en bloques con su cantidad; atrás vuelve de una categoría a la lista. "Lo más común" queda más corto.
- **Meta al instante**: al cambiar peso, grasa, estatura, actividad o entrenos se recalculan calorías, macros y proyección, y se guardan juntos.
- **Proyección por semanas**: el eje de abajo muestra las semanas desde hoy, con un punto por semana.

## Novedades de la v2.4.0

- **Meta con todo lo que influye**: sexo, edad, estatura, peso, % de grasa (opcional), cómo es tu día y cuántos días y minutos entrenas. Usa Mifflin-St Jeor, o Katch-McArdle si hay % de grasa, y suma el entreno aparte. También reparte carbohidratos y grasas.
- **Agresividad y proyección de peso**: un slider fija el ritmo (hasta 1 % del peso por semana al bajar y 0,5 % al subir) y un gráfico muestra tu peso real y cuándo llegarías a tu peso meta, recalculando el gasto semana a semana. La meta no baja del gasto en reposo ni de 1.500 kcal (hombres) o 1.200 (mujeres), el peso meta no baja de un IMC de 18,5 y no hay déficit para menores de 18.
- **Ayuno a tu medida**: de 8 a 16 horas en pasos de media hora, con hora de inicio y de término, recordatorio diario para empezar, y ayunos del historial que se pueden corregir o agregar a mano.
- **Rachas por semanas**: de registro y de proteína, con los días por semana que elijas.
- **1.288 alimentos sin conexión** (antes 460): más cortes, pescados, quesos, frutas, verduras, harinas, salsas, bebidas y tragos, unos 280 platos calculados por receta, y Wendy's, Popeyes y Little Caesars.

## Novedades de la v2.3.0

- **Escáner de código de barras**: botón rojo en Comida y dentro del buscador. Lee el código con la cámara (sin internet) y trae el producto de [Open Food Facts](https://world.openfoodfacts.org). Lo que usas queda guardado y la próxima vez se reconoce sin conexión. Si el producto no existe o le falta la tabla, se abre el formulario para copiarla de la etiqueta una sola vez. También se puede escribir el número a mano y prender la linterna.
- **Buscar en internet**: si algo no está en la app, el buscador ofrece buscar productos envasados por nombre, primero los que se venden en Chile.
- **Comida rápida y platos chilenos precargados** (460 alimentos en total): McDonald's, Burger King (Whopper, Stacker), KFC, Taco Bell, Papa John's, Domino's, Pizza Hut, Subway y Starbucks; completos, sándwiches, cazuela, pastel de choclo, porotos con riendas, empanadas, sushi y más. Casi todos los de McDonald's son los que publica McDonald's Chile. Burger King y el resto no tienen tabla para Chile: el valor es de la guía de otro país o estimado y dice «aprox.», igual que los platos caseros, calculados con una receta típica.
- **Listas por secciones**: cada categoría viene separada por tipo (Pollo y pavo, Vacuno, Cecinas…) y la comida rápida por marca. Platos preparados y Comida rápida son los primeros filtros.
- **Buscador más flexible**: entiende «yoghurt», «sanguche» o «mcdonals», y si no tiene lo que escribes muestra lo más parecido.
- El selector de hora del ayuno usa los colores de la app.

## Novedades de la v2.2.0

- **Comida**: pestaña nueva con el diario del día por comidas (Desayuno, Almuerzo, Once o cena, Colaciones), calorías y proteína a la par, y el promedio de la semana.
  - Buscador sin conexión con más de 300 alimentos en español de acá (marraqueta, palta, quesillo, trutro…), que entiende plurales y errores de tipeo. Valores de la tabla del USDA; los que dicen «aprox.» salen de una receta típica.
  - Un toque en + agrega la cantidad que usaste la última vez; otro toque en el alimento abre porciones, gramos y comida.
  - Alimentos propios con los datos de la etiqueta (por 100 g, por 100 ml o por porción), favoritos, repetir una comida de ayer y guardar una comida entera como plato.
  - Meta de calorías y proteína según tu peso, estatura, edad y actividad (Mifflin-St Jeor). Se actualiza cuando registras tu peso. No calcula déficit para menores de 18 ni bajo un peso saludable, y no baja de 1.500 kcal (hombres) o 1.200 (mujeres).
- **Ayuno**: contador 12:12, 14:10 y 16:8 dentro de Comida. Sigue corriendo con la app cerrada, avisa con una notificación a la hora justa y guarda el historial. El tope es 16 horas.
- **Botón atrás de Android** (y el gesto): cierra la ventana abierta, vuelve a la pantalla anterior y solo sale con dos toques desde Entrenar. Un entrenamiento en curso no se pierde.
- Los avisos aparecen abajo, sobre la barra de pestañas, y ya no tapan el título. El recordatorio de respaldo sale una vez al día como máximo; el punto en el engranaje indica que falta exportar.
- El respaldo JSON incluye comida, metas y ayunos. Los respaldos anteriores se siguen pudiendo restaurar.

## Novedades de la v2.1.0

- **Catálogo de 109 ejercicios** (antes 58), todos con barra, mancuernas, banco, TRX o peso corporal: remo Pendlay, push press, peso muerto sumo, press Arnold, remo con pecho apoyado, curl inclinado, curl Zottman, zancadas inversas y laterales, sentadilla sumo, face pull y pistol en TRX, flexiones diamante, pike y declinadas, rueda abdominal con barra, y más.
- **Lista de ejercicios ordenada**: arriba tus 5 recientes y después todos agrupados por músculo, en el orden de la figura (pecho, hombros, brazos, espalda, piernas, abdomen), con los básicos primero.
- **Por músculos: eliges los ejercicios**. Tras tocar los músculos aparece cada músculo con sus ejercicios; viene marcada una sugerencia y puedes sumar o quitar antes de crear la sesión.

## Novedades de la v2.0.0

- **App reordenada en 4 pestañas**, cada cosa en un solo lugar:
  - **Entrenar**: tu semana y la rutina que toca arriba, luego tus rutinas y al final otras formas de entrenar (por músculos, libre o una serie suelta).
  - **Rangos** (nueva): rango general con la escalera, la figura pintada por rango y tus músculos de más bajo a más alto. Antes estaba repartido entre Músculos, Cuerpo y Progreso.
  - **Progreso**: tres secciones arriba (Ejercicios, Músculos e Historial). Recuerda la última que usaste.
  - **Cuerpo**: solo peso, composición, mediciones y perfil.

## Novedades de la v1.9.5

- El ajuste por edad llega hasta los 95 años (antes se detenía en 80; sobre 80 se extiende la pendiente de McCulloch).
- Los rangos se ajustan también para menores de 21 años (antes solo desde los 40), con la curva de fuerza por edad de los datos de powerlifting: a los 16 un mismo levantamiento vale un 31 % más que a los 25.

## Novedades de la v1.9.4

- "Por músculos" arma la sesión con el mismo criterio que Push / Pull / Legs: al fallo, básicos 3 × 6–8 con 2:30 de descanso y aislamiento 2 × 8–12 con 1:30.

## Novedades de la v1.9.3

- Se quitan los dedos marcados del pie de frente; queda la forma lisa del pie.

## Novedades de la v1.9.2

- Pies nuevos. De frente: el tobillo se abre hacia los dedos, con el dedo gordo y dos grupos de dedos marcados. De espalda: talón redondeado con su almohadilla y el antepié asomando a los lados.

## Novedades de la v1.9.1

- Oblicuos en tres haces largos teselados como el cuádriceps: uno pegado al contorno que se afina en la cintura, uno central que baja hasta la cadera y uno junto al abdomen.
- El contorno de la pierna sigue a los gemelos: más angosto bajo la rodilla, abombado en los gemelos y fino hasta el tobillo; los gemelos llenan ese contorno.

## Novedades de la v1.9.0

- Se quitan los serratos: el oblicuo ocupa la franja de las costillas entre el pectoral y la cintura. Los ejercicios y las etiquetas guardadas que los usaban se limpian solos.

## Novedades de la v1.8.9

- Brazos un 15 % más delgados (contorno, mano y músculos).
- El oblicuo sube por el borde del abdomen y entra entre los dientes del serrato en una sola pieza: ya no hay piezas encimadas y al seleccionar oblicuos o serratos se marca cada músculo entero.

## Novedades de la v1.8.8

- Serratos con dientes hacia el abdomen y los dedos del oblicuo intercalados entre ellos.
- Brazos con contorno más orgánico (curva del bíceps, codo más fino, antebrazo que se afina hacia la muñeca).
- El trapecio de espalda es una sola pieza: al seleccionarlo ya no aparece un corte en medio.
- La figura tiene un contorno claro alrededor de la silueta, separado de los músculos.

## Novedades de la v1.8.7

- Serratos en tres haces diagonales que llenan toda la franja de las costillas, pegados al contorno, al pectoral, al abdomen y al oblicuo.
- Pectoral más ancho: sigue pasando bajo el deltoide, pero ocupa todo el ancho del pecho.

## Novedades de la v1.8.6

- **Meta semanal y racha por semanas**: eliges cuántos días entrenar por semana (1 a 7) en la tarjeta Tu semana. La racha cuenta las semanas seguidas en que cumpliste esa meta; la semana en curso suma al cumplirla y no corta la racha mientras sigues a tiempo.
- **Figura**: serratos como tres dientes angostos intercalados sobre el oblicuo alto, deltoide frontal más angosto para que se vea el pectoral, el deltoide posterior cierra el hueco entre trapecio y dorsal, y el bíceps vuelve a dos cabezas.

## Novedades de la v1.8.5

- **Más piezas al estilo del cuádriceps**: pectoral en abanico de tres haces que convergen en la axila, oblicuos en dos haces diagonales que bajan a la línea inguinal, bíceps en dos husos más el braquial.
- Serratos y oblicuos siguen el contorno del torso, sin franja oscura; trapecio frontal pegado a la pendiente del cuello.
- Los isquios suben por el borde de la cadera bajo el glúteo, sin corte horizontal.
- El cuerpo se distingue mejor del fondo (tono más claro y borde suave).

## Novedades de la v1.8.4

- La categoría Core pasa a llamarse **Abdominales** (abdominales y oblicuos) y los lumbares tienen su propia categoría, **Espalda baja**, en blanco (como el disco de 5 kg).

## Novedades de la v1.8.3

- **Figura de espalda al estilo del cuádriceps**: piezas largas que comparten bordes y convergen en su inserción.
  - Lumbares: dos columnas de erectores a cada lado de la columna, que nacen bajo el trapecio.
  - Isquiotibiales: bíceps femoral, semitendinoso y semimembranoso (gota baja por dentro), más el aductor mayor en el borde interno.
  - Tríceps en tres cabezas: lateral, larga y medial, que convergen en el codo.
  - El dorsal sigue exacto el borde del trapecio y de los lumbares.
  - Gemelos solo con las dos cabezas de arriba.

## Novedades de la v1.8.2

- **Rango general en Progreso**: arriba de todo, tu rango general (promedio de todos los músculos con rango) en puntos al estilo de Apex (0 a 5.000), la escalera completa de rangos con dónde estás, cuántos puntos faltan para el siguiente y tus músculos ordenados de más bajo a más alto. Debajo sigue la vista por ejercicio.
- **Figura**: serratos más anchos, abdomen inferior con la punta cortada, isquios que arrancan bajo el pliegue del glúteo (sin huecos), gemelos con dos cabezas en rombo más el sóleo y el tendón de Aquiles, y trapecio inferior en rombo hasta media espalda.
- El encabezado del ejercicio en Progreso ya no corta el texto.

## Novedades de la v1.8.1

- Trae juntas la 1.7.0, la 1.7.1 y la 1.8.0: los tags v1.7.1 y v1.8.0 se publicaron sobre el código de la 1.6.1 porque el patch no se aplicó.
- El build ahora falla si el número del tag no coincide con la versión de package.json, para que no vuelva a salir un APK viejo con número nuevo.

## Novedades de la v1.8.0

- **Rediseño "Arena"**: fondo azul noche con un brillo rojo arriba, piezas con esquinas cortadas como las insignias de rango, rojo para lo que se toca, dorado para el progreso y verde para lo terminado. Títulos con marca diagonal y navegación con indicador iluminado.
- **Entrenar**: arriba está tu semana (días entrenados, meta de 3 entrenos y racha de semanas) y la rutina que te toca según la última que hiciste, con un botón grande para empezarla. Las tarjetas de rutina ya no muestran la lista entera de ejercicios.
- **Sesión**: barra de avance de series, ejercicios numerados, el ejercicio en curso resaltado en rojo y los terminados en verde.
- **Progreso**: muestra el rango del ejercicio elegido y cuántos kg faltan para el siguiente.
- **Historial**: cada día agrupa las series por ejercicio, como chips que se tocan para editar, y reconoce qué rutina hiciste.

## Novedades de la v1.7.1

- **Al fallo bien visible**: las rutinas Push / Pull / Legs llevan una etiqueta roja "Al fallo" en la tarjeta, en cada ejercicio y en el objetivo del entrenamiento, junto a series × reps en grande.
- **Serratos en digitaciones**: tres franjas cortas en diagonal por lado. El abdomen alto sigue el borde del pectoral y el bloque de abajo es una sola pieza larga.
- **Rangos revisados**: las tablas coinciden con Strength Level; lo que se corrigió fue qué ejercicio mide cada músculo. Ahora cada músculo se mide solo con ejercicios donde él limita el peso (antes el peso muerto daba rango a los antebrazos, la sentadilla a los aductores y el press militar al hombro lateral). El curl martillo tiene su propia tabla y mide antebrazos. Aductores, serratos, abdominales y oblicuos quedan sin rango.
- **Kilos por mancuerna**: en ejercicios con mancuernas la columna dice "kg c/u" y las metas aclaran que el peso es de una mancuerna, como en las tablas.

## Novedades de la v1.7.0

- **Rutinas Push / Pull / Legs**: las seis rutinas sugeridas se cambian por tres, al estilo de Jeff Nippard: todas las series al fallo y como máximo 3 por ejercicio, con descansos largos en los básicos. Las rutinas que creaste o duplicaste se mantienen.
- **Serratos**: el bloque de arriba del costado, bajo el pectoral, ahora es el serrato (con su borde dentado). Los oblicuos quedan abajo. Lo trabajan como secundario las flexiones, el pullover, el press militar, la plancha y los ejercicios de TRX con apoyo de manos.

## Novedades de la v1.6.1

- **Cadera rehecha**: la cadera baja en V por la línea inguinal y el muslo arranca justo debajo, sin escalón ni cortes sobre los cuádriceps. Los oblicuos y el abdomen bajan hasta esa línea, los glúteos de la espalda llenan el ancho de la cadera y la tibia tiene un relieve suave.

## Novedades de la v1.6.0

- **Metas de rango por músculo**: al tocar un músculo aparece una escalera con los kilos que pide cada rango, de Bronce a Depredador, para tu sexo, peso y edad. Se puede ver en 1RM o en el peso para 5, 8 o 12 reps al fallo, elegir el ejercicio de referencia, y marca qué rangos ya lograste y cuánto falta para el siguiente.
- **Figura por rangos**: en Cuerpo → Nivel de fuerza y en Músculos → Rangos cada músculo se pinta con el color de su rango (paleta de las ligas de Apex). Si faltan sexo o peso, se completan ahí mismo con un formulario corto.
- **Hombro en tres**: hombro frontal, lateral y posterior son músculos distintos, con su propio rango (el posterior usa los pájaros con mancuernas). Las etiquetas guardadas de "Hombros" se reparten solas.
- **Figura retocada**: el aductor baja por todo el borde interno del muslo hasta la rodilla, los cuádriceps convergen sobre la rótula, brazos más relajados con el codo algo flexionado y las manos más abajo, piernas más largas y sin gemelos en la vista de frente.

## Novedades de la v1.5.0
- **Rangos de fuerza por músculo**: Novato, Bronce, Plata, Oro, Platino, Diamante, Maestro y Depredador (los colores de las ligas de Apex), según tu mejor 1RM estimado (series de 1 a 12 reps, idealmente al fallo) frente a levantadores de tu mismo sexo y peso corporal. Tablas de Strength Level (percentiles ~5, 20, 50, 80 y 95) para 21 ejercicios de referencia; desde los 40 años se ajusta por edad con los coeficientes McCulloch. En Músculos → Rango la figura se pinta con el color de cada rango y cada músculo dice cuántos kg te faltan para el siguiente.
- **Pestaña Cuerpo**: perfil (sexo, año de nacimiento, estatura), mediciones manuales de peso, % de grasa, masa muscular y cintura, gráfico de evolución, IMC, masa magra, FFMI y resumen del nivel de fuerza.
- **Ejercicios propios**: crea un ejercicio con nombre, equipo y músculos marcados en la figura desde el selector, desde la hoja de un músculo o en Ajustes → Ejercicios.
- **Hoja de músculo nueva**: rango, series de la semana y ejercicios en bloques agrupados por equipo (barra, mancuernas, TRX, peso corporal), con filtro para ver solo los que lo trabajan como principal.
- Catálogo: elevación de gemelos con barra y a una pierna.

## Novedades de la v1.4.0
- **Entrenar con rutinas o serie suelta**: la pestaña Entrenar junta las rutinas y el registro rápido. Al empezar una rutina (o un entrenamiento libre) ves cada ejercicio con sus series en filas: kg, reps y ✓. Las filas vienen propuestas con lo que hiciste la vez anterior; al marcar ✓ la serie se guarda y arranca el descanso. Puedes agregar, quitar o cambiar ejercicios y series en el momento.
- **Rutinas tuyas**: crea, edita (series, reps, descanso, orden), duplica y elimina rutinas. Al terminar un entrenamiento que cambió, puedes actualizar la rutina con esos cambios. Las sugeridas se pueden restaurar en Ajustes.
- **Figura humana nueva**, más anatómica, usada en la pestaña Músculos y en el editor de músculos de cada ejercicio: tocas un músculo para marcarlo como principal, otra vez para secundario y otra para quitarlo.
- **Resumen al terminar**: duración, series, volumen y récords del entrenamiento.

## Novedades de la v1.3.0
- **Músculos por ejercicio**: cada ejercicio tiene músculos principales y secundarios. Los del catálogo vienen asignados; para los tuyos, toca *Editar músculos* en Entrenar o en Ajustes → Ejercicios.
- **Pestaña Músculos**: mapa del cuerpo (frente y espalda) pintado según las series de los últimos 7 o 30 días, con la lista de músculos y cuándo los entrenaste por última vez. Tocar un músculo muestra tus ejercicios y otros del catálogo para entrenarlo.
- **Armar sesión por músculos**: eliges varios músculos y la app propone una sesión (un multiarticular y uno de aislamiento por músculo) con tu equipo.
- **Catálogo y rutinas**: 56 ejercicios para barra, mancuernas, banco, TRX y peso corporal, y 6 rutinas (cuerpo completo A y B, empuje, tirón, pierna y TRX en 25 minutos). En Ajustes → Tu equipo eliges qué equipo tienes.
- **Rutina guiada y descanso**: al empezar una rutina, Entrenar muestra el objetivo de cada ejercicio, avanza solo cuando completas sus series y corre un temporizador de descanso después de cada serie.
- **Diseño nuevo**: tipografía Barlow (incluida en la app, funciona sin internet), interfaz monocroma y colores de discos de competición para los grupos musculares: rojo empuje, azul tirón, amarillo pierna y verde core.

## 1. Generar tu keystore permanente (hazlo UNA sola vez)
Para que los parches se instalen **encima** de la app sin borrar tus datos, todos los APKs deben firmarse con la misma llave.

```bash
keytool -genkey -v -keystore workout-release.keystore -alias workout -keyalg RSA -keysize 2048 -validity 10000
```

Convierte el archivo a Base64 (en Windows PowerShell):
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("workout-release.keystore")) | Set-Clipboard
```

> Guarda una copia segura de `workout-release.keystore` y sus contraseñas fuera del repo (el `.gitignore` ya lo bloquea).

## 2. Subir a GitHub y configurar secrets
1. Crea un repositorio en GitHub (ej. `workout-tracker-apk`).
2. Sube todos los archivos de esta carpeta al repositorio.
3. Ve a **Settings → Secrets and variables → Actions → New repository secret** y crea:
   - `KEYSTORE_BASE64`: el texto Base64 copiado.
   - `KEYSTORE_PASSWORD`: la contraseña del keystore.
   - `KEY_ALIAS`: `workout` (o el alias que usaste).
   - `KEY_PASSWORD`: la contraseña de la clave.

*(Sin secrets, un build manual (`workflow_dispatch`) genera un APK debug solo como artifact para probar. **Un tag `v*` sin keystore falla a propósito**: un APK debug no se instala encima de la versión firmada y obligaría a desinstalar, borrando el historial.)*

## 3. Compilar la v1.0.0 (primer APK)
```bash
git add .
git commit -m "Versión inicial APK"
git push origin main
git tag v1.0.0
git push origin v1.0.0
```
GitHub Actions compila el APK firmado, lo sube como **Artifact** y crea automáticamente el **Release `v1.0.0`** con el `.apk` descargable en tu celular.

## 4. Subir parches en adelante (ej: v1.0.1)
1. Edita `www/index.html`, `www/styles.css` o `www/app.js` (no necesitas tocar Android ni recompilar en tu PC).
2. Sube un tag mayor:
```bash
git add .
git commit -m "Parche: descripción del cambio"
git push origin main
git tag v1.0.1
git push origin v1.0.1
```
3. En la app, escribe `usuario/repositorio` en **Parches / Actualizaciones APK** y pulsa **🔄 Buscar actualización**: detectará `v1.0.1`, mostrará el enlace directo al APK y al instalarlo actualizará la app manteniendo todo tu historial.

*(Nota: si en algún momento el repo es privado, descarga el APK directamente desde la pestaña Releases en la app/web de GitHub autenticada, porque la API pública sin token solo lee repos públicos.)*

## 5. Desarrollo local opcional
Las versiones de Capacitor están fijadas en `package.json` + `package-lock.json` (Capacitor 8, Node 22). Para subir de versión, cámbialas ahí a propósito, prueba y sube el lockfile; el workflow usa `npm ci` y falla si la CLI y `@capacitor/android` no tienen la misma versión mayor. (Capacitor 9 pide Node ≥ 24.)

```bash
npm ci
npm run init:android
npm run sync
npm run open:android
```

## 6. Datos y licencias de terceros
- **Open Food Facts**: productos envasados, bajo la [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). La app los consulta uno a uno cuando escaneas o buscas, muestra la fuente y los guarda aparte, marcados como `off`.
- **USDA FoodData Central / SR**: tabla base de alimentos, de dominio público.
- **[zxing-wasm](https://github.com/Sec-ant/zxing-wasm)** (MIT), con **[zxing-cpp](https://github.com/zxing-cpp/zxing-cpp)** (Apache 2.0): lector de códigos de barras incluido en `www/vendor/`.
- Las marcas de comida rápida pertenecen a sus dueños y se nombran solo para identificar el producto.
