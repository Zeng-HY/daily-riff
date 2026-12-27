"""As it would run from a secure web address: installs itself, opens without a connection, keeps the screen awake, remembers progress."""
import functools, http.server, ssl, subprocess, sys, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; bad = 0; T = Path(tempfile.mkdtemp())
def ok(what, cond, more=''):
    global bad; bad += not cond; print('ok   ' if cond else 'FAIL ', what, more)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webmanifest': 'application/manifest+json'}
    def log_message(self, *a): asked.append(self.path)
asked = []
subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', str(T / 'k.pem'), '-out', str(T / 'c.pem')], check=True, capture_output=True, env={**__import__('os').environ, 'MSYS_NO_PATHCONV': '1'})
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(HERE.parent / 'dist'))); c = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); c.load_cert_chain(T / 'c.pem', T / 'k.pem'); srv.socket = c.wrap_socket(srv.socket, server_side=True); threading.Thread(target=srv.serve_forever, daemon=True).start(); U = f'https://localhost:{srv.server_port}/'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--ignore-certificate-errors', '--mute-audio']); x = b.new_context(viewport=dict(width=1180, height=746), has_touch=True, ignore_https_errors=True); pg = x.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.add_init_script("window.locks = []; if (navigator.wakeLock) { const f = navigator.wakeLock.request.bind(navigator.wakeLock); navigator.wakeLock.request = k => { locks.push(k); return f(k); }; }")
    pg.goto(U); pg.evaluate('navigator.serviceWorker.ready.then(() => 1)'); STORED = "caches.keys().then(k => Promise.all(k.map(x => caches.open(x).then(c => c.keys()))).then(q => q.flat().map(r => new URL(r.url).pathname)))"; pg.wait_for_function(STORED + '.then(q => q.length >= 6)'); ok('stores itself and the recordings on the device', any(x.startswith('/sound-') for x in pg.evaluate(STORED)), str(pg.evaluate(STORED)))
    ok('never asks for the home server’s progress file', '/progress' not in asked)
    pg.click('#mins button[value="5"]'); pg.click('#go'); pg.click('#card button'); pg.wait_for_timeout(300); ok('asks to keep the screen on during a workout', pg.evaluate('locks') == ['screen'], str(pg.evaluate('locks')))
    srv.shutdown(); srv.server_close(); x.set_offline(True); pg.reload(); pg.wait_for_timeout(700); ok('opens with no connection', pg.inner_text('#what') == 'Learn it', pg.inner_text('#what')); ok('remembers the choice', pg.get_attribute('#mins button[value="5"]', 'aria-checked') == 'true')
    pg.click('#toRiffs'); pg.set_input_files('#file', str(HERE / 'out/sample.gp')); pg.wait_for_selector('#more:not([hidden])', timeout=8000); ok('reads a tab file with no connection', pg.input_value('#name') == 'Ghost strums'); pg.click('#add .pri'); pg.click('#pp'); pg.wait_for_function('RC.kit.sets && RC.kit.got.size > 5', timeout=12000); ok('the recorded guitar is there without a connection', True, str(pg.evaluate('RC.kit.got.size')) + ' takes'); pg.wait_for_function("() => { const w = RC.app.P.where(); return w && w.round >= 0 && w.step > 2 }", timeout=12000); ok('and plays it', pg.evaluate('RC.app.P.on')); ok('no script errors', not [e for e in errs if 'ERR_INTERNET_DISCONNECTED' not in e], '; '.join(errs)[:300]); b.close()
print('ALL GOOD' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
