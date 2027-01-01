'use strict';

/**
 * Escáner de códigos de barras y productos de Open Food Facts.
 *
 * La cámara se ve dentro de la app y el código lo lee ZXing (vendor/), que viene en el APK:
 * leer el código no necesita internet. Buscar el producto sí, salvo los que ya guardaste.
 * Los datos de Open Food Facts los sube la gente (licencia ODbL): por eso se muestran con su
 * fuente y se pueden corregir con la etiqueta en la mano.
 */

const OFF_HOST = 'https://world.openfoodfacts.org';
const OFF_SEARCH = 'https://search.openfoodfacts.org/search';
const OFF_FIELDS = 'code,product_name,product_name_es,generic_name_es,brands,quantity,product_quantity,product_quantity_unit,serving_size,serving_quantity,nutriments';
const SCAN_FORMATS = ['EAN13', 'EAN8', 'UPCA', 'UPCE'];

let scan = null;               // cámara abierta: { stream, track, timer, torch, last, count, busy }
let zxingReady = null;         // promesa: la librería se carga la primera vez que se usa
const offFoods = new Map();    // productos vistos en internet en esta sesión, aún sin guardar

// =====================================================================
// CÓDIGOS
// =====================================================================

/** Dígito verificador de EAN-8, UPC-A y EAN-13. */
function validBarcode(code) {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((a, d, i) => a + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** UPC-E (corto, de productos importados) a UPC-A completo. */
function expandUpce(c) {
  const d = c.length === 8 ? c.slice(1, 7) : c;
  if (d.length !== 6) return c;
  const sys = c.length === 8 ? c[0] : '0';
  const last = d[5];
  let body;
  if ('012'.includes(last)) body = `${d.slice(0, 2)}${last}0000${d.slice(2, 5)}`;
  else if (last === '3') body = `${d.slice(0, 3)}00000${d.slice(3, 5)}`;
  else if (last === '4') body = `${d.slice(0, 4)}00000${d[4]}`;
  else body = `${d.slice(0, 5)}0000${last}`;
  const base = sys + body;
  const sum = base.split('').reverse().reduce((a, x, i) => a + Number(x) * (i % 2 === 0 ? 3 : 1), 0);
  return base + ((10 - (sum % 10)) % 10);
}

/** Un mismo producto siempre queda con el mismo código: UPC-A se guarda como EAN-13. */
function normalizeBarcode(raw, format = '') {
  let c = String(raw || '').replace(/\D/g, '');
  if (/UPC.?E/i.test(format)) c = expandUpce(c);
  if (c.length === 12) c = `0${c}`;
  return c;
}

// =====================================================================
// OPEN FOOD FACTS
// =====================================================================

/** Petición con el plugin nativo (permite identificar la app, como pide Open Food Facts). */
async function offGet(url) {
  const headers = {
    Accept: 'application/json',
    'User-Agent': `WorkoutTracker/${APP_VERSION} (Android; https://github.com/${DEFAULT_REPO})`
  };
  const http = getNativePlugin('CapacitorHttp');
  if (http) {
    const r = await http.get({ url, headers, connectTimeout: 9000, readTimeout: 15000 });
    let data = r.data;
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch { data = null; }
    }
    return { status: r.status, data };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    return { status: r.status, data: await r.json().catch(() => null) };
  } finally {
    clearTimeout(timer);
  }
}

function offNumber(v) {
  const n = Number(v);
  return v !== '' && v !== null && v !== undefined && Number.isFinite(n) && n >= 0 ? n : null;
}

/** "TRITON SABOR VAINILLA" → "Triton sabor vainilla"; "Colun • Yoghurt 150G" → "Yoghurt". */
function tidyOffName(raw, brand, quantity) {
  const bare = (t) => window.WTFoods.fold(t).replace(/[^a-z0-9]+/g, '');
  let words = String(raw || '').trim().split(/\s+/);
  const nb = brand ? brand.split(/\s+/).length : 0;
  const same = (list, target) => target !== '' && bare(list.join('')) === target;
  // La marca y el contenido se muestran aparte: aquí sobran si van al principio o al final
  for (const k of [1, 2]) if (words.length > k + 1 && same(words.slice(-k), bare(quantity))) words = words.slice(0, -k);
  if (nb && words.length > nb + 1) {
    if (same(words.slice(0, nb), bare(brand))) words = words.slice(nb);
    else if (same(words.slice(-nb), bare(brand))) words = words.slice(0, -nb);
  }
  let name = words.join(' ').replace(/^[^\p{L}\d]+|[\s•|,;:–-]+$/gu, '');
  if (name.length > 3 && name === name.toLocaleUpperCase('es')) name = name.toLocaleLowerCase('es');
  return name ? name[0].toLocaleUpperCase('es') + name.slice(1) : '';
}

function tidyOffBrand(raw) {
  // El buscador rápido entrega ["xx:colun"]; el resto, "Colun, Colun Protein"
  const b = String((Array.isArray(raw) ? raw[0] : raw) || '').split(',')[0].replace(/^[a-z]{2}:/, '').trim();
  return b === b.toLocaleLowerCase('es') || b === b.toLocaleUpperCase('es') ? toTitleCase(b) : b;
}

/** Convierte un producto de Open Food Facts. `complete` es false si le falta la tabla. */
function foodFromOff(p) {
  const n = p.nutriments || {};
  const g = (k) => offNumber(n[`${k}_100g`]);
  const prot = g('proteins');
  const carb = g('carbohydrates');
  const fat = g('fat');
  let kcal = g('energy-kcal');
  if (kcal === null && g('energy') !== null) kcal = g('energy') / 4.184; // energy viene en kJ
  if (kcal === null && (prot || carb || fat)) kcal = 4 * (prot || 0) + 4 * (carb || 0) + 9 * (fat || 0);

  const quantity = String(p.quantity || '');
  const liquid = p.product_quantity_unit ? /^(ml|l|cl)$/i.test(p.product_quantity_unit) : /\d\s*(ml|cc|cl|l|lt|lts|litros?)\b/i.test(quantity);
  const portions = [];
  const serving = offNumber(p.serving_quantity);
  const pack = offNumber(p.product_quantity);
  if (serving && serving <= 1500) portions.push({ label: 'porción', g: round1(serving) });
  // El envase entero solo se ofrece si es de los que se toman o comen de una vez
  if (pack && pack <= (liquid ? 600 : 400)) {
    if (!serving || Math.abs(pack - serving) > 1) portions.push({ label: 'envase', g: round1(pack) });
  } else if (liquid && !serving) portions.push({ label: 'vaso', g: 200 });

  const brand = tidyOffBrand(p.brands);
  const name = tidyOffName(p.product_name_es || p.product_name || p.generic_name_es, brand, quantity);
  const macros = (prot || 0) + (carb || 0) + (fat || 0);
  const complete = Boolean(name) && kcal !== null && kcal <= 905 && macros <= 106 && !(kcal > 20 && prot === null && carb === null && fat === null);
  const est = 4 * (prot || 0) + 4 * (carb || 0) + 9 * (fat || 0);
  return {
    complete,
    food: {
      ...normalizeFood({
        id: `off:${p.code}`,
        name: name || 'Producto sin nombre',
        brand,
        kcal: kcal === null ? 0 : Math.round(kcal * 10) / 10,
        p: prot || 0,
        c: carb || 0,
        f: fat || 0,
        fib: g('fiber'),
        unit: liquid ? 'ml' : 'g',
        portions,
        source: 'off',
        barcode: String(p.code || '')
      }),
      // La energía no calza con los macros: casi siempre es un dato mal copiado
      doubtful: complete && kcal > 30 && Math.abs(est - kcal) > Math.max(35, kcal * 0.35)
    }
  };
}

/** { status: 'ok' | 'incomplete' | 'missing' | 'offline' | 'error', food? } */
async function lookupBarcode(code) {
  const mine = customFoods.find((x) => x.barcode && normalizeBarcode(x.barcode) === code);
  if (mine) return { status: 'ok', food: mine };
  const seen = offFoods.get(`off:${code}`);
  if (seen) return { status: 'ok', food: seen };
  const packed = window.WTFoods.findProduct(code);   // los de Chile vienen con la app, sirven sin internet
  if (packed) return { status: 'ok', food: customFoods.find((x) => x.id === packed.id) || packed };
  if (navigator.onLine === false) return { status: 'offline' };
  try {
    const { status, data } = await offGet(`${OFF_HOST}/api/v2/product/${code}.json?fields=${OFF_FIELDS}`);
    if (status === 404 || (data && data.status === 0)) return { status: 'missing' };
    if (!data || !data.product) return { status: 'error' };
    const { food, complete } = foodFromOff({ ...data.product, code });
    if (!complete) return { status: 'incomplete', food };
    offFoods.set(food.id, food);
    return { status: 'ok', food };
  } catch (err) {
    console.warn('Open Food Facts no respondió:', err);
    return { status: navigator.onLine === false ? 'offline' : 'error' };
  }
}

/**
 * Busca productos envasados por nombre. Primero los que se venden en Chile; si no hay, o si
 * ese buscador está saturado (pasa seguido), el buscador rápido del mismo proyecto.
 */
async function searchOff(query) {
  const q = encodeURIComponent(query);
  const chile = `${OFF_HOST}/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=30&sort_by=unique_scans_n&tagtype_0=countries&tag_contains_0=contains&tag_0=chile&fields=${OFF_FIELDS}`;
  const quick = `${OFF_SEARCH}?q=${q}&langs=es,en&page_size=30&fields=${OFF_FIELDS}`;
  const read = async (url) => {
    const { status, data } = await offGet(url);
    const list = data && (data.products || data.hits);
    if (status >= 400 || !Array.isArray(list)) throw new Error(`HTTP ${status}`);
    return list.filter((p) => p.code).map(foodFromOff).filter((x) => x.complete).map((x) => x.food);
  };
  let foods = [];
  let failed = null;
  try { foods = await read(chile); } catch (err) { failed = err; }
  if (!foods.length) {
    try {
      foods = await read(quick);
      if (foods.length) failed = null;
    } catch (err) {
      if (failed) failed = err;
    }
    // 780 es el prefijo de los códigos chilenos
    const local = (f) => (f.barcode.startsWith('780') ? 0 : 1);
    foods.sort((a, b) => local(a) - local(b));
  }
  if (failed) throw failed;
  // El mismo producto suele estar subido más de una vez
  const seen = new Set();
  foods = foods.filter((f) => {
    const key = window.WTFoods.fold(`${f.name}|${f.brand}|${Math.round(f.kcal / 5)}`);
    return !seen.has(key) && seen.add(key);
  }).slice(0, 20);
  foods.forEach((f) => offFoods.set(f.id, f));
  return foods;
}

/** Un producto de internet pasa a ser tuyo cuando lo usas: queda guardado para sin conexión. */
async function rememberFood(food) {
  if (!food || food.source !== 'off' || customFoods.some((x) => x.id === food.id)) return;
  const { doubtful, packed, ...clean } = food;
  customFoods = customFoods.concat(clean);
  await saveCustomFoods();
}

// =====================================================================
// CÁMARA
// =====================================================================

function loadZXing() {
  if (!zxingReady) {
    zxingReady = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/zxing-reader.js';
      s.onload = () => {
        try {
          window.ZXingWASM.prepareZXingModule({
            overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? 'vendor/zxing_reader.wasm' : prefix + path) },
            fireImmediately: true
          }).then(resolve, reject);
        } catch (err) {
          reject(err);
        }
      };
      s.onerror = () => reject(new Error('No se pudo cargar el lector'));
      document.head.appendChild(s);
    });
    zxingReady.catch(() => { zxingReady = null; });
  }
  return zxingReady;
}

