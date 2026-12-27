/* Checks every exercise the way a teacher would: right length, right notes, possible fingers, moves you can make in time. */
const RC = require('../src/riffs.js');
const PC = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const SCALE = { // allowed notes per piece
  c1:'G A B C D E F#', c2:'G A C D E F', c3:'G A B C D E F', c4:'G A B C D E F', c5:'G A B D E', c6:'G A B C D E F', c7:'G A B C D E F',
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
console.log(`${Object.keys(RC.pieces).length} exercises, ${bad} errors, ${warn} warnings\n`);
// workouts
for (const mins of [5, 12, 20]) { const row = []; for (let w = 0; w < 8; w++) for (let d = 0; d < 5; d++) row.push(Math.round(RC.build(w, d, mins, {}).secs / 6) / 10); console.log(`${mins} min plan: shortest ${Math.min(...row)}, longest ${Math.max(...row)}`); }
const s = RC.build(0, 0, 12, {}); console.log('\nWeek 1, day 1:'); s.blocks.forEach(b => console.log(' ', b.label, '|', RC.pieces[b.id].title, '|', b.sets.map(x => `${x.text} ${x.bpm}bpm x${x.loops}`).join(' / ')));
process.exit(bad ? 1 : 0);
