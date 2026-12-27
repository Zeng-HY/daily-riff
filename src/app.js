/* The coach: today's workout, the player, and your own riffs. */
(function () {
'use strict';
const RC = globalThis.RC, $ = id => document.getElementById(id), KEY = 'daily-riff';
const h = (tag, a, ...kids) => { const e = document.createElement(tag); for (const k in a || {}) { if (k === 'on') for (const v in a.on) e.addEventListener(v, a.on[v]); else if (k === 'class') e.className = a[k]; else if (a[k] !== false && a[k] !== null && a[k] !== undefined) e.setAttribute(k, a[k] === true ? '' : a[k]); } e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e; };

/* ---------- what is remembered on this device ---------- */
const fresh = () => ({ v: 1, done: {}, bpm: {}, level: 1, mins: 12, tune: 0, mine: [], main: null, chunk: {}, round: 1, seen: false });
let st = fresh(); try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* start fresh */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode: works, forgets later */ } };
const save = () => { st.at = Date.now(); keep(); push(); };
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
const own = () => st.mine.forEach(p => { RC.pieces[p.id] = RC.compile(p); }); own();
/* opened from the PC at home, the PC keeps the progress too: Safari forgets a page nobody opened for a week */
let linked = false;
const push = () => { if (linked) fetch('progress', { method: 'PUT', body: JSON.stringify(st) }).catch(() => {}); };
async function pull() {
  if (location.protocol !== 'http:') return;
  try {
    const r = await fetch('progress', { cache: 'no-store' }); if (!r.ok) return; const d = await r.json(); linked = true;
    if ((d.at || 0) <= (st.at || 0)) return st.at && push();
    st = Object.assign(fresh(), d); keep(); own(); P.setTune(st.tune); if (!$('home').hidden) home(); else if (!$('riffs').hidden) riffs();
  } catch (e) { /* the PC is off: this device still has its own copy */ }
}

const P = new RC.Player(); P.setTune(st.tune);
const neck = new RC.Neck($('neck'), { left: 62, right: 22 }), tab = new RC.Tab($('tab'), pickBar), map = new RC.Neck($('map'), { left: 92, right: 0, foot: 3 });
let sel = null, run = null, piece = null, wait = null, dirty = true, busyTill = 0, lock = null;

function show(page) { for (const id of ['home', 'play', 'riffs']) $(id).hidden = id !== page; scrollTo(0, 0); }
const paint = style => { document.body.dataset.style = style; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(document.body).getPropertyValue('--body').trim(); };
async function awake(on) { try { if (on && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); else if (!on && lock) { await lock.release(); lock = null; } } catch (e) { lock = null; } }
const seg = (box, val, set) => { [...box.querySelectorAll('button')].forEach(b => { const on = +b.value === val; b.setAttribute('aria-checked', on); b.onclick = () => set(+b.value); }); };

