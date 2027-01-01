'use strict';

// Versión inyectada automáticamente por GitHub Actions desde el tag vX.Y.Z
const APP_VERSION = '3.27.0';
const DEFAULT_REPO = 'philippeadduard/workout-tracker';

// Límite de reps para registrar una serie (abdominales, gemelos, flexiones…).
const MAX_REPS = 200;
const MAX_MINUTES = 600;     // cardio
// Brzycki deja de ser fiable con muchas reps: sobre este límite no se estima 1RM.
const MAX_REPS_1RM = 12;
// Si la app vuelve del segundo plano en otro día y la última serie es más antigua que esto,
// la fecha de registro vuelve a "hoy" (evita partir una sesión que cruza la medianoche).
const STALE_DATE_MS = 3 * 60 * 60 * 1000;
// Días sin respaldo antes de mostrar un recordatorio.
const BACKUP_REMINDER_DAYS = 14;

const INITIAL_SEED = [];        // quien instala parte de cero

// Cinco pestañas abajo, con Coach al centro (sin ella para menores de 18). Hoy (id `comida`) es el inicio: lo del día de un
// vistazo. `parent` es la pestaña a la que pertenece una pantalla: Progreso reparte las suyas con
// la barra de arriba; las que llevan `up` (Ayuno, Historial, Perfil) se abren desde otra y muestran la
// flecha para volver.
const HOME_TAB = 'comida';
const LAYOUT = 27; // cambia solo cuando las pantallas se reordenan: avisa una vez
const TAB_META = {
  comida: { title: 'Comida' },
  ayuno: { title: 'Ayuno', parent: 'comida', up: true },
  entrenar: { title: 'Entrenar' },
  historial: { title: 'Historial', parent: 'entrenar', up: true },
  musculos: { title: 'Progreso', parent: 'progreso' },
  progreso: { title: 'Progreso', parent: 'progreso' },
  nutricion: { title: 'Progreso', parent: 'progreso' },
  cuerpo: { title: 'Progreso', parent: 'progreso' },
  salud: { title: 'Salud' },
  coach: { title: 'Coach' },
  ajustes: { title: 'Perfil', up: true }
};
const lastSection = { progreso: 'musculos' }; // sección a la que vuelve Progreso

let records = [];
let settings = {
  lastBackupAt: 0,
  autoSnapshot: null,
  keepAwake: true,
  haptics: true,
  ambient: true,
  theme: 'oled',
  github_repo: DEFAULT_REPO,
  weightStep: 2.5,
  rankReps: 8,
  selectedExercise: ''
};

let activeTab = HOME_TAB;
let chartMode = 'peso_dia';
let selectedExerciseEntry = '';
let selectedExerciseFilter = '';
let historyViewMode = 'cards';
let pickerMode = 'entry';
let editingSetId = null;
let renamingExerciseName = '';
let pendingImport = null; // { kind: 'csv'|'json', rows: [], settings?: {} }
let confirmCallback = null;
let toastTimer = null;
let toastUndoCallback = null;
let wakeLockSentinel = null;
let progressChart = null;
const overlayStack = [];        // ventanas abiertas en orden: la última es la de arriba
const overlayCloseHooks = {};   // { [id]: fn } se llama al cerrar, sea por ✕, fondo o "atrás"
const tabHistory = [];          // pestañas anteriores para el botón atrás
let lastBackAt = 0;
let fechaElegidaManual = false; // true si el usuario eligió a mano una fecha distinta de hoy

// --- UTILIDADES ---

function uid() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const folded = new Map();     // el mismo nombre se compara miles de veces al calcular los rangos
function foldText(str) {
  const raw = String(str ?? '');
  let out = folded.get(raw);
  if (out === undefined) {
    out = raw.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    if (folded.size > 4000) folded.clear();
    folded.set(raw, out);
  }
  return out;
}

function toTitleCase(str) {
  return String(str ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      // Siglas de 2 a 4 letras escritas en mayúsculas se respetan: TRX, RDL, EZ
      if (/^\p{Lu}{2,4}$/u.test(word)) return word;
      return word
        .toLocaleLowerCase('es')
        .replace(/(^|[\-/(])([\p{L}])/gu, (_, p1, p2) => p1 + p2.toLocaleUpperCase('es'));
    })
    .join(' ');
}

function localISOFromTs(ts) {
  const dt = new Date(ts);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function todayISO() {
  return localISOFromTs(Date.now());
}

function yesterdayISO() {
  const dt = new Date();
  dt.setDate(dt.getDate() - 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseISODate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? '').trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

function normalizeDate(raw) {
  const s = String(raw ?? '').trim();
  // AAAA-M-D, AAAA-MM-DD y también fecha+hora ISO (2026-06-16T10:00:00Z)
  const ymd = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(s);
  if (ymd) {
    const iso = `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
    return parseISODate(iso) ? iso : null;
  }
  // D/M/AAAA, D-M-AAAA, D.M.AAAA y años de 2 dígitos (16/06/26 → 2026)
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(s);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    const iso = `${year}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    return parseISODate(iso) ? iso : null;
  }
  return null;
}

function formatDateDMY(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!match) return String(iso ?? '');
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatDateFriendly(iso) {
  if (iso === todayISO()) return 'Hoy';
  if (iso === yesterdayISO()) return 'Ayer';
  return formatDay(iso);
}

/** "28 dic". El año solo si hace falta para no confundirse. */
function formatDay(iso) {
  return formatDateShort(iso) + farYear(iso);
}

function farYear(iso) {
  const d = parseISODate(iso);
  return d && Math.abs(parseISODate(todayISO()) - d) > 330 * 86400000 ? ` ${d.getFullYear()}` : '';
}

function formatDateShort(iso) {
  const d = parseISODate(iso);
  return d ? `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}` : String(iso ?? '');
}

let nameWords;
/**
 * "Remo Con Barra" se guarda así, pero se muestra "Remo con barra". Solo baja palabras del catálogo que no son
 * un nombre propio: lo que la persona inventó queda como lo escribió. Nunca guardar ni comparar con esto.
 */
function showName(name) {
  const C = window.WTCatalog;
  nameWords ||= new Set([...C.EXERCISES, ...C.CARDIO, ...C.TENDON_EXERCISES].flatMap((e) => e.name.split(' ')));
  return String(name ?? '').split(' ').map((w, i, all) => {
    if (!i || !nameWords.has(w) || /^(TRX|[TVZ]|Arnold|Bayesian|Copenhagen|Pallof|Pendlay|Smith|Zercher|Zottman)$/.test(w) || (w === 'Y' && all[i - 1] === 'En')) return w;
    return w.toLocaleLowerCase('es');
  }).join(' ');
}

/**
 * Acepta "62.5", "62,5", "1.062,5" y "1,062.5": el último separador es el decimal.
 * Antes, en CSV con ";" se borraban todos los puntos y "62.5" se importaba como 625.
 */
function parseNumberFlexible(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  let s = String(raw ?? '').trim().replace(/\s/g, '');
  if (!s) return NaN;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma !== -1 && lastDot !== -1) {
    const decimalSep = lastComma > lastDot ? ',' : '.';
    const thousandsSep = decimalSep === ',' ? '.' : ',';
    s = s.split(thousandsSep).join('').replace(decimalSep, '.');
  } else if (lastComma !== -1) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function roundClean(num) {
  return Math.round(num * 100) / 100;
}

function formatKg(val) {
  if (!Number.isFinite(val)) return '0';
  const r = roundClean(val);
  if (Number.isInteger(r)) return String(r);
  return String(r).replace(/(\.\d*?)0+$/, '$1').replace('.', ',');
}

/** Un decimal con coma: 93,1 */
function fmt1(n) {
  return Number(n).toFixed(1).replace('.', ',');
}

function formatVolume(val) {
  if (!Number.isFinite(val) || val <= 0) return '0 kg';
  return `${Math.round(val).toLocaleString('es-CL')} kg`;
}

/** Dominadas y fondos asistidos: los kilos son lo que ayuda la máquina, así que menos es mejor y no hay 1RM ni volumen. */
const isAssisted = (name) => Boolean(window.WTCatalog.findExercise(name)?.help);
/** Cardio: `reps` son los minutos y `peso` los kilómetros (0 si no los anotó). Sin 1RM, volumen ni rango. */
const isCardio = (name) => Boolean(window.WTCatalog.findExercise(name)?.cardio);
/** Los de tendones se miden en segundos o repeticiones, con o sin kilos. Sin 1RM. */
const isTendon = (name) => window.WTCatalog.tendonsOf(name).length > 0;
const setRm = (r) => (isAssisted(r.ejercicio) || isCardio(r.ejercicio) ? null : calcular1RM(r.peso, r.reps));
const setVolume = (r) => (isAssisted(r.ejercicio) || isCardio(r.ejercicio) ? 0 : r.peso * r.reps);
const cardioMinutes = (rows) => rows.reduce((a, r) => a + (isCardio(r.ejercicio) ? r.reps : 0), 0);
/** Una serie en texto: "60 kg × 8", "30 s" o, en cardio, "20 min, 3,5 km". */
function setText(r) {
  if (isCardio(r.ejercicio)) return `${r.reps} min${r.peso > 0 ? `, ${formatKg(r.peso)} km` : ''}`;
  const timed = isTimed(r.ejercicio);
  if (!r.peso && (timed || isTendon(r.ejercicio))) return `${r.reps} ${timed ? 's' : r.reps === 1 ? 'rep' : 'reps'}`;
  return `${formatKg(r.peso)} kg × ${r.reps}${timed ? ' s' : ''}`;
}
/** "6 series, 20 min de cardio, 3.200 kg": lo que suma un grupo de series. */
function setsText(rows) {
  const min = cardioMinutes(rows);
  const n = rows.filter((r) => !isCardio(r.ejercicio)).length;
  const vol = rows.reduce((a, r) => a + setVolume(r), 0);
  return [n || !min ? `${n} ${n === 1 ? 'serie' : 'series'}` : '', min ? `${min} min de cardio` : '', vol > 0 ? formatVolume(vol) : ''].filter(Boolean).join(', ');
}
/** Si `a` es una marca más dura que `b`, en kilos. */
const harderKg = (name, a, b) => (isAssisted(name) ? a < b : a > b);

function calcular1RM(peso, reps) {
  if (!Number.isFinite(peso) || !Number.isFinite(reps) || peso <= 0 || reps < 1 || reps > MAX_REPS_1RM) {
    return null;
  }
  if (reps === 1) return peso;
  return peso * (36 / (37 - reps));
}

/**
 * Única validación de una serie (formulario, edición, tabla, CSV y JSON).
 * Devuelve { ok: true, value } o { ok: false, error } con el motivo en texto.
 */
function validarSerie(raw) {
  const fecha = normalizeDate(raw.fecha);
  const ejercicio = toTitleCase(raw.ejercicio || '');
  const cardio = isCardio(ejercicio);
  // En cardio la distancia es opcional
  const peso = roundClean(parseNumberFlexible(cardio && !String(raw.peso ?? '').trim() ? 0 : raw.peso));
  const reps = Math.round(parseNumberFlexible(raw.reps));
  if (!fecha) return { ok: false, error: 'fecha inválida' };
  if (!ejercicio) return { ok: false, error: 'falta el ejercicio' };
  if (!Number.isFinite(peso) || peso < 0) return { ok: false, error: cardio ? 'distancia inválida' : 'peso inválido' };
  const max = cardio ? MAX_MINUTES : MAX_REPS;
  if (!Number.isFinite(reps) || reps < 1 || reps > max) {
    return { ok: false, error: `${cardio ? 'los minutos' : 'reps'} deben estar entre 1 y ${max}` };
  }
  return { ok: true, value: { fecha, ejercicio, peso, reps } };
}

function normalizeRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  // Una fecha que no se entiende descarta la serie (antes se guardaba como "hoy").
  const v = validarSerie(raw);
  if (!v.ok) return null;
  return {
    id: raw.id ? String(raw.id) : uid(),
    ...v.value,
    createdAt: Number(raw.createdAt) || Date.now()
  };
}

// --- HÁPTICA, KEEP AWAKE Y TEMA NATIVO ---

function haptic(kind = 'light') {
  if (!settings.haptics) return;

  // 1. Plugin oficial @capacitor/haptics si está compilado en el APK
  try {
    const capHaptics = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
    if (capHaptics) {
      if (kind === 'success' && typeof capHaptics.notification === 'function') {
        capHaptics.notification({ type: 'SUCCESS' }).catch(() => {});
        return;
      }
      if ((kind === 'error' || kind === 'warning') && typeof capHaptics.notification === 'function') {
        capHaptics.notification({ type: 'WARNING' }).catch(() => {});
        return;
      }
      if (kind === 'tick' && typeof capHaptics.selectionChanged === 'function') {
        capHaptics.selectionChanged().catch(() => {});
        return;
      }
      if (typeof capHaptics.impact === 'function') {
        capHaptics.impact({ style: kind === 'medium' ? 'MEDIUM' : 'LIGHT' }).catch(() => {});
        return;
      }
    }
  } catch {}

  // 2. Puente nativo Java en MainActivity.java
  try {
    if (window.AndroidNative && typeof window.AndroidNative.haptic === 'function') {
      window.AndroidNative.haptic(kind);
      return;
    }
  } catch {}

  // 3. Fallback Web Vibration API
  try {
    if (navigator.vibrate) {
      if (kind === 'success') navigator.vibrate([18, 35, 22]);
      else if (kind === 'error' || kind === 'warning') navigator.vibrate([30, 45, 30]);
      else if (kind === 'tick') navigator.vibrate(6);
      else navigator.vibrate(11);
    }
  } catch {}
}

async function applyKeepAwake(enabled) {
  settings.keepAwake = Boolean(enabled);
  await syncScreen();
}

/** La pantalla queda encendida solo con un entrenamiento abierto: el resto del tiempo gasta batería. */
async function syncScreen() {
  const on = settings.keepAwake && Boolean(session);

  const toggle = document.getElementById('toggleKeepAwake');
  if (toggle) toggle.checked = settings.keepAwake;

  // 1. Puente nativo FLAG_KEEP_SCREEN_ON
  try {
    if (window.AndroidNative && typeof window.AndroidNative.setKeepAwake === 'function') {
      window.AndroidNative.setKeepAwake(on);
    }
  } catch {}

  // 2. W3C Screen Wake Lock API (respaldo en navegadores y WebView)
  try {
    if (on) {
      if ('wakeLock' in navigator && !wakeLockSentinel && document.visibilityState === 'visible') {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => {
          wakeLockSentinel = null;
        });
      }
    } else if (wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch {}
}

function applyTheme(themeName) {
  const valid = themeName === 'charcoal' ? 'charcoal' : 'oled';
  settings.theme = valid;
  document.documentElement.setAttribute('data-theme', valid);

  const hex = valid === 'charcoal' ? '#15181e' : '#0b0c0e';
  const meta = document.getElementById('themeColorMeta');
  if (meta) meta.setAttribute('content', hex);

  try {
    if (window.AndroidNative && typeof window.AndroidNative.setSystemBars === 'function') {
      window.AndroidNative.setSystemBars(hex);
    }
  } catch {}

  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeChoice === valid);
  });

  if (progressChart) {
    progressChart.redraw();
  }
}

// --- AVISOS (CON ACCIÓN OPCIONAL) ---

/**
 * action puede ser una función (botón "Deshacer") o { label, fn }.
 * Sin ventanas abiertas el aviso sale abajo, sobre la barra de pestañas, para no tapar el
 * título ni los botones de arriba. Con una ventana abierta sale arriba, donde solo está el
 * fondo oscurecido, para no tapar los botones de la ventana.
 */
function showToast(msg, type = 'success', action = null) {
  const el = document.getElementById('toast');
  const txt = document.getElementById('toastText');
  const act = document.getElementById('toastAction');
  const cb = typeof action === 'function' ? action : action && action.fn;
  txt.textContent = msg;
  toastUndoCallback = cb || null;
  document.getElementById('toastIcon').innerHTML = '';
  act.textContent = (action && action.label) || 'Deshacer';
  act.classList.toggle('hidden', !cb);

  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  const ms = cb ? 5000 : Math.min(5000, Math.max(2500, 1200 + msg.length * 45));
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    toastUndoCallback = null;
  }, ms);
}

// --- VENTANAS (HOJAS Y MODALES) ---

const OVERLAY_Z = 60;

function getOpenOverlayIds() {
  return overlayStack.slice();
}