async function readFrame(imageData) {
  const found = await window.ZXingWASM.readBarcodes(imageData, {
    formats: SCAN_FORMATS, tryHarder: true, tryRotate: true, tryInvert: false, maxNumberOfSymbols: 1
  });
  const hit = found.find((r) => r.isValid && r.text);
  return hit ? normalizeBarcode(hit.text, hit.format) : '';
}

function setScanStatus(text, kind = '') {
  const el = document.getElementById('scanStatus');
  el.textContent = text;
  el.className = `scan-status ${kind}`;
}

function openScanner() {
  document.getElementById('scanCode').value = '';
  document.getElementById('scanScreen').classList.remove('found', 'no-camera');
  setScanStatus('Abriendo la cámara…');
  openOverlay('scanScreen');
  startCamera();
}

function stopCamera() {
  if (!scan) return;
  clearTimeout(scan.timer);
  clearTimeout(scan.refocus);
  if (scan.stream) scan.stream.getTracks().forEach((t) => t.stop());
  scan = null;
  const video = document.getElementById('scanVideo');
  video.srcObject = null;
  document.getElementById('scanScreen').classList.remove('live');
}

// --- ENFOQUE ---

const REAR = /back|rear|trasera|posterior|environment/i;
const trackCaps = (track) => { try { return track.getCapabilities ? track.getCapabilities() : {}; } catch { return {}; } };
const canFocus = (track) => (trackCaps(track).focusMode || []).includes('continuous');
let goodCamera = '';           // la cámara trasera que sí enfoca, para abrirla directo la próxima vez

