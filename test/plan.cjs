/* Plays months of practice days with made-up learners, and checks what the plan promises. */
const RC = require('../src/riffs.js'); let bad = 0, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, ok = (x, t) => { if (!x) { bad++; if (bad < 25) console.log('  FAIL', t); } };
const day0 = '2027-01-01', LEN = { 5: [0, 75, 165, 0, 0, 60], 15: [0, 120, 300, 180, 240, 60], 25: [120, 150, 540, 240, 360, 90] }, verbose = process.argv.includes('-v');
function life(mins, talent, days, skip, mine) {
  const st = RC.fresh(); st.mins = mins; const skill = {}, passed = {}, clean = {}, sums = [], worst = [0, 0, 0, 0, 0, 0]; if (mine) { st.mine.push(mine); RC.pieces[mine.id] = RC.compile(mine); RC.choose(st, mine.id); }
  for (let d = 0; d < days; d++) {
    if (rnd() < skip) continue; const day = RC.after(day0, d), was = JSON.parse(JSON.stringify(st)), spent = [0, 0, 0, 0, 0, 0], plan = RC.outline(st, day), it = RC.day(st, day), tried = new Set(); let s = it.next(), guard = 0, last = -1, handAtStart = RC.hand(st).slice(), kinds = [];
    ok(Math.abs(plan.reduce((a, r) => a + r.secs, 0) - mins * 60) < (mins === 5 ? 1 : 1), `outline of ${mins} min adds up`); ok(new Set(handAtStart).size === 2, 'two different riffs in hand');
    while (!s.done) {
      const S = s.value, p = RC.pieces[S.id]; if (++guard > 60) { ok(false, 'a day that never ends'); break; }
      ok(S.round >= last, 'rounds go forward'); last = S.round; spent[S.round + 1] += S.secs; kinds.push(`${S.round + 1}:${S.id}[${S.a}-${S.b}]@${S.bpm}x${S.loops}${S.cover ? ' covered' : ''}${S.yours ? ' ' + S.yours : ''} ${Math.round(S.secs)}s`);
      ok(S.a >= 0 && S.b < p.bars.length && S.a <= S.b, `bars ${S.a}-${S.b} exist in ${S.id}`); ok(S.bpm >= 30 && S.bpm <= p.bpm[1] * 1.11 + 1, `${S.id} at ${S.bpm}, goal ${p.bpm[1]}`); ok(S.loops >= 1 && S.loops < 40 && Number.isInteger(S.loops), 'loops ' + S.loops); ok(S.title && !/undefined|NaN/.test(S.title + S.note), `words: ${S.title} / ${S.note}`);
      ok(!(S.cover && !(RC.log(st, S.id).known)), 'never covered before it is learned'); if (S.yours) for (let b = S.a; b <= S.b; b++) for (let t = 0; t < p.bars[b].len; t++) { const pal = RC.palette(S, b, t); if (pal) ok(pal.length >= 3 && pal.every(n => n.f >= 0 && n.f <= 17), `${S.id} ${S.yours}: ${pal.length} notes on offer`); }
      if (S.yours && S.yours !== 'rhythm') ok(S.piece.bars.slice(S.a, S.b + 1).some(b => b.you !== undefined), `${S.id} ${S.yours}: nothing left open`); if (S.turns) ok(S.loops % 2 === 0, 'hum and play in pairs');
      /* the learner: every pass over a bar helps a little; slower is easier */
      let broke = -1, hardest = 9; for (let b = S.a; b <= S.b; b++) { const k = S.id + '.' + b, r = S.bpm / p.bpm[1]; skill[k] = (skill[k] || 0) + (S.hear ? 0 : S.loops * .012 * talent * (S.yours ? .3 : 1)); const c = 1 / (1 + Math.exp(-(skill[k] - r * 1.1) * 7)); if (rnd() > Math.pow(c, S.cover ? .5 : 1)) if (c < hardest) { hardest = c; broke = b; } }
      const ans = S.ask === 'broke' || S.ask === 'spot' ? broke : S.ask ? broke < 0 : undefined;
      if (S.ask === 'broke') { const L = st.log[S.id], full = L.known >= p.bars.length && S.bpm >= p.bpm[1] && !L.passed; if (!tried.has(S.id) && L.last !== day) { tried.add(S.id); clean[S.id] = broke >= 0 ? 0 : full ? (clean[S.id] || 0) + 1 : clean[S.id] || 0; } }
      s = it.next(ans);
      if (S.said === 'passed') { ok(clean[S.id] === 3, `${S.id} passed after ${clean[S.id]} clean days`); passed[S.id] = d; ok(st.log[S.id].due === RC.after(day, 3), 'comes back after three days'); }
      if (S.ask === 'broke' && !handAtStart.includes(S.id)) { ok(was.log[S.id].due <= day, 'an old riff only comes back when it is due'); ok(st.log[S.id].due === RC.after(day, broke >= 0 ? 3 : [3, 7, 21][Math.min(2, (was.log[S.id].gap || 0) + 1)]), `comeback of ${S.id}: ${st.log[S.id].due}`); }
    }
    st.days.push(day); sums.push(spent); if (verbose && (d < 3 || d === 30)) { console.log(`day ${d + 1} (${RC.headline(was)})`, spent.map(Math.round).join(' '), '=', Math.round(spent.reduce((a, b) => a + b) / 6) / 10, 'min'); kinds.forEach(k => console.log('   ', k)); }
  }
  const mean = i => sums.reduce((a, s) => a + s[i], 0) / sums.length, tot = sums.map(s => s.reduce((a, b) => a + b, 0) / 60).sort((a, b) => a - b), q = x => tot[Math.floor(x * (tot.length - 1))].toFixed(1);
  console.log(`${mins} min, talent ${talent}${mine ? ', own song' : ''}: rounds ${[0, 1, 2, 3, 4, 5].map(i => `${Math.round(mean(i))}/${LEN[mins][i]}`).join(' ')}; whole day ${q(0)} to ${q(1)}, usually ${q(.5)}; passed ${Object.keys(passed).length} in ${days} days: ${Object.entries(passed).map(([k, v]) => `${k} d${v + 1}`).join(', ')}`);
  ok(tot[0] > mins * .75 && tot[tot.length - 1] < mins * 1.25, `a day of ${q(0)} to ${q(1)} minutes against ${mins}`); return st;
}
for (const mins of [5, 15, 25]) for (const t of [.6, 1, 1.6]) life(mins, t, 150, .2);
const long = n => ({ id: 'own-' + n, kind: 'own', style: 'own', band: 'beat', tone: 'edge', title: 'Mine', bpm: [54, 90], spb: 4, hand: 0, hard: 0, bars: Array.from({ length: n }, (_, i) => ({ len: 16, chords: [], harm: [], ev: [0, 4, 8, 12].map((t, k) => ({ t, len: 4, notes: [{ s: 1 + k, f: 3 + (i + k) % 5, fin: '', leg: '', bend: 0, rel: 0, len: 4 }] })) })) });
for (const n of [1, 3, 8, 20]) life(15, 1, 120, .1, long(n));
/* the old plan's memory carries over */
const up = RC.upgrade({ v: 1, done: { '0.0': '2026-12-27' }, bpm: { c1: 60 }, level: 2, mins: 12, tune: -1, mine: [], main: 'r5', chunk: {}, round: 1, seen: true }); ok(up.v === 2 && up.mins === 15 && up.tune === -1 && up.bpm.c1 === 60 && RC.hand(up).join() === 'c1,r5' && up.seen, 'old progress: ' + JSON.stringify(up));
ok(RC.upgrade(up).days === up.days, 'new progress stays as it is');
console.log(bad ? `${bad} problems` : 'plan ok'); process.exit(bad ? 1 : 0);
