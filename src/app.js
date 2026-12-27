/* The coach: today's six steps, the player, the tuner's page, and your own songs. */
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

const P = new RC.Player(); P.setTune(st.tune); const take = new RC.Take(P), ear = new RC.Ear(P); RC.ensureKit=()=>{if(document.body.dataset.sound&&!RC.kit.sets&&!RC.kit.opening)RC.kit.open(document.body.dataset.sound)};
const personalStart=location.hash.startsWith('#room=')||location.hash.startsWith('#studio')||document.getElementById('myCourse')||(!location.hash&&(st.book||(()=>{try{return localStorage.getItem('daily-riff:studio:access')||localStorage.getItem('daily-riff:studio:book')}catch{return false}})()));
if(!personalStart)RC.ensureKit();
const neck = new RC.Neck($('neck'), { left: 62, right: 22 }), tab = new RC.Tab($('tab'), pickBar), map = new RC.Neck($('map'), { left: 92, right: 0, foot: 3 });
const tuner = new RC.Tuner(P, $('pegs'));
/* run: a session in progress; piece: what is on the neck; wait: the card or question being shown; seen: bars looked at while playing from memory */
let run = null, piece = null, wait = null, hearing = '', back = 'home', dirty = true, busyTill = 0, lock = null; const seen = new Set();

function show(page) { if(page==='play'||page==='riffs')RC.ensureKit(); if (page !== 'riffs') $('original').pause(); for (const id of ['home', 'play', 'tuner', 'riffs', 'heard']) $(id).hidden = id !== page; scrollTo(0, 0); }
const paint = style => { document.body.dataset.style = style; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(document.body).getPropertyValue('--body').trim(); };
async function awake(on) { try { if (on && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); else if (!on && lock) { await lock.release(); lock = null; } } catch (e) { lock = null; } }
const seg = (box, val, set) => { [...box.querySelectorAll('button')].forEach(b => { const on = +b.value === val; b.setAttribute('aria-checked', on); b.onclick = () => set(+b.value); }); };
const small = s => s[0].toLowerCase() + s.slice(1), minutes = s => { const m = Math.max(.5, Math.round(s / 30) / 2); return `${Math.floor(m) || ''}${m % 1 ? '½' : ''} min`; };

/* how far a riff has come: three dots for the three clean days, then bars learned or speed reached */
function meter(p) {
  const L = st.log[p.id] || { known: 0, run: [] }, n = p.bars.length, got = L.passed ? 3 : L.run.length;
  return h('span', { class: 'm' }, p.kind !== 'warm' && h('span', { class: 'tri', role: 'img', 'aria-label': `${got} of 3 clean days` }, [0, 1, 2].map(i => h('i', { class: i < got ? 'on' : '' }))), L.known && L.known < n ? `${L.known} of ${n} bars` : `${RC.workBpm(p, st)} of ${p.bpm[1]} bpm`);
}
const kind = p => p.kind === 'castles' ? `Castles, step ${p.step}` : p.kind === 'own' ? 'Your song' : p.kind === 'chords' ? p.like || `${RC.styleName[p.style]} chords` : RC.styleName[p.style];
const row = (p, line, extra) => h('li', {}, h('button', { type: 'button', class: 'open', on: { click: () => free(p.id) } }, h('span', { class: 't' }, p.title), h('span', { class: 'l' }, line), meter(p)), extra);

/* ---------- home: the song and the chords in hand, today's six steps, and the road so far on a neck ---------- */
function home() {
  show('home'); const day = today(), hand = RC.hand(st).map(id => RC.pieces[id]), done = st.days[st.days.length - 1] === day; paint(hand[0].style);
  seg($('mins'), st.mins, v => { st.mins = v; save(); home(); });
  const H = RC.heard(st, day); $('toHeard').hidden = !H.days.length; $('when').textContent = done ? `Day ${st.days.length} is done${H.today && H.today[1] > 9 ? `, ${pct(H.today[0] / H.today[1])} right` : ''}. Next time:` : `Day ${st.days.length + 1}`; $('what').textContent = RC.headline(st);
  $('hand').replaceChildren(...hand.map(p => row(p, kind(p)))); $('go').textContent = done ? 'Go again' : 'Start'; $('go').onclick = () => begin(0);
  $('set').replaceChildren(...RC.outline(st, day).map((r, i) => h('li', {}, h('button', { type: 'button', class: 'open', on: { click: () => begin(i) } }, h('b', { class: 'num' }, String(i + 1)), h('span', { class: 't' }, r.name), h('span', { class: 'l' }, r.line.map(x => h('span', {}, x))), h('span', { class: 'm' }, minutes(r.secs))))));
  drawMap();
}
function drawMap() {
  map.o.left = innerWidth < 700 ? 66 : 96; map.range(0, 12, 0); if (!map.size()) return; map.draw(null, .1);
  const box = $('dots'), hand = RC.hand(st), mine = st.mine.slice(-12).map(m => m.id), rows = [['Castles', RC.castles], ['Riffs', RC.riffs], ['Songs', RC.songs]], at = mine.length ? [4.6, 3.2, 1.8, .4] : [4.2, 2.5, .8]; if (mine.length) rows.push(['Yours', mine]); box.replaceChildren();
  rows.forEach(([name, ids], r) => {
    box.append(h('span', { class: 'row', style: `top:${map.Y(at[r])}px;width:${map.left - 18}px` }, name));
    ids.forEach((id, i) => { const p = RC.pieces[id], is = (st.log[id] || {}).passed ? 'done' : hand.includes(id) ? 'next' : '', a = map.X(i), b = map.X(i + 1);
      box.append(h('button', { type: 'button', class: 'dot ' + is, 'data-s': p.kind === 'castles' ? 'castles' : p.style, 'aria-label': `${p.title}${is === 'done' ? ', yours' : is ? ', in hand' : ''}`, style: `left:${(a + b) / 2}px;top:${map.Y(at[r])}px;width:${b - a}px;height:${map.gap * 1.35}px`, on: { click: () => free(id) } }, h('i', {}, is && String(i + 1)))); });
  });
}

