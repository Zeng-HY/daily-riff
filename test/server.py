"""The home server: is the square readable, is anything outside the app handed out, does progress outlive a wiped browser?"""
import json, re, sys, tempfile, threading, urllib.error, urllib.request, numpy as np, cv2
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; sys.path.insert(0, str(HERE.parent)); import serve
bad = 0
def ok(what, cond, more=''):
    global bad; bad += not cond; print('ok   ' if cond else 'FAIL ', what, more)
def ask(url, how='GET', body=None):
    try:
        r = urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(url, data=body, method=how), timeout=5); return r.status, r.read(), r.headers.get('Content-Type')
    except urllib.error.HTTPError as e: return e.code, b'', ''
def read(link):
    grid = np.full((37, 37), 255, np.uint8)
    for x, y in re.findall(r'M(\d+) (\d+)h1', serve.qr(link)): grid[int(y), int(x)] = 0
    return cv2.QRCodeDetector().detectAndDecode(cv2.resize(grid, None, fx=9, fy=9, interpolation=cv2.INTER_NEAREST))[0]
links = [f'http://{ip}:5150/' for ip in ('192.168.100.10', '10.0.0.7', '172.16.254.254', '192.168.1.2', '192.168.0.105', '192.168.31.88', '10.10.10.10', '192.168.255.255')]
got = [read(l) for l in links]; ok('the square reads back as the address', got == links, f'{sum(a == b for a, b in zip(got, links))} of {len(links)}')
ip = serve.address(); ok('finds the Wi-Fi address, not the VPN', ip.startswith(('192.168.', '10.', '172.')) and not ip.startswith('10.0.0.1'), ip)
book = Path(tempfile.mkdtemp()) / 'progress.json'; s = serve.make('127.0.0.1', 0, book, links[0]); threading.Thread(target=s.serve_forever, daemon=True).start(); U = f'http://127.0.0.1:{s.server_port}'
for p in ('/', '/index.html', '/vendor/alphaTab.min.js', '/icon-180.png', '/app.webmanifest'): c, b, k = ask(U + p); ok('hands out ' + p, c == 200 and len(b) > 100, f'{len(b)} bytes, {k}')
for p in ('/serve.py', '/../serve.py', '/%2e%2e/serve.py', '/..%5cserve.py', '/progress.json', '/vendor/', '/src/app.js', '/con', '/C:/Windows/win.ini'): c, b, k = ask(U + p); ok('refuses ' + p, c == 404 and not b, str(c))
P = U + '/progress'; good = json.dumps({'v': 2, 'log': {'c1': {'known': 1, 'run': [], 'spot': -1}}, 'at': 5}).encode()
ok('empty at first', ask(P)[1] == b'{}'); ok('refuses nonsense', ask(P, 'PUT', b'not json')[0] == 400 and ask(P, 'PUT', b'[1]')[0] == 400 and ask(P, 'PUT', b'{"a":1}')[0] == 400); ok('refuses saving elsewhere', ask(U + '/index.html', 'PUT', good)[0] == 404 and ask(P, 'POST', good)[0] == 501)
ok('nothing was written by those', not book.exists()); ok('saves progress', ask(P, 'PUT', good)[0] == 200 and json.loads(ask(P)[1]) == json.loads(good)); book.unlink()
try: serve.make('127.0.0.1', s.server_port, book); ok('a second copy notices the first', False)
except OSError: ok('a second copy notices the first', True)
with sync_playwright() as pw:                               # Safari's engine; a new context is a browser that has forgotten everything
    b = pw.webkit.launch(); errs = []
    def fresh():
        pg = b.new_context(viewport=dict(width=1180, height=746), has_touch=True).new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.goto(U); pg.wait_for_timeout(500); return pg
    a = fresh(); a.click('#mins button[value="5"]'); a.click('#toRiffs'); a.click('.open:has-text("Just the Two of Us")'); a.click('#daily'); a.wait_for_timeout(200); a.click('#close'); a.click('#fromRiffs')
    c = fresh(); ok('progress outlives a wiped browser', 'Just the Two of Us' in c.inner_text('#hand') and c.get_attribute('#mins button[value="5"]', 'aria-checked') == 'true')
    c.click('#mins button[value="25"]'); c.wait_for_timeout(200); a.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); a.wait_for_timeout(400); ok('the other device picks up the change', a.evaluate('RC.app.st.mins') == 25)
    ok('no script errors', not errs, '; '.join(errs)[:300]); errs.clear()
    pg = b.new_page(viewport=dict(width=1200, height=760)); pg.goto(U + '/connect'); pg.wait_for_timeout(400); shot = str(HERE / 'out/shots/connect.png'); pg.screenshot(path=shot); ok('the page on the PC shows a square a camera can read', cv2.QRCodeDetector().detectAndDecode(cv2.imread(shot))[0] == links[0])
    s.shutdown(); s.server_close(); a.click('#mins button[value="15"]'); a.wait_for_timeout(300); ok('works on when the PC goes off', a.get_attribute('#mins button[value="15"]', 'aria-checked') == 'true' and a.evaluate("JSON.parse(localStorage['daily-riff']).mins") == 15); b.close()
print('ALL GOOD' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
