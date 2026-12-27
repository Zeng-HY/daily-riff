/* Bring your own riff: pasted text tab, a Guitar Pro / MusicXML file read by alphaTab, a song that sits in a link, or songs that a number opens. */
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
RC.setFeel = (p, feel) => {
  if (feel === 'straight') p.swing = null;
  if (feel === '8' || feel === '16') p.swing = [feel === '8' ? 2 : 1, 2 / 3];
};
const LOUD = [.3, .38, .46, .54, .64, .74, .86, .96];      /* ppp to fff */
RC.fromScore = function (info, track, from, to, title) {
  const { score } = info, staff = score.tracks[track].staves[0], tun = [...staff.stringTuning.tunings].reverse(), bars = [];
  const diff = tun.map((m, i) => m - STD[i]), base = [...diff].sort((a, b) => a - b)[2], alt = diff.map(d => d - base), cap = staff.capo || 0;
  const mb0 = score.masterBars[from], den = mb0.timeSignatureDenominator, spb = den === 8 && mb0.timeSignatureNumerator % 3 === 0 ? 6 : 16 / den; let tempo = score.tempo;
  score.masterBars.slice(0, from + 1).forEach(m => { const a = m.tempoAutomations || []; if (a.length) tempo = a[a.length - 1].value; });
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
  const swing = { 1: [1, 2/3], 2: [2, 2/3], 3: [1, .75], 4: [2, .75], 5: [1, .25], 6: [2, .25] }[mb0.tripletFeel] || null;
  return finish(title || info.title, bars, tempo / (spb === 6 ? 1.5 : den === 8 ? .5 : 1), { spb, swing, alt: alt.some(Boolean) ? alt : undefined, band: spb === 4 ? 'beat' : null });
};

/* ---- a song in a link. What follows the # in an address stays on the device: a browser never sends it along ----
   {title, bpm: [from, to], bars: [[length in steps, chords, notes, tip]...], tone, band, style, key, capo, why, notes}, written like the riffs in riffs.js. With a capo, frets and chord names count from it and packed by tools/link.cjs */
