'use strict';

/**
 * Solo para la versión web (iPhone): guarda la app completa en el teléfono para abrirla sin
 * internet. Cada versión se descarga entera antes de reemplazar a la anterior, así nunca se
 * mezclan archivos de dos versiones. Los datos del usuario no pasan por aquí (están en IndexedDB).
 */
const VERSION = '3.27.0';
const CACHE = `wt-${VERSION}`;
const READER = 'lector-1';       // lector de etiquetas (36 MB): se guarda la primera vez que se usa y no se baja en cada versión
const FILES = [
  'index.html', 'styles.css', 'manifest.json',
  'db.js', 'catalog.js', 'standards.js', 'bodymap.js', 'chart.js', 'emblem.js', 'training.js', 'body.js', 'tendons.js', 'celebrate.js', 'ambient.js', 'health.js', 'sleep.js', 'vitals.js', 'water.js',
  'foods.js', 'productos.js', 'food.js', 'fasting.js', 'scan.js', 'label.js', 'camera.js', 'fitia.js', 'ai.js', 'home.js', 'welcome.js', 'web.js', 'app.js',
  'rangos/sin.svg', 'rangos/hierro.svg', 'rangos/bronce.svg', 'rangos/plata.svg', 'rangos/oro.svg', 'rangos/platino.svg', 'rangos/diamante.svg', 'rangos/maestro.svg', 'rangos/leyenda.svg',
  'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2',
  'fonts/barlow-semi-condensed-latin-400-normal.woff2', 'fonts/barlow-semi-condensed-latin-500-normal.woff2',
  'fonts/barlow-semi-condensed-latin-600-normal.woff2',
  'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('wt-') && k !== CACHE) || (k.startsWith('lector-') && k !== READER)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// La página decide cuándo cambiar de versión: nunca en medio de un entrenamiento
self.addEventListener('message', (e) => { if (e.data === 'activar') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.url.includes('/vendor/ocr/')) {
    e.respondWith(caches.open(READER).then((c) => c.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request).then((res) => {
      if (!res.ok) return res;
      const copy = res.clone();
      return c.put(request, copy).then(() => res, () => res);
    }))));
    return;
  }
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true }))
    .then((hit) => hit || fetch(request)));
});
