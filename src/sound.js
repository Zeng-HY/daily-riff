/* Sound: a plucked-string model through a small amp, a band for each style, and the clock everything follows. */
(function (root) {
'use strict';
const RC = root.RC;
const TAU = Math.PI * 2, hz = m => 440 * Math.pow(2, (m - 69) / 12);

/* ---------- one plucked string: a loop of delay that loses its highs as it rings ---------- */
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

const TONES = {
  edge: { drive: 2.4, low: 0, mid: 3, top: 5200, chorus: 0, wet: .17, gain: .92 },
  fuzz: { drive: 9, low: 2, mid: 5, top: 4200, chorus: 0, wet: .12, gain: .62 },
  city: { drive: 1.1, low: -3, mid: 3, top: 7600, chorus: .5, wet: .2, gain: 1.25 },
  jazz: { drive: 1.2, low: 2, mid: -2, top: 2100, chorus: 0, wet: .16, gain: 1.35 },
  funk: { drive: 1.7, low: -3, mid: 4, top: 6800, chorus: .12, wet: .08, gain: 1.08 }
};

/* ---------- drums, bass, keys: each hit is drawn once into a buffer ---------- */
const HITS = {
  kick: [.32, (t, r) => Math.sin(TAU * (46 * t + 118 / 34 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 11) + r * .25 * Math.exp(-t * 420)],
  snare: [.24, (t, r, h) => h * .55 * Math.exp(-t * 20) + Math.sin(TAU * 186 * t) * .5 * Math.exp(-t * 28)],
  ghost: [.12, (t, r, h) => h * .16 * Math.exp(-t * 34) + Math.sin(TAU * 190 * t) * .1 * Math.exp(-t * 40)],
  hat: [.07, (t, r, h, hh) => hh * .5 * Math.exp(-t * 75)],
  open: [.3, (t, r, h, hh) => hh * .42 * Math.exp(-t * 14)],
  foot: [.06, (t, r, h, hh) => hh * .3 * Math.exp(-t * 60)],
  ride: [1.1, (t, r, h, hh) => (Math.sin(TAU * 3140 * t) + Math.sin(TAU * 4387 * t) * .8 + Math.sin(TAU * 5813 * t) * .7 + Math.sin(TAU * 7411 * t) * .5) * .07 * Math.exp(-t * 5) + hh * .22 * Math.exp(-t * 34)],
  click: [.05, t => Math.sin(TAU * 1500 * t) * Math.exp(-t * 95) * .7],
  tick: [.05, t => Math.sin(TAU * 1050 * t) * Math.exp(-t * 95) * .5]
};
/* 16 columns = one bar (12 for the blues). x = hit, o = soft */
const BANDS = {
  castles: { kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.xox.xox.xox.xo', bass: [[0, 0, 6], [7, 0, 1], [8, 7, 3], [12, 12, 2], [14, 7, 2]] },
  rock: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: [[0, 0, 2], [2, 0, 2], [6, 0, 2], [8, 0, 4], [14, 7, 2]] },
  city: { kick: 'x......xx.x.....', snare: '....x.......x...', hat: 'ooxoooxoooxooox.', open: '..............x.', bass: [[0, 0, 3], [3, 12, 1], [6, 0, 1], [7, 12, 1], [8, 0, 2], [10, 7, 1], [11, 12, 1], [14, 'to', 2]], keys: [[0, 6, .8], [10, 4, .55]] },
  jazz: { ride: 'x...x.x.x...x.x.', foot: '....x.......x...', bass: [[0, 0, 4], [4, '3', 4], [8, 7, 4], [12, 'to', 4]], keys: [[0, 3, .5], [6, 3, .6]] },
  blues: { kick: 'x....ox.....', snare: '...x.....x..', hat: 'xooxooxooxoo', bass: [[0, 0, 3], [3, 7, 2], [5, 9, 1], [6, 12, 3], [9, 7, 3]], keys: [[0, 12, .5]] },
  funk: { kick: 'x.x....x..x.....', snare: '....x.......x...', ghost: '.......x.x.....x', hat: 'xoxoxoxoxoxoxoxo', bass: [[0, 0, 2], [3, 12, 1], [6, 10, 1], [7, 12, 1], [10, 0, 1], [11, 0, 1], [14, 10, 1], [15, 11, 1]] },
  beat: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' }
};
const VOL = { kick: .95, snare: .7, ghost: .7, hat: .32, open: .3, foot: .4, ride: .5 };
const KEYS = { maj7: [4, 7, 11, 14], m7: [3, 7, 10, 12], 7: [4, 7, 10, 12], 9: [4, 7, 10, 14], 13: [4, 9, 10, 14], '6/9': [4, 7, 9, 14], '7#9': [4, 10, 15] };

/* ---------- timeline of a loop: what happens at which step ---------- */
RC.timeline = function (p, a, b) {
  const items = [], ev = []; let t0 = 0; const starts = [];
  const last = {};
  for (let i = a; i <= b; i++) {
    const bar = p.bars[i]; starts.push(t0);
    for (const e of bar.ev) {
      const E = { bar: i, step: t0 + e.t, len: e.len, ghost: !!e.ghost, notes: e.notes.map(n => Object.assign({}, n, { start: t0 + e.t, end: t0 + e.t + n.len })) };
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
    const band = BANDS[p.band];
    if (band && bar.len === 4 * p.spb) {
      for (const d of Object.keys(HITS)) if (band[d]) [...band[d]].forEach((c, s) => { if (c !== '.') items.push({ t: t0 + s, k: 'd', d, v: VOL[d] * (c === 'o' ? .4 : 1) }); });
      if (bar.harm.length) {
      const at = s => { let h = bar.harm[0]; for (const x of bar.harm) if (x[0] <= s) h = x; return RC.chord(h[1]); };
      const nextBar = p.bars[i === b ? a : i + 1], next = RC.chord((nextBar.harm[0] || bar.harm[0])[1]);
      const low = r => { let m = 24 + r; while (m < 28) m += 12; return m; };
      if (p.bassRiff) for (const e of bar.ev) {
        const n = e.notes[0]; if (e.ghost) continue;
        items.push({ t: t0 + e.t, k: 'b', m: e.notes.length > 2 ? 28 : RC.OPEN[n.s] + n.f - 12, len: e.len, v: .9 });
      } else for (const [s, deg, len] of band.bass || []) {
        const c = at(s), r = low(c.root), minor = c.q[0] === 'm' && !c.q.startsWith('maj');
        let m = deg === 'to' ? (() => { const g = low(next.root); return g + (g > r ? -1 : 1); })() : r + (deg === '3' ? (minor ? 3 : 4) : deg);
        if (m > 50) m -= 12; items.push({ t: t0 + s, k: 'b', m, len, v: s === 0 ? 1 : .8 });
      }
      for (const [s, len, v] of band.keys || []) {
        const c = at(s), iv = KEYS[c.q]; if (iv) items.push({ t: t0 + s, k: 'k', ms: iv.map(x => { let m = 48 + c.root + x; while (m > 71) m -= 12; while (m < 57) m += 12; return m; }), len, v });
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
    this.ctx = ctx; this.cache = new Map(); this.voice = {}; this.live = new Set();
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
    this.amp = g(1); this.shapes = {};
    this.low = eq('lowshelf', 180); this.mid = eq('peaking', 2500, .8); this.t1 = eq('lowpass', 5200, .6); this.t2 = eq('lowpass', 5200, .6); this.lvl = g(1);
    const hp = eq('highpass', 75, .7);
    this.amp.connect(hp); this.hp = hp; this.low.connect(this.mid); this.mid.connect(this.t1); this.t1.connect(this.t2); this.t2.connect(this.lvl);
    this.lvl.connect(this.guide); this.lvl.connect(this.send);
    this.cho = g(0); this.lvl.connect(this.cho);
    for (const [d, rate, pan] of [[.011, .7, -.7], [.016, .93, .7]]) {
      const dl = ctx.createDelay(.05), lfo = ctx.createOscillator(), dep = g(.0022), pn = ctx.createStereoPanner ? ctx.createStereoPanner() : g(1);
      dl.delayTime.value = d; lfo.frequency.value = rate; lfo.connect(dep); dep.connect(dl.delayTime); lfo.start(); if (pn.pan) pn.pan.value = pan;
      this.cho.connect(dl); dl.connect(pn); pn.connect(this.guide);
    }
    this.bassIn = g(.62); const bl = eq('lowpass', 1100, .5); this.bassIn.connect(bl); bl.connect(this.band);
    this.keysIn = g(.2); this.keysIn.connect(this.band); this.drumsIn = g(.55); this.drumsIn.connect(this.band);
    this.tune = 0; this.tone('edge');
  }
  tone(name) {
    if (this.toneName === name) return; this.toneName = name; const t = TONES[name] || TONES.edge;
    if (this.shape) this.hp.disconnect(this.shape);
    if (!this.shapes[name]) {                              // a curve may only be set once per node
      const c = new Float32Array(1025), n = this.shapes[name] = this.ctx.createWaveShaper(); n.oversample = '2x';
      for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; c[i] = Math.tanh(t.drive * x + (t.drive > 5 ? .25 * x * x : 0)) / Math.tanh(t.drive); }
      n.curve = c; n.connect(this.low);
    }
    this.shape = this.shapes[name]; this.hp.connect(this.shape);
    this.low.gain.value = t.low; this.mid.gain.value = t.mid; this.t1.frequency.value = this.t2.frequency.value = t.top;
    this.cho.gain.value = t.chorus; this.send.gain.value = t.wet; this.lvl.gain.value = t.gain;
  }
  buf(key, make) {
    let b = this.cache.get(key); if (b) return b;
    const d = make(this.ctx.sampleRate); b = this.ctx.createBuffer(1, d.length, this.ctx.sampleRate); b.copyToChannel(d, 0); this.cache.set(key, b); return b;
  }
  string(s, f) {
    const m = RC.OPEN[s] + f + this.tune + (this.alt ? this.alt[s] : 0), up = Math.pow(2, f / 12);
    return this.buf('g' + s + '.' + f + '.' + m, sr => pluck(sr, hz(m), { dur: 4, t60: 6.5 - (m - 40) * .06, bright: 1.15 - (m - 40) * .013, pick: Math.min(.45, .13 * up), pickup: Math.min(.5, .23 * up), top: 5200, level: .17, scratch: .035 }));
  }
  drum(d) { return this.buf('d' + d, sr => { const [len, fn] = HITS[d], n = Math.floor(sr * len), o = new Float32Array(n); let r = 11, p = 0, q = 0, h1 = 0; for (let i = 0; i < n; i++) { r = (r * 16807) % 2147483647; const x = r / 1073741823.5 - 1, h = x - p; p = x; const hh = h - q; q = h; h1 = h; o[i] = fn(i / sr, x, h1 * .7, hh * .45) * Math.min(1, (n - i) / 200); } return o; }); }
  bassNote(m) { return this.buf('b' + m, sr => pluck(sr, hz(m), { dur: 2.4, t60: 3.2, bright: .5, pick: .21, pickup: .3, top: 2600, level: .24, scratch: .01, single: true })); }
  key(m) { return this.buf('k' + m, sr => { const n = Math.floor(sr * 2.6), o = new Float32Array(n), f = hz(m); for (let i = 0; i < n; i++) { const t = i / sr; o[i] = Math.sin(TAU * f * t + 1.1 * Math.exp(-t * 3.2) * Math.sin(TAU * f * t) + .22 * Math.exp(-t * 18) * Math.sin(TAU * f * 14 * t)) * Math.exp(-t * 1.5) * Math.min(1, t * 300) * Math.min(1, (n - i) / 2000) * .5; } return o; }); }
  ghostHit(s) { return this.buf('x' + s, sr => { const n = Math.floor(sr * .07), o = new Float32Array(n); let r = 31 + s * 17, lp = 0, l2 = 0; for (let i = 0; i < n; i++) { r = (r * 16807) % 2147483647; const x = r / 1073741823.5 - 1, t = i / sr; lp += (x - lp) * .3; l2 += (lp - l2) * .05; o[i] = (lp - l2) * .42 * Math.exp(-t * 62) * Math.min(1, t * 1500) + Math.sin(TAU * (150 + s * 38) * t) * .05 * Math.exp(-t * 50); } return o; }); }

  hit(buffer, to, t, vol, dur) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buffer; g.gain.setValueAtTime(vol, t);
    s.connect(g); g.connect(to); s.start(t);
    if (dur) { g.gain.setTargetAtTime(0, t + dur, .03); s.stop(t + dur + .3); }
    return this.keep({ s, g });
  }
  keep(v) { this.live.add(v); v.s.onended = () => this.live.delete(v); return v; }
  hush() { const t = this.ctx.currentTime; for (const v of this.live) this.choke(v, t); this.live.clear(); this.voice = {}; }
  choke(v, t) { if (!v) return; try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .006); v.s.stop(t + .08); } catch (e) { /* already over */ } }

  /* one guitar event; at(step) gives the time of any step of this round */
  guitar(E, at) {
    const t = at(E.step), up = E.dir === 'up', order = [...E.notes].sort((a, b) => up ? b.s - a.s : a.s - b.s);
    const gap = order.length > 2 ? (up ? .005 : .008) : .003, share = 1 / Math.pow(order.length, .42), accent = E.step % 4 === 0 ? 1 : .88;
    order.forEach((n, i) => {
      if (n.chained) return;                               // already part of an earlier slide
      const T = t + (n.leg ? 0 : i * gap);
      this.choke(this.voice[n.s], T); this.voice[n.s] = null;
      if (n.x) { this.hit(this.ghostHit(n.s), this.amp, T, .5); return; }
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), v = share * accent * (n.leg === 'h' ? .8 : 1);
      src.buffer = this.string(n.s, n.f); g.gain.setValueAtTime(n.leg === 'h' ? 0 : v, T); if (n.leg === 'h') g.gain.linearRampToValueAtTime(v, T + .005);
      const rate = src.playbackRate; let r0 = 1, q = n, end = at(n.end), from = T; rate.setValueAtTime(1, T);
      if (n.bend) { const k = Math.pow(2, n.bend / 12), d = Math.min(.16, (end - T) * .35); rate.setValueAtTime(1, T + .03); rate.exponentialRampToValueAtTime(k, T + .03 + d); r0 = k; }
      if (n.rel) { const k = Math.pow(2, n.rel / 12); rate.setValueAtTime(k, T); rate.exponentialRampToValueAtTime(1, T + Math.min(.16, (end - T) * .4)); }
      while (q.next) {                                     // slides keep the same string ringing
        const m = q.next, arrive = at(m.start), go = Math.max(from + .02, arrive - Math.min(.15, (arrive - from) * .55)), r1 = Math.pow(2, (m.f - n.f) / 12);
        rate.setValueAtTime(r0, go); rate.exponentialRampToValueAtTime(r1, arrive); r0 = r1; q = m; from = arrive; end = at(m.end);
      }
      if (q.vib) for (let k = 0, x = from + Math.min(.25, (end - from) * .35); x < end + .05; k++, x += .048) rate.linearRampToValueAtTime(r0 * (1 + [0, .011, 0, -.011][k % 4]), x);
      g.gain.setTargetAtTime(0, Math.max(T + .03, end - .012), .022); src.connect(g); g.connect(this.amp);
      src.start(T, n.leg === 'h' ? .012 : 0); src.stop(end + .25); this.voice[n.s] = this.keep({ s: src, g });
    });
  }
  item(x, at) {
    const t = at(x.t);
    if (x.k === 'g') this.guitar(x.e, at);
    else if (x.k === 'd') this.hit(this.drum(x.d), this.drumsIn, t, x.v);
    else if (x.k === 'b') this.hit(this.bassNote(x.m + this.tune), this.bassIn, t, x.v, at(x.t + x.len) - t - .02);
    else if (x.k === 'k') x.ms.forEach(m => this.hit(this.key(m + this.tune), this.keysIn, t, x.v, at(x.t + x.len) - t));
    else if (x.k === 'c') this.hit(this.drum(x.hi ? 'click' : 'tick'), this.click, t, .5);
  }
  warm(tl) { for (const x of tl.items) { if (x.k === 'g') x.e.notes.forEach(n => n.x ? this.ghostHit(n.s) : this.string(n.s, n.f)); else if (x.k === 'd') this.drum(x.d); else if (x.k === 'b') this.bassNote(x.m + this.tune); else if (x.k === 'k') x.ms.forEach(m => this.key(m + this.tune)); } this.drum('click'); this.drum('tick'); }
}
RC.Rig = Rig;

/* ---------- the clock: count-in, loops, tempo changes ---------- */
class Player {
  constructor() { this.ctx = null; this.on = false; this.state = {}; this.ended = null; }
  now() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000; }
  /* must be called from a tap: that is when a tablet lets a page make sound */
  unlock() {
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older Safari */ }
      this.ctx = new AC({ latencyHint: 'interactive' }); this.rig = new Rig(this.ctx); this.rig.tune = this.tune || 0;
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  }
  setTune(semis) { this.tune = semis; if (this.rig) this.rig.tune = semis; }
  /* o: a, b (bars), bpm, loops (0 = endless), guide, band, lead (count-in) */
  load(p, o) {
    this.stop(); this.p = p; Object.assign(this, { a: o.a, b: o.b, bpm: o.bpm, loops: o.loops || 0 });
    this.tl = RC.timeline(p, o.a, o.b); if (this.rig) { this.rig.alt = p.alt; this.rig.tone(p.tone || 'edge'); if (this.rig.cache.size > 140) this.rig.cache.clear(); this.rig.warm(this.tl); }   /* a tablet has little memory to spare */
    this.setGuide(o.guide !== false); this.setBand(!!o.band); this.held = null;
  }
  get spStep() { return 60 / this.bpm / this.p.spb; }
  get loopSecs() { return this.tl.len * this.spStep; }
  play(lead) {
    if (!this.p) return; if (this.ctx && this.ctx.state !== 'running') this.ctx.resume();
    const wait = .12, beats = lead === false ? 0 : 4, beat = 60 / this.bpm;
    this.t0 = this.now() + wait + beats * beat; this.leadFrom = this.t0 - beats * beat; this.beats = beats; this.round = 0; this.i = 0; this.on = true;
    if (this.rig) for (let q = 0; q < beats; q++) this.rig.hit(this.rig.drum(q ? 'tick' : 'click'), this.rig.mix, this.leadFrom + q * beat, .6);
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
      if (this.rig && this.at(r, x.t) > this.now() - .05) this.rig.item(x, s => Math.max(this.now(), this.at(r, s)));
      this.i++;
    }
  }
  stop() {
    this.on = false; clearInterval(this.timer);
    if (this.rig) this.rig.hush();
  }
  setBpm(v) {
    v = Math.max(30, Math.min(200, Math.round(v))); if (!this.p) return;
    if (this.on) { const n = this.now(), done = (n - this.t0) / this.loopSecs; this.bpm = v; this.t0 = n - done * this.loopSecs; if (done < 0) this.leadFrom = this.t0 - this.beats * 60 / v; } else this.bpm = v;
  }
  bus(node, on) { if (node) { const t = this.now(); node.gain.cancelScheduledValues(t); node.gain.setTargetAtTime(on, t, .02); } }
  setGuide(on) { this.guideOn = on; if (this.rig) this.bus(this.rig.guide, on ? 1 : 0); }
  setBand(on) { this.bandOn = on; if (this.rig) { this.bus(this.rig.band, on ? 1.25 : 0); this.bus(this.rig.click, on ? 0 : 1); } }
  /* where the ear is now: {lead: beats still to count} or {round, step} */
  where() {
    if (!this.on) return null; const late = this.ctx ? Math.min(.3, this.ctx.outputLatency || this.ctx.baseLatency || 0) : 0, p = performance.now() / 1000, gap = this.now() - p;
    /* the audio clock moves in small jumps; follow it with the smooth screen clock */
    this.off = this.off === undefined || Math.abs(gap - this.off) > .05 ? gap : this.off + (gap - this.off) * .03; const n = p + this.off - late;
    if (n < this.t0) return { lead: Math.max(1, Math.min(4, Math.floor((n - this.leadFrom) / (60 / this.bpm)) + 1)), step: (n - this.t0) / this.spStep, round: -1 };
    const L = this.loopSecs, r = Math.floor((n - this.t0) / L); return { round: r, step: RC.unwarp(this.p.swing, ((n - this.t0) - r * L) / this.spStep) };
  }
  tap(s, f) { this.unlock(); if (!this.rig) return; this.rig.tone((this.p && this.p.tone) || 'edge'); this.bus(this.rig.guide, 1); const t = this.now() + .005; this.rig.choke(this.rig.voice[s], t); this.rig.voice[s] = this.rig.hit(this.rig.string(s, f), this.rig.amp, t, .95, 2.2); }
}
RC.Player = Player;
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
