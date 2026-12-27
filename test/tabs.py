"""Every tab at every size: do any two numbers, labels or counts touch, and does anything stick out? usage: tabs.py [file with a song link] ..."""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).parent; sys.path.insert(0, str(HERE)); from shots import link; SONGS = [link(), *(Path(f).read_text('utf-8') for f in sys.argv[1:])]; SIZES = dict(safari=(1180, 746), full=(1180, 820), portrait=(820, 1180), mini=(744, 1133), phone=(390, 844), big=(1366, 950))
JS = r"""async id => { for (const x of ["pName", "pSet"]) document.getElementById(x).textContent = ""; document.getElementById("play").classList.remove("four"); RC.app.free(id);   /* as if opened first */
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const tab = document.getElementById('tab'), box = tab.getBoundingClientRect(), out = [], rows = [...tab.querySelectorAll('svg')];
  const seen = Math.round(box.height / rows[0].getBoundingClientRect().height), shown = rows.slice(0, seen).flatMap(s => [...s.querySelectorAll('text, .st')]).map(x => x.getBoundingClientRect().bottom); if (Math.max(...shown) > box.bottom + 4) out.push(`bottom row cut by ${(Math.max(...shown) - box.bottom).toFixed(1)}`); if (Math.abs(rows[0].getBoundingClientRect().height * seen - box.height) > 1) out.push(`drawn for another height: ${rows[0].getBoundingClientRect().height * seen} in ${box.height}`);
  document.querySelectorAll('#tab svg').forEach((svg, r) => {
    const top = svg.getBoundingClientRect(), T = [...svg.querySelectorAll('text')].map(t => { const b = t.getBBox(), f = parseFloat(getComputedStyle(t).fontSize), base = +t.getAttribute('y'); return { s: t.textContent, c: t.getAttribute('class'), x: b.x, r: b.x + b.width, y: base - f * .72, b: base + (t.textContent === '×' ? -f * .1 : f * .02) }; });
    for (let i = 0; i < T.length; i++) { const a = T[i]; if (a.x < 0 || a.r > top.width + .5 || a.y < -.5 || a.b > top.height + .5) out.push(`row ${r + 1}: "${a.s}" sticks out`);
      for (let j = i + 1; j < T.length; j++) { const q = T[j], w = Math.min(a.r, q.r) - Math.max(a.x, q.x), h = Math.min(a.b, q.b) - Math.max(a.y, q.y); if (w > 0 && h > -2) out.push(`row ${r + 1}: "${a.s}" (${a.c}) and "${q.s}" (${q.c}) touch, ${w.toFixed(1)} x ${h.toFixed(1)}`); } }
    svg.querySelectorAll('path.sl').forEach(p => { const L = p.getTotalLength(); for (let k = 1; k < 10; k++) { const q = p.getPointAtLength(L * k / 10), hit = T.find(t => q.x > t.x + 2 && q.x < t.r - 2 && q.y > t.y + 2 && q.y < t.b - 2); if (hit) { out.push(`row ${r + 1}: a curve crosses "${hit.s}" (${hit.c})`); break; } } });
    svg.querySelectorAll('.st').forEach(p => { const b = p.getBBox(); if (b.y + b.height > top.height + .5) out.push(`row ${r + 1}: stroke arrow cut off`); });
  }); return { out: [...new Set(out)], size: +document.querySelector('#tab .fr').getAttribute('font-size') }; }"""
def go(item):
    name, (w, h) = item
    with sync_playwright() as p:
        b = p.webkit.launch(); pg = b.new_page(viewport=dict(width=w, height=h)); pg.goto((HERE.parent / 'dist/index.html').as_uri()); pg.wait_for_timeout(400); [pg.evaluate("t => { const p = RC.fromLink(t); RC.app.st.mine.push(p); RC.pieces[p.id] = RC.compile(p); }", s) for s in SONGS]; res = {i: pg.evaluate(JS, i) for i in pg.evaluate("Object.keys(RC.pieces)")}; b.close()
    return name, res
bad = 0
with ThreadPoolExecutor(6) as ex:
    for name, res in ex.map(go, SIZES.items()):
        sizes = [r['size'] for r in res.values()]; n = sum(len(r['out']) for r in res.values()); bad += n; print(f'{name}: {len(res)} tabs, numbers {min(sizes):.0f} to {max(sizes):.0f} px, {n} problems')
        for i, r in res.items():
            for line in r['out'][:4]: print('   ', i, line)
print('ALL GOOD' if not bad else f'{bad} PROBLEMS'); sys.exit(1 if bad else 0)
