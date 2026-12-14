// Service worker: permite instalar la app y jugar local / contra la máquina sin conexión.
// Estrategia: red primero (siempre la versión nueva) y, si no hay red, lo último guardado.
const CACHE = 'tateti-v10';   // subir el número al publicar cambios grandes
const SHELL = ['/', 'style.css', 'config.js', 'util.js', 'game.js', 'catalog.js', 'i18n.js', 'audio.js', 'bg.js', 'sprites.js', 'stage.js', 'app.js', 'profile.js', 'chat.js', 'ads.js', 'aiworker.js', 'ai.js', 'favicon.svg', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // fuentes, anuncios, etc. van directo a la red
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('/') : Response.error())))
  );
});
