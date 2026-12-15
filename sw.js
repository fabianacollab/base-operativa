// Base · service worker: guarda los archivos de la página para que abra al instante y funcione como app.
// Los datos (Supabase) nunca se guardan acá: siempre van en vivo.
const CACHE = 'base-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const propio = u.origin === self.location.origin;
  const libreria = u.hostname === 'cdn.jsdelivr.net' || u.hostname === 'fonts.gstatic.com' || u.hostname === 'fonts.googleapis.com';
  if (!propio && !libreria) return; // Supabase y todo lo demás: directo a internet
  if (propio && /portal\.html/.test(u.pathname)) return; // el portal del cliente queda aparte
  // Página: primero internet (para ver siempre lo último); sin conexión, la copia guardada
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then((res) => { const c = res.clone(); caches.open(CACHE).then((k) => k.put('./', c)); return res; }).catch(() => caches.match('./')));
    return;
  }
  // Archivos con versión (?v=), librerías y fuentes: la copia guardada al instante, y se actualiza por detrás
  e.respondWith(caches.open(CACHE).then((k) => k.match(r).then((hit) => {
    const red = fetch(r).then((res) => { if (res.ok || res.type === 'opaque') k.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || red;
  })));
});
