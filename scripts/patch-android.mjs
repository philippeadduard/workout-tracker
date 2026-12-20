import fs from 'node:fs';
import path from 'node:path';

const gradlePath = path.join('android', 'app', 'build.gradle');
const appJsPath = path.join('www', 'app.js');

const versionName = (process.env.VERSION_NAME || '1.0.0').replace(/^v/i, '').trim();
const versionCode = parseInt(process.env.VERSION_CODE || '1', 10) || 1;
const keystorePath = process.env.KEYSTORE_PATH || '';

// 1. Inyectar versión real dentro de www/app.js
if (fs.existsSync(appJsPath)) {
  const originalJs = fs.readFileSync(appJsPath, 'utf8');
  const updatedJs = originalJs.replace(
    /const APP_VERSION = '[^']*';/,
    `const APP_VERSION = '${versionName}';`
  );
  if (updatedJs === originalJs && !originalJs.includes(`const APP_VERSION = '${versionName}';`)) {
    console.warn('WARN: No se encontró APP_VERSION en www/app.js');
  } else {
    fs.writeFileSync(appJsPath, updatedJs, 'utf8');
    console.log(`APP_VERSION actualizado a ${versionName}`);
  }
}

// 2. Parchado de android/app/build.gradle (versionCode, versionName, firma release)
if (!fs.existsSync(gradlePath)) {
  console.log('android/app/build.gradle aún no existe; saltando paso de Gradle.');
  process.exit(0);
}

let gradle = fs.readFileSync(gradlePath, 'utf8');

if (!/versionCode\s+\d+/.test(gradle)) {
  throw new Error('No se encontró versionCode en android/app/build.gradle');
}
gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);

if (!/versionName\s+["'][^"']*["']/.test(gradle)) {
  throw new Error('No se encontró versionName en android/app/build.gradle');
}
gradle = gradle.replace(/versionName\s+["'][^"']*["']/, `versionName "${versionName}"`);

if (keystorePath && !gradle.includes('signingConfigs {')) {
  const signingBlock = `    signingConfigs {
        release {
            storeFile file(System.getenv("KEYSTORE_PATH"))
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PASSWORD")
        }
    }
    buildTypes {`;

  if (!/\n\s*buildTypes\s*\{/.test(gradle)) {
    throw new Error('No se encontró el bloque buildTypes en android/app/build.gradle');
  }
  gradle = gradle.replace(/\n\s*buildTypes\s*\{/, `\n${signingBlock}`);

  const releaseRegex = /(buildTypes\s*\{[\s\S]*?release\s*\{)/;
  if (!releaseRegex.test(gradle)) {
    throw new Error('No se encontró buildTypes.release en android/app/build.gradle');
  }
  gradle = gradle.replace(releaseRegex, `$1\n            signingConfig signingConfigs.release`);
  console.log('signingConfigs.release inyectado en build.gradle');
}

fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log(`build.gradle actualizado: versionName=${versionName}, versionCode=${versionCode}`);
