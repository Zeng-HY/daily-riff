"""Audio to learn from and to test on: real GuitarSet microphone takes, and electric-guitar phrases put together from recorded single notes.
Each gets several disguises: amp drive, tone, room, noise, drums leaking in. usage: make.py <work folder> <sfz folder>"""
import json, math, re, site, sys, wave
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
sys.path.append(site.getusersitepackages())
import numpy as np
W, SFZ, R = Path(sys.argv[1]), Path(sys.argv[2]), 22050; RAW = W / 'raw'
STEP = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11); OPEN = [40, 45, 50, 55, 59, 64]
def load(path, rate=R):
    import av
    box = av.open(str(path)); r = av.AudioResampler(format='fltp', layout='mono', rate=rate); out = []
    for f in box.decode(box.streams.audio[0]): out += [g.to_ndarray()[0] for g in r.resample(f)]
    out += [g.to_ndarray()[0] for g in r.resample(None)]; box.close(); return np.concatenate(out).astype(np.float32)
def note(n): m = re.match(r'([A-Ga-g])([#b]?)(\d)', n); return 12 * (int(m[3]) + 1) + STEP[m[1].lower()] + {'#': 1, 'b': -1, '': 0}[m[2]]
def cut(x, secs):
    i = max(0, int(np.argmax(np.abs(x) > .06 * np.abs(x[:len(x) // 2]).max())) - int(.002 * R)); return x[i:i + int(secs * R)]
def bank(kind):
    B = {}
    if kind == 'strat':
        for f in next((SFZ / 'fsbs/x').rglob('bridge')).glob('*.flac'): n, _, t = f.stem.partition('_'); B.setdefault(note(n), []).append((.35 if 'soft' in t else .8, f))
    else:
        for f in (SFZ / 'emily/x/Emilyguitar/notes').glob('*.wav'):
            m = re.match(r'([a-g]b?\d)_(mp|mf|f)_rr\d$', f.stem)
            if m: B.setdefault(note(m[1]), []).append(({'mp': .3, 'mf': .55, 'f': .85}[m[2]], f))
    return {k: [(v, cut(load(f), 3.2)) for v, f in fs] for k, fs in B.items()}
def spectrum_filter(x, pts):                                 # pts: (hertz, decibels)
    n = 1 << int(math.ceil(math.log2(len(x) + 4096))); f = np.maximum(np.fft.rfftfreq(n, 1 / R), 20); db = np.interp(np.log2(f), [math.log2(a) for a, _ in pts], [b for _, b in pts]); return np.fft.irfft(np.fft.rfft(x, n) * 10 ** (db / 20), n)[:len(x)]
def room(x, g):
    n = int(g.uniform(.12, .5) * R); t = np.arange(n) / R; ir = g.normal(size=n) * np.exp(-t * 6.9 / g.uniform(.15, .45)) * .03; ir[0] = 1
    for _ in range(5): ir[int(g.uniform(.001, .02) * R)] += g.uniform(-.5, .5)
    m = 1 << int(math.ceil(math.log2(len(x) + n))); return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)]
CAB = [(30, -30), (70, -8), (100, -1), (200, 2), (315, 0), (500, -4), (800, -7), (1250, -8), (2000, -5), (3150, 0), (4000, 3), (5000, 1), (7000, -12), (11000, -40)]
def disguise(x, g, level, drums):
    """level 0: as it is; 1: amp, tone, room, some noise; 2: the same, rougher, with drums; 3: an electric guitar without its amp, heard across the sofa"""
    x = x / (np.abs(x).max() + 1e-9)
    if level:
        if level < 3 and g.random() < .75: d = math.exp(g.uniform(math.log(.4), math.log(4 if level == 1 else 12))); y = x * d; x = np.tanh(y * (1 + .15 * (y > 0))); x = spectrum_filter(x, [(a, b + g.normal(0, 2)) for a, b in CAB])
        lo, tilt = g.uniform(60, 170), g.uniform(-4, 4); x = spectrum_filter(x, [(20, -40), (lo / 2, -14), (lo, -3)] + [(f, tilt * math.log2(f / 600) + g.normal(0, 2.5)) for f in (250, 500, 1000, 2000, 4000, 8000)] + [(11000, -12)])
        if level == 3: c, up = g.uniform(170, 420), g.uniform(0, 4); x = spectrum_filter(x, [(20, -44), (c / 4, -26), (c / 2, -13), (c, -3), (2 * c, 0), (4 * c, up), (8 * c, 1.6 * up), (11000, 1.6 * up)])
        if g.random() < .85: x = room(x, g)
        x = x / np.abs(x).max(); rms = math.sqrt(np.mean(x ** 2)); n = g.normal(size=len(x)); n = spectrum_filter(n, [(20, 6), (200, 3), (1000, -3), (5000, -10), (11000, -14)]); x = x + n / n.std() * rms * 10 ** (g.uniform(-45, -28 if level == 1 else -16 if level == 3 else -18) / 20)
        if level > 1 and g.random() < (.8 if level == 2 else .5): i = int(g.integers(0, len(drums) - len(x))); d = spectrum_filter(drums[i:i + len(x)], [(20, -30), (90, -20), (200, -6), (400, 0), (11000, 0)] if g.random() < .7 else [(20, 0), (11000, 0)]); x = x + d / d.std() * rms * 10 ** (g.uniform(-16, 14) / 20)
        x = x * 10 ** (g.uniform(-34, -2) / 20) / np.abs(x).max()
    return x.astype(np.float32)
def save(name, x, notes, **m): x.tofile(RAW / f'{name}.f32'); (RAW / f'{name}.json').write_text(json.dumps(dict(m, name=name, notes=[[round(float(a), 4), round(float(b), 4), round(float(c), 3)] for a, b, c in sorted(notes)])))
def real(i):
    todo = [v for v in range(4) if not (RAW / f'gs{i}_{v}.json').exists()]
    if not todo: return 0
    d = json.load(open(W / f'gs/{i}.json')); x = load(W / f'gs/{i}.wav'); drums = np.load(W / 'drums.npy'); notes = [(n['onset_s'], n['offset_s'], n['midi']) for n in d['notes']]
    for v in todo: save(f'gs{i}_{v}', disguise(x, np.random.default_rng(1000 * i + v), v, drums), notes, src='gs', who=d['player'], style=d['style'], v=v)
    return 1
def phrase(k, kind):
    todo = [v for v in range(1, 5) if not (RAW / f'{kind}{k}_{v}.json').exists()]
    if not todo: return 0
    g = np.random.default_rng(77 + k); B = BANK[kind]; keys = np.array(sorted(B)); n = int(30 * R); X = [np.zeros(n + 4 * R) for _ in range(6)]; notes = []; ring = [None] * 6; bpm = g.uniform(56, 118); st = 60 / bpm / 4; t, base = .4, int(g.integers(0, 11)); det = g.uniform(-.18, .18) + g.normal(0, .04, 6)
    def play(s, f, t, v, soft):
        m = OPEN[s] + f + det[s]; c = min(keys, key=lambda q: abs(q - m)); takes = [w for w in B[c] if abs(w[0] - v) < .3] or B[c]; smp = takes[int(g.integers(len(takes)))][1]; r = 2 ** ((m - c) / 12); a = int(t * R)
        y = np.interp(np.arange(int(min((len(smp) - 2) / r, 3 * R))) * r + (.014 * R if soft else 0), np.arange(len(smp)), smp) * 10 ** (v - 1)
        if soft: y[:110] *= np.linspace(0, 1, 110)
        if ring[s]: j = ring[s]; X[s][a:a + 220] *= np.linspace(1, 0, len(X[s][a:a + 220])); X[s][a + 220:] = 0; notes[j] = (notes[j][0], min(notes[j][1], t), notes[j][2])
        z = min(len(y), n + 4 * R - a); y[-2000:] *= np.linspace(1, 0, len(y[-2000:])); X[s][a:a + z] += y[:z]; ring[s] = len(notes); notes.append((t, t + len(y) / R, m)); return a
    def slide(s, f, t):                                      # the string that is ringing glides to another fret; the note begins where it lands
        j = ring[s]; t0, _, m0 = notes[j]; m = OPEN[s] + f + det[s]; d = min(g.uniform(.04, .13), (t - t0) * .55); a, z = int((t - d) * R), int(t * R); tail = X[s][a:].copy(); r = np.concatenate([2 ** (np.linspace(0, m - m0, z - a) / 12), np.full(len(tail) - (z - a), 2 ** ((m - m0) / 12))]); X[s][a:] = np.interp(np.cumsum(r) - r[0], np.arange(len(tail)), tail, right=0)
        end = notes[j][1]; notes[j] = (t0, t - d * .5, m0); ring[s] = len(notes); notes.append((t, min(end, t + 1.6), m))
    def stop(t):
        a = int(t * R)
        for s in range(6):
            if ring[s] is not None: j = ring[s]; X[s][a:a + 400] *= np.linspace(1, 0, 400); X[s][a + 400:] = 0; notes[j] = (notes[j][0], min(notes[j][1], t), notes[j][2]); ring[s] = None
    while t < 28.5:
        if g.random() < .4: base = int(g.integers(0, 11))
        way = g.choice(['line', 'pair', 'chord', 'mix'], p=[.38, .22, .25, .15]); end = t + 16 * st; s = int(g.integers(0, 6)); shape = None
        while t < end and t < 28.5:
            w = way if way != 'mix' else g.choice(['line', 'pair', 'chord']); v = g.uniform(.3, .95); step = int(g.choice([1, 2, 2, 3, 4])); f = lambda lo=0: int(base + g.integers(lo, 4)) if base else int(g.integers(0, 4))
            if g.random() < .12: stop(t - .02)
            if w == 'line' and ring[s] is not None and t - notes[ring[s]][0] < .7 and g.random() < .14: k0 = round(notes[ring[s]][2] - OPEN[s] - det[s]); slide(s, max(0, k0 + int(g.choice([-5, -3, -2, -1, 1, 2, 2, 3, 5]))), t)
            elif w == 'line': soft = ring[s] is not None and g.random() < .3; s = s if soft else int(np.clip(s + g.integers(-1, 2), 0, 5)); play(s, f(), t, v, soft)
            elif w == 'pair': s = min(4, s) if g.random() < .6 else int(g.integers(0, 5)); a = f(); q = ring[s] is not None and ring[s + 1] is not None; hm = q and g.random() < .25; play(s, a, t, v, hm); play(s + 1, a + int(g.integers(-1, 2)) if a else f(), t + g.uniform(0, .006), v, hm)
            else:
                if shape is None or g.random() < .3: q = int(g.integers(3, 7)); lo = int(g.integers(0, 7 - q)); shape = [(z, f()) for z in range(lo, lo + q)]
                if g.random() < .25:
                    for z, _ in shape: ring[z] is not None and None
                    stop(t); 
                    for z, _ in shape[:3]: a = int(t * R); y = MUTE[int(g.integers(len(MUTE)))]; X[z][a:a + len(y)] += y * .5
                else:
                    up = g.random() < .4; gap = g.uniform(.002, .014)
                    for j, (z, fr) in enumerate(shape[::-1] if up else shape): play(z, fr, t + j * gap, v, False)
            t += step * st
    x = sum(X)[:n]; drums = np.load(W / 'drums.npy'); keep = [q for q in notes if q[0] < 29.5 and q[1] - q[0] > .045]
    for v in todo: save(f'{kind}{k}_{v}', disguise(x, np.random.default_rng(9000 * k + v), {1: 1, 2: 2, 3: 2, 4: 3}[v], drums), keep, src=kind, who=k % 6, style='mix', v=v)
    return 1
def beats():
    g = np.random.default_rng(5); S = {k: [cut(load(f), .5) for f in (SFZ / 'drums').glob(p)] for k, p in dict(kick='kickmic_kick*', snare='snaremic_snare*', hat='oh_hh_closed*', ride='oh_ride*').items()}; x = np.zeros(R * 200); t = .2
    while t < 196:
        bpm = g.uniform(60, 125); st = 60 / bpm / 4; pat = dict(kick=g.random(16) < np.where(np.arange(16) % 8 == 0, .95, .15), snare=np.isin(np.arange(16), (4, 12)) | (g.random(16) < .08), hat=g.random(16) < np.where(np.arange(16) % 2 == 0, .95, .4), ride=np.zeros(16, bool))
        if g.random() < .25: pat['ride'], pat['hat'] = pat['hat'], pat['ride']
        for _ in range(3):
            for q in range(16):
                for k, vol in dict(kick=.5, snare=.45, hat=.16, ride=.18).items():
                    if pat[k][q]: y = S[k][int(g.integers(len(S[k])))]; y = y / np.abs(y).max() * vol * g.uniform(.5, 1); a = int((t + q * st) * R); x[a:a + len(y)] += y[:len(x) - a]
            t += 16 * st
            if t > 196: break
    np.save(W / 'drums.npy', x.astype(np.float32))
BANK, MUTE = {}, []
def boot():
    global MUTE
    for k in ('strat', 'jazz'): BANK[k] = bank(k)
    MUTE += [cut(load(f), .25) for f in (SFZ / 'emily/x/Emilyguitar/noises').glob('muted*.wav')]
if __name__ == '__main__':
    import time; t0 = time.time(); RAW.mkdir(parents=True, exist_ok=True); (W / 'drums.npy').exists() or beats(); print('drums', round(time.time() - t0), 's', flush=True)
    ids = sorted(int(p.stem) for p in (W / 'gs').glob('*.wav') if p.with_suffix('.json').exists())
    with ProcessPoolExecutor(8) as ex: list(ex.map(real, ids)); print('real', len(ids), round(time.time() - t0), 's', flush=True)
    if len(sys.argv) > 3: sys.exit()
    with ProcessPoolExecutor(6, initializer=boot) as ex: list(ex.map(phrase, range(84), ['strat', 'jazz'] * 42)); print('electric', round(time.time() - t0), 's')
