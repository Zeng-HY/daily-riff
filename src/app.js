/* The coach: today's fifteen minutes, the player, and your own riffs. */
(function () {
'use strict';
const RC = globalThis.RC, $ = id => document.getElementById(id), KEY = 'daily-riff';
const h = (tag, a, ...kids) => { const e = document.createElement(tag); for (const k in a || {}) { if (k === 'on') for (const v in a.on) e.addEventListener(v, a.on[v]); else if (k === 'class') e.className = a[k]; else if (a[k] !== false && a[k] !== null && a[k] !== undefined) e.setAttribute(k, a[k] === true ? '' : a[k]); } e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e; };
const button = (text, cls, fn) => h('button', { type: 'button', class: cls, on: { click: fn } }, text);

/* ---------- what is remembered on this device ---------- */
let st = RC.fresh(); try { st = RC.upgrade(JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* start fresh */ }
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
    if ((d.at || 0) <= (st.at || 0)) return st.at && push(); if (run) return;       /* never swap the memory in the middle of a session */
    st = RC.upgrade(d); keep(); own(); P.setTune(st.tune); if (!$('home').hidden) home(); else if (!$('riffs').hidden) riffs();
  } catch (e) { /* the PC is off: this device still has its own copy */ }
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const P = new RC.Player(); P.setTune(st.tune); const take = new RC.Take(P); if (document.body.dataset.sound) RC.kit.open(document.body.dataset.sound);
const neck = new RC.Neck($('neck'), { left: 62, right: 22 }), tab = new RC.Tab($('tab'), pickBar), map = new RC.Neck($('map'), { left: 92, right: 0, foot: 3 });
/* run: a session in progress; piece: what is on the neck; wait: the card or question being shown; seen: bars looked at while playing from memory */
let run = null, piece = null, wait = null, hearing = '', back = 'home', dirty = true, busyTill = 0, lock = null; const seen = new Set();

function show(page) { for (const id of ['home', 'play', 'riffs']) $(id).hidden = id !== page; scrollTo(0, 0); }
const paint = style => { document.body.dataset.style = style; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(document.body).getPropertyValue('--body').trim(); };
async function awake(on) { try { if (on && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); else if (!on && lock) { await lock.release(); lock = null; } } catch (e) { lock = null; } }
const seg = (box, val, set) => { [...box.querySelectorAll('button')].forEach(b => { const on = +b.value === val; b.setAttribute('aria-checked', on); b.onclick = () => set(+b.value); }); };

/* how far a riff has come: three dots for the three clean days, then bars learned or speed reached */
function meter(p) {
  const L = st.log[p.id] || { known: 0, run: [] }, n = p.bars.length, got = L.passed ? 3 : L.run.length;
  return h('span', { class: 'm' }, p.kind !== 'warm' && h('span', { class: 'tri', role: 'img', 'aria-label': `${got} of 3 clean days` }, [0, 1, 2].map(i => h('i', { class: i < got ? 'on' : '' }))), L.known && L.known < n ? `${L.known} of ${n} bars` : `${RC.workBpm(p, st)} of ${p.bpm[1]} bpm`);
}
const kind = p => p.kind === 'castles' ? `Castles, step ${p.step}` : RC.styleName[p.style];
const row = (p, line, extra) => h('li', {}, h('button', { type: 'button', class: 'open', on: { click: () => free(p.id) } }, h('span', { class: 't' }, p.title), h('span', { class: 'l' }, line), meter(p)), extra);

/* ---------- home: the two riffs in hand, today's rounds, and the road so far on a neck ---------- */
function home() {
  show('home'); const day = today(), hand = RC.hand(st).map(id => RC.pieces[id]), done = st.days[st.days.length - 1] === day; paint(hand[1].style);
  seg($('mins'), st.mins, v => { st.mins = v; save(); home(); }); seg($('tune'), st.tune, v => { st.tune = v; P.setTune(v); save(); home(); });
  $('when').textContent = done ? `Day ${st.days.length} is done. Next time:` : `Day ${st.days.length + 1}`; $('what').textContent = RC.headline(st);
  $('hand').replaceChildren(...hand.map(p => row(p, kind(p)))); $('go').textContent = done ? 'Go again' : 'Start'; $('go').onclick = begin;
  $('set').replaceChildren(...RC.outline(st, day).map(r => h('li', {}, h('span', { class: 't' }, r.name), h('span', { class: 'l' }, r.line.map(x => h('span', {}, x))), h('span', { class: 'm' }, `${Math.round(r.secs / 60)} min`))));
  drawMap();
}
function drawMap() {
  map.o.left = innerWidth < 700 ? 66 : 96; map.range(0, 12, 0); if (!map.size()) return; map.draw(null, .1);
  const box = $('dots'), hand = RC.hand(st), mine = st.mine.slice(-12).map(m => m.id), rows = [['Castles', RC.castles, 4], ['Riffs', RC.riffs, mine.length ? 2.5 : 1]]; if (mine.length) rows.push(['Yours', mine, 1]); box.replaceChildren();
  for (const [name, ids, s] of rows) {
    box.append(h('span', { class: 'row', style: `top:${map.Y(s)}px;width:${map.left - 18}px` }, name));
    ids.forEach((id, i) => { const p = RC.pieces[id], is = (st.log[id] || {}).passed ? 'done' : hand.includes(id) ? 'next' : '', a = map.X(i), b = map.X(i + 1);
      box.append(h('button', { type: 'button', class: 'dot ' + is, 'data-s': p.kind === 'castles' ? 'castles' : p.style, 'aria-label': `${p.title}${is === 'done' ? ', yours' : is ? ', in hand' : ''}`, style: `left:${(a + b) / 2}px;top:${map.Y(s)}px;width:${b - a}px;height:${map.gap * 1.45}px`, on: { click: () => free(id) } }, h('i', {}, is && String(i + 1)))); });
  }
}

/* ---------- the player ---------- */
function put(S) {
  const n = S.piece.bars.length, near = n > 4 ? RC.compile(Object.assign({}, S.piece, { bars: S.piece.bars.slice(S.a, S.b + 1) })) : S.piece;   /* long songs: zoom to the part being practised */
  let lo = near.lo, hi = near.hi; if (S.yours) for (let i = S.a; i <= S.b; i++) for (let t = 0; t < S.piece.bars[i].len; t++) for (const m of RC.palette(S, i, t) || []) { lo = Math.min(lo, m.f); hi = Math.max(hi, m.f); }
  show('play'); piece = RC.pieces[S.id]; seen.clear(); paint(piece.style === 'warm' ? RC.pieces[RC.hand(st)[1]].style : piece.style); $('play').classList.toggle('four', n > 2); head();
  P.load(S.piece, Object.assign({}, S, { guide: !!S.guide, band: !!S.band })); neck.range(lo, hi, piece.hand); neck.show(P.tl, piece.kind === 'own', S.cover ? seen : null); tab.show(S.piece, S.a, S.b, S.cover); tab.loose = S.yours === 'rhythm'; if (S.turns) tab.turn(S.turns[0]); dirty = true; controls();
}
/* the title first: it decides the height left for the tab */
function head() {
  const S = run && run.set, pips = $('pips'); $('pName').textContent = piece.title; $('pSet').textContent = S ? sub(S) : piece.why || RC.styleName[piece.style]; pips.replaceChildren(...(S && run.rows ? run.rows.map(r => h('i', { class: r.i < S.round ? 'was' : r.i === S.round ? 'is' : '' })) : []));
  $('play').classList.toggle('free', !run); $('left').hidden = !run; $('meter').replaceChildren(...(run ? [] : [meter(piece)]));
}
const roundOf = S => run.rows ? (run.rows.find(r => r.i === S.round) || { name: 'Make it yours' }).name : 'Your set';
const sub = S => S.hear ? 'Listen' : S.title === piece.title ? roundOf(S) : S.title;
function controls() {
  $('bpm').textContent = P.bpm; $('guide').setAttribute('aria-pressed', !!P.guideOn); $('band').setAttribute('aria-pressed', !!P.bandOn); const moving = P.on || (wait && wait.secs && !wait.frozen);
  $('pp').dataset.on = !!moving; $('pp').setAttribute('aria-label', moving ? 'Pause' : 'Play'); $('next').hidden = !run || !!wait; $('daily').hidden = !!run || !piece || piece.kind === 'warm' || RC.hand(st).includes(piece.id);
  $('play').classList.toggle('carded', !!wait && !wait.ask); $('play').classList.toggle('still', !!wait && (!wait.secs || !!wait.ask));                          /* a card or a question brings its own buttons */
}

/* a session: the plan hands over one set at a time and is told how it went */
function begin() {
  P.unlock(); awake(true); const day = today(); run = { it: RC.day(st, day), day, rows: RC.outline(st, day), spent: 0, set: null };
  run.all = run.rows.reduce((s, r) => s + r.secs, 0); run.set = run.it.next().value; put(run.set); if (st.seen) return ready(); st.seen = true; save();
  card({ title: 'How to read the neck', note: 'The number on a dot is the finger: 1 index, 2 middle, 3 ring, 4 little, T thumb. When the ring closes on the dot, play it. The pick on the right shows which way to strum.', acts: [['Got it', ready]] });
}
function playSet() { P.unlock(); awake(true); back = 'riffs'; run = { it: RC.show(st), spent: 0, set: null }; step(); }
function step(answer) {
  const was = run.set; if (was) run.spent += was.secs; const r = run.it.next(answer), S = run.set = r.done ? null : r.value; if (run.rows) save(); const on = () => { if (S) { put(S); ready(); } else finish(); };
  const L = was && st.log[was.id], n = L && L.run.length, told = was && { more: ['Clean. On to the next bars', ''], faster: [`Clean. Up to ${st.bpm[was.id]}`, ''], day: [`${n} of 3 clean days`, n === 2 ? 'One more like that and it is yours.' : 'No tab, first try, full speed.'], passed: [`${RC.pieces[was.id].title} is yours`, RC.dares[(RC.set(st).length - 1) % RC.dares.length]] }[was.said];
  if (told) card({ title: told[0], note: told[1], acts: [['Go on', on]], secs: was.said === 'passed' ? 20 : 4 }); else on();
}
function ready() {
  const S = run.set, first = run.round !== S.round; run.round = S.round; const same = S.title === piece.title, o = { label: !same && first && roundOf(S), title: same ? sub(S) : S.title, note: S.note, acts: [['Play', go]], secs: first ? 10 : 6 };      /* the riff's name is already on top of the page */
  if (S.take && take.can) { const rec = ['Record it', () => tape()], just = ['Just play', go]; Object.assign(o, { acts: st.mic ? [rec, just] : [just, rec], secs: st.mic === undefined ? 0 : 10, even: st.mic === undefined }); }
  card(o);
}
function go() { if (run.set.take) { st.mic = st.mic === undefined ? false : st.mic; take.drop(); } P.unlock(); uncard(); P.play(); controls(); }
async function tape() {
  P.unlock(); uncard(); const S = run.set, ok = await take.start(); if (!run || run.set !== S) return take.drop(); st.mic = ok; $('pSet').textContent = ok ? 'One take, recording' : 'No microphone, so just play'; run.first = 0; P.began = t => { run.first = t; }; P.play(); controls();
}
P.ended = async () => {
  busyTill = performance.now() + 1500; if (hearing) { hearing = ''; take.quiet(); return controls(); } if (!run) return controls();
  const S = run.set; neck.peek = null; tab.open(); dirty = true; if (S.take) { markDay(); S.taped = take.rec ? await take.stop(run.first) : false; if (!run || run.set !== S) return; } if (S.ask) ask(S); else step();
};
/* the question under the tab. Nobody has to answer: after a while the careful answer is taken */
function ask(S) {
  const bars = S.ask === 'broke' || S.ask === 'spot', looked = seen.size ? Math.min(...seen) : null, yes = v => () => answer(v), listen = [S.taped && ['Hear my take', 'tg', () => hear('mine')], S.ask === 'spot' && ['Hear the app', 'tg', () => hear('app')]].filter(Boolean);
  const text = { broke: 'Where did it break? Tap the bar.', spot: 'One spot for next time? Tap the bar.', five: 'Five clean in a row?', clean: 'Clean all the way?' }[S.ask], acts = bars ? [[S.ask === 'broke' ? 'Nowhere' : 'None', 'pri', yes(-1)]] : [['Not yet', 'line', yes(false)], ['Yes', 'pri', yes(true)]];
  wait = { ask: S.ask, secs: S.taped ? 0 : bars ? 20 : 12, left: S.taped ? 0 : bars ? 20 : 12, acts: [], late: yes(S.ask === 'broke' ? looked : S.ask === 'spot' ? -1 : false) };
  $('ask').replaceChildren(h('p', {}, text), ...listen.map(([t, c, fn]) => h('button', { type: 'button', class: c, 'data-hear': t === 'Hear my take' ? 'mine' : 'app', 'aria-pressed': false, on: { click: fn } }, t)), h('span', { class: 'gap' }), ...acts.map(([t, c, fn]) => button(t, c, fn)), h('div', { class: 'fuse', id: 'fuse', hidden: !wait.secs }));
  $('ask').hidden = false; tab.ask(bars, looked === null ? -1 : looked); controls();
}
function answer(v) { P.stop(); take.drop(); hearing = ''; wait = null; $('ask').hidden = true; tab.ask(false); controls(); step(v); }
/* my take and the app's, one after the other, with the tab running along */
function hear(who) {
  const S = run.set, same = hearing === who; P.stop(); take.quiet(); hearing = same ? '' : who; wait.secs = 0; $('fuse').hidden = true; document.querySelectorAll('#ask [data-hear]').forEach(b => b.setAttribute('aria-pressed', b.dataset.hear === hearing)); if (same) return;
  P.unlock(); P.load(S.piece, Object.assign({}, S, { bpm: P.bpm, guide: 1, band: 1 })); if (who === 'mine') { P.mute(); P.began = t => take.play(t); } P.play(false); controls();
}
function markDay() { if (run.rows && st.days[st.days.length - 1] !== run.day) { st.days.push(run.day); save(); } }
function finish() { P.stop(); awake(false); if (!run.rows) return card({ title: 'That was your set', acts: [['Again', playSet], ['Finish', leave]] }); markDay(); card({ title: 'Done for today', note: RC.tomorrow(st), acts: [['Finish', leave]] }); }
function leave() { P.stop(); take.drop(); hearing = ''; uncard(); $('ask').hidden = true; awake(false); if (run && run.rows && run.set && run.set.round >= 2) markDay(); run = null; piece = null; if (back === 'riffs') riffs(); else home(); back = 'home'; pull(); }

/* one riff on its own, round and round: for the sofa */
function free(id) { back = $('riffs').hidden ? 'home' : 'riffs'; run = null; P.unlock(); awake(true); const p = RC.pieces[id]; piece = p; uncard(); put({ id, piece: p, a: 0, b: p.bars.length - 1, bpm: RC.workBpm(p, st), loops: 0, guide: true, band: false }); }
function pickBar(i) {
  if (wait && (wait.ask === 'broke' || wait.ask === 'spot')) { if (i >= run.set.a && i <= run.set.b) answer(i); return; } if (wait) return;
  if (run) { if (run.set.cover && !seen.has(i)) { seen.add(i); tab.peek(i); dirty = true; } return; }           /* stuck: look at that bar, and only that one */
  const n = piece.bars.length; let a = i, b = i; if (P.a === i && P.b === i) { a = 0; b = n - 1; } else if (P.a === P.b && Math.abs(P.a - i) === 1) { a = Math.min(P.a, i); b = Math.max(P.a, i); }
  const on = P.on; put({ id: piece.id, piece, a, b, bpm: P.bpm, guide: P.guideOn, band: P.bandOn, loops: 0 }); if (on) P.play(); controls();
}
function toggle() {
  if (wait) { if (wait.ask) return; if (wait.secs) wait.frozen = !wait.frozen; else if (wait.acts.length === 1) wait.acts[0][1](); return controls(); }
  if (P.on && run && run.set.take) { P.stop(); take.drop(); return ready(); }                                   /* a take is all or nothing */
  if (P.on) { if (P.loops) P.loops = Math.max(1, P.loops - Math.max(0, (P.where() || {}).round || 0)); P.stop(); busyTill = performance.now() + 1500; } else { P.unlock(); P.play(); } controls();
}
/* a change of speed counts for this riff from now on, except when it is only for listening */
function speed(by) { const old = P.bpm; P.setBpm(P.bpm + by); if (run) { const S = run.set; S.bpm = P.bpm; if (!S.hear) { st.bpm[S.id] = Math.max(30, Math.min(piece.bpm[1] * 1.2, RC.workBpm(piece, st) * P.bpm / old)); save(); } } controls(); }

/* the paper card between sets; it moves on by itself so your hands can stay on the guitar */
function card(o) {
  wait = Object.assign({ acts: [], frozen: false, left: o.secs || 0 }, o);
  $('card').replaceChildren(h('div', { class: 'say' }, o.label && h('p', { class: 'lab' }, o.label), h('h2', {}, o.title), o.note && h('p', { class: 'n' }, o.note)), h('div', { class: 'acts' }, o.acts.map(([t, fn], i) => button(t, o.even || i ? 'even' : 'pri', () => { P.unlock(); uncard(); fn(); }))), h('div', { class: 'fuse', id: 'fuse', hidden: !o.secs }));
  $('ask').replaceChildren(); $('card').hidden = false; dirty = true; controls();
}
function uncard() { wait = null; $('card').hidden = true; $('card').replaceChildren(); dirty = true; controls(); }

let last = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.25, (t - last) / 1000); last = t; if ($('play').hidden) return;
  if (wait && wait.secs && !wait.frozen) { wait.left -= dt; const f = $('fuse'); if (f) f.style.transform = `scaleX(${Math.max(0, wait.left / wait.secs)})`; if (wait.left <= 0) { const w = wait; if (w.ask) return w.late(); uncard(); w.acts[0][1](); } }
  const pos = P.where(), S = run && run.set;
  if (pos || dirty || neck.taps.length || performance.now() < busyTill) { neck.draw(pos, P.p ? P.spStep : .1, S && S.yours ? offer(S, pos) : null); if (P.tl) tab.follow(P.tl, pos); dirty = false; }
  if (!S) return; if (S.turns) tab.turn(S.turns[pos && pos.round > 0 ? pos.round % 2 : 0]);
  if (S.ask === 'five' && !wait) { const s = `${S.title}, ${Math.min(S.loops, S.loops - P.loops + Math.max(0, pos ? pos.round : 0) + 1)} of ${S.loops}`; if ($('pSet').textContent !== s) $('pSet').textContent = s; }
  if (run.rows) { const now = pos && pos.round >= 0 ? Math.min(S.secs, (S.loops - P.loops + pos.round) * P.loopSecs) : 0, m = `${Math.max(1, Math.ceil((run.all - run.spent - now) / 60))} min left`; if ($('left').textContent !== m) $('left').textContent = m; } else $('left').textContent = '';
}
/* your turn: the notes on offer right now, or faintly the ones that are coming */
function offer(S, pos) {
  const L = P.tl, step = pos ? Math.max(0, pos.step) : 0; let k = L.starts.length - 1; while (k > 0 && L.starts[k] > step) k--; let bar = S.a + k, t = step - L.starts[k]; const now = RC.palette(S, bar, t);
  if (now) return { notes: now, soft: !!S.turns && (!pos || pos.round % 2 === 0), only: S.yours === 'rhythm' };
  for (let n = 0; n <= S.b - S.a; n++, bar = bar === S.b ? S.a : bar + 1) { const x = S.piece.bars[bar]; if (x.you !== undefined) return { notes: RC.palette(S, bar, x.you), soft: true }; } return null;
}

