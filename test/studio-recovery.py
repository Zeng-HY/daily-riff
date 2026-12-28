from pathlib import Path
from playwright.sync_api import sync_playwright
from site_ import site
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 p=b.new_page(viewport={'width':1024,'height':768},timezone_id='Asia/Taipei')
 p.set_default_timeout(20000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 base=sys.argv[1] if len(sys.argv)>1 else site()[1]
 token=Path('../Daily-Riff-Course/private-url.txt').read_text().split('#')[1]
 p.goto(base+'#'+token,wait_until='domcontentloaded')
 p.click('[data-do=recover]');p.click('[data-do=confirm]')
 assert '第 2 天' in p.inner_text('.calendar')
 assert '第 3–4 小节' in p.inner_text('.kicker')
 print(p.inner_text('.calendar'),flush=True)
 p.click('.progressTools summary')
 with p.expect_download() as f:p.click('[data-do=export]')
 progress=f.value.path()
 assert token not in progress.read_text('utf8')
 p.wait_for_timeout(300)
 p.evaluate("localStorage.removeItem('daily-studio-1')")
 p.reload(wait_until='domcontentloaded')
 assert '第 2 天' in p.inner_text('.calendar')
 print(p.inner_text('.progressTools summary'),flush=True)
 p=b.new_page(viewport={'width':390,'height':844})
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(base+'#'+token,wait_until='domcontentloaded')
 p.click('.progressTools summary')
 p.on('dialog',lambda d:d.accept())
 p.set_input_files('#progressFile',progress)
 p.wait_for_function("document.querySelector('.calendar').innerText.includes('第 2 天')")
 assert not errors,errors
 print('restore passed')
 b.close()
