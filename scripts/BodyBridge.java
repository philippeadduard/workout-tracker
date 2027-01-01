package __PKG__;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Peso, grasa, músculo y lo que mide el reloj, desde la app acompañante (repositorio privado workout-samsung), si está
 * instalada. Aquí no hay nada del kit de Samsung: solo se le pregunta a esa app.
 * Lo copia scripts/patch-android.mjs; lo usa www/health.js por AndroidNative.
 */
final class BodyBridge {
    static final String APP = "cl.adduard.workoutsamsung";

    interface Out {
        void send(JSONObject message);
    }

    private BodyBridge() {
    }

    static boolean installed(Context c) {
        try {
            c.getPackageManager().getPackageInfo(APP, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    static void open(Context c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(APP);
        if (i != null) c.startActivity(i);
    }

    /** Le dice a la acompañante cuál es este teléfono para la IA: desde ahí el dueño le quita el tope por persona. */
    static void phone(Context c, String id) {
        new Thread(() -> {
            try (Cursor ignored = c.getContentResolver().query(Uri.parse("content://" + APP + ".body/ia").buildUpon().appendQueryParameter("id", id).build(), null, null, null, null)) {
                // no hay nada que leer
            } catch (RuntimeException e) {
                // sin la acompañante todo sigue igual
            }
        }, "ia").start();
    }

    /** La lectura puede tardar unos segundos: va en su propio hilo. Una acompañante antigua responde solo las mediciones. */
    static void read(Context c, int days, Out out) {
        new Thread(() -> {
            String state = "error";
            String data = "";
            try (Cursor cur = c.getContentResolver().query(Uri.parse("content://" + APP + ".body/todo?dias=" + days), null, null, null, null)) {
                if (cur != null && cur.moveToFirst()) {
                    state = cur.getString(0);
                    data = cur.getString(1);
                }
            } catch (RuntimeException e) {
                data = String.valueOf(e.getMessage());
            }
            try {
                out.send(new JSONObject().put("body", new JSONObject().put("state", state).put("data", data)));
            } catch (JSONException ignored) {
            }
        }, "body").start();
    }
}
