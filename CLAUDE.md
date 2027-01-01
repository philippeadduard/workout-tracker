# Workout Tracker: guía para Claude

App Android (Capacitor, sin framework) de entrenamiento, comida y ayuno. El dueño la usa en un Samsung y suele escribir desde el celular.

## Cómo trabajar aquí

- Responde en español simple y corto. Si dice "es pregunta", solo responde.
- **Cuida su uso de tokens.** No leas el repo entero: usa el mapa de abajo y busca lo puntual. No abras `www/foods.js` ni `www/productos.js` (son enormes) ni el historial del README.
- **Cambios visuales: primero una foto** (`bash pruebas/todo.sh fotos`), espera su visto bueno y recién ahí prueba.
- **Una sola pasada de pruebas** al final. Si algo falla y no es un arreglo evidente, avísale y ofrece la salida simple antes de investigar.
- **Avísale cuándo cambiar de chat** (lo pidió él). No hay un contador exacto de tokens a la vista, así que guíate por esto: la conversación ya se resumió una vez, van unos 15 mensajes suyos, o se publicó una versión y viene otro tema. Dilo en una línea al final, una sola vez por señal, y antes deja anotado aquí lo que quede pendiente.
- Esfuerzo: usa Opus en bajo para el día a día. Si lo que viene es grande o delicado (pantallas nuevas, cálculos de salud, datos guardados), sugiérele subir a medio. No le recomiendes cambiar de modelo a mitad de un chat.
- Junta varios cambios en una versión. Trabaja en una rama; a `main` solo con las pruebas pasadas.
- Pregunta antes de mover pantallas: la distribución de la v3.0 ya está acordada.

## Sus gustos

- Estilo gamer tipo Apex, oscuro, cohesivo y fácil de leer. Cada cosa en un solo lugar, ordenada, sin repetir. Nada de personajes con derechos.
- Las dos figuras, hombre y mujer, ya están aprobadas (v3.7, retocadas músculo por músculo con él): afiladas, angulares y planas, sin metal ni brillo. No cambiar proporciones ni piezas; seis abdominales, tres serratos por lado (músculo propio, igual que los abductores), sin dedos en los pies, "Abdominales" y "Espalda baja" separados. La app muestra la del sexo del perfil (sin sexo, el hombre). Salen de las mismas piezas (`build` en `bodymap.js`): un cambio en una suele mover la otra, revisar las dos.
- Equipo de él: barra, mancuernas, pesa rusa, press banca, barra de dominadas, polea, TRX y peso corporal. No proponerle ejercicios con otro equipo. El catálogo es completo y cada pieza se elige en Perfil (`EQUIPMENT` en `catalog.js`, por grupos); una pieza nueva nunca se enciende sola a quien ya usa la app (`FIRST_EQUIPMENT`). La banda elástica es un equipo más para elegir; no asumir que él la tiene.
- Rutinas Pull, Push y Legs al estilo Jeff Nippard: todo al fallo, máximo 3 series. No cambiar sus ejercicios (la polea no entra en ellas).
- Todo ejercicio del catálogo tiene rango: con tabla propia o, si no hay, aproximado en `LIKE` (`standards.js`).
- Rangos: Hierro, Bronce, Plata, Oro, Platino, Diamante, Maestro y Leyenda, con sus emblemas en `www/rangos/<id>.svg` (aprobados en la v3.8, los dibuja `rankBadge` en `body.js`). No volver a los nombres ni al estilo de Apex. `sin.svg` es el marco de "Sin rango".
- Rachas por semana, con los días que él elige.

## Mapa del código (`www/`)

Scripts clásicos con ámbito global compartido. Orden de carga: db, catalog, standards, bodymap, chart, emblem, training, body, tendons, celebrate, health, sleep, vitals, foods, food, fasting, scan, label, camera, fitia, ai, home, welcome, web, app (`productos` va después de `foods`).

