"""Every exercise, played by a made-up player with recorded guitars and rendered faster than life, goes through the listener.
Counts what it says about right notes and about notes one fret off, for each kind of move. usage: ear.py [tone=edge|jazz|plain] [ids...]"""
import json, sys, threading, tempfile, time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; sys.path.insert(0, str(HERE.parent)); import serve
JS = r"""async ([id, k, tone, seed]) => {
  const RC = globalThis.RC, p = RC.pieces[id], tl = RC.timeline(p, 0, p.bars.length - 1), bpm = Math.round(p.bpm[0] + (p.bpm[1] - p.bpm[0]) * k), sp = 60 / bpm / p.spb, len = tl.len * sp, rounds = Math.max(2, Math.min(4, Math.round(13 / len))), rate = 48000, lead = .6, lag = .07; let r = seed; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  const ctx = new OfflineAudioContext(1, Math.ceil(rate * (lead + rounds * len + 1.2)), rate), mic = ctx.createGain(), thin = ctx.createBiquadFilter(); thin.type = 'highpass'; thin.frequency.value = tone === 'plain' ? 320 : 40; thin.connect(mic); mic.connect(ctx.destination);
  const R = new RC.Rig(ctx), A = new RC.Rig(ctx); if (RC.kit.opening) await RC.kit.opening; R.alt = p.alt; const w = R.warm(tl, tone === 'plain' ? 'jazz' : tone); if (w) await w; const v = A.warm(tl, p.tone); if (v) await v; A.band.gain.value = 1; A.click.gain.value = 0;
  const leak = ctx.createGain(); leak.gain.value = .6; A.out.disconnect(); A.out.connect(leak); leak.connect(mic); R.out.disconnect(); R.out.connect(thin); const hum = ctx.createBufferSource(), hb = ctx.createBuffer(1, rate, rate), hd = hb.getChannelData(0); for (let i = 0; i < rate; i++) hd[i] = (rnd() * 2 - 1) * .003; hum.buffer = hb; hum.loop = true; hum.connect(mic); hum.start();
  const at = (round, s) => lead + round * len + RC.warp(p.swing, s) * sp, how = new Map(), S = new RC.Score(tl), M = RC.moves(p);
  for (let q = 0; q < rounds; q++) {      /* some notes are played a fret off: the whole riff is written out again with the wrong frets, so that slides go wrong too */
    const off = new Map(); for (const { i, e } of S.ev) { const z = rnd(), by = z < .15 ? (rnd() < .5 ? 1 : -1) : z < .23 ? 'none' : 0; if (by === 'none') { off.set(e.at, by); how.set(q + '.' + i, by); } else if (by && e.notes.every(n => n.x || n.f + by >= 0)) { off.set(e.at, by); how.set(q + '.' + i, by); } else how.set(q + '.' + i, 0); }
    const mine = RC.timeline(Object.assign({}, p, { bars: p.bars.map((b, i) => Object.assign({}, b, { ev: b.ev.filter(e => off.get(i + '.' + e.t) !== 'none').map(e => Object.assign({}, e, { notes: e.notes.map(n => Object.assign({}, n, { f: n.f + (off.get(i + '.' + e.t) || 0) })) })) })) }), 0, p.bars.length - 1);
    for (const x of tl.items) if (x.k === 'd' && !(q % 4 === 3 ? x.not : x.only)) A.item(x, s => at(q, s)); for (const e of mine.ev) { const late = lag + (rnd() - .5) * .03; R.guitar(e, s => at(q, s) + late); }
  }
  const T0 = performance.now(), d = (await ctx.startRendering()).getChannelData(0), T1 = performance.now(), { Judge } = RC.earCore(), J = new Judge(rate, RC.earModel, .08, 0), rows = [], todo = []; for (let q = 0; q < rounds; q++) S.ev.forEach((x, k) => { const w = RC.expect(S.ev, k, q, at, (s, f) => R.pitch(s, f)); if (w.w < .04) rows.push([M.get(x.e.key).kind, how.get(q + '.' + x.e.i), 'skip']); else todo.push({ id: q + '.' + x.e.i, t: w.t, p: w.own.map(o => o.p), w: w.w, near: w.near, again: w.again, slid: w.slid, kind: M.get(x.e.key).kind, key: x.e.key }); }); todo.sort((a, b) => a.t - b.t);
  const lit = new Map(), light = [], lamps = [[0, 0], [0, 0]]; let n = 0; for (let i = 0; i + 1024 <= d.length; i += 1024) { const now = (i + 1024) / rate; while (n < todo.length && todo[n].t < now + .2) J.expect(todo[n++]); J.push(d.subarray(i, i + 1024)); for (const o of J.listen()) { const x = todo.find(t => t.id === o.id); if (o.say) rows.push([x.kind, how.get(o.id), o.say, x.key, o.s, o.got, x.p, x.near]); else if (!lit.has(o.id)) { lit.set(o.id, 1); if (!how.get(o.id)) light.push(now - x.t - lag); if (how.get(o.id) !== 'none') lamps[x.kind === 'slide' ? 1 : 0][how.get(o.id) ? 1 : 0]++; } } }
  return { id, bpm, rows, light, lamps, lag: J.lag, off: J.off, secs: d.length / rate, draw: (T1 - T0) / 1000, hear: (performance.now() - T1) / 1000 }; }"""
