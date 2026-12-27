/* Checks every exercise the way a teacher would: right length, right notes, possible fingers, moves you can make in time. */
const RC = require('../src/riffs.js');
const PC = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const SCALE = { // allowed notes per piece
  c1:'G A B C D E F#', c2:'G A C D E F', c3:'G A B C D E F', c4:'G A B C D E F', c5:'G A B D E', c6:'G A B C D E F', c7:'G A B C D E F',
  c8:'G A Bb B C D Eb E F', c9:'G A B D E F#', c10:'G A B D E', c11:'A B C D E G', c12:'G A B C D E F',
  r1:'E G Ab A B D', r2:'C D E F G A B', r3:'C D E F G A B', r4:'A C C# D E G', r5:'C D E F G A B', r6:'C D E F G A B', r7:'E F# G Ab A B C# D' };
const EXTRA = { r3:['Ab','Eb'], r5:['Ab','Bb'], r7:['F','C#','G'] }; // deliberate colour notes
let bad = 0, warn = 0; const say = (lvl, p, b, e, m) => { lvl === 'BAD' ? bad++ : warn++; console.log(`${lvl} ${p.id} bar ${b + 1} step ${e ? e.t : '-'}: ${m}`); };
for (const p of Object.values(RC.pieces)) {
  const seq = [];
  p.bars.forEach((b, bi) => {
    let prev = -1;
    if (b.chords.some(c => isNaN(c[0]))) say('BAD', p, bi, null, 'chord name without a place');
    b.ev.forEach(e => {
      if (e.t <= prev) say('BAD', p, bi, e, 'events out of order or doubled'); prev = e.t;
      if (e.t + e.len > b.len + 1e-6) say('BAD', p, bi, e, `runs past the bar (${e.t}+${e.len} > ${b.len})`);
      seq.push({ e, bi, t: bi * b.len + e.t });
    });
    b.ev.forEach(e => { if (e.early && (e.notes.length < 2 || e.t % p.spb === 0 || e.notes.some(n => e.t + n.len <= Math.ceil(e.t / p.spb) * p.spb))) say('BAD', p, bi, e, 'an early stroke has to be a chord just before a beat, and ring over it'); });
    b.ev.forEach((e, i) => { const n = b.ev[i + 1]; if (n && e.t + e.len > n.t && !e.notes.some(x => x.len >= 4)) say('BAD', p, bi, e, `length ${e.len} overlaps the next event`); });
  });
  const total = p.bars.length * p.bars[0].len;
  const last = {};                      // per string: last note, looped twice so bar-line joins are checked
  let pos = null, posT = 0;
  for (const lap of [0, 1]) for (const { e, bi, t } of seq) {
    const T = lap * total + t;
    if (e.ghost) continue;
    const strs = new Set();
    for (const n of e.notes) {
      if (strs.has(n.s)) say('BAD', p, bi, e, 'two notes on one string'); strs.add(n.s);
      if (n.f > 0 && !n.fin) say('BAD', p, bi, e, 'no finger given');
      if (lap === 0 && SCALE[p.id]) {
        const name = PC[(RC.OPEN[n.s] + n.f) % 12];
        if (!SCALE[p.id].split(' ').includes(name) && !(EXTRA[p.id] || []).includes(name)) say('BAD', p, bi, e, `note ${name} is outside the key`);
      }
      if (n.leg) {
        const l = last[n.s];
        if (!l) { if (lap) say('BAD', p, bi, e, 'hammer/slide from nothing'); }
        else {
          if (l.f === n.f) say('BAD', p, bi, e, 'hammer/slide to the same fret');
          if (l.end < T - 1e-6) say('BAD', p, bi, e, `hammer/slide from a note that already stopped (string ${RC.STRINGS[n.s]})`);
          if (n.leg === 's' && l.fin !== n.fin) say('BAD', p, bi, e, 'slide changes finger');
          if (n.leg === 'h' && l.fin === n.fin) say('BAD', p, bi, e, 'hammer/pull with the same finger');
        }
      }
    }
    // held notes still ringing count as part of the grip
    const grip = e.notes.filter(n => n.f > 0).map(n => ({ ...n }));
    for (const s in last) if (!strs.has(+s) && last[s].f > 0 && last[s].end > T + 1e-6) grip.push(last[s]);
    const byFinger = {};
    for (const n of grip) (byFinger[n.fin] = byFinger[n.fin] || new Set()).add(n.f);
    for (const f in byFinger) if (byFinger[f].size > 1) say('BAD', p, bi, e, `finger ${f} on two frets at once: ${[...byFinger[f]]}`);
    const F = grip.filter(n => n.fin !== 'T').sort((a, b) => a.fin - b.fin);
    for (let i = 1; i < F.length; i++) if (F[i].f < F[i - 1].f) say('BAD', p, bi, e, `finger ${F[i].fin} sits below finger ${F[i - 1].fin}`);
    if (F.length) {
      const lo = Math.min(...F.map(n => n.f)), hi = Math.max(...F.map(n => n.f));
      if (hi - lo > (lo >= 7 ? 4 : 3)) say('WARN', p, bi, e, `stretch of ${hi - lo} frets`);
      const here = Math.min(...F.map(n => n.f - (+n.fin - 1)));
      const slide = e.notes.some(n => n.leg === 's');
      if (pos !== null && !slide) {
        const d = Math.abs(here - pos), sec = (T - posT) / p.spb * 60 / p.bpm[1];
        if (d >= 2 && d / sec > 16) say('WARN', p, bi, e, `hand moves ${d} frets in ${sec.toFixed(2)}s at full speed`);
      }
      pos = here; posT = T;
    }
    for (const n of e.notes) { if (last[n.s]) last[n.s].end = Math.min(last[n.s].end, T); last[n.s] = { ...n, end: T + n.len }; }
  }
}
/* what stands above a chord has to be true: only notes that belong to it, with the third (or what replaces it) and the seventh in the hand */
const TONES = { '': [0,4,7], m: [0,3,7], maj7: [0,4,7,11], m7: [0,3,7,10], m9: [0,2,3,7,10], 6: [0,4,7,9], m6: [0,3,7,9], m7b5: [0,3,6,10], 7: [0,4,7,10], 9: [0,2,4,7,10], 11: [0,2,5,7,10], 13: [0,2,4,7,9,10], '6/9': [0,2,4,7,9], '7b5': [0,4,6,10], '7b9': [0,1,4,7,10] };
for (const id of RC.chords) {
  const p = RC.pieces[id], all = p.bars.flatMap((b, i) => b.ev.filter(e => !e.ghost).map(e => ({ e, at: RC.lands(p, i, e) }))); if (!p.idea || !p.why || p.notes.length !== 4) say('BAD', p, 0, null, 'words missing');
  p.bars.forEach((b, bi) => b.chords.forEach(([t, name, num], k) => {
    const c = RC.chord(name), T = TONES[c.q] && TONES[c.q].concat((c.bass - c.root + 12) % 12), to = k + 1 < b.chords.length ? b.chords[k + 1][0] : b.len, mine = all.filter(({ e, at }) => at[0] === bi && at[1] >= t && at[1] < to && !(e.notes.length === 1 && e.t > t)).map(x => x.e); if (!T) return say('BAD', p, bi, null, 'no idea what a ' + name + ' is'); if (!num) say('BAD', p, bi, null, name + ' has no number'); if (!mine.some(e => !e.early)) return say('BAD', p, bi, null, name + ' is never played');
    const have = new Set(mine.flatMap(e => e.notes).map(n => (RC.OPEN[n.s] + n.f - c.root + 120) % 12)); for (const d of have) if (!T.includes(d)) say('BAD', p, bi, null, `${PC[(d + c.root) % 12]} does not belong to ${name}`);
    const need = c.q === '11' ? [5, 10] : T.filter(d => [3, 4, 10, 11].includes(d)).concat(c.q === 'm6' ? [9] : []); for (const d of need) if (!have.has(d)) say('BAD', p, bi, null, `${name} without its ${PC[(d + c.root) % 12]}`);
    /* a grip held through both: the same chord is always the same grip within a bar */
    const first = new Map(); for (const e of mine) for (const n of e.notes) { if (first.has(n.s) && first.get(n.s) !== n.f) say('BAD', p, bi, e, `${name}: two notes on one string`); first.set(n.s, n.f); }
  }));
}
console.log(`${Object.keys(RC.pieces).length} exercises, ${bad} errors, ${warn} warnings`);
process.exit(bad ? 1 : 0);