function openOverlay(id) {
  const el = document.getElementById(id);
  if (!el || !el.classList.contains('hidden')) return;
  overlayStack.push(id);
  // La última en abrirse siempre queda encima
  el.style.zIndex = String(OVERLAY_Z + overlayStack.length);
  el.classList.remove('hidden');
  document.body.classList.add('has-overlay');
}

function closeOverlay(id) {
  const el = document.getElementById(id);
  if (!el || el.classList.contains('hidden')) return;
  el.classList.add('hidden');
  const i = overlayStack.lastIndexOf(id);
  if (i !== -1) overlayStack.splice(i, 1);
  document.body.classList.toggle('has-overlay', overlayStack.length > 0);
  // El teclado no debe quedar abierto sobre la pantalla de atrás
  if (el.contains(document.activeElement) && document.activeElement.blur) document.activeElement.blur();
  if (overlayCloseHooks[id]) overlayCloseHooks[id]();
}

function closeTopOverlay() {
  if (!overlayStack.length) return false;
  const id = overlayStack[overlayStack.length - 1];
  if (id === 'welcome') return welcomeBack();
  if (id === 'modalConfirm') confirmCallback = null;
  if (id === 'modalImport') pendingImport = null;
  closeOverlay(id);
  return true;
}

// --- BOTÓN (O GESTO) ATRÁS ---

const BACK_EXIT_MS = 2000;

/**
 * Devuelve true si la app hizo algo y false si corresponde salir. La llama MainActivity en
 * Android (ver scripts/patch-android.mjs) y el evento popstate en el navegador.
 * Orden: ventana abierta → submodo de la pantalla → pantalla anterior → Hoy → salir
 * con dos toques. Salir solo manda la app al fondo: el entrenamiento en curso sigue ahí.
 */
function handleBack() {
  if (overlayStack.at(-1) === 'sheetFoodPicker' && foodPickerBack()) return true;
  if (closeTopOverlay()) return true;
  if (activeTab === 'entrenar' && trainMode === 'suelta' && !session) {
    trainMode = 'rutinas';
    renderTrain();
    window.scrollTo({ top: 0, behavior: 'instant' });
    return true;
  }
  if (activeTab === 'musculos' && multiMode) {
    multiMode = false;
    multiSelected.clear();
    // Si se entró desde "Por músculos" en Entrenar, se vuelve ahí de una vez
    if (!multiFromTrain) {
      renderMuscles();
      return true;
    }
    multiFromTrain = false;
  }
  if (activeTab !== HOME_TAB) {
    switchTab(tabHistory.pop() || HOME_TAB, { back: true });
    return true;
  }
  if (foodDate) {
    setFoodDate(todayISO());
    return true;
  }
  if (Date.now() - lastBackAt < BACK_EXIT_MS) {
    lastBackAt = 0;
    document.getElementById('toast').classList.remove('show');
    return false;
  }
  lastBackAt = Date.now();
  showToast(session ? 'Tu entrenamiento queda guardado. Atrás otra vez para salir.' : 'Atrás otra vez para salir.', 'info');
  return true;
}

window.wtHandleBack = handleBack;

/**
 * En el navegador (VS Code) el botón atrás sale de la página. Se agrega una entrada propia
 * al historial para que pase primero por handleBack. En el APK no hace falta.
 */
function armBrowserBack() {
  if (window.AndroidNative) return;
  try {
    if (!history.state || !history.state.wt) history.pushState({ wt: true }, '');
  } catch {}
}

function openConfirm(title, desc, yesLabel, onYes) {
  document.getElementById('modalConfirmTitle').textContent = title;
  document.getElementById('modalConfirmDesc').textContent = desc;
  document.getElementById('btnConfirmYes').textContent = yesLabel || 'Confirmar';
  confirmCallback = onYes;
  openOverlay('modalConfirm');
}

// --- CONSULTAS Y CÁLCULOS ---

function getExerciseStats() {
  const map = new Map();
  for (const r of records) {
    let st = map.get(r.ejercicio);
    if (!st) {
      st = { name: r.ejercicio, count: 0, last: r, bestRM: null, maxPeso: r.peso };
      map.set(r.ejercicio, st);
    }
    st.count += 1;
    if (harderKg(r.ejercicio, r.peso, st.maxPeso)) st.maxPeso = r.peso;
    const rm = setRm(r);
    if (rm !== null && (st.bestRM === null || rm > st.bestRM.rm)) {
      st.bestRM = { ...r, rm };
    }
    if (
      r.fecha > st.last.fecha ||
      (r.fecha === st.last.fecha && (r.createdAt || 0) >= (st.last.createdAt || 0))
    ) {
      st.last = r;
    }
  }
  return map;
}

function getExercisesSortedByRecent() {
  const stats = getExerciseStats();
  return Array.from(stats.values()).sort((a, b) => {
    if (a.last.fecha !== b.last.fecha) return b.last.fecha.localeCompare(a.last.fecha);
    return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
  });
}

function getExercisesSortedAlpha() {
  const set = new Set(records.map((r) => r.ejercicio).filter(Boolean));
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
}

function buildPrIdSet() {
  const bestByEx = new Map();
  for (const r of records) {
    const rm = setRm(r);
    if (rm === null) continue;
    const cur = bestByEx.get(r.ejercicio);
    if (!cur || rm > cur.rm || (rm === cur.rm && r.fecha < cur.fecha)) {
      bestByEx.set(r.ejercicio, { id: r.id, rm, fecha: r.fecha });
    }
  }
  return new Set(Array.from(bestByEx.values()).map((v) => v.id));
}

// --- NAVEGACIÓN DE PESTAÑAS ---

const metaOf = (tab) => TAB_META[tab];
const navOf = (tab) => TAB_META[tab].parent || tab;

/** Recuerda de dónde se viene. Cada pestaña aparece una sola vez; Hoy es el inicio. */
function rememberTab(from, to) {
  if (to === HOME_TAB) {
    tabHistory.length = 0;
    return;
  }
  // Ayuno, Historial y Perfil vuelven a la pantalla desde donde se abrieron
  if (metaOf(to).up) {
    const seen = tabHistory.lastIndexOf(to);
    if (seen !== -1) tabHistory.length = seen;
    tabHistory.push(from);
    return;
  }
  if (navOf(from) === navOf(to)) {
    if (tabHistory.at(-1) === to) tabHistory.pop();
    return;
  }
  for (let i = tabHistory.length - 1; i >= 0; i--) {
    if (navOf(tabHistory[i]) === navOf(to) || navOf(tabHistory[i]) === navOf(from)) tabHistory.splice(i, 1);
  }
  tabHistory.push(from);
}

function dropMuscleSelection() {
  multiMode = false;
  multiFromTrain = false;
  multiSelected.clear();
}

// ---------- Animaciones: cortas, y ninguna si el teléfono pide menos movimiento ----------

const calmMotion = () => typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function motion(el, frames, options) {
  if (el && el.animate && !calmMotion()) el.animate(frames, options);
}

const counting = new WeakMap();      // el número a medio subir y el valor al que va

/** El número sube (o baja) hasta el valor que ya está escrito. */
function countUp(el, from = 0) {
  if (!el || calmMotion() || el.childElementCount) return;
  // Si ya venía subiendo, vale su valor final y no el de medio camino
  const mid = counting.get(el);
  const text = mid && mid.last === el.textContent ? mid.text : el.textContent;
  const m = text.match(/\d[\d.]*(,\d+)?/);
  if (!m || /\d.*\s\d/.test(text)) return;   // "7 h 22 min" no sube a medias
  const to = Number(m[0].replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(to) || to === from) return;
  const dec = m[1] ? m[1].length - 1 : 0;
  const write = (n) => text.slice(0, m.index) + n.toFixed(dec).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, m[0].includes('.') || to < 1000 ? '.' : '') + text.slice(m.index + m[0].length);
  const start = performance.now();
  let last = write(from);
  el.textContent = last;
  counting.set(el, { text, last });
  const step = (now) => {
    if (el.textContent !== last) return;   // la pantalla ya escribió otra cosa
    const t = Math.min(1, Math.max(0, (now - start) / 550));
    last = t === 1 ? text : write(from + (to - from) * (1 - (1 - t) ** 3));
    el.textContent = last;
    counting.set(el, { text, last });
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const growBar = (el, from = '0%') => motion(el, [{ width: from }, { width: el.style.width }], { duration: 600, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });

function lightMuscles(root) {
  root.querySelectorAll('.sw-panel.now .slab-body .bm-muscle.worked, .slabs:not(.live) .slab-body .bm-muscle.worked').forEach((p) => motion(p, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }));
}

const POP = [{ transform: 'scale(0.6)' }, { transform: 'scale(1.16)', offset: 0.55 }, { transform: 'none' }];
// En un emblema va en su img: dos movimientos sobre la misma pieza sacan al constante (ambient.js) de la GPU
const popIn = (el, delay = 0) => motion(el, POP, { duration: 320, delay, easing: 'ease-out', fill: 'backwards' });