/* ---------- home: today on top, eight weeks on a neck below ---------- */
const nextUp = () => { for (let w = 0; w < 8; w++) for (let d = 0; d < 5; d++) if (!st.done[w + '.' + d]) return { w, d }; return null; };
function home(keep) {
  if (!keep) sel = null; show('home'); const nx = nextUp(), over = !nx && !sel; sel = sel || nx || { w: 7, d: 4 };
  const W = RC.weeks[sel.w], dare = sel.d === 5; paint(RC.pieces[W.riff].style);
  seg($('mins'), st.mins, v => { st.mins = v; save(); home(true); }); seg($('tune'), st.tune, v => { st.tune = v; P.setTune(v); save(); home(true); });
  $('when').textContent = over ? 'Round ' + st.round : `Week ${sel.w + 1}, ${W.name.toLowerCase()}`;
  $('mins').hidden = dare || over; const list = $('set'); list.replaceChildren(); list.hidden = dare || over; const key = sel.w + '.' + sel.d, go = $('go');
  if (over) { $('what').textContent = 'Eight weeks done'; $('focus').textContent = ''; $('note').textContent = 'Go round again. Your speeds stay where they are, so everything starts faster this time.'; go.textContent = 'Start round ' + (st.round + 1); go.onclick = () => { st.round++; st.done = {}; save(); home(); }; }
  else if (dare) { $('what').textContent = RC.dayTitle[5]; $('focus').textContent = ''; $('note').textContent = W.dare; go.textContent = st.done[key] ? 'Undo' : 'I did it'; go.onclick = () => { if (st.done[key]) delete st.done[key]; else st.done[key] = today(); save(); home(true); }; }
  else {
    const plan = RC.build(sel.w, sel.d, st.mins, st), secs = b => b.sets.reduce((s, x) => s + x.secs, 0), main = plan.blocks.filter(b => b.rate).sort((a, b) => secs(b) - secs(a))[0];
    $('what').textContent = RC.dayTitle[sel.d]; $('focus').textContent = sel.d === 4 ? '' : RC.pieces[main.id].title; $('note').textContent = sel.d === 4 ? W.show : main.note;
    plan.blocks.forEach(b => { const p = RC.pieces[b.id]; list.append(h('li', {}, h('button', { type: 'button', on: { click: () => free(b.id) } }, h('span', { class: 't' }, p.title), h('span', { class: 'l' }, b.label === 'Riff of the week' ? `${b.label}, ${RC.styleName[p.style]}` : b.label), h('span', { class: 'm' }, `${Math.max(1, Math.round(secs(b) / 60))} min`)))); });
    go.textContent = st.done[key] ? 'Play it again' : 'Start'; go.onclick = () => begin(sel.w, sel.d);
  }
  drawMap();
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function drawMap() {
  map.o.left = innerWidth < 700 ? 58 : 92; map.range(0, 7, 0); if (!map.size()) return; map.draw(null, .1); const box = $('dots'), nx = nextUp(); box.replaceChildren();
  RC.days.forEach((d, i) => box.append(h('span', { class: 'row', style: `top:${map.Y(5 - i)}px;width:${map.left - 18}px` }, d)));
  RC.weeks.forEach((W, w) => { const a = map.X(w), b = map.X(w + 1);
    for (let d = 0; d < 6; d++) { const done = st.done[w + '.' + d], next = nx && nx.w === w && nx.d === d, on = sel.w === w && sel.d === d; box.append(h('button', { type: 'button', class: `dot f${d}${done ? ' done' : ''}${next ? ' next' : ''}`, 'aria-pressed': on, 'aria-label': `Week ${w + 1}, ${RC.days[d]}${done ? ', done' : ''}`, style: `left:${(a + b) / 2}px;top:${map.Y(5 - d)}px;width:${b - a}px;height:${map.gap}px`, on: { click: () => { sel = { w, d }; home(true); } } }, h('i'))); }
    box.append(h('span', { class: 'wk' + (sel.w === w ? ' on' : ''), style: `left:${a}px;width:${b - a}px;top:${map.bot + 8}px` }, h('b', {}, String(w + 1)), h('em', {}, ' ' + W.name))); });
}

/* ---------- the player ---------- */
const title = p => p.kind === 'castles' ? `Castles step ${p.step}` : RC.styleName[p.style];
function enter(p) { show('play'); piece = p; paint(p.style === 'warm' ? (run ? RC.pieces[RC.weeks[run.w].riff].style : 'hendrix') : p.style); }
function put(o) {
  const n = piece.bars.length, near = n > 4 ? RC.compile(Object.assign({}, piece, { bars: piece.bars.slice(o.a, o.b + 1) })) : piece;   /* long songs: zoom to the part being practised */
  $('play').classList.toggle('four', n > 2); P.load(piece, o); neck.range(near.lo, near.hi, piece.hand); neck.show(P.tl, piece.kind === 'own'); tab.show(piece, o.a, o.b); dirty = true; controls(); }
function controls() {
  $('bpm').textContent = P.bpm; $('guide').setAttribute('aria-pressed', !!P.guideOn); $('band').setAttribute('aria-pressed', !!P.bandOn); const moving = P.on || (wait && wait.secs && !wait.frozen);
  $('pp').dataset.on = !!moving; $('pp').setAttribute('aria-label', moving ? 'Pause' : 'Play'); $('next').hidden = !run || !!wait; $('left').hidden = !run;   /* a card brings its own button */
  $('play').classList.toggle('still', !!wait && !wait.secs);
}
function head(sub) { $('pName').textContent = piece.title; $('pSet').textContent = sub; const pips = $('pips'); pips.replaceChildren(); if (run) blockNow().sets.forEach((_, i) => pips.append(h('i', { class: i < run.s ? 'was' : i === run.s ? 'is' : '' }))); }
const blockNow = () => run.plan.blocks[run.b], setNow = () => blockNow().sets[run.s];

function begin(w, d) {
  P.unlock(); awake(true); run = { w, d, plan: RC.build(w, d, st.mins, st), b: 0, s: 0, k: 1 };
  if (!st.seen) { st.seen = true; save(); prep(); return card({ title: 'How to read the neck', note: 'The number on a dot is the finger: 1 index, 2 middle, 3 ring, 4 little, T thumb. When the ring closes on the dot, play it. The pick on the right shows which way to strum.', acts: [['Got it', block]] }); }
  block();
}
function block() { run.s = 0; run.k = 1; prep(); const B = blockNow(); card({ label: B.label, title: piece.title, note: B.note || piece.why, acts: [['Play', go]], secs: run.b ? 12 : 20 }); }
function prep() { const B = blockNow(), S = setNow(); enter(RC.pieces[B.id]); head(S.text); put(Object.assign({}, S, { bpm: Math.round(S.bpm * run.k) })); }   /* title first: it decides the height left for the tab */
function go() { P.unlock(); uncard(); P.play(); controls(); }
P.ended = () => {
  busyTill = performance.now() + 1500; if (!run) return controls(); const B = blockNow(); run.s++;
  if (run.s < B.sets.length) { prep(); card({ label: `Set ${run.s + 1} of ${B.sets.length}`, title: setNow().text, note: `${P.bpm} beats a minute`, acts: [['Play', go]], secs: 5 }); }
  else if (B.rate) { run.s--; card({ label: piece.title, title: 'How did that feel?', acts: [['Struggled', () => felt('hard')], ['Fine', () => felt('ok')], ['Easy', () => felt('easy')]], secs: 15, late: nextBlock, even: true }); }
  else nextBlock();
};
function felt(f) {
  const p = piece, was = (st.chunk[p.id] || 0); if (run.k !== 1) st.bpm = Object.assign({}, st.bpm, { [p.id]: Math.round(RC.workBpm(p, st) * run.k) }); const r = RC.rate(p, f, st); save();
  const more = (st.chunk[p.id] || 0) > was; card({ title: more ? 'Next time: the next bars' : r.full ? 'That is full speed' : `Next time: ${r.to} beats a minute`, note: f === 'hard' ? 'Slower is how it gets clean.' : '', acts: [['Go on', nextBlock]], secs: 3 });
}
function nextBlock() { run.b++; if (run.b < run.plan.blocks.length) block(); else { run.b--; finish(); } }
function markDone() { st.done[run.w + '.' + run.d] = today(); save(); }
function finish() {
  P.stop(); markDone(); const d = run.d, w = run.w, nx = nextUp(); awake(false);
  card({ label: 'Done for today', title: nx ? `Next time: ${RC.dayTitle[nx.d].toLowerCase()}` : 'That was all eight weeks', note: d === 4 ? 'This week’s dare: ' + RC.weeks[w].dare : '', acts: [['Back to the plan', () => leave(true)]] });
}
function leave(done) { P.stop(); uncard(); awake(false); if (run && !done && run.b >= Math.ceil(run.plan.blocks.length / 2)) markDone(); const was = run; run = null; if (was) home(); else if (back === 'riffs') riffs(); else home(true); }

let back = 'home';
function free(id) { back = $('riffs').hidden ? 'home' : 'riffs'; run = null; P.unlock(); awake(true); const p = RC.pieces[id]; enter(p); head(p.why || title(p)); put({ a: 0, b: p.bars.length - 1, bpm: RC.workBpm(p, st), loops: 0, guide: true, band: false }); uncard(); }
function pickBar(i) {
  const n = piece.bars.length; let a = i, b = i; if (P.a === i && P.b === i) { a = 0; b = n - 1; } else if (P.a === P.b && Math.abs(P.a - i) === 1) { a = Math.min(P.a, i); b = Math.max(P.a, i); }
  const on = P.on, left = P.loops ? (P.loops - Math.max(0, P.round)) * P.loopSecs : 0, o = { a, b, bpm: P.bpm, guide: P.guideOn, band: P.bandOn, loops: left ? Math.max(2, Math.round(left / RC.loopSeconds(piece, a, b, P.bpm))) : 0 };
  put(o); if (on) P.play(); controls();
}
function toggle() {
  if (wait) { if (wait.secs) wait.frozen = !wait.frozen; else if (wait.acts.length === 1) wait.acts[0][1](); return controls(); }
  if (P.on) { if (P.loops) P.loops = Math.max(1, P.loops - Math.max(0, (P.where() || {}).round || 0)); P.stop(); busyTill = performance.now() + 1500; } else { P.unlock(); P.play(); } controls();
}
function speed(by) { const old = P.bpm; P.setBpm(P.bpm + by); if (run) run.k *= P.bpm / old; controls(); }

/* the paper card between sets; it moves on by itself so your hands can stay on the guitar */
function card(o) {
  wait = Object.assign({ acts: [], frozen: false, left: o.secs || 0 }, o); const c = $('card');
  c.replaceChildren(h('div', { class: 'say' }, o.label && h('p', { class: 'lab' }, o.label), h('h2', {}, o.title), o.note && h('p', { class: 'n' }, o.note)), h('div', { class: 'acts' }, o.acts.map(([t, fn], i) => h('button', { type: 'button', class: o.even ? 'even' : 'pri', on: { click: () => { P.unlock(); uncard(); fn(); } } }, t))), h('div', { class: 'fuse', id: 'fuse', hidden: !o.secs }));
  c.hidden = false; dirty = true; controls();
}
function uncard() { wait = null; $('card').hidden = true; dirty = true; controls(); }

let last = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.25, (t - last) / 1000); last = t; if ($('play').hidden) return;
  if (wait && wait.secs && !wait.frozen) { wait.left -= dt; const f = $('fuse'); if (f) f.style.transform = `scaleX(${Math.max(0, wait.left / wait.secs)})`; if (wait.left <= 0) { const w = wait; uncard(); (w.late || w.acts[0][1])(); } }
  const pos = P.where(); if (pos || dirty || neck.taps.length || performance.now() < busyTill) { neck.draw(pos, P.p ? P.spStep : .1); if (P.tl) tab.follow(P.tl, pos); dirty = false; }
  if (run) { let s = 0; run.plan.blocks.forEach((B, b) => B.sets.forEach((S, i) => { if (b > run.b || (b === run.b && i > run.s)) s += S.secs; else if (b === run.b && i === run.s) s += pos ? Math.max(0, S.secs - Math.max(0, pos.round) * P.loopSecs) : P.on || !wait ? S.secs : S.secs; })); const m = `${Math.max(1, Math.ceil(s / 60))} min left`; if ($('left').textContent !== m) $('left').textContent = m; }
}