| Archivo | Qué tiene |
|---|---|
| `app.js` | navegación (`switchTab`, `TAB_META`), ventanas (`openOverlay`), atrás (`wtHandleBack`), actualizador, `APP_VERSION` |
| `home.js` | ayuno y peso en Comida, Perfil y encabezado |
| `welcome.js` | bienvenida (v3.15): 7 pantallas para quien instala; a quien ya la usaba, solo el equipo, una vez (`welcome` en ajustes). No guarda nada hasta "Empezar", salvo el equipo. `fitRoutine` (`training.js`) cambia lo que no calza con el equipo |
| `training.js`, `catalog.js` | rutinas, sesión, ejercicios |
| `standards.js`, `bodymap.js` | rangos por músculo y figura |
| `tendons.js` | rango de tendones, aparte del de músculos (mixto, elegido por él): `METHODS` tiene los promedios con su fuente y marca (estudio, conversión, estimado); sin datos, avance propio. Molestia sobre 4 de 10: el día no suma (`tendon_pain`). Los ejercicios están en `TENDON_SLOTS` (`catalog.js`; `TENDON_PLAN` arma los splits (`tendonSplits`: Por zonas, Todo en un día, Corto, Lento y pesado), sacados de rutinas de tendones para gente sana, y `HARDER` dice qué versión sigue al llegar al tope sin peso), fuera de `EXERCISES` y sin rango de músculo; los días, en `tendon_routines`. En Entrenar, Tendones usa los mismos controles que Músculos (`trainKind`: Cambiar split, Haz tu split, Otro entrenamiento); lo pidió así, no inventarle botones propios |
| `celebrate.js` | celebraciones: subida de rango (`showRankUp`, pantalla `#rankUp` ya dibujada en `index.html`), aviso con emblema en la sesión (`cheerToast`, no recibe toques), serie marcada y semana cumplida en el resumen. La pantalla completa sale al terminar, no a media sesión; el primer rango de un músculo no se celebra, ni lo que cambia por el peso corporal, y en tendones se espera a que diga cuánto molestó. Nunca celebrar ayuno, calorías ni bajar de peso. Prueba: `celebrar.py` |
| `food.js`, `foods.js`, `scan.js` | diario, metas, alimentos, código de barras |
| `productos.js` | productos envasados de Chile, de Open Food Facts (licencia ODbL: nombrar la fuente y compartir la lista). No se edita a mano: la arman `scripts/productos.py` y `scripts/productos-lista.py`, y se refresca con el workflow `productos.yml`. `WTFoods.products()` la lee la primera vez que se usa. Los suplementos van en `scripts/suplementos.tsv` (valores de la etiqueta, con su fuente) y `productos-lista.py` los suma en cada refresco |
| `label.js`, `vendor/ocr/` | foto de la tabla nutricional: `lector.js` (hilo aparte, PP-OCRv6; su fuente es `scripts/lector.src.js`) devuelve cajas de texto y `parseNutrition` arma los números. Regla: solo se llena lo confirmado |
| `camera.js` | cámara con galería adentro (`takePhoto(fn)`), un solo icono, pedida así por él: coach y plato. La tabla nutricional y el código usan la del teléfono, que enfoca mejor de cerca; para que Android la encuentre, `patch-android.mjs` declara `IMAGE_CAPTURE` |
| `fitia.js` | captura de Fitia → calorías y macros del día (`parseFitia`). Apagado de fábrica, para él mientras se cambia. Queda como un registro con `meal: 'fitia'`, uno por día |
| `ai.js` | IA para todos por `AI_SERVER`, sin registrarse (lo pidió así); la clave propia es opcional (Perfil, IA; `ai_key`, fuera del respaldo). La foto del plato va en el buscador de alimentos y el Coach en su pestaña (`readCoachChange` bota lo que no calza con sus rutinas y equipo; nada cambia sin su toque); también calcula lo que la persona dice que comió (`alimentos`, tarjeta `coachFoodHtml`, al diario con `eatCoachFood`): solo cuenta, sin juzgar ni sugerir comer menos. La IA dice cuántas y de qué medida, y el peso sale de las porciones del catálogo (`measuredAmount`); en la foto del plato no, probado: contar tomates cherry o pedazos de pizza falla más que mirar los gramos. Con fotos del refrigerador o la despensa arma comidas (`comidas`, `readDishes`, misma tarjeta): lo que queda de la meta no se le manda, la porción la ajusta la app (`fitDish`). Hasta 5 fotos por mensaje y 1 uso por foto (`photos`; el servidor cobra solo las del mensaje nuevo). Gemini gratis; otro proveedor se agrega en `AI_PROVIDERS`. `servidor/` es el intermediario en Cloudflare (se publica solo desde la copia `workout-ia`, al subir a su main: mantenerlas iguales, salvo `ADMIN_HASH`, que va solo allá; `/admin` da los totales a la app Workout Admin): guarda la clave de él y pone los topes por día; su proyecto de Google sigue sin facturación. El contador de usos (`aiUsed`) va en el teléfono: si cambia el tope del servidor, cambiar también `AI_DAILY`. Su teléfono puede ir sin tope por persona (lo pidió él): lo activa en Workout Admin, que recibe el `ai_id` por `aiPhone` (`BodyBridge`), y entonces el servidor le manda el cupo entre todos (`aiPool`, `/cupo`) y lo ve en el Coach. A un amigo se le suben a 30 con un código creado allá (`/codigo`, se escribe en Perfil, Código, una fila cerrada y sutil como Fitia, pedida así; `ai_cap`, fuera del respaldo); el tope lo dice el servidor en cada respuesta. Nunca activarlo desde esta app, que es pública. No manda nombre, medidas, comidas ni notas. No se muestra a menores de 18 (lo pide Google). La prueba `ia.py` usa respuestas inventadas. Los ejercicios se le mandan agrupados por músculo, para gastar menos |
| `fasting.js`, `body.js`, `chart.js` | ayuno, peso, gráficos |
| `health.js`, `scripts/HealthBridge.java` | Samsung Health por Health Connect: solo lee pasos, sueño, peso, % de grasa, pulso, oxígeno y presión (Samsung no comparte ahí músculo, energía, temperatura de la piel ni VO2 máx.). Lo anotado a mano manda; los pasos no cambian las calorías. En Perfil es "Conectar salud" (v3.15.2, lo pidió así): solo nombre e interruptor por conexión, sin datos ni "Conectado"; una línea debajo solo si algo falla |
| `sleep.js` | Salud y sueño: `sleep_log` guarda una noche por día (el día en que despierta); llega por Health Connect (`takeSleep`) o a mano, y lo de mano manda. Horas ideales por edad en `sleepIdeal`. Sin rachas ni notas |
| `vitals.js` | lo demás que mide el reloj, en `vitals` (ajustes; fuera del respaldo y de la IA): pulso por hora, oxígeno, piel, energía, presión, movimiento, VO2 máx., agua y metabolismo, y el bloque Tu cuerpo, que toma lo anotado en Progreso sin repetirlo. Por Health Connect o por la acompañante (Workout Admin 2.1), que manda. Lo que no llega no se muestra. Sin diagnósticos ni colores de bien o mal; el puntaje de sueño y los avisos de apnea y ritmo irregular quedaron fuera a propósito. HRV, estrés, respiración y pulso en reposo no los entrega Samsung por ninguna vía |
| `scripts/BodyBridge.java` | músculo, grasa, peso y lo que mide el reloj desde la app acompañante privada (`philippeadduard/workout-samsung`), solo en su teléfono. Aquí nunca va nada del kit de Samsung: este repositorio y su APK son públicos |
| `web.js`, `sw.js` | versión web para iPhone (GitHub Pages): sin internet, actualizarse sola, aviso de instalar. No corren en el APK |
| `emblem.js` | hexágonos con icono en línea (`emblem()`) |
| `styles.css` | estilos; lo más nuevo está al final |

