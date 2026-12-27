/* The tuner: play an open string, and a dot on it slides towards the wire in the middle. On the wire is in tune.
   Nothing is recorded, and nothing leaves the device. */
(function (root) {
'use strict';
const RC = root.RC = root.RC || {}, NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

/* ---------- how high is this sound? The wave is laid over itself, moved along: where it fits again, that is one period.
   Then the same over two, four, eight periods, and so on, which is far more exact ---------- */
class Pitch {
  constructor(rate) {
    this.D = Math.max(1, Math.round(rate / 12000)); this.fs = rate / this.D; const T = 16 * this.D | 1, h = this.fir = new Float32Array(T), c = (T - 1) / 2, fc = 1500 / rate; let s = 0;      /* the highs only get in the way */
    for (let i = 0; i < T; i++) { const x = i - c, w = .5 + .5 * Math.cos(Math.PI * x / (c + 1)); h[i] = (x ? Math.sin(2 * Math.PI * fc * x) / (Math.PI * x) : 2 * fc) * w; s += h[i]; } for (let i = 0; i < T; i++) h[i] /= s;
  }
  /* how well x fits on itself when it is moved by k */
  fit(x, k) { const n = x.length - k; let r = 0, m = 0; for (let i = 0; i < n; i++) { const a = x[i], b = x[i + k]; r += a * b; m += a * a + b * b; } return m ? 2 * r / m : 0; }
  /* the top of the curve near k */
  peak(x, k) { let a = this.fit(x, k - 1), b = this.fit(x, k), c = this.fit(x, k + 1); for (let i = 0; i < 6 && (a > b || c > b); i++) if (a > b) { k--; c = b; b = a; a = this.fit(x, k - 1); } else { k++; a = b; b = c; c = this.fit(x, k + 1); } const d = a - 2 * b + c, p = d ? (a - c) / (2 * d) : 0; return { at: k + p, v: b - (a - c) * p / 4 }; }
  /* d: the last moments of the microphone. {f: vibrations a second, clear: 0 to 1, loud: decibels} */
  of(d) {
    const { D, fir, fs } = this, T = fir.length, n = Math.floor((d.length - T) / D) + 1, x = new Float32Array(n); let mean = 0, e = 0; for (let i = 0, k = 0; i < n; i++, k += D) { let v = 0; for (let j = 0; j < T; j++) v += d[k + j] * fir[j]; x[i] = v; mean += v; } mean /= n; for (let i = 0; i < n; i++) { x[i] -= mean; e += x[i] * x[i]; }
    const loud = 10 * Math.log10(e / n + 1e-12), lo = Math.floor(fs / 460), hi = Math.ceil(fs / 50); if (loud < -78) return { f: 0, clear: 0, loud };
    const tops = []; let k = 1, was = this.fit(x, 1); while (k < hi && was > 0) was = this.fit(x, ++k); let best = 0, at = 0;                      /* past the hill it starts on */
    for (; k < hi; k++) { const v = this.fit(x, k); if (v > 0) { if (v > best) { best = v; at = k; } } else if (best) { tops.push([at, best]); best = 0; } } if (best && at < hi - 1) tops.push([at, best]);
    const some = tops.filter(t => t[0] >= lo - 1); if (!some.length) return { f: 0, clear: 0, loud }; const top = Math.max(...some.map(t => t[1])), one = this.peak(x, some.find(t => t[1] >= .88 * top)[0]); let t = one.at;
    for (let m = 2; m * t < n * .55; m *= 2) { const p = this.peak(x, Math.round(m * t)); if (p.v < .5 || Math.abs(p.at - m * t) > .8 + .004 * m * t) break; t = p.at / m; } return { f: fs / t, clear: one.v, loud };
  }
}
RC.Pitch = Pitch;

/* ---------- what the readings mean: which string, how far off, and whether that is good enough ---------- */
const GOOD = 4, OFF = 9, HOLD = .4;                          /* hundredths of a semitone, and seconds */
class Ladder {
  constructor() { this.tune = 0; this.reset(); }
  reset() { this.done = [0, 0, 0, 0, 0, 0].map(() => false); this.s = -1; this.pick = -1; this.cents = null; this.list = []; this.hold = 0; this.next = 0; this.last = 0; this.struck = -9; this.loud = -90; this.deaf = 0; }
  get all() { return this.done.every(Boolean); }
  /* one string on purpose, or -1: whichever is played */
  choose(s) { this.pick = s; this.s = s < 0 ? this.s : s; this.list = []; this.cents = null; this.hold = 0; if (s >= 0) this.done[s] = false; }
  /* q: a reading, t: its moment in seconds */
  read(q, t) {
    const dt = Math.min(.1, t - this.last); this.last = t; if (q.loud > this.loud + 7) this.struck = t; this.loud += (q.loud - this.loud) * (q.loud > this.loud ? .8 : .12); if (t < this.deaf) return;
    if (!q.f || q.clear < .86 || q.loud < -66 || t - this.struck < .16) { if (t - (this.heard || 0) > .5) { this.list = []; this.hold = 0; } return; }      /* the first moment after the stroke is not in tune with itself */
    const m = 69 + 12 * Math.log2(q.f / 440) - this.tune, off = RC.OPEN.map(o => m - o); let s = this.pick;
    if (s < 0) { s = off.reduce((a, d, i) => Math.abs(d) < Math.abs(off[a]) ? i : a, 0); if (Math.abs(off[s]) > 3.6) return; if (s !== this.s) { if (this.s >= 0 && ++this.next < 3) return; this.s = s; this.list = []; this.hold = 0; this.cents = null; } this.next = 0; } else if (Math.abs(off[s]) > 8) return;
    this.heard = t; this.list.push([t, off[s] * 100]); this.list = this.list.filter(x => t - x[0] < .35).slice(-9); const L = this.list.map(x => x[1]).sort((a, b) => a - b), c = this.cents = L[L.length >> 1]; if (L.length < 3) return;
    if (Math.abs(c) <= GOOD && L[L.length - 1] - L[0] < 12) { this.hold += dt; if (this.hold >= HOLD) { this.done[s] = true; this.pick = -1; } } else { this.hold = 0; if (Math.abs(c) > OFF) this.done[s] = false; }
  }
  name(s) { return s < 0 ? '' : (this.tune < 0 ? FLAT : NAMES)[(RC.OPEN[s] + this.tune + 120) % 12]; }
  /* what to do, in words */
  get words() {
    if (this.all) return 'All six in tune.'; if (this.s < 0) return 'Play any open string.'; const c = this.cents, who = ['Thickest', 'Fifth', 'Fourth', 'Third', 'Second', 'Thinnest'][this.s] + ' string, ' + this.name(this.s); if (c === null) return who + '.'; const a = Math.abs(c), how = a < 18 ? 'a little' : a < 70 ? 'too' : 'far too';
    return `${who}: ${a <= GOOD ? 'in tune.' : c < 0 ? `${how} low. Tighten.` : `${how} high. Loosen.`}`;
  }
}
RC.Ladder = Ladder;

/* ---------- the microphone, the picture and the page ---------- */
const calm = () => root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
class Tuner {
  /* says is called whenever the words change */
  constructor(player, canvas) { this.P = player; this.c = canvas; this.g = canvas.getContext('2d'); this.L = new Ladder(); this.on = false; this.says = null; this.x = 0; this.vib = [0, 0, 0, 0, 0, 0]; canvas.addEventListener('pointerdown', e => { const r = canvas.getBoundingClientRect(), s = Math.max(0, Math.min(5, 5 - Math.round((e.clientY - r.top - this.y0) / this.gap))); e.preventDefault(); this.sound(s); }); }
  /* from: a microphone that is open anyway. False when there is none; the strings can still be heard then, and tuned by ear */
  async open(from) {
    this.close(); const turn = this.turn = {}, ctx = this.P.ctx; this.L.tune = this.P.tune || 0; this.L.reset(); this.words = ''; this.on = true; requestAnimationFrame(t => this.frame(t, turn)); if (this.P.rig) this.P.rig.alt = null; if (!ctx) return false; let src = from;
    if (!src) { try { RC.mic.use(this, true); const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (this.turn !== turn) { mic.getTracks().forEach(t => t.stop()); return false; } this.mic = mic; src = ctx.createMediaStreamSource(mic); } catch (e) { RC.mic.use(this, false); return false; } }
    this.src = src; const an = this.an = ctx.createAnalyser(), end = this.end = ctx.createGain(); an.fftSize = 8192; end.gain.value = 0; src.connect(an); an.connect(end); end.connect(ctx.destination); this.buf = new Float32Array(8192); this.pitch = new Pitch(ctx.sampleRate); return true;
  }
  close() { this.turn = null; this.on = false; if (this.src) try { this.src.disconnect(this.an); this.an.disconnect(); this.end.disconnect(); } catch (e) { /* already gone */ } if (this.mic) { this.mic.getTracks().forEach(t => t.stop()); RC.mic.use(this, false); } this.src = this.an = this.end = this.mic = null; }
  retune(v) { this.L.tune = v; this.L.reset(); }
  /* the string as it should be. While it sounds there is no use in listening */
  sound(s) { this.L.choose(s); this.L.deaf = performance.now() / 1000 + 2.4; this.vib[s] = 1; this.P.tap(s, 0); }
  frame(ms, turn) {
    if (this.turn !== turn) return; requestAnimationFrame(t => this.frame(t, turn)); const t = ms / 1000, L = this.L; if (this.an && t - (this.read || 0) > .035) { this.read = t; this.an.getFloatTimeDomainData(this.buf); const q = this.q = this.pitch.of(this.buf); L.read(q, t); if (L.s >= 0 && t - (L.heard || 0) < .1) this.vib[L.s] = Math.max(this.vib[L.s], Math.min(1, (q.loud + 60) / 34)); }
    this.draw(t); const w = L.words; if (w !== this.words) { this.words = w; if (this.says) this.says(w, L.all); }
  }
  size() {
    const r = this.c.getBoundingClientRect(), d = Math.min(3, root.devicePixelRatio || 1); if (!r.width || !r.height) return false; if (this.w === r.width && this.h === r.height && this.d === d) return true;
    Object.assign(this, { w: r.width, h: r.height, d }); this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d); this.left = r.width < 700 ? 58 : 104; this.right = r.width < 700 ? 46 : 92; const pad = r.height * .11; this.y0 = pad; this.gap = (r.height - 2 * pad) / 5; this.R = Math.max(13, Math.min(30, this.gap * .42, this.left * .42)); this.mid = (this.left + r.width - this.right) / 2;
    const cv = this.board = document.createElement('canvas'); cv.width = this.c.width; cv.height = this.c.height; const g = cv.getContext('2d'); g.scale(d, d); RC.wood(g, 0, 4, r.width, r.height - 8); RC.wire(g, this.mid, 4, r.height - 8); return true;
  }
  /* 1 is half a semitone away or more */
  way(c) { return Math.sign(c) * Math.min(1, Math.pow(Math.abs(c) / 50, .72)); }
  draw(now) {
    if (!this.size()) return; const { g, L, R, left, right, w, mid } = this, INK = '#1C110C', PALE = '#F6EFDD', GREEN = '#8BE3A6', Y = s => this.y0 + (5 - s) * this.gap, W = [4.6, 3.8, 3, 2.4, 1.9, 1.5], span = (w - left - right) / 2 - R * 1.4; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, w, this.h); g.drawImage(this.board, 0, 0, w, this.h);
    const text = (t, x, y, size, col) => { g.fillStyle = col; g.font = `700 ${Math.round(size)}px Jost, Accidentals, Futura, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + size * .06); };
    for (let s = 0; s < 6; s++) {
      const y = Y(s), me = s === L.s, A = calm() ? 0 : this.vib[s] * Math.min(5, this.gap * .08), done = L.done[s]; this.vib[s] *= .965; g.globalAlpha = me || L.s < 0 ? 1 : .55;
      for (const [col, lw, dy] of [['rgba(0,0,0,.35)', W[s], 2.5], [s < 3 ? '#C8B98F' : '#E4E0D4', W[s], 0]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(0, y + dy); if (A < .25) g.lineTo(w, y + dy); else for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, y + dy + A * Math.sin(Math.PI * x / w * 2) * Math.sin(now * 118 + s)); g.stroke(); } g.globalAlpha = 1;
      g.beginPath(); g.arc(left / 2, y, R, 0, 7); g.fillStyle = done ? GREEN : me ? PALE : 'rgba(28,17,12,.82)'; g.fill(); if (!done && !me) { g.lineWidth = 2.5; g.strokeStyle = 'rgba(246,239,221,.6)'; g.stroke(); } const n = L.name(s); text(s === 5 ? n.toLowerCase() : n, left / 2, y, R * (n.length > 1 ? .92 : 1.08), done || me ? INK : PALE);
      if (done) { const x = w - right / 2, k = R * .5; g.strokeStyle = GREEN; g.lineWidth = Math.max(4, R * .2); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - k, y + k * .1); g.lineTo(x - k * .25, y + k * .8); g.lineTo(x + k * 1.05, y - k * .75); g.stroke(); g.lineCap = 'butt'; }
    }
    if (L.s < 0 || L.cents === null) { this.x = null; return; } const y = Y(L.s), good = Math.abs(L.cents) <= GOOD, to = this.way(L.cents) * span; this.x = this.x === null || this.was !== L.s ? to : this.x + (to - this.x) * (calm() ? 1 : .25); this.was = L.s; const fresh = now - (L.heard || 0) < 1.2, x = mid + this.x;
    g.globalAlpha = fresh ? 1 : .45; if (!good) { g.strokeStyle = PALE; g.lineWidth = 3; g.setLineDash([3, 9]); g.beginPath(); g.moveTo(x - Math.sign(this.x) * R, y); g.lineTo(mid, y); g.stroke(); g.setLineDash([]); }
    if (good) { const h = g.createRadialGradient(x, y, R * .7, x, y, R * 2.4); h.addColorStop(0, GREEN + 'C8'); h.addColorStop(1, GREEN + '00'); g.fillStyle = h; g.beginPath(); g.arc(x, y, R * 2.4, 0, 7); g.fill(); }
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 8; g.shadowOffsetY = 2; g.fillStyle = good ? GREEN : PALE; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    if (good && L.hold > 0 && !L.done[L.s]) { g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(x, y, R * .66, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.min(1, L.hold / HOLD)); g.stroke(); } else if (!good) { const k = R * .42, v = -Math.sign(this.x); g.strokeStyle = INK; g.lineWidth = Math.max(3.5, R * .17); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - v * k * .5, y - k); g.lineTo(x + v * k * .6, y); g.lineTo(x - v * k * .5, y + k); g.stroke(); g.lineCap = 'butt'; } g.globalAlpha = 1;
  }
}
RC.Tuner = Tuner;
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
