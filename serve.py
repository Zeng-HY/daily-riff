"""Daily Riff on your home network: run this on the PC, open the address on the iPad.

Hands out only the files in dist/, and keeps a copy of your progress in progress.json."""
import functools, http.server, json, os, re, socket, subprocess, sys, threading, urllib.request, webbrowser
from pathlib import Path

HERE = Path(__file__).resolve().parent
DIST, BOOK, PORT, MOST = HERE / 'dist', HERE / 'progress.json', 5150, 4_000_000
LOCK = threading.Lock()


def files():
    return {'/'} | {'/' + f.relative_to(DIST).as_posix() for f in DIST.rglob('*') if f.is_file()}


class Page(http.server.SimpleHTTPRequestHandler):
    extensions_map = {'': 'application/octet-stream', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
                      '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.LICENSE': 'text/plain; charset=utf-8'}

    def __init__(self, *a, book, link, **k):
        self.book, self.link = book, link
        super().__init__(*a, directory=str(DIST), **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def reply(self, code, body=b'{}', kind='application/json'):
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == '/progress':
            with LOCK:
                body = self.book.read_bytes() if self.book.exists() else b'{}'
            return self.reply(200, body)
        if self.path == '/connect':
            return self.reply(200, connect_page(self.link).encode(), 'text/html; charset=utf-8')
        super().do_GET()

    def send_head(self):                                    # GET and HEAD both come through here
        if self.path.split('?')[0] not in files():
            return self.send_error(404)
        return super().send_head()

    def do_PUT(self):
        size = int(self.headers.get('Content-Length') or 0)
        if self.path != '/progress':
            return self.reply(404)
        if not 0 < size <= MOST:
            return self.reply(413)
        try:
            data = json.loads(self.rfile.read(size))
        except ValueError:
            data = None
        if not isinstance(data, dict) or not isinstance(data.get('log'), dict):
            return self.reply(400)
        with LOCK:                                          # write aside, then swap: a crash can't leave half a file
            aside = self.book.with_suffix('.tmp')
            aside.write_text(json.dumps(data), encoding='utf-8')
            os.replace(aside, self.book)
        self.reply(200)


class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = False                             # on Windows, reuse lets two programs share one port
    daemon_threads = True
    request_queue_size = 64                                 # ten browsers of a test may knock at the same moment

    def handle_error(self, request, address):
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):      # a sleeping tablet just hangs up
            super().handle_error(request, address)


def make(host, port, book, link=''):
    return Server((host, port), functools.partial(Page, book=Path(book), link=link))


def address():
    """The real network card's address. VPN and proxy adapters have addresses too, but the iPad can't reach those."""
    ask = ("Get-NetAdapter -Physical | Where-Object Status -eq 'Up' | Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue"
           " | Where-Object { $_.IPAddress -notlike '169.254.*' } | ForEach-Object IPAddress")
    try:
        found = subprocess.run(['powershell', '-NoProfile', '-Command', ask], capture_output=True, text=True, timeout=30).stdout.split()
    except (OSError, subprocess.TimeoutExpired):
        found = []
    if found:
        return found[0]
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.connect(('10.255.255.255', 1))                    # sends nothing, only asks Windows which way it would go
        return s.getsockname()[0]


