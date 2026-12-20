'use strict';

// Versión inyectada automáticamente por GitHub Actions desde el tag vX.Y.Z
const APP_VERSION = '1.0.0';
const STORAGE_KEY = 'wt_records_v1';
const REPO_KEY = 'wt_github_repo_v1';
const OPT_NEW = '__NEW__';
const OPT_DELETE = '__DELETE__';

// Registro inicial tomado del historial.csv original (solo si no existe historial previo guardado)
const INITIAL_SEED = [
  { id: 'seed-1', fecha: '2026-06-16', ejercicio: 'Press Banca', peso: 60, reps: 8 }
];

let records = [];
let chartMode = 'peso_dia';
let selectedExerciseFilter = '';
let pendingImportRows = [];
let toastTimer = null;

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

function formatDateShort(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!match) return String(iso ?? '');
  return `${match[3]}/${match[2]}/${match[1].slice(2)}`;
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

function formatKg(val) {
  if (!Number.isFinite(val)) return '0';
  return Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, '');
}

/**
 * Fórmula de Brzycki con resguardos contra división por cero y resultados inválidos.
 */
function calcular1RM(peso, reps) {
  if (!Number.isFinite(peso) || !Number.isFinite(reps) || peso <= 0 || reps < 1 || reps >= 37) {
    return null;
  }
  if (reps === 1) return peso;
  return peso * (36 / (37 - reps));
}

function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2600);
}

// --- PERSISTENCIA LOCAL (se conserva al actualizar APK con el mismo keystore) ---

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      records = INITIAL_SEED.map((r) => ({ ...r }));
      saveRecords();
      return;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      records = parsed
        .map((r) => ({
          id: r.id || uid(),
          fecha: normalizeDate(r.fecha) || todayISO(),
          ejercicio: toTitleCase(r.ejercicio || ''),
          peso: Number(r.peso),
          reps: Math.round(Number(r.reps))
        }))
        .filter((r) => r.ejercicio && Number.isFinite(r.peso) && r.peso >= 0 && Number.isFinite(r.reps) && r.reps >= 1 && r.reps <= 36);
    } else {
      records = [];
    }
  } catch (err) {
    console.error('Error cargando datos:', err);
    records = [];
    showToast('No se pudo leer el almacenamiento local.', 'error');
  }
}

function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.error('Error guardando datos:', err);
    showToast('Error al guardar en el dispositivo.', 'error');
  }
}

function getExercisesSorted() {
  const set = new Set(records.map((r) => r.ejercicio).filter(Boolean));
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
}

// --- RENDER PRINCIPAL ---

function renderAll(preferredExercise = null) {
  const exercises = getExercisesSorted();

  // Selector de registro / gestión
  const ejSelect = document.getElementById('ejercicioSelect');
  const prevEj = preferredExercise || ejSelect.value;
  ejSelect.innerHTML = '';

  exercises.forEach((ej) => {
    const opt = document.createElement('option');
    opt.value = ej;
    opt.textContent = ej;
    ejSelect.appendChild(opt);
  });

  const optNew = document.createElement('option');
  optNew.value = OPT_NEW;
  optNew.textContent = '➕ Agregar nuevo';
  ejSelect.appendChild(optNew);

  const optDel = document.createElement('option');
  optDel.value = OPT_DELETE;
  optDel.textContent = '🗑️ Eliminar un ejercicio';
  ejSelect.appendChild(optDel);

  if (prevEj && (exercises.includes(prevEj) || prevEj === OPT_NEW || prevEj === OPT_DELETE)) {
    ejSelect.value = prevEj;
  } else if (exercises.length > 0) {
    ejSelect.value = exercises[0];
  } else {
    ejSelect.value = OPT_NEW;
  }

  // Selector de borrado
  const delSelect = document.getElementById('ejercicioBorrarSelect');
  delSelect.innerHTML = '';
  exercises.forEach((ej) => {
    const opt = document.createElement('option');
    opt.value = ej;
    opt.textContent = ej;
    delSelect.appendChild(opt);
  });

  syncExerciseMode();

  // Visibilidad si no hay registros
  const emptyState = document.getElementById('emptyState');
  const secAnalisis = document.getElementById('seccionAnalisis');
  const secTabla = document.getElementById('seccionTabla');
  const divTabla = document.getElementById('dividerTabla');

  if (records.length === 0) {
    emptyState.classList.remove('hidden');
    secAnalisis.classList.add('hidden');
    secTabla.classList.add('hidden');
    divTabla.classList.add('hidden');
    return;
  }

  emptyState.classList.add('hidden');
  secAnalisis.classList.remove('hidden');
  secTabla.classList.remove('hidden');
  divTabla.classList.remove('hidden');

  // Filtro de progreso (ordenado alfabéticamente)
  const filtroSelect = document.getElementById('filtroEjercicioSelect');
  if (preferredExercise && exercises.includes(preferredExercise)) {
    selectedExerciseFilter = preferredExercise;
  } else if (!exercises.includes(selectedExerciseFilter)) {
    selectedExerciseFilter = exercises[0] || '';
  }

  filtroSelect.innerHTML = '';
  exercises.forEach((ej) => {
    const opt = document.createElement('option');
    opt.value = ej;
    opt.textContent = ej;
    filtroSelect.appendChild(opt);
  });
  filtroSelect.value = selectedExerciseFilter;

  renderChartAndRM();
  renderTable();
}