/* ---------- all riffs: your set, your songs, and everything on the road ---------- */
function riffs() {
  show('riffs'); paint('hendrix'); const box = $('lists'); box.replaceChildren(); const set = RC.set(st);
  const group = (name, items, act) => items.length && box.append(h('section', {}, h('h2', {}, name, act), h('ul', {}, items)));
  group('Your set', set.map(id => row(RC.pieces[id], kind(RC.pieces[id]))), button('Play my set', 'line', playSet));
  group('Your songs', st.mine.map(m => { let sure = false; return row(RC.pieces[m.id], RC.hand(st).includes(m.id) ? 'In your daily practice' : 'Added by you', button('Remove', 'rm', ev => { if (!sure) { sure = true; ev.target.textContent = 'Tap again to remove'; return; } st.mine = st.mine.filter(x => x.id !== m.id); delete st.log[m.id]; delete st.bpm[m.id]; delete RC.pieces[m.id]; save(); riffs(); })); }));
  const rest = ids => ids.filter(id => !set.includes(id)); group('Castles, step by step', rest(RC.castles).map(id => row(RC.pieces[id], RC.pieces[id].why))); group('Riffs', rest(RC.riffs).map(id => row(RC.pieces[id], kind(RC.pieces[id])))); group('Warm-ups', RC.warm.map(id => row(RC.pieces[id], RC.pieces[id].why)));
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
  st.mine.push(p); RC.pieces[p.id] = RC.compile(p); RC.choose(st, p.id); save(); $('add').reset(); $('more').hidden = true; info = null; say(''); riffs(); free(p.id);
};

