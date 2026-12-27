from site_ import site
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', args=['--mute-audio'])
    page = browser.new_page()
    page.set_default_timeout(4500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(site()[1])
    page.click('#toRiffs')
    page.click('#editions summary')
    assert page.locator('#edition option:checked').inner_text() == 'Gravity · Live in LA'
    assert page.locator('#sources a').first.get_attribute('href').endswith('pgVXspHTKHw')
    assert page.locator('#edition optgroup[label="方大同"] option').all_text_contents() == ['小小虫']
    urls = set()
    for width in [390,820,1180]:
        page.set_viewport_size(dict(width=width,height=800))
        for i in range(page.locator('#edition option').count()):
            page.select_option('#edition',str(i))
            links = page.locator('#sources a').evaluate_all('(links) => links.map(a=>a.href)')
            assert links and all(x.startswith('https://') for x in links)
            title = page.locator('#edition option:checked').inner_text()
            if title in ('Little Wing','Bold as Love'):
                assert links[0].endswith({'Little Wing':'ru_mlNYjBOU','Bold as Love':'Wduk82GIwyo'}[title])
            if title == 'The Wind Cries Mary':
                assert links[0].endswith('XD2NhZFaNqg')
            urls.update(links)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,i)
    assert len([u for u in urls if 'youtube.com/watch?' in u]) == 37
    assert 'https://www.bilibili.com/video/BV1DN4y1v73A/' in urls
    print(len(urls),'unique sources')
    import io, wave
    buf = io.BytesIO()
    with wave.open(buf,'wb') as audio:
        audio.setparams((1,2,8000,0,'NONE','NONE'))
        audio.writeframes(bytes(48000))
    page.click('#reference summary')
    page.set_input_files('#recording', dict(name='test.wav', mimeType='audio/wav', buffer=buf.getvalue()))
    page.wait_for_function('original.readyState >= 3')
    page.select_option('#rate','.75')
    page.evaluate('original.currentTime=.4')
    page.click('#markA')
    page.evaluate('original.currentTime=1.1')
    page.click('#markB')
    page.evaluate('() => { original.play(); }')
    page.wait_for_function('original.currentTime > .85')
    page.wait_for_function('original.currentTime < .65')
    assert page.evaluate('original.playbackRate === .75')
    page.click('#clearAB')
    page.wait_for_function('original.currentTime > 1.25')
    page.click('#reference summary')
    page.wait_for_function('original.paused')
    print('Local audio loop, speed, clear and pause passed')
    page.set_input_files('#file', Path(__file__).parent/'out/sample.gp')
    page.select_option('#feel','8')
    page.click('#add .pri')
    page.reload()
    page.wait_for_function('RC.app.st.mine.length === 1')
    assert page.evaluate('RC.app.st.mine[0].swing') == [2,2/3]
    assert not errors,errors
    print('Swing persisted after reload')
    browser.close()
