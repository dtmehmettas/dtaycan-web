"""Read-only compatibility checks for a local Pages export, independent of public/."""
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET

BASE = 'https://dtaycan.com.tr'
LANGS = set('tr en de fr ru bg ar fa'.split())


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def handle_endtag(self, tag):
        if tag == "form":
            self.tags.append(("/form", {}))

    def select(self, tag):
        return [attrs for name, attrs in self.tags if name == tag]


def audit(root):
    issues = []
    groups = {}
    counts = Counter()
    forms = Counter()
    if root.is_symlink() or not root.is_dir():
        return ['Invalid Pages directory']
    files = list(root.rglob('*'))
    if any(f.is_symlink() for f in files):
        return ['Symlinks are not supported']
    for f in files:
        if f.suffix.lower() in {'.php','.phtml','.log','.sql','.pem','.key'} or f.name.startswith(('.env','.git','.htaccess')):
            issues.append(f'Unexpected server or private file: {f.relative_to(root)}')
    if not all((root / name).is_file() for name in ['robots.txt','sitemap.xml','index.html']):
        return issues + ['Missing robots.txt, sitemap.xml or index.html']
    if 'Sitemap: '+BASE+'/sitemap.xml' not in (root/'robots.txt').read_text():
        issues.append('Check robots.txt sitemap reference')
    urls = [unquote(e.text or '') for e in ET.parse(root/'sitemap.xml').iterfind('.//{*}loc')]
    if not urls or len(set(urls)) != len(urls):
        issues.append('Empty or duplicate sitemap entries')
    for url in urls:
        path = urlsplit(url)
        if not url.startswith(BASE+'/') or '..' in path.path.split('/') or path.query or path.fragment:
            issues.append('Invalid sitemap URL')
            continue
        name = path.path.lstrip('/')
        candidates = [root/(name+'.html'),root/name/'index.html',root/name]
        file = next((p for p in candidates if p.is_file() and p.suffix=='.html'),None)
        if not file:
            issues.append(f'Missing HTML: {url}')
            continue
        p = Page()
        p.feed(file.read_text())
        lang = next((a.get('lang') for a in p.select('html')),None)
        counts[lang] += 1
        links = p.select('link')
        canonical = [unquote(a.get('href','')) for a in links if a.get('rel')=='canonical']
        if canonical != [url] or len(p.select('h1')) != 1:
            issues.append(f'Canonical or H1: {url}')
        alternate = {a['hreflang']:unquote(a.get('href','')) for a in links if a.get('hreflang')}
        if name.rstrip('/') != 'kvkk':
            groups[url] = alternate
            if set(alternate) != LANGS | {'x-default'} or alternate.get(lang) != url:
                issues.append(f'Language links: {url}')
        for i,(tag,attrs) in enumerate(p.tags):
            if tag != 'form':
                continue
            forms[lang] += 1
            if attrs.get('action') not in ('/form/randevu',BASE+'/form/randevu') or attrs.get('method','').lower()!='post':
                issues.append(f'Worker endpoint: {url}')
            end = next((j for j in range(i+1,len(p.tags)) if p.tags[j][0] in ('form','/form')),len(p.tags))
            fields = {a.get('name'):a for t,a in p.tags[i+1:end] if t=='input'}
            box = fields.get('kvkk',{})
            if not {'ad','telefon','kvkk'} <= fields.keys() or box.get('type')!='checkbox' or 'required' not in box or box.get('value','on')!='on':
                issues.append(f'Worker fields or KVKK: {url}')
    for url, group in groups.items():
        if any(groups.get(target) != group for target in group.values()):
            issues.append(f'Nonreciprocal hreflang: {url}')
    if set(counts)!=LANGS or set(forms)!=LANGS:
        issues.append('Check page and form coverage across eight languages')
    print('Pages:',dict(counts),'Forms:',dict(forms))
    return issues


if __name__ == '__main__':
    problems = audit(Path(sys.argv[1]))
    for problem in problems[:20]:
        print(problem)
    print(len(problems),'issues')
    sys.exit(bool(problems))
