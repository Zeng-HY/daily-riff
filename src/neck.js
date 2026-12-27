/* The fretboard: a rosewood neck drawn at true fret spacing, with moving fingers on it. */
(function (root) {
'use strict';
const RC = root.RC;
const FINGER = { T: '#F6EFDD', 1: '#7CC9F5', 2: '#F8D24E', 3: '#FF8F70', 4: '#8BE3A6', 0: '#E9DFC6', '': '#F6EFDD' };
RC.FINGER = FINGER;
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const INK = '#1C110C', DOTS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24], WIRE = n => 1 - Math.pow(2, -n / 12);
const calm = () => root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* rosewood: the grain is the same every time */
RC.wood = function (g, x0, top, w, H) {
  const wood = g.createLinearGradient(0, top, 0, top + H); wood.addColorStop(0, '#4A2E22'); wood.addColorStop(.5, '#3D251B'); wood.addColorStop(1, '#2E1A13'); g.fillStyle = wood; g.fillRect(x0, top, w - x0, H);
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; g.save(); g.beginPath(); g.rect(x0, top, w - x0, H); g.clip();
  for (let i = 0; i < H * .9; i++) { const y = top + rnd() * H, x = rnd() * w, l = 60 + rnd() * 340; g.strokeStyle = rnd() < .62 ? `rgba(18,8,4,${.05 + rnd() * .16})` : `rgba(150,98,70,${.04 + rnd() * .1})`; g.lineWidth = .5 + rnd() * 1.1; g.beginPath(); g.moveTo(x - l / 2, y); g.quadraticCurveTo(x, y + rnd() * 3 - 1.5, x + l / 2, y + rnd() * 2 - 1); g.stroke(); }
  g.restore(); g.fillStyle = '#E9DFC6'; g.fillRect(x0, top - 3, w - x0, 3); g.fillRect(x0, top + H, w - x0, 3);
};
RC.wire = (g, x, top, H) => { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 1.5, top, 3, H); const m = g.createLinearGradient(x - 2, 0, x + 2, 0); m.addColorStop(0, '#8E887C'); m.addColorStop(.45, '#EFEBDF'); m.addColorStop(1, '#7F796D'); g.fillStyle = m; g.fillRect(x - 2, top, 4, H); };

