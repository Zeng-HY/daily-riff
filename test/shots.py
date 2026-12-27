"""Screenshots in Safari's engine, of every kind of screen, and a check that nothing is too big for the window. usage: shots.py name=WxH[@scale] ..."""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; OUT = HERE / 'out' / 'shots'; OUT.mkdir(parents=True, exist_ok=True); sys.path.insert(0, str(HERE)); from site_ import site
# someone a few weeks in, who has been listened to
LATER = """() => { const RC = globalThis.RC, st = RC.app.st, L = (known, o) => Object.assign({ known, run: [], spot: -1 }, o), day = n => RC.after(new Date().toLocaleDateString('sv'), n); st.seen = true; st.days = Array.from({ length: 23 }, (_, i) => day(i - 23));
  st.log = { c1: L(2, { passed: day(-19), due: day(-1), gap: 1 }), c3: L(2, { passed: day(-10), due: day(-1), gap: 0 }), r1: L(2, { passed: day(-15), due: day(9), gap: 1 }), c2: L(2, { run: [day(-2), day(-1)], last: day(-1) }), r2: L(4, { spot: 2, last: day(-1) }) };
  st.bpm = { c1: 92, c3: 88, r1: 108, c2: 84, r2: 86 }; st.now = ['c2', 'r2']; const E = RC.ears(st); E.on = false; if (!E.spots.length) { [.71, .78, .74, .81, .8, .86, .84, .9, .88, .93].forEach((s, i) => { E.days[day(i * 2 - 20)] = [Math.round(s * 200), 200]; });
    for (let i = 0; i < 9; i++) { RC.learn(st, day(-1), 'r2', '1.0', i % 3 === 0); RC.learn(st, day(-1), 'c2', '0.10', i % 2 === 0); } for (const id of ['c2', 'r2', 'c3']) for (const k of RC.moves(RC.pieces[id]).keys()) for (let i = 0; i < 9; i++) RC.learn(st, day(-1), id, k, i % 7 > 0); RC.notice(st, day(-2)); } RC.app.home(); }"""
# opens a step and answers its way to the first set that fits
GOTO = """([k, want, ans]) => { const A = RC.app; A.begin(k); const fits = new Function('S', 'return ' + want); for (let i = 0; i < 60; i++) { const S = A.state().run.set; if (!S) return 'not found'; if (fits(S)) return S.title; A.step(S.ask === 'broke' ? Math.min(ans, S.b) : S.ask === 'spot' ? -1 : S.ask ? true : undefined); const w = A.state().wait; if (w && w.acts.length && w.acts[0][0] === 'Go on') w.acts[0][1](); } return 'not found'; }"""
SONG = dict(title='Eight odd bars', bpm=[54, 90], key='G', style='hendrix', why='A long one, made up for the test.', bars=[[20, 'G @17:D', '@0 E3:1 2; @2 E3:1 2; @4 E5:3 1; @5 /E7:3 1; @6 A5:1 2; @8 D7:1 1; @9 /D9:3 1; @10 B7:1 .5; @10.5 ^B10:4 .5; @11 ^B7:1 1; @12 G7:1 2; @14 D7:1 1; @15 A10:4 1; @16 D7:1 1; @17 D7:1+G7:1+B7:1 3'], [16, 'C', '1 E3:1 1; 1e /E5:3 1; 1& A3:1 2; 2 D5:1+G5:1 2; 2& D5:1+G5:1 1; 2a D7:3+G5:1 1; 3 D5:1+G5:1 1; 3e A8:4 1; 3& D5:1+G5:1 2; 4 E6:2 1; 4e E8:4 1; 4& D5:1+G5:1 2'], [16, 'G', '1 E3:1 2; 1& D5:3+G0+B3:2+e3:2 2; 2 A3:1 1; 2e ^A5:3 1; 2& D3:1+G3:1 1; 2a D3:1+G3:1 1; 3 A5:1 1; 3e ^A7:3 1; 3& D5:1+G5:1 4']] + [[16, c, t] for c, t in (('F C', '1 E1:1 2; 1& G2:2+B1:1 2; 2 G2:2+B1:1 4; 3 A3:1 2; 3& D5:3+G5:3 6'),) for c in ('F', 'Bb 3:F', 'Em7 2:A 4:D9', 'C', 'Gsus4 3:G')])
def link():
    return subprocess.run(['node', '-e', "console.log(require('./tools/link.cjs')(JSON.parse(process.argv[1])))", json.dumps(SONG)], capture_output=True, text=True, cwd=HERE.parent, check=True).stdout.strip()
