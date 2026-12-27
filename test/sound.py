"""Plays every exercise through the real sound code in Chrome and measures it: tuning, every note heard, balance, clipping, hard and soft.
usage: sound.py [exercise ids]"""
import base64, functools, http.server, json, sys, threading, time, wave, numpy as np
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; OUT = HERE / 'out'; SR = 44100
SETUP = r"""async withPack => { if (withPack) { await RC.kit.open('sound.bin'); if (!RC.kit.sets) throw new Error('the recordings did not open'); }
  globalThis.take = async ({id, guide, band, bpm, loops, v, quiet}) => {
    const p = RC.pieces[id], tl = RC.timeline(p, 0, p.bars.length - 1), B = bpm || Math.round((p.bpm[0] + p.bpm[1]) / 2), sp = 60 / B / p.spb, L = tl.len * sp; if (v) tl.items.forEach(x => { if (x.k === 'g') x.e.v = v; });
    const ctx = new OfflineAudioContext(2, Math.ceil(44100 * (L * loops + 1.2)), 44100), rig = new RC.Rig(ctx), t0 = performance.now(); await rig.warm(tl, p.tone); const warm = performance.now() - t0;
    rig.guide.gain.value = guide * (quiet || 1); rig.band.gain.value = 1.05 * band * (quiet || 1); rig.click.gain.value = 0;
    for (let r = 0; r < loops; r++) for (const x of tl.items) if (!(r % 4 === 3 ? x.not : x.only)) rig.item(x, s => .1 + r * L + RC.warp(p.swing, s) * sp);
    const b = await ctx.startRendering(), l = b.getChannelData(0), q = b.getChannelData(1), o = new Int16Array(l.length); let peak = 0;
    for (let i = 0; i < l.length; i++) { peak = Math.max(peak, Math.abs(l[i]), Math.abs(q[i])); o[i] = Math.max(-1, Math.min(1, (l[i] + q[i]) / 2)) * 32767; }
    const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    const notes = []; for (const e of tl.ev) for (const n of e.notes) if (!n.x) notes.push({ t: .1 + RC.warp(p.swing, n.start) * sp, end: .1 + RC.warp(p.swing, n.end) * sp, m: RC.OPEN[n.s] + n.f, bend: n.bend || 0, leg: n.leg, vib: n.vib, s: n.s, f: n.f });
    return { pcm: btoa(s), peak, notes, warm, bpm: B, secs: L * loops };
  }; }"""
STRINGS = r"""async () => { const ctx = new OfflineAudioContext(1, 44100, 44100), rig = new RC.Rig(ctx), out = [];
  for (const tone of ['edge', 'jazz', 'nylon']) { const spots = []; for (let s = 0; s < 6; s++) for (const f of [0, 2, 5, 9, 12]) for (const v of [.4, .95]) spots.push([s, f, v]);
    await rig.warm({ items: spots.map(([s, f, v]) => ({ k: 'g', e: { v, notes: [{ s, f }] } })) }, tone);
    for (const [s, f, v] of spots) for (let k = 0; k < 2; k++) { const w = rig.string(s, f, v), a = Math.round((w.off + .12) * 44100); out.push({ tone, s, f, v, rate: w.rate, m: RC.OPEN[s] + f, d: Array.from(w.b.getChannelData(0).subarray(a, a + 16384)) }); } } return out; }"""
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
pcm = lambda r: np.frombuffer(base64.b64decode(r['pcm']), np.int16).astype(np.float32) / 32767


def cents(x, f):
    """tuning error in cents, from the autocorrelation peak several periods out"""
    x = x - x.mean(); n = len(x); F = np.fft.rfft(x, 2 * n); ac = np.fft.irfft(F * np.conj(F))[:n] / np.arange(n, 0, -1)
    k = max(1, int(.05 * f)); lag = k * SR / f; lo, hi = int(lag * .985), int(lag * 1.015) + 2; i = lo + int(np.argmax(ac[lo:hi])); a, b, c = ac[i - 1], ac[i], ac[i + 1]
    return 1200 * np.log2(k * SR / (i + .5 * (a - c) / (a - 2 * b + c)) / f)


def level(x, f):
    n = len(x); return abs(np.sum(x * np.hanning(n) * np.exp(-2j * np.pi * f * np.arange(n) / SR))) / n


