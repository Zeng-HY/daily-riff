"""Clicks through the app in Chrome with real audio running, the way a player would. usage: flow.py [test names]"""
import json, sys, time, threading, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; SHOTS = HERE / 'out/shots'; SHOTS.mkdir(parents=True, exist_ok=True); sys.path.insert(0, str(HERE.parent)); import serve
def site():
    """the real home server, with a progress file of its own"""
    s = serve.make('127.0.0.1', 0, Path(tempfile.mkdtemp()) / 'progress.json'); threading.Thread(target=s.serve_forever, daemon=True).start(); return s, f'http://127.0.0.1:{s.server_port}/'
# hears everything that goes to the loudspeaker
EARS = """const f = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...r) { const c = this.context; if (d instanceof AudioDestinationNode && !(c instanceof OfflineAudioContext)) { if (!c.ear) { c.ear = c.createAnalyser(); c.ear.fftSize = 8192; window.meter = () => { const d = new Float32Array(8192); c.ear.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x * x; return Math.sqrt(s / 8192); }; } f.call(this, c.ear); } return f.call(this, d, ...r); }; window.meter = () => 0;"""
WATCH = "() => { const P = RC.app.P, c = P.ctx; window.lead = []; const f = P.rig.item.bind(P.rig); P.rig.item = (x, at) => { lead.push(at(x.t) - c.currentTime); return f(x, at); }; }"
# the same day, but every set once through and far too fast
HURRY = "() => { const real = RC.day; RC.day = function* (...a) { const it = real(...a); let r = it.next(); while (!r.done) { r.value.loops = r.value.turns ? 2 : 1; r.value.bpm = 380; r = it.next(yield r.value); } }; }"
KNOWS = """o => { const st = RC.app.st, L = (known, o) => Object.assign({ known, run: [], spot: -1 }, o); st.seen = true; st.now = ['c1', 'r1']; st.log = { c1: L(2, o.c1), r1: L(2, o.r1) }; st.bpm = { c1: 92, r1: 108 }; st.days = o.days || ['2026-01-01', '2026-01-02']; RC.app.home(); }"""
S = lambda pg: pg.evaluate("""(() => { const s = RC.app.state(), S = s.run && s.run.set, w = s.wait; return { round: S && S.round, id: S && S.id, title: S && S.title, cover: !!(S && S.cover), take: !!(S && S.take), yours: S && S.yours, on: s.on, ask: w && w.ask, card: w && !w.ask ? w.title : null, note: w && w.note, piece: s.piece, seen: s.seen, bpm: RC.app.P.bpm, a: RC.app.P.a, z: RC.app.P.b, loops: RC.app.P.loops, guide: RC.app.P.guideOn, hearing: s.hearing }; })()""")
SKIP = """want => { const A = RC.app, fits = new Function('S', 'return ' + want); for (let i = 0; i < 80; i++) { const S = A.state().run && A.state().run.set; if (!S) return 'end'; if (fits(S)) return S.title; A.step(S.ask === 'broke' || S.ask === 'spot' ? -1 : S.ask ? true : undefined); const w = A.state().wait; if (w && w.acts.length && w.acts[0][0] === 'Go on') w.acts[0][1](); } return 'none'; }"""
def run(name, fn, args=()):
    out = []; ok = lambda what, cond, more='': out.append(('ok   ' if cond else 'FAIL ') + f'{name}: {what} {more}'); t = time.time()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=user-gesture-required', '--mute-audio', *args]); c = b.new_context(viewport=dict(width=1180, height=820), has_touch=True); pg = c.new_page(); pg.add_init_script(EARS)
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.goto(site()[1]); pg.wait_for_timeout(300); fn(pg, ok, c); ok('no script errors', not errs, '; '.join(errs)[:300]); b.close()
    except Exception as e: out.append(f'FAIL {name}: stopped at {str(e)[:500]}')
    return out + [f'     {name}: {time.time()-t:.0f}s']
def heard(pg, n=15):
    pg.wait_for_function("() => { const w = RC.app.P.where(); return w && w.round >= 0 && w.step > .5 }", timeout=12000); top = 0
    for _ in range(n): top = max(top, pg.evaluate('meter()')); pg.wait_for_timeout(80)
    return top
bar = lambda pg, i: pg.locator(f'.bar[data-bar="{i}"]').click(position=dict(x=200, y=60))

