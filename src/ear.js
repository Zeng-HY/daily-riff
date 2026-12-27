/* Listening: a helper thread hears the microphone and answers one question about every note in the tab: was it just played?
   It never has to guess what is being played, only whether the note that is due is there. That is why it can be this small.
   Nothing is recorded, and nothing leaves the device. */
(function (root) {
'use strict';
const RC = root.RC = root.RC || {};

/* Everything in here runs in the helper thread (and in the tests), so it may not touch anything outside. */
RC.earCore = function () {
  const N = 2048, HOP = 128, LOW = 33, PER = 4, BINS = PER * 78, BANDS = 12;          /* quarter semitones, from A1 (55 Hz) to about 5 kHz */

  /* ---- the picture of the sound: one frame every 11 ms, with a long look for pitch, a short one for change, and a very short one for the stroke of the pick ---- */
  class Look {
    constructor(rate) {
      this.D = Math.max(1, Math.round(rate / 11500)); this.fs = rate / this.D; const T = 16 * this.D | 1, h = this.fir = new Float32Array(T), c = (T - 1) / 2, fc = .44 / this.D; let s = 0;
      for (let i = 0; i < T; i++) { const x = i - c, w = .54 + .46 * Math.cos(Math.PI * x / (c + 1)); h[i] = (x ? Math.sin(2 * Math.PI * fc * x) / (Math.PI * x) : 2 * fc) * w; s += h[i]; } for (let i = 0; i < T; i++) h[i] /= s;
      this.tail = new Float32Array(T - 1); this.skip = 0; this.x = new Float32Array(N); this.fill = 0;
      const hann = L => { const w = new Float32Array(N); let k = 0; for (let i = 0; i < L; i++) { const v = .5 - .5 * Math.cos(2 * Math.PI * (i + .5) / L); w[i + ((N - L) >> 1)] = v; k += v; } for (let i = 0; i < N; i++) w[i] /= k / 2; return w; };
      this.w1 = hann(Math.round(.17 * this.fs)); this.w2 = hann(Math.round(.085 * this.fs)); this.w3 = new Float32Array(256); for (let i = 0; i < 256; i++) this.w3[i] = (.5 - .5 * Math.cos(2 * Math.PI * (i + .5) / 256)) / 64;
      this.re = new Float64Array(N); this.im = new Float64Array(N); this.r3 = new Float64Array(256); this.i3 = new Float64Array(256); this.cos = new Float64Array(N / 2); this.sin = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) { this.cos[i] = Math.cos(2 * Math.PI * i / N); this.sin[i] = -Math.sin(2 * Math.PI * i / N); }
      this.rev = new Uint16Array(N); for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 11; b++) r |= (i >> b & 1) << (10 - b); this.rev[i] = r; }
      this.map = []; for (let b = 0; b < BINS; b++) { const f = 440 * Math.pow(2, (LOW + b / PER - 69) / 12), k = Math.pow(2, 1 / (24 * PER)); this.map.push([f / k * N / this.fs, f * N / this.fs, f * k * N / this.fs]); }
      this.edge = Array.from({ length: BANDS + 1 }, (_, i) => 90 * Math.pow(5300 / 90, i / BANDS) * 256 / this.fs); this.a = new Float64Array(N / 2 + 1); this.b = new Float64Array(N / 2 + 1);
      this.frames = []; this.top = []; this.from = 0; this.keep = 1400; this.first = N / 2 / this.fs - (T - 1) / 2 / rate; this.hop = HOP / this.fs;
    }
    /* frame i looks at this moment, in seconds since the first sample */
    time(i) { return this.first + i * this.hop; }
    at(t) { return Math.round((t - this.first) / this.hop); }
    get end() { return this.from + this.frames.length; }
    get(i) { return this.frames[i - this.from]; }
    push(d) {
      const T = this.fir.length, all = new Float32Array(this.tail.length + d.length); all.set(this.tail); all.set(d, this.tail.length); let i = this.skip;
      for (; i + T <= all.length; i += this.D) { let v = 0; for (let k = 0; k < T; k++) v += all[i + k] * this.fir[k]; this.x[this.fill++] = v; if (this.fill === N) { this.frame(); this.x.copyWithin(0, HOP); this.fill = N - HOP; } }
      const cut = all.length - (T - 1); this.skip = i - cut; this.tail = all.slice(cut); if (this.frames.length > this.keep) { this.frames.splice(0, 400); this.top.splice(0, 400); this.from += 400; }
    }
    fft(n, re, im) { const { cos, sin } = this; for (let L = 2; L <= n; L <<= 1) { const h = L >> 1, st = N / L; for (let i = 0; i < n; i += L) for (let k = 0, t = 0; k < h; k++, t += st) { const p = i + k, q = p + h, c = cos[t], s = sin[t], r = re[q] * c - im[q] * s, m = re[q] * s + im[q] * c; re[q] = re[p] - r; im[q] = im[p] - m; re[p] += r; im[p] += m; } } }
    frame() {
      const { re, im, rev, x, w1, w2, w3, a, b, r3, i3, edge } = this; for (let i = 0; i < N; i++) { const j = rev[i]; re[j] = x[i] * w1[i]; im[j] = x[i] * w2[i]; } this.fft(N, re, im);     /* the long look and the short one in a single transform */
      for (let k = 0; k <= N / 2; k++) { const j = (N - k) % N, ar = (re[k] + re[j]) / 2, ai = (im[k] - im[j]) / 2, br = (im[k] + im[j]) / 2, bi = (re[j] - re[k]) / 2; a[k] = Math.sqrt(ar * ar + ai * ai); b[k] = Math.sqrt(br * br + bi * bi); }
      const f = new Float32Array(BINS * 2 + BANDS), at = (y, p) => { const i = Math.floor(p), r = p - i; return i + 1 > N / 2 ? 0 : y[i] * (1 - r) + y[i + 1] * r; }; let top = -200;
      for (let q = 0; q < BINS; q++) { const [lo, mid, hi] = this.map[q]; for (let c = 0; c < 2; c++) { const y = c ? b : a; let v = at(y, mid); if (hi - lo > 1) { v = Math.max(v, at(y, lo), at(y, hi)); for (let i = Math.ceil(lo); i <= hi && i <= N / 2; i++) if (y[i] > v) v = y[i]; } f[c * BINS + q] = v = 20 * Math.log10(v + 1e-7); if (!c && v > top) top = v; } }
      for (let i = 0; i < 256; i++) { const j = rev[i] >> 3; r3[j] = x[N / 2 - 128 + i] * w3[i]; i3[j] = 0; } this.fft(256, r3, i3);
      for (let q = 0; q < BANDS; q++) { let e = 0; const lo = edge[q], hi = edge[q + 1]; for (let k = Math.max(1, Math.floor(lo)); k <= hi + 1 && k < 128; k++) { const w = Math.max(0, Math.min(1, k + .5 - lo)) * Math.max(0, Math.min(1, hi - k + .5)); if (w) e += w * (r3[k] * r3[k] + i3[k] * i3[k]); } f[BINS * 2 + q] = 10 * Math.log10(e + 1e-12); }
      this.frames.push(f); this.top.push(top);
    }
  }

  /* ---- a very small trained network: the overtones around one pitch at one moment in, how sure it is that the note was struck out ---- */
  const OFF = 11, HB = [1, 2, 3, 4, 5, 6, 7, 8, .5, 1.5, 2.5, 1 / 3, 2 / 3].map(h => Math.round(12 * PER * Math.log2(h))), cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  class Net {
    constructor(m) {
      this.FR = m.FR; this.nz = m.zlen; const L = ([rows, cols, scale, data, bias]) => { const s = atob(data), w = new Float32Array(rows * cols); for (let i = 0; i < w.length; i++) w[i] = (s.charCodeAt(i) << 24 >> 24) * scale[i / cols | 0]; return { m: rows, n: cols, w, b: Float32Array.from(bias) }; };
      this.a = L(m.a); this.z = L(m.z); this.b = L(m.b); this.c = L(m.c); this.x = new Float32Array(this.a.n); this.f = new Float32Array(this.z.n); this.h = new Float32Array(this.b.n); this.y = new Float32Array(this.b.m); this.ahead = Math.max(m.FR[m.FR.length - 1], this.nz - 7, 8);
    }
    static run(L, x, out, at) { for (let i = 0, k = 0; i < L.m; i++) { let s = L.b[i]; for (let j = 0; j < L.n; j++, k++) s += L.w[k] * x[j]; out[at + i] = s > 0 ? s : 0; } }
    /* null when that moment has not been heard yet, or not any more */
    score(S, c, p, far) {
      const { FR, x, f, h, y } = this, F = S.frames, at = c - S.from; if (at + FR[0] < 0 || at - 6 < 0 || at + this.ahead >= F.length) return null; let ref = -200; for (let i = at - 4; i <= at + Math.min(8, this.ahead); i++) if (S.top[i] > ref) ref = S.top[i]; if (ref > far) far = ref;
      const base = Math.round((p - LOW) * PER) - 5; let q = 0;
      for (let k = 0; k < FR.length; k++) { const fr = F[at + FR[k]]; let j = 0; for (let ch = 0; ch < 2; ch++) for (const o of HB) for (let d = 0; d < OFF; d++) { const i = base + o + d; x[j++] = i < 0 || i >= BINS ? 0 : cl((fr[ch * BINS + i] - ref + 72) / 72); } Net.run(this.a, x, h, q); q += this.a.m; }
      let j = 0; for (let d = -6; d < this.nz - 6; d++) for (let b = 0; b < BANDS; b++) f[j++] = cl((F[at + d][BINS * 2 + b] - ref + 72) / 72); Net.run(this.z, f, h, q); q += this.z.m; h[q++] = (p - 60) / 12; h[q] = Math.max(ref - far, -60) / 20;
      Net.run(this.b, h, y, 0); let s = this.c.b[0]; for (let i = 0; i < y.length; i++) s += this.c.w[i] * y[i]; return s;
    }
  }

  /* ---- the judge: it is told what is due and when, and says what it heard ----
     lag: how much later than planned things arrive (loudspeaker, microphone, and the player's own way of being late). It follows the player.
     off: how far the guitar is from concert pitch, in quarters of a semitone. It follows the guitar */
  class Judge {
    constructor(rate, model, lag, t0, off) { this.S = new Look(rate); this.quick = new Net(model.quick); this.full = new Net(model.full); this.lag = lag; this.off = off || 0; this.lean = 0; this.t0 = t0 || 0; this.due = []; this.seen = []; this.lost = 0; this.since = 0; this.light = [1.6, 2]; }
    push(x) { this.S.push(x); }
    /* e: {id, t, p: [[pitch, or the pitch it bends to]...], w: how far to look either side, near: pitches of the neighbours, again: which of them were due a moment ago as well, slid: a slide, which touches other frets on its way} */
    expect(e) { this.due.push(Object.assign({ lit: e.p.map(() => false), was: e.p.map(() => null), c: null }, e)); }
    clear() { this.due.length = this.seen.length = this.lost = 0; this.since = this.S.end; }
    far(c) { const S = this.S; let f = -200; for (let i = Math.max(0, this.since - S.from, c - S.from - 690); i <= c - S.from && i < S.top.length; i++) if (S.top[i] > f) f = S.top[i]; return f; }
    best(net, ps, c, far, off) { let b = null; for (const p of ps) { const s = net.score(this.S, c, p + (off === undefined ? this.off : off), far); if (s === null) return null; if (b === null || s > b) b = s; } return b; }
    /* works through what can be answered by now */
    listen() {
      const out = [], S = this.S;
      for (const e of [...this.due]) {
        const mid = e.t - this.t0 + this.lag, a = S.at(mid - e.w), z = S.at(mid + e.w); if (e.c === null) e.c = a;
        /* a first quick look, so that the light comes on while the string is still ringing */
        for (; e.c <= z && e.c + this.quick.ahead < S.end; e.c += 2) { const far = this.far(e.c); e.p.forEach((ps, i) => { if (e.lit[i]) return; const s = this.best(this.quick, ps, e.c, far), was = e.was[i] === null ? this.best(this.quick, ps, e.c - 2, far) : e.was[i]; e.was[i] = s; if (s !== null && s >= this.light[e.p.length > 1 ? 1 : 0] + (e.slid ? 1.4 : 0) && (!e.again || !e.again[i] || was === null || s > was - .4)) { e.lit[i] = true; out.push({ id: e.id, lit: i }); } }); }
        if (z + this.full.ahead >= S.end) continue; this.due.splice(this.due.indexOf(e), 1); const v = this.verdict(e, a, z); out.push(v); this.follow(e, v);
      }
      return out;
    }
    /* the score of a pitch all through the window. When the same pitch was due just before (again), what is still falling from that stroke is not this one */
    track(ps, a, z, far, again) { const r = []; for (let c = a - 8; c <= z; c += 2) { const s = this.best(this.full, ps, c, far); r.push(s === null ? -9 : s); } const top = Math.max(...r.slice(0, 4)); if (again) for (let i = 4; i < r.length && r[i] < top - 1 && r[i] <= r[i - 1] - .5; i++) r[i] = Math.min(r[i], -1.5); return r.slice(4); }
    verdict(e, a, z) {
      const S = this.S, far = this.far(z), n = e.p.length; if (a - 20 < S.from) return { id: e.id, say: 'unsure', hit: e.lit }; const tr = e.p.map((ps, i) => this.track(ps, a, z, far, e.again && e.again[i])), near = (r, i) => Math.max(r[i], i ? r[i - 1] : -9, i + 1 < r.length ? r[i + 1] : -9);
      let m = 0, top = -1e9; for (let i = 0; i < tr[0].length; i++) { let s = 0; for (const r of tr) s += Math.max(-4, Math.min(6, near(r, i))); if (s > top) { top = s; m = i; } }
      const s = tr.map(r => near(r, m)), cut = n > 1 ? .3 : .5, hit = s.map(v => v >= cut), k = hit.filter(Boolean).length, c = a + 2 * m, o = { id: e.id, hit, s: s.map(v => Math.round(v * 10) / 10), late: S.time(c) - (e.t - this.t0) }, all = e.p.flat(), free = p => !all.includes(p) && !e.near.includes(p);
      const loudest = ps => { let v = -9, got = 0; for (const p of ps) if (p > 37 && p < 91 && free(p)) for (let c = a; c <= z; c += 3) { const q = this.full.score(S, c, p + this.off, far); if (q !== null && q > v) { v = q; got = p; } } return { v, got }; };
      /* some strings of several: did one of the others sound a fret or two away from where it should be? */
      if (n > 1 && k && k < n) for (let i = 0; i < n; i++) if (!hit[i]) { const p = e.p[i][0], q = loudest([p + 1, p - 1, p + 2, p - 2]); if (q.v >= 1.5 && q.v > s[i] + 2) return Object.assign(o, { say: 'half', got: q.got, bad: i }); }
      if (n < 3 ? k === n : k >= Math.ceil(n * .6)) { if (n === 1) this.pitch(e.p[0], c, far, s[0]); return Object.assign(o, { say: 'right' }); }
      if (k) return Object.assign(o, n === 2 && s[hit[0] ? 1 : 0] < -2 ? { say: 'half', bad: hit[0] ? 1 : 0 } : { say: 'unsure' });                    /* one of two strings silent, or a chord only partly heard */
      /* not heard. Before calling it wrong, look for a reason: another note, or nothing at all */
      if (n > 1) for (const k of [-1, 1]) { const q = e.p.map(ps => free(ps[0] + k) ? Math.max(...this.track([ps[0] + k], a, z, far)) : -9), on = q.filter(v => v >= .5).length; if ((n < 3 ? on === n : on >= Math.ceil(n * .6)) && Math.max(...q) > Math.max(...s) + 2) return Object.assign(o, { say: 'wrong', got: e.p[0][0] + k, by: k }); }
      const around = []; for (let p = Math.min(...all) - 12; p <= Math.max(...all) + 12; p++) around.push(p); const alt = loudest(around);
      let stir = 0; for (let c = a; c <= z + 6; c++) { const f = S.get(c), g = S.get(c - 3); if (!f || !g) continue; let q = 0; for (let b = 0; b < BANDS; b++) q += Math.max(0, f[BINS * 2 + b] - g[BINS * 2 + b]); stir = Math.max(stir, q / BANDS); }
      if (alt.v >= 1.5 && alt.v > Math.max(...s) + 2) return Object.assign(o, n === 1 ? { say: 'wrong', got: alt.got, by: alt.got - e.p[0][0] } : { say: 'wrong' }); return Object.assign(o, { say: Math.max(...s) < [-2.4, -1.2, -.8][Math.min(3, n) - 1] || (alt.v < .5 && (stir < 3 || far < -75)) ? 'silent' : 'unsure' });
    }
    /* a guitar a little sharp or flat sounds better a quarter of a semitone higher or lower, note after note */
    pitch(ps, c, far, s) { const up = this.best(this.full, ps, c, far, this.off + .25), down = this.best(this.full, ps, c, far, this.off - .25); if (up === null || down === null) return; this.lean = .88 * this.lean + .12 * ((up > s + .4 && up > down) - (down > s + .4 && down > up)); if (Math.abs(this.lean) > .5) { this.off = Math.max(-.5, Math.min(.5, this.off + .25 * Math.sign(this.lean))); this.lean = 0; } }
    /* right notes tell how late things arrive; when nothing fits any more, look for a delay, or a tuning, that does */
    follow(e, v) {
      this.seen.push(e); if (this.seen.length > 10) this.seen.shift(); if (v.say === 'right') { this.lost = 0; this.lag += .12 * Math.max(-.05, Math.min(.05, v.late - this.lag)); this.lag = Math.max(-.08, Math.min(.42, this.lag)); return; }
      if (v.say !== 'half') this.lost++; if (this.lost < 6 || this.seen.length < 6) return; this.lost = 0; const S = this.S; let best = .8, fit = null;
      for (const off of [this.off, ...[-.5, -.25, 0, .25, .5].filter(o => o !== this.off)]) {
        const sum = []; let n = 0; for (const q of this.seen) { const mid = q.t - this.t0, a = S.at(mid - .08); if (a - 12 < S.from || S.at(mid + .42) + this.full.ahead >= S.end) continue; n++; const far = this.far(a + 20); for (let i = 0; i < 22; i++) { let s = 0; for (const ps of q.p) { const x = this.best(this.full, ps, a + 2 * i, far, off); s += x === null ? -4 : Math.max(-4, Math.min(5, x)); } sum[i] = (sum[i] || 0) + s / q.p.length; } }
        if (n < 5) return; sum.forEach((s, i) => { if (s / n > best + (fit && fit.off !== off ? .4 : 0)) { best = s / n; fit = { off, lag: -.08 + 2 * i * S.hop }; } }); if (fit && off === this.off) break;
      }
      if (fit) { this.lag = fit.lag; this.off = fit.off; this.lean = 0; }
    }
  }
  return { Look, Net, Judge, BINS, BANDS, LOW, PER };
};