/** Entra desde un lado: `dir` 1 es desde la derecha, -1 desde la izquierda. */
const slideIn = (el, dir, delay = 0) => motion(el, [{ opacity: 0.15, transform: `translateX(${dir * 22}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, delay, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'backwards' });

/** Las columnas de un gráfico crecen desde abajo, de izquierda a derecha. */
function growColumns(root) {
  root.querySelectorAll('.st-bars, .ft-bars, .hl-mini, .vt-day').forEach((box) => {
    const list = box.querySelectorAll(box.className === 'hl-mini' ? 'i' : 'em');
    list.forEach((el, i) => motion(el, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 420, delay: (i / list.length) * 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'backwards' }));
  });
}

/** La marca de la pestaña elegida se desliza desde la anterior. `rest` es su transform en reposo. */
function slideMark(from, to, pseudoElement, rest) {
  if (!from || !to || from === to || !from.offsetWidth || !to.offsetWidth) return;
  const dx = from.offsetLeft + from.offsetWidth / 2 - to.offsetLeft - to.offsetWidth / 2;
  motion(to, [{ transform: `translateX(${dx}px) ${rest}` }, { transform: rest }], { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', pseudoElement });
}

/** De qué lado entra una pantalla: el de su pestaña. Una subpantalla entra por la derecha y al volver, por la izquierda. */
function enterSide(from, to, back) {
  const nav = [...document.querySelectorAll('.nav-btn')].map((b) => b.dataset.tab);
  const inner = ['musculos', 'progreso', 'nutricion', 'cuerpo'];
  const order = navOf(from) === navOf(to) ? inner : nav;
  const [a, b] = order === inner ? [inner.indexOf(from), inner.indexOf(to)] : [nav.indexOf(navOf(from)), nav.indexOf(navOf(to))];
  return a < 0 || b < 0 || a === b ? (back ? -1 : 1) : Math.sign(b - a);
}

/** Lo que se abre en una hoja de rango: el emblema salta y la barra se llena. */
function rankSheetMotion() {
  const box = document.getElementById('muscleSheetHead');
  popIn(box.querySelector('.ms-tier .rank-badge img'), 120);
  box.querySelectorAll('.xp-bar i').forEach((el) => growBar(el));
}

/** Al entrar a una pantalla: aparece, los números suben y las barras se llenan. */
function enterMotion(view, dir = 0) {
  if (!view || calmMotion()) return;
  if (dir) slideIn(view, dir);
  else motion(view, [{ opacity: 0.2 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  view.querySelectorAll('.kpi-value, .or-pts b, .progress-next b, .fd-big b, .fd-macro b, .mc-kcal b, .pc-stat b, .bh-num, .sl-big b, [data-go-steps] p b').forEach((el) => countUp(el));
  view.querySelectorAll('.xp-bar i, .or-bar i, .mt-bar i, .fd-fill, .bh-track i, .low-bar i, .sl-fill').forEach((el) => growBar(el));
  view.querySelectorAll('.canvas-box canvas').forEach((el) => motion(el, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 700, easing: 'ease-out' }));
  view.querySelectorAll('.bh-mix').forEach((el) => motion(el, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }));
  growColumns(view);
  popIn(view.querySelector('.or-ladder .now .rank-badge img'), 140);
  lightMuscles(view);
}

let enteredOnce = false;

/** Dónde quedó cada pantalla, para volver ahí. Una sesión, Serie suelta y elegir músculos son otra pantalla. */
const tabScroll = new Map();
const scrollKey = () => {
  if (activeTab === 'entrenar') return `entrenar ${session ? session.startedAt : trainMode} ${session ? '' : trainKind}`;
  if (activeTab === 'musculos') return multiMode ? 'armar' : `musculos ${tendonView}`;
  return activeTab === 'comida' ? `comida ${viewDate()}` : activeTab;
};

/** La sección elegida en Progreso. Tendones usa la misma pantalla que Músculos, con la otra figura. */
function markSubtab() {
  const now = activeTab === 'musculos' && tendonView ? 'tendones' : activeTab;
  document.querySelectorAll('[data-subtab]').forEach((b) => {
    const on = b.dataset.subtab === now;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}

function openSubtab(name) {
  if (name !== 'musculos' && name !== 'tendones') { switchTab(name, { keep: true }); return; }
  const tendons = name === 'tendones';
  if (activeTab === 'musculos') {
    if (tendonView === tendons) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    toggleTendons();
    return;
  }
  tendonView = tendons;
  switchTab('musculos', { keep: true });
}

/** `keep`: se vuelve a la pestaña donde estaba (barra de abajo, secciones, atrás). Los accesos directos abren arriba. */
function switchTab(tabName, { back = false, keep = back } = {}) {
  if (!TAB_META[tabName]) return;
  const changed = tabName !== activeTab;
  if (changed) tabScroll.set(scrollKey(), window.scrollY);
  if (changed && !back) rememberTab(activeTab, tabName);
  if (changed && back && tabName === HOME_TAB) tabHistory.length = 0;
  // Salir de Músculos deja la selección de "Armar sesión" a medias: se descarta
  if (changed && activeTab === 'musculos') dropMuscleSelection();
  // Serie suelta es un atajo: al salir, Entrenar vuelve a la rutina
  if (changed && activeTab === 'entrenar') trainMode = 'rutinas';
  const side = changed ? enterSide(activeTab, tabName, back) : 0;
  const wasNav = document.querySelector('.nav-btn.active');
  const wasSub = document.querySelector('.subnav-btn.active');
  activeTab = tabName;

  document.querySelectorAll('.view').forEach((v) => {
    v.classList.toggle('active', v.id === `view-${tabName}`);
  });
  // "Por músculos" se abre desde Entrenar aunque use la figura de Progreso
  const navTab = tabName === 'musculos' && multiFromTrain ? 'entrenar' : navOf(tabName);
  if (lastSection[navTab]) lastSection[navTab] = tabName;
  document.documentElement.dataset.zone = tabName === 'ayuno' ? 'ayuno' : navTab; // color de luz de la pantalla
  markSubtab();
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const isAct = btn.dataset.tab === navTab;
    btn.classList.toggle('active', isAct);
    if (isAct) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  if (changed) {
    slideMark(wasNav, document.querySelector('.nav-btn.active'), '::before', 'translateX(-50%) skewX(-20deg)');
    haptic('tick');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  if (tabName === 'progreso') {
    requestAnimationFrame(() => renderProgress());
  } else if (tabName === 'historial') {
    renderHistory();
  } else if (tabName === 'ajustes') {
    renderPerfil();
  } else if (tabName === 'entrenar') {
    renderTrain();
  } else if (tabName === 'musculos') {
    renderMuscles();
  } else if (tabName === 'cuerpo') {
    requestAnimationFrame(() => renderBody());
  } else if (tabName === 'nutricion') {
    renderFoodTrend();
  } else if (tabName === 'salud') {
    renderSalud();
    syncHealth();
  } else if (tabName === 'comida') {
    renderFood();
  } else if (tabName === 'ayuno') {
    renderFast();
  } else if (tabName === 'coach') {
    checkAiPool();
    renderCoach();
    if (aiChat.length) requestAnimationFrame(coachToEnd);
  }
  renderHeader();
  // El coach abre siempre en lo último de la conversación
  const spot = changed && keep && tabName !== 'coach' ? tabScroll.get(scrollKey()) || 0 : 0;
  const toSpot = () => { if (spot && activeTab === tabName) window.scrollTo({ top: spot, behavior: 'instant' }); };
  toSpot();
  if (changed || !enteredOnce) {
    enteredOnce = true;
    requestAnimationFrame(() => {
      toSpot();                                    // Ejercicios y Salud se dibujan recién en este cuadro
      enterMotion(document.getElementById(`view-${tabName}`), side);
      slideMark(wasSub, document.querySelector('.subnav-btn.active'), '::after', 'skewX(-20deg)');
    });
  }
}

// --- RENDER: TAB ENTRENAR ---

function syncLiveRmPreview() {
  const peso = parseNumberFlexible(document.getElementById('pesoInput').value);
  const reps = Math.round(parseNumberFlexible(document.getElementById('repsInput').value));
  const timed = isTimed(selectedExerciseEntry);
  const cardio = isCardio(selectedExerciseEntry);
  const noRm = timed || cardio || isAssisted(selectedExerciseEntry);
  const rm = noRm ? null : calcular1RM(peso, reps);
  document.querySelector('label[for="repsInput"]').textContent = cardio ? 'Minutos' : timed ? 'Segundos' : 'Repeticiones';
  document.querySelector('label[for="pesoInput"]').innerHTML = cardio ? 'Distancia <span class="unit">km, opcional</span>' : 'Peso <span class="unit">kg</span>';
  const entry = document.querySelector('.entry-card');
  entry.classList.toggle('cardio', cardio);
  entry.classList.toggle('no-km', cardio && !CAT().findExercise(selectedExerciseEntry).km);
  document.getElementById('btnGuardarSerie').textContent = cardio ? 'Guardar cardio' : 'Guardar serie';
  document.getElementById('liveRmPreview').classList.toggle('hidden', noRm);
  let txt = '1RM est.: —';
  if (rm !== null) txt = `1RM est.: ${fmt1(rm)} kg`;
  else if (reps > MAX_REPS_1RM) txt = `1RM est.: — (más de ${MAX_REPS_1RM} reps)`;
  document.getElementById('liveRmPreview').textContent = txt;
}

function updateFechaChipLabel() {
  const iso = document.getElementById('fechaInput').value;
  document.getElementById('fechaPreview').textContent = iso ? formatDateFriendly(iso) : 'Fecha';
  const sessionTitle = document.getElementById('sessionTitle');
  document.getElementById('btnSetToday').classList.toggle('hidden', iso === todayISO());
  if (iso === todayISO()) sessionTitle.textContent = 'Series de hoy';
  else if (iso === yesterdayISO()) sessionTitle.textContent = 'Series de ayer';
  else sessionTitle.textContent = `Series del ${formatDay(iso)}`;
}

/**
 * Si la app quedó abierta en segundo plano y ya es otro día, vuelve la fecha a hoy.
 * No la toca si el usuario eligió otra fecha a mano, ni si la última serie es reciente
 * (una sesión que cruza la medianoche sigue en el mismo día).
 */
function refreshStaleDate() {
  const input = document.getElementById('fechaInput');
  const hoy = todayISO();
  if (fechaElegidaManual || !input.value || input.value === hoy) return;
  const ultimaSerie = records.reduce((max, r) => Math.max(max, r.createdAt || 0), 0);
  if (ultimaSerie && Date.now() - ultimaSerie < STALE_DATE_MS) return;
  input.value = hoy;
  renderEntryPanel();
}

function renderEntryPanel() {
  const stats = getExerciseStats();
  const exercises = getExercisesSortedAlpha();

  if (selectedExerciseEntry && !exercises.includes(selectedExerciseEntry) && exercises.length > 0 && !settings.selectedExercise) {
    selectedExerciseEntry = exercises[0];
  } else if (!selectedExerciseEntry && exercises.length > 0) {
    selectedExerciseEntry = settings.selectedExercise && exercises.includes(settings.selectedExercise)
      ? settings.selectedExercise
      : getExercisesSortedByRecent()[0].name;
  }

  const labelEl = document.getElementById('selectedExerciseLabel');
  const metaEl = document.getElementById('selectedExerciseMeta');
  if (selectedExerciseEntry) {
    labelEl.textContent = showName(selectedExerciseEntry);
    const st = stats.get(selectedExerciseEntry);
    if (st) {
      const rmTxt = st.bestRM ? `, mejor 1RM ${fmt1(st.bestRM.rm)} kg` : '';
      metaEl.textContent = `Última vez ${setText(st.last)}${isTimed(selectedExerciseEntry) ? '' : rmTxt}`;
    } else {
      metaEl.textContent = 'Primera vez con este ejercicio';
    }
  } else {
    labelEl.textContent = 'Elegir ejercicio';
    metaEl.textContent = 'Toca para elegir uno o crearlo';
  }

  renderSelectedExerciseMuscles();
  document.getElementById('btnEditMuscles').classList.toggle('hidden', !selectedExerciseEntry || window.WTCatalog.tendonsOf(selectedExerciseEntry).length > 0 || isCardio(selectedExerciseEntry));
  updateFechaChipLabel();
  syncLiveRmPreview();
  renderTodaySets();
}

function renderTodaySets() {
  const selectedDate = document.getElementById('fechaInput').value || todayISO();
  const container = document.getElementById('todaySetsList');
  const summaryEl = document.getElementById('sessionSummary');
  const prIds = buildPrIdSet();

  const daySets = records
    .filter((r) => r.fecha === selectedDate)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  summaryEl.textContent = setsText(daySets);

  if (daySets.length === 0) {
    container.innerHTML = '<div class="empty-inline">Aún no hay series registradas para esta fecha.</div>';
    return;
  }

  container.innerHTML = '';
  daySets.forEach((r) => {
    const timed = isTimed(r.ejercicio);
    const rm = timed ? null : setRm(r);
    const prBadge = prIds.has(r.id) ? '<span class="pr-badge">★ PR</span>' : '';
    const div = document.createElement('div');
    div.className = 'set-row';
    div.innerHTML = `
      <div class="set-row-main">
        <div class="set-row-title">${escapeHtml(showName(r.ejercicio))}${prBadge}</div>
        <div class="set-row-metrics">${setText(r)}${rm !== null ? `<span class="set-row-rm">1RM ${fmt1(rm)}</span>` : ''}</div>
      </div>
      <div class="set-row-actions">
        <button class="btn-icon btn-dup" type="button" title="Duplicar serie" aria-label="Duplicar serie">＋</button>
        <button class="btn-icon danger btn-del" type="button" title="Eliminar serie" aria-label="Eliminar serie">✕</button>
      </div>
    `;
    div.querySelector('.btn-dup').addEventListener('click', () => duplicateSet(r));
    div.querySelector('.btn-del').addEventListener('click', () => deleteSingleSet(r.id));
    container.appendChild(div);
  });
}

function fillLastSetValues(exerciseName) {
  const st = getExerciseStats().get(exerciseName);
  if (!st) return false;
  document.getElementById('pesoInput').value = formatKg(st.last.peso);
  document.getElementById('repsInput').value = String(st.last.reps);
  syncLiveRmPreview();
  return true;
}

// --- RENDER: TAB PROGRESO ---

function renderProgress() {
  if (overlayStack.includes('sheetExerciseSets')) renderExerciseSets();
  const emptyEl = document.getElementById('progresoEmpty');
  const contentEl = document.getElementById('progresoContent');

  if (records.length === 0) {
    emptyEl.classList.remove('hidden');
    contentEl.classList.add('hidden');
    return;
  }

  emptyEl.classList.add('hidden');
  contentEl.classList.remove('hidden');

  const exercises = getExercisesSortedAlpha();
  if (!exercises.includes(selectedExerciseFilter)) {
    selectedExerciseFilter = exercises.includes(selectedExerciseEntry) ? selectedExerciseEntry : exercises[0];
  }
  document.getElementById('filterExerciseLabel').textContent = showName(selectedExerciseFilter);
  renderProgressMuscles(selectedExerciseFilter);

  const filtered = records
    .filter((r) => r.ejercicio === selectedExerciseFilter)
    .map((r) => ({ ...r, rm: setRm(r), ts: parseISODate(r.fecha)?.getTime() || 0 }))
    .sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : (a.createdAt || 0) - (b.createdAt || 0)));

  const cardio = isCardio(selectedExerciseFilter);
  document.getElementById('progresoContent').classList.toggle('cardio', cardio);
  document.getElementById('progresoContent').classList.toggle('tendon', isTendon(selectedExerciseFilter));
  if (cardio) { renderCardioProgress(filtered); return; }
  if (isTendon(selectedExerciseFilter)) { renderTendonProgress(selectedExerciseFilter, filtered); return; }
  document.querySelector('#kpi1RM').previousElementSibling.textContent = '1RM estimado';
  document.querySelector('#kpiTotalSets').previousElementSibling.textContent = 'Series';

  let bestRM = null;
  let maxPesoRow = null;
  for (const r of filtered) {
    if (r.rm !== null && (!bestRM || r.rm > bestRM.rm)) bestRM = r;
    if (!maxPesoRow || harderKg(r.ejercicio, r.peso, maxPesoRow.peso) || (r.peso === maxPesoRow.peso && r.reps > maxPesoRow.reps)) {
      maxPesoRow = r;
    }
  }

  renderProgressNext(selectedExerciseFilter);
  renderProgressRank(selectedExerciseFilter);
  document.getElementById('kpi1RM').textContent = bestRM ? `${fmt1(bestRM.rm)} kg` : 'N/D';
  document.getElementById('kpi1RMSub').textContent = bestRM ? `${formatKg(bestRM.peso)} × ${bestRM.reps}` : 'Brzycki';
  const assisted = isAssisted(selectedExerciseFilter);
  document.getElementById('kpiMaxPesoLabel').textContent = assisted ? 'Menos ayuda' : 'Peso máximo';
  document.getElementById('kpiMaxPeso').textContent = maxPesoRow ? `${formatKg(maxPesoRow.peso)} kg` : '—';
  document.getElementById('kpiMaxPesoSub').textContent = maxPesoRow ? `× ${maxPesoRow.reps} reps` : 'PR histórico';
  document.getElementById('kpiTotalSets').textContent = String(filtered.length);
  const sessions = new Set(filtered.map((r) => r.fecha)).size;
  document.getElementById('kpiDeltaSub').textContent = `en ${sessions} ${sessions === 1 ? 'sesión' : 'sesiones'}`;

  // Cuánto cambió el peso más alto respecto de la sesión anterior
  const dayBest = new Map();
  for (const r of filtered) if (!dayBest.has(r.fecha) || harderKg(r.ejercicio, r.peso, dayBest.get(r.fecha))) dayBest.set(r.fecha, r.peso);
  const dayEntries = Array.from(dayBest.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  const delta = document.getElementById('kpiDelta');
  delta.classList.toggle('hidden', dayEntries.length < 2);
  if (dayEntries.length >= 2) {
    const last = dayEntries[dayEntries.length - 1];
    const prev = dayEntries[dayEntries.length - 2];
    const diff = last[1] - prev[1];
    const flat = Math.abs(diff) < 0.05;
    delta.className = `diff ${flat ? '' : diff > 0 !== assisted ? 'up' : 'down'}`;
    delta.innerHTML = `<b>${flat ? 'Igual' : `${fmt1(Math.abs(diff))} kg`}</b><span>vs anterior</span>`;
  }

  const rmInfoEl = document.getElementById('rmInfo');
  rmInfoEl.classList.toggle('hidden', Boolean(bestRM));
  if (!bestRM) {
    rmInfoEl.innerHTML = assisted ? 'Los kilos son la ayuda de la máquina: mientras menos, mejor.' : `<strong>1RM Estimado: N/D</strong> (requiere peso &gt; 0 y una serie de 1 a ${MAX_REPS_1RM} reps).`;
  }

  // Construcción de puntos para WTChart
  let points = [];
  if (chartMode === 'todas') {
    points = filtered.map((r) => ({
      ts: r.ts,
      fecha: r.fecha,
      shortDate: formatDateShort(r.fecha),
      y: r.peso,
      peso: r.peso,
      reps: r.reps,
      rm: r.rm,
      count: 1,
      mode: chartMode
    }));
  } else {
    const byDay = new Map();
    for (const r of filtered) {
      const ex = byDay.get(r.fecha);
      if (chartMode === 'volumen_dia') {
        const vol = setVolume(r);
        if (!ex) {
          byDay.set(r.fecha, { ts: r.ts, fecha: r.fecha, y: vol, peso: r.peso, reps: r.reps, rm: r.rm, count: 1 });
        } else {
          ex.y += vol;
          ex.count += 1;
          if (harderKg(r.ejercicio, r.peso, ex.peso)) {
            ex.peso = r.peso;
            ex.reps = r.reps;
          }
          if (r.rm !== null && (ex.rm === null || r.rm > ex.rm)) ex.rm = r.rm;
        }
      } else if (chartMode === 'rm_dia') {
        // Series sin 1RM válido (peso 0 o más de MAX_REPS_1RM reps) no aportan a esta vista
        if (r.rm === null) continue;
        const val = r.rm ?? -1;
        if (!ex || val > (ex.rm ?? -1)) {
          byDay.set(r.fecha, { ts: r.ts, fecha: r.fecha, y: Math.max(0, r.rm ?? 0), peso: r.peso, reps: r.reps, rm: r.rm, count: (ex?.count || 0) + 1 });
        } else {
          ex.count += 1;
        }
      } else {
        if (!ex || harderKg(r.ejercicio, r.peso, ex.peso) || (r.peso === ex.peso && r.reps > ex.reps)) {
          byDay.set(r.fecha, { ts: r.ts, fecha: r.fecha, y: r.peso, peso: r.peso, reps: r.reps, rm: r.rm, count: (ex?.count || 0) + 1 });
        } else {
          ex.count += 1;
        }
      }
    }
    points = Array.from(byDay.values())
      .sort((a, b) => a.ts - b.ts)
      .map((p) => ({ ...p, shortDate: formatDateShort(p.fecha), mode: chartMode }));
  }

  if (progressChart) {
    // La línea de meta: el próximo rango de este ejercicio, en la misma medida que se está mirando
    const goal = progressGoal && chartMode !== 'volumen_dia' ? {
      y: chartMode === 'rm_dia' ? progressGoal.rm : progressGoal.kg,
      label: `${progressGoal.name.toUpperCase()} ${formatKg(chartMode === 'rm_dia' ? round1(progressGoal.rm) : progressGoal.kg)} kg`,
      color: progressGoal.color
    } : null;
    progressChart.setData({ mode: chartMode, points, goal, unit: 'kg', bySession: true, noPr: assisted, fromZero: chartMode === 'volumen_dia' });
  }
}

let cardioMode = 'min';        // el gráfico de un cardio: 'min' | 'km'

/** Un cardio en Progreso: minutos y distancia por día, sin rango ni 1RM. */
function renderCardioProgress(rows) {
  const set = (id, text) => { document.getElementById(id).textContent = text; };
  const days = new Map();
  rows.forEach((r) => {
    const d = days.get(r.fecha) || { ts: r.ts, fecha: r.fecha, min: 0, km: 0, kmMin: 0, count: 0 };
    d.min += r.reps;
    if (r.peso > 0) d.kmMin += r.reps;   // la velocidad, solo con lo que trae distancia
    d.km = roundClean(d.km + r.peso);
    d.count += 1;
    days.set(r.fecha, d);
  });
  const list = [...days.values()].sort((a, b) => a.ts - b.ts);
  const km = rows.some((r) => r.peso > 0);
  const mode = km ? cardioMode : 'min';
  const top = list.reduce((m, d) => (d[mode] > m[mode] ? d : m), list[0]);
  const total = list.reduce((a, d) => a + d.min, 0);
  const far = roundClean(list.reduce((a, d) => a + d.km, 0));
  const unit = mode === 'km' ? 'km' : 'min';
  set('kpiMaxPesoLabel', mode === 'km' ? 'Más lejos en un día' : 'Más largo en un día');
  set('kpiMaxPeso', `${formatKg(top[mode])} ${unit}`);
  set('kpiMaxPesoSub', formatDateFriendly(top.fecha));
  const delta = document.getElementById('kpiDelta');
  delta.classList.toggle('hidden', list.length < 2);
  if (list.length > 1) {
    // Menos minutos no es peor: puede ser un día más intenso. Va sin color
    const diff = list.at(-1)[mode] - list.at(-2)[mode];
    delta.className = 'diff';
    delta.innerHTML = `<b>${Math.abs(diff) < 0.05 ? 'Igual' : `${diff > 0 ? '+' : '−'}${formatKg(Math.abs(diff))} ${unit}`}</b><span>vs anterior</span>`;
  }
  document.querySelector('#kpi1RM').previousElementSibling.textContent = km ? 'Distancia total' : 'Tiempo total';
  set('kpi1RM', km ? `${formatKg(far)} km` : `${total} min`);
  set('kpi1RMSub', km ? `en ${total} min` : 'desde que lo anotas');
  document.querySelector('#kpiTotalSets').previousElementSibling.textContent = 'Veces';
  set('kpiTotalSets', String(rows.length));
  set('kpiDeltaSub', `en ${list.length} ${list.length === 1 ? 'día' : 'días'}`);
  ['progressNext', 'progressRank', 'rmInfo'].forEach((id) => document.getElementById(id).classList.add('hidden'));
  document.getElementById('cardioMode').classList.toggle('hidden', !km);
  document.querySelectorAll('[data-cardio-mode]').forEach((b) => b.classList.toggle('active', b.dataset.cardioMode === mode));
  progressChart?.setData({
    mode, unit, goal: null, bySession: true, noPr: true, fromZero: true,
    points: list.map((d) => ({ ...d, y: d[mode], mode: 'cardio', shortDate: formatDateShort(d.fecha) }))
  });
}

/** Rango del ejercicio elegido (si tiene tabla) y cuánto falta para el siguiente. */
let progressGoal = null;       // próximo rango del ejercicio a la vista: { name, color, rm, kg }

/** Qué trabaja el ejercicio, en la franja de su nombre: la zona del cuerpo de cerca, con los secundarios más apagados. */
function renderProgressMuscles(name) {
  const el = document.getElementById('progressMuscles');
  const tendons = window.WTCatalog.tendonsOf(name);
  const m = getExerciseMuscles(name);
  const key = JSON.stringify([name, profile.sex, m]);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const names = (ids) => ids.map((id) => window.WTCatalog.muscle(id)?.name).filter(Boolean);
  const main = tendons.length ? tendons.map((t) => t.name) : names(m.primary);
  const second = tendons.length ? [] : names(m.secondary);
  if (!main.length && !second.length) {
    el.innerHTML = '<button type="button" class="px-ask">Elegir sus músculos</button>';
    el.firstElementChild.addEventListener('click', () => openMuscleEditor(name));
    return;
  }
  const block = (title, list) => (list.length ? `<div><dt>${title}</dt>${list.map((n) => `<dd>${escapeHtml(n)}</dd>`).join('')}</div>` : '');
  el.innerHTML = `<dl>${block(tendons.length ? 'Tendones' : main.length > 1 ? 'Principales' : 'Principal', main)}${block(second.length > 1 ? 'Secundarios' : 'Secundario', second)}</dl><div class="px-body"></div>`;
  // De cerca, como en la sesión: la zona del principal y otra más solo si ahí no cabe otro principal
  const fig = el.lastElementChild;
  const zone = (draw) => { const d = document.createElement('div'); fig.appendChild(d); draw(d); return d; };
  if (tendons.length) {
    const figs = tendons.flatMap((t) => t.figs);
    [...new Set(tendons.map((t) => t.part))].slice(0, 2).forEach((part) => zone((d) => window.WTBodyMap.renderTendonPart(d, part, figs)));
    return;
  }
  const part = (ids) => zone((d) => window.WTBodyMap.renderPart(d, ids, 'var(--lit)', m.secondary));
  const first = part(m.primary);
  const out = m.primary.find((id) => !first.querySelector(`[data-muscle="${id}"]`));
  if (out) part([out, ...m.primary.filter((id) => id !== out)]);
}

function renderProgressRank(exName) {
  progressGoal = null;
  const el = document.getElementById('progressRank');
  const S = window.WTStandards;
  let liftId = S ? S.liftIdFor(exName, foldText) : null;
  const ctx = liftId && typeof rankContext === 'function' ? rankContext() : null;
  // La mejor marca de este ejercicio en la unidad de su tabla (kilos o repeticiones)
  let sc = null;
  let mark = null;
  if (ctx) bestByLift(records.filter((r) => r.ejercicio === exName)).forEach((b, id) => {
    const s = S.score(id, b.e1rm, ctx.bw, ctx.sex, ctx.age);
    if (sc === null || s > sc) { sc = s; liftId = id; mark = b.e1rm; }
  });
  if (mark === null) {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  const tier = S.tierFor(sc);
  const next = S.TIERS.find((t) => t.min > sc);
  const nextKg = next ? S.kgForScore(liftId, next.min, ctx.bw, ctx.sex, ctx.age) : null;
  const span = next ? next.min - tier.min : 1;
  const pct = next ? Math.max(4, Math.min(100, Math.round(((sc - tier.min) / span) * 100))) : 100;
  if (next && !S.LIFTS[liftId].reps) progressGoal = { name: next.name, color: next.color, rm: nextKg, kg: roundPlate(forGoal(nextKg)) };
  el.style.setProperty('--tc', tier.color);
  el.innerHTML = `
    ${rankBadge(tier, 72)}
    <div class="pr-body">
      <p class="pr-tier">${tier.name}</p>
      <div class="pr-line"><div class="xp-bar tier"><i style="width:${pct}%;--b1:${tier.color};--b2:${tier.color}"></i></div>${next ? rankBadge(next, 26) : ''}</div>
      <p class="pr-next">${next ? `<b>+${missingText(liftId, nextKg - mark)}</b><span>para ${next.name}: ${goalText(liftId, nextKg)}</span>` : '<span>Rango máximo en este ejercicio</span>'}</p>
    </div>`;
  el.classList.remove('hidden');
}

function updateChartReadout(point, vibrar) {
  const el = document.getElementById('chartReadout');
  if (!point) {
    el.innerHTML = '<span class="readout-muted">Desliza el dedo sobre el gráfico para inspeccionar</span>';
    return;
  }
  if (vibrar) haptic('tick');

  if (point.mode === 'cardio') {
    el.innerHTML = `<strong>${formatDay(point.fecha)}</strong><span>${point.min} min${point.km > 0 ? `, ${formatKg(point.km)} km, a ${fmt1(point.km / (point.kmMin / 60))} km/h` : ''}</span>`;
  } else if (point.mode === 'tendon') {
    el.innerHTML = `<strong>${formatDay(point.fecha)}</strong><span>${point.text}</span>`;
  } else if (point.mode === 'volumen_dia') {
    el.innerHTML = `<strong>${formatDay(point.fecha)}</strong><span>${formatVolume(point.y)} en ${point.count} ${point.count === 1 ? 'serie' : 'series'}</span>`;
  } else {
    const rmTxt = point.rm !== null ? `1RM ${fmt1(point.rm)}` : '1RM N/D';
    el.innerHTML = `<strong>${formatDay(point.fecha)}</strong><span>${formatKg(point.peso)} kg × ${point.reps}, ${rmTxt}</span>`;
  }
}

// --- RENDER: TAB HISTORIAL ---

function getFilteredHistoryRecords() {
  const q = foldText(document.getElementById('historySearch').value);
  const clearBtn = document.getElementById('btnClearSearch');
  clearBtn.classList.toggle('hidden', !q);

  if (!q) return records.slice();
  return records.filter((r) => {
    const hay = foldText(`${r.ejercicio} ${r.fecha} ${formatDateDMY(r.fecha)} ${formatDay(r.fecha)} ${formatDateFriendly(r.fecha)}`);
    return hay.includes(q);
  });
}

const HISTORY_PAGE = 8;              // semanas que se dibujan de una vez
let historyWeeks = HISTORY_PAGE;
const historyOpen = new Set();       // días abiertos; al entrar están todos cerrados
const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Un día de entreno resumido: lo usan Historial y "Últimas sesiones". */
function trainingDay(fecha, rows, prIds) {
  // Orden de entrenamiento: primero lo que hiciste antes
  const byEx = new Map();
  rows.slice().sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0)).forEach((r) => {
    if (!byEx.has(r.ejercicio)) byEx.set(r.ejercicio, []);
    byEx.get(r.ejercicio).push(r);
  });
  const d = parseISODate(fecha);
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  return {
    fecha, byEx,
    day: d ? d.getDate() : '',
    month: d ? MONTHS_SHORT[d.getMonth()] : '',
    title: fecha === todayISO() ? 'Hoy' : fecha === yesterdayISO() ? 'Ayer' : d ? DAY_NAMES[d.getDay()] : fecha,
    routine: routineForDay(new Set(byEx.keys())),
    meta: `${count(byEx.size, 'ejercicio', 'ejercicios')}, ${setsText(rows)}`,
    color: sessionColor(new Set(byEx.keys())),
    hasPr: rows.some((r) => prIds.has(r.id))
  };
}

const dayHeadHtml = (t) => `
  <span class="day-date"><b>${t.day}</b><span>${t.month}</span></span>
  <span class="day-titles">
    <span class="day-title">${escapeHtml(t.title)}${t.routine ? `<span class="day-routine">${escapeHtml(t.routine)}</span>` : ''}${t.hasPr ? '<span class="pr-badge">★ PR</span>' : ''}</span>
    <span class="day-meta">${t.meta}</span>
  </span>`;

function groupByDate(rows) {
  const byDate = new Map();
  for (const r of rows) {
    if (!byDate.has(r.fecha)) byDate.set(r.fecha, []);
    byDate.get(r.fecha).push(r);
  }
  return [...byDate.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

/** Abre Historial con ese día desplegado. */
function openHistoryDay(fecha) {
  document.getElementById('historySearch').value = '';
  historyViewMode = 'cards';
  historyOpen.clear();
  historyOpen.add(fecha);
  switchTab('historial');
  const card = document.querySelector(`#historyCardsView [data-day="${fecha}"]`);
  if (card) (card.closest('.hw') || card).scrollIntoView({ block: 'start' });
}

function dayBodyEl(t, prIds) {
  const body = document.createElement('div');
  body.className = 'day-body';
  t.byEx.forEach((rows, name) => {
    const best = rows.reduce((acc, r) => {
      const rm = setRm(r);
      return rm !== null && (acc === null || rm > acc) ? rm : acc;
    }, null);
    const block = document.createElement('div');
    block.className = 'hx';
    block.innerHTML = `
      <div class="hx-head">
        <span class="hx-name">${escapeHtml(showName(name))}</span>
        <span class="hx-rm">${best !== null ? `1RM ${fmt1(best)}` : ''}</span>
      </div>
      <div class="hx-sets"></div>`;
    const setsEl = block.querySelector('.hx-sets');
    rows.forEach((r) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hx-set history-item${prIds.has(r.id) ? ' pr' : ''}`;
      btn.setAttribute('aria-label', `${name}: ${setText(r)}. Editar`);
      btn.innerHTML = `${prIds.has(r.id) ? '<i>★</i>' : ''}${isCardio(name) ? `<b>${r.reps}</b><span>min${r.peso > 0 ? `, ${formatKg(r.peso)} km` : ''}</span>` : `<b>${formatKg(r.peso)}</b><span>×${r.reps}</span>`}`;
      btn.addEventListener('click', () => openEditSetSheet(r));
      setsEl.appendChild(btn);
    });
    body.appendChild(block);
  });
  const note = document.createElement('textarea');
  note.className = 'train-note';
  note.rows = 2;
  note.maxLength = 500;
  note.placeholder = 'Agregar una nota';
  note.setAttribute('aria-label', 'Nota del entrenamiento');
  note.value = trainNotes[t.fecha] || '';
  note.addEventListener('input', () => saveTrainNote(t.fecha, note.value));
  body.prepend(note);
  return body;
}

/** Pantalla sin datos: qué va a aparecer ahí y el botón que lleva a anotarlo. */
const emptyHtml = (title, text, tab, label) => `<div class="empty-state"><p class="empty-title">${title}</p><p class="caption">${text}</p><button type="button" class="btn btn-primary btn-full" data-go="${tab}">${label}</button></div>`;

function renderHistory() {
  const cardsEl = document.getElementById('historyCardsView');
  const tableEl = document.getElementById('historyTableView');
  const more = document.getElementById('btnMoreHistory');
  const table = historyViewMode === 'table';
  // Sin nada guardado no hay qué buscar
  document.querySelector('.history-toolbar').classList.toggle('hidden', !records.length && !table);

  document.getElementById('btnModeCards').classList.toggle('active', !table);
  document.getElementById('btnModeTable').classList.toggle('active', table);
  cardsEl.classList.toggle('hidden', table);
  tableEl.classList.toggle('hidden', !table);
  if (table) {
    more.classList.add('hidden');
    renderTable();
    return;
  }

  const searching = Boolean(foldText(document.getElementById('historySearch').value));
  const all = groupByDate(getFilteredHistoryRecords());
  if (!all.length) {
    more.classList.add('hidden');
    cardsEl.innerHTML = records.length
      ? '<div class="card empty-state"><p class="empty-title">Sin resultados</p><p class="caption">No hay series que coincidan con la búsqueda.</p></div>'
      : emptyHtml('Sin entrenos todavía', 'Cada día que entrenes queda guardado aquí.', 'entrenar', 'Ir a Entrenar');
    return;
  }
  const prIds = buildPrIdSet();
  cardsEl.innerHTML = '';
  // Buscando, los días que calzan se muestran en lista y abiertos
  if (searching) {
    more.classList.add('hidden');
    all.slice(0, 40).forEach(([fecha, rows]) => cardsEl.appendChild(dayCardEl(trainingDay(fecha, rows, prIds), prIds, true)));
    return;
  }

  const weeks = new Map();
  all.forEach(([fecha, rows]) => {
    const monday = isoOf(weekStart(fecha));
    if (!weeks.has(monday)) weeks.set(monday, new Map());
    weeks.get(monday).set(fecha, trainingDay(fecha, rows, prIds));
  });
  const list = [...weeks.entries()];
  const lastOpen = list.reduce((m, [, days], i) => ([...days.keys()].some((f) => historyOpen.has(f)) ? i + 1 : m), 0);
  const shown = list.slice(0, Math.max(historyWeeks, lastOpen));
  more.classList.toggle('hidden', shown.length >= list.length);
  shown.forEach(([monday, days]) => cardsEl.appendChild(weekEl(monday, days, prIds)));
}

/** Semana del historial: sus siete días como calendario y, debajo, el día que toques. */
function weekEl(monday, days, prIds) {
  const today = todayISO();
  const thisMonday = isoOf(weekStart(today));
  const sunday = shiftISO(monday, 6);
  const range = `${Number(monday.slice(8))}${monday.slice(5, 7) === sunday.slice(5, 7) ? '' : ` ${MONTHS_SHORT[Number(monday.slice(5, 7)) - 1]}`} al ${Number(sunday.slice(8))} ${MONTHS_SHORT[Number(sunday.slice(5, 7)) - 1]}${farYear(sunday)}`;
  const name = monday === thisMonday ? 'Esta semana' : monday === shiftISO(thisMonday, -7) ? 'Semana pasada' : '';
  const goal = weekGoalOn(monday);
  const el = document.createElement('section');
  el.className = 'hw';
  el.dataset.week = monday;
  el.innerHTML = `
    <header class="hw-head"><h3>${name || range}</h3>${name ? `<span>${range}</span>` : ''}<b class="${days.size >= goal ? 'met' : ''}">${days.size > goal ? days.size : `${days.size} de ${goal}`} ${goal === 1 && days.size <= 1 ? 'día' : 'días'}</b></header>
    <div class="hw-days">${DAY_LETTERS.map((letter, i) => {
      const d = shiftISO(monday, i);
      const t = days.get(d);
      const short = t && t.routine && t.routine.length <= 6 ? t.routine : '';
      return `<button type="button" data-hist-day="${d}" class="${t ? 'on' : ''}${d === today ? ' today' : ''}"${t ? ` style="--tint:${t.color}" aria-expanded="false"` : ' disabled'} aria-label="${DAY_NAMES[parseISODate(d).getDay()]} ${Number(d.slice(8))}${t ? `, ${t.meta}${t.hasPr ? ', con récord' : ''}` : ', sin entreno'}">
        <span>${letter}</span><b>${Number(d.slice(8))}</b><small>${escapeHtml(short)}</small>${t && t.hasPr ? '<i aria-hidden="true">★</i>' : ''}</button>`;
    }).join('')}</div>`;
  const paint = () => {
    const old = el.querySelector('.day-card');
    if (old) old.remove();
    const open = [...days.keys()].find((f) => historyOpen.has(f));
    el.querySelectorAll('.hw-days .on').forEach((b) => {
      b.classList.toggle('sel', b.dataset.histDay === open);
      b.setAttribute('aria-expanded', b.dataset.histDay === open ? 'true' : 'false');
    });
    if (open) el.appendChild(dayCardEl(days.get(open), prIds, true, () => pick(open)));
  };
  const pick = (fecha) => {
    const wasOpen = historyOpen.has(fecha);
    days.forEach((_, f) => historyOpen.delete(f));
    if (!wasOpen) historyOpen.add(fecha);
    haptic('tick');
    paint();
  };
  el.querySelectorAll('.hw-days .on').forEach((b) => b.addEventListener('click', () => pick(b.dataset.histDay)));
  paint();
  return el;
}

function dayCardEl(t, prIds, open, onHead) {
  const card = document.createElement('article');
  card.className = `day-card${t.hasPr ? ' has-pr' : ''}${open ? ' open' : ''}`;
  card.dataset.day = t.fecha;
  card.style.setProperty('--tint', t.color);
  const head = document.createElement('button');
  head.type = 'button';
  head.className = 'day-head';
  head.setAttribute('aria-expanded', 'true');
  head.innerHTML = `${dayHeadHtml(t)}<svg class="pf-chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
  if (onHead) head.addEventListener('click', onHead);
  card.appendChild(head);
  card.appendChild(dayBodyEl(t, prIds));
  return card;
}

function createTableRowElement(row) {
  const tr = document.createElement('tr');
  tr.dataset.id = row.id || uid();
  tr.innerHTML = `
    <td><input class="t-fecha" type="date" value="${escapeHtml(row.fecha)}" required /></td>
    <td><input class="t-ejercicio" type="text" value="${escapeHtml(row.ejercicio)}" maxlength="80" required /></td>
    <td><input class="t-peso" type="text" inputmode="decimal" value="${escapeHtml(formatKg(row.peso))}" required /></td>
    <td><input class="t-reps" type="number" min="1" max="${MAX_REPS}" step="1" inputmode="numeric" value="${escapeHtml(row.reps)}" required /></td>
    <td class="col-action"><button class="btn-icon danger btn-del-row" type="button" aria-label="Eliminar fila">✕</button></td>
  `;
  tr.querySelector('.btn-del-row').addEventListener('click', () => {
    haptic('light');
    tr.remove();
  });
  return tr;
}

function renderTable() {
  const tbody = document.getElementById('tablaBody');
  tbody.innerHTML = '';
  const items = getFilteredHistoryRecords().sort((a, b) => {
    if (a.fecha !== b.fecha) return b.fecha.localeCompare(a.fecha);
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
  items.forEach((row) => tbody.appendChild(createTableRowElement(row)));
}

// --- RENDER: TAB AJUSTES ---

function renderSettingsStats() {
  const exCount = getExercisesSortedAlpha().length;
  document.getElementById('dbStatsText').textContent =
    `${records.length} ${records.length === 1 ? 'serie guardada' : 'series guardadas'} en ${exCount} ${exCount === 1 ? 'ejercicio' : 'ejercicios'}${foodLog.length ? ` y ${foodLog.length} ${foodLog.length === 1 ? 'registro' : 'registros'} de comida` : ''}, solo en este teléfono.`;
  document.getElementById('toggleHaptics').checked = Boolean(settings.haptics);
  document.getElementById('toggleAmbient').checked = Boolean(settings.ambient);
  document.getElementById('toggleKeepAwake').checked = Boolean(settings.keepAwake);
  renderBackupStatus();
}

// --- SELECTOR BOTTOM SHEET ---

function openExercisePicker(mode, group = '') {
  pickerMode = mode;
  const titles = {
    filter: 'Ver progreso de',
    'session-add': 'Agregar ejercicio',
    'session-swap': 'Cambiar ejercicio',
    'routine-add': 'Agregar a la rutina'
  };
  document.getElementById('sheetPickerTitle').textContent = titles[mode] || 'Elegir ejercicio';
  const searchEl = document.getElementById('pickerSearch');
  searchEl.value = '';
  searchEl.placeholder = mode === 'filter' ? 'Buscar ejercicio' : 'Buscar o escribir uno nuevo';
  // El equipo elegido no se recuerda: la próxima vez parecería que faltan ejercicios
  pickerPiece = 'all';
  if (group || pickerGroupFilter === 'cardio') pickerGroupFilter = group || 'all';
  renderPickerFilters();
  renderExercisePickerList('');
  openOverlay('sheetExercisePicker');
}

function renderExercisePickerList(rawQuery) {
  const listEl = document.getElementById('pickerList');
  const createBtn = document.getElementById('btnCreateFromSearch');
  const qFold = foldText(rawQuery);
  const trimmed = String(rawQuery || '').trim();

  const statsList = getExercisesSortedByRecent();
  // Ejercicios creados por ti que todavía no tienen series
  const statFolds = new Set(statsList.map((s) => foldText(s.name)));
  if (pickerMode !== 'filter') {
    customExercises.forEach((c) => {
      if (!statFolds.has(foldText(c.name))) statsList.push({ name: c.name, last: null, bestRM: null });
    });
  }
  if (pickerMode === 'filter') { renderProgressList(listEl, statsList, qFold); createBtn.classList.add('hidden'); return; }
  let filtered = statsList.filter((s) => (!qFold || foldText(s.name).includes(qFold)) && exerciseMatchesGroup(s.name) && matchesPiece(CAT().findExercise(s.name) || findCustom(s.name)));
  // Al elegir para entrenar: arriba solo los 5 recientes; el resto aparece ordenado por
  // músculo más abajo (sin búsqueda). Con búsqueda se muestran todos los que coinciden.
  filtered = filtered.filter((st) => st.last).slice(0, qFold ? 999 : 5);
  const exactExists = statsList.some((s) => foldText(s.name) === qFold) ||
    (pickerMode !== 'filter' && Boolean(window.WTCatalog.findExercise(trimmed)));

  // Crear pide músculos: no sirve para un cardio
  const canCreate = pickerMode !== 'filter' && pickerGroupFilter !== 'cardio';
  if (canCreate && !exactExists) {
    const cleanName = trimmed ? toTitleCase(trimmed) : '';
    createBtn.textContent = cleanName ? `Crear "${showName(cleanName)}"` : 'Crear un ejercicio nuevo';
    createBtn.classList.remove('hidden');
    createBtn.classList.toggle('btn-primary', Boolean(cleanName));
    createBtn.classList.toggle('btn-secondary', !cleanName);
    createBtn.onclick = () => {
      openExerciseForm({ name: cleanName, onSaved: (name) => selectExerciseFromPicker(name, true) });
    };
  } else {
    createBtn.classList.add('hidden');
  }

  if (pickingTendons()) filtered = filtered.filter((st) => CAT().tendonsOf(st.name).length);
  listEl.innerHTML = '';

  const currentSel = pickerMode === 'filter' ? selectedExerciseFilter : pickerMode === 'entry' ? selectedExerciseEntry : '';
  filtered.forEach((st) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `picker-item${st.name === currentSel ? ' selected' : ''}`;
    const tags = pickerGroupFilter === 'cardio' ? '' : muscleTagsHtml(st.name, { max: 3, compact: true });
    btn.innerHTML = `
      <div class="picker-item-left">
        <span class="picker-item-name">${escapeHtml(showName(st.name))}</span>
        <span class="picker-item-sub">${st.last ? `${setText(st.last)}, ${formatDateFriendly(st.last.fecha).toLowerCase()}` : 'Creado por ti, sin series todavía'}</span>
        ${tags ? `<span class="muscle-tags">${tags}</span>` : ''}
      </div>
      ${st.bestRM ? `<span class="picker-rm">${st.bestRM.rm.toFixed(0)}<small> kg 1RM</small></span>` : ''}
    `;
    btn.addEventListener('click', () => selectExerciseFromPicker(st.name, !st.last));
    if (!listEl.children.length && pickerMode !== 'filter') {
      const h = document.createElement('p');
      h.className = 'list-heading';
      h.textContent = qFold ? 'Ya los hiciste' : 'Recientes';
      listEl.appendChild(h);
    }
    listEl.appendChild(btn);
  });

  const catalogCount = pickerMode !== 'filter' ? appendCatalogToPicker(listEl, qFold, filtered.map((s) => s.name), statsList) : 0;
  const missing = pickerMode !== 'filter' && (qFold || pickerGroupFilter === 'cardio') && pickerPiece === 'all' ? appendMissingEquipment(listEl, qFold) : 0;
  if (filtered.length === 0 && catalogCount === 0 && !missing) {
    listEl.innerHTML = `<div class="empty-inline">${canCreate ? 'No hay coincidencias. Puedes crearlo con el botón de arriba.' : 'No hay ejercicios que coincidan.'}</div>`;
  }
}

let progressSort = 'reciente';   // orden de "Ver progreso de": reciente | rango

/** Tus ejercicios, uno por línea: rango, última serie y 1RM. Se filtran por músculo y se ordenan por fecha o rango. */
function renderProgressList(listEl, statsList, qFold) {
  const ctx = rankContext();
  const best = bestByLift();
  const items = statsList
    .filter((st) => (!qFold || matchesSearch({ name: st.name, equipment: [] }, qFold)) && (progressMuscle === 'all' || (progressMuscle === 'cardio' ? isCardio(st.name) : progressMuscle === 'tendon' ? isTendon(st.name) : !isTendon(st.name) && getExerciseMuscles(st.name).primary.includes(progressMuscle))))
    .map((st) => ({ st, rank: isTendon(st.name) ? tendonExerciseRank(st.name) : exerciseRank(st.name, ctx, best) }));
  if (progressSort === 'rango') items.sort((x, y) => (y.rank ? y.rank.score : -1) - (x.rank ? x.rank.score : -1));
  listEl.innerHTML = items.length ? '' : '<div class="empty-inline">No hay ejercicios que coincidan.</div>';
  items.forEach(({ st, rank }) => listEl.appendChild(progressRow(st, rank, () => selectExerciseFromPicker(st.name, false), st.name === selectedExerciseFilter)));
}

/** Un ejercicio tuyo en una línea: rango, última serie y, a la derecha, su 1RM o su mejor marca. */
function progressRow(st, rank, onTap, selected = false) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `pl-row${selected ? ' selected' : ''}`;
  if (rank) btn.style.setProperty('--tc', rank.tier.color);
  const top = isTendon(st.name) ? tendonBest(st.name) : null;
  const right = top ? [top.peso ? formatKg(top.peso) : top.reps, top.peso ? 'kg' : isTimed(st.name) ? 's' : 'reps'] : st.bestRM ? [st.bestRM.rm.toFixed(0), '1RM'] : null;
  btn.innerHTML = `${rankBadge(rank ? rank.tier : null, 38)}
      <span class="pl-text"><b>${escapeHtml(showName(st.name))}</b><small>${rank ? `<em>${rank.tier.name}</em>` : ''}${setText(st.last)}, ${formatDateFriendly(st.last.fecha).toLowerCase()}</small></span>
      ${right ? `<span class="pl-rm"><b>${right[0]}</b><small>${right[1]}</small></span>` : ''}`;
  btn.addEventListener('click', onTap);
  return btn;
}

async function selectExerciseFromPicker(name, isNew) {
  haptic('light');
  closeOverlay('sheetExercisePicker');
  if (handlePickerChoice(name, isNew)) return;
  if (pickerMode === 'filter') {
    selectedExerciseFilter = name;
    renderProgress();
    enterMotion(document.getElementById('view-progreso'));
  } else {
    const before = selectedExerciseEntry;
    selectedExerciseEntry = name;
    settings.selectedExercise = name;
    await window.WTDB.setSetting('selectedExercise', name);
    if (!isNew) {
      fillLastSetValues(name);
    } else if (isCardio(name) || isCardio(before)) {
      // Los números que había eran de otra cosa: kilos o minutos
      document.getElementById('pesoInput').value = '0';
      document.getElementById('repsInput').value = String(parseInt(sessionItemFor(name).reps, 10) || 8);
    }
    // Desde "Cardio" en Entrenar se llega aquí sin haber pasado por Serie suelta
    if (trainMode !== 'suelta') { trainMode = 'suelta'; renderTrain(); window.scrollTo({ top: 0 }); }
    renderEntryPanel();
    // Un ejercicio nuevo que no está en el catálogo: pedir sus músculos de inmediato
    if (isNew && !window.WTCatalog.findExercise(name) && !exerciseMeta[name]) {
      setTimeout(() => openMuscleEditor(name), 260);
    }
  }
}

// --- EDITAR / DUPLICAR / ELIMINAR SERIE ---

function openEditSetSheet(record) {
  editingSetId = record.id;
  document.getElementById('editEjercicio').value = record.ejercicio;
  document.getElementById('editFecha').value = record.fecha;
  document.getElementById('editPeso').value = formatKg(record.peso);
  document.getElementById('editReps').value = String(record.reps);
  document.querySelector('label[for="editPeso"]').textContent = isCardio(record.ejercicio) ? 'Distancia (km)' : 'Peso (kg)';
  document.querySelector('label[for="editReps"]').textContent = isCardio(record.ejercicio) ? 'Minutos' : isTimed(record.ejercicio) ? 'Segundos' : 'Reps';
  document.getElementById('editReps').max = isCardio(record.ejercicio) ? MAX_MINUTES : MAX_REPS;
  openOverlay('sheetEditSet');
}

async function duplicateSet(record) {
  const copy = {
    id: uid(),
    fecha: document.getElementById('fechaInput').value || todayISO(),
    ejercicio: record.ejercicio,
    peso: record.peso,
    reps: record.reps,
    createdAt: Date.now()
  };
  records.push(copy);
  await window.WTDB.putRecord(copy, records);
  haptic('success');
  showToast(`Serie duplicada: ${setText(copy)}`);
  refreshAllViews();
}

let setsExercise = '';       // ejercicio abierto en "Tus series"

function openExerciseSets(name) {
  setsExercise = name;
  document.getElementById('exerciseSetsList').dataset.key = '';
  renderExerciseSets();
  openOverlay('sheetExerciseSets');
}

/** Las series de un ejercicio por día, con el peso y las reps listos para corregir. */
function renderExerciseSets() {
  const days = new Map();
  records.filter((r) => r.ejercicio === setsExercise)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || (a.createdAt || 0) - (b.createdAt || 0))
    .forEach((r) => days.set(r.fecha, (days.get(r.fecha) || []).concat(r)));
  if (!days.size) { closeOverlay('sheetExerciseSets'); return; }
  document.getElementById('exerciseSetsTitle').textContent = setsExercise;
  const list = document.getElementById('exerciseSetsList');
  // Si son las mismas series solo se ponen al día los números, sin quitar el campo que estás escribiendo
  const key = [...days.values()].flat().map((r) => r.id).join();
  if (list.dataset.key === key && list.childElementCount) {
    [...days.values()].flat().forEach((r) => {
      const row = list.querySelector(`[data-set="${CSS.escape(r.id)}"]`);
      const put = (el, v) => { if (el !== document.activeElement) el.value = v; };
      put(row.querySelector('.es-kg'), formatKg(r.peso));
      put(row.querySelector('.es-reps'), r.reps);
    });
    return;
  }
  list.dataset.key = key;
  list.innerHTML = [...days].map(([fecha, rows]) => `<section class="es-day" data-day="${fecha}">
      <header><h4>${formatDateFriendly(fecha)}</h4><span>${isCardio(setsExercise) ? 'km' : 'kg'}</span><span>${isCardio(setsExercise) ? 'Min' : isTimed(setsExercise) ? 'Seg.' : 'Reps'}</span></header>
      ${rows.map((r, i) => `<div class="es-row" data-set="${escapeHtml(r.id)}"><b>Serie ${i + 1}</b>
        <input class="es-kg" type="text" inputmode="decimal" enterkeyhint="done" value="${formatKg(r.peso)}" aria-label="Peso de la serie ${i + 1}" />
        <input class="es-reps" type="text" inputmode="numeric" enterkeyhint="done" value="${r.reps}" aria-label="Reps de la serie ${i + 1}" />
        <button type="button" class="es-del" aria-label="Borrar la serie ${i + 1}">✕</button></div>`).join('')}
    </section>`).join('');
  list.querySelectorAll('.es-row').forEach((row) => {
    const id = row.dataset.set;
    row.querySelectorAll('input').forEach((el) => {
      el.addEventListener('focus', () => el.select());
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.blur(); });
      el.addEventListener('change', () => fixSet(id, row));
    });
    row.querySelector('.es-del').addEventListener('click', () => deleteSingleSet(id));
  });
}

/** Guarda la serie corregida apenas sales del campo, con opción de deshacer. */
async function fixSet(id, row) {
  const idx = records.findIndex((r) => r.id === id);
  if (idx === -1) return;
  const old = records[idx];
  const v = validarSerie({ ...old, peso: row.querySelector('.es-kg').value, reps: row.querySelector('.es-reps').value });
  if (!v.ok) {
    haptic('error');
    showToast(`Revisa la serie: ${v.error}.`, 'error');
    row.querySelector('.es-kg').value = formatKg(old.peso);
    row.querySelector('.es-reps').value = old.reps;
    return;
  }
  if (v.value.peso === old.peso && v.value.reps === old.reps) return;
  const save = async (rec) => {
    const at = records.findIndex((r) => r.id === id);
    if (at === -1) return;
    records[at] = rec;
    await window.WTDB.putRecord(rec, records);
    refreshAllViews();
  };
  await save({ ...old, peso: v.value.peso, reps: v.value.reps });
  haptic('success');
  showToast(`Quedó en ${setText(v.value)}`, 'success', () => save(old));
}

async function deleteSingleSet(id) {
  const idx = records.findIndex((r) => r.id === id);
  if (idx === -1) return;
  const removed = records[idx];
  records.splice(idx, 1);
  await window.WTDB.deleteRecord(id, records);
  haptic('warning');
  refreshAllViews();
  showToast('Serie eliminada', 'error', async () => {
    records.push(removed);
    await window.WTDB.putRecord(removed, records);
    haptic('light');
    refreshAllViews();
  });
}

// --- GESTIONAR EJERCICIOS (RENOMBRAR / PURGAR) ---

function renderManageExercises() {
  const listEl = document.getElementById('manageList');
  const stats = getExerciseStats();
  const names = getExercisesSortedAlpha();
  const folds = new Set(names.map((n) => foldText(n)));
  customExercises.forEach((c) => { if (!folds.has(foldText(c.name))) names.push(c.name); });
  names.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  listEl.innerHTML = '';

  const createBtn = document.createElement('button');
  createBtn.type = 'button';
  createBtn.className = 'btn btn-primary btn-full manage-create';
  createBtn.textContent = 'Crear ejercicio';
  createBtn.addEventListener('click', () => openExerciseForm({ onSaved: () => { renderManageExercises(); refreshAllViews(); } }));
  listEl.appendChild(createBtn);

  if (names.length === 0) {
    listEl.insertAdjacentHTML('beforeend', '<div class="empty-inline">No hay ejercicios registrados.</div>');
    return;
  }

  names.forEach((name) => {
    const st = stats.get(name);
    const row = document.createElement('div');
    row.className = 'manage-item';
    row.innerHTML = `
      <div class="picker-item-left">
        <span class="picker-item-name">${escapeHtml(showName(name))}</span>
        <span class="picker-item-sub">${st ? `${st.count} ${st.count === 1 ? 'serie' : 'series'}` : 'Sin series todavía'}${findCustom(name) ? ', creado por ti' : ''}</span>
        <span class="muscle-tags">${muscleTagsHtml(name, { max: 4, compact: true }) || '<span class="caption">Sin músculos</span>'}</span>
      </div>
      <div class="manage-actions">
        <button class="btn-icon btn-muscles" type="button" aria-label="Editar músculos" title="Músculos">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4.5" r="2"/><path d="M7 8.5h10l-1.5 6h-7z"/><path d="M9 14.5 8 21M15 14.5l1 6.5"/></svg>
        </button>
        <button class="btn-icon btn-rename" type="button" aria-label="Renombrar" title="Renombrar">✎</button>
        <button class="btn-icon danger btn-purge" type="button" aria-label="Eliminar ejercicio" title="Eliminar">✕</button>
      </div>
    `;
    row.querySelector('.btn-muscles').addEventListener('click', () => openMuscleEditor(name));
    row.querySelector('.btn-rename').addEventListener('click', () => {
      renamingExerciseName = name;
      document.getElementById('modalRenameDesc').textContent = `Se actualizarán todas las series de "${showName(name)}".`;
      document.getElementById('renameInput').value = name;
      openOverlay('modalRename');
    });
    row.querySelector('.btn-purge').addEventListener('click', () => {
      openConfirm(
        'Eliminar ejercicio',
        st ? `Se borrarán las ${st.count} series registradas de "${showName(name)}". Esta acción no se puede deshacer.` : `Se eliminará el ejercicio "${showName(name)}".`,
        'Eliminar todo',
        async () => {
          await saveSnapshot(`antes de eliminar "${name}"`);
          records = records.filter((r) => r.ejercicio !== name);
          await window.WTDB.replaceAllRecords(records);
          await deleteExerciseMeta(name);
          await saveExerciseNote(name, '');
          await removeCustomExercise(name);
          if (selectedExerciseEntry === name) selectedExerciseEntry = '';
          if (selectedExerciseFilter === name) selectedExerciseFilter = '';
          haptic('warning');
          showToast(`"${showName(name)}" eliminado.`, 'error');
          refreshAllViews();
          renderManageExercises();
        }
      );
    });
    listEl.appendChild(row);
  });
}

// --- EXPORTAR / IMPORTAR (CSV EXCEL + JSON COMPLETO) ---

function buildExcelCsv() {
  const header = 'fecha;ejercicio;peso;reps';
  const lines = records.map((r) => {
    const ejClean = String(r.ejercicio).includes(';') || String(r.ejercicio).includes('"')
      ? `"${String(r.ejercicio).replace(/"/g, '""')}"`
      : String(r.ejercicio);
    const pesoExcel = formatKg(r.peso).replace('.', ',');
    return `${r.fecha};${ejClean};${pesoExcel};${r.reps}`;
  });
  return '\uFEFF' + [header, ...lines].join('\r\n') + '\r\n';
}

/** Ajustes, rutinas, ejercicios propios y peso corporal: lo que un respaldo trae además de series y comida. */
function settingsBackup() {
  return {
    keepAwake: settings.keepAwake,
    haptics: settings.haptics,
    ambient: settings.ambient,
    theme: settings.theme,
    github_repo: settings.github_repo,
    weightStep: settings.weightStep,
    rankReps: settings.rankReps,
    restBetween: settings.restBetween,
    equipment: settings.equipment,
    equipment_version: 3,
    exercise_meta: exerciseMeta,
    routines,
    tendon_routines: tendonRoutines,
    tendon_pain: tendonPain,
    custom_exercises: customExercises,
    week_goal: weekGoal,
    week_goals: weekGoals,
    train_notes: trainNotes,
    exercise_notes: exerciseNotes,
    profile,
    body_log: bodyLog,
    sleep_log: sleepLog,
    water_log: waterLog
  };
}

function buildJsonBackup() {
  return JSON.stringify(
    {
      app: 'workout-tracker',
      schema: 3,
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      settings: settingsBackup(),
      food: foodBackup(),
      records
    },
    null,
    2
  );
}

function getNativePlugin(name) {
  try {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return null;
    if (typeof cap.isPluginAvailable === 'function' && !cap.isPluginAvailable(name)) return null;
    return (cap.Plugins && cap.Plugins[name]) || null;
  } catch {
    return null;
  }
}

async function markBackupDone() {
  settings.lastBackupAt = Date.now();
  await window.WTDB.setSetting('lastBackupAt', settings.lastBackupAt);
  renderBackupStatus();
}

/**
 * En el APK: escribe el archivo en la caché con @capacitor/filesystem y abre el menú
 * de compartir de Android con @capacitor/share (Drive, WhatsApp, correo, Archivos…).
 * El WebView de Android no implementa navigator.share, por eso antes caía al textarea.
 * Devuelve true si el flujo nativo se encargó (aunque el usuario haya cancelado).
 */
async function exportNative(content, fileName, modalTitle) {
  const Filesystem = getNativePlugin('Filesystem');
  const Share = getNativePlugin('Share');
  if (!Filesystem || !Share) return false;

  let uri;
  try {
    const res = await Filesystem.writeFile({
      path: fileName,
      data: content,
      directory: 'CACHE',
      encoding: 'utf8',
      recursive: true
    });
    uri = res.uri;
  } catch (err) {
    console.warn('Filesystem.writeFile falló, usando fallback:', err);
    return false;
  }

  try {
    await Share.share({ title: modalTitle, dialogTitle: modalTitle, files: [uri] });
    haptic('success');
    showToast('Respaldo listo para guardar o compartir.');
    await markBackupDone();
  } catch (err) {
    const msg = String((err && err.message) || err || '');
    if (/cancel/i.test(msg)) {
      showToast('Exportación cancelada.', 'error');
    } else {
      console.warn('Share.share falló:', err);
      return false;
    }
  }
  return true;
}

async function exportTextFile(content, fileName, mimeType, modalTitle) {
  if (await exportNative(content, fileName, modalTitle)) return;

  const blob = new Blob([content], { type: mimeType });

  if (typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const file = new File([blob], fileName, { type: mimeType.split(';')[0] });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: modalTitle });
        haptic('success');
        showToast('Respaldo listo para guardar o compartir.');
        await markBackupDone();
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch {}

  if (/Android/i.test(navigator.userAgent)) {
    document.getElementById('modalExportTitle').textContent = modalTitle;
    document.getElementById('exportTextarea').value = content.replace(/^\uFEFF/, '');
    openOverlay('modalExport');
  } else {
    showToast(`${fileName} descargado.`);
    await markBackupDone();
  }
}

function splitCsvLine(line, delimiter) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

/**
 * Devuelve { rows, skipped } donde skipped = [{ line, error }] para avisar qué filas
 * no se importaron (antes se saltaban en silencio).
 */
function parseCsvText(text) {
  const empty = { rows: [], skipped: [] };
  const cleaned = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) return empty;
  const rawLines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) return empty;

  const delimiter = rawLines[0].includes(';') ? ';' : ',';
  const headerCols = splitCsvLine(rawLines[0], delimiter).map((h) => h.trim().toLowerCase());

  const idxFecha = headerCols.indexOf('fecha');
  const idxEj = headerCols.indexOf('ejercicio');
  const idxPeso = headerCols.indexOf('peso');
  const idxReps = headerCols.indexOf('reps');

  if (idxFecha === -1 || idxEj === -1 || idxPeso === -1 || idxReps === -1) {
    throw new Error('El CSV debe tener columnas: fecha, ejercicio, peso, reps.');
  }

  const rows = [];
  const skipped = [];
  const baseTs = Date.now();
  for (let i = 1; i < rawLines.length; i++) {
    const cols = splitCsvLine(rawLines[i], delimiter);
    const v = validarSerie({
      fecha: cols[idxFecha],
      ejercicio: cols[idxEj],
      peso: cols[idxPeso],
      reps: cols[idxReps]
    });
    if (!v.ok) {
      skipped.push({ line: i + 1, error: v.error });
      continue;
    }
    rows.push({ id: uid(), ...v.value, createdAt: baseTs + i });
  }
  return { rows, skipped };
}