const openStream = (video) => navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...video } });

/** Algunos celulares abren el gran angular, que no enfoca: en ese caso se busca otra cámara trasera que sí. */
async function openRearCamera() {
  let stream = null;
  if (goodCamera) stream = await openStream({ deviceId: { exact: goodCamera } }).catch(() => null);
  if (stream) return stream;
  stream = await openStream({ facingMode: { ideal: 'environment' } });
  const [first] = stream.getVideoTracks();
  const firstId = first.getSettings ? first.getSettings().deviceId : '';
  if (canFocus(first) || !(trackCaps(first).focusMode || []).length || !navigator.mediaDevices.enumerateDevices) return stream;
  const others = (await navigator.mediaDevices.enumerateDevices().catch(() => []))
    .filter((d) => d.kind === 'videoinput' && d.deviceId && d.deviceId !== firstId && REAR.test(d.label));
  if (!others.length) return stream;
  stream.getTracks().forEach((t) => t.stop());          // Android no deja dos cámaras abiertas a la vez
  for (const d of others) {
    const next = await openStream({ deviceId: { exact: d.deviceId } }).catch(() => null);
    if (next && canFocus(next.getVideoTracks()[0])) {
      goodCamera = d.deviceId;
      return next;
    }
    if (next) next.getTracks().forEach((t) => t.stop());
  }
  return openStream({ facingMode: { ideal: 'environment' } });
}

