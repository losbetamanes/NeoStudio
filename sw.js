/* NeoStudio — service worker
   Antes: guardaba index.html y nunca lo volvía a pedir, así que se veían versiones viejas.
   Ahora: siempre pide la versión nueva a internet; solo usa la copia guardada si no hay conexión.
   Si cambias este archivo, sube también el número de VERSION. */
const VERSION = 'neo-v3';
const BASICOS = ['./', './index.html', './calendar.html', './manifest.json', './icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASICOS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  /* Solo archivos propios y de lectura. Supabase, la IA y las librerías externas pasan directo. */
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copia = res.clone();
          caches.open(VERSION).then(c => c.put(req, copia)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