/* the helper thread itself: sound comes straight from the audio thread, orders and answers go to the page */
const helper = core => {
  const { Judge } = core(); let J = null, model = null, lag = .08, off = 0, last = 0, wait = [], n = 0, top = 0;
  onmessage = e => {
    const d = e.data; if (d.model) { model = d.model; lag = d.lag; off = d.off; return; } if (d.due) return J ? J.expect(d.due) : wait.push(d.due); if (d.clear) { wait = []; return J && J.clear(); }
    const { f, x, rate } = d; if (!J || Math.abs(f - last) > 4) { const due = J ? J.due : wait; J = new Judge(rate, model, J ? J.lag : lag, f / rate, J ? J.off : off); J.due = []; due.forEach(e => J.expect(e)); wait = []; }      /* sound went missing: start afresh */
    last = f + x.length; J.push(x); const out = J.listen(); if (out.length) postMessage({ out, lag: J.lag, off: J.off }); for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i])); if (++n % 3 === 0) { postMessage({ level: top }); top = 0; }
  };
};
/* and what sits in the audio thread: it only passes the samples on, with the time they were taken */
const tapCode = `registerProcessor('riff-ear', class extends AudioWorkletProcessor {
  constructor() { super(); this.x = new Float32Array(1024); this.n = 0; }
  process(i) { const c = i[0] && i[0][0]; if (!this.n) this.f = currentFrame; if (c) this.x.set(c, this.n); else this.x.fill(0, this.n, this.n + 128); this.n += 128; if (this.n >= 1024) { this.port.postMessage({ f: this.f, x: this.x, rate: sampleRate }); this.n = 0; } return true; }
});`;

