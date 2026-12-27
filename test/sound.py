"""Renders every exercise in Chrome and measures it: tuning, slides, bends, levels, clipping."""
import base64, json, sys, time, wave, numpy as np
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; OUT = HERE / 'out'; SR = 44100
JS = r"""
async ({id, guide, band, bpm, loops, solo}) => {
  const p = RC.pieces[id], tl = RC.timeline(p, 0, p.bars.length-1), B = bpm || Math.round((p.bpm[0]+p.bpm[1])/2), sp = 60/B/p.spb, L = tl.len*sp;
  const ctx = new OfflineAudioContext(2, Math.ceil(44100*(L*loops+1.2)), 44100), rig = new RC.Rig(ctx);
  rig.tone(p.tone); rig.guide.gain.value = guide; rig.band.gain.value = band; rig.click.gain.value = 0;
  const t0 = performance.now(); rig.warm(tl); const warm = performance.now()-t0;
  for (let r=0;r<loops;r++) for (const x of tl.items) rig.item(x, s => .1 + r*L + RC.warp(p.swing, s)*sp);
  const b = await ctx.startRendering(), l=b.getChannelData(0), q=b.getChannelData(1), o=new Int16Array(l.length); let peak=0;
  for (let i=0;i<l.length;i++){peak=Math.max(peak,Math.abs(l[i]),Math.abs(q[i]));o[i]=Math.max(-1,Math.min(1,(l[i]+q[i])/2))*32767;}
  const u=new Uint8Array(o.buffer); let s=''; for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
  const notes=[]; for(const e of tl.ev) for(const n of e.notes) if(!n.x) notes.push({t:.1+RC.warp(p.swing,n.start)*sp, end:.1+RC.warp(p.swing,n.end)*sp, m:RC.OPEN[n.s]+n.f, bend:n.bend||0, leg:n.leg, vib:n.vib, s:n.s, f:n.f});
  return {pcm:btoa(s), peak, notes, warm, bpm:B, secs:L};
}"""
STR = r"""() => { const ctx=new OfflineAudioContext(1,44100,44100), rig=new RC.Rig(ctx), out=[];
  for (const [s,f] of [[0,0],[0,1],[0,5],[1,3],[1,12],[2,0],[2,7],[2,12],[3,4],[3,9],[3,14],[4,1],[4,5],[4,12],[5,0],[5,5],[5,10],[5,15]]) { const d=rig.string(s,f).getChannelData(0); out.push({s,f,m:RC.OPEN[s]+f,d:Array.from(d.subarray(4410,4410+32768))}); } return out; }"""
def period_cents(x, f):
    """tuning error in cents, from the autocorrelation peak several periods out"""
    x = x - x.mean(); n = len(x); F = np.fft.rfft(x, 2*n); ac = np.fft.irfft(F*np.conj(F))[:n] / np.arange(n, 0, -1)
    k = max(1, int(0.05*f)); lag = k*SR/f; lo, hi = int(lag*.985), int(lag*1.015)+2; i = lo + int(np.argmax(ac[lo:hi])); a, b, c = ac[i-1], ac[i], ac[i+1]
    return 1200*np.log2(k*SR/(i + .5*(a-c)/(a-2*b+c)) / f)
def level(x, f):
    n = len(x); w = np.hanning(n); t = np.arange(n)/SR; return abs(np.sum(x*w*np.exp(-2j*np.pi*f*t)))/n
hz = lambda m: 440*2**((m-69)/12)
def main():
    t0 = time.time(); fails = 0
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome'); pg = b.new_page()
        for f in ('riffs.js', 'sound.js'): pg.add_script_tag(path=str(HERE.parent/'src'/f))
        errs = [(r['s'], r['f'], period_cents(np.array(r['d']), hz(r['m']))) for r in pg.evaluate(STR)]
        worst = max(errs, key=lambda e: abs(e[2])); print(f"string tuning: worst {worst[2]:+.2f} cents (string {worst[0]+1} from the bottom, fret {worst[1]}) over {len(errs)} notes"); fails += abs(worst[2]) > 3
        ids = sys.argv[1:] or pg.evaluate("Object.keys(RC.pieces)")
        jobs = [dict(id=i, guide=g, band=n, bpm=None, loops=1) for i in ids for g, n in ((1, 0), (0, 1), (1, 1))]
        res = []
        for i in range(0, len(jobs), 3): res += pg.evaluate("async jobs => { const f = " + JS.strip() + "; return Promise.all(jobs.map(f)); }", jobs[i:i+3])
        b.close()
    print(f"rendered {len(res)} takes in {time.time()-t0:.0f}s\n{'id':4}{'bpm':>5}{'guitar dB':>11}{'band dB':>9}{'peak':>7}{'warm ms':>9}  notes heard")
    for k, i in enumerate(ids):
        g, n, full = [np.frombuffer(base64.b64decode(r['pcm']), np.int16).astype(np.float32)/32767 for r in res[3*k:3*k+3]]; R = res[3*k]
        db = lambda x: 20*np.log10(np.sqrt(np.mean(x[int(.1*SR):int((.1+R['secs'])*SR)]**2))+1e-9)
        m = g; bad = []
        for N in R['notes']:
            e = min(N['end'], N['t'] + 1.2); a = max(N['t'] + .03, e - .30) if (N['bend'] or N['leg']) else N['t'] + .02
            seg = m[int(a*SR):int(max(e, a+.09)*SR)]; f = hz(N['m'] + N['bend']); on = level(seg, f)
            if N['vib']: on = max(level(seg, f*2**(c/1200)) for c in (-15, 0, 15))
            width = 1.5*SR/len(seg)                                   # what this short a slice can tell apart
            step = max(2**(1/12)-1, width/f); off = max(level(seg, f*(1+step)), level(seg, f/(1+step)))
            if N['bend'] and N['bend'] < 1: continue
            if on < off*1.15: bad.append((round(N['t'], 2), N['s'], N['f'], round(on/off, 2)))
        pk = res[3*k+2]['peak']; fails += pk >= .99
        print(f"{i:4}{R['bpm']:5}{db(g):11.1f}{db(n):9.1f}{pk:7.2f}{R['warm']:9.0f}  {len(R['notes'])-len(bad)}/{len(R['notes'])}" + (f"  doubtful: {bad[:4]}" if bad else ''))
        w = wave.open(str(OUT/f'{i}.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(full, -1, 1)*32767).astype('<i2').tobytes()); w.close()
    print('done in', round(time.time()-t0), 's;', 'PROBLEMS' if fails else 'levels and tuning ok')
main()
