"""Generate the Xanthos Energy logo as SVG files (redrawn from the company letterhead).

Text is converted to outlines from Montserrat (SIL Open Font License), so the SVGs
render identically everywhere without needing the font installed.

Usage:  python scripts/build_logo.py [path/to/fonts/dir]
Writes: src/assets/brand/*.svg and public/ favicons
"""
import subprocess
import sys
import tempfile
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

FONT_DIRS = [Path(sys.argv[1])] if len(sys.argv) > 1 else [
    Path("C:/Windows/Fonts"), Path.home() / "AppData/Local/Microsoft/Windows/Fonts"]
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "brand"
PUB = ROOT / "public"
OUT.mkdir(parents=True, exist_ok=True)

ORANGE = "#F47216"
CHARCOAL = "#1E2631"
WHITE = "#FFFFFF"


class Font:
    def __init__(self, name):
        self.f = TTFont(next(d / name for d in FONT_DIRS if (d / name).exists()))
        self.gs = self.f.getGlyphSet()
        self.cmap = self.f.getBestCmap()
        self.upm = self.f["head"].unitsPerEm

    def path(self, text, x, baseline, size, tracking=0.0):
        s = size / self.upm
        parts, cx = [], 0.0
        for ch in text:
            g = self.cmap[ord(ch)]
            pen = SVGPathPen(self.gs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
            self.gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x + cx * s, baseline)))
            parts.append(pen.getCommands())
            cx += self.gs[g].width + tracking * self.upm
        return " ".join(p for p in parts if p), (cx - tracking * self.upm) * s


bold = Font("Montserrat-ExtraBold.ttf")
med = Font("Montserrat-SemiBold.ttf")


def mark(dark=CHARCOAL, accent=ORANGE):
    """The X mark in a 230 x 230 box: a diagonal bar, rising towers and an orange sweep."""
    return f"""
    <path fill="{dark}" d="M14 74 H80 L214 226 H148 Z"/>
    <path fill="{dark}" d="M86 112 V46 L100 38 V112 Z M106 112 V14 L120 4 V112 Z M126 112 V28 L140 38 V112 Z M146 112 V52 L158 60 V112 Z"/>
    <path fill="{accent}" d="M0 226 C40 160 112 102 226 70 C140 112 92 160 58 226 Z"/>"""


def logo(reverse=False, tagline=True):
    dark = WHITE if reverse else CHARCOAL
    sub = ORANGE
    tag = "#C9D0D8" if reverse else CHARCOAL
    tx = 252
    x_d, x_w = bold.path("XANTHOS", tx, 118, 112, tracking=-0.01)
    e_d, e_w = bold.path("ENERGY LIMITED", tx + 2, 188, 60, tracking=0.0)
    e_d, e_w = bold.path("ENERGY LIMITED", tx + 2, 188, 60 * (x_w - 2) / e_w, tracking=0.0)
    height = 232
    t = ""
    if tagline:
        text = "CONSTRUCTION  |  ENERGY  |  INFRASTRUCTURE"
        t_d, t_w = med.path(text, tx + 4, 228, 20, tracking=0.16)
        t_d, t_w = med.path(text, tx + 4, 228, 20 * (x_w - 4) / t_w, tracking=0.16)
        t = f'<path d="{t_d}" fill="{tag}"/>'
        height = 240
    width = int(tx + x_w + 8)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" aria-label="Xanthos Energy Limited">
  <title>Xanthos Energy Limited</title>
  <g transform="translate(0,4)">{mark(dark)}</g>
  <path d="{x_d}" fill="{dark}"/>
  <path d="{e_d}" fill="{sub}"/>
  {t}
</svg>
"""


def mark_svg(bg=None, dark=CHARCOAL, pad=0, radius=0):
    size = 230 + 2 * pad
    rect = f'<rect width="{size}" height="{size}" rx="{radius}" fill="{bg}"/>' if bg else ""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">{rect}<g transform="translate({pad},{pad - 2})">{mark(dark)}</g></svg>
"""


CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe"


def png(svg: Path, out: Path, width: int, height: int):
    html = f"""<html><body style="margin:0;background:transparent">
<img src="{svg.resolve().as_uri()}" style="width:{width}px;height:{height}px;display:block"></body></html>"""
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False) as f:
        f.write(html)
    subprocess.run(
        [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
         "--default-background-color=00000000", f"--window-size={width},{height}",
         f"--screenshot={out.resolve()}", Path(f.name).resolve().as_uri()],
        check=True, capture_output=True,
    )


if __name__ == "__main__":
    files = {
        "xanthos-energy-logo.svg": logo(),
        "xanthos-energy-logo-reverse.svg": logo(reverse=True),
        "xanthos-energy-logo-compact.svg": logo(tagline=False),
        "xanthos-energy-logo-compact-reverse.svg": logo(reverse=True, tagline=False),
        "xanthos-energy-mark.svg": mark_svg(),
    }
    for name, svg in files.items():
        (OUT / name).write_text(svg, encoding="utf-8")
    fav = mark_svg(bg=WHITE, pad=26, radius=48)
    (PUB / "favicon.svg").write_text(fav, encoding="utf-8")
    tmp = OUT / "_fav.svg"
    tmp.write_text(fav, encoding="utf-8")
    for size, name in ((32, "favicon-32.png"), (180, "apple-touch-icon.png"), (512, "icon-512.png")):
        png(tmp, PUB / name, size, size)
    tmp.unlink()
    # Social share image: logo on white, 1200 x 630
    og = OUT / "_og.svg"
    lg = logo()
    og.write_text(
        f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#fff"/>
<rect y="590" width="1200" height="40" fill="{CHARCOAL}"/><rect y="590" width="420" height="40" fill="{ORANGE}"/>
{lg.replace('<svg ', '<svg x="150" y="190" width="900" height="230" ', 1)}</svg>""",
        encoding="utf-8",
    )
    png(og, PUB / "og-logo.png", 1200, 630)
    og.unlink()
    print("written:", ", ".join(files), "+ favicons, og-logo.png")