/* ---------- listening: right notes light up, missed ones are remembered ---------- */
const E = () => RC.ears(st), pct = v => Math.round(100 * v) + '%'; let score = null, shift = 0, refused = false, busy = false, turnNow = -1; const due = new Map();      /* due: notes announced to the ear and not answered yet */
const judged = S => !S || !(S.hear || S.yours || S.easy);
/* opens the microphone if the player wants it. After a no, the browser is not asked again until the player taps the button */
async function hark(again) {
  if (ear.on) return true; if (!ear.can || !E().on || (refused && !again)) return false; busy = true; const ok = await ear.start(E().lag, E().cents); busy = false; refused = !ok; controls(); return ok;
}
/* who plays and who listens in what comes next; more: the same set goes on after a pause */
function arm(more) {
  const S = run && run.set; due.clear(); ear.clear(); turnNow = -1; P.setLow(!(ear.on && judged(S))); if (!more) close(); if (!(ear.on && judged(S))) { score = null; neck.ear = false; P.only = 0; return; }
  if (more && score) { shift += 1000; P.only = 0; P.setGuide(false); } else { score = new RC.Score(P.tl); shift = 0; if (P.loops === 1) P.setGuide(false); P.only = P.guideOn ? P.on ? P.round + 1 : 1 : 0; if (S && S.ask === 'broke') score.upto = S.loops; }      /* the app plays it once, then it is yours. From memory, the first few times are the ones that count */
  neck.ear = true;
}
/* a note is coming: tell the ear what to expect, and what else is sounding around it */
P.heed = (e, t, round) => {
  const k = score && ear.on ? score.place.get(e.i) : undefined, r = round + shift; if (k === undefined) return;
  const x = RC.expect(score.ev, k, round, (r, s) => P.at(r, s), (s, f) => P.rig.pitch(s, f)); if (x.w < .04 || RC.deaf(st, piece.id, e.key)) return verdict(r, e, { say: 'skip' });      /* too fast to tell apart, or not to be judged */
  const id = r * 1000 + e.i; due.set(id, { e, r, own: x.own, end: P.at(round, e.step + e.len), lit: new Set() }); ear.due({ id, t, p: x.own.map(o => o.p), w: x.w, near: x.near, again: x.again, slid: x.slid });
};
ear.says = v => {
  const q = due.get(v.id); if (!q || !score) return; const { e, r, own, lit } = q, light = i => { if (!lit.has(i)) { lit.add(i); own[i].n.forEach(n => neck.light(n, Math.max(0, q.end - P.now()), (r - shift) + '.' + e.i)); } };
  if (v.lit !== undefined) return light(v.lit); due.delete(v.id); if (v.say === 'right') v.hit.forEach((h, i) => h && light(i));
  if (v.got !== undefined || v.bad !== undefined) { const o = own[v.bad || 0]; v.note = o.n[0]; v.p = o.p[0]; if (v.bad !== undefined) v.which = o.n.map(n => e.notes.indexOf(n)); } verdict(r, e, v);
};
function verdict(r, e, v) {
  score.tell(r, e.i, v); const ok = v.say === 'right', now = P.where(); if (ok || v.say === 'wrong' || v.say === 'half' || v.say === 'silent') if (!ok || !P.on || (now && now.round === r - shift)) tab.tell(e.at, ok, v.which);
  if (score.tuned && P.on && score.tuned === (st.tune ? 1 : -1)) retune(score.tuned);
}
/* everything sounds a half step off: that is the tuning, not the player */
function retune(by) {
  const S = run && run.set, on = () => { if (S) ready(); else controls(); }; score = null; halt(); card({ title: `Your guitar sounds a half step ${by < 0 ? 'lower' : 'higher'}`, note: by < 0 ? 'Is it tuned down to E♭? Then I will listen for that.' : 'Is it in standard tuning? Then I will listen for that.', even: true, acts: [[by < 0 ? 'Yes, E♭' : 'Yes, E', () => { st.tune = by < 0 ? -1 : 0; P.setTune(st.tune); save(); if (S) put(S); else P.prep(); on(); }], ['No', on]] });
}
/* a set is over: keep what was heard, unless it was too little to go by */
function close() { const s = score; if (!s || s.kept) return; s.kept = true; E().lag = ear.lag; E().cents = ear.off; if (!s.sure || s.tuned) return; const day = today(); for (const [key, ok] of s.log) RC.learn(st, day, piece.id, key, ok); RC.notice(st, day); save(); }

/* ---------- the player ---------- */
function put(S) {
  S.piece = RC.round(S.piece, S.a, S.b); const n = S.piece.bars.length, part = !!run && n > 2, near = n > 4 ? RC.compile(Object.assign({}, S.piece, { bars: S.piece.bars.slice(S.a, S.b + 1) })) : S.piece;   /* long songs: zoom to the part being practised */
  let lo = near.lo, hi = near.hi; if (S.yours) for (let i = S.a; i <= S.b; i++) for (let t = 0; t < S.piece.bars[i].len; t++) for (const m of RC.palette(S, i, t) || []) { lo = Math.min(lo, m.f); hi = Math.max(hi, m.f); }
  show('play'); piece = RC.pieces[S.id]; seen.clear(); paint(piece.style === 'warm' ? RC.pieces[RC.hand(st)[0]].style : piece.style); $('play').classList.toggle('four', (part ? S.b - S.a + 1 : n) > 2); if (run) Object.assign(S, { rounds: 0, time: S.time || 0, enough: false, hints: 0 }); coach(''); head();
  RC.gripView.prepare(S.piece, S.a, S.b, S.cover);
  close(); score = null; due.clear(); ear.clear(); neck.ear = false; P.load(S.piece, Object.assign({}, S, { guide: !!S.guide, band: !!S.band, loops: S.take ? S.loops : 0 })); neck.range(lo, hi, piece.hand); neck.show(P.tl, piece.bare, S.cover ? seen : null); tab.show(S.piece, S.a, S.b, S.cover, part); tab.loose = S.yours === 'rhythm'; if (S.turns) tab.turn(S.turns[0]); dirty = true; controls();
}
/* the title first: it decides the height left for the tab */
function head() {
  const S = run && run.set, many = run && run.rows.length > 1; $('pName').textContent = piece.title; $('pSet').textContent = S ? sub(S) : piece.why || kind(piece);
  $('steps').hidden = !many; $('steps').replaceChildren(...(many ? run.rows.map((r, i) => h('button', { type: 'button', class: r.over ? 'was' : '', 'aria-current': i === run.r ? 'step' : null, 'aria-label': `Step ${i + 1}, ${small(r.name)}`, on: { click: () => jump(i) } }, String(i + 1))) : []));
  $('play').classList.toggle('free', !run); $('left').hidden = !run; $('meter').replaceChildren(...(run ? [] : [meter(piece)]));
}
const now = () => run.rows[run.r], sub = S => S.hear && S.title === piece.title ? 'Listen' : S.title === piece.title ? now().name : S.title;
function controls() {
  const S = run && run.set; $('bpm').textContent = P.bpm; $('bpm').disabled = !!run; $('guide').setAttribute('aria-pressed', !!P.guideOn); $('band').setAttribute('aria-pressed', !!P.bandOn); $('ear').hidden = !ear.can || !judged(S); $('ear').setAttribute('aria-pressed', ear.on); const moving = P.on || (wait && wait.secs && !wait.frozen);
  $('pp').dataset.on = !!moving; $('pp').setAttribute('aria-label', moving ? 'Pause' : 'Play'); $('next').hidden = !S; $('next').classList.toggle('pri', !!S && !!S.enough); $('prev').hidden = !S || !before(); $('daily').hidden = !!run || !piece || piece.kind === 'warm' || RC.hand(st).includes(piece.id);
  $('play').classList.toggle('carded', !!wait && !wait.ask); $('play').classList.toggle('still', !!wait && (!wait.secs || !!wait.ask));                          /* a card or a question brings its own buttons */
}
/* one line from the coach, in place of the switches, for a few seconds */
let coachTill = 0; function coach(text) { $('coach').textContent = text; $('play').classList.toggle('told', !!text); coachTill = performance.now() + 9000; }

