/* What the listening adds up to: which notes were right, whether a pass was clean, which moves keep going wrong, and when those come back.
   A move that goes wrong is practised the next day, then after 3 days, a week and three weeks. A slip starts that over again. */
(function (root) {
'use strict';
const RC = root.RC = root.RC || {}, nice = s => s.replace(/b(?!e)/g, '♭').replace('#', '♯'), LAST = n => n * .93, MISS = v => v.say === 'wrong' || v.say === 'half' || v.say === 'silent';

/* ---------- every note in a riff is also a move: how the hand gets there from the one before ---------- */
const MOVES = RC.moveName = { change: 'Chord changes', jump: 'Jumps along the neck', slide: 'Slides', hammer: 'Hammer-ons', pull: 'Pull-offs', bend: 'Bends', thumb: 'Thumb bass', chord: 'Chords', pair: 'Two strings at once', single: 'Single notes' };
/* 'bar.step' -> {bar, t, kind, name} */
RC.moves = function (p) {
  if (p.moves) return p.moves; const all = [], out = p.moves = new Map(); p.bars.forEach((b, i) => b.ev.forEach(e => { if (!e.ghost && e.notes.some(n => !n.x)) all.push({ bar: i, t: e.t, e, b }); }));
  const chord = x => { const [i, t] = RC.lands(p, x.bar, x.e); let c = ''; for (const [at, name] of p.bars[i].chords || []) if (at <= t || !c) c = name; return c; }, held = x => x.e.notes.filter(n => !n.x && n.f && n.fin !== 'T'), low = x => { const f = held(x).map(n => n.f); return f.length ? Math.min(...f) : 0; };
  const hand = x => { const f = held(x).map(n => n.f - (+n.fin ? n.fin - 1 : 0)); return f.length ? Math.min(...f) : 0; }, last = {}, fret = {};
  for (let round = 0; round < 2; round++) all.forEach((x, k) => {                 /* twice: the first note follows on from the last one */
    const q = all[(k || all.length) - 1], ns = x.e.notes.filter(n => !n.x), slid = ns.find(n => n.leg === 's'), leg = ns.find(n => n.leg === 'h'), a = chord(q), b = chord(x), top = Math.max(...ns.map(n => n.f)), thumb = ns.find(n => n.fin === 'T'); let kind, name;
    if (slid) { kind = 'slide'; name = `Slide to fret ${slid.f}`; }
    else if (leg) { kind = leg.f < fret[leg.s] ? 'pull' : 'hammer'; name = `${kind === 'pull' ? 'Pull-off' : 'Hammer-on'} to fret ${leg.f}`; }
    else if (ns.some(n => n.bend || n.rel)) { kind = 'bend'; name = `Bend at fret ${top}`; }
    else if (all.length > 1 && a && b && a !== b) { kind = 'change'; name = `${nice(a)} to ${nice(b)}`; }
    else if (hand(q) && hand(x) && Math.abs(hand(x) - hand(q)) > 2) { kind = 'jump'; name = `Fret ${low(q)} to ${low(x)}`; }
    else if (thumb) { kind = 'thumb'; name = `Thumb on fret ${thumb.f}`; }
    else if (ns.length > 2) { kind = 'chord'; name = b ? `The ${nice(b)} chord` : `Chord at fret ${top}`; }
    else if (ns.length > 1) { kind = 'pair'; name = top ? `Two strings at fret ${top}` : 'Two open strings'; }
    else { kind = 'single'; name = `${RC.STRINGS[ns[0].s]} string, ${ns[0].f ? 'fret ' + ns[0].f : 'open'}`; }
    ns.forEach(n => { fret[n.s] = n.f; }); if (round) out.set(x.bar + '.' + x.t, { bar: x.bar, t: x.t, kind, name });
  });
  return out;
};

/* ---------- one set of a riff, as it is being heard ---------- */
class Score {
  /* tl: the loop; from: the first time round that counts */
  constructor(tl, from) {
    this.tl = tl; this.from = from || 0; this.ev = tl.ev.map((e, i) => ({ i, e })).filter(x => !x.e.ghost && x.e.notes.some(n => !n.x)); this.place = new Map(this.ev.map((x, k) => [x.i, k])); this.size = new Map(); this.ev.forEach(x => this.size.set(x.e.bar, (this.size.get(x.e.bar) || 0) + 1)); this.log = []; this.rounds = new Map(); this.passes = []; this.run = 0; this.slack = 0; this.best = 0; this.right = this.wrong = this.lost = 0; this.off = new Map(); this.upto = 99;      /* upto: from memory only the first times round are asked about, what comes after them is practice */
  }
  /* say: right, wrong, half, silent; unsure and skip are not held against anybody. Hands back the pass when this was its last note */
  tell(round, i, v) {
    let R = this.rounds.get(round); if (!R) this.rounds.set(round, R = new Map()); if (R.has(i)) return null; R.set(i, v);
    if (v.say === 'right') this.right++; else if (MISS(v)) this.wrong++; else this.lost++;
    if (v.say === 'right' || MISS(v)) this.log.push([this.tl.ev[i].key, v.say === 'right']);
    if (v.say === 'wrong' && v.by) this.off.set(v.by, (this.off.get(v.by) || 0) + 1);
    if (R.size < this.ev.length) return null; const miss = [], n = this.ev.length; let got = 0, sure = 0; for (const [k, w] of R) if (w.say === 'right') { got++; sure++; } else if (MISS(w)) { miss.push(k); if (w.say !== 'silent') sure++; }
    const recent = this.passes.slice(-4), again = miss.some(k => recent.some(p => p.miss.includes(k))), P = { round, miss, got, sure, n, clean: false }; this.passes.push(P);
    /* the ear is not perfect either: one miss is let go, if the same note has not been missed just before */
    if (sure < n * .6) { if (miss.length > 1) this.run = this.slack = 0; }
    else if (!miss.length) { P.clean = true; this.run++; } else if (miss.length === 1 && !again && this.slack < 2) { P.clean = true; this.run++; this.slack++; } else this.run = this.slack = 0;
    this.best = Math.max(this.best, this.run); return P;
  }
  /* did it hear enough to have an opinion? */
  get sure() { const all = this.right + this.wrong + this.lost; let quiet = 0; this.rounds.forEach(R => R.forEach(v => { if (v.say === 'silent') quiet++; })); return all >= Math.min(6, this.ev.length) && all - this.lost - quiet >= all * .35; }
  get share() { const n = this.right + this.wrong; return n ? this.right / n : null; }
  /* every miss that counts. Someone who gets lost misses everything after that, so the bars that follow a broken bar are not blamed */
  faults() {
    const out = []; [...this.rounds].slice(0, this.upto).forEach(([round, R]) => { const by = new Map(); R.forEach((v, i) => { if (MISS(v)) { const b = this.tl.ev[i].bar; by.set(b, [...(by.get(b) || []), i]); } }); let before = -9; for (const b of [...by.keys()].sort((x, y) => x - y)) { const L = by.get(b).sort((x, y) => x - y), k = L.length; if (k < 3 && k < .4 * this.size.get(b) && !(k > 1 && this.place.get(L[1]) === this.place.get(L[0]) + 1)) { L.forEach(i => out.push({ round, bar: b, i, all: 1 })); continue; } if (b !== before + 1) L.forEach(i => out.push({ round, bar: b, i, all: L.length })); before = b; } }); return out;
  }
  static top(n) { let at = -1; for (const [b, k] of [...n].sort((x, y) => x[0] - y[0])) if (k && (at < 0 || k > n.get(at))) at = b; return at; }
  /* the bar with the most misses, or -1 */
  worst() { const n = new Map(); for (const f of this.faults()) n.set(f.bar, (n.get(f.bar) || 0) + 1); return Score.top(n); }
  /* where it broke: the same note missed twice, or a good part of a bar in one go. One slip in passing is not a break */
  broke() { const all = this.faults(), n = new Map(); for (const f of all) if (f.all > 1 || all.some(g => g !== f && g.i === f.i)) n.set(f.bar, (n.get(f.bar) || 0) + 1); return Score.top(n); }
  get missed() { return [...new Set(this.log.filter(x => !x[1]).map(x => x[0]))]; }
  /* what the hand does instead, if it does it more than once: {bar, note, fret}; fret null means the string stays silent */
  hint(bar) {
    const n = new Map(); [...this.rounds.values()].slice(0, this.upto).forEach(R => R.forEach((v, i) => { if (!v.note || !MISS(v) || (bar >= 0 && this.tl.ev[i].bar !== bar)) return; const by = v.got === undefined ? null : v.got - v.p; if (by !== null && (Math.abs(by) > 4 || v.note.f + by < 0)) return; const k = [i, v.note.s, by].join(), h = n.get(k) || { k: 0, bar: this.tl.ev[i].bar, note: v.note, fret: by === null ? null : v.note.f + by }; h.k++; n.set(k, h); }));
    let best = null; for (const h of n.values()) if (h.k > 1 && (!best || h.k > best.k)) best = h; return best;
  }
  /* clean at the end: two passes running, or the only one there was */
  get clean() { return this.run >= Math.min(2, this.passes.length) && this.run > 0; }
  /* everything wrong by the same step: then it is the tuning, not the player */
  get tuned() { let by = 0, k = 0; for (const [b, n] of this.off) if (n > k) { k = n; by = b; } return k >= 6 && k > .7 * this.wrong && k > 2 * this.right ? by : 0; }
}
RC.Score = Score;
const STRING = ['low E', 'A', 'D', 'G', 'B', 'high E'], fret = f => f ? 'fret ' + f : 'the open string';
RC.hintText = h => !h ? '' : h.fret === null ? `The ${STRING[h.note.s]} string stays silent.` : `${STRING[h.note.s][0].toUpperCase() + STRING[h.note.s].slice(1)} string: you play ${fret(h.fret)}, it is ${fret(h.note.f)}.`;

/* what to expect of one note: when, which pitches (own: one entry for each pitch, with the notes that make it), how far to look either side, and what else is sounding around it.
   L: the notes of the loop, k: which of them; at(round, step) is a moment, pitch(string, fret) a pitch */
RC.expect = function (L, k, round, at, pitch) {
  const n = L.length, nth = j => L[((k + j) % n + n) % n].e, when = j => at(round + Math.floor((k + j) / n), nth(j).step), e = L[k].e, t = at(round, e.step), before = k || round ? t - when(-1) : 9, after = when(1) - t, own = [], near = new Set();
  const of = n => { const p = pitch(n.s, n.f); return [p, ...(n.bend ? [p + n.bend] : []), ...(n.rel ? [p + n.rel] : [])]; };
  for (const x of e.notes) { if (x.x) continue; const p = of(x), same = own.find(o => o.p[0] === p[0]); if (same) same.n.push(x); else own.push({ p, n: [x] }); }
  for (let j = -5; j < 2; j++) if (j && Math.abs(when(j) - t) < (j < 0 ? .8 : .35)) nth(j).notes.forEach(x => x.x || of(x).forEach(p => near.add(p)));
  const just = new Set(); for (let j = -3; j < 0; j++) if (t - when(j) > .145 && t - when(j) < .3) nth(j).notes.forEach(x => x.x || of(x).forEach(p => just.add(p)));
  return { t, own, near: [...near], w: Math.min(.12, .45 * Math.min(before, after)), again: own.map(o => just.has(o.p[0])), slid: e.notes.some(n => n.leg === 's') };
};

/* ---------- what is remembered ---------- */
const DAYS = [1, 3, 7, 21], round2 = v => Math.round(v * 100) / 100, seen = n => n ? (n[1] + 2) / (n[0] + 2.5) : .8;
RC.ears = st => { const E = st.ear = st.ear || {}; for (const k of ['days', 'notes', 'kinds', 'doubt']) E[k] = E[k] || {}; E.spots = E.spots || []; return E; };
/* one verdict: today's share, this note, this kind of move */
RC.learn = function (st, day, id, key, ok) {
  const E = RC.ears(st), p = RC.pieces[id], m = p && RC.moves(p).get(key), d = E.days[day] = E.days[day] || [0, 0]; d[0] += ok ? 1 : 0; d[1]++; if (!m) return;
  const k = E.kinds[m.kind] = E.kinds[m.kind] || [0, 0]; k[0] = round2(k[0] * .995 + 1); k[1] = round2(k[1] * .995 + (ok ? 1 : 0)); if (p.kind === 'warm') return;
  const N = E.notes[id] = E.notes[id] || {}, n = N[key] = N[key] || [0, 0]; n[0] = round2(LAST(n[0]) + 1); n[1] = round2(LAST(n[1]) + (ok ? 1 : 0));
};
/* the player disagreed: forget what was held against these notes, and after the second time stop judging them */
RC.doubt = (st, id, keys) => { const E = RC.ears(st); for (const k of keys) { if (E.notes[id]) delete E.notes[id][k]; const q = id + ':' + k; E.doubt[q] = (E.doubt[q] || 0) + 1; E.spots = E.spots.filter(s => s.id !== id || s.key !== k); } };
RC.deaf = (st, id, key) => ((st.ear && st.ear.doubt || {})[id + ':' + key] || 0) > 1;
/* the moves in a riff that go wrong too often, worst first */
RC.weak = function (st, id, bar, below) {
  const N = ((st.ear || {}).notes || {})[id], p = RC.pieces[id]; if (!N || !p) return []; const M = RC.moves(p);
  return Object.keys(N).filter(k => M.has(k) && N[k][0] > 2.7 && N[k][0] - N[k][1] > 1.6 && seen(N[k]) < (below || .72) && (bar === undefined || M.get(k).bar === bar)).map(k => Object.assign({ id, key: k, share: N[k][1] / N[k][0], w: seen(N[k]) }, M.get(k))).sort((a, b) => a.w - b.w);
};
const at = (p, m) => p.bars.slice(0, m.bar).reduce((s, b) => s + b.len, 0) + m.t;
/* after playing: new weak moves get a place in the queue, old ones that slipped go back to the start of it */
RC.notice = function (st, day) {
  const E = RC.ears(st); E.spots = E.spots.filter(s => RC.pieces[s.id] && RC.moves(RC.pieces[s.id]).has(s.key)); const next = RC.after(day, 1);
  const all = Object.keys(E.notes).filter(id => RC.pieces[id]).flatMap(id => RC.weak(st, id)).sort((a, b) => a.w - b.w);
  for (const m of all) {
    const p = RC.pieces[m.id], near = E.spots.find(s => s.id === m.id && Math.abs(at(p, RC.moves(p).get(s.key)) - at(p, m)) < p.spb);
    if (near) { if (near.key === m.key && near.gap && near.last !== day) { near.gap = 0; near.due = next; } } else if (E.spots.length < 6) E.spots.push({ id: m.id, key: m.key, gap: 0, due: next });
  }
};
/* the ones to practise today, most forgotten first */
RC.back = (st, day) => ((st.ear || {}).spots || []).filter(s => s.due <= day && RC.pieces[s.id]).sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : a.gap - b.gap).map(s => Object.assign({ spot: s }, RC.moves(RC.pieces[s.id]).get(s.key), { id: s.id, key: s.key })).filter(m => m.name);
RC.met = function (st, s, ok, day) { s.last = day; if (!ok) { s.gap = 0; s.due = RC.after(day, 1); return; } s.gap++; if (s.gap >= DAYS.length) { st.ear.spots = st.ear.spots.filter(x => x !== s); return; } s.due = RC.after(day, DAYS[s.gap]); };

/* a move on its own: where it comes from, up to a bar back, the beat it lands on, and time to breathe */
RC.drill = function (p, key) {
  const m = RC.moves(p).get(key), B = p.spb, bars = p.bars, line = []; let t = 0; for (const [i, b] of bars.entries()) { for (const e of b.ev) line.push({ t: t + e.t, bar: i, e }); t += b.len; }
  const real = line.filter(x => !x.e.ghost && x.e.notes.some(n => !n.x)), k = real.findIndex(x => x.bar === m.bar && x.e.t === m.t), me = real[k], q = real[(k || real.length) - 1], wrap = k ? 0 : t, gap = me.t + wrap - q.t;
  const from = Math.floor(Math.max(me.t + wrap - Math.max(B, Math.min(gap, 4 * B)), 0) / B) * B, to = Math.min(from + (gap > 2 * B ? 5 : 4) * B, Math.floor((me.t + wrap) / B) * B + B * (me.e.len > B || me.e.early ? 2 : 1)), ev = [], chords = [], harm = [];
  for (const w of [0, t]) for (const x of line) { const z = x.t + w; if (z >= from && z < to && !(x.e.early && x !== me && z >= to - B) && ev.every(y => y.t !== z - from)) ev.push(Object.assign({}, x.e, { t: z - from, len: Math.min(x.e.len, to - z), key: x.bar + '.' + x.e.t, notes: x.e.notes.map(n => Object.assign({}, n, { len: Math.min(n.len, to - z) })) })); }
  /* the names of the chords it passes through */
  const name = (list, z) => { let i = 0, y = z % t; while (y >= bars[i].len) y -= bars[i++].len; let c = ''; for (const [a, n] of bars[i][list] || []) if (a <= y || !c) c = n; return c; };
  for (let z = from; z < to; z++) for (const [list, out] of [['chords', chords], ['harm', harm]]) { const c = name(list, z); if (c && (!out.length || out[out.length - 1][1] !== c)) out.push([z - from, c]); }
  const len = Math.ceil((to - from + B) / (2 * B)) * 2 * B; return Object.assign({}, p, { moves: null, bars: [{ len: Math.max(4 * B, len), ev, chords, harm }] });
};

/* ---------- for the page that shows it all ---------- */
RC.heard = function (st, day) {
  const E = RC.ears(st), days = Object.keys(E.days).sort().filter(d => E.days[d][1] >= 10).slice(-30).map(d => ({ day: d, share: E.days[d][0] / E.days[d][1], n: E.days[d][1] }));
  const kinds = Object.keys(E.kinds).filter(k => MOVES[k] && E.kinds[k][0] >= 8).map(k => ({ kind: k, name: MOVES[k], share: E.kinds[k][1] / E.kinds[k][0] })).sort((a, b) => a.share - b.share);
  const spots = E.spots.map(s => { const p = RC.pieces[s.id], m = p && RC.moves(p).get(s.key), n = (E.notes[s.id] || {})[s.key]; return m && { spot: s, id: s.id, key: s.key, name: m.name, bar: m.bar, title: p.title, share: n && n[0] ? n[1] / n[0] : null, due: s.due }; }).filter(Boolean).sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : (a.share || 0) - (b.share || 0));
  return { days, kinds, spots, today: E.days[day] || null };
};
/* the kind of move that goes wrong most often, if there is one */
RC.weakest = st => { const K = (st.ear || {}).kinds || {}; let k = null; for (const x in K) if (K[x][0] >= 12 && K[x][1] / K[x][0] < .85 && (!k || K[x][1] / K[x][0] < K[k][1] / K[k][0])) k = x; return k; };
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