/* ---------- buttons ---------- */
$('toRiffs').onclick = riffs; $('fromRiffs').onclick = home; $('close').onclick = leave; $('pp').onclick = toggle; $('slower').onclick = () => speed(-2); $('faster').onclick = () => speed(2);
$('guide').onclick = () => { P.setGuide(!P.guideOn); controls(); }; $('band').onclick = () => { P.setBand(!P.bandOn); controls(); }; $('next').onclick = () => { P.stop(); P.ended(); };
$('daily').onclick = () => { RC.choose(st, piece.id); save(); head(); controls(); };
$('neck').addEventListener('pointerdown', e => { const q = neck.touch(e.clientX, e.clientY); if (!q) return; e.preventDefault(); if (P.on) return; P.tap(q.s, q.f); neck.tapped(q.s, q.f, st.tune); controls(); });
addEventListener('keydown', e => { if ($('play').hidden || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); if (e.target.blur) e.target.blur(); toggle(); } else if (e.key === 'ArrowUp') speed(2); else if (e.key === 'ArrowDown') speed(-2); else if (e.key === 'Escape') leave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (P.on) { if (hearing) hear(hearing); else toggle(); } if (wait && wait.secs) { wait.frozen = true; controls(); } } else if (!$('play').hidden) { awake(true); if (wait && wait.ask) wait.frozen = false; } else pull(); });
const fit = new ResizeObserver(() => { if (!$('home').hidden) drawMap(); if (!$('play').hidden) { tab.render(); dirty = true; } }); fit.observe(document.body); fit.observe($('tab'));
document.fonts && document.fonts.ready.then(() => { map.board = neck.board = null; if (!$('home').hidden) drawMap(); dirty = true; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
RC.app = { P, take, get st() { return st; }, home, free, begin, step, answer, state: () => ({ run, wait, on: P.on, piece: piece && piece.id, seen: [...seen], hearing }) };
home(); pull(); requestAnimationFrame(frame);
})();
