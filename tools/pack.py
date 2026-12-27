"""Makes src/sound.bin, the recorded instruments, from the free collections it is given.

usage: python tools/pack.py <folder> [names]     the folder holds fsbs/, emily/, nylon/, bass/, drums/ (sources are listed in the README)
names, for example "nylon cab": make only these again and take the rest from the file that is there

One file: 4 bytes giving the length of the index, the index as JSON, then every take as a small MP3.
Index rows: [instrument, note or name, layer (0 = softest), cents out of tune, start, length]"""
import io, json, math, re, site, struct, sys
from pathlib import Path
sys.path.append(site.getusersitepackages())
import av, numpy as np
SRC, OUT, ONLY = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'src' / 'sound.bin', set(sys.argv[2:])
OLD = OUT.read_bytes() if ONLY else b''
STEP = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)


def load(path, rate):
    box = av.open(str(path)); r = av.AudioResampler(format='fltp', layout='mono', rate=rate); out = []
    for f in box.decode(box.streams.audio[0]):
        out += [g.to_ndarray()[0] for g in r.resample(f)]
    out += [g.to_ndarray()[0] for g in r.resample(None)]
    box.close()
    return np.concatenate(out).astype(np.float64)


def mp3(x, rate, kbps):
    out = io.BytesIO(); box = av.open(out, 'w', format='mp3'); s = box.add_stream('libmp3lame', rate=rate, layout='mono'); s.bit_rate = kbps * 1000
    f = av.AudioFrame.from_ndarray(np.clip(x, -1, 1).astype(np.float32)[None], format='fltp', layout='mono'); f.rate = rate
    for p in s.encode(f): box.mux(p)
    for p in s.encode(None): box.mux(p)
    box.close()
    return out.getvalue()


def note(name):                                             # A#5, gb3, C2 ... as a note number
    m = re.match(r'([A-Ga-g])([#b]?)(\d)', name)
    return 12 * (int(m[3]) + 1) + STEP[m[1].lower()] + {'#': 1, 'b': -1, '': 0}[m[2]]


def start(x):                                               # the player looks for the attack in the same way
    return int(np.argmax(np.abs(x) > .06 * np.abs(x[:int(len(x) * .5)]).max()))


def cut(x, rate, secs, rms, before=.003, fade=.2):
    """from just before the attack, at one loudness, ending in silence"""
    i = max(0, start(x) - int(before * rate)); x = x[i:i + int(secs * rate)].copy(); x -= x.mean()
    k = int(before * rate); x[:k] *= np.linspace(0, 1, k) ** 2
    t = int(len(x) * fade); x[-t:] *= np.cos(np.linspace(0, math.pi / 2, t)) ** 2
    q = int(.25 * rate); g = 10 ** (rms / 20) / math.sqrt(np.mean(x[k:k + q] ** 2)); return x * min(g, .98 / np.abs(x).max())


def cents(x, rate, m):
    f = 440 * 2 ** ((m - 69) / 12); y = x[int(.15 * rate):int(1.1 * rate)]; n = 1 << 17
    X = np.abs(np.fft.rfft(y * np.hanning(len(y)), n)); best = (0, 0)
    for c in range(-60, 61):
        s = sum(X[int(round(f * 2 ** (c / 1200) * k * math.sqrt(1 + 6e-5 * k * k) * n / rate))] / k ** .3 for k in range(1, 9))
        best = max(best, (s, c))
    return best[1]


