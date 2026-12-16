// Service worker: permite abrir y usar el formulario sin conexión.
const VERSION = 'sensib-v21';
const TILES = 'sensib-tiles';
const MAX_TILES = 1000;

const SHELL = [
  './',
  './index.html',
  './config.js',
  './catalogos.json',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './logo_sngr.png',
  './img/logo-android.png',
  './img/logo-ios.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&display=swap'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // Cada archivo por separado: si uno falla, los demás igual se guardan.
    await Promise.all(SHELL.map(url => cache.add(url).catch(() => {})));
    // Recursos externos: se guardan aunque sean "opacos" (sin CORS).
    await Promise.all(CDN.map(url =>
      fetch(url, { mode: 'no-cors' }).then(r => cache.put(url, r)).catch(() => {})
    ));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(nombres
      .filter(n => n !== VERSION && n !== TILES)
      .map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Archivos propios: primero la red (siempre la versión nueva); sin red, caché.
  if (url.origin === self.location.origin) {
    event.respondWith(redPrimero(req));
    return;
  }
  // Teselas de OpenStreetMap: se guardan las que se van viendo.
  if (url.hostname === 'tile.openstreetmap.org') {
    event.respondWith(cacheFirst(req, TILES, MAX_TILES));
    return;
  }
  // Leaflet, fuentes: caché primero.
  if (['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) {
    event.respondWith(cacheFirst(req, VERSION));
  }
  // Cualquier otra URL (Apps Script, JSONP) va directo a la red.
});

async function redPrimero(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (_) {
    const guardado = await cache.match(req, { ignoreSearch: true });
    return guardado || Response.error();
  }
}

async function cacheFirst(req, nombre, max) {
  const cache = await caches.open(nombre);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok || res.type === 'opaque') {
      cache.put(req, res.clone());
      if (max) {
        const keys = await cache.keys();
        if (keys.length > max) {
          await Promise.all(keys.slice(0, keys.length - max).map(k => cache.delete(k)));
        }
      }
    }
    return res;
  } catch (err) {
    return hit || Response.error();
  }
}
