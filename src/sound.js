/* Sound: recorded guitars through a small amp, a recorded rhythm section, and the clock everything follows. */
(function (root) {
'use strict';
const RC = root.RC;
const TAU = Math.PI * 2, hz = m => 440 * Math.pow(2, (m - 69) / 12);

/* ---------- the recordings: one file, made by tools/pack.py; each take is decoded when it is first needed ---------- */
const kit = RC.kit = {
  sets: null, opening: null, got: new Map(), rnd: 7,
  open(url) { return this.opening = fetch(url).then(r => { if (!r.ok) throw new Error('no recordings'); return r.arrayBuffer(); }).then(b => this.read(b)).catch(() => {}).then(() => { this.opening = null; }); },
  read(b) {
    const n = new DataView(b).getUint32(0, true), sets = {}; this.raw = b; this.base = 4 + n; this.got.clear();
    JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))).forEach(([kind, what, layer, cents, at, len], id) => { const z = (sets[kind] = sets[kind] || {}), y = (z[what] = z[what] || []); (y[layer] = y[layer] || []).push({ id, kind, what, layer, cents, at, len }); });
    for (const k in sets) sets[k].at = Object.keys(sets[k]).map(Number).filter(x => x === x).sort((a, b) => a - b); this.sets = sets;
  },
  /* every take that could answer this call: the nearest recorded note, at the nearest strength */
  takes(kind, what, layer) { const S = this.sets && this.sets[kind]; if (!S) return []; const z = S.at.length ? S.at.reduce((a, b) => Math.abs(b - what) < Math.abs(a - what) ? b : a) : what, L = S[z]; if (!L) return []; let l = Math.min(layer, L.length - 1); while (!L[l]) l++; return L[l]; },
  /* one of them, never the same twice in a row */
  pick(kind, what, layer) { const all = this.takes(kind, what, layer), ok = all.filter(t => this.got.has(t.id)); if (!ok.length) return null; this.rnd = this.rnd * 16807 % 2147483647; const some = ok.length > 1 ? ok.filter(t => t !== all.last) : ok, t = some[this.rnd % some.length]; all.last = t; return { t, b: this.got.get(t.id) }; },
  /* an MP3 starts with a moment of nothing, and browsers differ in how much of it they cut: look for the attack */
  async decode(ctx, t) {
    if (this.got.has(t.id)) return; const buf = await ctx.decodeAudioData(this.raw.slice(this.base + t.at, this.base + t.at + t.len)), d = buf.getChannelData(0); let top = 0, i = 0;
    if (t.kind !== 'cab') { for (let k = 0; k < d.length / 2; k++) top = Math.max(top, Math.abs(d[k])); while (Math.abs(d[i]) < .06 * top) i++; } this.got.set(t.id, { buf, off: Math.max(0, i / buf.sampleRate - .003) });
  },
  need(ctx, list, tidy) {
    const all = [...new Set(list)], keep = new Set(all.map(t => t.id)); let secs = 0; this.got.forEach(x => secs += x.buf.duration);
    if (tidy && secs > 260) [...this.got.keys()].forEach(id => keep.has(id) || this.got.delete(id));      /* a tablet has little memory to spare */
    const todo = all.filter(t => !this.got.has(t.id)); return todo.length ? Promise.all(todo.map(t => this.decode(ctx, t))) : null;
  }
};

/* ---------- a stand-in until the recordings are here: a loop of delay that loses its highs as it rings ---------- */
function pluck(sr, f, o) {
  const n = Math.floor(sr * o.dur), out = new Float32Array(n), w = TAU * f / sr, w3 = TAU * 3000 / sr;
  for (const [det, amp, life] of o.single ? [[1, 1, 1]] : [[1, 1, 1], [1.0007, .4, .7]]) {
    const F = f * det, q = 2 * 6.91 / (o.bright * F) / (w3 * w3);
    const a = Math.min(.72, ((2 * q + 1) - Math.sqrt(4 * q + 1)) / (2 * q));
    const lossAt0 = (1 - a) / Math.sqrt(1 + a * a - 2 * a * Math.cos(w));
    const g = Math.min(.99999, Math.pow(10, -3 / (F * o.t60 * life)) / lossAt0);
    const lag = Math.atan2(a * Math.sin(w), 1 - a * Math.cos(w)) / w;
    const P = sr / F, N = Math.floor(P - lag - .3), fr = P - lag - N;
    const C = Math.sin((1 - fr) * w / 2) / Math.sin((1 + fr) * w / 2);
    const line = new Float32Array(N), K = Math.min(40, Math.floor(.42 * sr / F));
    for (let k = 1; k <= K; k++) {
      const A = Math.sin(Math.PI * k * o.pick) * Math.sin(Math.PI * k * o.pickup) / k * Math.exp(-k * F / o.top);
      const st = TAU * k / N; for (let i = 0; i < N; i++) line[i] += A * Math.cos(st * i);
    }
    let i0 = 0, lp = 0, ax = 0, ay = 0;
    for (let i = 0; i < n; i++) {
      const y = line[i0]; out[i] += amp * y;
      lp = (1 - a) * y + a * lp;
      const v = g * lp, z = C * v + ax - C * ay; ax = v; ay = z;
      line[i0] = z; if (++i0 === N) i0 = 0;
    }
  }
  let e = 0; const m = Math.floor(sr * .12); for (let i = 0; i < m; i++) e += out[i] * out[i];
  const k = o.level / Math.sqrt(e / m), nz = Math.floor(sr * .007), up = Math.floor(sr * .0012), tail = Math.floor(n * .12);
  for (let i = 0; i < n; i++) out[i] *= k;
  let r = 1; const rnd = () => (r = (r * 16807) % 2147483647) / 1073741823.5 - 1;
  for (let i = 0; i < nz; i++) out[i] += rnd() * o.scratch * (1 - i / nz);
  for (let i = 0; i < up; i++) out[i] *= i / up;
  for (let i = 0; i < tail; i++) out[n - 1 - i] *= i / tail;
  return out;
}

