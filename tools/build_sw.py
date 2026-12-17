"""Writes sw.js: the offline cache for the guide.

Run after changing any site file:  python tools/build_sw.py
It lists every file the site needs and stamps a version from their contents, so
phones that already have the guide pick up the new version on their next visit.
"""
import hashlib, os, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

INCLUDE_DIRS = ["css", "js", "data", "i18n", "assets/fonts"]
INCLUDE_FILES = ["index.html", "manifest.webmanifest", "assets/icons.svg", "assets/favicon.svg",
                 "assets/icon-192.png", "assets/icon-512.png", "assets/icon-maskable-512.png", "assets/apple-touch-icon.png"]

files = [f for f in INCLUDE_FILES if os.path.exists(f)]
for d in INCLUDE_DIRS:
    for base, _, names in os.walk(d):
        for n in sorted(names):
            files.append(os.path.join(base, n).replace("\\", "/"))
files = sorted(set(files))

h = hashlib.sha256()
for f in files:
    h.update(f.encode())
    h.update(open(f, "rb").read())
version = h.hexdigest()[:10]

TEMPLATE = open("tools/sw.template.js", encoding="utf8").read()
out = TEMPLATE.replace("__VERSION__", version).replace("__FILES__", json.dumps(["./"] + files, indent=2))
open("sw.js", "w", encoding="utf8", newline="\n").write(out)
print("sw.js version", version, "-", len(files), "files")
