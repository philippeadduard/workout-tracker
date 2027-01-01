import fs from 'node:fs';
import path from 'node:path';

const gradlePath = path.join('android', 'app', 'build.gradle');
const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
const javaRootDir = path.join('android', 'app', 'src', 'main', 'java');
const appJsPath = path.join('www', 'app.js');

const versionName = (process.env.VERSION_NAME || '1.1.0').replace(/^v/i, '').trim();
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
  console.log('android/app/build.gradle aún no existe; saltando paso de Android.');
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

// 3. Permisos + adjustResize en AndroidManifest.xml (idempotente y seguro)
if (fs.existsSync(manifestPath)) {
  try {
    let manifest = fs.readFileSync(manifestPath, 'utf8');
    let changed = false;

    // CAMERA: escáner de códigos de barras (Android pregunta la primera vez que se usa).
    // USE_EXACT_ALARM: el aviso de ayuno cumplido llega a la hora justa. Sin él, Android 14 o
    // superior puede atrasarlo hasta una hora.
    for (const perm of ['VIBRATE', 'USE_EXACT_ALARM', 'CAMERA']) {
      if (manifest.includes(`android.permission.${perm}"`)) continue;
      const updated = manifest.replace(
        /<application\b/,
        `<uses-permission android:name="android.permission.${perm}" />\n\n    <application`
      );
      if (updated !== manifest) {
        manifest = updated;
        changed = true;
      }
    }

    // Sin cámara la app se puede instalar igual: el escáner es opcional
    if (!manifest.includes('android.hardware.camera"')) {
      const updated = manifest.replace(
        /<application\b/,
        '<uses-feature android:name="android.hardware.camera" android:required="false" />\n\n    <application'
      );
      if (updated !== manifest) {
        manifest = updated;
        changed = true;
      }
    }

    if (manifest.includes('android:name=".MainActivity"')) {
      if (/android:windowSoftInputMode="[^"]*"/.test(manifest)) {
        const updated = manifest.replace(
          /android:windowSoftInputMode="[^"]*"/,
          'android:windowSoftInputMode="adjustResize"'
        );
        if (updated !== manifest) {
          manifest = updated;
          changed = true;
        }
      } else {
        const updated = manifest.replace(
          /(<activity[^>]*android:name="\.MainActivity"[^>]*)/,
          '$1\n            android:windowSoftInputMode="adjustResize"'
        );
        if (updated !== manifest) {
          manifest = updated;
          changed = true;
        }
      }
    }

    // Desde Android 11 hay que declarar que se usará la app de cámara. Sin esto, Capacitor no la
    // encuentra y todos los "Sacar foto" abren la galería.
    if (!manifest.includes('android.media.action.IMAGE_CAPTURE')) {
      manifest = manifest.replace(/<application\b/, `<queries>
        <intent>
            <action android:name="android.media.action.IMAGE_CAPTURE" />
        </intent>
    </queries>

    <application`);
      changed = true;
    }

    // Health Connect: solo leer pasos, sueño, peso, % de grasa, pulso, oxígeno y presión (scripts/HealthBridge.java). Android exige además una
    // pantalla que explique el permiso; sin ella, ni siquiera lo pregunta.
    if (!manifest.includes('cl.adduard.workoutsamsung')) {
      // Para saber si está la app acompañante (scripts/BodyBridge.java)
      manifest = manifest.replace(/<application\b/, `<queries>
        <package android:name="cl.adduard.workoutsamsung" />
    </queries>

    <application`);
      changed = true;
    }

    if (!manifest.includes('health.READ_STEPS')) {
      manifest = manifest
        .replace(/<application\b/, `<uses-permission android:name="android.permission.health.READ_STEPS" />
    <uses-permission android:name="android.permission.health.READ_WEIGHT" />
    <uses-permission android:name="android.permission.health.READ_BODY_FAT" />
    <uses-permission android:name="android.permission.health.READ_SLEEP" />
    <uses-permission android:name="android.permission.health.READ_HEART_RATE" />
    <uses-permission android:name="android.permission.health.READ_OXYGEN_SATURATION" />
    <uses-permission android:name="android.permission.health.READ_BLOOD_PRESSURE" />

    <application`)
        .replace('</application>', `    <activity-alias
            android:name=".HealthPermissionUsage"
            android:exported="true"
            android:permission="android.permission.START_VIEW_PERMISSION_USAGE"
            android:targetActivity=".MainActivity">
            <intent-filter>
                <action android:name="android.intent.action.VIEW_PERMISSION_USAGE" />
                <category android:name="android.intent.category.HEALTH_PERMISSIONS" />
            </intent-filter>
        </activity-alias>
    </application>`);
      changed = true;
    }

    if (changed) {
      fs.writeFileSync(manifestPath, manifest, 'utf8');
      console.log('AndroidManifest.xml actualizado (permisos + adjustResize).');
    }
  } catch (err) {
    console.warn('WARN: No se pudo parchar AndroidManifest.xml:', err.message);
  }
}