function describeSkipped(skipped) {
  if (!skipped.length) return '';
  const ejemplos = skipped.slice(0, 3).map((s) => `línea ${s.line}: ${s.error}`).join('; ');
  const extra = skipped.length > 3 ? '…' : '';
  return ` ${skipped.length} ${skipped.length === 1 ? 'fila no se importará' : 'filas no se importarán'} (${ejemplos}${extra}).`;
}

/**
 * Aplica los ajustes de un respaldo. Todo pasa por los mismos filtros que al abrir la app: un
 * archivo dañado no puede dejar una pantalla sin abrir. `exact`: volver a una copia tal cual.
 */
async function applySettingsBackup(s, { exact = false } = {}) {
  const save = (key, value) => window.WTDB.setSetting(key, value);
  if (s.theme) {
    applyTheme(s.theme);
    await save('theme', settings.theme);
  }
  if (typeof s.keepAwake === 'boolean') {
    await applyKeepAwake(s.keepAwake);
    await save('keepAwake', settings.keepAwake);
  }
  if (typeof s.haptics === 'boolean') {
    settings.haptics = s.haptics;
    await save('haptics', settings.haptics);
  }
  if (typeof s.ambient === 'boolean') {
    settings.ambient = s.ambient;
    await save('ambient', settings.ambient);
    syncAmbient();
  }
  if (s.exercise_meta && typeof s.exercise_meta === 'object') {
    exerciseMeta = readExerciseMeta(s.exercise_meta);
    migrateExerciseMeta(exerciseMeta);
    await saveExerciseMeta();
  }
  if (Array.isArray(s.custom_exercises)) {
    customExercises = readCustomExercises(s.custom_exercises);
    await saveCustomExercises();
  }
  if (s.train_notes && typeof s.train_notes === 'object') {
    // Al importar, las notas de este teléfono mandan si el mismo día tiene dos
    trainNotes = exact ? readTrainNotes(s.train_notes) : { ...readTrainNotes(s.train_notes), ...trainNotes };
    await save('train_notes', trainNotes);
  }
  if (s.exercise_notes && typeof s.exercise_notes === 'object') {
    exerciseNotes = exact ? readExerciseNotes(s.exercise_notes) : { ...readExerciseNotes(s.exercise_notes), ...exerciseNotes };
    await save('exercise_notes', exerciseNotes);
  }
  if (Number(s.week_goal) >= 1 && Number(s.week_goal) <= 7) {
    weekGoal = Number(s.week_goal);
    weekGoals = readWeekGoals(s.week_goals);
    await save('week_goal', weekGoal);
    await save('week_goals', weekGoals);
  }
  if (s.profile && typeof s.profile === 'object') {
    profile = readProfile({ ...profile, ...s.profile });
    await saveProfile();
  }
  if (Array.isArray(s.body_log)) {
    bodyLog = readBodyLog(s.body_log);
    await saveBodyLog();
  }
  if (Array.isArray(s.sleep_log)) {
    // Al importar, las noches de este teléfono mandan si el mismo día está en los dos
    sleepLog = readSleepLog(exact ? s.sleep_log : [...s.sleep_log, ...sleepLog]);
    await saveSleepLog();
  }
  if (s.water_log && typeof s.water_log === 'object') {
    // Igual que el sueño: si el mismo día está en los dos, manda este teléfono
    waterLog = exact ? readWaterLog(s.water_log) : { ...readWaterLog(s.water_log), ...waterLog };
    await saveWaterLog();
  }
  if (Array.isArray(s.routines)) {
    routines = readRoutines(s.routines);
    if (Array.isArray(s.tendon_routines) && s.tendon_routines.length) tendonRoutines = readRoutines(s.tendon_routines);
    await saveRoutines();
  }
  if (s.tendon_pain) {
    tendonPain = readTendonPain(s.tendon_pain);
    await window.WTDB.setSetting('tendon_pain', tendonPain);
  }
  if (Array.isArray(s.equipment)) {
    settings.equipment = CAT().splitMachines(s.equipment).filter((id) => ALL_EQUIPMENT.includes(id));
    if (!(s.equipment_version >= 3)) settings.equipment = withPullBar(settings.equipment);
    await save('equipment', settings.equipment);
  }
  if (Number(s.restBetween) >= 30 && Number(s.restBetween) <= 600) {
    settings.restBetween = Number(s.restBetween);
    await save('restBetween', settings.restBetween);
  }
  if (Number(s.rankReps) >= 1 && Number(s.rankReps) <= 12) {
    settings.rankReps = Math.round(Number(s.rankReps));
    await save('rankReps', settings.rankReps);
  }
  if (Number(s.weightStep) > 0) {
    settings.weightStep = Number(s.weightStep);
    await save('weightStep', settings.weightStep);
    document.querySelectorAll('.step-pill').forEach((pill) => {
      pill.classList.toggle('active', Number(pill.dataset.step) === settings.weightStep);
    });
  }
}