def loud(x, secs):
    """how loud the busy part is: the level nine tenths of the way up"""
    m = int(.2 * SR); r = [np.sqrt(np.mean(x[i:i + m] ** 2)) for i in range(4410, int((.1 + secs) * SR) - m, m // 2)]; return 20 * np.log10(np.percentile(r, 90) + 1e-9)


def missing(x, R):
    bad = []
    for N in R['notes']:
        e = min(N['end'], N['t'] + 1.2); a = max(N['t'] + .03, e - .30) if N['bend'] or N['leg'] else N['t'] + .02; seg = x[int(a * SR):int(max(e, a + .09) * SR)]; f = hz(N['m'] + N['bend'])
        if N['bend'] and N['bend'] < 1: continue
        near = (-12, 0, 12) if N['vib'] or N['bend'] else (0,); step = max(2 ** (1 / 12) - 1, 1.5 * SR / len(seg) / f)          # a short slice cannot tell close notes apart
        with_it = [hz(M['m']) * h for M in R['notes'] if M is not N and M['t'] <= N['t'] + .02 and M['end'] > N['t'] + .02 for h in (1, 2, 3, 4)]; clear = lambda g: all(abs(12 * np.log2(r / g)) > .6 for r in with_it)      # next to an overtone of another string there is nothing to compare with
        best = max(max(level(seg, f * k * 2 ** (c / 1200)) for c in near) / (max([level(seg, g) for g in (f * k * (1 + step), f * k / (1 + step)) if clear(g)] or [0]) + 1e-9) for k in (1, 2))      # or its octave: a small speaker keeps little of the lowest notes
        if best < 1.15: bad.append((round(N['t'], 2), RCS[N['s']] + str(N['f']), round(best, 2)))
    return bad


RCS = 'EADGBe'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def browse(job):
    """runs a list of (js, argument) in a page of its own"""
    port, pack, calls = job
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome'); pg = b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(f'http://127.0.0.1:{port}/style.css')
        for f in ('riffs.js', 'sound.js'): pg.add_script_tag(path=str(HERE.parent / 'src' / f))
        pg.evaluate(SETUP, pack); out = [pg.evaluate(js, arg) for js, arg in calls]; b.close(); assert not errs, errs; return out


def main():
    t0 = time.time(); fails = []; srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(HERE.parent / 'src'))); threading.Thread(target=srv.serve_forever, daemon=True).start(); port = srv.server_port
    ids = sys.argv[1:] or json.loads(__import__('subprocess').run(['node', '-e', "console.log(JSON.stringify(Object.keys(require('./src/riffs.js').pieces)))"], cwd=HERE.parent, capture_output=True, text=True, check=True).stdout)
    want = lambda i: [('j => take(j)', dict(id=i, loops=1, **o)) for o in (dict(guide=1, band=0, quiet=.1), dict(guide=0, band=1, quiet=.1), dict(guide=1, band=1))]
    parts = [ids[k::3] for k in range(3)]; jobs = [(port, True, [c for i in part for c in want(i)]) for part in parts]
    jobs.append((port, True, [(STRINGS, None)] + [('j => take(j)', dict(id=i, loops=1, guide=1, band=0, quiet=.1, v=v)) for i in ('c3', 'r3') for v in (.35, .95)])); jobs.append((port, False, [('j => take(j)', dict(id='c3', loops=1, guide=1, band=1))]))
    with ThreadPoolExecutor(5) as ex: res = list(ex.map(browse, jobs))
    srv.shutdown(); notes, *dyn = res[3]
    errs = [(cents(np.array(r['d']), hz(r['m']) / r['rate']), r) for r in notes]; worst = max(errs, key=lambda e: abs(e[0])); print(f"tuning: {len(errs)} notes, worst {worst[0]:+.1f} cents ({worst[1]['tone']} {RCS[worst[1]['s']]}{worst[1]['f']})")
    if abs(worst[0]) > 9: fails.append('tuning')
    same = sum(notes[i]['d'][:200] == notes[i + 1]['d'][:200] and notes[i]['rate'] == notes[i + 1]['rate'] for i in range(0, len(notes), 2)); print(f'the same note twice running: identical {same} times out of {len(notes) // 2}')
    if same > 2: fails.append('repeats')                      # one soft high note was only recorded once
    for name, soft, hard in (('c3', dyn[0], dyn[1]), ('r3', dyn[2], dyn[3])):
        a, b = pcm(soft), pcm(hard); up = loud(b, hard['secs']) - loud(a, soft['secs']); top = lambda x: (lambda S, f: 10 * np.log10(S[(f > 700) & (f < 6000)].sum() / S[(f > 80) & (f < 6000)].sum()))(np.abs(np.fft.rfft(x)) ** 2, np.fft.rfftfreq(len(x), 1 / SR)); print(f'{name}: hard is {up:.0f} dB louder than soft, with {top(b) - top(a):.0f} dB more top'); fails += [f'{name} dynamics'] * int(up < 7 or top(b) - top(a) < 2)
    sp = res[4][0]; print(f"without the recordings: peak {sp['peak']:.2f}, {loud(pcm(sp), sp['secs']):.0f} dB"); fails += ['stand-in'] * int(loud(pcm(sp), sp['secs']) < -40)
    print(f"{'id':4}{'bpm':>5}{'guitar':>8}{'band':>7}{'both peak':>11}{'ready ms':>10}  notes heard")
    for part, out in zip(parts, res[:3]):
        for k, i in enumerate(part):
            g, n, both = out[3 * k:3 * k + 3]; x, y = pcm(g) * 10, pcm(n) * 10; G, N = loud(x, g['secs']), loud(y, n['secs']); bad = missing(pcm(g), g); few = len(bad) > max(1, .06 * len(g['notes'])); off = not -7 < G - N < 7 and i[0] != 'w'
            fails += [f'{i} clips'] * (both['peak'] >= .99) + [f'{i} notes'] * few + [f'{i} balance'] * off
            print(f"{i:4}{g['bpm']:5}{G:8.1f}{N:7.1f}{both['peak']:11.2f}{both['warm']:10.0f}  {len(g['notes']) - len(bad)}/{len(g['notes'])}" + (f'  doubtful: {bad[:4]}' if bad else '') + ('  <- balance' if off else ''))
            w = wave.open(str(OUT / f'{i}.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(pcm(both), -1, 1) * 32767).astype('<i2').tobytes()); w.close()
    print(f'{time.time() - t0:.0f} s;', 'PROBLEMS: ' + ', '.join(fails) if fails else 'sound ok'); sys.exit(bool(fails))
main()