def job(a):
    port, tone, ids = a; out = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=['--mute-audio']); pg = b.new_page(); pg.goto(f'http://127.0.0.1:{port}/'); pg.wait_for_timeout(400)
        for i, k in ids: out.append(pg.evaluate(JS, [i, k, tone, 7 + len(out)]))
        b.close()
    return out
if __name__ == '__main__':
    o = dict(a.split('=') for a in sys.argv[1:] if '=' in a); tone = o.get('tone', 'edge'); want = [a for a in sys.argv[1:] if '=' not in a]; t0 = time.time(); s = serve.make('127.0.0.1', 0, Path(tempfile.mkdtemp()) / 'progress.json'); threading.Thread(target=s.serve_forever, daemon=True).start()
    with sync_playwright() as p: b = p.chromium.launch(channel='chrome'); pg = b.new_page(); pg.goto(f'http://127.0.0.1:{s.server_port}/'); ids = want or pg.evaluate('Object.keys(RC.pieces)'); b.close()
    jobs = [(i, k) for i in ids for k in (0, 1)]; n = min(10, len(jobs)); by = defaultdict(lambda: defaultdict(int)); light = []; worst = []; bad = []; every = []
    with ThreadPoolExecutor(n) as ex:
        for part in ex.map(job, [(s.server_port, tone, jobs[k::n]) for k in range(n)]):
            every += part
            for r in part:
                light += r['light']; good = [x for x in r['rows'] if not x[1] and x[2] != 'skip']; worst.append((sum(x[2] == 'right' for x in good) / max(1, len(good)), r['id'], r['bpm'], [f"{x[3]} {x[2]}" for x in good if x[2] != 'right'][:8], round(r['lag'], 3), r['off']))
                for x in r['rows']: w = 2 if x[1] == 'none' else 1 if x[1] else 0; by[(x[0], w)][x[2]] += 1; by[('all', w)][x[2]] += 1
                bad += [(r['id'], r['bpm'], x[3], x[0], x[1], x[4], x[6], x[7]) for x in r['rows'] if x[1] and x[1] != 'none' and x[2] == 'right']
    says = ('right', 'half', 'wrong', 'silent', 'unsure', 'skip'); print(f'{tone}: what it said, in %'); print(' ' * 26 + ''.join(f'{x:>8}' for x in says))
    for off in (0, 1, 2):
        for kind in sorted({k for k, w in by if w == off}, key=lambda k: -sum(by[(k, off)].values())): d = by[(kind, off)]; t = sum(d.values()); print(f"{['played right', 'one fret off', 'left out'][off]:14}{kind:12}" + ''.join(f'{100 * d[x] / t:8.1f}' for x in says) + f'   ({t})')
    print(f"{sum(r['secs'] for r in every):.0f}s of playing: {sum(r['draw'] for r in every):.0f}s to play it, {sum(r['hear'] for r in every):.0f}s to judge it")
    n = lambda slide, off: sum(v for (k, w), d in by.items() if k != 'all' and (k == 'slide') == slide and w == off for v in d.values())
    for slide in (False, True): print(f"{'slides' if slide else 'the rest'}: early light for {sum(r['lamps'][slide][0] for r in every) / max(1, n(slide, 0)):.0%} of the right ones, {sum(r['lamps'][slide][1] for r in every) / max(1, n(slide, 1)):.0%} of those one fret off")
    light.sort(); print('light after', ' / '.join(f'{1000 * light[int(q * (len(light) - 1))]:.0f}' for q in (.1, .5, .9)), 'ms'); worst.sort(); [print('  ', f'{w[0]:.0%}', *w[1:]) for w in worst[:6] if w[0] < 1]; [print('   taken as right:', *x) for x in bad[:int(o.get('bad', 0))]]
    a, b = by[('all', 0)], by[('all', 1)]; na, nb = sum(a.values()) - a['skip'], sum(b.values()) - b['skip']; good, blamed, missed = a['right'] / na, (a['wrong'] + a['half'] + a['silent']) / na, b['right'] / nb; ok = good > .93 and blamed < .025 and missed < .06
    print(f"{'ALL GOOD' if ok else 'NOT GOOD ENOUGH'}: right notes heard {good:.1%}, wrongly blamed {blamed:.1%}, one fret off taken as right {missed:.1%}, {time.time() - t0:.0f}s"); sys.exit(0 if ok else 1)