/* The microphone and the helper, seen from the page.
   due(e): this note is coming; says(v): what became of it, first perhaps {id, lit} and in the end {id, say} */
class Ear {
  constructor(player) { this.P = player; this.on = false; this.mic = null; this.lag = .08; this.off = 0; this.level = 0; this.open = new Set(); this.says = null; this.lost = null; }
  get can() { return !!(root.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && root.AudioWorkletNode && root.Worker && RC.earModel); }
  /* false when the browser or the player says no; must be called from a tap the first time */
  start(lag, off) { if (this.on) return Promise.resolve(true); if (!this.opening) this.opening = this.begin(lag, off).then(ok => { this.opening = null; return ok; }); return this.opening; }
  async begin(lag, off) {
    const ctx = this.P.ctx, turn = this.turn = {}; if (!this.can || !ctx) return false; if (lag !== undefined) this.lag = lag; if (off !== undefined) this.off = off; RC.mic.use(this, true);
    try {
      const mic = this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (!Ear.code) { const file = x => URL.createObjectURL(new Blob([x], { type: 'text/javascript' })); Ear.code = file(`'use strict';(${helper})(${RC.earCore})`); Ear.tap = file(tapCode); }
      if (!ctx.riffEar) ctx.riffEar = ctx.audioWorklet.addModule(Ear.tap); await ctx.riffEar; if (this.turn !== turn) { mic.getTracks().forEach(t => t.stop()); return false; }      /* somebody changed their mind meanwhile */
      const w = this.worker = new Worker(Ear.code), src = this.src = ctx.createMediaStreamSource(mic), tap = this.tap = new AudioWorkletNode(ctx, 'riff-ear', { channelCount: 1, channelCountMode: 'explicit' }), end = this.end = ctx.createGain(); end.gain.value = 0;
      w.postMessage({ model: RC.earModel, lag: this.lag, off: this.off }); w.onmessage = e => this.heard(e.data); tap.port.onmessage = e => w.postMessage(e.data, [e.data.x.buffer]);
      src.connect(tap); tap.connect(end); end.connect(ctx.destination);                      /* silent, but a node that leads nowhere may be put to sleep */
      mic.getAudioTracks()[0].onended = () => { this.stop(); if (this.lost) this.lost(); }; this.on = true; return true;
    } catch (e) { this.stop(); return false; }
  }
  heard(d) {
    if (d.level !== undefined) { this.level = Math.max(d.level, this.level * .8); return; } this.lag = d.lag; this.off = d.off;
    for (const v of d.out) { if (v.say) { if (!this.open.delete(v.id)) continue; } else if (!this.open.has(v.id)) continue; if (this.says) this.says(v); }
  }
  due(e) { this.open.add(e.id); this.worker.postMessage({ due: e }); }
  /* forget what was announced; answers that are still on their way are ignored */
  clear() { this.open.clear(); if (this.on) this.worker.postMessage({ clear: true }); }
  /* resolves when every answer is in, or after a second */
  async settled() { for (let i = 0; i < 25 && this.on && this.open.size; i++) await new Promise(ok => setTimeout(ok, 40)); }
  stop() {
    this.turn = null; if (this.mic) this.mic.getTracks().forEach(t => { t.onended = null; t.stop(); }); for (const n of [this.src, this.tap, this.end]) if (n) try { n.disconnect(); } catch (e) { /* already gone */ }
    if (this.worker) this.worker.terminate(); this.mic = this.worker = this.src = this.tap = this.end = null; this.on = false; this.level = 0; this.open.clear(); RC.mic.use(this, false);
  }
}
RC.Ear = Ear;
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
