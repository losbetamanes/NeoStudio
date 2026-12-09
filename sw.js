/* NeoStudio — service worker
   Antes: guardaba index.html y nunca lo volvía a pedir, así que se veían versiones viejas.
   Ahora: siempre pide la versión nueva a internet; solo usa la copia guardada si no hay conexión.
   Si cambias este archivo, sube también el número de VERSION. */
const VERSION = 'neo-v7';
/* Todas las herramientas, para que cada app instalada abra aunque no haya internet. */
const BASICOS = ['./', './index.html', './calendar.html', './web.html', './links.html', './obras.html',
  './contratos.html', './stagesplot.html', './contenido.html', './songs.html', './grabadora.html',
  './neotune.html', './playlist.html', './wp.html', './MixMaster.html', './neo-ia.js', './neo-respaldo.js', './neo-nube.js', './neo-sync.js', './pads.html', './neo-ritmos.js',
  './campana1.wav', './campana2.wav'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(BASICOS.map(u => c.add(u).catch(() => {})))).catch(() => {}));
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