function syncExerciseMode() {
  const mode = document.getElementById('ejercicioSelect').value;
  const panelEliminar = document.getElementById('panelEliminar');
  const formRegistro = document.getElementById('formRegistro');
  const campoNuevo = document.getElementById('campoNuevoEjercicio');
  const eliminarVacio = document.getElementById('eliminarVacio');
  const eliminarControles = document.getElementById('eliminarControles');
  const exercises = getExercisesSorted();

  if (mode === OPT_DELETE) {
    panelEliminar.classList.remove('hidden');
    formRegistro.classList.add('hidden');
    if (exercises.length === 0) {
      eliminarVacio.classList.remove('hidden');
      eliminarControles.classList.add('hidden');
    } else {
      eliminarVacio.classList.add('hidden');
      eliminarControles.classList.remove('hidden');
    }
  } else {
    panelEliminar.classList.add('hidden');
    formRegistro.classList.remove('hidden');
    if (mode === OPT_NEW) {
      campoNuevo.classList.remove('hidden');
    } else {
      campoNuevo.classList.add('hidden');
    }
  }
}

// --- GRÁFICO SVG INTERACTIVO (100% OFFLINE) ---

function renderChartAndRM() {
  const container = document.getElementById('chartContainer');
  const tooltip = document.getElementById('chartTooltip');
  const rmInfo = document.getElementById('rmInfo');
  tooltip.classList.add('hidden');

  const filtered = records
    .filter((r) => r.ejercicio === selectedExerciseFilter)
    .map((r) => ({ ...r, rm: calcular1RM(r.peso, r.reps), ts: parseISODate(r.fecha)?.getTime() || 0 }))
    .sort((a, b) => a.ts - b.ts);

  if (filtered.length === 0) {
    container.innerHTML = '<div style="padding:20px;text-align:center;color:#94a3b8;font-size:0.9rem;">Sin datos para este ejercicio.</div>';
    rmInfo.textContent = 'Sin series válidas para estimar 1RM.';
    return;
  }

  // Mejor 1RM estimado (corrige idxmax por peso solo)
  let best = null;
  for (const row of filtered) {
    if (row.rm !== null && (best === null || row.rm > best.rm)) {
      best = row;
    }
  }

  if (best) {
    const note = best.reps > 12 ? ' · Nota: sobre 12 reps Brzycki pierde precisión.' : '';
    rmInfo.innerHTML = `<strong>1RM Estimado Actual: ${best.rm.toFixed(1)} kg</strong> (${formatKg(best.peso)} kg × ${best.reps} reps · ${formatDateDMY(best.fecha)})${note}`;
  } else {
    rmInfo.innerHTML = '<strong>1RM Estimado Actual: N/D</strong> (requiere peso &gt; 0 y reps entre 1 y 36).';
  }

  // Construcción de puntos según modo
  let points = [];
  let yLabel = 'Peso (kg)';
  if (chartMode === 'todas') {
    points = filtered.map((r, idx) => ({
      xIndex: idx,
      ts: r.ts,
      fecha: r.fecha,
      y: r.peso,
      peso: r.peso,
      reps: r.reps,
      rm: r.rm,
      count: 1
    }));
    yLabel = 'Peso (kg)';
  } else {
    const byDay = new Map();
    for (const r of filtered) {
      const existing = byDay.get(r.fecha);
      if (chartMode === 'peso_dia') {
        if (!existing || r.peso > existing.peso || (r.peso === existing.peso && r.reps > existing.reps)) {
          byDay.set(r.fecha, { ...r, count: (existing?.count || 0) + 1 });
        } else {
          existing.count += 1;
        }
      } else {
        const val = r.rm ?? -1;
        const prev = existing ? (existing.rm ?? -1) : -1;
        if (!existing || val > prev) {
          byDay.set(r.fecha, { ...r, count: (existing?.count || 0) + 1 });
        } else {
          existing.count += 1;
        }
      }
    }
    const grouped = Array.from(byDay.values()).sort((a, b) => a.ts - b.ts);
    points = grouped.map((r, idx) => ({
      xIndex: idx,
      ts: r.ts,
      fecha: r.fecha,
      y: chartMode === 'rm_dia' ? (r.rm ?? 0) : r.peso,
      peso: r.peso,
      reps: r.reps,
      rm: r.rm,
      count: r.count
    }));
    yLabel = chartMode === 'rm_dia' ? '1RM est. (kg)' : 'Peso máx. (kg)';
  }

  const W = 640;
  const H = 260;
  const padL = 52;
  const padR = 24;
  const padT = 20;
  const padB = 42;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const maxYData = Math.max(...points.map((p) => p.y), 0);
  const yMax = Math.max(20, Math.ceil((maxYData + 20) / 10) * 10);

  const minTs = points[0].ts;
  const maxTs = points[points.length - 1].ts;
  const singleX = points.length === 1 || (chartMode !== 'todas' && minTs === maxTs);

  function mapX(p, idx) {
    if (singleX) return padL + innerW / 2;
    if (chartMode === 'todas' && minTs === maxTs) {
      return padL + (idx / (points.length - 1)) * innerW;
    }
    if (chartMode === 'todas') {
      // Pequeño desplazamiento horizontal si hay varias series el mismo día
      return padL + (idx / (points.length - 1)) * innerW;
    }
    return padL + ((p.ts - minTs) / (maxTs - minTs)) * innerW;
  }

  function mapY(val) {
    const ratio = Math.min(Math.max(val / yMax, 0), 1);
    return padT + innerH - ratio * innerH;
  }

  const coords = points.map((p, idx) => ({ ...p, cx: mapX(p, idx), cy: mapY(p.y) }));

  // Líneas de grilla Y
  const yTicks = 4;
  let gridSvg = '';
  for (let i = 0; i <= yTicks; i++) {
    const val = (yMax / yTicks) * i;
    const yy = mapY(val);
    gridSvg += `<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="#242b38" stroke-width="1" />`;
    gridSvg += `<text x="${padL - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="11">${Math.round(val)}</text>`;
  }

  // Etiquetas eje X (evita solapamientos en móvil)
  const maxLabels = 5;
  const step = Math.max(1, Math.ceil(coords.length / maxLabels));
  let xLabelsSvg = '';
  coords.forEach((p, idx) => {
    const isLast = idx === coords.length - 1;
    if (coords.length <= maxLabels || idx % step === 0 || isLast) {
      if (isLast && coords.length > maxLabels && idx % step !== 0 && idx - step < Math.floor(step / 2)) return;
      xLabelsSvg += `<text x="${p.cx.toFixed(1)}" y="${H - 16}" text-anchor="middle" fill="#94a3b8" font-size="11">${formatDateShort(p.fecha)}</text>`;
    }
  });

  // Línea y área sutil
  let lineSvg = '';
  if (coords.length > 1) {
    const dLine = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.cy.toFixed(1)}`).join(' ');
    const dArea = `${dLine} L ${coords[coords.length - 1].cx.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].cx.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
    lineSvg = `
      <path d="${dArea}" fill="rgba(59,130,246,0.12)" />
      <path d="${dLine}" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
    `;
  }

  const dotsSvg = coords
    .map(
      (p, idx) => `
      <g class="chart-pt" data-idx="${idx}" style="cursor:pointer;">
        <circle cx="${p.cx.toFixed(1)}" cy="${p.cy.toFixed(1)}" r="16" fill="transparent" />
        <circle cx="${p.cx.toFixed(1)}" cy="${p.cy.toFixed(1)}" r="5.5" fill="#60a5fa" stroke="#0f1115" stroke-width="2" />
      </g>`
    )
    .join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de progreso de ${escapeHtml(selectedExerciseFilter)}">
      ${gridSvg}
      <line x1="${padL}" y1="${padT + innerH}" x2="${W - padR}" y2="${padT + innerH}" stroke="#334155" stroke-width="1.2" />
      <text x="14" y="${padT + innerH / 2}" text-anchor="middle" fill="#64748b" font-size="10.5" transform="rotate(-90 14 ${padT + innerH / 2})">${escapeHtml(yLabel)}</text>
      ${lineSvg}
      ${dotsSvg}
      ${xLabelsSvg}
    </svg>
  `;

  // Interacción táctil/clic en puntos
  container.querySelectorAll('.chart-pt').forEach((node) => {
    node.addEventListener('click', () => {
      const p = coords[Number(node.getAttribute('data-idx'))];
      if (!p) return;
      const rmTxt = p.rm !== null ? `${p.rm.toFixed(1)} kg` : 'N/D';
      const extra = p.count > 1 ? ` · ${p.count} series ese día` : '';
      tooltip.innerHTML = `<strong>${formatDateDMY(p.fecha)}</strong> · ${formatKg(p.peso)} kg × ${p.reps} reps · 1RM est.: ${rmTxt}${extra}`;
      tooltip.classList.remove('hidden');
    });
  });
}

// --- TABLA EDITABLE ---

function createTableRowElement(row) {
  const tr = document.createElement('tr');
  tr.dataset.id = row.id || uid();
  tr.innerHTML = `
    <td><input class="t-fecha" type="date" value="${escapeHtml(row.fecha)}" required /></td>
    <td><input class="t-ejercicio" type="text" value="${escapeHtml(row.ejercicio)}" maxlength="80" required /></td>
    <td><input class="t-peso" type="number" min="0" step="2.5" inputmode="decimal" value="${escapeHtml(row.peso)}" required /></td>
    <td><input class="t-reps" type="number" min="1" max="36" step="1" inputmode="numeric" value="${escapeHtml(row.reps)}" required /></td>
    <td class="col-action"><button class="btn-icon btn-del-row" type="button" title="Eliminar fila" aria-label="Eliminar fila">✕</button></td>
  `;
  tr.querySelector('.btn-del-row').addEventListener('click', () => tr.remove());
  return tr;
}

function renderTable() {
  const tbody = document.getElementById('tablaBody');
  tbody.innerHTML = '';
  records.forEach((row) => tbody.appendChild(createTableRowElement(row)));
}

// --- EXPORTAR / IMPORTAR CSV ---

function buildExcelCsv() {
  const header = 'fecha;ejercicio;peso;reps';
  const lines = records.map((r) => {
    const ejClean = String(r.ejercicio).includes(';') || String(r.ejercicio).includes('"')
      ? `"${String(r.ejercicio).replace(/"/g, '""')}"`
      : String(r.ejercicio);
    const pesoExcel = String(r.peso).replace('.', ',');
    return `${r.fecha};${ejClean};${pesoExcel};${r.reps}`;
  });
  return '\uFEFF' + [header, ...lines].join('\r\n') + '\r\n';
}

