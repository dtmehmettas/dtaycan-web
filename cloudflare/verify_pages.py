"""Verify the checked-in Cloudflare export and produce the form allowlist."""
from pathlib import Path
from urllib.parse import unquote, urlsplit
import hashlib, html, json, re, sys
from check_pages import LANGS, audit

root = Path('pages')
problems = audit(root)
assert not problems, problems[:10]
options = {}
form_counts = dict.fromkeys(LANGS,0)
for f in root.rglob('*.html'):
    if f.name=="yandex_fcb7d8f7248e13aa.html": continue
    s = f.read_text()
    for block in re.findall('<script type="application/ld\\+json">(.*?)</script>',s,re.S):
        json.loads(block)
    for candidates in re.findall('srcset="([^"]+)"',s):
        for item in candidates.split(','):
            ref = item.strip().split()[0]
            if ref.startswith('/'):
                assert (root/ref.lstrip('/')).is_file(), (f,ref)
    for link in re.findall('(?:href|src|content)="(/[^"]+)"',s):
        path = unquote(urlsplit(link).path).lstrip('/')
        assert '..' not in Path(path).parts
        assert (root/path).exists() or (root/(path+'.html')).exists(), (f,path)
    assert 'class="ghost"' not in s and 'randevu.php' not in s, f
    for asset in ('style.css','site.js'):
        version = hashlib.sha256((root/asset).read_bytes()).hexdigest()[:8]
        assert '/'+asset+'?v='+version in s, f
    if 'id="randevuForm"' not in s:
        continue
    lang = re.search('<html lang="(.*?)"',s)[1]
    form_counts[lang] += 1
    assert 'data-pending=' in s
    if lang!='tr':
        assert f'name="dil" value="{lang}"' in s
    choices = {k:[html.unescape(t) for t in re.findall('<option>(.*?)</option>',v)]
               for k,v in re.findall('<select name="(.*?)">(.*?)</select>',s)}
    assert choices.get('konu') and choices == options.setdefault(lang,choices),f
assert set(form_counts.values())=={2}
target = Path('cloudflare/choices.mjs')
code = 'export const choices = '+json.dumps(options,ensure_ascii=False,sort_keys=True,indent=2)+';\n'
if '--generate' in sys.argv:
    target.write_text(code)
assert target.read_text()==code, 'Form choices changed. Review and regenerate choices.mjs'
print('Pages assets, form options and JSON-LD verified')
