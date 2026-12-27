/* Turns the audio into examples: the overtones around one pitch at one moment, and whether that note was struck there. usage: feat.cjs <work folder> [workers] */
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'); const { Look, BINS, LOW, PER, BANDS } = require('../../src/ear.js').earCore();
const FR = [-12, -8, -4, -1, 2, 5, 8, 11, 14], HARM = [1, 2, 3, 4, 5, 6, 7, 8, .5, 1.5, 2.5, 1 / 3, 2 / 3], FINE = [-6, 10], OFF = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5], DIM = FR.length * 2 * HARM.length * OFF.length + (FINE[1] - FINE[0] + 1) * BANDS;
const HB = HARM.map(h => Math.round(12 * PER * Math.log2(h)));
if (isMainThread) {
  const W = process.argv[2], RAW = path.join(W, 'raw'), n = +(process.argv[3] || 10), names = fs.readdirSync(RAW).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)), t0 = Date.now(); let left = n; const meta = [], parts = [];
  for (let k = 0; k < n; k++) { const w = new Worker(__filename, { workerData: { RAW, names: names.filter((_, i) => i % n === k), out: path.join(W, `x${k}.bin`), k } }); w.on('error', e => { throw e; }); w.on('message', m => { parts[k] = m; if (!--left) { fs.writeFileSync(path.join(W, 'meta.json'), JSON.stringify({ dim: DIM, FR, FINE, PF: 2 * HARM.length * OFF.length, parts })); console.log(parts.map(p => p.rows.length).reduce((a, b) => a + b), 'examples,', DIM, 'numbers each,', ((Date.now() - t0) / 1000).toFixed(0), 's'); } }); }
} else {
  const { RAW, names, out, k } = workerData, fd = fs.openSync(out, 'w'), rows = []; let seed = 17 + k * 101; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, any = a => a[Math.floor(rnd() * a.length)];
  for (const name of names) {
    const info = JSON.parse(fs.readFileSync(path.join(RAW, name + '.json'))), b = fs.readFileSync(path.join(RAW, name + '.f32')), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4), S = new Look(22050); S.keep = 1e9; S.push(x); const F = S.frames, top = F.map(f => { let m = -200; for (let i = 0; i < BINS; i++) if (f[i] > m) m = f[i]; return m; }), first = S.time(0), hop = S.time(1) - first, end = S.time(F.length - 1);
    const N = info.notes, add = (t, p, y, type, size) => {
      const c = Math.round((t - first) / hop); if (c + FR[0] < 0 || c + FR[FR.length - 1] >= F.length) return; let ref = -200; for (let i = c - 4; i <= c + 8; i++) ref = Math.max(ref, top[i]); let far = -200; for (let i = Math.max(0, c - 690); i <= c + 8; i++) far = Math.max(far, top[i]);
      const u = Buffer.alloc(DIM); let q = 0, base = Math.round((p - LOW) * PER); for (const d of FR) { const f = F[c + d]; for (let ch = 0; ch < 2; ch++) for (const h of HB) for (const o of OFF) { const i = base + h + o; u[q++] = i < 0 || i >= BINS ? 0 : Math.max(0, Math.min(255, (f[ch * BINS + i] - ref + 72) / 72 * 255)); } }
      for (let d = FINE[0]; d <= FINE[1]; d++) for (let b = 0; b < BANDS; b++) u[q++] = Math.max(0, Math.min(255, (F[c + d][BINS * 2 + b] - ref + 72) / 72 * 255));
      fs.writeSync(fd, u); rows.push([name, info.src, info.who, info.v, +t.toFixed(3), p, y, type, size, +(ref - far).toFixed(1), +ref.toFixed(1)]);
    };
    const near = (t, p, w) => N.some(n => Math.abs(n[0] - t) < w && Math.abs(n[2] - p) < .75), ringing = t => N.filter(n => n[0] < t - .09 && n[1] > t + .05).map(n => Math.round(n[2]));
    const groups = []; for (const n of N) { const g = groups[groups.length - 1]; if (g && n[0] - g[0][0] < .045) g.push(n); else groups.push([n]); }
    const quiet = info.v === 0 ? 1 : .55;                          /* fewer examples from the disguised copies */
    for (const [gi, g] of groups.entries()) {
      if (rnd() > quiet) continue; const t0 = g.reduce((s, n) => s + n[0], 0) / g.length;
      for (const n of g) if (Math.abs(n[2] - Math.round(n[2])) < .36) add(n[0] + (rnd() - .5) * .07, Math.round(n[2]), 1, 'hit', g.length);
      const wrong = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 7, -7, 12, -12].sort(() => rnd() - .5); let left = 4; for (const d of [any([1, -1]), any([2, -2]), ...wrong]) { if (!left) break; const p = Math.round(any(g)[2]) + d; if (p < 38 || p > 88 || near(t0, p, .12)) continue; const r = ringing(t0).includes(p); add(t0 + (rnd() - .5) * .07, p, 0, r ? 'ring' : Math.abs(d) === 12 ? 'octave' : 'wrong', g.length); left--; }
      const before = groups[gi - 1]; if (before) for (const n of before) { const p = Math.round(n[2]); if (!near(t0, p, .12) && rnd() < .8) add(t0 + (rnd() - .5) * .07, p, 0, 'last', g.length); }
      const next = groups[gi + 1], gap = (next ? next[0][0] : t0 + .6) - t0; if (gap > .26) { const t = t0 + .13 + rnd() * (gap - .26); for (const n of g) if (rnd() < .7) add(t, Math.round(n[2]), 0, 'still', g.length); if (rnd() < .4) add(t, 40 + Math.floor(rnd() * 40), 0, 'none', 0); }
    }
  }
  fs.closeSync(fd); parentPort.postMessage({ file: path.basename(out), rows });
}