async function exportCsvExcel() {
  const csvContent = buildExcelCsv();
  const fileName = 'historial_entrenamiento.csv';
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

  // 1. Intenta Web Share API (funciona nativamente en Android / Galaxy S24 Ultra)
  if (typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const file = new File([blob], fileName, { type: 'text/csv' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Historial Workout Tracker' });
        showToast('Historial listo para guardar o compartir.');
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      // Si falla share, cae al método descarga/copiar
    }
  }

  // 2. Descarga estándar navegador
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch (err) {
    console.warn('Descarga directa no disponible:', err);
  }

  // 3. Si es Android WebView donde <a download> suele no responder, ofrece copiar
  const isAndroid = /Android/i.test(navigator.userAgent);
  if (isAndroid) {
    document.getElementById('exportTextarea').value = csvContent.replace(/^\uFEFF/, '');
    document.getElementById('modalExport').classList.remove('hidden');
  } else {
    showToast('Archivo CSV descargado.');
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
    parsed.push({ id: uid(), fecha, ejercicio, peso, reps });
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
  const repo = repoInput.value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');

  statusEl.classList.remove('hidden');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    statusEl.innerHTML = 'Escribe el repositorio como <strong>usuario/repositorio</strong> (ej: philippe/workout-tracker-apk).';
    return;
  }

  localStorage.setItem(REPO_KEY, repo);
  statusEl.textContent = 'Consultando última versión en GitHub...';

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
      statusEl.innerHTML = `<strong>Nueva versión disponible: ${escapeHtml(latestTag)}</strong> (instalada: v${escapeHtml(APP_VERSION)})${notes}<a href="${escapeHtml(dlUrl)}" target="_blank" rel="noopener">${btnText}</a>`;
    } else {
      statusEl.innerHTML = `<strong>App al día</strong> (v${escapeHtml(APP_VERSION)} · última en GitHub: ${escapeHtml(latestTag || 'N/D')}).`;
    }
  } catch (err) {
    statusEl.textContent = `No se pudo comprobar: ${err.message}`;
  }
}

