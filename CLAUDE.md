# Workout Tracker: guía para Claude

App Android (Capacitor, sin framework) de entrenamiento, comida y ayuno. El dueño la usa en un Samsung y suele escribir desde el celular.

## Cómo trabajar aquí

- Responde en español simple y corto. Si dice "es pregunta", solo responde.
- **Cuida su uso de tokens.** No leas el repo entero: usa el mapa de abajo y busca lo puntual. No abras `www/foods.js` (es enorme) ni el historial del README.
- **Cambios visuales: primero una foto** (`bash pruebas/todo.sh fotos`), espera su visto bueno y recién ahí prueba.
- **Una sola pasada de pruebas** al final. Si algo falla y no es un arreglo evidente, avísale y ofrece la salida simple antes de investigar.
- Junta varios cambios en una versión. Trabaja en una rama; a `main` solo con las pruebas pasadas.
- Pregunta antes de mover pantallas: la distribución de la v2.5 ya está acordada.

## Sus gustos

- Estilo gamer tipo Apex, oscuro, cohesivo y fácil de leer. Cada cosa en un solo lugar, ordenada, sin repetir. Nada de personajes con derechos.
- La figura humana ya está aprobada: no cambiar proporciones, sin serratos, sin dedos en los pies, "Abdominales" y "Espalda baja" separados.
- Equipo: barra, mancuernas, press banca, TRX y peso corporal. No proponer ejercicios con otro equipo.
- Rutinas Pull, Push y Legs al estilo Jeff Nippard: todo al fallo, máximo 3 series.
- Rachas por semana, con los días que él elige.

## Mapa del código (`www/`)

Scripts clásicos con ámbito global compartido. Orden de carga: db, catalog, standards, bodymap, chart, emblem, training, body, foods, food, fasting, scan, home, app.

| Archivo | Qué tiene |
|---|---|
| `app.js` | navegación (`switchTab`, `TAB_META`), ventanas (`openOverlay`), atrás (`wtHandleBack`), actualizador, `APP_VERSION` |
| `home.js` | filas de Hoy, botón +, Perfil |
| `training.js`, `catalog.js` | rutinas, sesión, ejercicios |
| `standards.js`, `bodymap.js` | rangos por músculo y figura |
| `food.js`, `foods.js`, `scan.js` | diario, metas, alimentos, código de barras |
| `fasting.js`, `body.js`, `chart.js` | ayuno, peso, gráficos |
| `emblem.js` | hexágonos de color (`TINTS`, `emblem()`) |
| `styles.css` | estilos; lo más nuevo está al final |

- Pestañas: Hoy (`comida`), Entrenar, +, Progreso, Perfil (`ajustes`). Ayuno e Historial son subpantallas.
- Color: `--zone` es la luz de la pestaña (`data-zone` en `<html>`), `--tint` el color de la cosa, rojo para botones de acción.
- Datos en IndexedDB `wt_db_v1`. Nunca romper los datos guardados al actualizar.
- `android/` no está en el repo: lo genera Capacitor y lo ajusta `scripts/patch-android.mjs`.

## No tocar sin hablarlo

- Límites de salud: ayuno de 8 a 16 h (12 h máximo en menores de 18), sin rachas de ayuno ni de calorías, sin déficit en menores de 18 ni con peso al límite saludable, mínimo de calorías, meta con IMC de 18,5 o más, ritmo máximo de 1 % por semana.
- Capacitor fijo en 8.7.1. No pasar a la 9.
- No copiar bases de datos de Yazio o Fitia.
- Nunca subir keystore ni claves.
- El encabezado (`.app-header`) lleva **un solo** degradado: con dos encimados se cae el emulador de Android.

## Pruebas

- `bash pruebas/todo.sh rapido`: para cambios visuales o de texto.
- `bash pruebas/todo.sh`: completa, unos 7 minutos. Usa Chrome en `/usr/bin/google-chrome` (cambiable en `pruebas/base.py`).
- `gh workflow run prueba-android.yml`: Android 16 emulado, unos 10 minutos. Solo si cambió algo de Android, el botón atrás, el teclado, la cámara o las notificaciones. Si falla una vez, mira si fue el emulador lento antes de buscar un error.

## Publicar

1. Subir la versión en `www/app.js` (`APP_VERSION`), `www/index.html`, `package.json` y `package-lock.json`, y agregar las novedades al README.
2. Un solo commit a `main`.
3. Claude no puede subir tags (GitHub responde 403); no buscarle la vuelta. Darle este enlace con la versión cambiada, y él toca **Publish release**:
   `https://github.com/philippeadduard/workout-tracker/releases/new?tag=vX.Y.Z&target=main&title=Workout%20Tracker%20vX.Y.Z`
4. En unos 4 minutos sale el APK y se instala en Perfil → Actualizar la app → Buscar actualización.
