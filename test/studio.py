"""Run locally against the personal build, without modifying the real browser profile."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
from site_ import site
with sync_playwright() as w:
 b=w.chromium.launch(channel='chrome',args=['--mute-audio'])
 p=b.new_page(viewport={'width':1180,'height':790})
 errors=[]
 p.set_default_timeout(6500)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""window.sounds=[];window.Audio=class extends Audio{constructor(...x){super(...x);sounds.push(this)}}""")
 def hit(k):p.locator(f'[data-do="{k}"]').first.click()
 def check():assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),p.evaluate('document.documentElement.scrollWidth')
 personal=Path('../Daily-Riff-Studio.html').resolve()
 p.goto(personal.as_uri())
 assert p.inner_text('#studio h1')=='小小虫'
 hit('song')
 assert p.locator('#studio details').count()==14 and p.locator('#studio .unit').count()==58
 hit('open:all')
 p.evaluate('sounds.at(-1).currentTime=63')
 hit('fix');assert p.locator('#restore').is_visible()
 assert float(p.get_attribute('#scrubber','max'))-float(p.get_attribute('#scrubber','min'))<9
 hit('restore');assert float(p.get_attribute('#scrubber','max'))>210
 hit('back');hit('open:memory');assert p.is_disabled('#gradePass');hit('back')
 p.evaluate('sounds.length=0');hit('today');p.click('#studio .pri');p.wait_for_function('sounds[1].readyState>2')
 assert 'A♭maj7' in p.inner_text('#changes')
 assert p.get_attribute('[data-do="audio:1"]','aria-pressed')=='true'
 p.click('#listenBtn');p.wait_for_function('sounds[1].currentTime>2.2')
 p.evaluate('sounds[1].currentTime=4.6')
 p.wait_for_function('document.querySelector("#changes .how").innerText.includes("Cm7")')
 hit('mode:1');p.click('#listenBtn');p.wait_for_function('!sounds[1].paused && sounds[1].playbackRate<1')
 t=p.evaluate('sounds[1].currentTime')
 hit('audio:0');p.wait_for_function('!sounds[0].paused')
 assert abs(t-p.evaluate('sounds[0].currentTime'))<.5
 hit('mode:3');p.click('#listenBtn');p.wait_for_function('sounds[2].currentTime>2')
 hit('mode:2');assert p.is_hidden('#notation');hit('grade:pass');hit('back')
 p.reload();assert p.evaluate('JSON.parse(localStorage["daily-studio-1"]).courses["15A"].records.p1.passed')
 hit('skills');print('skills',p.locator('#studio .unit').count(),flush=True)
 assert p.locator('#studio .unit').count()==138
 for width in [390,820,1180]:
  p.set_viewport_size({'width':width,'height':820});check()
 codes=p.evaluate('''Array.from(document.querySelectorAll('#studio .unit'),b=>b.dataset.do).filter(x=>x.endsWith('-1'))''')
 assert len(codes)==38
 p.set_viewport_size({'width':390,'height':844})
 for cmd in codes:
  p.locator(f'[data-do="{cmd}"]').evaluate("b=>b.click()")
  p.wait_for_function('sounds.at(-1).readyState>2')
  assert p.get_attribute('[data-do="audio:1"]','aria-pressed')=='true'
  assert p.locator('#changes svg').count()>=1,cmd
  check()
  p.evaluate('document.querySelector("[data-do=back]").click()')
 assert not errors,errors
 print('personal: 38 studies and main song OK',flush=True)
 hit('classic');hitlib='#toRiffs';p.click(hitlib)
 p.set_input_files('#file','test/out/sample.gp')
 p.wait_for_selector('#more:not([hidden])');p.click('#add .pri')
 p.click('#close');p.click('#fromRiffs');p.click('#courseOpen');hit('shelf')
 p.locator('[data-do^="primary:own-"]').first.click()
 assert p.locator('#studio .unit').count()>=3
 print('import ok',flush=True)
 p.goto(site()[1]);p.click('#courseOpen');p.click('#studio .pri');p.click('#listenBtn')
 p.wait_for_function('sounds[0].currentTime>.25');check()
 assert not errors,errors
 print('public ok')
 b.close()