/** Enfoca en un punto de la imagen (0 a 1) y después vuelve al enfoque continuo. */
async function focusAt(x = 0.5, y = 0.42) {
  const mine = scan;
  if (!mine || !mine.track) return;
  const modes = trackCaps(mine.track).focusMode || [];
  if (!modes.length) return;
  const set = (c) => mine.track.applyConstraints({ advanced: [c] }).catch(() => {});
  clearTimeout(mine.refocus);
  if (modes.includes('single-shot')) await set({ focusMode: 'single-shot', pointsOfInterest: [{ x, y }] });
  else if (modes.includes('continuous')) await set({ focusMode: 'continuous', pointsOfInterest: [{ x, y }] });
  if (scan === mine && modes.includes('continuous') && modes.includes('single-shot')) {
    mine.refocus = setTimeout(() => { if (scan === mine) set({ focusMode: 'continuous' }); }, 1800);
  }
}

function tapToFocus(e) {
  const video = document.getElementById('scanVideo');
  if (!scan || !video.videoWidth) return;
  scan.nudged = Date.now() + 3000;       // el enfoque automático espera: manda el toque
  // La imagen llena la pantalla recortada: se pasa el toque a su lugar en la imagen completa
  const box = video.getBoundingClientRect();
  const k = Math.max(box.width / video.videoWidth, box.height / video.videoHeight);
  const part = (at, size, full) => Math.max(0, Math.min(1, 0.5 + (at - size / 2) / (full * k)));
  focusAt(part(e.clientX - box.left, box.width, video.videoWidth), part(e.clientY - box.top, box.height, video.videoHeight));
  const ring = document.getElementById('scanRing');
  ring.style.left = `${e.clientX}px`;
  ring.style.top = `${e.clientY}px`;
  motion(ring, [{ opacity: 1, transform: 'translate(-50%, -50%) scale(1.35)' }, { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.3 }, { opacity: 0, transform: 'translate(-50%, -50%) scale(1)' }], { duration: 900, easing: 'ease-out' });
  haptic('light');
}

