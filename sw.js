/* ============================================================
   Service Worker · Carmen & Francisco
   Al cambiar CSS, JS o imágenes: sube VERSION y las rutas ?v=.
   ============================================================ */

const VERSION = '1.3.0';
const STATIC_CACHE = `cf-static-${VERSION}`;
const OFFLINE_URL = './offline.html';

/* Recursos mínimos para abrir la página aunque no haya conexión. */
const CORE = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest?v=1.3.0',
  './assets/css/styles.css?v=1.3.0',
  './assets/css/noscript.css',
  './assets/js/app.js?v=1.3.0',
  './assets/fonts/playfair-normal-var.woff2',
  './assets/fonts/playfair-italic-var.woff2',
  './assets/fonts/dm-sans-var.woff2',
  './assets/fonts/dm-mono-400.woff2',
  './assets/fonts/dm-mono-500.woff2',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
  './favicon.ico',
  './img/foto1-480.webp',
  './img/foto1-480.jpg',
  './img/foto1-959.webp',
  './img/foto1-959.jpg',
  './img/silueta-256.webp',
  './img/silueta-256.jpg',
  './img/silueta-512.webp',
  './img/silueta-512.jpg'
];

/* Imágenes de la galería: se descargan en segundo plano tras la primera visita. */
const EXTRA_IMAGES = [
  './img/foto2-480.webp',
  './img/foto2-960.webp',
  './img/foto3-480.webp',
  './img/foto3-800.webp',
  './img/foto3-1200.webp',
  './img/foto4-480.webp',
  './img/foto4-960.webp',
  './img/foto5-480.webp',
  './img/foto5-960.webp',
  './img/foto6-480.webp',
  './img/foto6-960.webp',
  './img/foto7-480.webp',
  './img/foto7-960.webp',
  './img/foto7-1440.webp'
];

/* ---------- Instalación ---------- */
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(STATIC_CACHE);
    await Promise.all(CORE.map((url) =>
      cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
    ));
  })());
});

/* ---------- Activación ---------- */
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith('cf-static-') && key !== STATIC_CACHE)
      .map((key) => caches.delete(key)));

    if (self.registration.navigationPreload) {
      await self.registration.navigationPreload.enable().catch(() => null);
    }

    await self.clients.claim();
  })());
});

/* ---------- Utilidades ---------- */
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))
  ]);
}

async function cacheImageList() {
  if (self.navigator && self.navigator.onLine === false) return;
  const cache = await caches.open(STATIC_CACHE);
  await Promise.all(EXTRA_IMAGES.map((url) =>
    cache.match(url).then((hit) => hit || cache.add(new Request(url, { cache: 'reload' })).catch(() => null))
  ));

  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  clients.forEach((client) => client.postMessage({ type: 'OFFLINE_READY' }));
}

const TRANSPARENT_IMAGE = new Response(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" viewBox="0 0 1 1"></svg>',
  { headers: { 'Content-Type': 'image/svg+xml' } }
);

/* ---------- Fetch ---------- */
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* El archivo de versión siempre debe venir de la red. */
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  /* Navegación: red primero, caché como respaldo. */
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const preload = event.preloadResponse
          ? await withTimeout(event.preloadResponse, 1800).catch(() => null)
          : null;
        const response = preload || await withTimeout(fetch(request), 1800);
        if (response && response.ok) {
          const cache = await caches.open(STATIC_CACHE);
          cache.put('./index.html', response.clone()).catch(() => null);
        }
        return response;
      } catch (error) {
        const cache = await caches.open(STATIC_CACHE);
        return (await cache.match('./index.html')) ||
          (await cache.match('./')) ||
          (await cache.match(OFFLINE_URL)) ||
          new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  /* Imágenes y archivos estáticos: caché primero, red después. */
  event.respondWith((async () => {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => null);
      }
      return response;
    } catch (error) {
      if (request.destination === 'image') return TRANSPARENT_IMAGE;
      return new Response('', { status: 504, statusText: 'Sin conexión' });
    }
  })());
});

/* ---------- Mensajes desde la página ---------- */
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (data.type === 'CACHE_IMAGES') {
    event.waitUntil(cacheImageList());
  }
});