/* set: which guitar was recorded; drive: how soon the amp breaks up; tight: bass held back before the amp, so chords stay clear */
const TONES = {
  edge: { set: 'strat', drive: 1.5, push: 1, tight: -4, chorus: 0, wet: .17, gain: .36 },
  fuzz: { set: 'strat', drive: 6, push: 1.4, tight: -7, chorus: 0, wet: .1, gain: .05 },
  city: { set: 'strat', drive: .8, push: .9, tight: -3, chorus: .45, wet: .2, gain: .43 },
  jazz: { set: 'jazz', drive: .8, push: .9, tight: -1, chorus: 0, wet: .16, gain: .09 },
  nylon: { set: 'nylon', drive: .3, push: 1, tight: 0, chorus: 0, wet: .2, gain: .46 },
  funk: { set: 'strat', drive: 1, push: .9, tight: -6, chorus: .1, wet: .08, gain: .36 }
};
/* picked harder, a string is louder and brighter: the recordings hold the big steps, a filter the small ones */
const SETS = {
  strat: { layer: v => v < .6 ? 0 : 1, top: v => v < .6 ? 5200 * Math.pow(2, (v - .6) * 4) : Math.min(14000, 2600 * Math.pow(2, (v - .6) * 8)) },
  jazz: { layer: v => v < .5 ? 0 : v < .78 ? 1 : 2, top: v => 1500 * Math.pow(2, v * 2.8) },
  nylon: { layer: () => 0, top: v => 1300 * Math.pow(2, v * 2.8) }
};
const loud = v => Math.pow(10, v - 1);                       /* half as hard is ten decibels less */

