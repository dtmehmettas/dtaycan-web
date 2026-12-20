"""Offline smoke test. Requires Playwright and system Chromium."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

def offline(route):
    path = urlsplit(route.request.url).path
    if path == '/randevu.php':
        return route.fulfill(json={'ok':True})
    file = Path('public'+path)
    if file.is_dir():
        file = file/'index.html'
    if file.is_file():
        return route.fulfill(path=file)
    route.abort()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    page = browser.new_page(viewport={'width':320,'height':568})
    page.route('**/*',offline)
    page.emulate_media(reduced_motion="reduce")
    for lang in 'tr en de ru fr bg fa ar'.split():
        page.goto('https://offline.test/'+('' if lang=='tr' else lang+'/'))
        assert page.locator('h1').inner_text().strip()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),lang
        page.click('#burger')
        assert page.locator('#menu').is_visible()
        page.keyboard.press('Escape')
        assert page.get_attribute('#burger','aria-expanded')=='false'
        page.fill('[name=ad]','Test')
        page.fill('[name=telefon]','+905551234567')
        page.check('[name=kvkk]')
        btn = page.locator('#randevuForm button')
        text = btn.inner_text()
        btn.click()
        page.wait_for_selector('#formOk')
        assert btn.inner_text()==text
        print(lang,page.evaluate('document.documentElement.scrollWidth'),flush=True)
    browser.close()