def qr(text):
    """The address as a square the camera can read: QR version 3, medium error correction, up to 42 letters."""
    raw, n = text.encode(), 29
    if len(raw) > 42:
        raise ValueError('address too long')
    bits = '0100' + f'{len(raw):08b}' + ''.join(f'{b:08b}' for b in raw) + '0000'
    bits += '0' * (-len(bits) % 8)
    data = [int(bits[i:i + 8], 2) for i in range(0, len(bits), 8)]
    data += [(0xEC, 0x11)[i % 2] for i in range(44 - len(data))]

    def mul(a, b):
        z = 0
        for i in range(7, -1, -1):
            z = (z << 1) ^ ((z >> 7) * 0x11D) ^ ((b >> i & 1) * a)
        return z
    gen, root = [0] * 25 + [1], 1
    for _ in range(26):
        for j in range(26):
            gen[j] = mul(gen[j], root) ^ (gen[j + 1] if j < 25 else 0)
        root = mul(root, 2)
    rest = [0] * 26
    for b in data:
        k = b ^ rest[0]
        rest = [r ^ mul(g, k) for r, g in zip(rest[1:] + [0], gen)]
    stream = ''.join(f'{b:08b}' for b in data + rest)

    fixed = {}                                              # (x, y): dark or not
    for cx, cy in ((3, 3), (n - 4, 3), (3, n - 4)):
        for dx in range(-4, 5):
            for dy in range(-4, 5):
                if 0 <= cx + dx < n and 0 <= cy + dy < n:
                    fixed[cx + dx, cy + dy] = max(abs(dx), abs(dy)) not in (2, 4)
    for dx in range(-2, 3):
        for dy in range(-2, 3):
            fixed[22 + dx, 22 + dy] = max(abs(dx), abs(dy)) != 1
    for i in range(8, n - 8):
        fixed[i, 6] = fixed[6, i] = i % 2 == 0

    def notes(mask):                                        # which mask was used, written twice
        rem = mask
        for _ in range(10):
            rem = (rem << 1) ^ ((rem >> 9) * 0x537)
        v = (mask << 10 | rem) ^ 0x5412
        spots = [(8, i) for i in range(6)] + [(8, 7), (8, 8), (7, 8)] + [(14 - i, 8) for i in range(9, 15)]
        again = [(n - 1 - i, 8) for i in range(8)] + [(8, n - 15 + i) for i in range(8, 15)]
        return {p: bool(v >> i & 1) for s in (spots, again) for i, p in enumerate(s)} | {(8, n - 8): True}
    taken, free = set(fixed) | set(notes(0)), []
    for right in (28, 26, 24, 22, 20, 18, 16, 14, 12, 10, 8, 5, 3, 1):
        for v in range(n):
            y = n - 1 - v if (right + 1) & 2 == 0 else v
            free += [(x, y) for x in (right, right - 1) if (x, y) not in taken]
    flip = [lambda x, y: (x + y) % 2, lambda x, y: y % 2, lambda x, y: x % 3, lambda x, y: (x + y) % 3, lambda x, y: (x // 3 + y // 2) % 2,
            lambda x, y: x * y % 2 + x * y % 3, lambda x, y: (x * y % 2 + x * y % 3) % 2, lambda x, y: ((x + y) % 2 + x * y % 3) % 2]

    def draw(mask):
        dark = fixed | notes(mask)
        for i, p in enumerate(free):
            dark[p] = (i < len(stream) and stream[i] == '1') != (flip[mask](*p) == 0)
        return dark

    def clutter(d):                                         # long runs, solid blocks and imbalance are hard to read
        lines = [''.join('10'[not d[x, y]] for x in range(n)) for y in range(n)] + [''.join('10'[not d[x, y]] for y in range(n)) for x in range(n)]
        runs = sum(len(m) - 2 for s in lines for m in re.findall(r'0{5,}|1{5,}', s))
        blocks = sum(3 for x in range(n - 1) for y in range(n - 1) if d[x, y] == d[x + 1, y] == d[x, y + 1] == d[x + 1, y + 1])
        fake = sum(40 for s in lines for m in re.finditer(r'(?=00001011101|10111010000)', s))
        return runs + blocks + fake + abs(sum(d.values()) * 20 - n * n * 10) // (n * n) * 10
    dark = min(map(draw, range(8)), key=clutter)
    path = ''.join(f'M{x + 4} {y + 4}h1v1h-1z' for (x, y), on in sorted(dark.items()) if on)
    return f'<svg viewBox="0 0 {n + 8} {n + 8}" shape-rendering="crispEdges" role="img" aria-label="{text}"><path d="{path}"/></svg>'


def connect_page(link):
    look = re.search(r'<style>.*?</style>', (DIST / 'index.html').read_text('utf-8'), re.S).group()
    return f'''<!doctype html><html lang="en"><meta charset="utf-8"><title>Daily Riff on the iPad</title><meta name="viewport" content="width=device-width">{look}
<style>main {{ min-height: 100dvh; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 40px 64px; padding: 40px; }} main svg {{ width: min(360px, 80vw); }}
main path {{ fill: var(--dark); }} main div + div {{ max-width: 36em; }} h1 {{ font-size: 46px; }} ol {{ padding: 0 0 0 1.2em; margin: 18px 0; font-size: 21px; }} li + li {{ margin-top: 8px; }}</style>
<body data-style="hendrix"><main><div class="paper">{qr(link)}</div><div><h1>Open it on the iPad</h1>
<ol><li>Point the iPad’s camera at the square and tap the link. Typing <b>{link}</b> in Safari works too.</li><li>In Safari tap Share, then Add to Home Screen.</li></ol>
<p>The iPad needs the same Wi-Fi as this PC. If Windows asks about Python, allow private networks.</p></div></main>'''


def main():
    link, here = f'http://{address()}:{PORT}/', f'http://127.0.0.1:{PORT}/connect'
    try:
        server = make('0.0.0.0', PORT, BOOK, link)
    except OSError:
        try:                                                # already running: just show the page again
            running = b'Daily Riff' in urllib.request.build_opener(urllib.request.ProxyHandler({})).open(here, timeout=5).read()
        except OSError:
            running = False
        if running:
            webbrowser.open(here)
            return 0
        print(f'Another program is already using port {PORT}, so Daily Riff could not start.')
        return 1
    print(f'Daily Riff is on.\n\n  On the iPad, open  {link}\n\nKeep this window open while you play. Close it to stop.')
    threading.Timer(.5, webbrowser.open, [here]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == '__main__':
    sys.exit(main())
