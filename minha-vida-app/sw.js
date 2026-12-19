/* Minha Vida — service worker.
   Arquivos do app: rede primeiro (sempre a versão publicada mais nova), cópia em cache só quando estiver sem internet.
   Seus dados não passam por aqui: ficam no IndexedDB. */
const CACHE = 'minhavida-v1.7.3';
const ASSETS = ['./', './index.html', './styles.css', './js/parser.js', './js/core.js', './js/ai.js', './js/gcal.js', './js/views.js', './js/leituras.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './fonts/fraunces.woff2', './fonts/caveat.woff2'];
self.addEventListener('install', e => {
  self.skipWaiting(); // a versão nova assume logo, sem esperar o app ser fechado
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(u => fetch(u, { cache: 'reload' }).then(r => r.ok && c.put(u, r)).catch(() => { })))));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && !k.startsWith('mv-leituras')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const isFont = url.pathname.includes('/fonts/') || url.pathname.includes('/icons/');
  if (isFont) { e.respondWith(caches.match(req).then(h => h || fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; }))); return; }
  e.respondWith((async () => {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch(req, { cache: 'no-cache', signal: ctl.signal }); clearTimeout(t);
      if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './index.html' : req, cp)); }
      return r;
    } catch (err) {
      return (await caches.match(req.mode === 'navigate' ? './index.html' : req)) || (await caches.match(req, { ignoreSearch: true })) || Response.error();
    }
  })());
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });
