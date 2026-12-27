/* The tab strip under the neck: numbers, counts, strokes, and a line that follows the music. */
(function (root) {
'use strict';
const RC = root.RC, NS = 'http://www.w3.org/2000/svg';
const el = (n, a, kids) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (typeof kids === 'string') e.textContent = kids; else if (kids) kids.forEach(c => c && e.append(c)); return e; };
class Tab {
  constructor(box, onBar) { this.box = box; this.onBar = onBar; this.inner = document.createElement('div'); this.inner.className = 'rows'; box.append(this.inner); }
  show(p, a, b) { this.p = p; this.a = a; this.b = b; this.key = ''; this.render(); }
  render() {
    const p = this.p; if (!p) return; const W = this.box.clientWidth, H = this.box.clientHeight; if (!W || !H) return;
    const key = [p.id, W, H].join(); if (key === this.key) return this.mark(); this.key = key;
    const n = p.bars.length, longest = Math.max(...p.bars.map(b => b.len)), perRow = H / n >= 200 ? 1 : Math.max(1, Math.min(n, 2, Math.floor((W - 40) / (longest * 19)) || 1));
    const rows = Math.ceil(n / perRow), seen = Math.min(rows, H >= 235 ? 2 : 1), rowH = H / seen, gap = Math.max(10, Math.min(34, (rowH - 61) / 5.84)), unit = (W - 36) / (perRow * longest), indent = Math.max(16, unit * .75);
    let size = Math.min(28, gap * .98);                    /* as big as fits, without two numbers touching on one string */
    for (const bar of p.bars) { const last = {}, step = (bar.len * unit - indent) / bar.len; for (const e of bar.ev) for (const m of e.notes) { const c = m.x ? 1 : String(m.f).length, q = last[m.s]; if (q) size = Math.min(size, ((e.t - q.t) * step - 5) / (.28 * (c + q.c))); last[m.s] = { t: e.t, c }; } }
    size = Math.max(11, size); const lift = size * .5 + 8, top = 16 + lift + Math.max(0, (rowH - 61 - gap * 5 - size * .86) / 2);   /* chord names stay clear of the arcs on the top string */
    this.inner.replaceChildren(); this.rowH = rowH; this.rows = rows; this.seen = seen; this.place = []; this.marks = new Map(); this.heads = [];
    for (let r = 0; r < rows; r++) {
      const mine = p.bars.slice(r * perRow, (r + 1) * perRow), svg = el('svg', { width: W, height: rowH, class: 'row' }); let x0 = 18;
      mine.forEach((bar, k) => {
        const i = r * perRow + k, w = bar.len * unit, left = x0, X = t => left + indent + t * (w - indent) / bar.len, Y = s => top + (5 - s) * gap, g = el('g', { class: 'bar', 'data-bar': i, role: 'button', tabindex: 0, 'aria-label': `Bar ${i + 1}` });
        g.append(el('rect', { x: x0, y: 0, width: w, height: rowH, class: 'hit' }));
        for (let s = 0; s < 6; s++) g.append(el('line', { x1: x0, x2: x0 + w, y1: Y(s), y2: Y(s), class: 'ln' }));
        g.append(el('line', { x1: x0, x2: x0, y1: Y(5), y2: Y(0), class: 'bl' }), el('line', { x1: x0 + w, x2: x0 + w, y1: Y(5), y2: Y(0), class: 'bl' }));
        if (n > 1) g.append(el('circle', { cx: x0 + 10, cy: top - lift - 5, r: 10, class: 'no' }), el('text', { x: x0 + 10, y: top - lift - .5, class: 'non' }, String(i + 1)));
        const label = bar.chords.length > 1 && unit * 4 < 60 ? 13 : 16; let free = x0 + (n > 1 ? 26 : 0); for (const [t, name] of bar.chords) { const x = Math.max(X(t) - 6, free); free = x + name.length * label * .56 + 7; g.append(el('text', { x, y: top - lift, class: 'ch', 'font-size': label }, name.replace('b', '♭').replace('#', '♯'))); }
        const base = Y(0) + size * .36 + 20, spb = p.spb, words = spb === 4 ? ['', 'e', '&', 'a'] : spb === 3 ? ['', '&', 'a'] : [], used = new Set(bar.ev.filter(e => !e.ghost).map(e => e.t));
        for (let t = 0; t < bar.len; t++) { const q = t % spb; if (!q) g.append(el('text', { x: X(t), y: base, class: 'ct b' }, String(t / spb + 1))); else if (used.has(t) && words[q]) g.append(el('text', { x: X(t), y: base, class: 'ct' }, words[q])); }
        const prev = {};
        for (const e of bar.ev) {
          const pair = e.notes.filter(m => m.leg === 'h'), low = pair.length > 1 ? Math.min(...pair.map(m => m.s)) : -1;   /* two strings at once: one arc above, one below */
          const eg = el('g', { class: e.ghost ? 'ev gh' : 'ev' }); g.append(eg); this.marks.set(i + '.' + e.t, eg);
          for (const m of e.notes) {
            const x = X(e.t), y = Y(m.s), txt = m.x ? '×' : String(m.f), bw = txt.length * size * .56 + 5, l = prev[m.s];
            eg.append(el('rect', { x: x - bw / 2, y: y - size * .52, width: bw, height: size * 1.04, rx: size * .3, class: 'bg' }), el('text', { x, y: y + size * .35, 'font-size': size, class: 'fr' }, txt));
            if (m.leg && l && x - l.x > 10) { const a = l.x + l.w / 2 + 1, z = x - bw / 2 - 1; g.append(m.leg === 's' ? el('line', { x1: a, x2: z, y1: y + (m.f > l.f ? 4 : -4), y2: y + (m.f > l.f ? -4 : 4), class: 'sl' }) : (d => el('path', { d: `M${l.x} ${y - size * .5 * d}Q${(l.x + x) / 2} ${y - (size * .5 + Math.min(9, gap * .5)) * d} ${x} ${y - size * .5 * d}`, class: 'sl' }))(m.s === low ? -1 : 1)); }
            if (m.bend) g.append(el('path', { d: `M${x + bw / 2} ${y}q9 0 9 ${-gap * .9}m-4 5l4 -5l4 5`, class: 'sl' }), el('text', { x: x + bw / 2 + 12, y: y - gap * .62, class: 'sm' }, m.bend >= 2 ? 'full' : m.bend >= 1 ? '½' : '¼'));
            if (m.vib && m === e.notes[e.notes.length - 1]) g.append(el('path', { d: `M${x + bw / 2 + 2} ${y}` + 'q3 -5 6 0t6 0t6 0t6 0', class: 'sl' }));
            prev[m.s] = { x, w: bw, f: m.f };
          }
          const hand = p.hand === 8 ? e.t / (spb / 2) : p.hand === 16 ? e.t : -1; if (hand >= 0 && Number.isInteger(hand) && e.notes.some(m => !m.leg)) { const x = X(e.t), y = base + 11; g.append(el('path', { d: hand % 2 ? `M${x - 4} ${y + 3}h8l-4 -7z` : `M${x - 4} ${y - 4}h8l-4 7z`, class: 'st' })); }
        }
        svg.append(g); this.place[i] = { r, X, len: bar.len, g }; x0 += w;
      });
      const head = el('g', { class: 'head' }, [el('rect', { x: -2, y: top - gap * .45, width: 4, height: gap * 5.9, rx: 2 })]); head.style.display = 'none'; svg.prepend(head);   /* behind the numbers */ this.heads.push(head); this.inner.append(svg);
    }
    const pick = ev => { const b = ev.target.closest && ev.target.closest('.bar'); if (b && n > 1) this.onBar(+b.dataset.bar); };
    this.inner.onclick = pick; this.inner.onkeydown = ev => { if (ev.key === 'Enter') pick(ev); };
    this.mark();
  }
  mark() { this.place.forEach((q, i) => q.g.classList.toggle('off', i < this.a || i > this.b)); this.scroll(this.place[this.a].r); this.lit = null; }
  scroll(r) { const t = Math.max(0, Math.min(r, this.rows - this.seen)); if (t !== this.at) { this.at = t; this.inner.style.transform = `translateY(${-t * this.rowH}px)`; } }
  /* step counts from the start of the loop */
  follow(tl, pos) {
    if (!this.place) return; let on = null;
    this.heads.forEach(h => h.style.display = 'none');
    if (pos && pos.step >= 0) {
      let k = tl.starts.length - 1; while (k > 0 && tl.starts[k] > pos.step) k--; const i = this.a + k, q = this.place[i]; if (!q) return; const t = pos.step - tl.starts[k], h = this.heads[q.r];
      h.style.display = ''; h.setAttribute('transform', `translate(${q.X(t)} 0)`); this.scroll(q.r); let best = -1; for (const e of this.p.bars[i].ev) if (e.t <= t + .02) best = e.t; if (best >= 0) on = i + '.' + best;
    }
    if (on !== this.lit) { if (this.lit && this.marks.get(this.lit)) this.marks.get(this.lit).classList.remove('on'); if (on) this.marks.get(on).classList.add('on'); this.lit = on; }
  }
}
RC.Tab = Tab;
})(typeof globalThis !== 'undefined' ? globalThis : this);
