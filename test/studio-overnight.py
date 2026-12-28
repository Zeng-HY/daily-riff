"""Exercise a saved first-day pass, overnight resume, review and reload."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from site_ import site
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 p=b.new_page(viewport={'width':1024,'height':768},timezone_id='Asia/Taipei')
 p.add_init_script("""let Clock=Date;window.offset=0;window.Date=class extends Clock{constructor(...args){super(...(args.length?args:[Clock.UTC(2026,11,27+offset,6)]))}}""")
 p.set_default_timeout(18000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 base=sys.argv[1] if len(sys.argv)>1 else site()[1]
 key=Path('../Daily-Riff-Course/private-url.txt').read_text().split('#')[1]
 p.goto(base+'#'+key,wait_until='domcontentloaded')
 p.wait_for_selector('.calendar')
 hit=lambda k:p.locator('[data-do="'+k+'"]').first.click()
 assert '尚无练习记录' in p.inner_text('.calendar')
 p.click('#studio .pri');p.wait_for_selector('#listenBtn:enabled');hit('mode:2');hit('grade:pass');hit('today')
 assert '今天通过' in p.inner_text('.calendar')
 p.evaluate("""()=>{let k='daily-studio-1',d=JSON.parse(localStorage[k]);delete d.courses['15A'].history;localStorage[k]=JSON.stringify(d)}""")
 p.reload(wait_until='domcontentloaded');p.wait_for_selector('.calendar')
 p.evaluate("offset=1;document.dispatchEvent(new Event('visibilitychange'))")
 print(p.inner_text('.calendar'),p.inner_text('.agenda'),flush=True)
 assert '第 2 天' in p.inner_text('.calendar') and '昨天通过' in p.inner_text('.calendar')
 assert '第 3–4 小节' in p.inner_text('.duo .kicker')
 assert '到期复习 · 第 1–2 小节' in p.inner_text('.agenda')
 hit('open:p1');p.wait_for_selector('#listenBtn:enabled');hit('mode:2');hit('grade:pass');hit('today')
 assert '昨天通过' in p.inner_text('.calendar') and '今天通过' in p.inner_text('.calendar')
 assert '到期复习 · 第 1–2 小节' not in p.inner_text('.agenda')
 assert not errors,errors
 print('OK')
 b.close()