def shape(x, rate):                                         # how a take rings: used to leave the odd one out
    r = [20 * math.log10(math.sqrt(np.mean(x[int(t * rate):int((t + .2) * rate)] ** 2)) + 1e-9) for t in (.05, .8, 1.6)]
    S = np.abs(np.fft.rfft(x[:rate // 3])); f = np.fft.rfftfreq(rate // 3, 1 / rate)
    return np.array([r[1] - r[0], r[2] - r[0], 12 * math.log2((S * f).sum() / S.sum())])


rows, blob = [], bytearray()


def add(kind, what, layer, c, data):
    rows.append([kind, what, layer, c, len(blob), len(data)]); blob.extend(data)


def made(kind):                                             # nothing to do: these takes are in the old file already
    if not ONLY or kind in ONLY: return False
    n = struct.unpack('<I', OLD[:4])[0]
    put = {}
    for k, what, layer, c, at, size in json.loads(OLD[4:4 + n]):
        if k != kind: continue
        if at not in put: put[at] = len(blob); blob.extend(OLD[4 + n + at:4 + n + at + size])
        rows.append([k, what, layer, c, put[at], size])
    print(kind, 'as before'); return True


def best(takes, rate, m, keep):
    """the takes that agree with each other, with how far each is out of tune"""
    s = [(x, cents(x, rate, m), shape(x, rate)) for x in takes]; mid = np.median([q[2] for q in s], axis=0)
    s.sort(key=lambda q: np.abs(q[2] - mid).sum() + abs(q[1]) * .4)
    return [(x, c) for x, c, _ in s[:keep]]


def strat():                                                   # ---- Strat-type guitar: soft and hard, three takes each
    R, folder = 32000, next((SRC / 'fsbs/x').rglob('bridge'))
    found = {}
    for f in folder.glob('*.flac'):
        n, _, tail = f.stem.partition('_'); found.setdefault((note(n), 0 if 'soft' in tail else 1), []).append(f)
    for (m, layer), files in sorted(found.items()):
        if m in (36, 72, 82): continue                          # close neighbours cover these
        secs = 4.6 if m < 48 else 4.2 if m < 57 else 3.6 if m < 66 else 2.8 if m < 76 else 2.2
        for x, c in best([cut(load(f, R), R, secs, -15.5) for f in sorted(files)], R, m, 3): add('strat', m, layer, c, mp3(x, R, 64))
    print('strat', len(rows), 'takes,', len(blob) // 1024, 'KB')


def jazz():                                                    # ---- Epiphone with flatwounds, for jazz: three strengths, two takes each
    R, base = 24000, SRC / 'emily/x/Emilyguitar'; n0, b0 = len(rows), len(blob)
    for m, n in [(40, 'e2'), (45, 'a2'), (48, 'c3'), (51, 'eb3'), (54, 'gb3'), (57, 'a3'), (60, 'c4'), (63, 'eb4'), (66, 'gb4'), (69, 'a4'), (72, 'c5'), (75, 'eb5'), (78, 'gb5')]:
        for layer, l in enumerate(('mp', 'mf', 'f')):
            for x, c in best([cut(load(base / f'notes/{n}_{l}_rr{k}.wav', R), R, 3.6 if m < 66 else 2.6, -15.5) for k in (1, 2, 3)], R, m, 2): add('jazz', m, layer, c, mp3(x, R, 48))
    print('jazz', len(rows) - n0, 'takes,', (len(blob) - b0) // 1024, 'KB')


def nylon():                                                   # ---- nylon strings, for bossa nova: one take a note, and its neighbours stand in for it so that no two strokes are the same
    R, got, n0, b0 = 24000, {}, len(rows), len(blob)
    for f in (SRC / 'nylon').rglob('*.flac'):
        m = note(f.stem)
        if m not in (40, 41, 43, 45, 47, 50, 52, 53, 55, 58, 61, 62, 63, 65, 66, 67, 69, 70, 72, 74, 76): continue
        x = cut(load(f, R), R, 3.4 if m < 52 else 2.8 if m < 62 else 2.2, -15.5); got[m] = [cents(x, R, m), len(blob), mp3(x, R, 48)]; blob.extend(got[m][2])
    for m in sorted(got):
        for o in sorted(got, key=lambda o: (abs(o - m), o))[:3]:
            if abs(o - m) < 4: rows.append(['nylon', m, 0, got[o][0] + 100 * (o - m), got[o][1], len(got[o][2])])
    print('nylon', len(got), 'takes,', (len(blob) - b0) // 1024, 'KB')


def mute():                                                    # ---- strings struck while muted, thickest to thinnest
    base, n0, b0 = SRC / 'emily/x/Emilyguitar', len(rows), len(blob)
    for s in range(1, 6):
        for k in (1, 2, 3): add('mute', s - 1, 0, 0, mp3(cut(load(base / f'noises/muted{s}_rr{k}.wav', 32000), 32000, .3, -20, fade=.4), 32000, 64))
    print('mute', len(rows) - n0, 'takes,', (len(blob) - b0) // 1024, 'KB')


def bass():                                                    # ---- Jazz Bass: soft and firm, two takes each. The file names sit an octave above the sound
    R = 24000; n0, b0 = len(rows), len(blob)
    for n in ('e2', 'gb2', 'a2', 'c3', 'eb3', 'gb3', 'a3', 'c4'):
        for layer, l in enumerate('pf'):
            for k in (1, 2):
                x = cut(load(SRC / f'bass/{n}_{l}_rr{k}.wav', R), R, 2.6, -17); add('bass', note(n) - 12, layer, cents(x, R, note(n) - 12), mp3(x, R, 48))
    print('bass', len(rows) - n0, 'takes,', (len(blob) - b0) // 1024, 'KB')


def drum():                                                    # ---- drums: the close microphone plus the ones overhead
    R = 44100; n0, b0 = len(rows), len(blob)
    def hit(name, layer, secs, parts, peak, before=.002):
        xs = [(g, load(SRC / 'drums' / f, R)) for g, f in parts]; n = max(len(x) for _, x in xs); y = np.zeros(n)
        for g, x in xs: y[:len(x)] += g * x
        y = cut(y, R, secs, -40, before, .35); add('drum', name, layer, 0, mp3(y * peak / np.abs(y).max(), R, 96))
    for k in (1, 2):
        for layer, l in enumerate((2, 4)): hit('kick', layer, .8, [(1, f'kickmic_kick_snon_vl{l}_rr{k}.flac'), (1.2, f'oh_kick_snon_vl{l}_rr{k}.flac')], .95)
    for layer, ls in enumerate(((5, 8), (18, 22), (30, 33))):
        for l in ls: hit('snare', layer, .5, [(1, f'snaremic_snare_center_vl{l}.flac'), (1.1, f'oh_snare_center_vl{l}.flac')], .95)
    for k in (1, 2, 3):
        for layer, l in enumerate((2, 4)): hit('hat', layer, .35, [(1, f'oh_hh_closed_vl{l}_rr{k}.flac')], .8)
        for layer, l in enumerate((1, 2)): hit('ride', layer, 2, [(1, f'oh_ride_ride_vl{l}_rr{k}.flac')], .8)
    for k in (1, 2):
        hit('open', 0, .8, [(1, f'oh_hh_half_vl3_rr{k}.flac')], .8); hit('foot', 0, .25, [(1, f'oh_hh_pedal_vl2_rr{k}.flac')], .8)
    print('drum', len(rows) - n0, 'takes,', (len(blob) - b0) // 1024, 'KB')


# ---- the speaker and room for each amp sound, as (hertz, decibels) points; "edge" was matched by
#      measurement to a recording of a clean Strat, the others were drawn from there
CABS = dict(
    edge=[(30, -30), (60, -10), (80, -3), (100, 0), (160, 2), (200, 3), (250, 1), (315, -4), (500, -6), (800, -11), (1000, -15), (1300, -14), (1600, -13), (2000, -8), (2500, -5), (3150, 1), (4000, 8), (4700, 11), (5300, 7), (6000, -3), (7000, -14), (8500, -24), (11000, -40), (20000, -60)],
    fuzz=[(30, -30), (60, -12), (80, -4), (100, 0), (160, 3), (250, 1), (400, -2), (630, -3), (1000, -3), (1600, -1), (2500, 2), (3150, 2), (4000, -2), (5000, -10), (6300, -20), (8000, -32), (20000, -60)],
    city=[(30, -30), (70, -8), (100, -1), (200, 2), (315, 0), (500, -4), (800, -8), (1250, -9), (2000, -7), (3150, -1), (4000, 5), (5000, 6), (6000, 1), (8000, -10), (11000, -28), (20000, -50)],
    jazz=[(30, -30), (60, -8), (80, -3), (125, 1), (200, 3), (315, 2), (500, 0), (800, -2), (1250, -4), (2000, -8), (3150, -14), (5000, -28), (8000, -45), (20000, -60)],
    nylon=[(30, -30), (70, -8), (90, -3), (120, 0), (250, 0), (1000, 0), (2500, 0), (5000, -2), (8000, -8), (12000, -20), (20000, -50)],
    funk=[(30, -36), (80, -12), (125, -6), (200, -3), (315, -3), (500, -5), (800, -7), (1250, -7), (2000, -3), (3150, 2), (4000, 4), (5000, 3), (6300, -4), (8000, -15), (11000, -30), (20000, -50)])
def speaker(points, R=44100, taps=1200, n=16384):
    f = np.fft.rfftfreq(n, 1 / R); lf = np.log2(np.maximum(f, 20)); db = np.interp(lf, [math.log2(a) for a, _ in points], [b for _, b in points])
    k = np.exp(-.5 * (np.arange(-60, 61) / 20) ** 2); grid = np.linspace(lf[1], lf[-1], 1200); g = np.interp(grid, lf, db)
    g = np.convolve(np.pad(g, 60, mode='edge'), k / k.sum(), 'valid'); db = np.interp(lf, grid, g)
    c = np.fft.irfft(db / 20 * math.log(10), n); w = np.zeros(n); w[0] = 1; w[1:n // 2] = 2; w[n // 2] = 1    # the shortest filter with that shape
    y = np.fft.irfft(np.exp(np.fft.rfft(c * w)), n)[:taps]; z = y.copy()
    for ms, a in ((1.9, .16), (3.7, -.11), (6.1, .08), (9.3, -.05)): q = int(ms * R / 1000); z[q:] += a * y[:-q]    # floor and walls
    z *= np.linspace(1, 0, taps) ** .5; return z, R
def wav(x, R):
    d = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(); return b'RIFF' + struct.pack('<I', 36 + len(d)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, R, R * 2, 2, 16) + b'data' + struct.pack('<I', len(d)) + d


def cab():
    for name, points in CABS.items():
        x, R = speaker(points); X = np.abs(np.fft.rfft(x, 8192)); f = np.fft.rfftfreq(8192, 1 / R); add('cab', name, 0, 0, wav(x * .9 / np.abs(x).max(), R))
        print('speaker', name, 'gain', round(float(20 * np.log10(np.sqrt(np.mean((X[(f > 90) & (f < 5000)] * .9 / np.abs(x).max()) ** 2)))), 1), 'dB')


for make in (strat, jazz, nylon, mute, bass, drum, cab):
    if not made(make.__name__): make()
head = json.dumps(rows, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
OUT.write_bytes(struct.pack('<I', len(head)) + head + bytes(blob))
print(OUT.name, round(OUT.stat().st_size / 1048576, 2), 'MB; furthest out of tune', max((abs(r[3]), r[0], r[1]) for r in rows if r[0] != 'nylon'))
