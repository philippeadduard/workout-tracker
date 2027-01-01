package __PKG__;

import android.annotation.TargetApi;
import android.content.Context;
import android.content.pm.PackageManager;
import android.health.connect.AggregateRecordsGroupedByDurationResponse;
import android.health.connect.AggregateRecordsGroupedByPeriodResponse;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.LocalTimeRangeFilter;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.BloodPressureRecord;
import android.health.connect.datatypes.BodyFatRecord;
import android.health.connect.datatypes.HeartRateRecord;
import android.health.connect.datatypes.InstantRecord;
import android.health.connect.datatypes.OxygenSaturationRecord;
import android.health.connect.datatypes.SleepSessionRecord;
import android.health.connect.datatypes.StepsRecord;
import android.health.connect.datatypes.WeightRecord;
import android.os.Build;
import android.os.OutcomeReceiver;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Pasos, sueño, peso, % de grasa, pulso, oxígeno y presión desde Health Connect (parte de Android desde la versión 14). Samsung Health los
 * comparte ahí. Solo lee: la app no pide permiso para escribir ni para ningún otro dato.
 * Lo copia scripts/patch-android.mjs al proyecto; lo usa www/health.js por AndroidNative.
 */
@TargetApi(34)
final class HealthBridge {
    static final String STEPS = "android.permission.health.READ_STEPS";
    static final String WEIGHT = "android.permission.health.READ_WEIGHT";
    static final String FAT = "android.permission.health.READ_BODY_FAT";
    static final String SLEEP = "android.permission.health.READ_SLEEP";
    static final String HEART = "android.permission.health.READ_HEART_RATE";
    static final String OXYGEN = "android.permission.health.READ_OXYGEN_SATURATION";
    static final String PRESSURE = "android.permission.health.READ_BLOOD_PRESSURE";
    static final String[] ALL = { STEPS, WEIGHT, FAT, SLEEP, HEART, OXYGEN, PRESSURE };

    interface Out {
        void send(JSONObject message);
    }

    private HealthBridge() {
    }

