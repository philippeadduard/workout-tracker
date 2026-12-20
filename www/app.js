'use strict';

// Versión inyectada automáticamente por GitHub Actions desde el tag vX.Y.Z
const APP_VERSION = '1.1.0';
const DEFAULT_REPO = 'philippeadduard/workout-tracker';

const INITIAL_SEED = [
  { id: 'seed-1', fecha: '2026-06-16', ejercicio: 'Press Banca', peso: 60, reps: 8 }
];

const TAB_META = {
  entrenar: { title: 'Entrenar', sub: 'Offline · Registro rápido' },
  progreso: { title: 'Progreso', sub: '1RM estimado & evolución' },
  historial: { title: 'Historial', sub: 'Sesiones & edición' },
  ajustes: { title: 'Ajustes', sub: 'App nativa & respaldos' }
};

let records = [];
let settings = {
  keepAwake: true,
  haptics: true,
  theme: 'oled',
  github_repo: DEFAULT_REPO,
  weightStep: 2.5,
  selectedExercise: ''
};

let activeTab = 'entrenar';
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
let modalHistoryDepth = 0;
let pendingHistoryBacks = 0;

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

function foldText(str) {
  return String(str ?? '')
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function toTitleCase(str) {
  return String(str ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es')
    .replace(/(^|[\s\-/(])([\p{L}])/gu, (_, p1, p2) => p1 + p2.toLocaleUpperCase('es'));
}

function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return parseISODate(s) ? s : null;
  }
  const dmy = /^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$/.exec(s);
  if (dmy) {
    const iso = `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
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
  return formatDateDMY(iso);
}

function formatDateShort(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!match) return String(iso ?? '');
  return `${match[3]}/${match[2]}`;
}

function parseNumberFlexible(raw, preferCommaDecimal = false) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  let s = String(raw ?? '').trim();
  if (!s) return NaN;
  if (preferCommaDecimal) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else {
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
  return String(r).replace(/(\.\d*?)0+$/, '$1');
}

function formatVolume(val) {
  if (!Number.isFinite(val) || val <= 0) return '0 kg';
  return `${Math.round(val).toLocaleString('es-CL')} kg`;
}

function calcular1RM(peso, reps) {
  if (!Number.isFinite(peso) || !Number.isFinite(reps) || peso <= 0 || reps < 1 || reps >= 37) {
    return null;
  }
  if (reps === 1) return peso;
  return peso * (36 / (37 - reps));
}

function normalizeRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const ejercicio = toTitleCase(raw.ejercicio || '');
  const fecha = normalizeDate(raw.fecha) || todayISO();
  const peso = roundClean(parseNumberFlexible(raw.peso, false));
  const reps = Math.round(parseNumberFlexible(raw.reps, false));
  if (!ejercicio || !Number.isFinite(peso) || peso < 0 || !Number.isFinite(reps) || reps < 1 || reps > 36) {
    return null;
  }
  return {
    id: raw.id ? String(raw.id) : uid(),
    fecha,
    ejercicio,
    peso,
    reps,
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

  // Botón superior + switch ajustes sincronizados
  const btnHeader = document.getElementById('btnHeaderAwake');
  const toggle = document.getElementById('toggleKeepAwake');
  if (btnHeader) btnHeader.classList.toggle('active', settings.keepAwake);
  if (toggle) toggle.checked = settings.keepAwake;

  // 1. Puente nativo FLAG_KEEP_SCREEN_ON
  try {
    if (window.AndroidNative && typeof window.AndroidNative.setKeepAwake === 'function') {
      window.AndroidNative.setKeepAwake(settings.keepAwake);
    }
  } catch {}

  // 2. W3C Screen Wake Lock API (respaldo en navegadores y WebView)
  try {
    if (settings.keepAwake) {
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

  const hex = valid === 'charcoal' ? '#0f1115' : '#000000';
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

// --- TOAST CON UNDO ---

function showToast(msg, type = 'success', undoCallback = null) {
  const el = document.getElementById('toast');
  const txt = document.getElementById('toastText');
  const act = document.getElementById('toastAction');
  txt.textContent = msg;
  toastUndoCallback = undoCallback;

  if (undoCallback) {
    act.classList.remove('hidden');
  } else {
    act.classList.add('hidden');
  }

  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    toastUndoCallback = null;
  }, undoCallback ? 4500 : 2500);
}

// --- MODALES & BOTTOM SHEETS (CON SOPORTE BOTÓN ATRÁS ANDROID) ---

function getOpenOverlayIds() {
  const ids = [
    'sheetExercisePicker',
    'sheetEditSet',
    'sheetManageExercises',
    'modalRename',
    'modalConfirm',
    'modalImport',
    'modalExport'
  ];
  return ids.filter((id) => {
    const el = document.getElementById(id);
    return el && !el.classList.contains('hidden');
  });
}

function openOverlay(id) {
  const el = document.getElementById(id);
  if (!el || !el.classList.contains('hidden')) return;
  el.classList.remove('hidden');
  try {
    history.pushState({ wtOverlay: id }, '');
    modalHistoryDepth += 1;
  } catch {}
}

function closeOverlay(id, fromPopState = false) {
  const el = document.getElementById(id);
  if (!el || el.classList.contains('hidden')) return;
  el.classList.add('hidden');
  if (!fromPopState && modalHistoryDepth > 0) {
    modalHistoryDepth -= 1;
    pendingHistoryBacks += 1;
    try {
      history.back();
    } catch {
      pendingHistoryBacks = Math.max(0, pendingHistoryBacks - 1);
    }
  }
}

function closeTopOverlay(fromPopState = false) {
  const openIds = getOpenOverlayIds();
  if (openIds.length === 0) return false;
  closeOverlay(openIds[openIds.length - 1], fromPopState);
  return true;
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
    if (r.peso > st.maxPeso) st.maxPeso = r.peso;
    const rm = calcular1RM(r.peso, r.reps);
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
    const rm = calcular1RM(r.peso, r.reps);
    if (rm === null) continue;
    const cur = bestByEx.get(r.ejercicio);
    if (!cur || rm > cur.rm || (rm === cur.rm && r.fecha < cur.fecha)) {
      bestByEx.set(r.ejercicio, { id: r.id, rm, fecha: r.fecha });
    }
  }
  return new Set(Array.from(bestByEx.values()).map((v) => v.id));
}

// --- NAVEGACIÓN DE PESTAÑAS ---

function switchTab(tabName) {
  if (!TAB_META[tabName]) return;
  const changed = tabName !== activeTab;
  activeTab = tabName;

  document.getElementById('headerTitle').textContent = TAB_META[tabName].title;
  const engineLabel = window.WTDB.getEngine() === 'indexeddb' ? 'IndexedDB' : 'Local';
  document.getElementById('headerSubtitle').textContent =
    tabName === 'ajustes' ? `v${APP_VERSION} · ${engineLabel}` : TAB_META[tabName].sub;

  document.querySelectorAll('.view').forEach((v) => {
    v.classList.toggle('active', v.id === `view-${tabName}`);
  });
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const isAct = btn.dataset.tab === tabName;
    btn.classList.toggle('active', isAct);
    if (isAct) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  if (changed) {
    haptic('tick');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  if (tabName === 'progreso') {
    requestAnimationFrame(() => renderProgress());
  } else if (tabName === 'historial') {
    renderHistory();
  } else if (tabName === 'ajustes') {
    renderSettingsStats();
  }
}

// --- RENDER: TAB ENTRENAR ---

function syncLiveRmPreview() {
  const peso = parseNumberFlexible(document.getElementById('pesoInput').value, false);
  const reps = Math.round(parseNumberFlexible(document.getElementById('repsInput').value, false));
  const rm = calcular1RM(peso, reps);
  document.getElementById('liveRmPreview').textContent =
    rm !== null ? `1RM est.: ${rm.toFixed(1)} kg` : '1RM est.: —';
}

function updateFechaChipLabel() {
  const iso = document.getElementById('fechaInput').value;
  document.getElementById('fechaPreview').textContent = iso ? formatDateFriendly(iso) : 'Fecha';
  const sessionTitle = document.getElementById('sessionTitle');
  if (iso === todayISO()) sessionTitle.textContent = 'Series de hoy';
  else if (iso === yesterdayISO()) sessionTitle.textContent = 'Series de ayer';
  else sessionTitle.textContent = `Series del ${formatDateDMY(iso)}`;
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
    labelEl.textContent = selectedExerciseEntry;
    const st = stats.get(selectedExerciseEntry);
    if (st) {
      const rmTxt = st.bestRM ? ` · Mejor 1RM ${st.bestRM.rm.toFixed(1)} kg` : '';
      metaEl.textContent = `Última: ${formatKg(st.last.peso)} kg × ${st.last.reps}${rmTxt}`;
    } else {
      metaEl.textContent = 'Ejercicio nuevo · listo para primera serie';
    }
  } else {
    labelEl.textContent = 'Toca para elegir ejercicio';
    metaEl.textContent = 'Crea tu primer ejercicio para empezar';
  }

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

  const totalVol = daySets.reduce((acc, r) => acc + r.peso * r.reps, 0);
  summaryEl.textContent = `${daySets.length} ${daySets.length === 1 ? 'serie' : 'series'} · ${formatVolume(totalVol)}`;

  if (daySets.length === 0) {
    container.innerHTML = '<div class="empty-inline">Aún no hay series registradas para esta fecha.</div>';
    return;
  }

  container.innerHTML = '';
  daySets.forEach((r) => {
    const rm = calcular1RM(r.peso, r.reps);
    const prBadge = prIds.has(r.id) ? '<span class="pr-badge">★ PR</span>' : '';
    const div = document.createElement('div');
    div.className = 'set-row';
    div.innerHTML = `
      <div class="set-row-main">
        <div class="set-row-title">${escapeHtml(r.ejercicio)}${prBadge}</div>
        <div class="set-row-metrics">${formatKg(r.peso)} kg × ${r.reps} reps${rm !== null ? ` · 1RM ${rm.toFixed(1)}` : ''}</div>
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
  document.getElementById('filterExerciseLabel').textContent = selectedExerciseFilter;

  const filtered = records
    .filter((r) => r.ejercicio === selectedExerciseFilter)
    .map((r) => ({ ...r, rm: calcular1RM(r.peso, r.reps), ts: parseISODate(r.fecha)?.getTime() || 0 }))
    .sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : (a.createdAt || 0) - (b.createdAt || 0)));

  let bestRM = null;
  let maxPesoRow = null;
  for (const r of filtered) {
    if (r.rm !== null && (!bestRM || r.rm > bestRM.rm)) bestRM = r;
    if (!maxPesoRow || r.peso > maxPesoRow.peso || (r.peso === maxPesoRow.peso && r.reps > maxPesoRow.reps)) {
      maxPesoRow = r;
    }
  }

  document.getElementById('kpi1RM').textContent = bestRM ? `${bestRM.rm.toFixed(1)} kg` : 'N/D';
  document.getElementById('kpi1RMSub').textContent = bestRM ? `${formatKg(bestRM.peso)} × ${bestRM.reps}` : 'Brzycki';
  document.getElementById('kpiMaxPeso').textContent = maxPesoRow ? `${formatKg(maxPesoRow.peso)} kg` : '—';
  document.getElementById('kpiMaxPesoSub').textContent = maxPesoRow ? `${maxPesoRow.reps} reps` : 'PR histórico';
  document.getElementById('kpiTotalSets').textContent = String(filtered.length);

  // Delta vs sesión anterior (por 1RM máx./día)
  const dayBestRM = new Map();
  for (const r of filtered) {
    if (r.rm === null) continue;
    const prev = dayBestRM.get(r.fecha);
    if (!prev || r.rm > prev) dayBestRM.set(r.fecha, r.rm);
  }
  const dayEntries = Array.from(dayBestRM.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  const deltaInfoEl = document.getElementById('deltaInfo');
  const kpiDeltaSub = document.getElementById('kpiDeltaSub');
  if (dayEntries.length >= 2) {
    const last = dayEntries[dayEntries.length - 1];
    const prev = dayEntries[dayEntries.length - 2];
    const diff = last[1] - prev[1];
    const sign = diff > 0 ? '+' : '';
    kpiDeltaSub.textContent = `${sign}${diff.toFixed(1)} kg 1RM`;
    deltaInfoEl.innerHTML = `Última sesión (${formatDateDMY(last[0])}) vs anterior (${formatDateDMY(prev[0])}): <strong>${sign}${diff.toFixed(1)} kg</strong> en 1RM estimado.`;
    deltaInfoEl.classList.remove('hidden');
  } else {
    kpiDeltaSub.textContent = `${dayEntries.length || 1} sesión`;
    deltaInfoEl.classList.add('hidden');
  }

  const rmInfoEl = document.getElementById('rmInfo');
  if (bestRM) {
    const warn = bestRM.reps > 12 ? ' · Sobre 12 reps Brzycki pierde precisión.' : '';
    rmInfoEl.innerHTML = `<strong>Mejor 1RM estimado: ${bestRM.rm.toFixed(1)} kg</strong> (${formatKg(bestRM.peso)} kg × ${bestRM.reps} reps el ${formatDateDMY(bestRM.fecha)})${warn}`;
  } else {
    rmInfoEl.innerHTML = '<strong>1RM Estimado: N/D</strong> (requiere peso &gt; 0 y reps entre 1 y 36).';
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
        const vol = r.peso * r.reps;
        if (!ex) {
          byDay.set(r.fecha, { ts: r.ts, fecha: r.fecha, y: vol, peso: r.peso, reps: r.reps, rm: r.rm, count: 1 });
        } else {
          ex.y += vol;
          ex.count += 1;
          if (r.peso > ex.peso) {
            ex.peso = r.peso;
            ex.reps = r.reps;
          }
          if (r.rm !== null && (ex.rm === null || r.rm > ex.rm)) ex.rm = r.rm;
        }
      } else if (chartMode === 'rm_dia') {
        const val = r.rm ?? -1;
        if (!ex || val > (ex.rm ?? -1)) {
          byDay.set(r.fecha, { ts: r.ts, fecha: r.fecha, y: Math.max(0, r.rm ?? 0), peso: r.peso, reps: r.reps, rm: r.rm, count: (ex?.count || 0) + 1 });
        } else {
          ex.count += 1;
        }
      } else {
        if (!ex || r.peso > ex.peso || (r.peso === ex.peso && r.reps > ex.reps)) {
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
    progressChart.setData({ mode: chartMode, points });
  }
}

function updateChartReadout(point, vibrar) {
  const el = document.getElementById('chartReadout');
  if (!point) {
    el.innerHTML = '<span class="readout-muted">Desliza el dedo sobre el gráfico para inspeccionar</span>';
    return;
  }
  if (vibrar) haptic('tick');

  if (point.mode === 'volumen_dia') {
    el.innerHTML = `<strong>${formatDateDMY(point.fecha)}</strong><span>${formatVolume(point.y)} · ${point.count} ${point.count === 1 ? 'serie' : 'series'}</span>`;
  } else {
    const rmTxt = point.rm !== null ? `1RM ${point.rm.toFixed(1)}` : '1RM N/D';
    el.innerHTML = `<strong>${formatDateDMY(point.fecha)}</strong><span>${formatKg(point.peso)} kg × ${point.reps} · ${rmTxt}</span>`;
  }
}

// --- RENDER: TAB HISTORIAL ---

function getFilteredHistoryRecords() {
  const q = foldText(document.getElementById('historySearch').value);
  const clearBtn = document.getElementById('btnClearSearch');
  clearBtn.classList.toggle('hidden', !q);

  if (!q) return records.slice();
  return records.filter((r) => {
    const hay = foldText(`${r.ejercicio} ${r.fecha} ${formatDateDMY(r.fecha)} ${formatDateFriendly(r.fecha)}`);
    return hay.includes(q);
  });
}

function renderHistory() {
  const cardsEl = document.getElementById('historyCardsView');
  const tableEl = document.getElementById('historyTableView');

  document.getElementById('btnModeCards').classList.toggle('active', historyViewMode === 'cards');
  document.getElementById('btnModeTable').classList.toggle('active', historyViewMode === 'table');

  if (historyViewMode === 'table') {
    cardsEl.classList.add('hidden');
    tableEl.classList.remove('hidden');
    renderTable();
    return;
  }

  cardsEl.classList.remove('hidden');
  tableEl.classList.add('hidden');

  const items = getFilteredHistoryRecords().sort((a, b) => {
    if (a.fecha !== b.fecha) return b.fecha.localeCompare(a.fecha);
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  if (items.length === 0) {
    cardsEl.innerHTML = '<div class="card empty-state"><p class="empty-title">Sin resultados</p><p class="caption">No hay series que coincidan con la búsqueda.</p></div>';
    return;
  }

  const prIds = buildPrIdSet();
  const byDate = new Map();
  for (const r of items) {
    if (!byDate.has(r.fecha)) byDate.set(r.fecha, []);
    byDate.get(r.fecha).push(r);
  }

  cardsEl.innerHTML = '';
  for (const [fecha, dayRows] of byDate.entries()) {
    const vol = dayRows.reduce((acc, r) => acc + r.peso * r.reps, 0);
    const card = document.createElement('div');
    card.className = 'day-card';
    card.innerHTML = `
      <div class="day-head">
        <span class="day-title">${escapeHtml(formatDateFriendly(fecha))}${fecha === todayISO() || fecha === yesterdayISO() ? ` · ${formatDateDMY(fecha)}` : ''}</span>
        <span class="day-meta">${dayRows.length} ${dayRows.length === 1 ? 'serie' : 'series'} · ${formatVolume(vol)}</span>
      </div>
      <div class="day-body"></div>
    `;
    const body = card.querySelector('.day-body');
    dayRows.forEach((r) => {
      const rm = calcular1RM(r.peso, r.reps);
      const prBadge = prIds.has(r.id) ? '<span class="pr-badge">★ PR</span>' : '';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';
      btn.innerHTML = `
        <div class="history-item-left">
          <span class="history-ex">${escapeHtml(r.ejercicio)}${prBadge}</span>
          <span class="history-rm">${rm !== null ? `1RM est. ${rm.toFixed(1)} kg` : 'Sin 1RM'} · Toca para editar</span>
        </div>
        <span class="history-right">${formatKg(r.peso)} × ${r.reps}</span>
      `;
      btn.addEventListener('click', () => openEditSetSheet(r));
      body.appendChild(btn);
    });
    cardsEl.appendChild(card);
  }
}

function createTableRowElement(row) {
  const tr = document.createElement('tr');
  tr.dataset.id = row.id || uid();
  tr.innerHTML = `
    <td><input class="t-fecha" type="date" value="${escapeHtml(row.fecha)}" required /></td>
    <td><input class="t-ejercicio" type="text" value="${escapeHtml(row.ejercicio)}" maxlength="80" required /></td>
    <td><input class="t-peso" type="text" inputmode="decimal" value="${escapeHtml(formatKg(row.peso))}" required /></td>
    <td><input class="t-reps" type="number" min="1" max="36" step="1" inputmode="numeric" value="${escapeHtml(row.reps)}" required /></td>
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
  const engine = window.WTDB.getEngine();
  const badge = document.getElementById('dbStatusBadge');
  badge.textContent = engine === 'indexeddb' ? 'IndexedDB' : 'LocalStorage';
  badge.classList.toggle('ok', engine === 'indexeddb');

  const exCount = getExercisesSortedAlpha().length;
  document.getElementById('dbStatsText').textContent =
    `${records.length} ${records.length === 1 ? 'serie' : 'series'} guardadas · ${exCount} ${exCount === 1 ? 'ejercicio' : 'ejercicios'} · offline.`;
  document.getElementById('currentVersionText').textContent = `v${APP_VERSION}`;
  document.getElementById('versionBadge').textContent = `v${APP_VERSION}`;
  document.getElementById('toggleHaptics').checked = Boolean(settings.haptics);
  document.getElementById('toggleKeepAwake').checked = Boolean(settings.keepAwake);
}

// --- SELECTOR BOTTOM SHEET ---

function openExercisePicker(mode) {
  pickerMode = mode;
  document.getElementById('sheetPickerTitle').textContent =
    mode === 'filter' ? 'Analizar ejercicio' : 'Seleccionar ejercicio';
  const searchEl = document.getElementById('pickerSearch');
  searchEl.value = '';
  searchEl.placeholder = mode === 'filter' ? 'Buscar ejercicio...' : 'Buscar o escribir nuevo ejercicio...';
  renderExercisePickerList('');
  openOverlay('sheetExercisePicker');
}

function renderExercisePickerList(rawQuery) {
  const listEl = document.getElementById('pickerList');
  const createBtn = document.getElementById('btnCreateFromSearch');
  const qFold = foldText(rawQuery);
  const trimmed = String(rawQuery || '').trim();

  const statsList = getExercisesSortedByRecent();
  const filtered = qFold ? statsList.filter((s) => foldText(s.name).includes(qFold)) : statsList;
  const exactExists = statsList.some((s) => foldText(s.name) === qFold);

  if (pickerMode === 'entry' && trimmed && !exactExists) {
    const cleanName = toTitleCase(trimmed);
    createBtn.textContent = `+ Crear "${cleanName}"`;
    createBtn.classList.remove('hidden');
    createBtn.onclick = () => {
      selectExerciseFromPicker(cleanName, true);
    };
  } else {
    createBtn.classList.add('hidden');
  }

  listEl.innerHTML = '';
  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-inline">${pickerMode === 'entry' ? 'Escribe arriba el nombre para crear este ejercicio.' : 'Sin ejercicios que coincidan.'}</div>`;
    return;
  }

  const currentSel = pickerMode === 'filter' ? selectedExerciseFilter : selectedExerciseEntry;
  filtered.forEach((st) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `picker-item${st.name === currentSel ? ' selected' : ''}`;
    const rmTxt = st.bestRM ? `1RM ${st.bestRM.rm.toFixed(1)}` : 'Sin 1RM';
    btn.innerHTML = `
      <div class="picker-item-left">
        <span class="picker-item-name">${escapeHtml(st.name)}</span>
        <span class="picker-item-sub">Última: ${formatKg(st.last.peso)} kg × ${st.last.reps} · ${formatDateFriendly(st.last.fecha)}</span>
      </div>
      <span class="muted">${rmTxt}</span>
    `;
    btn.addEventListener('click', () => selectExerciseFromPicker(st.name, false));
    listEl.appendChild(btn);
  });
}

async function selectExerciseFromPicker(name, isNew) {
  haptic('light');
  closeOverlay('sheetExercisePicker');
  if (pickerMode === 'filter') {
    selectedExerciseFilter = name;
    renderProgress();
  } else {
    selectedExerciseEntry = name;
    settings.selectedExercise = name;
    await window.WTDB.setSetting('selectedExercise', name);
    if (!isNew) {
      fillLastSetValues(name);
    }
    renderEntryPanel();
  }
}

// --- EDITAR / DUPLICAR / ELIMINAR SERIE ---

function openEditSetSheet(record) {
  editingSetId = record.id;
  document.getElementById('editEjercicio').value = record.ejercicio;
  document.getElementById('editFecha').value = record.fecha;
  document.getElementById('editPeso').value = formatKg(record.peso);
  document.getElementById('editReps').value = String(record.reps);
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
  showToast(`Serie duplicada: ${formatKg(copy.peso)} kg × ${copy.reps}`);
  refreshAllViews();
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
  listEl.innerHTML = '';

  if (names.length === 0) {
    listEl.innerHTML = '<div class="empty-inline">No hay ejercicios registrados.</div>';
    return;
  }

  names.forEach((name) => {
    const st = stats.get(name);
    const row = document.createElement('div');
    row.className = 'manage-item';
    row.innerHTML = `
      <div class="picker-item-left">
        <span class="picker-item-name">${escapeHtml(name)}</span>
        <span class="picker-item-sub">${st ? st.count : 0} ${st && st.count === 1 ? 'serie' : 'series'}</span>
      </div>
      <div class="manage-actions">
        <button class="btn-icon btn-rename" type="button" aria-label="Renombrar" title="Renombrar">✎</button>
        <button class="btn-icon danger btn-purge" type="button" aria-label="Eliminar ejercicio" title="Eliminar">✕</button>
      </div>
    `;
    row.querySelector('.btn-rename').addEventListener('click', () => {
      renamingExerciseName = name;
      document.getElementById('modalRenameDesc').textContent = `Se actualizarán todas las series de "${name}".`;
      document.getElementById('renameInput').value = name;
      openOverlay('modalRename');
    });
    row.querySelector('.btn-purge').addEventListener('click', () => {
      openConfirm(
        'Eliminar ejercicio',
        `Se borrarán las ${st ? st.count : 0} series registradas de "${name}". Esta acción no se puede deshacer.`,
        'Eliminar todo',
        async () => {
          records = records.filter((r) => r.ejercicio !== name);
          await window.WTDB.replaceAllRecords(records);
          if (selectedExerciseEntry === name) selectedExerciseEntry = '';
          if (selectedExerciseFilter === name) selectedExerciseFilter = '';
          haptic('warning');
          showToast(`"${name}" eliminado.`, 'error');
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

function buildJsonBackup() {
  return JSON.stringify(
    {
      app: 'workout-tracker',
      schema: 2,
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      settings: {
        keepAwake: settings.keepAwake,
        haptics: settings.haptics,
        theme: settings.theme,
        github_repo: settings.github_repo,
        weightStep: settings.weightStep
      },
      records
    },
    null,
    2
  );
}

async function exportTextFile(content, fileName, mimeType, modalTitle) {
  const blob = new Blob([content], { type: mimeType });

  if (typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const file = new File([blob], fileName, { type: mimeType.split(';')[0] });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: modalTitle });
        haptic('success');
        showToast('Respaldo listo para guardar o compartir.');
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

function parseCsvText(text) {
  const cleaned = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const rawLines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) return [];

  const delimiter = rawLines[0].includes(';') ? ';' : ',';
  const preferCommaDec = delimiter === ';';
  const headerCols = splitCsvLine(rawLines[0], delimiter).map((h) => h.trim().toLowerCase());

  const idxFecha = headerCols.indexOf('fecha');
  const idxEj = headerCols.indexOf('ejercicio');
  const idxPeso = headerCols.indexOf('peso');
  const idxReps = headerCols.indexOf('reps');

  if (idxFecha === -1 || idxEj === -1 || idxPeso === -1 || idxReps === -1) {
    throw new Error('El CSV debe tener columnas: fecha, ejercicio, peso, reps.');
  }

  const parsed = [];
  for (let i = 1; i < rawLines.length; i++) {
    const cols = splitCsvLine(rawLines[i], delimiter);
    const fecha = normalizeDate(cols[idxFecha]);
    const ejercicio = toTitleCase(cols[idxEj] || '');
    const peso = parseNumberFlexible(cols[idxPeso], preferCommaDec);
    const reps = Math.round(parseNumberFlexible(cols[idxReps], preferCommaDec));
    if (!fecha || !ejercicio || !Number.isFinite(peso) || peso < 0 || !Number.isFinite(reps) || reps < 1 || reps > 36) {
      continue;
    }
    parsed.push({ id: uid(), fecha, ejercicio, peso: roundClean(peso), reps, createdAt: Date.now() + i });
  }
  return parsed;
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
  const repoInput = document.getElementById('repoInput');
  const statusEl = document.getElementById('updateStatus');
  const repo = repoInput.value
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '');

  statusEl.classList.remove('hidden');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    statusEl.innerHTML = 'Escribe el repositorio como <strong>usuario/repo</strong>.';
    return;
  }

  settings.github_repo = repo;
  await window.WTDB.setSetting('github_repo', repo);
  statusEl.textContent = 'Consultando última versión en GitHub…';

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (!res.ok) {
      throw new Error(res.status === 404 ? 'No hay releases publicados aún (o el repo es privado).' : `HTTP ${res.status}`);
    }
    const data = await res.json();
    const latestTag = data.tag_name || '';
    const apkAsset = (data.assets || []).find((a) => String(a.name).toLowerCase().endsWith('.apk'));

    if (compareSemver(latestTag, APP_VERSION) > 0) {
      const notes = data.body ? `<div class="muted" style="margin-top:6px;">${escapeHtml(data.body.slice(0, 240))}</div>` : '';
      const dlUrl = apkAsset ? apkAsset.browser_download_url : data.html_url;
      const btnText = apkAsset ? `Descargar ${escapeHtml(apkAsset.name)}` : 'Abrir Release en GitHub';
      statusEl.innerHTML = `<strong>Nueva versión: ${escapeHtml(latestTag)}</strong> (instalada: v${escapeHtml(APP_VERSION)})${notes}<a href="${escapeHtml(dlUrl)}" target="_blank" rel="noopener">${btnText}</a>`;
      haptic('success');
    } else {
      statusEl.innerHTML = `<strong>App al día</strong> (v${escapeHtml(APP_VERSION)} · última en GitHub: ${escapeHtml(latestTag || 'N/D')}).`;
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
  if (activeTab === 'ajustes') renderSettingsStats();
}

// --- INICIALIZACIÓN ---

async function init() {
  document.getElementById('versionBadge').textContent = `v${APP_VERSION}`;
  document.getElementById('currentVersionText').textContent = `v${APP_VERSION}`;

  // Bloqueo de zoom táctil accidental (pinch)
  document.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // Detectar teclado abierto para ocultar bottom-nav
  const syncKeyboardClass = () => {
    if (!window.visualViewport) return;
    const isKb = window.innerHeight - window.visualViewport.height > 150;
    document.body.classList.toggle('keyboard-open', isKb);
  };
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncKeyboardClass);
  }

  // Botón Atrás de Android cierra bottom sheets/modales primero
  window.addEventListener('popstate', () => {
    if (pendingHistoryBacks > 0) {
      pendingHistoryBacks -= 1;
      return;
    }
    if (getOpenOverlayIds().length > 0) {
      modalHistoryDepth = Math.max(0, modalHistoryDepth - 1);
      closeTopOverlay(true);
    }
  });

  // Inicializar IndexedDB con migración segura desde localStorage
  const initRes = await window.WTDB.init(normalizeRecord, INITIAL_SEED, DEFAULT_REPO);
  records = initRes.records;
  settings = {
    keepAwake: initRes.settings.keepAwake !== false,
    haptics: initRes.settings.haptics !== false,
    theme: initRes.settings.theme === 'charcoal' ? 'charcoal' : 'oled',
    github_repo: initRes.settings.github_repo || DEFAULT_REPO,
    weightStep: Number(initRes.settings.weightStep) || 2.5,
    selectedExercise: initRes.settings.selectedExercise || ''
  };

  document.getElementById('repoInput').value = settings.github_repo;
  document.getElementById('fechaInput').value = todayISO();

  // Inicializar gráfico HiDPI local
  progressChart = window.WTChart.createProgressChart(
    document.getElementById('progressChart'),
    updateChartReadout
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

  // Re-adquirir Wake Lock al volver de segundo plano
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && settings.keepAwake) {
      applyKeepAwake(true);
    }
  });

  // Seleccionar último ejercicio usado y precargar peso/reps
  const recents = getExercisesSortedByRecent();
  if (settings.selectedExercise && records.some((r) => r.ejercicio === settings.selectedExercise)) {
    selectedExerciseEntry = settings.selectedExercise;
  } else if (recents.length > 0) {
    selectedExerciseEntry = recents[0].name;
  }
  selectedExerciseFilter = selectedExerciseEntry || (recents[0] ? recents[0].name : '');
  if (selectedExerciseEntry) fillLastSetValues(selectedExerciseEntry);

  renderEntryPanel();
  renderSettingsStats();

  if (initRes.migratedCount && initRes.migratedCount > 0) {
    showToast(`Historial migrado a IndexedDB (${initRes.migratedCount} series).`);
  }

  // --- EVENTOS ---

  // Bottom tabs
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Header
  document.getElementById('btnHeaderAwake').addEventListener('click', async () => {
    const next = !settings.keepAwake;
    await applyKeepAwake(next);
    await window.WTDB.setSetting('keepAwake', next);
    haptic('light');
    showToast(next ? 'Pantalla activa activada' : 'Pantalla activa desactivada');
  });

  document.getElementById('versionBadge').addEventListener('click', () => {
    switchTab('ajustes');
    setTimeout(() => {
      document.getElementById('btnBuscarUpdate').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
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
  document.getElementById('btnOpenFilterPicker').addEventListener('click', () => openExercisePicker('filter'));
  document.getElementById('pickerSearch').addEventListener('input', (e) => renderExercisePickerList(e.target.value));

  // Fecha y chips rápidos
  document.getElementById('fechaInput').addEventListener('change', () => {
    updateFechaChipLabel();
    renderTodaySets();
  });
  document.getElementById('btnSetToday').addEventListener('click', () => {
    document.getElementById('fechaInput').value = todayISO();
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
    showToast('Último peso y reps cargados.');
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
    const cur = parseNumberFlexible(input.value, false);
    const base = Number.isFinite(cur) ? cur : 0;
    const next = Math.max(0, roundClean(base + dir * settings.weightStep));
    input.value = formatKg(next);
    syncLiveRmPreview();
    haptic('tick');
  };
  document.getElementById('btnPesoMinus').addEventListener('click', () => bumpPeso(-1));
  document.getElementById('btnPesoPlus').addEventListener('click', () => bumpPeso(1));

  const bumpReps = (dir) => {
    const input = document.getElementById('repsInput');
    const cur = Math.round(parseNumberFlexible(input.value, false));
    const base = Number.isFinite(cur) ? cur : 1;
    const next = Math.min(36, Math.max(1, base + dir));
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

    const fecha = normalizeDate(document.getElementById('fechaInput').value) || todayISO();
    const peso = roundClean(parseNumberFlexible(document.getElementById('pesoInput').value, false));
    const reps = Math.round(parseNumberFlexible(document.getElementById('repsInput').value, false));

    if (!Number.isFinite(peso) || peso < 0) {
      haptic('error');
      showToast('Ingresa un peso válido (>= 0).', 'error');
      return;
    }
    if (!Number.isFinite(reps) || reps < 1 || reps > 36) {
      haptic('error');
      showToast('Las reps deben estar entre 1 y 36.', 'error');
      return;
    }

    const rec = { id: uid(), fecha, ejercicio: selectedExerciseEntry, peso, reps, createdAt: Date.now() };
    records.push(rec);
    await window.WTDB.putRecord(rec, records);
    selectedExerciseFilter = selectedExerciseEntry;
    haptic('success');

    const card = document.querySelector('.entry-card');
    card.classList.remove('pulse-saved');
    void card.offsetWidth;
    card.classList.add('pulse-saved');

    showToast(`${selectedExerciseEntry}: ${formatKg(peso)} kg × ${reps}`);
    refreshAllViews();
  });

  // Modos gráfico
  document.querySelectorAll('#view-progreso .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#view-progreso .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      chartMode = btn.dataset.mode;
      haptic('tick');
      renderProgress();
    });
  });

  // Historial búsqueda y vista Tarjetas/Tabla
  document.getElementById('historySearch').addEventListener('input', renderHistory);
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
      const fecha = normalizeDate(tr.querySelector('.t-fecha').value);
      const ejercicio = toTitleCase(tr.querySelector('.t-ejercicio').value);
      const peso = parseNumberFlexible(tr.querySelector('.t-peso').value, false);
      const reps = Math.round(parseNumberFlexible(tr.querySelector('.t-reps').value, false));
      if (!fecha || !ejercicio || !Number.isFinite(peso) || peso < 0 || !Number.isFinite(reps) || reps < 1 || reps > 36) {
        haptic('error');
        showToast(`Fila ${i + 1} inválida: revisa los campos.`, 'error');
        return;
      }
      const existing = records.find((r) => r.id === tr.dataset.id);
      edited.push({
        id: tr.dataset.id || uid(),
        fecha,
        ejercicio,
        peso: roundClean(peso),
        reps,
        createdAt: existing ? (existing.createdAt || Date.now()) : Date.now() + i
      });
    }

    if (isFiltered) {
      const visibleIds = new Set(getFilteredHistoryRecords().map((r) => r.id));
      records = records.filter((r) => !visibleIds.has(r.id)).concat(edited);
    } else {
      records = edited;
    }
    await window.WTDB.replaceAllRecords(records);
    haptic('success');
    showToast('Tabla guardada en IndexedDB.');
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
    const ejercicio = toTitleCase(document.getElementById('editEjercicio').value);
    const fecha = normalizeDate(document.getElementById('editFecha').value);
    const peso = roundClean(parseNumberFlexible(document.getElementById('editPeso').value, false));
    const reps = Math.round(parseNumberFlexible(document.getElementById('editReps').value, false));
    if (!ejercicio || !fecha || !Number.isFinite(peso) || peso < 0 || !Number.isFinite(reps) || reps < 1 || reps > 36) {
      haptic('error');
      showToast('Revisa los datos de la serie.', 'error');
      return;
    }
    records[idx] = { ...records[idx], ejercicio, fecha, peso, reps };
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

  // Ajustes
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
    records = records.map((r) => (r.ejercicio === renamingExerciseName ? { ...r, ejercicio: nextName } : r));
    await window.WTDB.replaceAllRecords(records);
    if (selectedExerciseEntry === renamingExerciseName) {
      selectedExerciseEntry = nextName;
      settings.selectedExercise = nextName;
      await window.WTDB.setSetting('selectedExercise', nextName);
    }
    if (selectedExerciseFilter === renamingExerciseName) selectedExerciseFilter = nextName;
    closeOverlay('modalRename');
    haptic('success');
    showToast(`Renombrado a "${nextName}".`);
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
      const rows = parseCsvText(await file.text());
      if (rows.length === 0) {
        showToast('No se encontraron filas válidas en el CSV.', 'error');
        return;
      }
      pendingImport = { kind: 'csv', rows };
      document.getElementById('modalImportTitle').textContent = 'Importar CSV';
      document.getElementById('modalImportDesc').textContent = `Se encontraron ${rows.length} series válidas. ¿Qué deseas hacer?`;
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
      const rawArr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.records) ? parsed.records : null);
      if (!rawArr) throw new Error('Formato JSON no reconocido.');
      const rows = rawArr.map(normalizeRecord).filter(Boolean);
      if (rows.length === 0) throw new Error('El respaldo JSON no contiene series válidas.');
      pendingImport = { kind: 'json', rows, settings: parsed.settings || null };
      document.getElementById('modalImportTitle').textContent = 'Restaurar respaldo JSON';
      document.getElementById('modalImportDesc').textContent = `Se encontraron ${rows.length} series válidas. ¿Qué deseas hacer?`;
      openOverlay('modalImport');
    } catch (err) {
      haptic('error');
      showToast(err.message || 'Error al leer JSON.', 'error');
    }
  });

  document.getElementById('btnImportMerge').addEventListener('click', async () => {
    if (!pendingImport) return;
    const existingIds = new Set(records.map((r) => r.id));
    const toAdd = pendingImport.rows.map((r) => (existingIds.has(r.id) ? { ...r, id: uid() } : r));
    records = records.concat(toAdd);
    await window.WTDB.replaceAllRecords(records);
    pendingImport = null;
    closeOverlay('modalImport');
    haptic('success');
    showToast(`${toAdd.length} series agregadas.`);
    refreshAllViews();
  });

  document.getElementById('btnImportReplace').addEventListener('click', async () => {
    if (!pendingImport) return;
    records = pendingImport.rows.slice();
    await window.WTDB.replaceAllRecords(records);
    if (pendingImport.settings) {
      if (pendingImport.settings.theme) {
        applyTheme(pendingImport.settings.theme);
        await window.WTDB.setSetting('theme', settings.theme);
      }
      if (typeof pendingImport.settings.keepAwake === 'boolean') {
        await applyKeepAwake(pendingImport.settings.keepAwake);
        await window.WTDB.setSetting('keepAwake', settings.keepAwake);
      }
      if (typeof pendingImport.settings.haptics === 'boolean') {
        settings.haptics = pendingImport.settings.haptics;
        await window.WTDB.setSetting('haptics', settings.haptics);
      }
      if (Number(pendingImport.settings.weightStep) > 0) {
        settings.weightStep = Number(pendingImport.settings.weightStep);
        await window.WTDB.setSetting('weightStep', settings.weightStep);
        document.querySelectorAll('.step-pill').forEach((pill) => {
          pill.classList.toggle('active', Number(pill.dataset.step) === settings.weightStep);
        });
      }
    }
    pendingImport = null;
    closeOverlay('modalImport');
    haptic('success');
    showToast('Historial reemplazado correctamente.');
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
    } catch {
      document.execCommand('copy');
      showToast('Copiado.');
    }
  });
  document.getElementById('btnCloseExport').addEventListener('click', () => closeOverlay('modalExport'));

  // Actualizaciones APK
  document.getElementById('btnBuscarUpdate').addEventListener('click', checkForUpdates);
}

document.addEventListener('DOMContentLoaded', init);