/* ---------- a session: six steps, and in each one a list of sets. A set goes round and round until you tap Next, and you can always go back ---------- */
const session = (plan, rows) => ({ plan, rows: rows.map(r => Object.assign({ list: [], at: 0, it: null, over: false, used: 0 }, r)), r: 0, set: null, said: -1, first: 0 });
/* the plan hands over the next set of a step, and is told how the one before it went */
const feed = (R, answer) => { const r = R.it.next(answer); if (r.done) R.over = true; else R.list.push(r.value); save(); };
/* opens step k where it was left. jump: somebody asked for it, so a finished one starts over */
function enter(k, jump) {
  for (; k < run.rows.length; k++) {
    const R = run.rows[k]; if (R.over && !jump) continue; if (!R.it) { R.it = run.plan.open(R.k); feed(R); }
    if (R.list.length) { R.at = R.over ? 0 : R.list.length - 1; run.r = k; run.set = R.list[R.at]; return true; }
  }
  run.set = null; return false;
}
/* the set before this one, in this step or in the one before */
function before() { if (!run.set) return now(); const R = now(); if (R.at) return { r: run.r, at: R.at - 1 }; for (let k = run.r - 1; k >= 0; k--) if (run.rows[k].list.length) return { r: k, at: run.rows[k].list.length - 1 }; return null; }
function begin(k) {
  P.unlock(); awake(true); back = 'home'; const day = today(), plan = RC.plan(st, day); run = Object.assign(session(plan, plan.rows), { day }); if (!enter(k || 0, true)) return finish(); put(run.set);
  const on = () => invite(k ? ready : tuneUp); if (st.seen) return on(); st.seen = true; save();
  card({ title: 'How to read the neck', note: 'The number on a dot is the finger: 1 index, 2 middle, 3 ring, 4 little, T thumb. When the ring closes on the dot, play it. It goes round until you tap Next.', acts: [['Got it', on]] });
}
/* once: may it listen? From then on it remembers the answer */
async function invite(then) {
  const mine = run, on = () => run === mine && then(); if (!ear.can || E().on === false) return then(); if (E().on) { await hark(); return on(); }
  card({ title: 'Shall I listen while you play?', note: 'Every note you hit lights up on the neck, and the moves you keep missing come back until they stick. Nothing is recorded and no sound leaves this device. I need the TV turned down.', even: true, acts: [['Listen', async () => { E().on = true; const ok = await hark(true); if (!ok) E().on = false; save(); if (run !== mine) return; if (ok) then(); else card({ title: 'No microphone', note: 'The browser said no. Everything works without it.', acts: [['Go on', ready]] }); }], ['Not now', () => { E().on = false; save(); then(); }]] });
}
/* before anything else: six strings */
function tuneUp() { const mine = run; if (!ear.can || refused) return ready(); tune(() => { if (run !== mine) return; show('play'); dirty = true; ready(); }); }
function playSet() { P.unlock(); awake(true); back = 'riffs'; run = session({ open: () => RC.show(st), told: '' }, [{ k: 0, name: 'Your set', secs: 0 }]); if (enter(0)) { put(run.set); ready(); } }
function step(answer) {
  const R = now(), was = run.set; R.used += 6; if (R.at === R.list.length - 1 && !R.over) { was.took = was.time + 6; feed(R, answer); }
  if (R.at < R.list.length - 1) run.set = R.list[++R.at]; else enter(run.r + 1); const on = () => { if (run.set) { put(run.set); ready(); } else finish(); }, t = run.plan.told, L = st.log[was.id], n = L && L.run.length;
  const told = { more: ['Clean. On to the next bars', ''], faster: [`Clean. Up to ${st.bpm[was.id]}`, ''], day: [`${n} of 3 clean days`, n === 2 ? 'One more like that and it is yours.' : 'No tab, first try, full speed.'], passed: [`${RC.pieces[was.id].title} is yours`, RC.dares[(RC.set(st).length - 1) % RC.dares.length]] }[t];
  if (told) card({ title: told[0], note: told[1], acts: [['Go on', on]], secs: t === 'passed' ? 20 : 4 }); else on();
}
function goBack() { const b = run && before(); if (!b || busy) return; quit(); if (run.set) { run.r = b.r; now().at = b.at; } run.set = now().list[now().at]; awake(true); put(run.set); ready(); }
function jump(k) { if (busy) return; quit(); if (!enter(k, true)) return finish(); awake(true); put(run.set); ready(); }
/* out of whatever is going on in this set */
function quit() { halt(); if (score) { close(); score = null; } take.drop(); take.quiet(); hearing = ''; uncard(); $('ask').hidden = true; tab.ask(false); }
function ready() {
  const S = run.set, R = now(), many = run.rows.length > 1, fresh = many && run.said !== run.r; run.said = run.r; const title = S.title === piece.title ? sub(S) : S.title, o = { label: fresh && `Step ${run.r + 1} of ${run.rows.length}${title === R.name ? '' : ': ' + small(R.name)}`, title, note: S.note, acts: [['Play', go]], secs: fresh ? 10 : 6 };      /* the riff's name is already on top of the page */
  if (S.take && take.can) { const rec = ['Record it', () => tape()], just = ['Just play', go]; Object.assign(o, { acts: st.mic ? [rec, just] : [just, rec], secs: st.mic === undefined ? 0 : 10, even: st.mic === undefined }); }
  card(o);
}
function go() { if (run.set.take) { st.mic = st.mic === undefined ? false : st.mic; take.drop(); } uncard(); start(); }
/* every way of pressing play ends here */
async function start(more) { P.unlock(); const S = run && run.set, p = piece; if (judged(S)) await hark(); if (piece !== p || (run && run.set) !== S || $('play').hidden) return; arm(more); P.play(); controls(); }
async function tape() {
  P.unlock(); uncard(); const S = run.set; await hark(); const ok = await take.start(ear.on && ear.mic); if (!run || run.set !== S) return take.drop(); st.mic = ok; $('pSet').textContent = ok ? 'One take, recording' : 'No microphone, so just play'; run.first = 0; arm(); P.began = t => { run.first = t; }; P.play(); controls();
}
/* stops, and remembers how often this set went round and for how long */
const tally = (rounds, secs) => { const S = run && run.set; if (S) { S.rounds += rounds; S.time += secs; now().used += secs; } };
function halt() { const w = P.on && !hearing && P.where(); if (w) tally(w.round < 0 ? 0 : w.round + w.step / P.tl.len, Math.max(0, P.now() - P.leadFrom)); P.stop(); }
/* only a take comes to an end by itself */
P.ended = () => { busyTill = performance.now() + 1500; if (hearing) { hearing = ''; take.quiet(); return controls(); } if (!run) return controls(); tally(P.loops, P.loops * P.loopSecs + 240 / P.bpm); over(); };
function next() { if (!run || busy) return; if (!wait) return over(); if (wait.ask || !wait.secs) return; uncard(); step(); }
/* Next, or the end of a take: what became of this set? */
async function over() {
  const S = run.set, s = score, bars = S.ask === 'broke' || S.ask === 'spot', gone = () => !run || run.set !== S; halt(); neck.peek = null; tab.open(); coach(''); dirty = true;
  if (s) { busy = true; await ear.settled(); busy = false; if (gone()) return; if (s.tuned === (st.tune ? 1 : -1)) return retune(s.tuned); close(); score = null; }
  if (S.take) { S.taped = take.rec ? await take.stop(run.first) : false; if (gone()) return; }
  const n = S.rounds, sure = !!s && s.sure, on = () => bars ? n > .9 || (S.take && n > .5) ? ask(S, sure ? s : null, !!s) : step() : step(n < (S.ask && !sure ? 1.9 : .9) ? undefined : !S.ask || !sure || (S.ask === 'five' ? s.best > 4 : s.clean));      /* without listening, Next means: that went well */
  if (s && n > 1.9) run.deaf = sure ? 0 : (run.deaf || 0) + 1;
  if (s && run.deaf === 2) { run.deaf = 3; card({ title: 'I can hardly hear you', note: 'Come closer, or turn the TV down. The microphone button stops me listening.', acts: [['Go on', on]] }); } else on();
}
/* the question under the tab. s: what was heard, if it listened; then the answer is already filled in. It waits, and the same thing can always be played again */
function ask(S, s, tried) {
  const broke = S.ask === 'broke', looked = seen.size ? Math.min(...seen) : null, listen = [S.taped && ['Hear my take', 'mine'], !broke && ['Hear the app', 'app']].filter(Boolean); let at = looked === null ? -1 : looked, text = broke ? 'Where did it break? Tap the bar.' : 'One spot for next time? Tap the bar.', acts = [[broke ? 'Nowhere' : 'None', 'pri', () => answer(-1)]];
  if (s) {
    if (!broke || looked === null) at = broke ? s.broke() : s.worst(); const tip = RC.hintText(s.hint(at)), bar = `Bar ${at + 1}`;
    if (!broke) { text = at < 0 ? 'Every note right. One spot for next time?' : `Most misses: ${small(bar)}. ${tip}`; if (at >= 0) acts = [['None', 'line', () => answer(-1)], [bar + ' next time', 'pri', () => answer(at)]]; }
    else { if (S.first === undefined) S.first = at; const v = S.first; text = at >= 0 ? `${bar} broke. ${tip}` : v < 0 ? `Clean, ${pct(s.share)} right.` : `Clean this time. Bar ${v + 1} comes next.`; acts = [at >= 0 && ['It was fine', 'line', () => { RC.doubt(st, S.id, s.missed); save(); answer(-1); }], ['Go on', 'pri', () => answer(v)]].filter(Boolean); }      /* the first try of the day is the one that counts */
  } else if (tried) text = 'I could not hear that. ' + text;
  wait = { ask: S.ask, secs: 0, acts: [] }; $('ask').replaceChildren(h('p', {}, text), ...listen.map(([t, who]) => h('button', { type: 'button', class: 'tg', 'data-hear': who, 'aria-pressed': false, on: { click: () => hear(who) } }, t)), h('span', { class: 'gap' }), ...[['Again', 'line', again], ...acts].map(([t, c, fn]) => button(t, c, fn)));
  $('ask').hidden = false; tab.ask(true, at); controls();
}
const answered = () => { P.stop(); take.drop(); hearing = ''; wait = null; $('ask').hidden = true; tab.ask(false); };
function answer(v) { answered(); controls(); step(v); }
function again() { answered(); put(run.set); if (run.set.take) ready(); else start(); }
/* my take and the app's, one after the other, with the tab running along */
function hear(who) {
  const S = run.set, same = hearing === who; P.stop(); take.quiet(); score = null; neck.ear = false; P.setLow(true); hearing = same ? '' : who; document.querySelectorAll('#ask [data-hear]').forEach(b => b.setAttribute('aria-pressed', b.dataset.hear === hearing)); if (same) return;
  P.unlock(); P.load(S.piece, Object.assign({}, S, { bpm: P.bpm, guide: 1, band: 1 })); if (who === 'mine') { P.mute(); P.began = t => take.play(t); } P.play(false); controls();
}
/* three minutes make a day, or less when the whole day is only five */
const played = () => run.rows.reduce((s, r) => s + r.used, 0);
function markDay() { if (!run.day) return false; if (st.days[st.days.length - 1] === run.day) return true; if (played() < Math.min(180, .4 * run.rows.reduce((s, r) => s + r.secs, 0))) return false; st.days.push(run.day); save(); return true; }
function finish() {
  P.stop(); awake(false); run.set = null; if (!run.day) return card({ title: 'That was your set', acts: [['Again', playSet], ['Finish', leave]] }); const ok = markDay(), d = RC.heard(st, run.day).today;
  card({ title: ok ? 'Done for today' : 'That was quick', note: ok ? `${d && d[1] > 9 ? pct(d[0] / d[1]) + ' of your notes were right. ' : ''}${RC.tomorrow(st, run.day)}` : 'Three minutes of playing make a day.', acts: [['Finish', leave]] }); head();
}
function leave() { if (run || piece) quit(); ear.stop(); untune(); awake(false); if (run) markDay(); run = null; piece = null; if (back === 'riffs') riffs(); else if (back === 'heard') progress(); else home(); back = 'home'; pull(); }