// --- COPIA AUTOMÁTICA ANTES DE CAMBIOS MASIVOS ---

/**
 * Guarda el historial completo antes de reemplazar, purgar, renombrar o guardar la tabla,
 * para poder volver atrás desde Perfil aunque ya haya pasado el toast de "Deshacer".
 */
async function saveSnapshot(reason, { withFood = false, withSettings = false } = {}) {
  settings.autoSnapshot = { at: Date.now(), reason, records: records.map((r) => ({ ...r })) };
  // La comida solo cambia de golpe al importar un respaldo
  if (withFood) settings.autoSnapshot.food = JSON.parse(JSON.stringify(foodBackup()));
  if (withSettings) settings.autoSnapshot.settings = JSON.parse(JSON.stringify(settingsBackup()));
  await window.WTDB.setSetting('autoSnapshot', settings.autoSnapshot);
  renderBackupStatus();
}

async function restoreSnapshot() {
  const snap = settings.autoSnapshot;
  if (!snap || !Array.isArray(snap.records)) return;
  const current = records.map((r) => ({ ...r }));
  const foodNow = snap.food ? JSON.parse(JSON.stringify(foodBackup())) : null;
  const settingsNow = snap.settings ? JSON.parse(JSON.stringify(settingsBackup())) : null;
  records = snap.records.map(normalizeRecord).filter(Boolean);
  await window.WTDB.replaceAllRecords(records);
  if (snap.food) await replaceFoodData(readFoodBackup(snap.food));
  if (snap.settings) await applySettingsBackup(snap.settings, { exact: true });
  // El estado previo a restaurar pasa a ser la nueva copia: restaurar es reversible.
  settings.autoSnapshot = { at: Date.now(), reason: 'antes de restaurar la copia', records: current };
  if (foodNow) settings.autoSnapshot.food = foodNow;
  if (settingsNow) settings.autoSnapshot.settings = settingsNow;
  await window.WTDB.setSetting('autoSnapshot', settings.autoSnapshot);
  haptic('success');
  showToast(`Copia restaurada (${records.length} series).`);
  refreshAllViews();
  renderBackupStatus();
}