const LINK = /[#?&]add=([\w-]+)/, BROKEN = 'This song link is not complete. Copy all of it.';
RC.isLink = s => LINK.test(s);
/* unpacks what zlib has packed (deflate, no header). Browsers can do it themselves, but not the older tablets */
const inflate = RC.inflate = function (src, most) {
  let at = 0, hold = 0, n = 0; const out = [], bits = k => { while (n < k) { if (at >= src.length) throw new Error('cut short'); hold |= src[at++] << n; n += 8; } const v = hold & (1 << k) - 1; hold >>>= k; n -= k; return v; };
  const tree = lens => { const count = Array(16).fill(0), from = [0, 0], sym = []; lens.forEach(l => { if (l) count[l]++; }); for (let i = 1; i < 15; i++) from[i + 1] = from[i] + count[i]; lens.forEach((l, s) => { if (l) sym[from[l]++] = s; }); return { count, sym }; };
  const next = t => { let code = 0, first = 0, i = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.count[l]; if (code - c < first) return t.sym[i + code - first]; i += c; first = first + c << 1; code <<= 1; } throw new Error('no such code'); };
  const steps = (extra, base) => extra.map(e => { const v = [base, e]; base += 1 << e; return v; }), LEN = steps([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5], 3).concat([[258, 0]]), FAR = steps([0, 0, 0, 0, ...Array.from({ length: 26 }, (_, i) => (i >> 1) + 1)], 1);
  for (let last = 0; !last;) {
    last = bits(1); const kind = bits(2); let a, b;
    if (kind === 0) { hold = n = 0; const len = src[at] | src[at + 1] << 8; at += 4; if (at + len > src.length) throw new Error('cut short'); for (let i = 0; i < len; i++) out.push(src[at++]); continue; }
    if (kind === 1) { a = tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); b = tree(Array(30).fill(5)); }
    else if (kind === 2) {
      const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, c = Array(19).fill(0), all = []; for (let i = 0; i < hc; i++) c[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3); const t = tree(c);
      while (all.length < hl + hd) { const s = next(t); if (s < 16) all.push(s); else { const v = s === 16 ? all[all.length - 1] || 0 : 0; for (let i = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); i > 0; i--) all.push(v); } } a = tree(all.slice(0, hl)); b = tree(all.slice(hl, hl + hd));
    } else throw new Error('not packed');
    for (let s; (s = next(a)) !== 256;) { if (s < 256) out.push(s); else { const [l, le] = LEN[s - 257], len = l + bits(le), [d, de] = FAR[next(b)], far = d + bits(de); if (far > out.length) throw new Error('before the start'); for (let i = 0; i < len; i++) out.push(out[out.length - far]); } if (out.length > most) throw new Error('too long'); }
  }
  return Uint8Array.from(out);
};
RC.fromLink = function (s) {
  const m = LINK.exec(s); let o; try { o = JSON.parse(new TextDecoder().decode(inflate(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), 2e5))); } catch (e) { throw new Error(BROKEN); }
  return fromSong(o);
};
/* whatever it came in, nothing in it is trusted: only known words, numbers in range, and text that is shown as text */
function fromSong(o) {
  const text = (x, n) => typeof x === 'string' ? x.trim().slice(0, n) : '', one = (x, all, or) => all.includes(x) ? x : or, num = x => Math.max(30, Math.min(220, Math.round(+x) || 0)), title = text(o && o.title, 60), id = [...title.toLowerCase()].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 2147483647, 7).toString(36);      /* the same title is the same song: opened again, the link brings it up to date */
  if (!title || !Array.isArray(o.bars) || !o.bars.length || o.bars.length > 96) throw new Error(BROKEN); const speeds = Array.isArray(o.bpm) ? o.bpm.map(num).sort((a, b) => a - b) : [50, 80];
  const bars = o.bars.map((b, i) => { try {
    const [len, chords, notes, tip] = b; if (!(len > 0 && len <= 48) || String(notes).length > 900 || String(chords).length > 200) throw 0; const x = RC.bar(text(chords, 200), text(notes, 900), null, len)(4);
    if (x.ev.some(e => !(e.t >= 0 && e.t < len && e.len > 0 && e.len <= 64) || e.notes.some(n => n.f > 24))) throw 0; x.chords.forEach(c => { RC.chord(c[1]); if (!(c[0] >= 0 && c[0] < len)) throw 0; }); x.ev.sort((p, q) => p.t - q.t); if (text(tip, 200)) x.tip = text(tip, 200); return x;
  } catch (e) { throw new Error(`Bar ${i + 1} in this link makes no sense.`); } });
  if (!bars.some(b => b.ev.length)) throw new Error('There are no notes in this link.'); let key = text(o.key, 3); try { if (key) RC.chord(key); } catch (e) { key = ''; } const capo = Math.max(0, Math.min(9, Math.round(+o.capo) || 0));
  return Object.assign({ id: 'own-' + id, kind: 'own', style: one(o.style, ['hendrix', 'city', 'jazz', 'bossa', 'blues', 'funk'], 'own'), band: one(o.band, ['castles', 'rock', 'city', 'jazz', 'funk', 'bossa', 'beat'], 'beat'), tone: one(o.tone, ['edge', 'fuzz', 'city', 'jazz', 'funk', 'nylon'], 'edge'), title, bpm: [speeds[0], speeds[speeds.length - 1]], spb: 4, hand: one(o.hand, [8, 16], 0), hard: 0, why: text(o.why, 200), notes: (Array.isArray(o.notes) ? o.notes : []).slice(0, 4).map(n => text(n, 200)), bars }, key ? { key } : {}, capo ? { capo, alt: Array(6).fill(capo) } : {});
}

/* ---- a songbook: songs that come with the page but are locked, for one player. Twelve digits open them on any device.
   The file, made by tools/book.cjs: 16 bytes of salt, 12 bytes that are never used twice, then a list of songs like the one above, AES-256-GCM ---- */
RC.BOOK = 6e5;                                               /* rounds from the digits to the key: a moment for the one who knows them, years for the one who guesses */
RC.bookNumber = s => { const m = /^(?:\S*#)?\s*(\d(?:[ -]?\d){11})$/.exec(String(s).trim()); return m ? m[1].replace(/\D/g, '') : ''; };
RC.readLocked = async function (file, number) {
  const C = root.crypto && root.crypto.subtle, b = new Uint8Array(file); if (!C) throw new Error('Song numbers work only on the web address that starts with https.');
  const raw = await C.importKey('raw', new TextEncoder().encode(number), 'PBKDF2', false, ['deriveKey']), key = await C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b.slice(0, 16), iterations: RC.BOOK }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let text; try { text = await C.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, key, b.slice(28)); } catch (e) { throw new Error('Nothing opens with that number. Check the twelve digits.'); }
  return JSON.parse(new TextDecoder().decode(text));
};
RC.openBook = async (file,number) => (await RC.readLocked(file,number)).map(fromSong);
if (typeof module !== 'undefined') module.exports = RC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
