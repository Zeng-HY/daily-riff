"""Screenshots in Safari's engine. usage: shots.py name=WxH[@scale] ... ; shoots home, card, playing, riffs"""
import sys, threading, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; OUT = HERE / 'out' / 'shots'; OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(HERE.parent)); import serve
def site():
    """the real home server, with a progress file of its own"""
    s = serve.make('127.0.0.1', 0, Path(tempfile.mkdtemp()) / 'progress.json'); threading.Thread(target=s.serve_forever, daemon=True).start(); return s, f'http://127.0.0.1:{s.server_port}/'
def shoot(spec):
    name, size = spec.split('='); size, _, sc = size.partition('@'); w, h = map(int, size.split('x')); logs = []
    with sync_playwright() as p:
        b = p.webkit.launch(); c = b.new_context(viewport=dict(width=w, height=h), device_scale_factor=float(sc or 1), has_touch=True); pg = c.new_page()
        pg.on('console', lambda m: logs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: logs.append('PAGE ERROR ' + str(e)))
        snap = lambda k: pg.screenshot(path=str(OUT / f'{name}-{k}.png'))
        pg.goto(site()[1]); pg.wait_for_timeout(500); snap('home'); over = pg.evaluate('[document.documentElement.scrollWidth-innerWidth, document.documentElement.scrollHeight-innerHeight]')
        pg.evaluate("RC.app.st.seen = true"); pg.click('#go'); pg.wait_for_timeout(300); snap('card')
        pg.evaluate("RC.app.free('c4')"); pg.click('#pp'); pg.wait_for_timeout(1500); snap('count'); pg.wait_for_timeout(4300); snap('play4')
        pg.evaluate("RC.app.free('c7')"); pg.click('#pp'); pg.wait_for_timeout(7800); snap('play7')
        pg.click('#close'); pg.click('#toRiffs'); pg.wait_for_timeout(200); snap('riffs'); b.close()
    return f'{name}: page wider by {over[0]}, taller by {over[1]}; ' + ('; '.join(logs) if logs else 'no errors')
with ThreadPoolExecutor(4) as ex:
    for r in ex.map(shoot, sys.argv[1:]): print(r)