def first_day(pg, ok, ctx):
    pg.evaluate(HURRY); ok('starts with day 1', pg.inner_text('#when') == 'Day 1' and pg.inner_text('#what') == 'Learn it' and pg.locator('#set li').count() == 5, pg.inner_text('#what'))
    pg.click('#go'); ok('first run explains the neck', 'read the neck' in S(pg)['card']); pg.click('#card button'); pg.evaluate(WATCH); path = []; loud = 0; asked = []
    for _ in range(900):
        s = S(pg)
        if s['on']:
            loud = max(loud, pg.evaluate('meter()')); k = (s['round'], s['id'], s['title'])
            if k not in path: path.append(k)
        elif s['ask'] in ('five', 'clean'): asked.append(s['ask']); pg.click('#ask button:has-text("Yes")')
        elif s['ask'] == 'spot': asked.append('spot'); bar(pg, 1)
        elif s['card'] == 'Done for today': break
        elif s['card']: pg.locator('#card button:has-text("Play"), #card button:has-text("Just play"), #card button:has-text("Go on")').first.click()
        pg.wait_for_timeout(50)
    lead = pg.evaluate('lead'); rounds = [p[0] for p in path]; ok('all five rounds, in order', sorted(set(rounds)) == [0, 1, 2, 3, 4] and rounds == sorted(rounds), str([p[2] for p in path])); ok('sound comes out', loud > .03, f'level {loud:.3f}'); ok('notes are sent early enough', min(lead) >= -.001 and len(lead) > 200, f'{len(lead)} sounds, tightest {min(lead)*1000:.0f} ms ahead')
    log = pg.evaluate('RC.app.st.log'); ok('both riffs are learned', log['c1']['known'] == 2 and log['r1']['known'] == 2); ok('the weak bar is remembered', asked[-1] == 'spot' and log['r1']['spot'] == 1, S(pg)['note'])
    pg.click('#card button'); ok('the day counts', 'Day 1 is done' in pg.inner_text('#when') and 'Loud Neighbour: bar 2' in pg.inner_text('#set'), pg.inner_text('#when')); pg.reload(); pg.wait_for_timeout(300); ok('still there after a reload', 'Day 1 is done' in pg.inner_text('#when') and pg.inner_text('#what') == 'Clean it up', pg.inner_text('#what')); pg.screenshot(path=str(SHOTS / 'after.png'))

def memory(pg, ok, ctx):
    pg.evaluate(HURRY); pg.evaluate(KNOWS, dict(c1=dict(run=['2026-01-01', '2026-01-02']))); ok('three dots show the clean days', pg.locator('#hand li:first-child .tri .on').count() == 2); pg.click('#go'); s = S(pg); ok('starts from memory', s['card'] == 'From memory' and s['cover'] and s['id'] == 'c1', str(s['card'])); pg.click('#card button'); pg.wait_for_timeout(150)
    shown = lambda: pg.evaluate("[...document.querySelectorAll('#tab .ev')].filter(e => getComputedStyle(e).visibility === 'visible').length"); ok('no numbers to look at, and the app’s guitar is off', shown() == 0 and not S(pg)['guide']); pg.wait_for_function("RC.app.state().wait && RC.app.state().wait.ask"); ok('afterwards the tab is open again', shown() > 5)
    pg.click('#ask button:has-text("Nowhere")'); s = S(pg); ok('third clean day: it is yours', s['card'] == 'One flat finger, two strings is yours' and 'on your feet' in s['note'], f"{s['card']} / {s['note']}"); pg.screenshot(path=str(SHOTS / 'yours.png')); pg.click('#card button')
    s = S(pg); ok('then the other one', s['id'] == 'r1' and s['cover']); pg.click('#card button'); pg.wait_for_timeout(100); bar(pg, 1); ok('stuck: a tap shows that bar only', S(pg)['seen'] == [1] and 0 < shown() < 14, f'{shown()} numbers'); pg.wait_for_function("RC.app.state().wait && RC.app.state().wait.ask"); ok('that bar is marked as the likely one', pg.locator('.bar.guess').get_attribute('data-bar') == '1'); bar(pg, 1)
    s = S(pg); ok('the broken bar is today’s work', s['id'] == 'r1' and s['round'] == 1 and s['title'] == 'Bar 2' or s['id'] == 'c3', str(s)); st = pg.evaluate('RC.app.st'); ok('the next step takes the free place', st['now'][0] == 'c3' and st['log']['r1']['spot'] == 1 and st['log']['r1']['run'] == []); t = pg.evaluate(SKIP, "S.id === 'r1' && S.ask === 'five'"); s = S(pg); ok('five in a row, on that bar', (s['a'], s['z']) == (1, 1), t); pg.click('#close')
    ok('one dot on the neck is filled', pg.locator('.dot.done').count() == 1 and pg.locator('.dot.next').count() == 2); ok('leaving that early does not count as a day', 'Day 3' == pg.inner_text('#when'), pg.inner_text('#when'))
    # nobody answers
    pg.evaluate(KNOWS, dict(c1=dict(run=['2026-01-01', '2026-01-02']))); pg.click('#go'); pg.click('#card button'); pg.wait_for_function("RC.app.state().wait && RC.app.state().wait.ask"); pg.evaluate("RC.app.state().wait.left = .05"); pg.wait_for_timeout(300); L = pg.evaluate("RC.app.st.log.c1"); ok('no answer: nothing is counted, nothing is lost', len(L['run']) == 2 and not L.get('passed') and S(pg)['id'] == 'r1', str(L))