/** Plan B: una foto con la cámara del teléfono, que enfoca mejor que cualquier vista en vivo. */
async function scanFromPhoto(file) {
  stopCamera();
  const screen = document.getElementById('scanScreen');
  screen.classList.add('no-camera');
  setScanStatus('Leyendo la foto…');
  const url = URL.createObjectURL(file);
  let code = '';
  try {
    const img = new Image();
    img.src = url;
    await Promise.all([img.decode(), loadZXing()]);
    for (const side of [1600, 2600, 900]) {
      const px = photoPixels(img, side);
      code = await readFrame(px);
      if (code) break;
    }
  } catch (err) {
    console.warn('Foto del código:', err);
  } finally {
    URL.revokeObjectURL(url);
  }
  if (screen.classList.contains('hidden')) return;
  if (code) {
    haptic('success');
    resolveBarcode(code);
    return;
  }
  haptic('error');
  setScanStatus('No encontré el código en la foto. Prueba otra vez de frente, o escribe el número.', 'warn');
}

async function startCamera() {
  stopCamera();
  const mine = { stream: null, track: null, timer: 0, torch: false, last: '', count: 0 };
  scan = mine;
  const video = document.getElementById('scanVideo');
  const torch = document.getElementById('btnScanTorch');
  torch.classList.add('hidden');
  const fail = (msg) => {
    if (scan !== mine) return;
    stopCamera();
    document.getElementById('scanScreen').classList.add('no-camera');
    setScanStatus(msg, 'warn');
  };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fail('Este dispositivo no deja usar la cámara aquí. Escribe el número del código.');

  const reader = loadZXing();
  try {
    const stream = await openRearCamera();
    // Si se cerró la pantalla mientras Android pedía el permiso, no dejar la cámara prendida
    if (scan !== mine) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    mine.stream = stream;
    [mine.track] = stream.getVideoTracks();
    video.srcObject = stream;
    await video.play().catch(() => {});
    if (scan === mine) document.getElementById('scanScreen').classList.add('live');
  } catch (err) {
    const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    fail(denied
      ? 'Falta el permiso de cámara. Actívalo en Ajustes de Android, o escribe el número del código.'
      : 'No se pudo abrir la cámara. Ciérrala en otras apps o escribe el número del código.');
    return;
  }

  try {
    const caps = mine.track.getCapabilities ? mine.track.getCapabilities() : {};
    torch.classList.toggle('hidden', !caps.torch);
    const adv = [];
    if (caps.focusMode && caps.focusMode.includes('continuous')) adv.push({ focusMode: 'continuous' });
    // Con acercamiento el código se lee desde más lejos, que es donde los celulares sí enfocan
    if (caps.zoom && caps.zoom.max >= 1.6) adv.push({ zoom: Math.min(2, caps.zoom.max) });
    if (adv.length) await mine.track.applyConstraints({ advanced: adv });
  } catch {}

  try {
    await reader;
  } catch (err) {
    console.error('Lector de códigos:', err);
    fail('No se pudo iniciar el lector. Escribe el número del código.');
    return;
  }
  if (scan !== mine) return;
  setScanStatus('Apunta al código, a unos 20 cm');
  const started = Date.now();
  mine.nudged = started;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const tick = async () => {
    if (scan !== mine) return;
    // Si no lee, vuelve a enfocar el centro cada 3 segundos y explica qué hacer
    if (Date.now() - mine.nudged > 3000 && !mine.count) {
      mine.nudged = Date.now();
      focusAt();
      if (mine.nudged - started > 5000) setScanStatus('¿Se ve borroso? Aléjalo un poco y toca la pantalla para enfocar');
    }
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (vw && vh && video.readyState >= 2) {
      // Solo la franja del centro, que es la que muestra el marco
      const w = Math.min(vw, 1280);
      const cropH = Math.round(Math.min(vh, vw * 0.7));
      const h = Math.round((cropH * w) / vw);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      try {
        ctx.drawImage(video, 0, Math.round((vh - cropH) / 2), vw, cropH, 0, 0, w, h);
        const code = await readFrame(ctx.getImageData(0, 0, w, h));
        if (scan !== mine) return;
        // Dos lecturas iguales antes de aceptar: evita leer un número equivocado
        if (code && code === mine.last) mine.count += 1;
        else if (code) { mine.last = code; mine.count = 1; }
        if (mine.count >= 2) {
          haptic('success');
          resolveBarcode(code);
          return;
        }
      } catch (err) {
        console.warn('Cuadro sin leer:', err);
      }
    }
    mine.timer = setTimeout(tick, 90);
  };
  tick();
}