    private static boolean has(Context c, String permission) {
        return c.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    /** "no": este teléfono no lo tiene; "ask": sin permiso; "part": solo algunos; "ok": todos. */
    static String status(Context c) {
        if (Build.VERSION.SDK_INT < 34 || c.getSystemService(HealthConnectManager.class) == null) return "no";
        int given = 0;
        for (String p : ALL) if (has(c, p)) given++;
        return given == ALL.length ? "ok" : given > 0 ? "part" : "ask";
    }

    /** El permiso de sueño solo: se sumó después, y a quien ya estaba conectado le falta. */
    static String sleepStatus(Context c) {
        return has(c, SLEEP) ? "ok" : "ask";
    }

    /** Pulso, oxígeno y presión: se sumaron después. "ask" si no dio ninguno; con alguno basta, el resto lo eligió así. */
    static String vitalsStatus(Context c) {
        return has(c, HEART) || has(c, OXYGEN) || has(c, PRESSURE) ? "ok" : "ask";
    }

    /** Todo lo de los últimos días. Lo que no tenga permiso o falle va en null. */
    static void read(Context c, int days, Out out) {
        JSONObject msg = new JSONObject();
        HealthConnectManager health = c.getSystemService(HealthConnectManager.class);
        readSteps(c, health, days, msg, () ->
            readList(c, health, days, msg, WEIGHT, WeightRecord.class, "weights", (r) -> r.getWeight().getInGrams() / 1000.0, () ->
                readList(c, health, days, msg, FAT, BodyFatRecord.class, "fats", (r) -> r.getPercentage().getValue(), () ->
                    readSleep(c, health, days, msg, () ->
                        readPulse(c, health, days, msg, () ->
                            readLastPulse(c, health, msg, () ->
                                readList(c, health, days, msg, OXYGEN, OxygenSaturationRecord.class, "oxygen", (r) -> r.getPercentage().getValue(), () ->
                                    readPressure(c, health, days, msg, () ->
                                        out.send(msg)))))))));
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
                        put(msg, "error", "steps: " + e.getMessage());
                        next.run();
                    }
                });
        } catch (RuntimeException e) {
            put(msg, "error", "steps: " + e.getMessage());
            next.run();
        }
    }

    /** Sesiones de sueño: inicio, fin y cuánto de cada etapa, en milisegundos. Las arma www/sleep.js por noche. */
    private static void readSleep(Context c, HealthConnectManager health, int days, JSONObject msg, Runnable next) {
        if (!has(c, SLEEP)) {
            next.run();
            return;
        }
        try {
            ReadRecordsRequestUsingFilters<SleepSessionRecord> request = new ReadRecordsRequestUsingFilters.Builder<>(SleepSessionRecord.class)
                .setTimeRangeFilter(new TimeInstantRangeFilter.Builder()
                    .setStartTime(Instant.now().minus(days, ChronoUnit.DAYS))
                    .setEndTime(Instant.now())
                    .build())
                .build();
            health.readRecords(request, c.getMainExecutor(),
                new OutcomeReceiver<ReadRecordsResponse<SleepSessionRecord>, HealthConnectException>() {
                    @Override
                    public void onResult(ReadRecordsResponse<SleepSessionRecord> result) {
                        JSONArray list = new JSONArray();
                        for (SleepSessionRecord r : result.getRecords()) {
                            long awake = 0;
                            long deep = 0;
                            long rem = 0;
                            long light = 0;
                            for (SleepSessionRecord.Stage stage : r.getStages()) {
                                long ms = stage.getEndTime().toEpochMilli() - stage.getStartTime().toEpochMilli();
                                switch (stage.getType()) {
                                    case SleepSessionRecord.StageType.STAGE_TYPE_AWAKE:
                                    case SleepSessionRecord.StageType.STAGE_TYPE_AWAKE_IN_BED:
                                    case SleepSessionRecord.StageType.STAGE_TYPE_AWAKE_OUT_OF_BED:
                                        awake += ms;
                                        break;
                                    case SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_DEEP:
                                        deep += ms;
                                        break;
                                    case SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_REM:
                                        rem += ms;
                                        break;
                                    case SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_LIGHT:
                                        light += ms;
                                        break;
                                    default:
                                        break;
                                }
                            }
                            JSONObject o = new JSONObject();
                            put(o, "s", r.getStartTime().toEpochMilli());
                            put(o, "e", r.getEndTime().toEpochMilli());
                            put(o, "aw", awake);
                            put(o, "de", deep);
                            put(o, "re", rem);
                            put(o, "li", light);
                            put(o, "app", r.getMetadata().getDataOrigin().getPackageName());
                            list.put(o);
                        }
                        put(msg, "sleep", list);
                        next.run();
                    }

                    @Override
                    public void onError(HealthConnectException e) {
                        put(msg, "error", "sleep: " + e.getMessage());
                        next.run();
                    }
                });
        } catch (RuntimeException e) {
            put(msg, "error", "sleep: " + e.getMessage());
            next.run();
        }
    }

    /** Pulso por hora: mínimo, máximo y promedio. Las horas sin mediciones no van. */
    private static void readPulse(Context c, HealthConnectManager health, int days, JSONObject msg, Runnable next) {
        if (!has(c, HEART)) {
            next.run();
            return;
        }
        try {
            AggregateRecordsRequest<Long> request = new AggregateRecordsRequest.Builder<Long>(
                new TimeInstantRangeFilter.Builder()
                    .setStartTime(LocalDate.now().minusDays(days - 1L).atStartOfDay(ZoneId.systemDefault()).toInstant())
                    .setEndTime(Instant.now())
                    .build())
                .addAggregationType(HeartRateRecord.BPM_MIN)
                .addAggregationType(HeartRateRecord.BPM_MAX)
                .addAggregationType(HeartRateRecord.BPM_AVG)
                .build();
            health.aggregateGroupByDuration(request, Duration.ofHours(1), c.getMainExecutor(),
                new OutcomeReceiver<List<AggregateRecordsGroupedByDurationResponse<Long>>, HealthConnectException>() {
                    @Override
                    public void onResult(List<AggregateRecordsGroupedByDurationResponse<Long>> result) {
                        JSONArray list = new JSONArray();
                        for (AggregateRecordsGroupedByDurationResponse<Long> hour : result) {
                            Long min = hour.get(HeartRateRecord.BPM_MIN);
                            Long max = hour.get(HeartRateRecord.BPM_MAX);
                            Long avg = hour.get(HeartRateRecord.BPM_AVG);
                            if (min == null || max == null || avg == null) continue;
                            JSONObject o = new JSONObject();
                            put(o, "t", hour.getStartTime().toEpochMilli());
                            put(o, "min", min);
                            put(o, "max", max);
                            put(o, "avg", avg);
                            list.put(o);
                        }
                        put(msg, "pulse", list);
                        next.run();
                    }

                    @Override
                    public void onError(HealthConnectException e) {
                        put(msg, "error", "pulse: " + e.getMessage());
                        next.run();
                    }
                });
        } catch (RuntimeException e) {
            put(msg, "error", "pulse: " + e.getMessage());
            next.run();
        }
    }

    /** La última medición de pulso, entre los registros más nuevos del último día. */
    private static void readLastPulse(Context c, HealthConnectManager health, JSONObject msg, Runnable next) {
        if (!has(c, HEART)) {
            next.run();
            return;
        }
        try {
            ReadRecordsRequestUsingFilters<HeartRateRecord> request = new ReadRecordsRequestUsingFilters.Builder<>(HeartRateRecord.class)
                .setTimeRangeFilter(new TimeInstantRangeFilter.Builder()
                    .setStartTime(Instant.now().minus(1, ChronoUnit.DAYS))
                    .setEndTime(Instant.now())
                    .build())
                .setAscending(false)
                .setPageSize(50)
                .build();
            health.readRecords(request, c.getMainExecutor(),
                new OutcomeReceiver<ReadRecordsResponse<HeartRateRecord>, HealthConnectException>() {
                    @Override
                    public void onResult(ReadRecordsResponse<HeartRateRecord> result) {
                        long time = 0;
                        long bpm = 0;
                        for (HeartRateRecord r : result.getRecords()) {
                            for (HeartRateRecord.HeartRateSample s : r.getSamples()) {
                                if (s.getTime().toEpochMilli() <= time) continue;
                                time = s.getTime().toEpochMilli();
                                bpm = s.getBeatsPerMinute();
                            }
                        }
                        if (time > 0) {
                            JSONObject o = new JSONObject();
                            put(o, "t", time);
                            put(o, "v", bpm);
                            put(msg, "last", o);
                        }
                        next.run();
                    }

                    @Override
                    public void onError(HealthConnectException e) {
                        put(msg, "error", "last: " + e.getMessage());
                        next.run();
                    }
                });
        } catch (RuntimeException e) {
            put(msg, "error", "last: " + e.getMessage());
            next.run();
        }
    }

    private static void readPressure(Context c, HealthConnectManager health, int days, JSONObject msg, Runnable next) {
        if (!has(c, PRESSURE)) {
            next.run();
            return;
        }
        try {
            ReadRecordsRequestUsingFilters<BloodPressureRecord> request = new ReadRecordsRequestUsingFilters.Builder<>(BloodPressureRecord.class)
                .setTimeRangeFilter(new TimeInstantRangeFilter.Builder()
                    .setStartTime(Instant.now().minus(days, ChronoUnit.DAYS))
                    .setEndTime(Instant.now())
                    .build())
                .build();
            health.readRecords(request, c.getMainExecutor(),
                new OutcomeReceiver<ReadRecordsResponse<BloodPressureRecord>, HealthConnectException>() {
                    @Override
                    public void onResult(ReadRecordsResponse<BloodPressureRecord> result) {
                        JSONArray list = new JSONArray();
                        for (BloodPressureRecord r : result.getRecords()) {
                            JSONObject o = new JSONObject();
                            put(o, "t", r.getTime().toEpochMilli());
                            put(o, "s", r.getSystolic().getInMillimetersOfMercury());
                            put(o, "d", r.getDiastolic().getInMillimetersOfMercury());
                            list.put(o);
                        }
                        put(msg, "pressure", list);
                        next.run();
                    }

                    @Override
                    public void onError(HealthConnectException e) {
                        put(msg, "error", "pressure: " + e.getMessage());
                        next.run();
                    }
                });
        } catch (RuntimeException e) {
            put(msg, "error", "pressure: " + e.getMessage());
            next.run();
        }
    }

    private interface Value<T> {
        double of(T record);
    }

    /** Mediciones sueltas (peso, grasa u oxígeno): id, hora, valor y la app que la anotó. */
    private static <T extends InstantRecord> void readList(Context c, HealthConnectManager health, int days, JSONObject msg,
                                                           String permission, Class<T> type, String key, Value<T> value, Runnable next) {
        if (!has(c, permission)) {
            next.run();
            return;
        }
        try {
            ReadRecordsRequestUsingFilters<T> request = new ReadRecordsRequestUsingFilters.Builder<>(type)
                .setTimeRangeFilter(new TimeInstantRangeFilter.Builder()
                    .setStartTime(Instant.now().minus(days, ChronoUnit.DAYS))
                    .setEndTime(Instant.now())
                    .build())
                .build();
            health.readRecords(request, c.getMainExecutor(),
                new OutcomeReceiver<ReadRecordsResponse<T>, HealthConnectException>() {
                    @Override
                    public void onResult(ReadRecordsResponse<T> result) {
                        JSONArray list = new JSONArray();
                        for (T r : result.getRecords()) {
                            JSONObject o = new JSONObject();
                            put(o, "t", r.getTime().toEpochMilli());
                            put(o, "v", value.of(r));
                            put(o, "app", r.getMetadata().getDataOrigin().getPackageName());
                            list.put(o);
                        }
                        put(msg, key, list);
                        next.run();
                    }

                    @Override
                    public void onError(HealthConnectException e) {
                        put(msg, "error", key + ": " + e.getMessage());
                        next.run();
                    }
                });
        } catch (RuntimeException e) {
            put(msg, "error", key + ": " + e.getMessage());
            next.run();
        }
    }
}
