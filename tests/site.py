import json, re, html
from pathlib import Path
from urllib.parse import unquote
from xml.etree import ElementTree

root = Path('public')
base = 'https://dtaycan.com.tr/'
options = json.loads((root/'appointment-options.json').read_text())
urls = [unquote(e.text) for e in ElementTree.parse(root/'sitemap.xml').iterfind('.//{*}loc')]
assert len(set(urls)) == len(urls)
assert 'Sitemap: '+base+'sitemap.xml' in (root/'robots.txt').read_text()
groups = {}
forms = 0
for file in root.rglob('*.html'):
    s = file.read_text()
    if file.name in ('404.html','yapim.html') or file.name.startswith('yandex_'):
        continue
    lang = re.search('<html lang="([^"]+)"',s)[1]
    assert lang in options and s.count('<h1') == 1, file
    assert 'class="ghost"' not in s
    url = unquote(re.search('rel="canonical" href="([^"]+)"',s)[1])
    path = file.relative_to(root).with_suffix('').as_posix()
    if path.endswith('index'):
        path = path[:-5]
        if path.count('/') > 1 or path in ('tedaviler/','rehber/'):
            path = path.rstrip('/')
    assert url == base+path and url not in groups, (url,path)
    groups[url] = {k:unquote(v) for k,v in re.findall('<link rel="alternate" hreflang="(.*?)" href="(.*?)"',s)}
    if path != 'kvkk':
        assert set(groups[url]) == set(options)|{'x-default'} and groups[url][lang]==url, file
    for block in re.findall('<script type="application/ld\\+json">(.*?)</script>',s,re.S):
        json.loads(block)
    if 'id="randevuForm"' in s:
        forms += 1
        assert 'data-pending=' in s and 'name="kvkk" required' in s
        assert options[lang] == {k:[html.unescape(t) for t in re.findall('<option>(.*?)</option>',v)]
                                for k,v in re.findall('<select name="(.*?)">(.*?)</select>',s)},file
assert set(urls)==set(groups)
assert all(groups[v]==g for g in groups.values() for v in g.values())
assert forms == 16
print(len(urls),'canonical URLs, hreflang, JSON-LD and',forms,'forms OK')
