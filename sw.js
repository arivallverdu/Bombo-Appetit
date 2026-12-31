// Bombo Appétit: guarda la app en el teléfono para usarla sin conexión.
const V = 'ba-4b2672e9b6';
const CORE = ['./', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  // Si falta algún archivo en el servidor, se guarda el resto igualmente
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('ba-') && k !== V && k !== 'ba-ocr').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// La página: primero la red (para tener siempre la última versión); si no hay red o tarda, la copia guardada
function page(req) {
  return new Promise(res => {
    let done = false;
    const fallback = () => caches.match('./index.html').then(m => m || caches.match('./'));
    const t = setTimeout(() => fallback().then(m => { if (m && !done) { done = true; res(m); } }), 3500);
    fetch(req).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put('./index.html', cp)); }
      if (!done) { done = true; clearTimeout(t); res(r); }
    }).catch(() => fallback().then(m => { if (!done) { done = true; clearTimeout(t); res(m || Response.error()); } }));
  });
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(m => m || fetch(req).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(req, cp)); }
      return r;
    })));
    return;
  }
  // El lector de etiquetas (Tesseract) y sus idiomas: se guardan la primera vez que se usan
  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'tessdata.projectnaptha.com') {
    e.respondWith(caches.open('ba-ocr').then(c => c.match(req).then(m => m || fetch(req).then(r => {
      if (r.ok || r.type === 'opaque') c.put(req, r.clone());
      return r;
    }))));
  }
});