- Pestañas: Comida (`comida`), Entrenar, Coach (`coach`, oculta a menores de 18: quedan cuatro), Progreso, Salud (`salud`). Perfil (`ajustes`) se abre con el ícono de arriba a la derecha. Progreso va en tres: Entrenamiento (Músculos `musculos` y Ejercicios `progreso`), Comida (`nutricion`, `renderFoodTrend`) y Salud (`cuerpo`: peso, sueño y pasos). Salud es lo de hoy y donde se anota; Progreso, la evolución. El botón + se quitó (v3.18, lo pidió él): comida y escáner van en Agregar de cada comida, el peso en Salud y en Progreso, la serie suelta en Entrenar. Comida y ejercicio van separados: no mezclarlos. Ayuno e Historial son subpantallas.
- Color (v3): cada uno significa una sola cosa. `--accent` rojo = acciones y entrenar, `--gold` dorado = logros, `--food` verde = comida y ayuno; en Salud (v3.22, aprobado por él) `--sleep` violeta = sueño, `--steps` turquesa = pasos, `--weight` coral = peso, `--heart` fucsia = pulso y presión, `--oxygen` azul = oxígeno y temperatura de la piel, `--energy` lima = energía, iguales en Progreso; los rangos (`TIERS`) tienen los suyos, los macros también (`--prot` celeste, `--carb` ámbar, `--fat` rosado) y el resto va en grises. Los macros van con el nombre completo (Proteínas, Carbohidratos, Grasas); donde no cabe, Prote, Carbos y Grasas (`MACROS`). No usar "carbs".
- Línea visual (v3.11, elegida por él): Comida, un músculo (`renderMuscleSheet`) y Peso usan las mismas piezas: `.hero` (un solo número gigante), `.cells` (barra de celdas) y `.plate` dentro de `.plates` (placas negras con la esquina cortada, un dato cada una). Lo nuevo de esas pantallas sale de ahí; pocos datos y grandes. En Salud cada bloque se titula con `healthHead` (`sleep.js`: icono de color y nombre grande); orden: sueño con sus etapas en la misma barra, pasos y peso, tu cuerpo, pulso, lo demás del reloj, movimiento, tu semana.
- Cada split tiene sus días por semana (`week` en `SPLITS`, pedido por él): al cambiar de split, la meta de la semana los sigue (`setWeekGoal`), y las semanas pasadas guardan la suya (`weekGoalOn`) para no cortar la racha. En la bienvenida se destacan los que calzan con los días que dijo (`wlDays`), sin esconder los demás.
- Franja de sesión (elegida por él): con un entrenamiento abierto, las otras pestañas muestran `#sessionBar` (`renderSessionBar`, `training.js`). Lo que va pegado abajo se mide con `--nav-h`, que crece con ella; la barra de pestañas usa `--tabs-h`.
- Toques: todo botón responde en 44 px o más; si crecer mueve el diseño, crece solo la zona (`::before`). Al volver a una pestaña queda donde estaba (`tabScroll`, `keep` en `switchTab`); los accesos directos abren arriba, tocar la pestaña actual sube y al cambiar el día se olvida.
- Comida (elegida por él): los tres macros en una fila para que las comidas se vean al entrar; el aviso de días bajos va debajo de las comidas.
- Fibra: `fib` en cada alimento y registro, `null` si no hay dato, y nunca cuenta como cero (`fibOf`, `sumEntries` da `noFib`, `fiberHtml` avisa). En `foods.js` sale del USDA; en los platos, calculada con sus ingredientes. Lo que copie o multiplique un registro tiene que incluir `fib`. Referencia: 25 g o más (OMS), sin rachas ni avisos.
- Crudo o cocido: `COOKED` y `RAW` en `foods.js` (factores sacados del USDA); el registro guarda `weighed`, con los gramos pesados en `qty` y los convertidos en `amount`. Prueba: `fibra.py`.
- Sesión: `ex.warm` es el calentamiento (opcional, no crea registros); `settings.restBetween`, el descanso entre ejercicios.
- Nota fija por ejercicio (pedida por él): `exercise_notes` en ajustes, { nombre: texto }, va en el respaldo y no a la IA. `exerciseNoteField` (`training.js`) la muestra en la sesión y en la serie suelta, y se escribe ahí mismo. La del día sigue en `train_notes`.
- Recuperación por músculo (pedida por él): en Progreso, Músculos, menú del título, "Listos" (`muscleRange = 'rest'`, `muscleRest`, `renderRest`). Es una estimación y siempre debe decirlo: 1, 2 o 3 días según las series de ese día. Rojo = cansado, gris claro = listo. Cardio y tendones no cuentan.
- Video de la técnica: `videoLink` (`training.js`) abre el video corto de MuscleWiki si está en `VIDEOS` (`catalog.js`); si no, busca "MuscleWiki" + el nombre en inglés (`ENGLISH`). Él lo quiere así: en YouTube, no dentro de la app. Todo ejercicio nuevo del catálogo necesita su nombre ahí.
- Con ayuda (`help` en `catalog.js`: dominadas y fondos asistidos): los kilos son la ayuda, menos es mejor. Al comparar series usar `harderKg`, `setRm` y `setVolume` (`app.js`), no `r.peso` directo.
- Buscador de ejercicios (`matchesSearch`): también por `ENGLISH` y `GYM_NAMES` (`catalog.js`). Lo que pide un equipo sin marcar lo ofrece `appendMissingEquipment`. Sin músculo en la figura (cuello, tibial, flexor de cadera) no van en `EXERCISES`.
- Personaje sobre la franja roja (v3.22.2, elegido por él): el nombre en rojo y, al lado o debajo, la figura gris con lo que trabaja en `--accent` sobre fondo oscuro (`.px-body`, `#altBody`). Nunca un personaje rojo. Músculos de un ejercicio (v3.23.3, elegido por él): solo la zona de cerca con `renderPart`, secundarios apagados, en la sesión y en Progreso (`renderProgressMuscles`, `app.js`, que suma otra vista si un principal no cabe); nunca el cuerpo entero ahí.
- Máquinas (v3.23, lo pidió así): cada una es una pieza de `EQUIPMENT`, en "Máquinas de cardio" y "Máquinas de fuerza", con "Tengo todas" por grupo. La pieza única `maquinas` ya no existe: `splitMachines` la convierte al abrir la app y al traer un respaldo (queda solo en ejercicios creados por la persona). El selector tiene una segunda fila para ver lo de una sola pieza (`renderPickerPieces`).
- Cardio (v3.23): `CARDIO` en `catalog.js`, aparte de `EXERCISES`. Se guarda como una serie más: `reps` son los minutos y `peso` los kilómetros (0 si no hay). Siempre mostrarlo con `setText` y contarlo con `setsText`; no da 1RM, volumen, rango, récords ni calorías, pero el día cuenta para la semana. Prueba: `cardio.py`.
- Un ejercicio de tendones en Progreso: `renderTendonProgress` (`tendons.js`), en segundos o reps, con molestia en vez de 1RM; su rango es `tendonExerciseRank` y, sin datos para comparar, el del tendón. `isTendon` (`app.js`) los separa: filtro propio, nunca entre los músculos. `progressRow` es la fila de un ejercicio, en la lista de Progreso y en la ficha del tendón.
- Entrenar: la figura, la franja roja y "Ver ejercicios" van del mismo tamaño y lugar en todos los splits.
- Entrenar, orden aprobado (v3.16): primero el carrusel; al bajar, tu semana (`.tw-card`), "Otro entrenamiento" (`.alt-row`, franjas inclinadas como el carrusel) y "Últimas sesiones" con todo su detalle. Cuánta información mostrar depende de cada pantalla: el mensaje principal, claro.
- Animaciones: `motion`, `countUp`, `growBar`, `slideIn`, `popIn`, `growColumns` y `enterMotion` (`app.js`); las pantallas entran del lado de su pestaña (`enterSide`) y la marca de la pestaña se desliza (`slideMark`). Al volver a dibujar se anima solo lo nuevo (`mealsSeen`, `coachSeen`), nunca todo otra vez. Prueba: `movimiento.py`. El cambio de rutina es `slabWheel` (`training.js`): siempre dibujado en `#slabStage`, y al mover solo cambian `transform` y `opacity` (crear o recortar capas ahí deja cuadros negros en el teléfono). Cortas, y ninguna con `prefers-reduced-motion`. Entre músculos y tendones, `showTendons` (`bodymap.js`) desliza una ventana sobre una segunda figura ya pintada: nunca animar las piezas del SVG una por una (son cientos y en su teléfono va a tirones), y al cambiar reutilizar lo que está (`slabWheel.update`). Las pruebas corren sin animación; para verlas, `App(..., motion=True)`.
- Datos en IndexedDB `wt_db_v1`. Nunca romper los datos guardados al actualizar.
- Logo: sale de la figura del hombre con `python3 scripts/logo.py`, que reescribe `www/icon*` y `logo/res` (imágenes para Android, que copia `patch-android.mjs`).
- `android/` no está en el repo: lo genera Capacitor y lo ajusta `scripts/patch-android.mjs`.

