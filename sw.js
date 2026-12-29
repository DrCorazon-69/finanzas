// Guarda una copia de la app para que abra sin internet
const CACHE = 'finanzas-1.1.3';
const ARCHIVOS = ['./', './index.html', './app.js?v=1.1.3', './logica.js?v=1.1.3', './datos.js?v=1.1.3', './manifest.webmanifest', './pdf.min.js?v=6.2.108', './pdf.worker.min.js?v=6.2.108', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
    fetch(e.request, { cache: 'no-cache' })
      .then(r => {
        if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
