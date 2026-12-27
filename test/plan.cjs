/* Plays months of practice days with made-up learners, and checks what the plan promises. usage: plan.cjs [-v] */
const RC = require('../src/riffs.js'); require('../src/sound.js'); require('../src/score.js'); let bad = 0, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, ok = (x, t) => { if (!x) { bad++; if (bad < 25) console.log('  FAIL', t); } };
const day0 = '2027-01-01', SECS = { 5: [0, 60, 150, 90, 0, 0], 15: [120, 120, 240, 180, 180, 60], 25: [180, 120, 420, 300, 360, 120] }, verbose = process.argv.includes('-v'), known = (st, id) => (st.log[id] || {}).known || 0;
/* what every single set has to keep to */
function decent(st, S) {
  const p = RC.pieces[S.id], q = S.piece; ok(S.a >= 0 && S.b < q.bars.length && S.a <= S.b, `bars ${S.a}-${S.b} exist in ${S.id}`); ok(S.bpm >= 30 && S.bpm <= p.bpm[1] * 1.11 + 1, `${S.id} at ${S.bpm}, goal ${p.bpm[1]}`); ok(S.loops >= 1 && S.loops < 40 && Number.isInteger(S.loops), 'loops ' + S.loops); ok(S.secs > 5 && S.secs < 130, `${S.id} ${S.title}: ${S.secs} s`);
  ok(S.title && !/undefined|NaN|null/.test(S.title + S.note), `words: ${S.title} / ${S.note}`); ok(q.bars.slice(S.a, S.b + 1).some(b => b.ev.length || b.you !== undefined), `${S.id} ${S.title}: something to play`); if (!S.drill) ok(!S.cover || known(st, S.id) > S.b, `${S.id} ${S.title}: never covered before it is learned`);
  if (S.yours) for (let b = S.a; b <= S.b; b++) for (let t = 0; t < p.bars[b].len; t++) { const pal = RC.palette(S, b, t); if (pal) ok(pal.length >= (S.yours === 'rhythm' ? 1 : 3) && pal.every(n => n.f >= 0 && n.f <= 19), `${S.id} ${S.yours}: ${pal.length} notes on offer`); }
  if (S.yours && S.yours !== 'rhythm') ok(q.bars.slice(S.a, S.b + 1).some(b => b.you !== undefined), `${S.id} ${S.yours}: nothing left open`); if (S.turns) ok(S.loops % 2 === 0, 'hum and play in pairs'); if (S.b < q.bars.length) RC.timeline(q, S.a, S.b); else console.log('   ', S.id, S.title, S.a, S.b, q.bars.length);
}
function life(mins, talent, days, skip, mine) {
  const st = RC.fresh(); st.mins = mins; const skill = {}, passed = {}, sums = [], chords = []; let clean = {}; if (mine) { st.mine.push(mine); RC.pieces[mine.id] = RC.compile(mine); RC.choose(st, mine.id); }
  for (let d = 0; d < days; d++) {
    if (rnd() < skip) continue; const day = RC.after(day0, d), hand0 = RC.hand(st).slice(), was = JSON.parse(JSON.stringify(st)), plan = RC.plan(st, day), spent = [0, 0, 0, 0, 0, 0], tried = new Set(), kinds = []; if (chords[chords.length - 1] !== hand0[1]) chords.push(hand0[1]);
    ok(plan.rows.reduce((a, r) => a + r.secs, 0) === mins * 60, `rows of ${mins} min add up`); ok(hand0[0] !== hand0[1] && RC.chords.includes(hand0[1]) && !RC.chords.includes(hand0[0]), 'a song and a chord riff in hand'); ok(plan.rows.every(r => r.line.length && !/undefined|NaN/.test(r.name + r.line)), 'words: ' + JSON.stringify(plan.rows.map(r => r.line)));
    for (const row of plan.rows) {
      const it = plan.open(row.k); let s = it.next(), guard = 0;
      while (!s.done) {
        const S = s.value, p = RC.pieces[S.id]; if (++guard > 30) { ok(false, 'a step that never ends'); break; } ok(S.step === row.k, `${S.title} belongs to step ${S.step}, not ${row.k}`); decent(st, S); spent[row.k] += S.secs;
        kinds.push(`${row.k + 1}:${S.id}[${S.a}-${S.b}]@${S.bpm}x${S.loops} ${S.title}${S.cover ? ' (covered)' : ''} ${Math.round(S.secs)}s`);
        /* the learner: every pass over a bar helps a little; slower is easier */
        let broke = -1, hardest = 9; const n = S.drill ? 1 : S.b - S.a + 1; for (let i = 0; i < n; i++) { const b = S.a + i, k = S.id + '.' + (S.drill || b), r = S.bpm / p.bpm[1]; skill[k] = (skill[k] || 0) + (S.hear ? 0 : S.loops * .012 * talent * (S.yours ? .3 : 1)); const c = 1 / (1 + Math.exp(-(skill[k] - r * 1.1) * 7)); if (rnd() > Math.pow(c, S.cover ? .5 : 1)) if (c < hardest) { hardest = c; broke = b; } }
        const ans = S.ask === 'broke' || S.ask === 'spot' ? broke : S.ask ? broke < 0 : true, L = st.log[S.id], full = L && L.known >= p.bars.length && RC.workBpm(p, st) >= p.bpm[1] && !L.passed, old = S.ask === 'broke' && L.passed, first = S.ask === 'broke' && !tried.has(S.id) && L.last !== day;
        if (first) { tried.add(S.id); clean[S.id] = broke >= 0 ? 0 : full ? (clean[S.id] || 0) + 1 : clean[S.id] || 0; }
        const before = S.ask === 'broke' ? { gap: L.gap, due: L.due } : null; s = it.next(ans); const told = plan.told;
        if (told === 'passed') { ok(clean[S.id] === 3, `${S.id} passed after ${clean[S.id]} clean days`); passed[S.id] = d; ok(st.log[S.id].due === RC.after(day, 3), 'comes back after three days'); }
        if (old && first) { ok(before.due <= day || hand0.includes(S.id) || (mins === 25 && row.k === 3), 'an old riff only comes back when it is due'); ok(st.log[S.id].due === RC.after(day, broke >= 0 ? 3 : [3, 7, 21][Math.min(2, (before.gap || 0) + 1)]), `comeback of ${S.id}: ${st.log[S.id].due}`); }
      }
    }
    st.days.push(day); sums.push(spent); if (verbose && (d < 3 || d === 30)) { console.log(`day ${d + 1} (${RC.headline(was)}) ${mins} min`, spent.map(Math.round).join(' '), '=', Math.round(spent.reduce((a, b) => a + b) / 6) / 10, 'min'); plan.rows.forEach(r => console.log('    -', r.name, '|', r.line.join(' / '))); kinds.forEach(k => console.log('   ', k)); }
  }
  const mean = i => sums.reduce((a, s) => a + s[i], 0) / sums.length, tot = sums.map(s => s.reduce((a, b) => a + b, 0) / 60).sort((a, b) => a - b), q = x => tot[Math.floor(x * (tot.length - 1))].toFixed(1);
  console.log(`${mins} min, talent ${talent}${mine ? `, own song of ${mine.bars.length} bars` : ''}: steps ${[0, 1, 2, 3, 4, 5].map(i => `${Math.round(mean(i))}/${SECS[mins][i]}`).join(' ')}; day ${q(0)} to ${q(1)}, usually ${q(.5)}; passed ${Object.keys(passed).length} in ${days} days: ${Object.entries(passed).map(([k, v]) => `${k} d${v + 1}`).join(', ')}; chords ${chords.length} times new`);
  ok(+q(.03) > mins * .72 && +q(.97) < mins * 1.3, `a day of ${q(.03)} to ${q(.97)} minutes against ${mins}`); for (let i = 0; i < 6; i++) if (SECS[mins][i] > 100) ok(Math.abs(mean(i) / SECS[mins][i] - 1) < .35, `step ${i + 1} takes ${Math.round(mean(i))} s, planned ${SECS[mins][i]}`);
  ok(new Set(chords).size === Math.min(RC.chords.length, chords.length) || chords.length >= RC.chords.length, 'all the chord riffs get their turn: ' + chords); return st;
}
for (const mins of [5, 15, 25]) for (const t of [.6, 1, 1.6]) life(mins, t, 150, .2);
/* songs of one's own: short, long, and with bars of odd lengths */
const song = (n, odd) => ({ id: 'own-' + n, kind: 'own', style: 'own', band: 'beat', tone: 'edge', title: 'Mine', bpm: [54, 90], spb: 4, hand: 0, hard: 0, bars: Array.from({ length: n }, (_, i) => { const len = odd && i % 5 === 2 ? 8 : odd && i % 7 === 0 ? 20 : 16; return { len, chords: [], harm: [], ev: [0, 4, 8, 12].filter(t => t < len).map((t, k) => ({ t, len: 4, notes: [{ s: 1 + k, f: 3 + (i + k) % 5, fin: '', leg: '', bend: 0, rel: 0, len: 4 }] })) }; }) });
for (const [n, odd] of [[1], [3], [8], [16, 1], [40]]) life(15, 1, 120, .1, song(n, odd)); life(5, 1, 60, .1, song(16, 1)); life(25, 1, 60, .1, song(16, 1));
/* somebody who jumps from step to step, leaves in the middle, skips things: nothing is learned by skipping, and nothing breaks */
{ const st = RC.fresh(); let sets = 0; for (let d = 0; d < 400; d++) { const day = RC.after(day0, d); st.mins = [5, 15, 25][d % 3]; if (d % 9 === 0) RC.choose(st, [...RC.road, ...RC.chords][Math.floor(rnd() * 19)]); const plan = RC.plan(st, day); for (let j = 0; j < 5; j++) { const r = plan.rows[Math.floor(rnd() * plan.rows.length)], it = plan.open(r.k); let s = it.next(); for (let i = Math.floor(rnd() * 5); i > 0 && !s.done; i--) { decent(st, s.value); sets++; const S = s.value, k = known(st, S.id); s = it.next(); ok(known(st, S.id) === k, `${S.id}: skipping teaches nothing`); } plan.told; } RC.hand(st).forEach(id => ok(RC.pieces[id], 'hand ' + id)); RC.outline(st, day); RC.tomorrow(st, day); RC.headline(st); st.days.push(day); } console.log(`jumping about: ${sets} sets`); }
/* the memory of the older versions carries over */
let up = RC.upgrade({ v: 1, done: { '0.0': '2026-12-27' }, bpm: { c1: 60 }, level: 2, mins: 12, tune: -1, mine: [], main: 'r5', chunk: {}, round: 1, seen: true }); ok(up.v === 3 && up.mins === 15 && up.tune === -1 && up.bpm.c1 === 60 && RC.hand(up).join() === 'c1,r5b' && up.seen, 'first version: ' + JSON.stringify(up));
up = RC.upgrade({ v: 2, bpm: { c3: 70 }, mins: 25, tune: 0, mine: [], now: ['c3', 'r1'], log: { c1: { known: 2, run: [], spot: -1, passed: '2026-12-20', due: '2026-12-30' }, r1: { known: 1, run: [], spot: 0 } }, days: ['2026-12-20'], seen: true, ear: { on: true }, mic: true }); ok(up.v === 3 && RC.hand(up).join() === 'c3,' + RC.chords[0] && up.log.c1.passed && up.log.r1.known === 1 && up.days.length === 1 && up.ear.on && up.mic, 'second version: ' + JSON.stringify(up));
const own = song(8); RC.pieces[own.id] = RC.compile(own); up = RC.upgrade({ v: 2, bpm: {}, mins: 15, tune: 0, mine: [own], now: ['c1', own.id], log: {}, days: [], seen: true }); ok(RC.hand(up)[0] === own.id, 'a song of your own stays in hand'); ok(RC.upgrade(up).days === up.days, 'the new memory stays as it is');
/* the chords alone: one grip for every name, nothing doubled, nothing impossible */
for (const id of RC.chords) { const g = RC.grips(RC.pieces[id]); g.bars.forEach((b, i) => { ok(b.ev.length === b.chords.length, `${id} bar ${i + 1}: a grip for every chord`); b.ev.forEach(e => ok(e.notes.length > 2 && new Set(e.notes.map(n => n.s)).size === e.notes.length, `${id} bar ${i + 1}: ${e.notes.length} strings`)); }); }
console.log(bad ? `${bad} problems` : 'plan ok'); process.exit(bad ? 1 : 0);
