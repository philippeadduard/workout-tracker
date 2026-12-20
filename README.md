# Workout Tracker APK (Offline + Parches vía GitHub Releases)

Versión móvil offline equivalente a tu `app.py` (HTML/CSS/JS + Capacitor), sin dependencias externas y con compilación automática de APK en GitHub Actions.

## Funciones incluidas (paridad completa + correcciones)
- Registro de series (`fecha`, `ejercicio`, `peso`, `reps`) con normalización Title Case.
- `➕ Agregar nuevo` y `🗑️ Eliminar un ejercicio` (con purga total de historial).
- **Análisis de Progreso**: selector ordenado alfabéticamente, gráfico SVG interactivo offline (`Peso máx./día`, `1RM máx./día`, `Todas las series`), tooltip táctil e indicador de **1RM Estimado Actual** (fórmula de Brzycki protegida contra `reps >= 37` y corregida para elegir el mayor 1RM real, no solo el mayor peso).
- **Modificar Historial**: tabla editable con añadir/eliminar filas y validación antes de guardar.
- **Exportar CSV para Excel** (`;`, coma decimal, UTF-8 BOM, `historial_entrenamiento.csv`), con soporte para Share Sheet en Android y respaldo de copia manual.
- **Importar CSV**: acepta tanto formato Excel (`;`/`,`) como `historial.csv` estándar (`,`/`.`).
- **Buscador de parches dentro de la app**: consulta la última release en tu repo de GitHub y te muestra la descarga del APK nuevo.
- **Datos iniciales**: si se abre por primera vez, carga la fila de `historial.csv` (`2026-06-16`, `Press Banca`, `60 kg × 8`). En `backups/` se conservan intactos `historial_original.csv` y `entrenamiento_logs.csv` (las filas extraídas de `entrenamiento.db`, con `rpe`).

## 1. Generar tu keystore permanente (hazlo UNA sola vez)
Para que los parches se instalen **encima** de la app sin borrar tu `localStorage`, todos los APKs deben firmarse con la misma llave.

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

*(Si aún no creas los secrets, el workflow genera un APK debug para probar, pero para instalar parches futuros conservando datos usa los 4 secrets desde la primera instalación real.)*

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
```bash
npm run install:cap
npm run init:android
npm run sync
npm run open:android
```
