package __PKG__;

import android.annotation.TargetApi;
import android.content.Context;
import android.content.pm.PackageManager;
import android.health.connect.AggregateRecordsGroupedByPeriodResponse;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.LocalTimeRangeFilter;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.StepsRecord;
import android.health.connect.datatypes.WeightRecord;
import android.os.Build;
import android.os.OutcomeReceiver;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Pasos y peso desde Health Connect (parte de Android desde la versión 14). Samsung Health los
 * comparte ahí. Solo lee: la app no pide permiso para escribir ni para ningún otro dato.
 * Lo copia scripts/patch-android.mjs al proyecto; lo usa www/health.js por AndroidNative.
 */
@TargetApi(34)
final class HealthBridge {
    static final String STEPS = "android.permission.health.READ_STEPS";
    static final String WEIGHT = "android.permission.health.READ_WEIGHT";

    interface Out {
        void send(JSONObject message);
    }

    private HealthBridge() {
    }

    private static boolean has(Context c, String permission) {
        return c.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    /** "no": este teléfono no lo tiene; "ask": sin permiso; "part": uno de los dos; "ok": ambos. */
    static String status(Context c) {
        if (Build.VERSION.SDK_INT < 34 || c.getSystemService(HealthConnectManager.class) == null) return "no";
        boolean steps = has(c, STEPS);
        boolean weight = has(c, WEIGHT);
        return steps && weight ? "ok" : steps || weight ? "part" : "ask";
    }

    /** Pasos por día y pesos de los últimos días. Lo que no tenga permiso o falle va en null. */
    static void read(Context c, int days, Out out) {
        JSONObject msg = new JSONObject();
        HealthConnectManager health = c.getSystemService(HealthConnectManager.class);
        readSteps(c, health, days, msg, () -> readWeights(c, health, days, msg, () -> out.send(msg)));
    }

    private static void put(JSONObject msg, String key, Object value) {
        try {
            msg.put(key, value);
        } catch (JSONException ignored) {
        }
    }

    private static void readSteps(Context c, HealthConnectManager health, int days, JSONObject msg, Runnable next) {
        if (!has(c, STEPS)) {
            next.run();
            return;
        }
        try {
            LocalDate today = LocalDate.now();
            // El total de cada día lo arma Health Connect: si dos apps cuentan los mismos pasos, no los suma dos veces
            AggregateRecordsRequest<Long> request = new AggregateRecordsRequest.Builder<Long>(
                new LocalTimeRangeFilter.Builder()
                    .setStartTime(today.minusDays(days - 1L).atStartOfDay())
                    .setEndTime(today.plusDays(1).atStartOfDay())
                    .build())
                .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL)
                .build();
            health.aggregateGroupByPeriod(request, Period.ofDays(1), c.getMainExecutor(),
                new OutcomeReceiver<List<AggregateRecordsGroupedByPeriodResponse<Long>>, HealthConnectException>() {
                    @Override
                    public void onResult(List<AggregateRecordsGroupedByPeriodResponse<Long>> result) {
                        JSONArray list = new JSONArray();
                        for (AggregateRecordsGroupedByPeriodResponse<Long> day : result) {
                            Long total = day.get(StepsRecord.STEPS_COUNT_TOTAL);
                            if (total == null) continue;
                            JSONObject o = new JSONObject();
                            put(o, "d", day.getStartTime().toLocalDate().toString());
                            put(o, "n", total);
                            list.put(o);
                        }
                        put(msg, "steps", list);
                        next.run();
                    }

                    @Override
                    public void onError(HealthConnectException e) {
                        put(msg, "error", "pasos: " + e.getMessage());
                        next.run();
                    }
                });
        } catch (RuntimeException e) {
            put(msg, "error", "pasos: " + e.getMessage());
            next.run();
        }
    }

    private static void readWeights(Context c, HealthConnectManager health, int days, JSONObject msg, Runnable next) {
        if (!has(c, WEIGHT)) {
            next.run();
            return;
        }
        try {
            ReadRecordsRequestUsingFilters<WeightRecord> request = new ReadRecordsRequestUsingFilters.Builder<>(WeightRecord.class)
                .setTimeRangeFilter(new TimeInstantRangeFilter.Builder()
                    .setStartTime(Instant.now().minus(days, ChronoUnit.DAYS))
                    .setEndTime(Instant.now())
                    .build())
                .build();
            health.readRecords(request, c.getMainExecutor(),
                new OutcomeReceiver<ReadRecordsResponse<WeightRecord>, HealthConnectException>() {
                    @Override
                    public void onResult(ReadRecordsResponse<WeightRecord> result) {
                        JSONArray list = new JSONArray();
                        for (WeightRecord w : result.getRecords()) {
                            JSONObject o = new JSONObject();
                            put(o, "id", w.getMetadata().getId());
                            put(o, "t", w.getTime().toEpochMilli());
                            put(o, "kg", w.getWeight().getInGrams() / 1000.0);
                            put(o, "app", w.getMetadata().getDataOrigin().getPackageName());
                            list.put(o);
                        }
                        put(msg, "weights", list);
                        next.run();
                    }

                    @Override
                    public void onError(HealthConnectException e) {
                        put(msg, "error", "peso: " + e.getMessage());
                        next.run();
                    }
                });
        } catch (RuntimeException e) {
            put(msg, "error", "peso: " + e.getMessage());
            next.run();
        }
    }
}
