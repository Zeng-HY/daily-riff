"""Screenshots in Safari's engine. usage: shots.py name=WxH[@scale] ... ; shoots every kind of screen"""
import sys, threading, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; OUT = HERE / 'out' / 'shots'; OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(HERE.parent)); import serve
def site():
    """the real home server, with a progress file of its own"""
    s = serve.make('127.0.0.1', 0, Path(tempfile.mkdtemp()) / 'progress.json'); threading.Thread(target=s.serve_forever, daemon=True).start(); return s, f'http://127.0.0.1:{s.server_port}/'
# someone a few weeks in
LATER = """() => { const RC = globalThis.RC, st = RC.app.st, L = (known, o) => Object.assign({ known, run: [], spot: -1 }, o); st.seen = true; st.days = Array.from({ length: 23 }, (_, i) => RC.after('2026-11-28', i));
  st.log = { c1: L(2, { passed: '2026-12-08', due: '2026-12-20', gap: 1 }), c3: L(2, { passed: '2026-12-17', due: '2026-12-20', gap: 0 }), r1: L(2, { passed: '2026-12-12', due: '2026-12-30', gap: 1 }), c2: L(2, { run: ['2026-12-19', '2026-12-20'], last: '2026-12-20' }), r2: L(4, { spot: 2, last: '2026-12-20' }) };
  st.bpm = { c1: 92, c3: 88, r1: 108, c2: 84, r2: 86 }; st.now = ['c2', 'r2']; RC.app.home(); }"""
# answers its way to the first set that fits
GOTO = """([want, ans]) => { const A = RC.app; if (!A.state().run) A.begin(); const fits = new Function('S', 'return ' + want); for (let i = 0; i < 60; i++) { const S = A.state().run.set; if (!S) return 'end'; if (fits(S)) { const card = [...document.querySelectorAll('#card button')].find(b => /Play|Go on/.test(b.textContent)); return S.title; } A.step(S.ask === 'broke' ? Math.min(ans, S.b) : S.ask === 'spot' ? -1 : S.ask ? true : undefined); if (A.state().wait && A.state().wait.acts.length && A.state().wait.acts[0][0] === 'Go on') A.state().wait.acts[0][1](); } return 'not found'; }"""
def shoot(job):
    spec, part = job; name, size = spec.split('='); size, _, sc = size.partition('@'); w, h = map(int, size.split('x')); logs = []
    with sync_playwright() as p:
        b = p.webkit.launch(); c = b.new_context(viewport=dict(width=w, height=h), device_scale_factor=float(sc or 1), has_touch=True); pg = c.new_page()
        pg.on('console', lambda m: logs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: logs.append('PAGE ERROR ' + str(e)))
        over = []
        def snap(k):
            pg.screenshot(path=str(OUT / f'{name}-{k}.png')); o = pg.evaluate("[document.documentElement.scrollWidth - innerWidth, document.getElementById('play').hidden ? 0 : document.documentElement.scrollHeight - innerHeight]")
            if o[0] > 0 or o[1] > 0: over.append(f'{k} too big by {o}')
        def play(want, ans=-1, wait=5200):
            t = pg.evaluate(GOTO, [want, ans]); pg.locator('#card button', has_text='Play').or_(pg.locator('#card button', has_text='Just play')).first.click(); pg.wait_for_timeout(wait); return t
        def go(m):
            pg.evaluate("RC.app.st.days.length = %d; document.getElementById('close').click()" % (24 if m in ('rhythm', 'answer', 'hum') else 22)); t = play(f"S.yours === '{m}'", -1, 5600); snap('yours-' + m) if t != 'not found' else logs.append('no ' + m)
        pg.goto(site()[1]); pg.wait_for_timeout(600)
        if part == 0:
            snap('home0'); pg.evaluate(LATER); pg.wait_for_timeout(250); snap('home'); pg.evaluate("RC.app.begin()"); pg.wait_for_timeout(300); snap('card')
            play("S.cover"); snap('memory'); pg.click('.bar[data-bar="1"]'); pg.wait_for_timeout(300); snap('peek'); pg.click('#next'); pg.wait_for_timeout(300); snap('askbar')
            pg.evaluate("RC.app.answer(1)"); play("S.ask === 'five'", 2); snap('spot'); pg.click('#next'); pg.wait_for_timeout(200); snap('askyes')
        elif part == 1:
            pg.evaluate(LATER); [go(m) for m in ('rhythm', 'fill', 'answer')]; pg.evaluate("document.getElementById('close').click()"); pg.click('#toRiffs'); pg.wait_for_timeout(200); snap('riffs')
        else:
            pg.evaluate(LATER); [go(m) for m in ('hum', 'ending')]; play("S.take"); snap('take'); pg.click('#next'); pg.wait_for_timeout(300); snap('asktake'); pg.click('#ask .pri'); pg.wait_for_timeout(300); snap('done')
            pg.evaluate("document.getElementById('close').click(); RC.app.free('c7')"); pg.click('#pp'); pg.wait_for_timeout(7600); snap('free')
        b.close()
    return f'{name}: ' + ('; '.join(over + logs) if over or logs else 'fits, no errors')
if __name__ == '__main__':
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(shoot, [(a, k) for a in sys.argv[1:] for k in (0, 1, 2)]): print(r)