function daysSince(ts) {
  return Math.floor((Date.now() - ts) / 86400000);
}

function backupIsDue() {
  return !settings.lastBackupAt || daysSince(settings.lastBackupAt) >= BACKUP_REMINDER_DAYS;
}

function goToBackup() {
  openPerfilSection('pfRespaldo');
}

let updateFound = null;      // { tag, url } si GitHub tiene una versión más nueva que esta

/** El ícono de Perfil se enciende solo cuando hay versión nueva. */
function renderPerfilAlert() {
  const nav = document.getElementById('btnPerfil');
  const fresh = Boolean(updateFound && compareSemver(updateFound.tag, APP_VERSION) > 0);
  nav.classList.toggle('has-update', fresh);
  nav.setAttribute('aria-label', fresh ? 'Perfil, hay una versión nueva' : 'Perfil');
  const card = document.getElementById('updateCard');
  card.classList.toggle('hidden', !fresh);
  if (fresh) card.innerHTML = `<div><b>Versión nueva</b><span>${escapeHtml(updateFound.tag)}, tienes la v${escapeHtml(APP_VERSION)}</span></div><a href="${escapeHtml(updateFound.url)}" target="_blank" rel="noopener">Descargar</a>`;
}

const UPDATE_EVERY = 3600000;
let updateCheckedAt = 0;