// 3a. Diálogos nativos (hora, fecha, listas) oscuros y con el rojo de la app
const stylesPath = path.join('android', 'app', 'src', 'main', 'res', 'values', 'styles.xml');
if (fs.existsSync(stylesPath)) {
  const xml = fs.readFileSync(stylesPath, 'utf8');
  if (!xml.includes('#FF4655')) {
    const updated = xml.replace(
      /(<style name="AppTheme\.NoActionBar" parent=")Theme\.AppCompat\.DayNight\.NoActionBar(">)/,
      '$1Theme.AppCompat.NoActionBar$2\n        <item name="colorAccent">#FF4655</item>'
    );
    if (updated !== xml) {
      fs.writeFileSync(stylesPath, updated, 'utf8');
      console.log('styles.xml actualizado (diálogos oscuros).');
    } else {
      console.warn('WARN: styles.xml cambió de forma; los diálogos quedan con el tema por defecto.');
    }
  }
}

// 3a. Logo: ícono del celular, ícono temático y pantalla de carga (imágenes en logo/res)
const androidRes = path.join('android', 'app', 'src', 'main', 'res');
if (fs.existsSync(androidRes)) {
  const LOGO_BG = '#121417';
  for (const dir of fs.readdirSync(androidRes)) {
    if (dir.startsWith('drawable')) fs.rmSync(path.join(androidRes, dir, 'splash.png'), { force: true });
  }
  fs.cpSync(path.join('logo', 'res'), androidRes, { recursive: true });
  const put = (file, body) => {
    fs.mkdirSync(path.dirname(path.join(androidRes, file)), { recursive: true });
    fs.writeFileSync(path.join(androidRes, file), `<?xml version="1.0" encoding="utf-8"?>\n${body}\n`, 'utf8');
  };
  const adaptive = `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>`;
  put('mipmap-anydpi-v26/ic_launcher.xml', adaptive);
  put('mipmap-anydpi-v26/ic_launcher_round.xml', adaptive);
  put('values/ic_launcher_background.xml', `<resources>\n    <color name="ic_launcher_background">${LOGO_BG}</color>\n</resources>`);
  put('drawable/splash.xml', `<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item><color android:color="${LOGO_BG}"/></item>
    <item><bitmap android:src="@drawable/splash_logo" android:gravity="center"/></item>
</layer-list>`);
  const launch = path.join(androidRes, 'values', 'styles.xml');
  const css = fs.readFileSync(launch, 'utf8');
  const spot = '<item name="android:background">@drawable/splash</item>';
  if (css.includes('windowSplashScreenBackground')) { /* ya está */ } else if (css.includes(spot)) {
    fs.writeFileSync(launch, css.replace(spot, `${spot}
        <item name="windowSplashScreenBackground">@color/ic_launcher_background</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/splash_icon</item>`), 'utf8');
  } else {
    console.warn('WARN: styles.xml cambió de forma; la pantalla de carga queda con el fondo por defecto.');
  }
  console.log('Logo de la app puesto en Android.');
}

// 3b. Icono blanco para la barra de estado (aviso de ayuno cumplido)
const resDir = path.join('android', 'app', 'src', 'main', 'res', 'drawable');
fs.mkdirSync(resDir, { recursive: true });
fs.writeFileSync(path.join(resDir, 'ic_stat_workout.xml'), `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M2,9.5h2v5h-2zM5,6.5h3v11h-3zM8,11h8v2h-8zM16,6.5h3v11h-3zM20,9.5h2v5h-2z" />
</vector>
`, 'utf8');