/* ---------- the tuner ---------- */
let after = null;                                          /* what comes when the strings are right */
async function tune(then) {
  after = then; show('tuner'); $('tuned').textContent = run ? 'Skip' : 'Done'; $('tuned').className = 'line'; P.unlock(); const set = () => seg($('tune'), st.tune, v => { st.tune = v; P.setTune(v); save(); tuner.retune(v); set(); }); set();
  const ok = await tuner.open(ear.on ? ear.src : null); if (after === then && !ok) $('peg').textContent = 'No microphone. Tap a string to hear how it should sound.';
}
tuner.says = (words, all) => { $('peg').textContent = words; $('tuned').className = all ? 'pri' : 'line'; if (run) $('tuned').textContent = all ? 'Go on' : 'Skip'; if (all && run) { const f = after; setTimeout(() => { if (after === f && tuner.L.all) tuned(); }, 1400); } };
const untune = () => { after = null; tuner.close(); };
function tuned() { const f = after; untune(); if (f) f(); }

/* one riff on its own, round and round: for the sofa. A song you haven't begun sounds like the record: its speed, with the band */
function free(id) { back = $('riffs').hidden ? 'home' : 'riffs'; run = null; P.unlock(); awake(true); const p = RC.pieces[id]; piece = p; uncard(); put({ id, piece: p, a: 0, b: p.bars.length - 1, bpm: p.like && !(st.log[id] || {}).known ? p.bpm[1] : RC.workBpm(p, st), loops: 0, guide: true, band: !!p.like }); }
function pickBar(i) {
  if (wait && wait.ask) { if (i >= run.set.a && i <= run.set.b) answer(i); return; } if (wait) return;
  if (run) { if (run.set.cover && !seen.has(i)) { seen.add(i); tab.peek(i); dirty = true; } return; }           /* stuck: look at that bar, and only that one */
  const n = piece.bars.length; let a = i, b = i; if (P.a === i && P.b === i) { a = 0; b = n - 1; } else if (P.a === P.b && Math.abs(P.a - i) === 1) { a = Math.min(P.a, i); b = Math.max(P.a, i); }
  const on = P.on; put({ id: piece.id, piece, a, b, bpm: P.bpm, guide: P.guideOn && !score, band: P.bandOn, loops: 0 }); if (on) start(); controls();
}
function toggle() {
  if (busy) return; if (wait) { if (wait.ask) return; if (wait.secs) wait.frozen = !wait.frozen; else if (wait.acts.length === 1) { const f = wait.acts[0][1]; uncard(); f(); } return controls(); }
  if (P.on && run && run.set.take) { halt(); take.drop(); put(run.set); return ready(); }                     /* a take is all or nothing */
  if (P.on) { halt(); due.clear(); ear.clear(); if (!run) close(); busyTill = performance.now() + 1500; } else start(!!run && !!score); controls();
}
/* a change of speed counts for this riff from now on, except when it is only for listening */
function speed(by) { const old = P.bpm; P.setBpm(P.bpm + by); if (run && run.set) { const S = run.set; S.bpm = P.bpm; if (!S.hear) { st.bpm[S.id] = Math.max(30, Math.min(piece.bpm[1] * 1.2, RC.workBpm(piece, st) * P.bpm / old)); save(); } } controls(); }
/* on its own: full speed, and back to yours */
$('bpm').onclick = () => { P.setBpm(P.bpm === piece.bpm[1] ? RC.workBpm(piece, st) : piece.bpm[1]); controls(); };

