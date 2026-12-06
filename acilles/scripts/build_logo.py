"""Generate the Acilles International logo as SVG files (simplified from the company profile cover).

The mark is an "A": a navy leg, a bronze leg (the excavator arm on the original) and a
navy sweep for the crossbar. Text is converted to outlines from Montserrat (SIL Open
Font License), so the SVGs render the same everywhere without the font installed.

Usage:  python scripts/build_logo.py [path/to/fonts/dir]
Writes: src/assets/brand/*.svg and public/ favicons + og-logo.png (needs Chrome for the PNGs)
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

COPPER = "#B08A55"  # bronze, to match the site palette (was copper #C8602A)
NAVY = "#1B3A6B"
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


def mark(dark=NAVY, accent=COPPER):
    """The A mark in a 230 x 230 box."""
    return f"""
    <path fill="{dark}" d="M4 226 L96 6 H140 L50 226 Z"/>
    <path fill="{dark}" d="M24 150 V112 H36 V150 Z M40 112 V70 H52 V112 Z" opacity=".9"/>
    <path fill="{accent}" d="M140 6 L226 226 H182 L118 60 Z"/>
    <path fill="{dark}" d="M22 196 C70 150 134 132 214 140 C146 146 92 164 52 204 Z"/>"""


def logo(reverse=False, tagline=True):
    dark = WHITE if reverse else NAVY
    sub = COPPER
    tag = "#D8D0C2" if reverse else NAVY
    tx = 252
    a_d, a_w = bold.path("ACILLES", tx, 118, 112, tracking=0.0)
    i_d, i_w = bold.path("INTERNATIONAL LIMITED", tx + 2, 188, 40, tracking=0.0)
    i_d, i_w = bold.path("INTERNATIONAL LIMITED", tx + 2, 188, 40 * (a_w - 2) / i_w, tracking=0.0)
    height = 232
    t = ""
    if tagline:
        text = "CONSTRUCTION  |  AGRO  |  ICT  |  REAL ESTATE"
        t_d, t_w = med.path(text, tx + 4, 228, 20, tracking=0.12)
        t_d, t_w = med.path(text, tx + 4, 228, 20 * (a_w - 4) / t_w, tracking=0.12)
        t = f'<path d="{t_d}" fill="{tag}"/>'
        height = 240
    width = int(tx + a_w + 8)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" aria-label="Acilles International Limited">
  <title>Acilles International Limited</title>
  <g transform="translate(0,4)">{mark(dark)}</g>
  <path d="{a_d}" fill="{dark}"/>
  <path d="{i_d}" fill="{sub}"/>
  {t}
</svg>
"""


def mark_svg(bg=None, dark=NAVY, pad=0, radius=0):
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
        "acilles-logo.svg": logo(),
        "acilles-logo-reverse.svg": logo(reverse=True),
        "acilles-logo-compact.svg": logo(tagline=False),
        "acilles-logo-compact-reverse.svg": logo(reverse=True, tagline=False),
        "acilles-mark.svg": mark_svg(),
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
<rect y="590" width="1200" height="40" fill="{NAVY}"/><rect y="590" width="420" height="40" fill="{COPPER}"/>
{lg.replace('<svg ', '<svg x="150" y="190" width="900" height="230" ', 1)}</svg>""",
        encoding="utf-8",
    )
    png(og, PUB / "og-logo.png", 1200, 630)
    og.unlink()
    print("written:", ", ".join(files), "+ favicons, og-logo.png")
