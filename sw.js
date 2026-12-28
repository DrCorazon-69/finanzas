// Guarda una copia de la app para que abra sin internet
const CACHE = 'finanzas-0.1';
const ARCHIVOS = ['./', './index.html', './app.js', './manifest.webmanifest', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(n => Promise.all(n.filter(x => x.startsWith('finanzas-') && x !== CACHE).map(x => caches.delete(x))))
      .then(() => self.clients.claim())
  );
});

// Primero internet; si no hay, usa la copia guardada
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(r => {
        if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