class Neck {
  /* o: left and right margins in px, numbers under the inlay frets */
  constructor(canvas, o) { this.c = canvas; this.g = canvas.getContext('2d'); this.o = Object.assign({ left: 0, right: 0, foot: 26, head: 4 }, o); this.vib = {}; this.taps = []; this.glow = []; this.ear = false; this.from = 0; this.to = 5; this.tl = null; }
  range(lo, hi, hand) {
    this.from = lo <= 2 ? 0 : lo - 2; this.to = Math.max(this.from + 5, hi + 1); this.hand = hand;
    this.left = this.from === 0 ? this.o.left : 0; this.right = hand ? 76 : this.o.right; this.board = null; this.size();
  }
  size() {
    const r = this.c.getBoundingClientRect(), d = Math.min(3, root.devicePixelRatio || 1);
    if (!r.width || !r.height) return false;
    if (this.w === r.width && this.h === r.height && this.d === d && this.board) return true;
    this.w = r.width; this.h = r.height; this.d = d; this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d);
    this.top = this.o.head; this.bot = this.h - this.o.foot; const pad = (this.bot - this.top) * .095; this.y0 = this.top + pad; this.gap = (this.bot - this.top - 2 * pad) / 5;
    this.R = Math.max(9, Math.min(this.gap * .45, (this.X(this.to) - this.X(this.to - 1)) * .46, 30)); this.board = this.paintBoard(); return true;
  }
  X(n) { const a = WIRE(this.from), b = WIRE(this.to); return this.left + (WIRE(n) - a) / (b - a) * (this.w - this.left - this.right); }
  spot(f) { return f <= 0 ? this.left - Math.max(this.R + 7, this.left * .42) : this.X(f - 1) * .44 + this.X(f) * .56; }
  Y(s) { return this.y0 + (5 - s) * this.gap; }

  paintBoard() {
    const cv = document.createElement('canvas'); cv.width = this.c.width; cv.height = this.c.height; const g = cv.getContext('2d'); g.scale(this.d, this.d);
    const { w, top, bot } = this, x0 = this.from === 0 ? this.left : 0, H = bot - top; RC.wood(g, x0, top, w, H);
    const mid = (top + bot) / 2, pearl = (x, y) => { const p = Math.min(11, this.gap * .24), q = g.createRadialGradient(x - p * .3, y - p * .4, 1, x, y, p); q.addColorStop(0, '#F5F1E6'); q.addColorStop(1, '#BDB6A2'); g.fillStyle = q; g.globalAlpha = .8; g.beginPath(); g.arc(x, y, p, 0, 7); g.fill(); g.globalAlpha = 1; };
    for (const n of DOTS) if (n > this.from && n <= this.to) { const x = (this.X(n - 1) + this.X(n)) / 2; if (n % 12) pearl(x, mid); else { pearl(x, mid - this.gap); pearl(x, mid + this.gap); } }
    for (let n = Math.max(1, this.from); n <= this.to; n++) { const x = this.X(n); if (x >= 2) RC.wire(g, x, top, H); }
    if (this.from === 0) { g.fillStyle = '#EFE6CF'; g.fillRect(x0 - 9, top - 3, 10, H + 6); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x0 + 1, top, 3, H); }
    if (this.o.foot > 20) { g.fillStyle = '#F6EFDD'; g.font = '600 15px Jost, Futura, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const n of DOTS) if (n > this.from && n <= this.to) g.fillText(n, (this.X(n - 1) + this.X(n)) / 2, bot + 15); }
    return cv;
  }
  strings(now) {
    const g = this.g, W = [3.6, 3, 2.4, 1.9, 1.5, 1.2];
    for (let s = 0; s < 6; s++) {
      const y = this.Y(s), v = this.vib[s], age = v ? now - v.t : 9, A = age < 1.6 && !calm() ? Math.min(6, this.gap * .12) * Math.exp(-age * 2.6) * v.a : 0;
      const line = (col, lw, dy) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(this.from === 0 ? this.left - 9 : 0, y + dy);
        if (A < .3) g.lineTo(this.w, y + dy); else { g.lineTo(v.x, y + dy); const L = (this.w - v.x) * 1.5; for (let x = v.x; x <= this.w + 8; x += 8) g.lineTo(x, y + dy + A * Math.sin(Math.PI * (x - v.x) / L) * Math.sin(now * 118 + s)); } g.stroke(); };
      line('rgba(0,0,0,.35)', W[s], 2.5); line(s < 3 ? '#C8B98F' : '#E4E0D4', W[s], 0);
    }
  }
  dot(x, y, col, label, k, alpha, hollow) {
    const g = this.g, R = this.R * k; g.globalAlpha = alpha; g.beginPath(); g.arc(x, y, R, 0, 7);
    if (hollow) { g.fillStyle = 'rgba(28,17,12,.72)'; g.fill(); g.lineWidth = Math.max(2.5, this.R * .14); g.strokeStyle = col; g.stroke(); }
    else { g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 8; g.shadowOffsetY = 2; g.fillStyle = col; g.fill(); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; }
    if (label !== '' && label !== undefined) { g.fillStyle = hollow ? col : INK; g.font = `700 ${Math.round(R * 1.12)}px Jost, Accidentals, Futura, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x, y + R * .06); }
    g.globalAlpha = 1;
  }
  /* bare: a tab without fingers shows frets instead; peek: null, or the only bars that may be seen (playing from memory) */
  show(tl, bare, peek) { this.tl = tl; this.bare = bare; this.peek = peek || null; this.hits = {}; this.glow = []; }
  label(n) { return this.bare ? n.f : n.fin; }
  /* this note was heard: it lights up, and so does the fret it was pressed against. secs: how long it goes on ringing; tag: which time it was played */
  light(n, secs, tag) { const now = performance.now() / 1000; this.glow = this.glow.filter(q => q.n.s !== n.s || q.n.f !== n.f); this.glow.push({ n, tag, t: now, end: now + Math.max(.45, secs) }); this.vib[n.s] = { t: now, x: n.f ? this.spot(n.f) : this.left, a: .9 }; }
  shine(all, now) {
    const g = this.g; for (const { q, x, y } of all) { const c = FINGER[this.bare ? '' : q.n.fin], age = now - q.t, k = Math.max(0, Math.min(1, (q.end - now) / .22)), R = this.R * (2.3 + (calm() ? 0 : .9 * Math.exp(-age * 7))), h = g.createRadialGradient(x, y, this.R * .7, x, y, R); h.addColorStop(0, c + 'C8'); h.addColorStop(1, c + '00');
      g.globalAlpha = k; g.fillStyle = h; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 16; g.fillRect((q.n.f ? this.X(q.n.f) : this.left - 4) - 3, y - this.gap * .5, 6, this.gap); g.shadowBlur = 0; g.shadowColor = 'transparent'; g.globalAlpha = 1; }
    for (const { q, x, y } of all) this.dot(x, y, FINGER[this.bare ? '' : q.n.fin], this.label(q.n), calm() ? 1 : 1 + .3 * Math.max(0, 1 - (now - q.t) / .12), Math.max(0, Math.min(1, (q.end - now) / .22)));
  }

  /* pos comes from the player: {step, round} while playing, null when stopped; offer: notes to choose from when it is your turn */
  draw(pos, spStep, offer) {
    if (!this.size()) return; const g = this.g, now = performance.now() / 1000;
    g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.w, this.h); g.drawImage(this.board, 0, 0, this.w, this.h);
    const ev = !this.tl || (offer && offer.only) ? [] : this.peek ? this.tl.ev.filter(e => this.peek.has(e.bar)) : this.tl.ev;
    if (pos && !this.ear) for (const e of ev) if (pos.step >= e.step && pos.step < e.step + 1 && this.hits[e.bar + '.' + e.step] !== pos.round) {
      this.hits[e.bar + '.' + e.step] = pos.round; for (const n of e.notes) this.vib[n.s] = { t: now, x: n.x ? this.X(this.to) * .4 : n.f ? this.spot(n.f) : this.left, a: n.x ? .25 : .3 + .9 * e.v };
    }
    this.strings(now); this.glow = this.glow.filter(q => now < q.end); const lit = new Map(this.glow.map(q => [q.n.s + '.' + q.n.f, q])), shine = [];
    if (this.tl) {
      const seen = new Set(), L = this.tl.len, col = n => FINGER[this.bare ? '' : n.fin];
      for (const e of ev) for (const n of e.notes) { if (n.x) continue; const k = n.s + '.' + n.f; if (seen.has(k)) continue; seen.add(k); g.globalAlpha = .34; g.fillStyle = col(n); g.beginPath(); g.arc(this.spot(n.f), this.Y(n.s), Math.max(4, this.R * .24), 0, 7); g.fill(); g.globalAlpha = 1; }
      const step = pos ? pos.step : -.001, first = pos ? null : ev.find(e => !e.ghost), ahead = pos ? Math.max(2, Math.min(8, .95 / spStep)) : 1 + (first ? first.step : 0);      /* standing still, it shows what comes first */
      const coming = [];
      if (offer) for (const n of offer.notes) this.dot(this.spot(n.f), this.Y(n.s), n.fin === undefined ? '#F6EFDD' : col(n), n.fin === undefined ? '' : this.label(n), n.home ? .74 : .56, offer.soft ? .3 : 1, !n.home);
      for (const e of ev) { if (e.ghost) continue; for (const st of [e.step, e.step + L]) if (st > step && st - step <= ahead + (pos ? 2 : 0)) coming.push([st - step, e]); }
      coming.sort((a, b) => a[0] - b[0]);      /* a bass note that opens a chord brings the whole grip along: the hand has to be there at once */
      while (coming.length && coming[coming.length - 1][0] > ahead && !(coming.length === 2 && coming[0][0] <= ahead && coming[0][1].notes.length === 1 && coming[1][1].notes.length > 2)) coming.pop();
      const live = new Set();
      if (pos) for (const e of ev) for (const n of e.notes) if (!n.x && step >= n.start && step < n.end) live.add(n.s + '.' + n.f);
      coming.slice(0, 2).reverse().forEach(([d, e], i, all) => { const first = i === all.length - 1, a = first ? 1 : .42;
        for (const n of e.notes) { if (n.x) continue; const x = this.spot(n.f), y = this.Y(n.s), c = col(n); if (!live.has(n.s + '.' + n.f)) this.dot(x, y, c, this.label(n), .92, a, true);
          if (first && pos && !calm()) { const k = Math.min(1, d / ahead); g.globalAlpha = (1 - k) * .9; g.lineWidth = 2.5; g.strokeStyle = c; g.beginPath(); g.arc(x, y, this.R * (1 + 1.25 * k), 0, 7); g.stroke(); g.globalAlpha = 1; } } });
      if (pos) for (const e of ev) { const since = step - e.step;
        if (e.ghost) { if (since >= 0 && since < 1) for (const n of e.notes) { const x = this.spot(Math.max(this.from + 1, this.handAt(step))), y = this.Y(n.s), z = this.R * .34; g.globalAlpha = .85 * (1 - since); g.strokeStyle = '#F6EFDD'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - z, y - z); g.lineTo(x + z, y + z); g.moveTo(x + z, y - z); g.lineTo(x - z, y + z); g.stroke(); g.globalAlpha = 1; } continue; }
        for (const n of e.notes) { const into = step - n.start; if (n.x || into < 0 || step >= n.end + .6) continue; const gone = Math.max(0, step - n.end) / .6; let x = this.spot(n.f), y = this.Y(n.s);
          if (n.next) { const go = n.next.start - Math.min(.15 / spStep, (n.next.start - n.start) * .55); if (step > go) x += (this.spot(n.next.f) - x) * Math.min(1, (step - go) / (n.next.start - go)); if (step >= n.next.start) continue; }
          if (n.bend) y -= Math.min(1, into * spStep / .16) * this.gap * .38 * Math.min(1, n.bend / 2); if (n.vib && into * spStep > .2) y += Math.sin(now * 32) * 2.4;
          if (this.ear) { const k = n.s + '.' + n.f, q = lit.get(k); lit.delete(k); if (q && q.tag === pos.round + '.' + e.i) { q.end = Math.max(q.end, now + .05); shine.push({ q, x, y }); } else this.dot(x, y, col(n), this.label(n), .92, .85 * (1 - gone), true); continue; }      /* due, but not heard yet: still hollow */
          const sec = into * spStep, pop = calm() ? 1 : 1 + .5 * e.v * e.v * Math.max(0, 1 - sec / .13);                 /* a hard note jumps, a soft one hardly moves */
          if (!calm() && sec < .34) { g.globalAlpha = .75 * e.v * (1 - sec / .34); g.lineWidth = 1 + 3 * e.v; g.strokeStyle = col(n); g.beginPath(); g.arc(x, y, this.R * (1.1 + sec * 3.2), 0, 7); g.stroke(); g.globalAlpha = 1; }
          this.dot(x, y, col(n), this.label(n), pop, 1 - gone, n.f === 0); } }
      for (const q of lit.values()) shine.push({ q, x: this.spot(q.n.f), y: this.Y(q.n.s) }); this.shine(shine, now);
      if (this.hand) this.pick(pos, step);
      if (pos && pos.lead) { g.globalAlpha = .94; g.fillStyle = '#F6EFDD'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 24; g.font = `700 ${Math.round((this.bot - this.top) * .62)}px Jost, Accidentals, Futura, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(pos.lead, this.w / 2, (this.top + this.bot) / 2 + 6); g.shadowBlur = 0; g.shadowColor = 'transparent'; g.globalAlpha = 1; }
    }
    this.taps = this.taps.filter(t => now - t.t < 1.3);
    for (const t of this.taps) this.dot(this.spot(t.f), this.Y(t.s), '#F6EFDD', t.name, 1, Math.min(1, (1.3 - (now - t.t)) * 2));
  }
  handAt(step) { let f = 5; for (const e of this.tl.ev) { if (e.ghost) continue; if (e.step > step) break; const a = e.notes.map(n => n.f).filter(Boolean); if (a.length) f = Math.min(...a) + 1; } return f; }
  /* the picking hand: down on the beat, up between, whether or not it touches the strings */
  pick(pos, step) {
    const g = this.g, x = this.w - 40, mid = (this.y0 + this.Y(0)) / 2, unit = this.hand === 8 ? 2 : 1, h = step / unit, A = this.gap * 2.55, y = mid + (pos ? A * Math.sin(Math.PI * h) : -A);
    const near = Math.round(h), e = this.tl.ev.find(e => Math.abs(e.step - near * unit) < .01 && e.dir), touch = pos && e && Math.abs(h - near) < .32;
    g.save(); g.translate(x, y); g.globalAlpha = touch ? 1 : .5; g.fillStyle = '#F6EFDD'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 10; const r = Math.min(20, this.gap * .42);
    g.beginPath(); g.moveTo(-r * 1.25, 0); g.bezierCurveTo(-r * .5, -r * .55, r * .3, -r * 1.05, r * .85, -r * .85); g.quadraticCurveTo(r * 1.35, 0, r * .85, r * .85); g.bezierCurveTo(r * .3, r * 1.05, -r * .5, r * .55, -r * 1.25, 0); g.fill(); g.restore(); g.globalAlpha = 1;
  }
  /* which string and fret a finger touched */
  touch(cx, cy) {
    const r = this.c.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; if (y < this.top - 6 || y > this.bot + 6) return null;
    const s = Math.max(0, Math.min(5, 5 - Math.round((y - this.y0) / this.gap))); let f = 0; if (!(this.from === 0 && x < this.left)) { f = this.from + 1; while (f < this.to && x > this.X(f)) f++; }
    return { s, f };
  }
  tapped(s, f, tune) { this.taps = this.taps.filter(t => t.s !== s); this.taps.push({ s, f, t: performance.now() / 1000, name: NAMES[(RC.OPEN[s] + f + (tune || 0) + 120) % 12] }); this.vib[s] = { t: performance.now() / 1000, x: f ? this.spot(f) : this.left, a: 1 }; }
}
RC.Neck = Neck;
})(typeof globalThis !== 'undefined' ? globalThis : this);
