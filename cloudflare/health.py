"""Read-only production smoke checks. Never send a reservation."""
import json, subprocess, time, xml.etree.ElementTree as ET

BASE = "https://dtaycan.com.tr"
def read(path, expected=200):
    result = subprocess.run(["curl","--silent","--show-error","--max-time","20",
        "--write-out","%{http_code}",BASE+path],check=True,capture_output=True).stdout
    if result[-3:] != str(expected).encode():
        raise RuntimeError(f"{path}: HTTP {result[-3:]!r}")
    return result[:-3]

def check():
    for path in ["/","/iletisim","/en/contact"]:
        html = read(path)
        if not all(key in html for key in [b'<h1',b'action="/form/randevu"',b'name="kvkk"']):
            raise RuntimeError(f"{path}: missing form or heading")
    if b"fetch(f.action" not in read("/site.js"):
        raise RuntimeError("Check site.js form handler")
    if json.loads(read("/form/randevu",405)).get("ok") is not False:
        raise RuntimeError("Unexpected Worker response")
    entries = ET.fromstring(read("/sitemap.xml")).findall(".//{*}loc")
    if len(entries)<464:
        raise RuntimeError("Sitemap entry count decreased")
    print(f"Public pages and Worker reachable. Sitemap entries: {len(entries)}")

for attempt in range(3):
    try:
        check()
        break
    except Exception:
        if attempt==2: raise
        time.sleep(5)