def take(pg, ok, ctx):
    pg.evaluate(KNOWS, {}); pg.click('#go'); pg.evaluate("RC.app.state().run.set.loops = 1"); t = pg.evaluate(SKIP, 'S.take'); s = S(pg); ok('the last minute is one take', t != 'none' and s['round'] == 4); ok('asks first, and waits for the answer', pg.locator('#card button').count() == 2 and pg.evaluate('RC.app.state().wait.secs') == 0, pg.inner_text('#card')); pg.evaluate("RC.app.state().run.set.loops = 1; RC.app.P.loops = 1")
    pg.click('#card button:has-text("Record it")'); pg.wait_for_function('RC.app.P.on', timeout=8000); ok('says it is recording', 'recording' in pg.inner_text('#pSet'), pg.inner_text('#pSet')); pg.wait_for_function("RC.app.state().wait && RC.app.state().wait.ask", timeout=30000); ok('the microphone is let go', pg.evaluate('!RC.app.take.mic')); ok('both versions can be heard', pg.locator('#ask [data-hear]').count() == 2); pg.screenshot(path=str(SHOTS / 'compare.png'))
    pg.click('#ask [data-hear=mine]'); lv = heard(pg, 40); ok('my take plays, with the tab running along', lv > .01 and S(pg)['hearing'] == 'mine', f'level {lv:.3f}'); app = pg.evaluate("[RC.app.P.rig.guide.gain.value, RC.app.P.rig.band.gain.value]"); ok('and only my take', max(app) < .01, str(app)); pg.click('#ask [data-hear=app]'); lv = heard(pg); ok('the app’s version plays', lv > .02 and S(pg)['hearing'] == 'app', f'level {lv:.3f}'); pg.click('#ask [data-hear=app]'); pg.wait_for_timeout(700); ok('a second tap stops it', not S(pg)['on'] and pg.evaluate('meter()') < .004)
    pg.click('#ask button:has-text("None")'); ok('then the day is done', S(pg)['card'] == 'Done for today'); pg.click('#card button'); ok('counted', 'is done' in pg.inner_text('#when')); ok('the choice is remembered', pg.evaluate('RC.app.st.mic') is True)

def refused(pg, ok, ctx):
    pg.evaluate(KNOWS, {}); pg.click('#go'); pg.evaluate(SKIP, 'S.take'); pg.evaluate("RC.app.state().run.set.loops = 1; RC.app.P.loops = 1"); pg.click('#card button:has-text("Record it")'); pg.wait_for_function('RC.app.P.on', timeout=9000); ok('no microphone: it plays anyway and says so', 'No microphone' in pg.inner_text('#pSet'), pg.inner_text('#pSet')); pg.wait_for_function("RC.app.state().wait && RC.app.state().wait.ask", timeout=30000); ok('only the app’s version is offered', pg.locator('#ask [data-hear]').count() == 1); pg.click('#ask button:has-text("None")'); ok('and the day still ends', S(pg)['card'] == 'Done for today')