// 4. Puente nativo en MainActivity.java (Keep Awake, Háptica, OLED bars, bloqueo zoom)
function findMainActivity(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

const mainActivityPath = findMainActivity(javaRootDir);
if (mainActivityPath) {
  try {
    const orig = fs.readFileSync(mainActivityPath, 'utf8');
    if (orig.includes('AndroidNative')) {
      console.log('MainActivity.java ya contiene AndroidNative; saltando.');
    } else if (orig.includes('extends BridgeActivity')) {
      const pkgMatch = orig.match(/^package\s+([^;]+);/m);
      const pkgLine = pkgMatch ? `package ${pkgMatch[1]};` : 'package cl.adduard.workouttracker;';

      const patchedJava = `${pkgLine}

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private boolean nativeBridgeAdded = false;
    private boolean keepAwakeEnabled = false;
    private static final int HEALTH_REQUEST = 7341;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applySystemBars("#0b0c0e");
        ensureNativeBridge();
        registerBackHandler();
    }

    /**
     * Botón o gesto atrás. Sin esto Android cierra la app siempre, porque Capacitor no lo
     * maneja. La app decide en window.wtHandleBack (www/app.js): cierra la ventana abierta o
     * vuelve a la pantalla anterior y responde true; si responde false, la app pasa al fondo
     * sin cerrarse, así no se pierde el entrenamiento en curso.
     */
    private void registerBackHandler() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = bridge != null ? bridge.getWebView() : null;
                if (webView == null) {
                    moveTaskToBack(true);
                    return;
                }
                webView.evaluateJavascript(
                    "(function(){try{return window.wtHandleBack?window.wtHandleBack()===true:false}catch(e){console.error(e);return false}})()",
                    (value) -> {
                        if (!"true".equals(value)) moveTaskToBack(true);
                    }
                );
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        ensureNativeBridge();
        applyKeepAwake(keepAwakeEnabled);
    }

    private void ensureNativeBridge() {
        if (this.bridge == null) return;
        WebView webView = this.bridge.getWebView();
        if (webView == null) return;

        if (!nativeBridgeAdded) {
            nativeBridgeAdded = true;
            webView.addJavascriptInterface(new AndroidNativeBridge(), "AndroidNative");
            webView.setBackgroundColor(Color.BLACK);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            WebSettings settings = webView.getSettings();
            if (settings != null) {
                settings.setSupportZoom(false);
                settings.setBuiltInZoomControls(false);
                settings.setDisplayZoomControls(false);
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void applySystemBars(String hexColor) {
        try {
            int color = Color.parseColor(hexColor);
            Window window = getWindow();
            if (window == null) return;
            window.setBackgroundDrawable(new ColorDrawable(color));
            if (Build.VERSION.SDK_INT < 35) {
                window.setStatusBarColor(color);
                window.setNavigationBarColor(color);
            }
            View decor = window.getDecorView();
            if (decor != null) {
                WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(window, decor);
                if (ctrl != null) {
                    ctrl.setAppearanceLightStatusBars(false);
                    ctrl.setAppearanceLightNavigationBars(false);
                }
            }
            if (this.bridge != null && this.bridge.getWebView() != null) {
                this.bridge.getWebView().setBackgroundColor(color);
            }
        } catch (Throwable ignored) {
        }
    }

    private void applyKeepAwake(boolean enabled) {
        keepAwakeEnabled = enabled;
        try {
            Window window = getWindow();
            if (window == null) return;
            if (enabled) {
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        } catch (Throwable ignored) {
        }
    }

    @SuppressWarnings("deprecation")
    private void triggerHaptic(String kind) {
        try {
            View target = (this.bridge != null && this.bridge.getWebView() != null)
                ? this.bridge.getWebView()
                : getWindow().getDecorView();

            if (target != null) {
                if ("success".equals(kind)) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        target.performHapticFeedback(HapticFeedbackConstants.CONFIRM);
                    } else {
                        target.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
                    }
                } else if ("warning".equals(kind) || "error".equals(kind)) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        target.performHapticFeedback(HapticFeedbackConstants.REJECT);
                    } else {
                        target.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
                    }
                } else if ("tick".equals(kind)) {
                    target.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                } else {
                    target.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
                }
            }

            if ("success".equals(kind) || "error".equals(kind) || "warning".equals(kind) || "medium".equals(kind)) {
                Vibrator vib = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (vib != null && vib.hasVibrator()) {
                    long ms = "success".equals(kind) ? 28L : ("error".equals(kind) || "warning".equals(kind) ? 50L : 16L);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        int amp = "success".equals(kind) ? 170 : ("error".equals(kind) || "warning".equals(kind) ? 210 : 110);
                        vib.vibrate(VibrationEffect.createOneShot(ms, amp));
                    } else {
                        vib.vibrate(ms);
                    }
                }
            }
        } catch (Throwable ignored) {
        }
    }

    /** Respuesta para www/health.js. */
    private void sendHealth(JSONObject message) {
        runOnUiThread(() -> {
            WebView webView = bridge != null ? bridge.getWebView() : null;
            if (webView != null) webView.evaluateJavascript("window.wtHealth&&window.wtHealth(" + message + ")", null);
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != HEALTH_REQUEST) return;
        try {
            sendHealth(new JSONObject().put("permission", HealthBridge.status(this)));
        } catch (org.json.JSONException ignored) {
        }
    }

    private final class AndroidNativeBridge {
        @JavascriptInterface
        public String healthStatus() {
            return Build.VERSION.SDK_INT < 34 ? "no" : HealthBridge.status(MainActivity.this);
        }

        @JavascriptInterface
        public String sleepStatus() {
            return Build.VERSION.SDK_INT < 34 ? "no" : HealthBridge.sleepStatus(MainActivity.this);
        }

        @JavascriptInterface
        public String vitalsStatus() {
            return Build.VERSION.SDK_INT < 34 ? "no" : HealthBridge.vitalsStatus(MainActivity.this);
        }

        @JavascriptInterface
        public boolean bodyApp() {
            return BodyBridge.installed(MainActivity.this);
        }

        @JavascriptInterface
        public void bodyRead(final int days) {
            BodyBridge.read(MainActivity.this, days, MainActivity.this::sendHealth);
        }

        @JavascriptInterface
        public void aiPhone(final String id) {
            if (BodyBridge.installed(MainActivity.this)) BodyBridge.phone(MainActivity.this, id);
        }

        @JavascriptInterface
        public void bodyOpen() {
            runOnUiThread(() -> BodyBridge.open(MainActivity.this));
        }

        @JavascriptInterface
        public void healthConnect() {
            if (Build.VERSION.SDK_INT < 34) return;
            runOnUiThread(() -> requestPermissions(HealthBridge.ALL, HEALTH_REQUEST));
        }

        @JavascriptInterface
        public void healthRead(final int days) {
            if (Build.VERSION.SDK_INT < 34) return;
            runOnUiThread(() -> HealthBridge.read(MainActivity.this, days, MainActivity.this::sendHealth));
        }

        @JavascriptInterface
        public void healthSettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS"));
                } catch (RuntimeException ignored) {
                }
            });
        }

        @JavascriptInterface
        public void setKeepAwake(final boolean enabled) {
            runOnUiThread(() -> applyKeepAwake(enabled));
        }

        @JavascriptInterface
        public void haptic(final String kind) {
            runOnUiThread(() -> triggerHaptic(kind != null ? kind : "light"));
        }

        @JavascriptInterface
        public void setSystemBars(final String hexColor) {
            runOnUiThread(() -> applySystemBars(hexColor != null ? hexColor : "#0b0c0e"));
        }
    }
}
`;
      fs.writeFileSync(mainActivityPath, patchedJava, 'utf8');
      for (const file of ['HealthBridge.java', 'BodyBridge.java']) {
        const java = fs.readFileSync(path.join('scripts', file), 'utf8').replace('package __PKG__;', pkgLine);
        fs.writeFileSync(path.join(path.dirname(mainActivityPath), file), java, 'utf8');
      }
      console.log(`MainActivity.java parchado con AndroidNative bridge (${mainActivityPath}).`);
    } else {
      console.warn('WARN: MainActivity.java no extiende BridgeActivity; saltando parche nativo.');
    }
  } catch (err) {
    console.warn('WARN: Error parchando MainActivity.java:', err.message);
  }
} else {
  console.warn('WARN: No se encontró MainActivity.java.');
}
