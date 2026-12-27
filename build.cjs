/* Puts everything into dist/: one page, plus the recordings, the tab-file reader, icons and offline support. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const R = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), D = path.join(__dirname, 'dist');
fs.mkdirSync(path.join(D, 'vendor'), { recursive: true });
const font = f => fs.readFileSync(path.join(__dirname, 'vendor', f)).toString('base64');
const css = `@font-face{font-family:Jost;font-weight:400 700;font-display:swap;src:url(data:font/woff2;base64,${font('jost-latin.woff2')}) format("woff2")}\n@font-face{font-family:Accidentals;src:url(data:font/woff2;base64,${font('accidentals.woff2')}) format("woff2")}\n` + R('src/style.css') + '\n' + R('src/studio.css');
const hash = x => crypto.createHash('sha256').update(x).digest('hex').slice(0, 10), pack = fs.readFileSync(path.join(__dirname, 'src/sound.bin')), sound = `sound-${hash(pack)}.bin`;
const locked = path.join(__dirname, 'src/book.bin'), songs = fs.existsSync(locked) ? fs.readFileSync(locked) : null, book = songs ? `book-${hash(songs)}.bin` : '';      /* a player's own songs, locked: tools/book.cjs */
for (const f of fs.readdirSync(D)) if (/^(sound|book)-.*\.bin$/.test(f) && f !== sound && f !== book) fs.unlinkSync(path.join(D, f)); fs.writeFileSync(path.join(D, sound), pack); if (songs) fs.writeFileSync(path.join(D, book), songs);
const course=JSON.parse(R('src/stream/index.json'))
fs.cpSync(path.join(__dirname,'src/stream'),path.join(D,'stream'),{recursive:true})
const js = ['riffs', 'sound', 'score', 'ear-model', 'ear', 'neck', 'tab', 'importer', 'take', 'tuner', 'lessons', 'planner', 'grips', 'app', 'studio'].map(f => R(`src/${f}.js`)).join('\n'); if (/<\/script/i.test(js)) throw new Error('script would end early');
const html = R('src/index.html').replace('/*COURSE*/', course.name).replace('/*BYTES*/',course.size).replace('/*SOUND*/', sound).replace('/*BOOK*/', book).replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => js); fs.writeFileSync(path.join(D, 'index.html'), html);
for (const f of ['alphaTab.min.js', 'alphaTab.LICENSE', 'jost.OFL.txt']) fs.copyFileSync(path.join(__dirname, 'vendor', f), path.join(D, 'vendor', f));
fs.writeFileSync(path.join(D, '.nojekyll'), '');   // tells GitHub Pages to hand the files out as they are
const v = hash(html);
fs.writeFileSync(path.join(D, 'sw.js'), `/* keeps the page usable without a connection; a new version replaces the old one */
const C = 'daily-riff-${v}', FILES = ['./', 'app.webmanifest', 'icon-180.png', 'icon-512.png', 'vendor/alphaTab.min.js'${book && `, '${book}'`}];
/* the recordings are big and hardly ever change: they stay when the page is updated */
const B = 'daily-riff-${sound}', BIG = '${sound}';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('daily-riff-') && x !== C && x !== B).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\\/(connect|progress)$/.test(u.pathname)) return; if(u.pathname.endsWith('/'+BIG)){ e.respondWith(caches.open(B).then(async c=>{const r=await c.match(e.request);if(r)return r;const a=await fetch(e.request);if(a.ok)await c.put(e.request,a.clone()).catch(()=>{});return a}));return } const page = e.request.mode === 'navigate'; e.respondWith(page ? fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put('./', k)); } return r; }).catch(() => caches.match('./')) : caches.match(e.request).then(r => r || fetch(e.request))); });
`);
fs.writeFileSync(path.join(D, 'app.webmanifest'), JSON.stringify({ name: 'Daily Riff', short_name: 'Daily Riff', start_url: './', scope: './', display: 'standalone', background_color: '#6E1C2B', theme_color: '#6E1C2B', icons: [{ src: 'icon-180.png', sizes: '180x180', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }, null, 1));
console.log('built', Math.round(html.length / 1024) + ' KB page, version', v);
