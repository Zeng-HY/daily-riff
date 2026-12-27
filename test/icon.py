"""Draws the home-screen icon: one fret of a rosewood neck with a finger on it."""
from pathlib import Path
from playwright.sync_api import sync_playwright
D = Path(__file__).parent.parent / 'dist'
SVG = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="%d" height="%d"><rect width="512" height="512" fill="#6E1C2B"/><rect y="86" width="512" height="340" fill="#3D251B"/><rect y="78" width="512" height="8" fill="#E9DFC6"/><rect y="426" width="512" height="8" fill="#E9DFC6"/>
<rect x="84" y="86" width="13" height="340" fill="#DCD6C8"/><rect x="415" y="86" width="13" height="340" fill="#DCD6C8"/>%s<circle cx="262" cy="256" r="104" fill="#FF8F70"/><path d="M262 198v116M262 198l-34 24" stroke="#1C110C" stroke-width="27" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'''
lines = ''.join(f'<rect y="{y}" width="512" height="{h}" fill="{c}"/>' for y, h, c in ((139, 6, '#E4E0D4'), (252, 9, '#E4E0D4'), (364, 13, '#C8B98F')))
with sync_playwright() as p:
    b = p.webkit.launch()
    for n in (180, 512):
        pg = b.new_page(viewport=dict(width=n, height=n)); pg.set_content('<style>*{margin:0;display:block}</style>' + SVG % (n, n, lines)); pg.screenshot(path=str(D / f'icon-{n}.png'))
    b.close()
print('icons done')