def player(pg, ok, ctx):
    pg.click('#toRiffs'); pg.click('.open:has-text("Rooftop Pool")'); pg.click('#pp'); pg.wait_for_timeout(3600); s = S(pg); ok('free play runs', s['on'] and s['piece'] == 'r5'); a = pg.evaluate('RC.app.P.where()')
    for _ in range(4): pg.click('#faster')
    b = pg.evaluate('RC.app.P.where()'); ok('speed changes without a jump', S(pg)['bpm'] == s['bpm'] + 8 and 0 <= (b['step'] - a['step']) % 64 < 8, f"{s['bpm']} to {S(pg)['bpm']}, moved {(b['step']-a['step'])%64:.1f} steps")
    pg.click('#guide'); pg.wait_for_timeout(700); quiet = pg.evaluate('meter()'); pg.click('#band'); pg.wait_for_timeout(900); band = max(pg.evaluate('meter()') for _ in range(5)); ok('guitar off, band on', quiet < .05 and band > .02, f'{quiet:.3f} then {band:.3f}'); pg.click('#guide')
    bar(pg, 1); s = S(pg); ok('tap a bar to loop it', (s['a'], s['z']) == (1, 1) and s['on']); bar(pg, 2); s = S(pg); ok('tap the next bar to add it', (s['a'], s['z']) == (1, 2))
    bar(pg, 0); bar(pg, 0); s = S(pg); ok('tap again for the whole riff', (s['a'], s['z']) == (0, 3)); pg.click('#pp'); pg.wait_for_timeout(1500); ok('pause is silent', not S(pg)['on'] and pg.evaluate('meter()') < .004, f"{pg.evaluate('meter()'):.4f}")
    box = pg.locator('#neck').bounding_box(); pg.mouse.click(box['x'] + box['width'] * .5, box['y'] + box['height'] * .5); pg.wait_for_timeout(200); ok('tapping the neck sounds a note', pg.evaluate('meter()') > .02, f"{pg.evaluate('meter()'):.3f}"); pg.keyboard.press('Space'); ok('space bar plays', S(pg)['on'])
    pg.click('#daily'); ok('it can be made the daily riff', pg.evaluate('RC.app.st.now[1]') == 'r5' and not pg.locator('#daily').is_visible()); pg.keyboard.press('Escape'); ok('back returns to the list', pg.locator('#riffs').is_visible() and not S(pg)['on']); pg.click('#fromRiffs'); ok('and it is on the first page', 'Rooftop Pool' in pg.inner_text('#hand'))
    ms = pg.evaluate("""() => { RC.app.free('c7'); const n = new RC.Neck(document.getElementById('neck'), {left:62,right:22}); const p = RC.pieces.c7, tl = RC.timeline(p,0,3); n.range(p.lo,p.hi,16); n.show(tl); n.draw({step:0,round:0},.2); const t = performance.now(); for (let i=0;i<300;i++) n.draw({step:i*.2%64, round:0}, .2); return (performance.now()-t)/300; }"""); ok('drawing is light', ms < 4, f'{ms:.2f} ms a frame')

def own(pg, ok, ctx):
    pg.click('#toRiffs'); pg.set_input_files('#file', str(HERE / 'out/sample.gp')); pg.wait_for_selector('#more:not([hidden])'); ok('file is read', pg.input_value('#name') == 'Ghost strums', pg.input_value('#name')); pg.screenshot(path=str(SHOTS / 'import.png')); pg.click('#add .pri'); pg.wait_for_timeout(200)
    s = S(pg); ok('opens in the player', s['piece'].startswith('own-')); pg.click('#pp'); lv = heard(pg); pg.screenshot(path=str(SHOTS / 'own.png')); ok('and plays, with sound', S(pg)['on'] and lv > .03, f'level {lv:.3f}'); pg.click('#close'); pg.click('#fromRiffs'); ok('becomes the second riff of the day', 'Ghost strums' in pg.inner_text('#hand') and pg.locator('.row:has-text("Yours")').count() == 1, pg.inner_text('#hand').replace('\n', ' / ')[:160]); pg.screenshot(path=str(SHOTS / 'home-own.png'))
    pg.click('#toRiffs'); pg.fill('#text', 'no tab here'); pg.click('#add .pri'); ok('explains a bad paste', 'find a tab' in pg.inner_text('#msg'), pg.inner_text('#msg')); tab = '\n'.join(['e|-----------------|', 'B|-----3--5--3-----|', 'G|--4--------------|', 'D|--5-----------5--|', 'A|-----------------|', 'E|--3--------------|']); pg.fill('#text', tab); pg.fill('#name', 'Pasted'); pg.click('#add .pri'); pg.wait_for_timeout(200); ok('pasted tab works', pg.inner_text('#pName') == 'Pasted'); pg.click('#pp'); lv = heard(pg); ok('and sounds', lv > .03, f'level {lv:.3f}'); pg.click('#close'); pg.click('#fromRiffs')
    pg.evaluate("RC.app.st.seen = true"); pg.evaluate(HURRY); pg.click('#go'); t = pg.evaluate(SKIP, "S.yours && S.id.startsWith('own-')"); ok('a song with no chords can be played with too', t not in ('none',), t); pg.click('#close')
    pg.reload(); pg.wait_for_timeout(300); pg.click('#toRiffs'); ok('kept after reload', pg.locator('.rm').count() == 2); pg.locator('.rm').first.click(); ok('remove asks first', pg.locator('.rm').count() == 2); pg.locator('.rm').first.click(); ok('then removes', pg.locator('.rm').count() == 1)