/* ---------- riffs: everything in the plan, plus your own ---------- */
function riffs() {
  show('riffs'); paint('hendrix'); const box = $('lists'); box.replaceChildren();
  const group = (name, items) => items.length && box.append(h('section', {}, h('h2', {}, name), h('ul', {}, items)));
  const row = (p, extra) => h('li', {}, h('button', { type: 'button', class: 'open', on: { click: () => free(p.id) } }, h('span', { class: 't' }, p.title), h('span', { class: 'l' }, p.kind === 'castles' || p.kind === 'warm' ? p.why : RC.styleName[p.style]), h('span', { class: 'm' }, `${RC.workBpm(p, st)} of ${p.bpm[1]} bpm`)), extra);
  group('Yours', st.mine.map(m => { const p = RC.pieces[m.id]; let sure = false;
    return row(p, h('div', { class: 'own' }, h('button', { type: 'button', class: 'tg', 'aria-pressed': st.main === m.id, on: { click: () => { st.main = st.main === m.id ? null : m.id; save(); riffs(); } } }, 'In my daily workout'), h('button', { type: 'button', class: 'rm', on: { click: ev => { if (!sure) { sure = true; ev.target.textContent = 'Tap again to remove'; return; } st.mine = st.mine.filter(x => x.id !== m.id); if (st.main === m.id) st.main = null; delete RC.pieces[m.id]; save(); riffs(); } } }, 'Remove'))); }));
  group('Castles, step by step', RC.castles.map(id => row(RC.pieces[id]))); group('Riffs of the week', RC.riffs.map(id => row(RC.pieces[id]))); group('Warm-ups', RC.warm.map(id => row(RC.pieces[id])));
}
let info = null;
const say = (t, bad) => { $('msg').textContent = t; $('msg').classList.toggle('bad', !!bad); };
$('file').onchange = async ev => {
  const f = ev.target.files[0]; if (!f) return; info = null; $('more').hidden = true; say('Reading…');
  try { const [bytes, at] = await Promise.all([f.arrayBuffer(), RC.needAlpha()]); info = RC.readScore(new Uint8Array(bytes), at); info.title = info.title || f.name.replace(/\.[^.]+$/, ''); $('name').value = info.title; const T = $('track'); T.replaceChildren(...info.tracks.map(t => h('option', { value: t.i }, t.name))); $('trackBox').hidden = info.tracks.length < 2; T.onchange = span; span(); $('more').hidden = false; $('bpmBox').hidden = true; $('text').value = ''; say(''); }
  catch (e) { say(e.message, true); } ev.target.value = '';
};
function span() { const a = RC.firstBar(info.score, +$('track').value); $('from').max = $('to').max = info.bars; $('from').value = a + 1; $('to').value = Math.min(info.bars, a + 8); $('spanBox').hidden = false; }
$('text').oninput = () => { info = null; const on = !!$('text').value.trim(); $('more').hidden = !on; $('trackBox').hidden = $('spanBox').hidden = true; $('bpmBox').hidden = false; say(''); };
$('add').onsubmit = ev => {
  ev.preventDefault(); let p; try {
    if (info) { const a = Math.max(1, +$('from').value || 1), b = Math.min(info.bars, Math.max(a, +$('to').value || a)); p = RC.fromScore(info, +$('track').value, a - 1, b - 1, $('name').value.trim()); } else p = RC.fromText($('text').value, $('name').value.trim(), Math.max(40, Math.min(200, +$('bpmIn').value || 80)));
  } catch (e) { return say(e.message, true); }
  st.mine.push(p); RC.pieces[p.id] = RC.compile(p); if (!st.main) st.main = p.id; save(); $('add').reset(); $('more').hidden = true; info = null; say(''); riffs(); free(p.id);
};

