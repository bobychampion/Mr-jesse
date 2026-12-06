"""Zip the built site (dist/) into xanthosenergy-website.zip for uploading to cPanel.

Files sit at the top level of the zip (index.html, .htaccess, ...), so it can be
extracted straight into public_html. Hidden files such as .htaccess are included.
"""
import os
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
src = root / "dist"
out = root / "xanthosenergy-website.zip"

if not (src / "index.html").exists():
    raise SystemExit("dist/ is missing - run `npm run build` first.")

count = 0
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for dirpath, _, files in os.walk(src):
        for name in files:
            path = Path(dirpath) / name
            z.write(path, path.relative_to(src).as_posix())
            count += 1

print(f"{count} files -> {out.name} ({out.stat().st_size / 1e6:.1f} MB)")
