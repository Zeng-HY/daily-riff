/* Bring your own riff: pasted text tab, or a Guitar Pro / MusicXML file read by alphaTab. */
(function (root) {
'use strict';
const RC = root.RC, STD = [40, 45, 50, 55, 59, 64];
const uid = () => 'own-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
function finish(title, bars, bpm, extra) {
  if (!bars.some(b => b.ev.length)) throw new Error('There are no notes in those bars.');
  return Object.assign({ id: uid(), kind: 'own', style: 'own', band: 'beat', tone: 'edge', title: title || 'My riff', bpm: [Math.max(35, Math.round(bpm * .6)), Math.round(bpm)], spb: 4, hand: 0, hard: 0, bars }, extra);
}

/* ---- text ---- */
const LABEL = /^\s*(?:[A-Ga-g][#b♭]?)?\s*(?=[|:\-\]])/;
const looksTab = l => { const t = l.replace(LABEL, ''); return (t.match(/-/g) || []).length >= 3 && /^[-0-9xXhHpPbBrRtTvVsS\/\\~().|:<>*=^\[\]{}\s]+$/.test(t); };
RC.fromText = function (text, title, bpm) {
  const lines = text.replace(/[–—−]/g, '-').replace(/\t/g, '    ').split(/\r?\n/).map(l => { const k = l.lastIndexOf('|'); return k > 5 && /^[^-0-9]*$|^\s+\S/.test(l.slice(k + 1)) ? l.slice(0, k + 1) : l; });
  const systems = []; let run = [];
  const close = () => { for (let i = 0; i + 6 <= run.length; i += 6) systems.push(run.slice(i, i + 6)); if (run.length && run.length < 6) run.short = true; run = []; };
  let short = false;
  for (const l of lines.concat('')) { if (looksTab(l)) run.push(l.replace(LABEL, '')); else { if (run.length && run.length % 6) short = true; close(); } }
  if (!systems.length) throw new Error(short ? 'This tab doesn’t have six lines per row, so I can’t tell the strings apart.' : 'I can’t find a tab in that text. It needs six lines of dashes and fret numbers, one per string.');
  const bars = [];
  for (const sys of systems) {
    const W = Math.max(...sys.map(l => l.length)), L = sys.map(l => l.padEnd(W, '-')), cuts = [];
    for (let c = 0; c < W; c++) if (L.filter(l => l[c] === '|').length >= 5) cuts.push(c);
    if (!cuts.length || cuts[0] > 2) cuts.unshift(-1); if (cuts[cuts.length - 1] < W - 3) cuts.push(W);
    for (let k = 0; k + 1 < cuts.length; k++) { const a = cuts[k] + 1, b = cuts[k + 1]; if (b - a >= 4) { const bar = readBar(L.map(l => l.slice(a, b)), b - a); if (bar) bars.push(bar); } }
  }
  while (bars.length && !bars[bars.length - 1].ev.length) bars.pop();
  return finish(title, bars, bpm || 80);
};
function readBar(seg, width) {
  const notes = [];
  seg.forEach((line, row) => {
    const s = 5 - row; let last = null;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i], back = (line[i - 1] || '').toLowerCase();
      if (/\d/.test(ch)) {
        let txt = ch; if (/\d/.test(line[i + 1] || '') && +(ch + line[i + 1]) <= 24) txt += line[++i];
        const f = +txt, col = i - txt.length + 1;
        if (last && back === 'b') { if (f > last.f && f - last.f <= 4) last.bend = f - last.f; continue; }
        if (last && back === 'r') continue;
        const leg = last && (back === 'h' || back === 'p' || back === '^' || back === 't') ? 'h' : last && (back === '/' || back === '\\' || back === 's') ? 's' : '';
        last = { s, f, col, two: txt.length > 1, leg, fin: '', bend: 0, rel: 0, vib: false, soft: back === '(' && line[i + 1] === ')' }; notes.push(last);
      } else if (/x/i.test(ch)) { last = null; notes.push({ s, x: true, col: i }); }
      else if (last && ch.toLowerCase() === 'b' && !/\d/.test(line[i + 1] || '')) last.bend = 2;
      else if (last && (ch === '~' || ch.toLowerCase() === 'v')) last.vib = true;
    }
  });
  const bar = { len: 16, ev: [], chords: [], harm: [] }; if (!notes.length) return bar;
  notes.sort((a, b) => a.col - b.col || a.s - b.s); const groups = [];
  for (const n of notes) { const g = groups[groups.length - 1]; if (g && (n.col === g.col || (n.col === g.col + 1 && (g.n.some(m => m.two) || n.two) && !g.n.some(m => m.s === n.s)))) g.n.push(n); else groups.push({ col: n.col, n: [n] }); }
  /* text tab has no written rhythm: the spacing between the numbers stands in for it */
  const c0 = Math.min(groups[0].col, groups[0].col <= 3 ? 3 : 1), use = width - c0, unit = groups.length > 16 ? .5 : 1; let prev = -unit;
  let at = groups.map(g => { const t = Math.max(prev + unit, Math.round((g.col - c0) / use * 16 / unit) * unit); return prev = t; });
  if (at[at.length - 1] > 16 - unit) at = groups.map((g, i) => Math.floor(i * 16 / groups.length / unit) * unit);
  groups.forEach((g, i) => { const len = Math.max(unit, Math.min(8, (i + 1 < at.length ? at[i + 1] : 16) - at[i])), ghost = g.n.every(n => n.x), mark = g.n.every(n => n.soft) ? -1 : 0;                 /* a number in brackets is barely touched */
    bar.ev.push({ t: at[i], len, ghost, mark, notes: g.n.map(n => { const o = Object.assign({ len }, n); delete o.col; delete o.two; delete o.soft; return o; }) }); });
  return bar;
}

/* ---- Guitar Pro and MusicXML ---- */
let loading = null;
RC.needAlpha = () => root.alphaTab ? Promise.resolve(root.alphaTab) : loading = loading || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/alphaTab.min.js'; s.onload = () => ok(root.alphaTab); s.onerror = () => { loading = null; no(new Error('The file reader did not load. Check the connection and try again.')); }; document.head.append(s); });
RC.readScore = function (bytes, at) {
  let score; try { score = at.importer.ScoreLoader.loadScoreFromBytes(bytes, new at.Settings()); } catch (e) { throw new Error('I can’t read this file. Guitar Pro (.gp, .gpx, .gp5, .gp4, .gp3) and MusicXML work.'); }
  const tracks = score.tracks.map((t, i) => ({ i, name: t.name || `Track ${i + 1}`, strings: (t.staves[0] && t.staves[0].stringTuning && t.staves[0].stringTuning.tunings || []).length })).filter(t => t.strings === 6);
  if (!tracks.length) throw new Error('There is no six-string guitar part in this file.');
  return { score, tracks, title: [score.title, score.artist].filter(Boolean).join(', '), bars: score.masterBars.length };
};
RC.firstBar = (score, track) => { const b = score.tracks[track].staves[0].bars, i = b.findIndex(x => x.voices.some(v => v.beats.some(q => q.notes.length))); return Math.max(0, i); };
const LOUD = [.3, .38, .46, .54, .64, .74, .86, .96];      /* ppp to fff */
RC.fromScore = function (info, track, from, to, title) {
  const { score } = info, staff = score.tracks[track].staves[0], tun = [...staff.stringTuning.tunings].reverse(), bars = [];
  const diff = tun.map((m, i) => m - STD[i]), base = [...diff].sort((a, b) => a - b)[2], alt = diff.map(d => d - base), cap = staff.capo || 0;
  const mb0 = score.masterBars[from], den = mb0.timeSignatureDenominator, spb = den === 8 && mb0.timeSignatureNumerator % 3 === 0 ? 6 : 16 / den; let tempo = score.tempo;
  score.masterBars.slice(0, to + 1).forEach(m => { const a = m.tempoAutomations || []; if (a.length) tempo = a[a.length - 1].value; });
  const open = {};
  for (let i = from; i <= to; i++) {
    const mb = score.masterBars[i], bar = { len: mb.timeSignatureNumerator * 16 / mb.timeSignatureDenominator, ev: [], chords: [], harm: [] }, at = new Map();
    for (const v of staff.bars[i].voices) for (const q of v.beats) {
      if (q.graceType) continue; const t = Math.round(q.playbackStart / 240 * 1000) / 1000, len = q.playbackDuration / 240;
      if (q.chord && q.chord.name) bar.chords.push([t, q.chord.name]);
      for (const n of q.notes) {
        const s = n.string - 1; if (s < 0 || s > 5) continue; const key = i + '.' + s;
        if (n.isTieDestination) { if (open[s]) open[s].len += len; continue; }
        const o = { s, len, fin: '' };
        if (n.isDead) o.x = true; else Object.assign(o, { f: n.fret + cap, leg: n.hammerPullOrigin ? 'h' : n.slideOrigin ? 's' : '', bend: n.hasBend && n.bendPoints ? Math.max(...n.bendPoints.map(b => b.value)) / 2 : 0, rel: 0, vib: !!n.vibrato });
        open[s] = o; if (!at.has(t)) at.set(t, { t, len, notes: [], how: q.dynamics }); const e = at.get(t); if (n.accentuated === 1 || n.accentuated === 2) e.mark = 1; else if (n.isGhost && !e.mark) e.mark = -1; if (!e.notes.some(m => m.s === s)) e.notes.push(o); e.len = Math.max(e.len, len);
      }
    }
    bar.ev = [...at.values()].filter(e => e.t < bar.len - 1e-6).sort((a, b) => a.t - b.t);  /* files with one beat too many exist */ bar.ev.forEach(e => { e.ghost = e.notes.every(n => n.x); }); bars.push(bar);
  }
  /* how hard each note is played, if the file says so; most files say the same for all of them, and then the beat decides */
  const all = bars.flatMap(b => b.ev), says = new Set(all.map(e => e.how)).size > 1; for (const e of all) { if (says && LOUD[e.how] !== undefined) e.v = Math.max(.3, Math.min(1, LOUD[e.how] + .16 * (e.mark || 0))); delete e.how; }
  const swing = { 1: [1, .64], 2: [2, .64] }[mb0.tripletFeel] || null;
  return finish(title || info.title, bars, tempo / (spb === 6 ? 1.5 : den === 8 ? .5 : 1), { spb, swing, alt: alt.some(Boolean) ? alt : undefined, band: spb === 4 && bars.every(b => b.len === 16) ? 'beat' : null });
};
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