/* ---------- drums, bass, keys: each hit is drawn once into a buffer ---------- */
const HITS = {
  kick: [.32, (t, r) => Math.sin(TAU * (46 * t + 118 / 34 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 11) + r * .25 * Math.exp(-t * 420)],
  snare: [.24, (t, r, h) => h * .55 * Math.exp(-t * 20) + Math.sin(TAU * 186 * t) * .5 * Math.exp(-t * 28)],
  ghost: [.12, (t, r, h) => h * .16 * Math.exp(-t * 34) + Math.sin(TAU * 190 * t) * .1 * Math.exp(-t * 40)],
  hat: [.07, (t, r, h, hh) => hh * .5 * Math.exp(-t * 75)],
  open: [.3, (t, r, h, hh) => hh * .42 * Math.exp(-t * 14)],
  foot: [.06, (t, r, h, hh) => hh * .3 * Math.exp(-t * 60)],
  ride: [1.1, (t, r, h, hh) => (Math.sin(TAU * 3140 * t) + Math.sin(TAU * 4387 * t) * .8 + Math.sin(TAU * 5813 * t) * .7 + Math.sin(TAU * 7411 * t) * .5) * .07 * Math.exp(-t * 5) + hh * .22 * Math.exp(-t * 34)],
  rim: [.1, (t, r, h) => (Math.sin(TAU * 1680 * t) * .55 + Math.sin(TAU * 790 * t) * .5) * Math.exp(-t * 85) + h * .5 * Math.exp(-t * 320)],
  click: [.05, t => Math.sin(TAU * 1500 * t) * Math.exp(-t * 95) * .7],
  tick: [.05, t => Math.sin(TAU * 1050 * t) * Math.exp(-t * 95) * .5]
};
/* 16 columns = one bar (12 for the blues). X = accent, x = normal, o = soft, u = hardly there. bossa, two, plastic, door and lovely were measured on the records named with their songs.
   bass: [step, what, length], what: steps above the root, '3' the third, 'to' a half step below or above the next bar, 'up' the coming chord a moment early. dull: an upright bass, round and without an edge, so the guitar on top stays clear */
const BANDS = {
  castles: { kick: 'X......x..x.....', snare: '....X.......X...', ghost: '.......o.o.....o', hat: 'x.ooX.oox.ooX.oo', bass: [[0, 0, 6], [7, 0, 1], [8, 7, 3], [12, 12, 2], [14, 7, 2]] },
  rock: { kick: 'X.....x.x.......', snare: '....X.......X...', hat: 'x.o.X.o.x.o.X.o.', bass: [[0, 0, 2], [2, 0, 2], [6, 0, 2], [8, 0, 4], [14, 7, 2]] },
  city: { kick: 'X......ox.x.....', snare: '....X.......X...', ghost: '.........o......', hat: 'ooxoooxoooxooo..', open: '..............x.', bass: [[0, 0, 3], [3, 12, 1], [6, 0, 1], [7, 12, 1], [8, 0, 2], [10, 7, 1], [11, 12, 1], [14, 'to', 2]], keys: [[0, 6, .8], [10, 4, .55]] },
  jazz: { ride: 'x...X.o.x...X.o.', foot: '....x.......x...', bass: [[0, 0, 4], [4, '3', 4], [8, 7, 4], [12, 'to', 4]], keys: [[0, 3, .5], [6, 3, .6]] },
  bossa: { kick: 'u...u...u...u...', rim: 'o....o....x..o..', hat: 'xoxoxoxoxoxoxoxo', dull: true, bass: [[0, 0, 3.7], [4, 7, 3.7], [8, 0, 3.7], [12, 7, 3.7]] },
  two: { kick: 'X...o..xX...o..u', snare: '....X..o....X...', hat: 'x.o.x.o.x.o.x.o.', open: '.......o........', bass: [[0, 0, 6], [7, 'up', 1], [8, 0, 7]], keys: [[0, 3, .6], [4, 3, .5], [8, 3, .6], [12, 3, .5]] },
  plastic: { kick: 'x.Xo.x.Xx......o', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: [[0, 0, 2], [2, 0, 1], [3, 12, 2], [5, 0, 2], [7, 12, 1], [8, 0, 4], [15, 'up', 1]], keys: [[0, 3, .5], [8, 6, .5]] },
  door: { kick: 'X.o.....X.o.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: [[0, 0, 4], [4, 0, 2], [6, 12, 1], [8, 0, 4], [12, 0, 2], [14, 'up', 1.5]], keys: [[0, 6, .6], [8, 5, .5]] },
  lovely: { kick: 'X.....o.X.....o.', snare: '....X.......X...', hat: 'x.o.X.o.x.o.X.o.', bass: [[0, 0, 5], [6, 0, 1], [8, 0, 5], [14, 'up', 2]], keys: [[0, 3, .4], [4, 3, .6], [8, 3, .4], [12, 3, .6]] },
  blues: { kick: 'X....ox.....', snare: '...X.....X..', hat: 'xooxooxooxoo', bass: [[0, 0, 3], [3, 7, 2], [5, 9, 1], [6, 12, 3], [9, 7, 3]], keys: [[0, 12, .5]] },
  funk: { kick: 'X.x....o..x.....', snare: '....X.......X...', ghost: '.......o.o.....o', hat: 'xoxoXoxoxoxoXoxo', bass: [[0, 0, 2], [3, 12, 1], [6, 10, 1], [7, 12, 1], [10, 0, 1], [11, 0, 1], [14, 10, 1], [15, 11, 1]] },
  beat: { kick: 'X.......x.......', snare: '....X.......X...', hat: 'x.o.x.o.x.o.x.o.' }
};
const HOW = { X: .96, x: .8, o: .52, u: .3 }, VOL = { kick: .5, snare: .5, ghost: .5, rim: .27, hat: .22, open: .2, foot: .16, ride: .24 };
const KEYS = { '': [4, 7, 12], m: [3, 7, 12], maj7: [4, 7, 11, 14], m7: [3, 7, 10, 12], m9: [3, 7, 10, 14], m6: [3, 7, 9, 12], m7b5: [3, 6, 10, 12], 7: [4, 7, 10, 12], 9: [4, 7, 10, 14], 11: [5, 7, 10, 14], 13: [4, 9, 10, 14], 6: [4, 7, 9, 12], '6/9': [4, 7, 9, 14], '7#9': [4, 10, 15], '7b9': [4, 7, 10, 13], '7b5': [4, 6, 10, 12] };

/* ---------- timeline of a loop: what happens at which step ---------- */
RC.timeline = function (p, a, b) {
  const items = [], ev = [], capo = p.capo || 0; let t0 = 0; const starts = [];
  const last = {}, band = BANDS[p.band];
  for (let i = a; i <= b; i++) {
    const bar = p.bars[i]; starts.push(t0);
    for (const e of bar.ev) {
      const E = { i: ev.length, bar: i, at: i + '.' + e.t, key: e.key || i + '.' + e.t, step: t0 + e.t, len: e.len, ghost: !!e.ghost, v: e.v === undefined ? .7 : e.v, notes: e.notes.map(n => Object.assign({}, n, { start: t0 + e.t, end: t0 + e.t + n.len })) };
      for (const n of E.notes) {
        const l = last[n.s];
        if (l) { if (n.leg === 's' && !l.x && l.end >= n.start - 1e-6) { l.next = n; n.chained = true; } l.end = Math.min(l.end, n.start); }
        if (n.leg && (!l || l.x || l.end < n.start - 1e-6)) n.leg = '';
        last[n.s] = n;
      }
      const hand = p.hand === 8 ? e.t / (p.spb / 2) : p.hand === 16 ? e.t : -1;
      E.dir = hand >= 0 && Number.isInteger(hand) && E.notes.some(n => !n.leg) ? (hand % 2 ? 'up' : 'down') : '';
      ev.push(E); items.push({ t: E.step, k: 'g', e: E });
    }
    const beats = Math.round(bar.len / p.spb);
    for (let q = 0; q < beats; q++) items.push({ t: t0 + q * p.spb, k: 'c', hi: q === 0 });
    if (band) {      /* a longer bar starts the pattern again, a shorter one cuts it off */
      /* every fourth time round, the drummer leads into the top */
      const W = 4 * p.spb, again = Array.from({ length: Math.ceil(bar.len / W) }, (_, k) => k * W), roll = i === b && band.snare && t0 > 0 && bar.len > p.spb, at0 = bar.len - p.spb;
      for (const d of Object.keys(HITS)) if (band[d]) for (const w of again) [...band[d]].forEach((c, z) => { const s = z + w; if (c !== '.' && s < bar.len) items.push({ t: t0 + s, k: 'd', d, v: HOW[c], not: roll && s >= at0 && d !== 'kick' }); });
      if (roll) (p.spb === 3 ? [.6, .75, .95] : [.55, .5, .75, .95]).forEach((v, k) => items.push({ t: t0 + at0 + k, k: 'd', d: 'snare', v, only: true }));
      if (bar.harm.length) {
      const at = s => { let h = bar.harm[0]; for (const x of bar.harm) if (x[0] <= s) h = x; return h; };
      const nextBar = p.bars[i === b ? a : i + 1], next = RC.chord((nextBar.harm[0] || bar.harm[0])[1]);
      const low = r => { let m = 24 + r; while (m < 28) m += 12; return m; };
      if (p.bassRiff && bar.ev.length) for (const e of bar.ev) {
        const n = e.notes[0]; if (e.ghost) continue;
        items.push({ t: t0 + e.t, k: 'b', m: (e.notes.length > 2 ? 28 : RC.OPEN[n.s] + n.f - 12) + capo, len: e.len, v: e.v === undefined ? .8 : e.v });
      } else if (band.bass) {
        /* a new chord is announced by its lowest note. When the chords come faster than two to a bar, there is time for nothing else */
        const line = bar.harm.length > 2 ? bar.harm.map((h, k) => [h[0], 0, (k + 1 < bar.harm.length ? bar.harm[k + 1][0] : bar.len) - h[0]]) : again.flatMap(w => band.bass.map(([z, deg, long]) => [z + w, deg, long])); let was = null;
        for (const [s, plan, long] of line) {
          const len = Math.min(long, bar.len - s); if (len <= 0) continue; const h = at(s), c = RC.chord(h[1]), r = low(c.bass), minor = c.q[0] === 'm' && !c.q.startsWith('maj');
          const deg = plan === 'to' || plan === 'up' || plan === 12 ? plan : h !== was || c.bass !== c.root ? 0 : plan === 7 && /b5/.test(c.q) ? 6 : plan === '3' ? (minor ? 3 : 4) : plan; was = h;
          let m = deg === 'up' ? low(s + long < bar.len ? RC.chord(at(s + long)[1]).bass : next.bass) : deg === 'to' ? (() => { const g = low(next.bass); return g + (g > r ? -1 : 1); })() : r + deg;
          if (m > 50) m -= 12; items.push({ t: t0 + s, k: 'b', m: m + capo, len, v: s === 0 ? .92 : s % p.spb ? .7 : .8, dull: band.dull });
        }
      }
      for (const w of again) for (const [z, long, v] of band.keys || []) {
        const s = z + w, len = Math.min(long, bar.len - s); if (len <= 0) continue; const c = RC.chord(at(s)[1]), iv = KEYS[c.q]; if (iv) items.push({ t: t0 + s, k: 'k', ms: iv.map(x => { let m = 48 + c.root + x; while (m > 71) m -= 12; while (m < 57) m += 12; return m + capo; }), len, v });
      }
      }
    }
    t0 += bar.len;
  }
  items.sort((x, y) => x.t - y.t);
  return { len: t0, items, ev, starts };
};
/* swing: the second half of each pair comes late */
RC.warp = (sw, s) => { if (!sw) return s; const [u, r] = sw, P = 2 * u, b = Math.floor(s / P) * P, x = s - b; return b + (x <= u ? x / u * r * P : r * P + (x - u) / u * (1 - r) * P); };
RC.unwarp = (sw, y) => { if (!sw) return y; const [u, r] = sw, P = 2 * u, b = Math.floor(y / P) * P, z = y - b, k = r * P; return b + (z <= k ? z / k * u : u + (z - k) / (P - k) * u); };

/* ---------- the instrument rig, on a live or an offline audio context ---------- */
class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.cache = new Map(); this.voice = {}; this.live = new Set(); this.heads = {}; this.r = 11;
    const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const eq = (type, f, q, gain) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; if (gain) n.gain.value = gain; return n; };
    this.out = g(.9); const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .16; lim.knee.value = 6;
    lim.connect(this.out); this.out.connect(ctx.destination); this.mix = lim;
    this.guide = g(1); this.band = g(1); this.click = g(0);
    [this.guide, this.band, this.click].forEach(n => n.connect(lim));
    const verb = ctx.createConvolver(), L = Math.floor(ctx.sampleRate * 1.2), ir = ctx.createBuffer(2, L, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0, r = 7 + c; for (let i = 0; i < L; i++) { r = (r * 16807) % 2147483647; const k = i / L; lp += (r / 1073741823.5 - 1 - lp) * (.5 - .38 * k); d[i] = lp * Math.pow(1 - k, 3.2) * .5; } }
    verb.buffer = ir; this.send = g(.15); this.send.connect(verb); verb.connect(this.guide);
    /* guitar in, a little bass held back, the amp breaking up, the speaker */
    this.amp = g(1); this.tight = eq('lowshelf', 220); const hp = eq('highpass', 70, .7); this.lvl = g(1); this.amp.connect(hp); hp.connect(this.tight);
    this.plain = eq('peaking', 2500, .8, 3); const p1 = eq('lowpass', 5000, .6), p2 = eq('lowpass', 5000, .6); this.plain.connect(p1); p1.connect(p2); p2.connect(this.lvl);
    this.lvl.connect(this.guide); this.lvl.connect(this.send);
    this.cho = g(0); this.lvl.connect(this.cho);
    for (const [d, rate, pan] of [[.011, .7, -.7], [.016, .93, .7]]) {
      const dl = ctx.createDelay(.05), lfo = ctx.createOscillator(), dep = g(.0022), pn = ctx.createStereoPanner ? ctx.createStereoPanner() : g(1);
      dl.delayTime.value = d; lfo.frequency.value = rate; lfo.connect(dep); dep.connect(dl.delayTime); lfo.start(); if (pn.pan) pn.pan.value = pan;
      this.cho.connect(dl); dl.connect(pn); pn.connect(this.guide);
    }
    this.bassIn = g(.62); const bl = eq('lowpass', 1400, .5); this.bassIn.connect(bl); bl.connect(this.band); this.dull = eq('lowpass', 260, .6); this.dull.connect(this.bassIn);
    this.keysIn = g(.2); this.keysIn.connect(this.band); this.drumsIn = g(1); this.drumsIn.connect(this.band); this.drumsIn.connect(this.send);
    this.tune = 0; this.tone('edge');
  }
  chance() { this.r = this.r * 16807 % 2147483647; return this.r / 2147483647; }
  tone(name) {
    const t = TONES[name] || TONES.edge, c = kit.takes('cab', TONES[name] ? name : 'edge', 0)[0], cab = c && kit.got.get(c.id), key = name + (cab ? '' : ' plain');
    if (this.toneKey === key) return; this.toneKey = key; this.sound = t; if (this.head) this.tight.disconnect(this.head);
    let h = this.heads[key];
    if (!h) {                                                /* a curve may only be set once per node */
      h = this.heads[key] = this.ctx.createWaveShaper(); h.oversample = '4x'; const c = new Float32Array(4097), k = 1 / Math.tanh(t.drive);
      for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 4 * t.drive; c[i] = Math.tanh(x < 0 ? x : x * (1 + .12 * Math.min(1, x))) * k; } h.curve = c;
      if (cab) { const v = this.ctx.createConvolver(); v.normalize = false; v.buffer = cab.buf; h.connect(v); v.connect(this.lvl); } else h.connect(this.plain);
    }
    this.head = h; this.tight.connect(h); this.tight.gain.value = t.tight; this.amp.gain.value = t.push / 4;
    this.cho.gain.value = t.chorus; this.send.gain.value = t.wet; this.lvl.gain.value = t.gain;
  }
  buf(key, make) {
    let b = this.cache.get(key); if (b) return b;
    const d = make(this.ctx.sampleRate); b = this.ctx.createBuffer(1, d.length, this.ctx.sampleRate); b.copyToChannel(d, 0); this.cache.set(key, b); return b;
  }
  pitch(s, f) { return RC.OPEN[s] + f + this.tune + (this.alt ? this.alt[s] : 0); }
  /* the string to sound when it is picked this hard */
  string(s, f, v) {
    const m = this.pitch(s, f), S = SETS[this.sound.set], got = kit.pick(this.sound.set, m, S.layer(v));
    if (got) return { b: got.b.buf, off: got.b.off, rate: Math.pow(2, (m - got.t.what - got.t.cents / 100) / 12), top: S.top(v) };
    const up = Math.pow(2, f / 12);
    return { b: this.buf('g' + s + '.' + f + '.' + m, sr => pluck(sr, hz(m), { dur: 4, t60: 6.5 - (m - 40) * .06, bright: 1.15 - (m - 40) * .013, pick: Math.min(.45, .13 * up), pickup: Math.min(.5, .23 * up), top: 5200, level: .17, scratch: .035 })), off: 0, rate: 1, top: 900 * Math.pow(2, v * 3.6) };
  }
  drum(d, v) {
    const got = v === undefined ? null : kit.pick('drum', d === 'ghost' ? 'snare' : d, d === 'snare' ? (v < .6 ? 0 : v < .85 ? 1 : 2) : v < .7 ? 0 : 1); if (got) return got.b;
    return { off: 0, buf: this.buf('d' + d, sr => { const [len, fn] = HITS[d], n = Math.floor(sr * len), o = new Float32Array(n); let r = 11, p = 0, q = 0; for (let i = 0; i < n; i++) { r = (r * 16807) % 2147483647; const x = r / 1073741823.5 - 1, h = x - p; p = x; const hh = h - q; q = h; o[i] = fn(i / sr, x, h * .7, hh * .45) * Math.min(1, (n - i) / 200); } return o; }) };
  }
  bassNote(m, v) {
    const got = kit.pick('bass', m, v < .85 ? 0 : 1); if (got) return { b: got.b.buf, off: got.b.off, rate: Math.pow(2, (m - got.t.what - got.t.cents / 100) / 12) };
    return { b: this.buf('b' + m, sr => pluck(sr, hz(m), { dur: 2.4, t60: 3.2, bright: .5, pick: .21, pickup: .3, top: 2600, level: .24, scratch: .01, single: true })), off: 0, rate: 1 };
  }
  key(m) { return this.buf('k' + m, sr => { const n = Math.floor(sr * 2.6), o = new Float32Array(n), f = hz(m); for (let i = 0; i < n; i++) { const t = i / sr; o[i] = Math.sin(TAU * f * t + 1.1 * Math.exp(-t * 3.2) * Math.sin(TAU * f * t) + .22 * Math.exp(-t * 18) * Math.sin(TAU * f * 14 * t)) * Math.exp(-t * 1.5) * Math.min(1, t * 300) * Math.min(1, (n - i) / 2000) * .5; } return o; }); }
  ghostHit(s) {
    const got = kit.pick('mute', Math.min(4, s), 0); if (got) return got.b;
    return { off: 0, buf: this.buf('x' + s, sr => { const n = Math.floor(sr * .07), o = new Float32Array(n); let r = 31 + s * 17, lp = 0, l2 = 0; for (let i = 0; i < n; i++) { r = (r * 16807) % 2147483647; const x = r / 1073741823.5 - 1, t = i / sr; lp += (x - lp) * .3; l2 += (lp - l2) * .05; o[i] = (lp - l2) * .42 * Math.exp(-t * 62) * Math.min(1, t * 1500) + Math.sin(TAU * (150 + s * 38) * t) * .05 * Math.exp(-t * 50); } return o; }) };
  }

  hit(buffer, to, t, vol, dur, off, rate) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buffer; if (rate) s.playbackRate.value = rate; g.gain.setValueAtTime(vol, t);
    s.connect(g); g.connect(to); s.start(t, off || 0);
    if (dur) { g.gain.setTargetAtTime(0, t + dur, .03); s.stop(t + dur + .3); }
    return this.keep({ s, g });
  }
  keep(v) { this.live.add(v); v.s.onended = () => this.live.delete(v); return v; }
  hush() { const t = this.ctx.currentTime; for (const v of this.live) this.choke(v, t); this.live.clear(); this.voice = {}; }
  choke(v, t) { if (!v) return; try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .006); v.s.stop(t + .08); } catch (e) { /* already over */ } }

  /* one guitar event; at(step) gives the time of any step of this round */
  guitar(E, at) {
    const t = at(E.step), up = E.dir === 'up', order = [...E.notes].sort((a, b) => up ? b.s - a.s : a.s - b.s), V = Math.max(.15, Math.min(1, E.v + (this.chance() - .5) * .08));
    const gap = order.length > 2 ? (up ? .005 : .009) - .003 * V : .003, share = 1 / Math.pow(order.length, .42);
    order.forEach((n, i) => {
      if (n.chained) return;                               // already part of an earlier slide
      const T = t + (n.leg ? 0 : i * gap), h = n.leg === 'h', v = Math.max(.12, (n.v === undefined ? V : n.v) - (h ? .12 : 0) - (order.length > 2 ? i * .025 : 0));
      this.choke(this.voice[n.s], T); this.voice[n.s] = null;
      if (n.x) { const x = this.ghostHit(n.s); this.hit(x.buf, this.amp, T, loud(v) * 1.5, 0, x.off); return; }
      const w = this.string(n.s, n.f, h ? Math.min(v, .58) : v), src = this.ctx.createBufferSource(), g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter(), k0 = share * loud(v);
      lp.type = 'lowpass'; lp.Q.value = .5; lp.frequency.value = w.top; src.buffer = w.b; g.gain.setValueAtTime(h ? 0 : k0, T); if (h) g.gain.linearRampToValueAtTime(k0, T + .005);
      const rate = src.playbackRate, b = w.rate; let r0 = 1, q = n, end = at(n.end), from = T; rate.setValueAtTime(b, T);
      if (n.bend) { const k = Math.pow(2, n.bend / 12), d = Math.min(.16, (end - T) * .35); rate.setValueAtTime(b, T + .03); rate.exponentialRampToValueAtTime(b * k, T + .03 + d); r0 = k; }
      if (n.rel) { const k = Math.pow(2, n.rel / 12); rate.setValueAtTime(b * k, T); rate.exponentialRampToValueAtTime(b, T + Math.min(.16, (end - T) * .4)); }
      while (q.next) {                                     // slides keep the same string ringing
        const m = q.next, arrive = at(m.start), go = Math.max(from + .02, arrive - Math.min(.15, (arrive - from) * .55)), r1 = Math.pow(2, (m.f - n.f) / 12);
        rate.setValueAtTime(b * r0, go); rate.exponentialRampToValueAtTime(b * r1, arrive); r0 = r1; q = m; from = arrive; end = at(m.end);
      }
      if (q.vib) for (let k = 0, x = from + Math.min(.25, (end - from) * .35); x < end + .05; k++, x += .048) rate.linearRampToValueAtTime(b * r0 * (1 + [0, .011, 0, -.011][k % 4]), x);
      g.gain.setTargetAtTime(0, Math.max(T + .03, end - .012), .022); src.connect(lp); lp.connect(g); g.connect(this.amp);
      src.start(T, w.off + (h ? .012 : 0)); src.stop(end + .25); this.voice[n.s] = this.keep({ s: src, g });
    });
  }
  item(x, at) {
    const t = at(x.t);
    if (x.k === 'g') this.guitar(x.e, at);
    else if (x.k === 'd') { const v = Math.min(1, x.v + (this.chance() - .5) * .08), h = this.drum(x.d, v); this.hit(h.buf, this.drumsIn, t, VOL[x.d] * loud(v), 0, h.off); }
    else if (x.k === 'b') { const w = this.bassNote(x.m + this.tune, x.v); this.hit(w.b, x.dull ? this.dull : this.bassIn, t, loud(.4 + .6 * x.v) * (x.dull ? 1.25 : 1), at(x.t + x.len) - t - .02, w.off, w.rate); }
    else if (x.k === 'k') x.ms.forEach(m => this.hit(this.key(m + this.tune), this.keysIn, t, x.v, at(x.t + x.len) - t));
    else if (x.k === 'c') this.hit(this.drum(x.hi ? 'click' : 'tick').buf, this.click, t, .5);
  }
  /* gets everything a loop needs ready; hands back a promise if some of it is still to be decoded */
  warm(tl, tone) {
    const name = TONES[tone] ? tone : 'edge', S = SETS[TONES[name].set], list = [...kit.takes('cab', name, 0)], drums = kit.sets && kit.sets.drum;
    for (const x of tl.items) {
      if (x.k === 'g') for (const n of x.e.notes) { if (n.x) list.push(...kit.takes('mute', Math.min(4, n.s), 0)); else if (!n.chained) for (const d of [-.2, 0, .04]) list.push(...kit.takes(TONES[name].set, this.pitch(n.s, n.f), S.layer(Math.max(0, x.e.v + d)))); }
      else if (x.k === 'd' && drums) for (let l = 0; l < 3; l++) list.push(...kit.takes('drum', x.d === 'ghost' ? 'snare' : x.d, l));
      else if (x.k === 'b') list.push(...kit.takes('bass', x.m + this.tune, x.v < .85 ? 0 : 1));
      else if (x.k === 'k') x.ms.forEach(m => this.key(m + this.tune));
    }
    this.drum('click'); this.drum('tick'); const wait = kit.sets ? kit.need(this.ctx, list, true) : null; if (!wait) { this.tone(name); return null; } return wait.then(() => this.tone(name));
  }
}
RC.Rig = Rig;