async function toggleTorch() {
  if (!scan || !scan.track) return;
  scan.torch = !scan.torch;
  try {
    await scan.track.applyConstraints({ advanced: [{ torch: scan.torch }] });
    document.getElementById('btnScanTorch').classList.toggle('on', scan.torch);
    haptic('light');
  } catch {
    showToast('No se pudo prender la linterna', 'error');
  }
}

// =====================================================================
// DEL CÓDIGO AL ALIMENTO
// =====================================================================

async function resolveBarcode(code) {
  const screen = document.getElementById('scanScreen');
  stopCamera();
  screen.classList.add('found');
  setScanStatus(`Buscando ${code}…`);
  const res = await lookupBarcode(code);
  // Si se cerró la pantalla mientras buscaba, no abrir nada encima
  if (screen.classList.contains('hidden')) return;
  screen.classList.remove('found');

  if (res.status === 'offline' || res.status === 'error') {
    screen.classList.add('no-camera');
    document.getElementById('scanCode').value = code;
    setScanStatus(res.status === 'offline'
      ? 'Sin internet no puedo buscar un producto nuevo. Los que ya guardaste sí se reconocen.'
      : 'Open Food Facts no respondió. Toca Buscar para intentarlo otra vez.', 'warn');
    return;
  }
  closeOverlay('scanScreen');
  if (res.status === 'ok') {
    openFoodDetail(res.food);
    return;
  }
  const internal = /^2\d{12}$/.test(code);
  openFoodForm({
    name: res.food && res.food.name !== 'Producto sin nombre' ? res.food.name : '',
    brand: res.food ? res.food.brand : '',
    basis: res.food ? res.food.unit : 'g',
    portionG: res.food && res.food.portions[0] ? res.food.portions[0].g : '',
    barcode: internal ? '' : code,
    note: internal
      ? 'Ese código es interno del supermercado (cecinas, carnes y pan por peso) y cambia con cada paquete. Búscalo por nombre o créalo con la etiqueta.'
      : res.status === 'incomplete'
        ? 'Open Food Facts conoce este producto, pero sin su tabla nutricional. Sácale una foto a la tabla y la próxima vez se reconoce solo.'
        : `El código ${code} no está en Open Food Facts. Sácale una foto a la tabla y la próxima vez se reconoce solo.`
  });
}

function submitManualCode() {
  const code = normalizeBarcode(document.getElementById('scanCode').value);
  if (!validBarcode(code)) {
    haptic('error');
    setScanStatus(/^(\d{8}|\d{12,13})$/.test(code) ? 'Revisa el número: algún dígito no calza.' : 'El código tiene 13 números (o 8 en envases chicos).', 'warn');
    return;
  }
  document.getElementById('scanCode').blur();
  resolveBarcode(code);
}

function initScan() {
  initLabel();
  initCamera();
  overlayCloseHooks.scanScreen = stopCamera;
  const on = (id, ev, fn) => document.getElementById(id).addEventListener(ev, fn);
  on('btnScanPicker', 'click', openScanner);
  on('btnScanClose', 'click', () => closeOverlay('scanScreen'));
  on('btnScanTorch', 'click', toggleTorch);
  on('scanVideo', 'click', tapToFocus);
  on('btnScanPhoto', 'click', () => {
    stopCamera();                        // la cámara del teléfono no abre si esta la tiene tomada
    document.getElementById('inputScan').click();
  });
  on('inputScan', 'cancel', () => { if (!scan && overlayStack.at(-1) === 'scanScreen') startCamera(); });
  on('inputScan', 'change', (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (file) scanFromPhoto(file);
  });
  on('btnScanCode', 'click', submitManualCode);
  on('scanCode', 'keydown', (e) => { if (e.key === 'Enter') submitManualCode(); });
  // Con la app en segundo plano la cámara se suelta y al volver se abre de nuevo
  document.addEventListener('visibilitychange', () => {
    const screen = document.getElementById('scanScreen');
    if (screen.classList.contains('hidden') || screen.classList.contains('found')) return;
    if (document.visibilityState !== 'visible') stopCamera();
    else if (!scan && !screen.classList.contains('no-camera')) startCamera();
  });
}
