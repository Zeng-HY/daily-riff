/* keeps the page usable without a connection; a new version replaces the old one */
const C = 'daily-riff-29673a559f', FILES = ['./', 'app.webmanifest', 'icon-180.png', 'icon-512.png', 'vendor/alphaTab.min.js', 'book-24c2c38390.bin'];
/* the recordings are big and hardly ever change: they stay when the page is updated */
const B = 'daily-riff-sound-b2921dd5b6.bin', BIG = 'sound-b2921dd5b6.bin';
self.addEventListener('install', e => e.waitUntil(Promise.all([caches.open(C).then(c => c.addAll(FILES)), caches.open(B).then(c => c.match(BIG).then(r => r || c.add(BIG)))]).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('daily-riff-') && x !== C && x !== B).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\/(connect|progress)$/.test(u.pathname)) return; const page = e.request.mode === 'navigate'; e.respondWith(page ? fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put('./', k)); } return r; }).catch(() => caches.match('./')) : caches.match(e.request).then(r => r || fetch(e.request))); });
