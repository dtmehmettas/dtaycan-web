"""Synthetic fixture. No site requests and no deployment."""
from tempfile import TemporaryDirectory
from check_pages import BASE, LANGS, Path, audit

with TemporaryDirectory() as tmp:
    root = Path(tmp)
    urls = {lang:BASE+('/' if lang=='tr' else '/'+lang+'/') for lang in LANGS}
    (root/'robots.txt').write_text('Sitemap: '+BASE+'/sitemap.xml')
    (root/'sitemap.xml').write_text('<urlset>'+''.join(
        f'<url><loc>{u}</loc></url>' for u in urls.values())+'</urlset>')
    links = ''.join(f'<link rel="alternate" hreflang="{k}" href="{v}">'
                    for k,v in {**urls,'x-default':urls['tr']}.items())
    for lang,url in urls.items():
        folder = root if lang=='tr' else root/lang
        folder.mkdir(exist_ok=True)
        (folder/'index.html').write_text(f'<html lang="{lang}"><link rel="canonical" href="{url}">'
            +links+'<h1>Test</h1><form method="post" action="/form/randevu">'
            '<input name="ad"><input name="telefon"><input name="kvkk" type="checkbox" required></form>')
    assert not audit(root)
    page = root/'index.html'
    page.write_text(page.read_text().replace('/form/randevu','/randevu.php').replace(' required',''))
    (root/'randevu.php').touch()
    errors = audit(root)
    assert len(errors)==3, errors
    print('Pages compatibility tests passed')