def edges(pg, ok, ctx):
    pg.evaluate("RC.app.st.seen = true"); n = []
    for m in (5, 15, 25): pg.click(f'#mins button[value="{m}"]'); n.append(pg.locator('#set li').count())
    ok('length changes the list', n == [3, 5, 6], str(n)); pg.click('#mins button[value="15"]'); pg.click('#go'); s = S(pg); ok('card waits', not s['on'] and s['card'] == 'Listen', str(s['card'])); pg.click('#pp'); left = pg.evaluate('RC.app.state().wait.left'); pg.wait_for_timeout(700); ok('pause freezes the card', abs(pg.evaluate('RC.app.state().wait.left') - left) < .05); pg.click('#pp'); pg.evaluate('RC.app.state().wait.left = .1'); pg.wait_for_timeout(500); ok('left alone, it starts by itself', S(pg)['on']); pg.click('#next'); ok('next goes on', S(pg)['id'] == 'r1'); pg.click('#close'); ok('leaving early does not count', pg.inner_text('#when') == 'Day 1')
    pg.click('#tune button[value="-1"]'); pg.click('#hand li:first-child button'); pg.click('#pp'); pg.wait_for_timeout(200); ok('E flat lowers the sound', pg.evaluate('RC.app.P.rig.tune') == -1); pg.click('#close')
    pg.evaluate("() => { const st = RC.app.st; [...RC.castles, ...RC.riffs].forEach((id, i) => { st.log[id] = { known: 9, run: [], spot: -1, passed: '2026-01-' + String(i + 10), due: '2027-06-01', gap: 0, last: '2026-02-' + String(i + 10) }; st.bpm[id] = RC.pieces[id].bpm[1]; }); RC.app.home(); }"); ok('everything passed: two riffs still in hand', pg.locator('#hand li').count() == 2 and pg.inner_text('#what') == 'Own it' and pg.locator('.dot.done').count() == 19, pg.inner_text('#what')); pg.screenshot(path=str(SHOTS / 'end.png'))
    pg.click('#go'); ok('and the day still works', S(pg)['card'] == 'From memory'); t = pg.evaluate(SKIP, 'S.take'); ok('through to the last take', t != 'none'); pg.click('#close'); pg.click('#toRiffs'); pg.click('button:has-text("Play my set")'); s = S(pg); ok('the set plays from memory', s['cover'] and s['round'] == 0); pg.click('#card button'); pg.wait_for_timeout(300); ok('and runs', S(pg)['on']); pg.click('#next'); ok('one after the other', S(pg)['id'] != s['id']); pg.click('#close'); ok('back to the list', pg.locator('#riffs').is_visible())
    pg.evaluate("localStorage['daily-riff'] = JSON.stringify({ v: 1, done: { '0.0': 'x' }, bpm: { c1: 61, r5: 80 }, level: 2, mins: 20, tune: -1, mine: [], main: 'r5', chunk: {}, round: 1, seen: true, at: Date.now() + 9e6 })"); pg.reload(); pg.wait_for_timeout(300); ok('progress from the old plan is kept', '61 of 92' in pg.inner_text('#hand') and 'Rooftop Pool' in pg.inner_text('#hand') and pg.get_attribute('#mins button[value="25"]', 'aria-checked') == 'true', pg.inner_text('#hand').replace('\n', ' / '))
MIC = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']
tests = dict(first_day=(first_day,), memory=(memory,), take=(take, MIC), refused=(refused,), player=(player,), own=(own,), edges=(edges,)); names = sys.argv[1:] or list(tests); bad = 0
with ThreadPoolExecutor(5) as ex:
    for lines in ex.map(lambda n: run(n, *tests[n]), names): print('\n'.join(lines)); bad += sum(l.startswith('FAIL') for l in lines)
print('ALL GOOD' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