/* a tablet wants to know whether a page only plays or also listens */
RC.mic = { users: new Set(), use(who, on) { this.users[on ? 'add' : 'delete'](who); try { if (navigator.audioSession) navigator.audioSession.type = this.users.size ? 'play-and-record' : 'playback'; } catch (e) { /* older Safari */ } } };

/* ---------- the clock: count-in, loops, tempo changes ---------- */
class Player {
  constructor() { this.ctx = null; this.on = false; this.t0 = null; this.ended = null; this.heed = null; this.low = true; }
  now() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000; }
  /* must be called from a tap: that is when a tablet lets a page make sound */
  unlock() {
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      RC.mic.use(this, false);
      this.ctx = new AC({ latencyHint: 'interactive' }); this.rig = new Rig(this.ctx); this.rig.tune = this.tune || 0;
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  }
  setTune(semis) { this.tune = semis; if (this.rig) this.rig.tune = semis; }
  /* o: a, b (bars), bpm, loops (0 = endless), guide, band, lead (count-in) */
  load(p, o) {
    this.stop(); this.p = p; Object.assign(this, { a: o.a, b: o.b, bpm: o.bpm, loops: o.loops || 0 });
    this.tl = RC.timeline(p, o.a, o.b); this.prep();
    this.muted = false; this.only = 0; this.setGuide(o.guide !== false); this.setBand(!!o.band); this.held = null;
  }
  /* the takes this loop needs; still being decoded while this.getting is set */
  prep() {
    this.getting = null; if (!this.rig || !this.p) return; this.rig.alt = this.p.alt; if (this.rig.cache.size > 140) this.rig.cache.clear();
    const w = this.rig.warm(this.tl, this.p.tone), done = () => { if (this.getting === w) this.getting = null; }; if (w) { this.getting = w; w.then(done, done); }
  }
  get spStep() { return 60 / this.bpm / this.p.spb; }
  get loopSecs() { return this.tl.len * this.spStep; }
  play(lead) {
    if (!this.p) return; if (this.ctx && this.ctx.state !== 'running') this.ctx.resume();
    this.on = true; this.t0 = null; const turn = this.turn = {}, go = () => { if (this.turn === turn) this.begin(lead); };
    const w = this.rig && (this.getting || (kit.opening && kit.opening.then(() => { this.prep(); return this.getting; })));   /* on a slow line, start with the stand-in rather than never */
    if (w) Promise.race([w, new Promise(ok => setTimeout(ok, 6000))]).then(go, go); else go();
  }
  begin(lead) {
    const wait = .12, beats = lead === false ? 0 : 4, beat = 60 / this.bpm; if (!this.muted) { this.setGuide(this.guideOn); this.setBand(this.bandOn); }
    this.t0 = this.now() + wait + beats * beat; this.leadFrom = this.t0 - beats * beat; this.beats = beats; this.round = 0; this.i = 0;
    if (this.rig) for (let q = 0; q < beats; q++) this.rig.hit(this.rig.drum(q ? 'tick' : 'click').buf, this.rig.mix, this.leadFrom + q * beat, .6);
    if (this.began) { const f = this.began; this.began = null; f(this.t0); }
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 25); this.tick();
  }
  at(round, step) { return this.t0 + round * this.loopSecs + RC.warp(this.p.swing, step) * this.spStep; }
  tick() {
    if (!this.on) return; const edge = this.now() + .2;
    for (let guard = 0; guard < 400; guard++) {
      if (this.loops && this.round >= this.loops) { if (this.now() >= this.t0 + this.loops * this.loopSecs + .02) { this.stop(); if (this.ended) this.ended(); } return; }
      const x = this.tl.items[this.i], r = this.round;
      if (!x) { this.i = 0; this.round++; continue; }
      if (this.at(r, x.t) > edge) return;
      if (this.rig && this.at(r, x.t) > this.now() - .05 && !(r % 4 === 3 ? x.not : x.only)) { const mine = x.k === 'g' && (!this.guideOn || (this.only && r >= this.only)); if (!mine) this.rig.item(x, s => Math.max(this.now(), this.at(r, s))); else if (this.heed) this.heed(x.e, this.at(r, x.t), r); }
      this.i++;
    }
  }
  stop() {
    this.on = false; this.turn = this.began = null; clearInterval(this.timer);
    if (this.rig) this.rig.hush();
  }
  setBpm(v) {
    v = Math.max(30, Math.min(200, Math.round(v))); if (!this.p) return;
    if (this.on && this.t0 !== null) { const n = this.now(), done = (n - this.t0) / this.loopSecs; this.bpm = v; this.t0 = n - done * this.loopSecs; if (done < 0) this.leadFrom = this.t0 - this.beats * 60 / v; } else this.bpm = v;
  }
  bus(node, on) { if (node) { const t = this.now(); node.gain.cancelScheduledValues(t); node.gain.setTargetAtTime(on, t, .02); } }
  /* the app's guitar; with only = n it plays n times round and then leaves the riff to you */
  setGuide(on) { this.guideOn = on; if (this.rig) this.bus(this.rig.guide, on ? 1 : 0); }
  setBand(on) { this.bandOn = on; if (this.rig) { this.bus(this.rig.band, on ? 1.05 : 0); this.bus(this.rig.click, on ? 0 : 1); } }
  /* bass and keys share their notes with the guitar: while someone is listening through the microphone, they keep out of the way */
  setLow(on) { this.low = on; if (this.rig) { this.bus(this.rig.bassIn, on ? .62 : 0); this.bus(this.rig.keysIn, on ? .2 : 0); } }
  /* the picture runs on, silently: something else is being heard in step with it */
  mute() { this.muted = true; if (this.rig) [this.rig.guide, this.rig.band, this.rig.click].forEach(n => this.bus(n, 0)); }
  /* where the ear is now: {lead: beats still to count} or {round, step} */
  where() {
    if (!this.on || this.t0 === null) return null; const late = this.ctx ? Math.min(.3, this.ctx.outputLatency || this.ctx.baseLatency || 0) : 0, p = performance.now() / 1000, gap = this.now() - p;
    /* the audio clock moves in small jumps; follow it with the smooth screen clock */
    this.off = this.off === undefined || Math.abs(gap - this.off) > .05 ? gap : this.off + (gap - this.off) * .03; const n = p + this.off - late;
    if (n < this.t0) return { lead: Math.max(1, Math.min(4, Math.floor((n - this.leadFrom) / (60 / this.bpm)) + 1)), step: (n - this.t0) / this.spStep, round: -1 };
    const L = this.loopSecs, r = Math.floor((n - this.t0) / L); return { round: r, step: RC.unwarp(this.p.swing, ((n - this.t0) - r * L) / this.spStep) };
  }
  tap(s, f) {
    this.unlock(); const R = this.rig; if (!R) return; const play = () => { this.bus(R.guide, 1); const t = this.now() + .005, w = R.string(s, f, .8); R.choke(R.voice[s], t); R.voice[s] = R.hit(w.b, R.amp, t, .7, 2.2, w.off, w.rate); };
    const w = kit.sets && kit.need(this.ctx, [...kit.takes(R.sound.set, R.pitch(s, f), 1), ...(kit.takes('cab', R.toneKey.split(' ')[0], 0))]); if (w) w.then(() => { R.tone(R.toneKey.split(' ')[0]); play(); }, play); else play();
  }
}
RC.Player = Player;
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
