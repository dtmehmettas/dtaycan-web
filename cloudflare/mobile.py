"""Offline Chromium check, intercept every request including POST."""
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1] if len(sys.argv)>1 else 'pages').resolve()
baseline = '--baseline' in sys.argv
def offline(route):
    url = urlsplit(route.request.url)
    if url.hostname != 'offline.test':
        return route.abort()
    if route.request.method == 'POST':
        assert url.path == '/form/randevu'
        return route.fulfill(status=status,json={'ok':status==200})
    file = (root/url.path.lstrip('/')).resolve()
    if file.is_dir():
        file = file/'index.html'
    elif not file.suffix:
        file = file.with_suffix('.html')
    if file.is_relative_to(root) and file.is_file():
        return route.fulfill(path=file)
    route.abort()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    page = browser.new_page(viewport={'width':320,'height':568},service_workers='block')
    page.set_default_timeout(4000)
    page.route('**/*',offline)
    page.emulate_media(reduced_motion='reduce')
    for lang in 'tr en de ru fr bg fa ar'.split():
        prefix = '/' if lang=='tr' else '/'+lang+'/'
        notice = '/kvkk' if lang=='tr' else prefix+'privacy'
        if not baseline:
            page.goto('https://offline.test'+notice)
            assert page.locator('html').get_attribute('lang')==lang
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),notice
            assert page.locator('main h2').count()>=6
        for path in [prefix,prefix+('iletisim' if lang=='tr' else 'contact')]:
            page.goto('https://offline.test'+path)
            page.add_style_tag(content="*{scroll-behavior:auto!important;transition:none!important}")
            assert page.locator('h1').inner_text().strip()
            width=page.evaluate('document.documentElement.scrollWidth')
            print(path,width,flush=True)
            if baseline: continue
            assert page.locator('#randevuForm a').get_attribute('href')==notice
            assert width<=320
            page.click('#burger')
            assert page.locator('#menu').is_visible()
            page.keyboard.press('Escape')
            assert page.get_attribute('#burger','aria-expanded')=='false'
            page.fill('[name=ad]','Test')
            page.fill('[name=telefon]','+905551234567')
            page.check('[name=kvkk]')
            btn = page.locator('#randevuForm button')
            text = btn.inner_text()
            for status in (503,200):
                btn.evaluate('el=>el.click()')
                page.wait_for_selector('#formOk' if status==200 else '#formErr')
                assert page.input_value('[name=ad]')==('' if status==200 else 'Test')
                assert btn.inner_text()==text
    browser.close()