/* the paper card between sets: what comes, and a moment to put your hands back on the guitar */
function card(o) {
  wait = Object.assign({ acts: [], frozen: false, left: o.secs || 0 }, o); coach('');
  $('card').replaceChildren(h('div', { class: 'say' }, o.label && h('p', { class: 'lab' }, o.label), h('h2', {}, o.title), o.note && h('p', { class: 'n' }, o.note)), h('div', { class: 'acts' }, o.acts.map(([t, fn], i) => button(t, o.even || i ? 'even' : 'pri', () => { P.unlock(); uncard(); fn(); }))), h('div', { class: 'fuse', id: 'fuse', hidden: !o.secs }));
  $('ask').hidden = true; $('ask').replaceChildren(); $('card').hidden = false; dirty = true; controls();
}
function uncard() { wait = null; $('card').hidden = true; $('card').replaceChildren(); dirty = true; controls(); }

/* enough of this one: Next lights up, and one line says why. Nobody is sent on */
function nudge(S, pos) {
  if (S.take || !pos || pos.round < 0) return; const n = S.rounds + pos.round + pos.step / P.tl.len, s = score, five = s && S.ask === 'five', tries = s ? s.passes.length : 0;
  if (five && s.run < 5 && tries >= 6 * (S.hints + 1)) { S.hints++; coach(RC.hintText(s.hint(-1)) || 'Not clean yet. Try it slower.'); }
  if (S.enough || (five ? s.run < 5 : n < S.loops + (s && S.guide ? 1 : 0))) return; S.enough = true; controls();
  coach(five ? 'Five in a row. Next, or play on.' : s && S.ask === 'clean' && s.sure ? s.clean ? 'Clean. Next, or play on.' : RC.hintText(s.hint(-1)) || `${pct(s.share)} right. Next, or play on.` : S.ask === 'five' || S.ask === 'clean' ? 'Clean? Tap Next. Not yet? Play on.' : S.ask === 'broke' ? 'Tap Next, and tell me how it went.' : S.hear ? 'Got it in your ear? Tap Next.' : 'Tap Next when you like.');
}
let last = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.25, (t - last) / 1000); last = t; if ($('play').hidden) return;
  if (wait && wait.secs && !wait.frozen) { wait.left -= dt; const f = $('fuse'); if (f) f.style.transform = `scaleX(${Math.max(0, wait.left / wait.secs)})`; if (wait.left <= 0) { const w = wait; uncard(); w.acts[0][1](); } }
  const pos = P.where(), S = run && run.set, say = t => { if ($('pSet').textContent !== t) $('pSet').textContent = t; };
  if (P.only && pos && pos.round >= P.only) { P.only = 0; P.setGuide(false); controls(); } if (score && pos && pos.round !== turnNow) { turnNow = pos.round; tab.hide(); }
  if (ear.on) $('ear').style.setProperty('--lv', Math.min(1, Math.sqrt(ear.level) * 1.8).toFixed(2)); if (coachTill && performance.now() > coachTill) { coachTill = 0; coach(''); coachTill = 0; }
  if (pos || dirty || neck.taps.length || performance.now() < busyTill) { neck.draw(pos, P.p ? P.spStep : .1, S && S.yours ? offer(S, pos) : null); if (P.tl) { tab.follow(P.tl, pos); RC.gripView.follow(pos); } dirty = false; }
  if (score && !wait && !(S && S.ask === 'five') && score.right + score.wrong > 7) say(`${S ? sub(S) + ', ' : ''}${pct(score.share)} right`);
  if (!S) return; if (S.turns) tab.turn(S.turns[pos && pos.round > 0 ? pos.round % 2 : 0]); if (P.on && !wait) nudge(S, pos);
  if (S.ask === 'five' && !wait) { const n = Math.floor(S.rounds + Math.max(0, pos ? pos.round : 0)) + 1; say(`${S.title}, ${!score ? n > S.loops ? `${n} times` : `${n} of ${S.loops}` : P.only ? 'listen first' : `${score.run} in a row`}`); }
  if (run.day) { const R = now(), live = P.on && P.t0 !== null ? Math.max(0, P.now() - P.leadFrom) : 0, m = `${Math.max(1, Math.ceil((Math.max(0, R.secs - R.used - live) + run.rows.slice(run.r + 1).reduce((s, r) => s + (r.over ? 0 : r.secs), 0)) / 60))} min left`; if ($('left').textContent !== m) $('left').textContent = m; } else $('left').textContent = '';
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
  const rest = ids => ids.filter(id => !set.includes(id)); group('Songs', rest(RC.songs).map(id => row(RC.pieces[id], RC.pieces[id].like))); group('Castles, step by step', rest(RC.castles).map(id => row(RC.pieces[id], RC.pieces[id].why))); group('Riffs', rest(RC.riffs).map(id => row(RC.pieces[id], kind(RC.pieces[id])))); group('Warm-ups', RC.warm.map(id => row(RC.pieces[id], RC.pieces[id].why)));
}
/* ---------- how it is going: the share of right notes day by day, the moves that keep going wrong, and which kinds of move those are ---------- */
const inDays = (due, day) => { const n = Math.round((new Date(due) - new Date(day)) / 864e5); return n < 1 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; }, shortDay = d => new Date(d + 'T12:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' });
function progress() {
  show('heard'); paint('hendrix'); const day = today(), H = RC.heard(st, day), D = H.days, last = D[D.length - 1], tell = d => { $('pct').textContent = pct(d.share); $('pctL').textContent = `right ${d.day === day ? 'today' : 'on ' + shortDay(d.day)}, ${d.n} notes`; }; tell(last); trend(D, tell);
  $('spots').replaceChildren(...H.spots.map(m => h('li', {}, h('button', { type: 'button', class: 'open', on: { click: () => drill(m) } }, h('span', { class: 't' }, m.name), h('span', { class: 'l' }, `${m.title}, bar ${m.bar + 1}`), h('span', { class: 'm' }, m.share !== null && h('b', {}, pct(m.share)), h('span', { class: 'due' }, inDays(m.due, day))))))); $('noSpots').hidden = !!H.spots.length;
  $('kinds').replaceChildren(...H.kinds.map(k => h('li', {}, h('span', {}, k.name), h('span', { class: 'meter' }, h('i', { style: `width:${100 * k.share}%` })), h('b', {}, pct(k.share))))); $('kindBox').hidden = !H.kinds.length;
}
/* one line, one point for each practice day; touch it to read a day */
function trend(D, tell) {
  const box = $('trend'), NS = 'http://www.w3.org/2000/svg', el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; return e; }; box.hidden = D.length < 2; box.replaceChildren(); if (D.length < 2) return;
  const W = box.clientWidth, Hh = 210, L = 48, R = 14, T = 14, B = 30, low = Math.min(.75, Math.floor(Math.min(...D.map(d => d.share)) * 4) / 4), X = i => L + (W - L - R) * i / (D.length - 1), Y = v => T + (Hh - T - B) * (1 - (v - low) / (1 - low)), svg = el('svg', { width: W, height: Hh, role: 'img', 'aria-label': `Right notes by day: ${D.map(d => `${shortDay(d.day)} ${pct(d.share)}`).join(', ')}` });
  for (let v = low; v < 1.01; v += .25) svg.append(el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'gr' }), el('text', { x: L - 10, y: Y(v) + 5, class: 'ax e' }, pct(v))); svg.append(el('text', { x: L, y: Hh - 6, class: 'ax' }, shortDay(D[0].day)), el('text', { x: W - R, y: Hh - 6, class: 'ax e' }, shortDay(D[D.length - 1].day)));
  const at = el('line', { y1: T, y2: Hh - B, class: 'at' }), dot = el('circle', { r: 6, class: 'pt' }), put = i => { for (const k of ['x1', 'x2']) at.setAttribute(k, X(i)); dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(D[i].share)); tell(D[i]); at.style.display = i === D.length - 1 ? 'none' : ''; };
  svg.append(at, el('path', { d: 'M' + D.map((d, i) => `${X(i).toFixed(1)} ${Y(d.share).toFixed(1)}`).join('L'), class: 'ln2' }), dot); put(D.length - 1); box.append(svg);
  svg.onpointerdown = svg.onpointermove = e => { const x = e.clientX - svg.getBoundingClientRect().left; put(Math.max(0, Math.min(D.length - 1, Math.round((x - L) / (W - L - R) * (D.length - 1))))); }; svg.onpointerleave = () => put(D.length - 1);
}
/* one weak move on its own, round and round */
function drill(m) { back = 'heard'; run = null; P.unlock(); awake(true); const p = RC.pieces[m.id]; piece = p; uncard(); put({ id: m.id, piece: RC.drill(p, m.key), a: 0, b: 0, bpm: Math.max(30, Math.round(RC.workBpm(p, st) * .85)), loops: 0, guide: true, band: false, title: m.name }); $('pSet').textContent = m.name; }
/* A local listening reference. Only the media element holds the file URL. */
const refAudio = $('original');
let startAt = 0, endAt = null, audioFrame = 0;
const stamp = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
function marks(a, b) {
  startAt = a; endAt = b;
  $('markA').textContent = a ? 'A ' + stamp(a) : 'Set start';
  $('markB').textContent = b ? 'B ' + stamp(b) : 'Set end';
  $('clearAB').disabled = !a && !b;
}
function followAudio() {
  cancelAnimationFrame(audioFrame);
  if (refAudio.paused || !endAt) return;
  if (refAudio.currentTime >= endAt || refAudio.currentTime < startAt - .02) refAudio.currentTime = startAt;
  audioFrame = requestAnimationFrame(followAudio);
}
refAudio.onplay = followAudio;
refAudio.onended = () => {
  if (endAt && $('reference').open && !$('riffs').hidden) {
    refAudio.currentTime = startAt;
    refAudio.play().catch(() => {});
  }
};
$('reference').ontoggle = () => { if (!$('reference').open) refAudio.pause(); };
$('recording').onchange = ev => {
  const f = ev.target.files[0]; if (!f) return;
  refAudio.pause(); marks(0, null);
  if (refAudio.src) URL.revokeObjectURL(refAudio.src);
  $('excerpt').hidden = true;
  $('audioName').textContent = f.name;
  refAudio.src = URL.createObjectURL(f);
  ev.target.value = '';
};
refAudio.onloadedmetadata = () => { $('excerpt').hidden = false; refAudio.playbackRate = +$('rate').value; };
refAudio.onerror = () => { $('excerpt').hidden = true; $('audioName').textContent = 'Cannot play this file. Try MP3 or WAV.'; };
$('rate').onchange = () => { refAudio.playbackRate = +$('rate').value; };
$('markA').onclick = () => marks(refAudio.currentTime, null);
$('markB').onclick = () => {
  if (refAudio.currentTime <= startAt + .2) { $('markB').textContent = 'Seek later'; return; }
  marks(startAt, refAudio.currentTime); refAudio.currentTime = startAt; followAudio();
};
$('clearAB').onclick = () => marks(0, null);
$('add').addEventListener('reset', () => { refAudio.pause(); refAudio.playbackRate = 1; $('reference').open = false; });
const jazz = slug => 'https://www.jazzguitar.be/blog/' + slug + '/';
const sheet = slug => 'https://www.sheetmusicplus.com/en/product/' + slug + '.html';
const book = slug => 'https://www.halleonard.com/product/' + slug;
const standards = ['Hal Leonard · chord-melody TAB', book('198594/first-50-jazz-standards-you-should-play-on-guitar')];
const wonder = ['Hal Leonard · chords only', book('120862/stevie-wonder-guitar-chord-songbook')];
const editions = [
  ['The Girl from Ipanema', 'Getz/Gilberto · Ours is João’s guitar on this record, in D♭. Listen for the space between bass and chords.',
    ['Getz/Gilberto · rhythm TAB', jazz('the-girl-from-ipanema-chords')],
    ['Hal Leonard · Latin play-along', book('700939/latin')],
    ['Philip Jackson · melody & diagrams', sheet('the-girl-from-ipanema-garota-de-ipanema-21391259')],
    ['Jobim · easy TAB', book('702236/best-of-antonio-carlos-jobim')], standards],
  ['Fly Me to the Moon', 'Sinatra & Basie · Listen for Freddie Green’s guitar: four strokes to the bar. Ours does the same.',
    ['Jazz Guitar · Sinatra chord lesson', jazz('fly-me-to-the-moon-chords')],
    ['Hamed Salehpour · solo fingerstyle', sheet('fly-me-to-the-moon-23174697')], standards],
  ['Isn’t She Lovely', 'Stevie Wonder · Songs in the Key of Life. Start with the shuffle lesson. The solo versions reinterpret the vocal line.',
    ['Guitar Social Club · shuffle & chords', 'https://guitarsocialclub.com/en/blog/songs/isnt-she-lovely-guitar/'], wonder,
    ['Six String Fingerpicking · solo TAB', 'https://sixstringfingerpicking.com/songs/isnt-she-lovely-guitar-lesson/'],
    ['R. Salvario · solo TAB', sheet('isn-t-she-lovely-23182557')],
    ['Miller & Quayle cover · advanced TAB', sheet('isn-t-she-lovely-22425874')]],
  ['Superstition', 'Stevie Wonder · Compare how each guitarist adapts the keyboard groove.',
    ['JustinGuitar · guitar lesson', 'https://www.justinguitar.com/songs/stevie-wonder-superstition-chords-tabs-guitar-lesson-sg-065'],
    ['Paolo Sereno · acoustic TAB', sheet('superstition-20267741')], wonder],
  ['Sir Duke', 'Stevie Wonder · Separate the guitar part from the bass when comparing attacks.',
    ['Jorge Juárez · guitar TAB', sheet('sir-duke-21666542')], ['Hal Leonard · bass TAB', sheet('sir-duke-19481953')], wonder],
  ['Higher Ground', 'Stevie Wonder · Compare the solo arrangement with the full band.',
    ['Kent Nishimura · solo guitar', sheet('higher-ground-arr-kent-nishimura-22117472')], wonder],
  ['Just the Two of Us', 'Grover Washington Jr. & Bill Withers · Focus on accompaniment under the vocal.',
    ['PianoSheetNow · guitar TAB', sheet('just-the-two-of-us-20198166')]],
  ['Autumn Leaves', 'Jazz standard · Match the key of your recording before playing along.',
    ['Jazz Guitar · accompaniment', jazz('autumn-leaves-easy-jazz-guitar-chords')],
    ['Jazz Guitar · melody TAB', jazz('autumn-leaves-melody-guitar')], standards],
  ['Blue Bossa', 'Kenny Dorham · This lesson focuses on melody and improvisation.',
    ['Jazz Guitar · video & TAB', jazz('blue-bossa')]],
  ['Satin Doll', 'Jazz standard · Use this solo version to compare voicings.', standards]
];
const artists = new Map();
const videos = new Map();
for (const [artist, title, id, access, version] of RC.lessons) {
  const url = id.startsWith('BV') ? 'https://www.bilibili.com/video/' + id + '/' : 'https://www.youtube.com/watch?v=' + id;
  artists.set(title, artist);
  if (!videos.has(title)) videos.set(title, []);
  videos.get(title).push(['▶ ' + access + ' · ' + version, url]);
}
for (const [name, links] of videos) {
  const entry = editions.find(e => e[0] === name);
  if (entry) entry.splice(2, 0, ...links);
  else editions.push([name, '', ...links]);
}
editions.find(e => e[0] === 'Blackbird').push(['GuitarZero2Hero · lesson', 'https://www.guitarzero2hero.com/songs/blackbird-the-beatles-guitar-lesson']);
const groups = new Map();
for (const name of [...videos.keys(), ...editions.map(e => e[0]).filter(n => !videos.has(n))]) {
  const artist = artists.get(name) || 'More studies';
  if (!groups.has(artist)) groups.set(artist, h('optgroup', { label: artist }));
  groups.get(artist).append(h('option', { value: editions.findIndex(e => e[0] === name) }, name === 'Gravity' ? 'Gravity · Live in LA' : name));
}
$('edition').replaceChildren(...groups.values());
function showEdition() {
  const [, note, ...links] = editions[$('edition').value];
  $('sources').replaceChildren(...(note ? [h('p', {}, note)] : []), ...links.map(([label, href]) =>
    h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, label + ' ↗')));
}
$('edition').onchange = showEdition;
$('add').addEventListener('reset', () => { $('editions').open = false; setTimeout(showEdition, 0); });
showEdition();
let info = null;
const say = (t, bad) => { $('msg').textContent = t; $('msg').classList.toggle('bad', !!bad); };
$('file').onchange = async ev => {
  const f = ev.target.files[0]; if (!f) return; info = null; $('more').hidden = true; say('Reading…');
  try { const [bytes, at] = await Promise.all([f.arrayBuffer(), RC.needAlpha()]); info = RC.readScore(new Uint8Array(bytes), at); info.title = info.title || f.name.replace(/\.[^.]+$/, ''); $('name').value = info.title; const T = $('track'); T.replaceChildren(...info.tracks.map(t => h('option', { value: t.i }, t.name))); $('trackBox').hidden = info.tracks.length < 2; T.onchange = span; span(); $('more').hidden = false; $('bpmBox').hidden = true; $('text').value = ''; say(''); }
  catch (e) { say(e.message, true); } ev.target.value = '';
};
function span() { const a = RC.firstBar(info.score, +$('track').value); $('from').max = $('to').max = info.bars; $('from').value = a + 1; $('to').value = Math.min(info.bars, a + 8); $('spanBox').hidden = false; }
$('text').oninput = () => { info = null; const t = $('text').value; if (RC.isLink(t)) { if (gift(t)) $('add').reset(); return; } if (RC.bookNumber(t)) return songs(RC.bookNumber(t), true); const on = !!t.trim() && !/^[\d\s-]+$/.test(t); $('more').hidden = !on; $('trackBox').hidden = $('spanBox').hidden = true; $('bpmBox').hidden = false; say(''); };
$('add').onsubmit = ev => {
  ev.preventDefault(); let p; try {
    if (info) { const a = Math.max(1, +$('from').value || 1), b = Math.min(info.bars, Math.max(a, +$('to').value || a)); p = RC.fromScore(info, +$('track').value, a - 1, b - 1, $('name').value.trim()); } else p = RC.fromText($('text').value, $('name').value.trim(), Math.max(40, Math.min(200, +$('bpmIn').value || 80)));
  } catch (e) { return say(e.message, true); }
  RC.setFeel(p, $('feel').value);
  $('add').reset(); $('more').hidden = true; info = null; say(''); riffs(); keepSong(p);
};
/* a new song goes straight into the daily practice, and opens. The same song again: the new version replaces the old, and what you know of it stays */
function keepSong(p) { const i = st.mine.findIndex(m => m.id === p.id); if (i < 0) st.mine.push(p); else st.mine[i] = p; RC.pieces[p.id] = RC.compile(p); if (i < 0 || !RC.hand(st).includes(p.id)) RC.choose(st, p.id); save(); free(p.id); }
/* a song that came in a link: opened, or pasted into the box */
function gift(link) { try { const p = RC.fromLink(link); say(''); keepSong(p); return true; } catch (e) { riffs(); say(e.message, true); return false; } }
function opened() { const link = location.hash, number = RC.bookNumber(link); if (number) { songs(number); return false; } if (!RC.isLink(link)) return false; history.replaceState(null, '', location.pathname + location.search); drop(); gift(link); return true; }
const drop = () => { if (run || piece) quit(); run = piece = null; ear.stop(); untune(); };
addEventListener('hashchange', () => { if (!opened() && RC.bookNumber(location.hash)) { drop(); home(); } });
/* a number opens the songs that are kept for it, on any device. Later ones turn up by themselves; what the player has removed stays away, until the number is typed again */
async function songs(number, typed) {
  const file = document.body.dataset.book, B = st.book, had = B && B.number === number ? B.had : []; if (had.length) carry(number); if (had.length && B.file === file && !typed) return; let all;
  try { if (!file) throw new Error('There are no songs behind numbers here.'); const r = await fetch($('privateBook')?.textContent || file).catch(() => null); if (!r || !r.ok) throw new Error('No connection. Try again when you are online.'); all = await RC.openBook(await r.arrayBuffer(), number); }
  catch (e) { if (typed || !had.length) { if ($('play').hidden) riffs(); say(e.message, true); } return; }
  const mine = new Set(st.mine.map(m => m.id)), some = all.filter(p => typed || mine.has(p.id) || !had.includes(p.id)); for (const p of some) { const i = st.mine.findIndex(m => m.id === p.id); if (i < 0) st.mine.push(p); else st.mine[i] = p; RC.pieces[p.id] = RC.compile(p); }
  st.book = { number, file, had: all.map(p => p.id) }; if (typed) $('add').reset(); say(''); carry(number);
  if (some.length && (typed || !had.length) && !($('home').hidden && $('riffs').hidden)) { RC.choose(st, some[0].id); save(); free(some[0].id); } else { save(); if (!$('home').hidden) home(); else if (!$('riffs').hidden) riffs(); }
}
/* the number stays in the address: that way a bookmark has it, and so has an icon on the home screen, which starts with an empty memory of its own. With a manifest the icon would open the plain page */
function carry(number) { if (location.hash !== '#' + number) history.replaceState(null, '', '#' + number); const m = document.querySelector('link[rel=manifest]'); if (m) m.remove(); }