def shoot(job):
    spec, part = job; name, size = spec.split('='); size, _, sc = size.partition('@'); w, h = map(int, size.split('x')); logs = []; over = []
    with sync_playwright() as p:
        b = p.webkit.launch(); c = b.new_context(viewport=dict(width=w, height=h), device_scale_factor=float(sc or 1), has_touch=True); pg = c.new_page()
        pg.on('console', lambda m: logs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: logs.append('PAGE ERROR ' + str(e)))
        def snap(k):
            pg.screenshot(path=str(OUT / f'{name}-{k}.png')); o = pg.evaluate("[document.documentElement.scrollWidth - innerWidth, ['play', 'tuner'].every(id => document.getElementById(id).hidden) ? 0 : document.documentElement.scrollHeight - innerHeight]")
            if o[0] > 0 or o[1] > 0: over.append(f'{k} too big by {o}')
            cut = pg.evaluate("[...document.querySelectorAll('button, h1, h2, #coach, #ask p, .n, .l')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => (e.id || e.className || e.tagName) + ': ' + e.textContent.slice(0, 30))")
            if cut: over.append(f'{k} cuts off {cut[:3]}')
        def play(k, want, ans=-1, wait=5200):
            t = pg.evaluate(GOTO, [k, want, ans]); t != 'not found' or logs.append('no ' + want); pg.locator('#card button', has_text='Play').or_(pg.locator('#card button', has_text='Just play')).first.click(); pg.wait_for_timeout(wait); return t
        def yours(m): pg.evaluate("n => { RC.app.st.days.length = n; if (!document.getElementById('play').hidden) document.getElementById('close').click(); }", 24 if m in ('rhythm', 'solo', 'hum') else 22); play(4, f"S.yours === '{m}'", -1, 5600); snap('yours-' + m)
        def enough(): pg.evaluate("RC.app.state().run.set.loops = 0"); pg.wait_for_timeout(500)
        pg.goto(site()[1]); pg.wait_for_timeout(600)
        if part == 0:
            snap('home0'); pg.evaluate(LATER); pg.wait_for_timeout(250); snap('home'); pg.click('#toTune'); pg.wait_for_timeout(300); snap('tuner0'); pg.evaluate("() => { const L = RC.app.tuner.L; L.done = [true, true, true, false, false, false]; L.s = 3; L.pick = -1; L.cents = -23; L.heard = 1e9; }"); pg.wait_for_timeout(500); snap('tuner'); pg.click('#tuned')
            pg.evaluate('RC.app.begin(1)'); pg.wait_for_timeout(300); snap('card'); play(1, 'S.cover'); snap('memory'); pg.click('.bar[data-bar="1"]'); pg.wait_for_timeout(300); snap('peek'); enough(); snap('enough'); pg.evaluate('RC.app.state().run.set.rounds = 2'); pg.click('#next'); pg.wait_for_timeout(300); snap('askbar')
        elif part == 1:
            pg.evaluate(LATER); [yours(m) for m in ('rhythm', 'solo', 'three')]; pg.evaluate("document.getElementById('close').click()"); pg.click('#toHeard'); pg.wait_for_timeout(200); snap('progress'); pg.click('#spots li:first-child button'); pg.wait_for_timeout(200); snap('drill'); pg.click('#close'); pg.click('#fromHeard'); pg.click('#toRiffs'); pg.wait_for_timeout(200); snap('riffs')
        elif part == 2:
            pg.evaluate(LATER); play(3, "S.ask === 'broke'", 2); snap('names'); play(3, "S.ask === 'five'", 2); snap('change'); play(3, "S.a === 2 && S.b === 2", 2); snap('spot'); play(3, "S.ask === 'clean'", -1, 7000); snap('chords'); [yours(m) for m in ('hum', 'answer')]; pg.evaluate("document.getElementById('close').click()"); pg.click('#toRiffs')
        else:
            pg.evaluate(LATER); play(5, 'S.take'); snap('take'); pg.evaluate('RC.app.state().run.set.rounds = 1'); pg.click('#next'); pg.wait_for_timeout(300); snap('asktake'); pg.click('#ask .pri'); pg.wait_for_timeout(300); snap('done')
            pg.evaluate("document.getElementById('close').click()"); pg.evaluate('h => { location.hash = h; }', link()); pg.wait_for_timeout(400); snap('song'); pg.click('#pp'); pg.wait_for_timeout(5400); snap('song-on'); pg.click('#close'); pg.wait_for_timeout(200); snap('home-song'); play(2, "S.id.startsWith('own-') && S.a === 0 && S.b === 3 && !S.hear"); snap('song-part')
        b.close()
    return f'{name} {part}: ' + ('; '.join(over + logs) if over or logs else 'fits, no errors')
if __name__ == '__main__':
    jobs = [(a, k) for a in sys.argv[1:] for k in (0, 1, 2, 3)]
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(shoot, jobs): print(r, flush=True)
