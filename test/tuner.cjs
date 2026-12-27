/* The tuner on made-up strings: real strings have stiff overtones, a stroke that starts sharp, and a room around them. usage: tuner.cjs */
const RC = require('../src/riffs.js'); require('../src/tuner.js'); let bad = 0, seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, ok = (x, t) => { if (!x) { bad++; console.log('  FAIL', t); } }, hz = m => 440 * Math.pow(2, (m - 69) / 12);
/* a plucked string: cents off, sharp: how much higher it starts, stiff: how far the overtones are from whole numbers, first: how strong the lowest one is */
function string(rate, secs, m, o) {
  const x = new Float32Array(Math.floor(rate * secs)), f0 = hz(m + o.cents / 100); let r = 0;
  for (let k = 1; k < 24 && f0 * k < rate * .45; k++) { const f = f0 * k * Math.sqrt(1 + o.stiff * k * k), a = (k === 1 ? o.first : 1) * Math.abs(Math.sin(Math.PI * k * .19)) / k, dec = .5 + .28 * k; let ph = rnd() * 6; for (let i = 0; i < x.length; i++) { const t = i / rate; ph += 2 * Math.PI * f * Math.pow(2, o.sharp / 1200 * Math.exp(-t * 9)) / rate; x[i] += a * Math.sin(ph) * Math.exp(-dec * t); } }
  for (let i = 0; i < x.length; i++) { r += (rnd() - .5 - r) * .2; x[i] = x[i] * o.level + r * o.hiss + Math.sin(2 * Math.PI * 50 * i / rate) * o.hum; } return x;
}
/* ---- how exact is one reading? ---- */
let worst = 0, sum = 0, n = 0; const t0 = process.hrtime.bigint(); let calls = 0;
for (const rate of [44100, 48000]) { const P = new RC.Pitch(rate); for (const tune of [0, -1]) for (let s = 0; s < 6; s++) for (const cents of [-240, -38, -12, -3, 0, 4, 17, 55, 210]) for (const first of [1, .12]) {
  const m = RC.OPEN[s] + tune, x = string(rate, .5, m, { cents, sharp: 0, stiff: s < 3 ? 5e-5 : 3e-5, first, level: .05, hiss: .002, hum: .0008 }), q = P.of(x.subarray(Math.floor(rate * .2), Math.floor(rate * .2) + 8192)); calls++; const e = q.f ? 1200 * Math.log2(q.f / hz(m)) - cents : 9999; worst = Math.max(worst, Math.abs(e)); sum += Math.abs(e); n++; ok(Math.abs(e) < 2.5, `string ${s}, ${cents} cents, lowest overtone ${first}: off by ${e.toFixed(1)}`); ok(q.clear > .9, `string ${s}: clear ${q.clear.toFixed(2)}`); } }
console.log(`one reading: off by ${(sum / n).toFixed(2)} cents on average, ${worst.toFixed(2)} at worst; ${(Number(process.hrtime.bigint() - t0) / 1e6 / calls).toFixed(1)} ms each with the making of the sound`);
{ const P = new RC.Pitch(48000), x = string(48000, .4, 40, { cents: 0, sharp: 0, stiff: 5e-5, first: 1, level: .05, hiss: .002, hum: 0 }).subarray(0, 8192), a = process.hrtime.bigint(); for (let i = 0; i < 100; i++) P.of(x); const ms = Number(process.hrtime.bigint() - a) / 1e8; console.log(`takes ${ms.toFixed(1)} ms`); ok(ms < 8, 'slow'); }
/* noise and silence are not a string */
{ const P = new RC.Pitch(48000), x = Float32Array.from({ length: 8192 }, () => (rnd() - .5) * .1), q = P.of(x); ok(!q.f || q.clear < .8, `noise: clear ${q.clear.toFixed(2)}`); ok(P.of(new Float32Array(8192)).f === 0, 'silence has no pitch'); }
/* ---- a whole round: six strings, each turned until it is right ---- */
function play(L, P, m, o, secs) { const rate = 48000, x = string(rate, secs + .2, m, o), quiet = new Float32Array(8192), all = new Float32Array(quiet.length + x.length); all.set(x, quiet.length); for (let i = 0; i < quiet.length; i++) all[i] = (rnd() - .5) * o.hiss; const from = play.t = (play.t || 0) + 1; for (let k = 0; k < secs / .04; k++) { const end = Math.floor((k + 1) * .04 * rate) + 8192; L.read(P.of(all.subarray(end - 8192, end)), from + k * .04); } play.t += secs; }
for (const tune of [0, -1]) {
  const L = new RC.Ladder(), P = new RC.Pitch(48000), o = c => ({ cents: c, sharp: 14, stiff: 4e-5, first: .6, level: .04, hiss: .001, hum: .0004 }); L.tune = tune; ok(L.words === 'Play any open string.', L.words);
  for (let s = 0; s < 6; s++) {
    const off = [-31, 26, -14, 45, -120, 12][s], m = RC.OPEN[s] + tune; play(L, P, m, o(off), .8); ok(L.s === s, `${tune}: string ${s} is taken for ${L.s}`); ok(!L.done[s] && Math.abs(L.cents - off) < 4, `string ${s}: ${off} reads ${L.cents}`); ok(off < 0 ? /low\. Tighten/.test(L.words) : /high\. Loosen/.test(L.words), L.words); if (s === 4) ok(/far too low/.test(L.words), L.words);
    play(L, P, m, o(1), 1.4); ok(L.done[s], `string ${s} in tune: ${L.words} ${L.cents}`); ok(L.all === (s === 5), 'all six'); }
  ok(L.words === 'All six in tune.', L.words); play(L, P, RC.OPEN[2] + tune, o(-22), 1); ok(!L.done[2] && !L.all, 'a string that has slipped loses its tick'); play(L, P, RC.OPEN[2] + tune, o(0), 1.4); ok(L.all, 'and gets it back');
  /* a string that is so far off that it sounds like its neighbour: tap it first */
  L.reset(); play(L, P, RC.OPEN[3] + tune - 4, o(0), .8); ok(L.s === 2, 'four semitones down it is taken for the next one'); L.choose(3); play(L, P, RC.OPEN[3] + tune - 4, o(0), .8); ok(L.s === 3 && L.cents < -380, `chosen by hand it is itself: ${L.s} ${L.cents}`); play(L, P, RC.OPEN[3] + tune, o(2), 1.4); ok(L.done[3] && L.pick < 0, 'and then any string counts again');
}
/* names */
{ const L = new RC.Ladder(); ok([0, 1, 2, 3, 4, 5].map(s => L.name(s)).join(' ') === 'E A D G B E', 'names'); L.tune = -1; ok([0, 1, 2, 3, 4, 5].map(s => L.name(s)).join(' ') === 'E♭ A♭ D♭ G♭ B♭ E♭', [0, 1, 2, 3, 4, 5].map(s => L.name(s)).join(' ')); }
console.log(bad ? `${bad} problems` : 'tuner ok'); process.exit(bad ? 1 : 0);
