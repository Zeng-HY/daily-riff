"""Clicks through the app in Chrome with real audio running, the way a player would."""
import sys, time, threading, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; sys.path.insert(0, str(HERE.parent)); import serve
def site():
    """the real home server, with a progress file of its own"""
    s = serve.make('127.0.0.1', 0, Path(tempfile.mkdtemp()) / 'progress.json'); threading.Thread(target=s.serve_forever, daemon=True).start(); return s, f'http://127.0.0.1:{s.server_port}/'
METER = """() => { const P = RC.app.P, c = P.ctx, a = c.createAnalyser(); a.fftSize = 8192; P.rig.out.connect(a); window.meter = () => { const d = new Float32Array(8192); a.getFloatTimeDomainData(d); let s = 0; for (const x of d) s += x*x; return Math.sqrt(s/8192); };
  window.lead = []; const f = P.rig.item.bind(P.rig); P.rig.item = (x, at) => { lead.push(at(x.t) - c.currentTime); return f(x, at); }; }"""
def run(name, fn):
    out = []; ok = lambda what, cond, more='': out.append(('ok   ' if cond else 'FAIL ') + f'{name}: {what} {more}')
    t = time.time()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=user-gesture-required', '--mute-audio']); c = b.new_context(viewport=dict(width=1180, height=820), has_touch=True); pg = c.new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.goto(site()[1]); pg.wait_for_timeout(300); fn(pg, ok, c); ok('no script errors', not errs, '; '.join(errs)[:300]); b.close()
    except Exception as e: out.append(f'FAIL {name}: stopped at {str(e)[:400]}')
    return out + [f'     {name}: {time.time()-t:.0f}s']
def heard(pg):
    pg.wait_for_function("() => { const w = RC.app.P.where(); return w && w.round >= 0 && w.step > .5 }", timeout=12000); top = 0
    for _ in range(15): top = max(top, pg.evaluate('meter()')); pg.wait_for_timeout(100)
    return top
S = lambda pg: pg.evaluate('(() => { const s = RC.app.state(); return { b: s.run && s.run.b, s: s.run && s.run.s, on: s.on, card: s.wait && s.wait.title, piece: s.piece, bpm: RC.app.P.bpm, a: RC.app.P.a, z: RC.app.P.b, loops: RC.app.P.loops }; })()')

def workout(pg, ok, ctx):
    pg.evaluate("""() => { const real = RC.build; RC.build = (...a) => { const p = real(...a); p.blocks.forEach(B => { B.sets = B.sets.slice(-2).map(s => ({ ...s, loops: 1, bpm: 190 })); }); return p; }; RC.app.home(true); }""")
    pg.click('#go'); ok('first run explains the neck', 'read the neck' in S(pg)['card']); pg.click('#card button'); pg.evaluate(METER); seen = []; feel = iter(['Easy', 'Struggled', 'Fine']); loud = 0; rated = []
    before = pg.evaluate("({c1: RC.workBpm(RC.pieces.c1, RC.app.st), r1: RC.workBpm(RC.pieces.r1, RC.app.st)})")
    for _ in range(400):
        s = S(pg)
        if s['on']:
            loud = max(loud, pg.evaluate('meter()'));
            if s['piece'] not in seen: seen.append(s['piece'])
        elif s['card'] == 'How did that feel?': f = next(feel, 'Fine'); rated.append((s['piece'], f)); pg.click(f'#card button:has-text("{f}")')
        elif s['card'] and s['card'].startswith('Next time: ') and pg.locator('#card button:has-text("Back to the plan")').count(): break
        elif s['card']: pg.click('#card button')
        pg.wait_for_timeout(90)
    after = pg.evaluate("({c1: RC.workBpm(RC.pieces.c1, RC.app.st), r1: RC.workBpm(RC.pieces.r1, RC.app.st)})"); lead = pg.evaluate('lead')
    ok('plays every block', seen == ['w1', 'c1', 'r1'], str(seen)); ok('sound comes out', loud > .03, f'level {loud:.3f}'); ok('notes are sent early enough', min(lead) >= -0.001 and len(lead) > 100, f'{len(lead)} sounds, tightest {min(lead)*1000:.0f} ms ahead')
    ok('ratings move the speed', after['c1'] > before['c1'] and after['r1'] < before['r1'], f'{rated} {before} -> {after}')
    ok('ends on the finish card', 'Next time' in (S(pg)['card'] or ''), S(pg)['card']); pg.click('#card button'); ok('day is ticked', pg.locator('.dot.done').count() == 1); pg.reload(); pg.wait_for_timeout(300)
    ok('still ticked after reload', pg.locator('.dot.done').count() == 1 and pg.inner_text('#what') == 'Clean it up', pg.inner_text('#what')); pg.screenshot(path=str(HERE / 'out/shots/after.png'))