/** De dónde salen las versiones: el guardado si sirve, o el de siempre. */
const updateRepo = () => (/^[\w.-]+\/[\w.-]+$/.test(settings.github_repo) ? settings.github_repo : DEFAULT_REPO);

/** Al abrir la app y al volver a ella (cada una hora como mucho): mira en silencio si hay versión nueva. */
async function autoCheckUpdate() {
  const repo = updateRepo();
  if (Date.now() - updateCheckedAt < UPDATE_EVERY) return;
  updateCheckedAt = Date.now();
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return;
    setUpdateFound(await res.json());
  } catch {
    updateCheckedAt = 0;     // sin internet: se intenta la próxima vez que abras
  }
}

/** Solo cuenta si el APK ya está subido: la versión aparece en GitHub unos minutos antes. */
function setUpdateFound(data) {
  const apk = (data.assets || []).find((a) => String(a.name).toLowerCase().endsWith('.apk'));
  updateFound = apk && compareSemver(data.tag_name, APP_VERSION) > 0 ? { tag: data.tag_name, url: apk.browser_download_url } : null;
  window.WTDB.setSetting('update_found', updateFound);
  renderPerfilAlert();
}

function renderBackupStatus() {
  const due = backupIsDue() && (records.length > 0 || foodLog.length > 0);
  const el = document.getElementById('pfRespaldoSub');
  if (!settings.lastBackupAt) {
    el.textContent = due ? 'Nunca has respaldado: tus datos viven solo en este teléfono' : 'Tus datos viven solo en este teléfono';
  } else {
    const d = daysSince(settings.lastBackupAt);
    el.textContent = `Último: ${d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`}`;
  }
  el.classList.toggle('warn', due);
  const btn = document.getElementById('btnRestoreSnapshot');
  if (btn) {
    const snap = settings.autoSnapshot;
    btn.classList.toggle('hidden', !snap);
    if (snap) {
      btn.textContent = `Restaurar copia automática (${formatDay(localISOFromTs(snap.at))}, ${snap.reason})`;
    }
  }
}

// --- VERIFICADOR DE ACTUALIZACIONES (GITHUB RELEASES) ---

function compareSemver(a, b) {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na !== nb) return na > nb ? 1 : -1;
  }
  return 0;
}

async function checkForUpdates() {
  if (isWeb()) return checkWebUpdate();
  const statusEl = document.getElementById('updateStatus');
  const repo = updateRepo();
  statusEl.classList.remove('hidden');
  statusEl.textContent = 'Consultando última versión en GitHub…';

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (!res.ok) {
      throw new Error(res.status === 404 ? 'No hay releases publicados aún (o el repo es privado).' : `HTTP ${res.status}`);
    }
    const data = await res.json();
    setUpdateFound(data);
    const latestTag = data.tag_name || '';
    const apkAsset = (data.assets || []).find((a) => String(a.name).toLowerCase().endsWith('.apk'));

    if (compareSemver(latestTag, APP_VERSION) > 0) {
      const notes = data.body ? `<div class="muted" style="margin-top:6px;">${escapeHtml(data.body.slice(0, 240))}</div>` : '';
      const dlUrl = apkAsset ? apkAsset.browser_download_url : data.html_url;
      const btnText = apkAsset ? `Descargar ${escapeHtml(apkAsset.name)}` : 'Abrir Release en GitHub';
      statusEl.innerHTML = `<strong>Nueva versión: ${escapeHtml(latestTag)}</strong> (instalada: v${escapeHtml(APP_VERSION)})${notes}<a href="${escapeHtml(dlUrl)}" target="_blank" rel="noopener">${btnText}</a>`;
      haptic('success');
    } else {
      statusEl.innerHTML = `<strong>App al día</strong> (tienes la v${escapeHtml(APP_VERSION)}; la última en GitHub es ${escapeHtml(latestTag || 'N/D')}).`;
    }
  } catch (err) {
    statusEl.textContent = `No se pudo comprobar: ${err.message}`;
  }
}

// --- REFRESH GLOBAL ---

function refreshAllViews() {
  renderEntryPanel();
  if (activeTab === 'progreso') renderProgress();
  if (activeTab === 'historial') renderHistory();
  if (activeTab === 'ajustes') renderPerfil();
  if (activeTab === 'entrenar') renderTrain();
  if (activeTab === 'musculos') renderMuscles();
  if (activeTab === 'cuerpo') renderBody();
  if (activeTab === 'nutricion') renderFoodTrend();
  if (activeTab === 'salud') renderSalud();
  if (activeTab === 'comida') renderFood();
  if (activeTab === 'ayuno') renderFast();
  renderHeader();
}

/** Al pasar la medianoche "hoy" cambia: la semana y el diario se vuelven a dibujar. */
let seenDay = todayISO();
function checkNewDay() {
  if (seenDay === todayISO()) return;
  seenDay = todayISO();
  tabScroll.clear();
  refreshStaleDate();
  if (activeTab === 'comida') renderFood();
  if (activeTab === 'ayuno') renderFast();
  if (activeTab === 'nutricion') renderFoodTrend();
  if (activeTab === 'salud') renderSalud();
  if (activeTab === 'entrenar' && !session) renderTrain();
  renderHeader();
}

// --- INICIALIZACIÓN ---

async function init() {

  // Bloqueo de zoom táctil accidental (pinch)
  document.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // Con el teclado abierto se esconde la barra de abajo. En Android el teclado achica la ventana
  // entera, así que se compara con el alto que tenía sin él. Se pide además que haya un campo
  // activo: en pantalla dividida la ventana también es baja y ahí la barra tiene que seguir.
  let fullHeight = window.innerHeight;
  let fullWidth = window.innerWidth;
  const typing = () => {
    const el = document.activeElement;
    return Boolean(el && el.matches('textarea, input:not([type="checkbox"]):not([type="range"]):not([type="date"]):not([type="time"]):not([type="file"])'));
  };
  const syncKeyboardClass = () => {
    if (window.innerWidth !== fullWidth) {
      fullWidth = window.innerWidth;
      fullHeight = window.innerHeight;
    }
    fullHeight = Math.max(fullHeight, window.innerHeight);
    const visible = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    document.body.classList.toggle('keyboard-open', typing() && fullHeight - visible > 150);
  };
  if (window.visualViewport) window.visualViewport.addEventListener('resize', syncKeyboardClass);
  window.addEventListener('resize', syncKeyboardClass);
  document.addEventListener('focusin', syncKeyboardClass);
  document.addEventListener('focusout', () => setTimeout(syncKeyboardClass, 400));

  // Atrás: en el APK llega por MainActivity; en el navegador, por el historial o Escape
  window.addEventListener('pointerdown', armBrowserBack, { capture: true, passive: true });
  window.addEventListener('popstate', () => {
    if (!handleBack()) history.back();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeTopOverlay();
  });

  // Inicializar IndexedDB con migración segura desde localStorage
  const initRes = await window.WTDB.init(normalizeRecord, INITIAL_SEED, DEFAULT_REPO);
  records = initRes.records;
  settings = {
    keepAwake: initRes.settings.keepAwake !== false,
    haptics: initRes.settings.haptics !== false,
    ambient: initRes.settings.ambient !== false,
    theme: initRes.settings.theme === 'charcoal' ? 'charcoal' : 'oled',
    github_repo: initRes.settings.github_repo || DEFAULT_REPO,
    weightStep: Number(initRes.settings.weightStep) || 2.5,
    rankReps: Math.max(1, Math.min(12, Math.round(Number(initRes.settings.rankReps)) || 8)),
    selectedExercise: initRes.settings.selectedExercise || '',
    lastBackupAt: Number(initRes.settings.lastBackupAt) || 0,
    autoSnapshot: initRes.settings.autoSnapshot || null
  };

  document.getElementById('fechaInput').value = todayISO();

  // Inicializar gráfico HiDPI local
  progressChart = window.WTChart.createProgressChart(
    document.getElementById('progressChart'),
    updateChartReadout,
    { line: '#ff4655', fillTop: 'rgba(255, 70, 85, 0.42)', fillBot: 'rgba(255, 70, 85, 0.03)' }
  );
  window.addEventListener('resize', () => {
    if (activeTab === 'progreso' && progressChart) progressChart.redraw();
  });

  // Aplicar preferencias nativas
  applyTheme(settings.theme);
  await applyKeepAwake(settings.keepAwake);
  document.getElementById('toggleHaptics').checked = settings.haptics;
  document.querySelectorAll('.step-pill').forEach((pill) => {
    pill.classList.toggle('active', Number(pill.dataset.step) === settings.weightStep);
  });

  // Al volver de segundo plano: re-adquirir Wake Lock y corregir la fecha si cambió el día
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    syncScreen();
    refreshStaleDate();
    checkNewDay();
  });
  setInterval(checkNewDay, 30000);

  // ¿Hay versión nueva? Solo en el teléfono: en el navegador no hay nada que instalar
  updateFound = initRes.settings.update_found || null;
  renderPerfilAlert();
  if (window.Capacitor?.isNativePlatform?.()) {
    autoCheckUpdate();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) autoCheckUpdate(); });
  }

  // Recordatorio de respaldo
  renderBackupStatus();
  if ((records.length > 0 || foodLog.length > 0) && backupIsDue()) {
    // Una vez al día como máximo; el aviso en Perfil, Respaldo queda hasta que exportes
    if (initRes.settings.backupNagDay !== todayISO()) {
      window.WTDB.setSetting('backupNagDay', todayISO());
      setTimeout(() => {
        if (getOpenOverlayIds().length) return;
        showToast(settings.lastBackupAt
          ? `Tu último respaldo es de hace ${daysSince(settings.lastBackupAt)} días.`
          : 'Aún no tienes un respaldo de tus datos.', 'info', { label: 'Respaldar', fn: goToBackup });
      }, 1200);
    }
  }

  // Seleccionar último ejercicio usado y precargar peso/reps
  const recents = getExercisesSortedByRecent();
  if (settings.selectedExercise) {
    // Puede ser un ejercicio del catálogo recién elegido, aún sin series
    selectedExerciseEntry = settings.selectedExercise;
  } else if (recents.length > 0) {
    selectedExerciseEntry = recents[0].name;
  }
  selectedExerciseFilter = selectedExerciseEntry || (recents[0] ? recents[0].name : '');
  initTraining(initRes.settings);
  initCelebrate();
  initAmbient();
  // Perfil: lo que se despliega baja desde su título
  document.querySelectorAll('details.pf').forEach((d) => d.addEventListener('toggle', () => {
    if (d.open) [...d.children].slice(1).forEach((el) => motion(el, [{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' }));
  }));
  syncScreen();
  initBody(initRes.settings);
  initFood(initRes.settings, initRes.food);
  initFasting(initRes.settings);
  initScan();
  initFitia(initRes.settings);
  initAi(initRes.settings);
  initHome();
  initSleep(initRes.settings);
  initWater(initRes.settings);
  initVitals(initRes.settings);
  initHealth(initRes.settings);
  if (selectedExerciseEntry) fillLastSetValues(selectedExerciseEntry);

  renderEntryPanel();
  // Con un entrenamiento abierto se vuelve directo a él; si no, se parte en Hoy
  switchTab(session ? 'entrenar' : HOME_TAB);

  // Quien venía de otra versión ve una sola vez dónde quedó cada cosa (la primera fila es de ejemplo)
  if (initRes.settings.layout !== LAYOUT && !session) {
    window.WTDB.setSetting('layout', LAYOUT);
    if (records.length > 1 || foodLog.length) setTimeout(() => openOverlay('modalMoved'), 400);
  }

  if (initRes.migratedCount && initRes.migratedCount > 0) {
    showToast(`Historial migrado a IndexedDB (${initRes.migratedCount} series).`);
  }

  // --- EVENTOS ---

  // Bottom tabs
  document.querySelectorAll('[data-subtab]').forEach((b) => b.addEventListener('click', () => openSubtab(b.dataset.subtab)));
  document.querySelectorAll('.nav-btn, .hd-user').forEach((btn) => {
    // Progreso vuelve a la última sección que usaste
    btn.addEventListener('click', () => {
      const to = lastSection[btn.dataset.tab] || btn.dataset.tab;
      if (activeTab === 'musculos' && to === activeTab) dropMuscleSelection();
      // Tocar la pestaña en la que ya estás sube al comienzo
      if (to === activeTab && to !== 'coach') window.scrollTo({ top: 0, behavior: calmMotion() ? 'instant' : 'smooth' });
      switchTab(to, { keep: !btn.classList.contains('hd-user') });
    });
  });

  // Toast Undo
  document.getElementById('toastAction').addEventListener('click', async () => {
    const cb = toastUndoCallback;
    toastUndoCallback = null;
    clearTimeout(toastTimer);
    document.getElementById('toast').classList.remove('show');
    if (cb) await cb();
  });

  // Cerrar bottom sheets por botón o backdrop
  document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
    btn.addEventListener('click', () => closeOverlay(btn.dataset.closeSheet));
  });
  document.querySelectorAll('.sheet-backdrop').forEach((bd) => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd) closeOverlay(bd.id);
    });
  });

  // Picker ejercicio
  document.getElementById('btnOpenExercisePicker').addEventListener('click', () => openExercisePicker('entry'));
  document.getElementById('btnExerciseSets').addEventListener('click', () => openExerciseSets(selectedExerciseFilter));
  document.getElementById('btnOpenFilterPicker').addEventListener('click', () => openExercisePicker('filter'));
  document.getElementById('pickerSearch').addEventListener('input', (e) => renderExercisePickerList(e.target.value));

  // Fecha y chips rápidos
  document.getElementById('fechaInput').addEventListener('change', () => {
    fechaElegidaManual = document.getElementById('fechaInput').value !== todayISO();
    updateFechaChipLabel();
    renderTodaySets();
  });
  document.getElementById('btnSetToday').addEventListener('click', () => {
    document.getElementById('fechaInput').value = todayISO();
    fechaElegidaManual = false;
    haptic('tick');
    updateFechaChipLabel();
    renderTodaySets();
  });
  document.getElementById('btnRepeatLast').addEventListener('click', () => {
    if (!selectedExerciseEntry || !fillLastSetValues(selectedExerciseEntry)) {
      showToast('Sin serie previa para este ejercicio.', 'error');
      return;
    }
    haptic('light');
    showToast(isCardio(selectedExerciseEntry) ? 'Último cardio cargado.' : 'Último peso y reps cargados.');
  });

  // Incremento de peso
  document.querySelectorAll('.step-pill').forEach((pill) => {
    pill.addEventListener('click', async () => {
      const val = Number(pill.dataset.step) || 2.5;
      settings.weightStep = val;
      await window.WTDB.setSetting('weightStep', val);
      document.querySelectorAll('.step-pill').forEach((p) => p.classList.toggle('active', p === pill));
      haptic('tick');
    });
  });

  // Steppers peso/reps
  const bumpPeso = (dir) => {
    const input = document.getElementById('pesoInput');
    const cur = parseNumberFlexible(input.value);
    const base = Number.isFinite(cur) ? cur : 0;
    const next = Math.max(0, roundClean(base + dir * (isCardio(selectedExerciseEntry) ? 0.5 : settings.weightStep)));
    input.value = formatKg(next);
    syncLiveRmPreview();
    haptic('tick');
  };
  document.getElementById('btnPesoMinus').addEventListener('click', () => bumpPeso(-1));
  document.getElementById('btnPesoPlus').addEventListener('click', () => bumpPeso(1));

  const bumpReps = (dir) => {
    const input = document.getElementById('repsInput');
    const cur = Math.round(parseNumberFlexible(input.value));
    const base = Number.isFinite(cur) ? cur : 1;
    const next = isCardio(selectedExerciseEntry) ? Math.min(MAX_MINUTES, Math.max(5, base + dir * 5)) : Math.min(MAX_REPS, Math.max(1, base + dir));
    input.value = String(next);
    syncLiveRmPreview();
    haptic('tick');
  };
  document.getElementById('btnRepsMinus').addEventListener('click', () => bumpReps(-1));
  document.getElementById('btnRepsPlus').addEventListener('click', () => bumpReps(1));

  document.getElementById('pesoInput').addEventListener('input', syncLiveRmPreview);
  document.getElementById('repsInput').addEventListener('input', syncLiveRmPreview);

  // Guardar serie
  document.getElementById('formRegistro').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedExerciseEntry) {
      haptic('error');
      openExercisePicker('entry');
      showToast('Elige o crea un ejercicio primero.', 'error');
      return;
    }

    refreshStaleDate();
    const v = validarSerie({
      fecha: document.getElementById('fechaInput').value || todayISO(),
      ejercicio: selectedExerciseEntry,
      peso: document.getElementById('pesoInput').value,
      reps: document.getElementById('repsInput').value
    });
    if (!v.ok) {
      haptic('error');
      showToast(`Revisa la serie: ${v.error}.`, 'error');
      return;
    }
    const rec = { id: uid(), ...v.value, ejercicio: selectedExerciseEntry, createdAt: Date.now() };
    records.push(rec);
    await window.WTDB.putRecord(rec, records);
    selectedExerciseFilter = selectedExerciseEntry;
    haptic('success');

    const card = document.querySelector('.entry-card');
    card.classList.remove('pulse-saved');
    void card.offsetWidth;
    card.classList.add('pulse-saved');

    const before = records.filter((r) => r !== rec);
    const ups = muscleRises(before, records);
    const general = overallRise(before, records);
    if (general && !calmMotion()) showRankUp([general, ...ups]);
    else if (ups.length) riseToast(ups);
    else showToast(`${selectedExerciseEntry}: ${setText(rec)}`);
    refreshAllViews();
    if (!isCardio(rec.ejercicio)) afterSetSaved(rec.ejercicio);
  });

  // Modos gráfico
  document.querySelectorAll('[data-cardio-mode]').forEach((b) => b.addEventListener('click', () => {
    cardioMode = b.dataset.cardioMode;
    haptic('tick');
    renderProgress();
  }));
  document.querySelectorAll('#view-progreso [data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#view-progreso [data-mode]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      chartMode = btn.dataset.mode;
      haptic('tick');
      renderProgress();
    });
  });

  // Historial búsqueda y vista Tarjetas/Tabla
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) switchTab(b.dataset.go); });
  document.getElementById('historySearch').addEventListener('input', renderHistory);
  document.getElementById('btnMoreHistory').addEventListener('click', () => {
    historyWeeks += HISTORY_PAGE;
    haptic('tick');
    renderHistory();
  });
  document.getElementById('btnClearSearch').addEventListener('click', () => {
    document.getElementById('historySearch').value = '';
    haptic('tick');
    renderHistory();
  });
  document.getElementById('btnModeCards').addEventListener('click', () => {
    historyViewMode = 'cards';
    haptic('tick');
    renderHistory();
  });
  document.getElementById('btnModeTable').addEventListener('click', () => {
    historyViewMode = 'table';
    haptic('tick');
    renderHistory();
  });

  // Tabla clásica
  document.getElementById('btnAgregarFila').addEventListener('click', () => {
    const tbody = document.getElementById('tablaBody');
    const defaultEj = selectedExerciseEntry || getExercisesSortedAlpha()[0] || '';
    tbody.prepend(createTableRowElement({ id: uid(), fecha: todayISO(), ejercicio: defaultEj, peso: 0, reps: 8 }));
    haptic('light');
  });

  document.getElementById('btnGuardarTabla').addEventListener('click', async () => {
    const isFiltered = Boolean(foldText(document.getElementById('historySearch').value));
    const rows = Array.from(document.querySelectorAll('#tablaBody tr'));
    const edited = [];
    for (let i = 0; i < rows.length; i++) {
      const tr = rows[i];
      const v = validarSerie({
        fecha: tr.querySelector('.t-fecha').value,
        ejercicio: tr.querySelector('.t-ejercicio').value,
        peso: tr.querySelector('.t-peso').value,
        reps: tr.querySelector('.t-reps').value
      });
      if (!v.ok) {
        haptic('error');
        showToast(`Fila ${i + 1}: ${v.error}.`, 'error');
        return;
      }
      const existing = records.find((r) => r.id === tr.dataset.id);
      edited.push({
        id: tr.dataset.id || uid(),
        ...v.value,
        createdAt: existing ? (existing.createdAt || Date.now()) : Date.now() + i
      });
    }

    await saveSnapshot('antes de guardar la tabla');
    const previous = records.slice();
    if (isFiltered) {
      const visibleIds = new Set(getFilteredHistoryRecords().map((r) => r.id));
      records = records.filter((r) => !visibleIds.has(r.id)).concat(edited);
    } else {
      records = edited;
    }
    await window.WTDB.replaceAllRecords(records);
    haptic('success');
    showToast('Tabla guardada.', 'success', async () => {
      records = previous;
      await window.WTDB.replaceAllRecords(records);
      refreshAllViews();
    });
    refreshAllViews();
  });

  // Editar serie individual (sheet)
  document.getElementById('formEditSet').addEventListener('submit', async (e) => {
    e.preventDefault();
    const idx = records.findIndex((r) => r.id === editingSetId);
    if (idx === -1) {
      closeOverlay('sheetEditSet');
      return;
    }
    const v = validarSerie({
      ejercicio: document.getElementById('editEjercicio').value,
      fecha: document.getElementById('editFecha').value,
      peso: document.getElementById('editPeso').value,
      reps: document.getElementById('editReps').value
    });
    if (!v.ok) {
      haptic('error');
      showToast(`Revisa la serie: ${v.error}.`, 'error');
      return;
    }
    records[idx] = { ...records[idx], ...v.value };
    await window.WTDB.putRecord(records[idx], records);
    closeOverlay('sheetEditSet');
    haptic('success');
    showToast('Serie actualizada.');
    refreshAllViews();
  });

  document.getElementById('btnDuplicateSet').addEventListener('click', async () => {
    const rec = records.find((r) => r.id === editingSetId);
    if (!rec) return;
    closeOverlay('sheetEditSet');
    await duplicateSet({ ...rec });
  });

  document.getElementById('btnDeleteSet').addEventListener('click', async () => {
    const id = editingSetId;
    closeOverlay('sheetEditSet');
    await deleteSingleSet(id);
  });

  // Perfil
  document.getElementById('toggleKeepAwake').addEventListener('change', async (e) => {
    await applyKeepAwake(e.target.checked);
    await window.WTDB.setSetting('keepAwake', e.target.checked);
    haptic('light');
  });

  document.getElementById('toggleHaptics').addEventListener('change', async (e) => {
    settings.haptics = e.target.checked;
    await window.WTDB.setSetting('haptics', settings.haptics);
    if (settings.haptics) haptic('success');
  });

  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const choice = btn.dataset.themeChoice;
      applyTheme(choice);
      await window.WTDB.setSetting('theme', choice);
      haptic('tick');
    });
  });

  // Gestionar ejercicios
  document.getElementById('btnOpenManageExercises').addEventListener('click', () => {
    renderManageExercises();
    openOverlay('sheetManageExercises');
  });

  document.getElementById('btnCancelRename').addEventListener('click', () => closeOverlay('modalRename'));
  document.getElementById('btnConfirmRename').addEventListener('click', async () => {
    const nextName = toTitleCase(document.getElementById('renameInput').value);
    if (!nextName) {
      showToast('Escribe un nombre válido.', 'error');
      return;
    }
    await saveSnapshot(`antes de renombrar "${renamingExerciseName}"`);
    records = records.map((r) => (r.ejercicio === renamingExerciseName ? { ...r, ejercicio: nextName } : r));
    await window.WTDB.replaceAllRecords(records);
    await renameExerciseMeta(renamingExerciseName, nextName);
    await renameCustomExercise(renamingExerciseName, nextName);
    if (selectedExerciseEntry === renamingExerciseName) {
      selectedExerciseEntry = nextName;
      settings.selectedExercise = nextName;
      await window.WTDB.setSetting('selectedExercise', nextName);
    }
    if (selectedExerciseFilter === renamingExerciseName) selectedExerciseFilter = nextName;
    closeOverlay('modalRename');
    haptic('success');
    showToast(`Renombrado a "${showName(nextName)}".`);
    refreshAllViews();
    renderManageExercises();
  });

  // Confirmación nativa
  document.getElementById('btnConfirmNo').addEventListener('click', () => {
    confirmCallback = null;
    closeOverlay('modalConfirm');
  });
  document.getElementById('btnConfirmYes').addEventListener('click', async () => {
    const cb = confirmCallback;
    confirmCallback = null;
    closeOverlay('modalConfirm');
    if (cb) await cb();
  });

  // Exportar / Importar CSV y JSON
  document.getElementById('btnExportarCsv').addEventListener('click', () => {
    exportTextFile(buildExcelCsv(), 'historial_entrenamiento.csv', 'text/csv;charset=utf-8;', 'Exportar CSV (Excel)');
  });
  document.getElementById('btnExportarJson').addEventListener('click', () => {
    exportTextFile(buildJsonBackup(), `workout-tracker-backup-${todayISO()}.json`, 'application/json;charset=utf-8;', 'Respaldo JSON');
  });

  document.getElementById('inputImportCsv').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { rows, skipped } = parseCsvText(await file.text());
      if (rows.length === 0) {
        showToast(`No se encontraron filas válidas en el CSV.${describeSkipped(skipped)}`, 'error');
        return;
      }
      pendingImport = { kind: 'csv', rows };
      document.getElementById('modalImportTitle').textContent = 'Importar CSV';
      document.getElementById('modalImportDesc').textContent =
        `Se encontraron ${rows.length} series válidas.${describeSkipped(skipped)} ¿Qué deseas hacer?`;
      openOverlay('modalImport');
    } catch (err) {
      haptic('error');
      showToast(err.message || 'Error al leer el CSV.', 'error');
    }
  });

  document.getElementById('inputImportJson').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const rawArr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.records) ? parsed.records : parsed.food ? [] : null);
      if (!rawArr) throw new Error('Formato JSON no reconocido.');
      const rows = [];
      const skipped = [];
      rawArr.forEach((raw, i) => {
        const rec = normalizeRecord(raw);
        if (rec) rows.push(rec);
        else skipped.push({ line: i + 1, error: raw && typeof raw === 'object' ? validarSerie(raw).error || 'inválida' : 'inválida' });
      });
      const food = readFoodBackup(parsed.food);
      const comidas = food ? food.log.length : 0;
      if (rows.length === 0 && comidas === 0) throw new Error('El respaldo no contiene series ni comidas válidas.');
      const existingIds = new Set(records.map((r) => r.id));
      const repetidas = rows.filter((r) => existingIds.has(r.id)).length;
      pendingImport = { kind: 'json', rows, settings: parsed.settings || null, food };
      document.getElementById('modalImportTitle').textContent = 'Restaurar respaldo JSON';
      document.getElementById('modalImportDesc').textContent =
        `Se encontraron ${rows.length} series válidas` +
        (comidas ? ` y ${comidas} ${comidas === 1 ? 'registro' : 'registros'} de comida` : '') +
        (repetidas ? ` (${repetidas} series ya están en el teléfono y no se duplicarán al agregar)` : '') +
        `.${describeSkipped(skipped).replace(/fila/g, 'serie').replace(/línea/g, 'n.º')} ¿Qué deseas hacer?`;
      openOverlay('modalImport');
    } catch (err) {
      haptic('error');
      showToast(err.message || 'Error al leer JSON.', 'error');
    }
  });

  document.getElementById('btnImportMerge').addEventListener('click', async () => {
    // Se toma y se limpia al inicio: un doble toque no importa dos veces
    const imp = pendingImport;
    pendingImport = null;
    if (!imp) return;
    // Un id repetido es la misma serie: se omite en vez de duplicarla con un id nuevo
    const existingIds = new Set(records.map((r) => r.id));
    const toAdd = imp.rows.filter((r) => !existingIds.has(r.id));
    const omitidas = imp.rows.length - toAdd.length;
    await saveSnapshot('antes de importar', { withFood: Boolean(imp.food) });
    records = records.concat(toAdd);
    await window.WTDB.replaceAllRecords(records);
    const comidas = imp.food ? await mergeFoodData(imp.food) : 0;
    closeOverlay('modalImport');
    haptic('success');
    showToast(`${toAdd.length} series agregadas${omitidas ? `, ${omitidas} ya existían` : ''}${comidas ? `. ${comidas} comidas agregadas` : ''}.`);
    refreshAllViews();
  });

  document.getElementById('btnImportReplace').addEventListener('click', async () => {
    const imp = pendingImport;
    pendingImport = null;
    if (!imp) return;
    await saveSnapshot('antes de reemplazar el historial', { withFood: Boolean(imp.food), withSettings: Boolean(imp.settings) });
    // Un respaldo que solo trae comida no borra las series
    if (imp.rows.length || !imp.food) {
      records = imp.rows.slice();
      await window.WTDB.replaceAllRecords(records);
    }
    // Los respaldos anteriores a la v2.2 no traen comida: en ese caso la tuya se conserva
    if (imp.food) await replaceFoodData(imp.food);
    if (imp.settings) await applySettingsBackup(imp.settings);
    closeOverlay('modalImport');
    haptic('success');
    showToast('Historial reemplazado. Puedes volver atrás desde Ajustes → Restaurar copia automática.');
    refreshAllViews();
  });

  document.getElementById('btnImportCancel').addEventListener('click', () => {
    pendingImport = null;
    closeOverlay('modalImport');
  });

  // Fallback export modal
  document.getElementById('btnCopyExport').addEventListener('click', async () => {
    const ta = document.getElementById('exportTextarea');
    ta.select();
    try {
      await navigator.clipboard.writeText(ta.value);
      haptic('success');
      showToast('Copiado al portapapeles.');
      await markBackupDone();
    } catch {
      document.execCommand('copy');
      showToast('Copiado.');
    }
  });
  document.getElementById('btnCloseExport').addEventListener('click', () => closeOverlay('modalExport'));

  // Restaurar copia automática
  document.getElementById('btnRestoreSnapshot').addEventListener('click', () => {
    const snap = settings.autoSnapshot;
    if (!snap) return;
    openConfirm(
      'Restaurar copia automática',
      `Volverás a las ${snap.records.length} series guardadas ${snap.reason}. Tu historial actual quedará como nueva copia, así que puedes revertirlo.`,
      'Restaurar',
      restoreSnapshot
    );
  });

  // Actualizaciones APK
  document.getElementById('btnBuscarUpdate').addEventListener('click', checkForUpdates);
  initWeb();
  document.getElementById('welcome').addEventListener('click', wlClick);
  document.getElementById('btnWelcome').addEventListener('click', () => openWelcome());
  initWelcome(initRes.settings);
}

document.addEventListener('DOMContentLoaded', init);