/* ---------- buttons ---------- */
$('toRiffs').onclick = riffs; $('fromRiffs').onclick = () => home(true); $('close').onclick = () => leave(false); $('pp').onclick = toggle; $('slower').onclick = () => speed(-2); $('faster').onclick = () => speed(2);
$('guide').onclick = () => { P.setGuide(!P.guideOn); controls(); }; $('band').onclick = () => { P.setBand(!P.bandOn); controls(); };
$('next').onclick = () => { P.stop(); if (wait) { const w = wait; if (w.acts.length === 1) { uncard(); return w.acts[0][1](); } uncard(); return nextBlock(); } P.ended(); };
$('neck').addEventListener('pointerdown', e => { if (wait && wait.even) return; const q = neck.touch(e.clientX, e.clientY); if (!q) return; e.preventDefault(); if (P.on) return; P.tap(q.s, q.f); neck.tapped(q.s, q.f, st.tune); controls(); });
addEventListener('keydown', e => { if ($('play').hidden || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); if (e.target.blur) e.target.blur(); toggle(); } else if (e.key === 'ArrowUp') speed(2); else if (e.key === 'ArrowDown') speed(-2); else if (e.key === 'Escape') leave(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (P.on) toggle(); if (wait && wait.secs) { wait.frozen = true; controls(); } } else if (!$('play').hidden) awake(true); else pull(); });
const fit = new ResizeObserver(() => { if (!$('home').hidden && sel) drawMap(); if (!$('play').hidden) { tab.render(); dirty = true; } }); fit.observe(document.body); fit.observe($('tab'));
document.fonts && document.fonts.ready.then(() => { map.board = neck.board = null; if (!$('home').hidden) drawMap(); dirty = true; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
RC.app = { P, get st() { return st; }, home, free, begin, state: () => ({ run, wait, on: P.on, piece: piece && piece.id }) };
home(); pull(); requestAnimationFrame(frame);
})();
