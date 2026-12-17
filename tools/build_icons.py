"""Download Tabler Icons (outline, MIT) into assets/icons/ and rebuild the sprite assets/icons.svg.
Usage: python tools/build_icons.py [new-icon-name ...]"""
import os, re, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, "assets", "icons")
VER = "3.31.0"
for name in sys.argv[1:]:
    path = os.path.join(DIR, name + ".svg")
    if os.path.exists(path):
        continue
    url = f"https://unpkg.com/@tabler/icons@{VER}/icons/outline/{name}.svg"
    data = urllib.request.urlopen(url, timeout=20).read().decode("utf8")
    if "<svg" not in data:
        raise SystemExit("not an svg: " + name)
    open(path, "w", encoding="utf8").write(data)
    print("added", name)
out = ['<svg xmlns="http://www.w3.org/2000/svg" style="display:none">']
for f in sorted(os.listdir(DIR)):
    if not f.endswith(".svg"):
        continue
    s = open(os.path.join(DIR, f), encoding="utf8").read()
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    inner = re.search(r"<svg[^>]*>(.*)</svg>", s, re.S).group(1)
    inner = re.sub(r'<path stroke="none" d="M0 0h24v24H0z" fill="none"\s*/>', "", inner)
    inner = " ".join(inner.split())
    out.append(f'<symbol id="i-{f[:-4]}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{inner}</symbol>')
out.append("</svg>\n")
open(os.path.join(ROOT, "assets", "icons.svg"), "w", encoding="utf8").write("\n".join(out))
print("sprite:", len(out) - 2, "icons")
