/* The tab strip under the neck: numbers, counts, strokes, and a line that follows the music. */
(function (root) {
'use strict';
const RC = root.RC, NS = 'http://www.w3.org/2000/svg';
const el = (n, a, kids) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (typeof kids === 'string') e.textContent = kids; else if (kids) kids.forEach(c => c && e.append(c)); return e; };
/* where each step of a bar stands, from 0 to w. Steps are equally far apart, but quick notes on one string push the rest aside until their numbers fit */
const spread = (bar, w, size) => {
  const ts = [...new Set([0, ...bar.ev.map(e => e.t), bar.len])].sort((a, b) => a - b), at = new Map(bar.ev.map(e => [e.t, e])), wide = m => m.x ? 1 : String(m.f).length; let short = 0, spare = 0;
  const seg = ts.slice(1).map((t, i) => { const a = at.get(ts[i]), b = at.get(t), has = (t - ts[i]) * w / bar.len; let need = 0; if (a && b) for (const m of b.notes) { const q = a.notes.find(n => n.s === m.s); if (q) need = Math.max(need, .28 * (wide(q) + wide(m)) * size + (m.leg === 's' ? 14 : 7)); } if (has < need) short += need - has; else spare += has - need; return { has, need }; });
  const give = spare ? Math.min(.6, short / spare) : 0, take = short ? give * spare / short : 0, x = [0]; seg.forEach(({ has, need }, i) => x.push(x[i] + has + (has < need ? (need - has) * take : (need - has) * give)));
  return Object.assign(t => { let i = ts.length - 2; while (i > 0 && ts[i] > t) i--; return x[i] + (x[i + 1] - x[i]) * (t - ts[i]) / (ts[i + 1] - ts[i]); }, { easy: short <= .3 * spare });
};
class Tab {
  constructor(box, onBar) { this.box = box; this.onBar = onBar; this.inner = document.createElement('div'); this.inner.className = 'rows'; box.append(this.inner); }
  /* covered: no numbers, only chords and beats; tapping a bar uncovers it. only: leave out the bars that are not played, so that the rest can be read from a chair */
  show(p, a, b, covered, only) { this.p = p; this.a = a; this.b = b; this.lo = only ? a : 0; this.hi = only ? b : p.bars.length - 1; this.key = ''; this.box.classList.toggle('cover', !!covered); this.loose = false; this.told = new Map(); this.ask(false); this.render(); }
  peek(i) { if (this.place[i]) this.place[i].g.classList.add('peek'); }
  open() { this.box.classList.remove('cover'); }
  /* what was heard: a right note shows itself on a covered tab, a missed one wears a ring until it is right. which: only these notes of a chord */
  tell(at, ok, which) { this.told.set(at, { ok, which }); this.dress(at); }
  dress(at) { const g = this.marks.get(at), v = this.told.get(at); if (!g) return; g.classList.toggle('good', !!v && v.ok); [...g.querySelectorAll('.bg')].forEach((r, i) => r.classList.toggle('ring', !!v && !v.ok && (!v.which || v.which.includes(i)))); }
  /* a new time round from memory starts with an empty page again */
  hide() { for (const [at, v] of this.told) if (v.ok) { this.told.delete(at); this.dress(at); } }
  /* waiting for a bar to be picked; guess is the one that will be taken if nobody picks */
  ask(on, guess) { this.box.classList.toggle('asking', !!on); (this.place || []).forEach((q, i) => q.g.classList.toggle('guess', !!on && i === guess)); }
  turn(text) { if (this.said !== text) { this.said = text; this.inner.querySelectorAll('.yt').forEach(t => t.textContent = text); } }
  render() {
    const p = this.p; if (!p) return; const W = this.box.clientWidth, H = this.box.clientHeight; if (!W || !H) return;
    const key = [p.id, W, H].join(); if (key === this.key) return this.mark(); this.key = key;
    const bars = p.bars.slice(this.lo, this.hi + 1), n = bars.length, longest = Math.max(...bars.map(b => b.len));
    /* so many bars in a row: how big can the numbers be? */
    const plan = perRow => {
      const cap = perRow * longest, lines = []; let full = 9e9; bars.forEach((b, i) => { if (full + b.len > cap + .01) { lines.push([]); full = 0; } lines[lines.length - 1].push(this.lo + i); full += b.len; });
      const rows = lines.length, seen = Math.min(rows, H >= 235 ? 2 : 1), rowH = H / seen, gap = Math.max(10, Math.min(34, (rowH - 61) / 5.84)), unit = (W - 36) / cap, indent = Math.max(16, unit * .75);
      let size = Math.min(28, gap * .98); while (size > 11 && !bars.every(b => spread(b, b.len * unit - indent, size).easy)) size--;
      return { cap, lines, rows, seen, rowH, gap, unit, size: Math.max(11, size) };
    };
    let L = plan(H / n >= 200 ? 1 : Math.max(1, Math.min(n, 2, Math.floor((W - 40) / (longest * 19)) || 1))); if (L.size < 17 && n > 1) { const one = plan(1); if (one.size > L.size * 1.2) L = one; }
    const { cap, lines, rows, seen, rowH, gap, size } = L, lift = size * .5 + 8, top = 16 + lift + Math.max(0, (rowH - 61 - gap * 5 - size * .86) / 2);   /* chord names stay clear of the arcs on the top string */
    this.said = ''; this.inner.replaceChildren(); this.rowH = rowH; this.rows = rows; this.seen = seen; this.place = []; this.marks = new Map(); this.heads = [];
    for (let r = 0; r < rows; r++) {
      const mine = lines[r].map(i => p.bars[i]), long = mine.reduce((s, b) => s + b.len, 0), unit = (W - 36) / (long > cap * .6 ? long : cap), indent = Math.max(16, unit * .75, size * .7), svg = el('svg', { width: W, height: rowH, class: 'row' }), fields = []; let x0 = 18, field = null;      /* every row fills the page, except a short one at the end */
      mine.forEach((bar, k) => {
        const i = lines[r][k], w = bar.len * unit, left = x0, along = spread(bar, w - indent, size), X = t => left + indent + along(t), Y = s => top + (5 - s) * gap, g = el('g', { class: 'bar', 'data-bar': i, role: 'button', tabindex: 0, 'aria-label': `Bar ${i + 1}` });
        g.append(el('rect', { x: x0, y: 0, width: w, height: rowH, class: 'hit' }));
        for (let s = 0; s < 6; s++) g.append(el('line', { x1: x0, x2: x0 + w, y1: Y(s), y2: Y(s), class: 'ln' }));
        g.append(el('line', { x1: x0, x2: x0, y1: Y(5), y2: Y(0), class: 'bl' }), el('line', { x1: x0 + w, x2: x0 + w, y1: Y(5), y2: Y(0), class: 'bl' }));
        if (n > 1) g.append(el('circle', { cx: x0 + 10, cy: top - lift - 5, r: 10, class: 'no' }), el('text', { x: x0 + 10, y: top - lift - .5, class: 'non' }, String(i + 1)));
        const label = bar.chords.length > 1 && unit * 4 < 60 ? 13 : 16; let free = x0 + (n > 1 ? 26 : 0); for (const [t, name, num] of bar.chords) { const x = Math.max(X(t) - 6, free), c = el('text', { x, y: top - lift, class: 'ch', 'font-size': label }, [el('tspan', {}, RC.nice(name)), num && el('tspan', { dx: label * .42, class: 'num', 'font-size': label - 2 }, num)]); free = x + (name.length * .56 + (num ? .42 + num.length * .52 : 0)) * label + 9; g.append(c); }
        const base = Y(0) + size * .36 + 20, spb = p.spb, words = spb === 4 ? ['', 'e', '&', 'a'] : spb === 3 ? ['', '&', 'a'] : [], used = new Set(bar.ev.filter(e => !e.ghost).map(e => e.t));
        for (let t = 0; t < bar.len; t++) { const q = t % spb; if (!q) g.append(el('text', { x: X(t), y: base, class: 'ct b' }, String(t / spb + 1))); else if (used.has(t) && words[q]) g.append(el('text', { x: X(t), y: base, class: 'ct' }, words[q])); }
        /* yours to fill: open bars next to each other become one field */
        if (bar.you !== undefined) { const a = X(bar.you) - (bar.you ? unit * .5 : indent * .5), f = field && bar.you === 0 ? field : { a }; f.z = x0 + w - 8; if (f !== field) fields.push(f); field = f; } else field = null;
        const prev = {};
        for (const e of bar.ev) {
          const pair = e.notes.filter(m => m.leg === 'h'), low = pair.length > 1 ? Math.min(...pair.map(m => m.s)) : -1;   /* two strings at once: one arc above, one below */
          const eg = el('g', { class: e.ghost ? 'ev gh' : 'ev' }); g.append(eg); this.marks.set(i + '.' + e.t, eg);
          for (const m of e.notes) {
            const x = X(e.t), y = Y(m.s), txt = m.x ? '×' : String(m.f), bw = txt.length * size * .56 + 5, l = prev[m.s];
            eg.append(el('rect', { x: x - bw / 2, y: y - size * .52, width: bw, height: size * 1.04, rx: size * .3, class: 'bg' }), el('text', { x, y: y + size * .35, 'font-size': size, class: 'fr' }, txt));
            if (m.leg && l && x - l.x > 10) { const a = l.x + l.w / 2 + 1, end = x - bw / 2 - 1; g.append(m.leg === 's' ? el('line', { x1: a, x2: end, y1: y + (m.f > l.f ? 4 : -4), y2: y + (m.f > l.f ? -4 : 4), class: 'sl' }) : (d => el('path', { d: `M${l.x} ${y - size * .5 * d}Q${(l.x + x) / 2} ${y - (size * .5 + Math.min(9, gap * .5)) * d} ${x} ${y - size * .5 * d}`, class: 'sl' }))(m.s === low ? -1 : 1)); }
            if (m.bend) g.append(el('path', { d: `M${x + bw / 2} ${y}q9 0 9 ${-gap * .9}m-4 5l4 -5l4 5`, class: 'sl' }), el('text', { x: x + bw / 2 + 12, y: y - gap * .62, class: 'sm' }, m.bend >= 2 ? 'full' : m.bend >= 1 ? '½' : '¼'));
            if (m.vib && m === e.notes[e.notes.length - 1]) g.append(el('path', { d: `M${x + bw / 2 + 2} ${y}` + 'q3 -5 6 0t6 0t6 0t6 0', class: 'sl' }));
            if (e.early && m === e.notes[e.notes.length - 1]) { const a = x + bw / 2 + 1, z = Math.min(W - 3, (e.t + 1 < bar.len ? X(e.t + 1) : left + w + indent) + size * .3), q = y - size * .3; g.append(el('path', { d: `M${a} ${q}Q${(a + z) / 2} ${q - size * .45} ${z} ${q}`, class: 'sl' })); }      /* rings over the beat, and no further: the next stroke is a new one */
            prev[m.s] = { x, w: bw, f: m.f };
          }
          const hand = p.hand === 8 ? e.t / (spb / 2) : p.hand === 16 ? e.t : -1; if (hand >= 0 && Number.isInteger(hand) && e.notes.some(m => !m.leg)) { const x = X(e.t), y = base + 11, k = e.mark > 0 ? 1.45 : e.ghost || e.mark < 0 ? .72 : 1; g.append(el('path', { d: hand % 2 ? `M${x - 4 * k} ${y + 3 * k}h${8 * k}l${-4 * k} ${-7 * k}z` : `M${x - 4 * k} ${y - 4 * k}h${8 * k}l${-4 * k} ${7 * k}z`, class: 'st' })); }     /* a big arrow: dig in; a small one: barely touch it */
        }
        svg.append(g); this.place[i] = { r, X, len: bar.len, g }; x0 += w;
      });
      const y5 = top - gap * .4; fields.forEach(({ a, z }) => { const box = { x: a, y: y5, width: z - a, height: gap * 5.8, rx: 10 }; svg.append(el('rect', Object.assign({ class: 'yp' }, box)), el('rect', Object.assign({ class: 'yz' }, box)), el('text', { x: (a + z) / 2, y: top + gap * 2.5 + 9, class: 'yt' }, 'You')); });
      const head = el('g', { class: 'head' }, [el('rect', { x: -2, y: top - gap * .45, width: 4, height: gap * 5.9, rx: 2 })]); head.style.display = 'none'; fields.length ? svg.append(head) : svg.prepend(head);   /* behind the numbers */ this.heads.push(head); this.inner.append(svg);
    }
    const pick = ev => { const b = ev.target.closest && ev.target.closest('.bar'); if (b) this.onBar(+b.dataset.bar); };
    this.inner.onclick = pick; this.inner.onkeydown = ev => { if (ev.key === 'Enter') pick(ev); };
    this.mark();
  }
  mark() { this.told && this.told.forEach((v, at) => this.dress(at)); this.place.forEach((q, i) => q.g.classList.toggle('off', i < this.a || i > this.b)); this.scroll(this.place[this.a].r); this.lit = null; }
  scroll(r) { const t = Math.max(0, Math.min(r, this.rows - this.seen)); if (t !== this.at) { this.at = t; this.inner.style.transform = `translateY(${-t * this.rowH}px)`; } }
  /* step counts from the start of the loop */
  follow(tl, pos) {
    if (!this.place) return; let on = null;
    this.heads.forEach(h => h.style.display = 'none');
    if (pos && pos.step >= 0) {
      let k = tl.starts.length - 1; while (k > 0 && tl.starts[k] > pos.step) k--; const i = this.a + k, q = this.place[i]; if (!q) return; const t = pos.step - tl.starts[k], h = this.heads[q.r];
      h.style.display = ''; h.setAttribute('transform', `translate(${q.X(t)} 0)`); this.scroll(q.r); let best = -1; if (!this.loose) for (const e of this.p.bars[i].ev) if (e.t <= t + .02) best = e.t; if (best >= 0) on = i + '.' + best;
    }
    if (on !== this.lit) { if (this.lit && this.marks.get(this.lit)) this.marks.get(this.lit).classList.remove('on'); if (on) this.marks.get(on).classList.add('on'); this.lit = on; }
  }
}
RC.Tab = Tab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