// --- INICIALIZACIÓN Y EVENTOS ---

function init() {
  document.getElementById('versionBadge').textContent = `v${APP_VERSION}`;
  document.getElementById('currentVersionText').textContent = `v${APP_VERSION}`;
  document.getElementById('repoInput').value = localStorage.getItem(REPO_KEY) || '';

  const fechaInput = document.getElementById('fechaInput');
  fechaInput.value = todayISO();
  const updateFechaHint = () => {
    document.getElementById('fechaPreview').textContent = fechaInput.value ? formatDateDMY(fechaInput.value) : '';
  };
  updateFechaHint();
  fechaInput.addEventListener('change', updateFechaHint);

  loadRecords();
  renderAll();

  document.getElementById('versionBadge').addEventListener('click', () => {
    document.getElementById('btnBuscarUpdate').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  document.getElementById('ejercicioSelect').addEventListener('change', syncExerciseMode);

  // Confirmar eliminación de ejercicio completo
  document.getElementById('btnConfirmarEliminar').addEventListener('click', () => {
    const ej = document.getElementById('ejercicioBorrarSelect').value;
    if (!ej) return;
    records = records.filter((r) => r.ejercicio !== ej);
    saveRecords();
    showToast(`Ejercicio '${ej}' eliminado por completo.`);
    renderAll();
  });

  // Guardar serie
  document.getElementById('formRegistro').addEventListener('submit', (e) => {
    e.preventDefault();
    const sel = document.getElementById('ejercicioSelect').value;
    const rawName = sel === OPT_NEW ? document.getElementById('nuevoEjercicioInput').value : sel;
    const nombre = toTitleCase(rawName);
    const fecha = normalizeDate(document.getElementById('fechaInput').value);
    const peso = parseNumberFlexible(document.getElementById('pesoInput').value);
    const reps = Math.round(parseNumberFlexible(document.getElementById('repsInput').value));

    if (!nombre) {
      showToast('Por favor, escribe un nombre válido para el ejercicio.', 'error');
      return;
    }
    if (!fecha) {
      showToast('Por favor, selecciona una fecha válida.', 'error');
      return;
    }
    if (!Number.isFinite(peso) || peso < 0) {
      showToast('El peso debe ser un número igual o mayor a 0.', 'error');
      return;
    }
    if (!Number.isFinite(reps) || reps < 1 || reps > 36) {
      showToast('Las repeticiones deben estar entre 1 y 36.', 'error');
      return;
    }

    records.push({ id: uid(), fecha, ejercicio: nombre, peso, reps });
    saveRecords();
    document.getElementById('nuevoEjercicioInput').value = '';
    showToast(`Serie de ${nombre} registrada.`);
    renderAll(nombre);
  });

  // Filtro de progreso
  document.getElementById('filtroEjercicioSelect').addEventListener('change', (e) => {
    selectedExerciseFilter = e.target.value;
    renderChartAndRM();
  });

  // Selector de modo de gráfico
  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      chartMode = btn.dataset.mode;
      renderChartAndRM();
    });
  });

  // Añadir fila a la tabla
  document.getElementById('btnAgregarFila').addEventListener('click', () => {
    const tbody = document.getElementById('tablaBody');
    const defaultEj = selectedExerciseFilter || getExercisesSorted()[0] || '';
    tbody.appendChild(createTableRowElement({
      id: uid(),
      fecha: todayISO(),
      ejercicio: defaultEj,
      peso: 0,
      reps: 1
    }));
  });

  // Guardar cambios de la tabla con validación
  document.getElementById('btnGuardarTabla').addEventListener('click', () => {
    const rows = Array.from(document.querySelectorAll('#tablaBody tr'));
    const next = [];
    for (let i = 0; i < rows.length; i++) {
      const tr = rows[i];
      const fecha = normalizeDate(tr.querySelector('.t-fecha').value);
      const ejercicio = toTitleCase(tr.querySelector('.t-ejercicio').value);
      const peso = parseNumberFlexible(tr.querySelector('.t-peso').value);
      const reps = Math.round(parseNumberFlexible(tr.querySelector('.t-reps').value));

      if (!fecha || !ejercicio || !Number.isFinite(peso) || peso < 0 || !Number.isFinite(reps) || reps < 1 || reps > 36) {
        showToast(`Fila ${i + 1} inválida: revisa fecha, nombre, peso (>=0) y reps (1-36).`, 'error');
        return;
      }
      next.push({ id: tr.dataset.id || uid(), fecha, ejercicio, peso, reps });
    }
    records = next;
    saveRecords();
    showToast('Historial actualizado correctamente.');
    renderAll();
  });

  // Exportar CSV Excel
  document.getElementById('btnExportarCsv').addEventListener('click', exportCsvExcel);

  // Importar CSV
  document.getElementById('inputImportCsv').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      pendingImportRows = parseCsvText(text);
      if (pendingImportRows.length === 0) {
        showToast('No se encontraron filas válidas en el CSV.', 'error');
        return;
      }
      document.getElementById('modalImportDesc').textContent = `Se encontraron ${pendingImportRows.length} series válidas. ¿Qué deseas hacer?`;
      document.getElementById('modalImport').classList.remove('hidden');
    } catch (err) {
      showToast(err.message || 'Error al leer el CSV.', 'error');
    }
  });

  document.getElementById('btnImportMerge').addEventListener('click', () => {
    records = records.concat(pendingImportRows);
    pendingImportRows = [];
    saveRecords();
    document.getElementById('modalImport').classList.add('hidden');
    showToast('Series agregadas al historial.');
    renderAll();
  });

  document.getElementById('btnImportReplace').addEventListener('click', () => {
    records = pendingImportRows.slice();
    pendingImportRows = [];
    saveRecords();
    document.getElementById('modalImport').classList.add('hidden');
    showToast('Historial reemplazado correctamente.');
    renderAll();
  });

  document.getElementById('btnImportCancel').addEventListener('click', () => {
    pendingImportRows = [];
    document.getElementById('modalImport').classList.add('hidden');
  });

  // Modal exportar fallback
  document.getElementById('btnCopyCsv').addEventListener('click', async () => {
    const ta = document.getElementById('exportTextarea');
    ta.select();
    try {
      await navigator.clipboard.writeText(ta.value);
      showToast('CSV copiado al portapapeles.');
    } catch {
      document.execCommand('copy');
      showToast('CSV copiado.');
    }
  });
  document.getElementById('btnCloseExport').addEventListener('click', () => {
    document.getElementById('modalExport').classList.add('hidden');
  });

  // Actualizaciones / Parches
  document.getElementById('btnBuscarUpdate').addEventListener('click', checkForUpdates);
}

document.addEventListener('DOMContentLoaded', init);