def player(pg, ok, ctx):
    pg.click('#toRiffs'); pg.click('.open:has-text("Rooftop Pool")'); pg.click('#pp'); pg.evaluate(METER); pg.wait_for_timeout(3600); s = S(pg); ok('free play runs', s['on'] and s['piece'] == 'r5'); a = pg.evaluate('RC.app.P.where()')
    for _ in range(4): pg.click('#faster')
    b = pg.evaluate('RC.app.P.where()'); ok('speed changes without a jump', S(pg)['bpm'] == s['bpm'] + 8 and 0 <= (b['step'] - a['step']) % 64 < 8, f"{s['bpm']} to {S(pg)['bpm']}, moved {(b['step']-a['step'])%64:.1f} steps")
    pg.click('#guide'); pg.wait_for_timeout(500); quiet = pg.evaluate('meter()'); pg.click('#band'); pg.wait_for_timeout(900); band = max(pg.evaluate('meter()') for _ in range(5)); ok('guitar off, band on', quiet < .05 and band > .02, f'{quiet:.3f} then {band:.3f}'); pg.click('#guide')
    pg.locator('.bar[data-bar="1"]').click(position=dict(x=300, y=60)); s = S(pg); ok('tap a bar to loop it', (s['a'], s['z']) == (1, 1) and s['on']); pg.locator('.bar[data-bar="2"]').click(position=dict(x=300, y=60)); s = S(pg); ok('tap the next bar to add it', (s['a'], s['z']) == (1, 2))
    pg.locator('.bar[data-bar="0"]').click(position=dict(x=300, y=60)); pg.locator('.bar[data-bar="0"]').click(position=dict(x=300, y=60)); s = S(pg); ok('tap again for the whole riff', (s['a'], s['z']) == (0, 3)); pg.click('#pp'); pg.wait_for_timeout(1500); ok('pause is silent', not S(pg)['on'] and pg.evaluate('meter()') < .004, f"{pg.evaluate('meter()'):.4f}")
    box = pg.locator('#neck').bounding_box(); pg.mouse.click(box['x'] + box['width'] * .5, box['y'] + box['height'] * .5); pg.wait_for_timeout(120); ok('tapping the neck sounds a note', pg.evaluate('meter()') > .02, f"{pg.evaluate('meter()'):.3f}"); pg.keyboard.press('Space'); ok('space bar plays', S(pg)['on']); pg.keyboard.press('Escape'); ok('back returns to the list', pg.locator('#riffs').is_visible() and not S(pg)['on'])
    ms = pg.evaluate("""() => { RC.app.free('c7'); const n = new RC.Neck(document.getElementById('neck'), {left:62,right:22}); const p = RC.pieces.c7, tl = RC.timeline(p,0,3); n.range(p.lo,p.hi,16); n.show(tl); n.draw({step:0,round:0},.2); const t = performance.now(); for (let i=0;i<300;i++) n.draw({step:i*.2%64, round:0}, .2); return (performance.now()-t)/300; }"""); ok('drawing is light', ms < 4, f'{ms:.2f} ms a frame')