/* ---------- buttons ---------- */
$('toRiffs').onclick = riffs; $('toTune').onclick = () => { awake(true); tune(() => { awake(false); home(); }); }; $('tuned').onclick = tuned; $('fromTuner').onclick = leave; $('fromRiffs').onclick = $('fromHeard').onclick = home; $('toHeard').onclick = progress; $('close').onclick = leave; $('pp').onclick = toggle; $('slower').onclick = () => speed(-2); $('faster').onclick = () => speed(2);
$('guide').onclick = () => { P.only = 0; P.setGuide(!P.guideOn); controls(); };
$('ear').onclick = async () => {
  if (busy) return; coach(''); const S = run && run.set, off = () => { score = null; neck.ear = false; P.only = 0; P.setLow(true); }; if (ear.on) { E().on = false; close(); off(); ear.stop(); if (!S || S.guide) P.setGuide(true); save(); return controls(); }
  P.unlock(); E().on = true; const ok = await hark(true); if (!ok) { E().on = false; $('pSet').textContent = 'No microphone: the browser said no.'; } save(); if (ok && P.on) arm(); controls();
};
ear.lost = () => { score = null; neck.ear = false; P.setLow(true); controls(); };
$('band').onclick = () => { P.setBand(!P.bandOn); controls(); }; $('next').onclick = next; $('prev').onclick = goBack;
$('daily').onclick = () => { RC.choose(st, piece.id); save(); head(); controls(); };
$('neck').addEventListener('pointerdown', e => { const q = neck.touch(e.clientX, e.clientY); if (!q) return; e.preventDefault(); if (P.on) return; P.tap(q.s, q.f); neck.tapped(q.s, q.f, st.tune); controls(); });
/* a pedal that turns pages sends the same keys */
addEventListener('keydown', e => { if ($('play').hidden || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key; if (e.code === 'Space') { e.preventDefault(); if (e.target.blur) e.target.blur(); toggle(); } else if (k === 'ArrowUp') speed(2); else if (k === 'ArrowDown') speed(-2); else if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); if (wait && wait.secs) { const f = wait.acts[0][1]; uncard(); f(); } else next(); } else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); goBack(); } else if (k === 'Escape') leave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (P.on) { if (hearing) hear(hearing); else toggle(); } if (!$('tuner').hidden) tuner.close(); if (ear.on) { ear.stop(); controls(); } if (wait && wait.secs) { wait.frozen = true; controls(); } } else if (!$('tuner').hidden) { awake(true); if (run) hark().then(() => after && tune(after)); else tune(after); } else if (!$('play').hidden) awake(true); else pull(); });
const fit = new ResizeObserver(() => { if (!$('home').hidden) drawMap(); if (!$('play').hidden) { tab.render(); dirty = true; } }); fit.observe(document.body); fit.observe($('tab'));
document.fonts && document.fonts.load('20px Accidentals', '♭').catch(() => {});                 /* the neck and the tuner are painted: a font nobody else has asked for yet would come too late */
document.fonts && document.fonts.ready.then(() => { map.board = neck.board = null; if (!$('home').hidden) drawMap(); dirty = true; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
RC.app = { show, paint, awake, P, take, ear, tuner, get score() { return score; }, get st() { return st; }, home, free, begin, step, next, goBack, jump, answer, state: () => ({ run, wait, on: P.on, piece: piece && piece.id, seen: [...seen], hearing }) };
if (!opened()) { home(); if (!personalStart && st.book && !RC.bookNumber(location.hash)) songs(st.book.number); } pull(); requestAnimationFrame(frame);
})();