## Pendientes (él pidió anotarlos: mencionárselos al empezar un chat nuevo)

- **Suplementos:** los de MuscleTech, Mutant, Nutrex y Optimum ya están (20, en `scripts/suplementos.tsv`). Quedaron fuera los que no tenían etiqueta verificable; no completar de memoria.
- **Trámite con Samsung (músculo automático para todos):** hoy solo lo tiene él, con la app acompañante, que sigue privada y usa el modo desarrollador de Samsung Health. Para repartirla hay que enviar la solicitud de socio (Partnership Request, en https://developer.samsung.com/health/data/process.html) con el nombre del paquete y la firma SHA-256, y esperar la aprobación. La firma ya es fija desde la v2.0 (secreto `FIRMA` en `workout-samsung`). Los pasos no dependen de esto: llegan por Health Connect.
- **Play Store:** falta la política de privacidad (en una web pública y dentro de la app), justificar los datos de salud, una versión sin el actualizador ni la conexión con la acompañante, y la prueba con 12 personas por 14 días si la cuenta es personal y nueva.
- **Repartir el APK:** Google está sumando un registro de desarrolladores para apps fuera de Play. Falta ver desde cuándo aplica en Chile.

No hacer ninguno sin que lo pida.

## No tocar sin hablarlo

- Macros por rango (v3.15.1, `macroRanges` en `food.js`): proteína por kilo sobre el peso meta al bajar, grasas 20 a 35 % de las calorías, carbohidratos lo que queda. El aviso de días bajos (`lowDays`) es solo si se repite, sin rachas ni retos.
- Límites de salud: ayuno de 8 a 16 h (12 h máximo en menores de 18), sin rachas de ayuno ni de calorías, sin déficit en menores de 18 ni con peso al límite saludable, mínimo de calorías, meta con IMC de 18,5 o más, ritmo máximo de 1 % por semana.
- Capacitor fijo en 8.7.1. No pasar a la 9.
- No copiar bases de datos de Yazio o Fitia.
- Nunca subir keystore ni claves.
- El encabezado (`.app-header`) lleva **un solo** degradado: con dos encimados se cae el emulador de Android.

## Pruebas

- `bash pruebas/todo.sh rapido`: para cambios visuales o de texto.
- `bash pruebas/todo.sh`: completa, unos 2 minutos (varias a la vez). Usa Chrome en `/usr/bin/google-chrome` (cambiable en `pruebas/base.py`).
- `python3 pruebas/iphone.py`: la versión web como en un iPhone (va incluida en la completa). En GitHub (`web.yml`) corre con el motor de Safari antes de publicar; en local la web se activa con `?web`.
- `gh workflow run prueba-android.yml`: Android 16 emulado, unos 10 minutos. Con `-f guion=camara.mjs` corre uno solo. Solo si cambió algo de Android, el botón atrás, el teclado, la cámara o las notificaciones. Si falla una vez, mira si fue el emulador lento antes de buscar un error.

## Publicar

1. Subir la versión en `www/app.js` (`APP_VERSION`), `www/sw.js`, `www/index.html` (2 lugares), `package.json` y `package-lock.json`, y agregar las novedades al README.
2. Con su sí, un solo commit a `main`. Con eso se publican solos la web (`web.yml`) y el APK (`build-apk.yml`, si la versión de `package.json` es nueva; elegido por él el 31/12/2026: su sí basta, no hacerle tocar "Publicar"). Si agregas un archivo a `www/`, ponlo también en la lista de `sw.js`.
3. Comprobar que los dos flujos terminen bien y que el release tenga su APK. Claude no puede subir tags (GitHub responde 403); no buscarle la vuelta: el tag lo crea el flujo. Si el flujo falla, avisarle.
4. En unos 4 minutos sale el APK y se instala en Perfil → Actualizar la app → Buscar actualización.