def own(pg, ok, ctx):
    pg.click('#toRiffs'); pg.set_input_files('#file', str(HERE / 'out/sample.gp')); pg.wait_for_selector('#more:not([hidden])'); ok('file is read', pg.input_value('#name') == 'Ghost strums', pg.input_value('#name')); pg.screenshot(path=str(HERE / 'out/shots/import.png')); pg.click('#add .pri'); pg.wait_for_timeout(200)
    s = S(pg); ok('opens in the player', s['piece'].startswith('own-')); pg.click('#pp'); pg.evaluate(METER); lv = heard(pg); pg.screenshot(path=str(HERE / 'out/shots/own.png')); ok('and plays, with sound', S(pg)['on'] and lv > .03, f'level {lv:.3f}'); pg.click('#close'); pg.click('#fromRiffs'); ok('joins the daily workout', 'Your riff' in pg.inner_text('#set'), pg.inner_text('#set').replace('\n', ' / ')[:160])
    pg.click('#toRiffs'); pg.fill('#text', 'no tab here'); pg.click('#add .pri'); ok('explains a bad paste', 'find a tab' in pg.inner_text('#msg'), pg.inner_text('#msg')); tab = '\n'.join(['e|-----------------|', 'B|-----3--5--3-----|', 'G|--4--------------|', 'D|--5-----------5--|', 'A|-----------------|', 'E|--3--------------|']); pg.fill('#text', tab); pg.fill('#name', 'Pasted'); pg.click('#add .pri'); pg.wait_for_timeout(200); ok('pasted tab works', pg.inner_text('#pName') == 'Pasted'); pg.click('#pp'); lv = heard(pg); ok('and sounds', lv > .03, f'level {lv:.3f}'); pg.click('#guide'); pg.click('#band'); pg.wait_for_timeout(400); lv = heard(pg); ok('its drum beat sounds too', lv > .02, f'level {lv:.3f}'); pg.click('#close')
    pg.reload(); pg.wait_for_timeout(300); pg.click('#toRiffs'); ok('kept after reload', pg.locator('.own').count() == 2); pg.locator('.rm').first.click(); ok('remove asks first', pg.locator('.own').count() == 2); pg.locator('.rm').first.click(); ok('then removes', pg.locator('.own').count() == 1)

def edges(pg, ok, ctx):
    pg.evaluate("RC.app.st.seen = true"); pg.click('#mins button[value="5"]'); n5 = pg.locator('#set li').count(); pg.click('#mins button[value="20"]'); ok('length changes the list', n5 < pg.locator('#set li').count(), f"{n5} then {pg.locator('#set li').count()}"); pg.click('#mins button[value="12"]')
    pg.click('.dot[aria-label="Week 4, Dare"]'); ok('the dare shows', 'one person' in pg.inner_text('#note')); pg.click('#go'); ok('dare can be ticked', pg.locator('.dot.done').count() == 1); pg.click('.dot[aria-label="Week 3, Show"]'); ok('show day lists a set', 'Opener' in pg.inner_text('#set') and 'Closer' in pg.inner_text('#set')); pg.screenshot(path=str(HERE / 'out/shots/show.png'))
    pg.click('#go'); s = S(pg); ok('card waits', not s['on'] and bool(s['card'])); pg.click('#pp'); left = pg.evaluate('RC.app.state().wait.left'); pg.wait_for_timeout(700); ok('pause freezes the card', abs(pg.evaluate('RC.app.state().wait.left') - left) < .05); pg.click('#close'); ok('leaving early does not tick the day', pg.locator('.dot.done').count() == 1)
    pg.click('#tune button[value="-1"]'); pg.click('#set li:first-child button'); pg.click('#pp'); pg.wait_for_timeout(200); ok('E flat lowers the sound', pg.evaluate('RC.app.P.rig.tune') == -1); pg.click('#close')
    pg.evaluate("() => { for (let w=0;w<8;w++) for (let d=0;d<5;d++) RC.app.st.done[w+'.'+d]='x'; RC.app.home(); }"); ok('after eight weeks', pg.inner_text('#what') == 'Eight weeks done', pg.inner_text('#go')); pg.screenshot(path=str(HERE / 'out/shots/end.png')); pg.click('#go'); ok('round two starts at week 1', 'Week 1' in pg.inner_text('#when'))
tests = dict(workout=workout, player=player, own=own, edges=edges); names = sys.argv[1:] or list(tests); bad = 0
with ThreadPoolExecutor(4) as ex:
    for lines in ex.map(lambda n: run(n, tests[n]), names): print('\n'.join(lines)); bad += sum(l.startswith('FAIL') for l in lines)
print('ALL GOOD' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
