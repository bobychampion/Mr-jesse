"""Generate the Xanthos Farms logo as SVG files (redrawn from the PDF letterhead).

Text is converted to outlines from Poppins (SIL Open Font License), so the
SVGs render identically everywhere without needing the font installed.

Usage:  python scripts/build_logo.py [path/to/Poppins/dir]
Writes: assets/brand/*.svg and *.png
"""
import math
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

FONT_DIR = Path(sys.argv[1] if len(sys.argv) > 1 else "C:/Windows/Fonts")
OUT = Path(__file__).resolve().parent.parent / "assets" / "brand"
OUT.mkdir(parents=True, exist_ok=True)

# Brand colours
GREEN_LIGHT = "#4CAF3E"
GREEN = "#1E7A30"
GREEN_DARK = "#0F5132"
GOLD_LIGHT = "#EDBE52"
GOLD = "#D4A23A"
GOLD_DARK = "#B9822A"
INK = "#1C2620"
FOREST = "#143F2A"


# ---------------------------------------------------------------- text outlines
class Font:
    def __init__(self, name):
        self.f = TTFont(FONT_DIR / name)
        self.gs = self.f.getGlyphSet()
        self.cmap = self.f.getBestCmap()
        self.upm = self.f["head"].unitsPerEm
        self.kern = self._kern_pairs()

    def _kern_pairs(self):
        """Read simple pair kerning (PairPos format 1) from GPOS, if present."""
        pairs = {}
        if "GPOS" not in self.f:
            return pairs
        gpos = self.f["GPOS"].table
        for lookup in gpos.LookupList.Lookup:
            for st in lookup.SubTable:
                if lookup.LookupType == 9:
                    st = st.ExtSubTable
                if getattr(st, "LookupType", 2) != 2 or st.Format != 1:
                    continue
                cov = st.Coverage.glyphs
                for i, ps in enumerate(st.PairSet):
                    for pvr in ps.PairValueRecord:
                        v = getattr(pvr.Value1, "XAdvance", 0) or 0
                        if v:
                            pairs[(cov[i], pvr.SecondGlyph)] = v
        return pairs

    def path(self, text, x, baseline, size, tracking=0.0):
        """Return (svg path d, advance width) for text set at (x, baseline)."""
        s = size / self.upm
        parts, cx, prev = [], 0.0, None
        for ch in text:
            g = self.cmap[ord(ch)]
            if prev:
                cx += self.kern.get((prev, g), 0)
            pen = SVGPathPen(self.gs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
            tp = TransformPen(pen, (s, 0, 0, -s, x + cx * s, baseline))
            self.gs[g].draw(tp)
            parts.append(pen.getCommands())
            cx += self.gs[g].width + tracking * self.upm
            prev = g
        width = (cx - tracking * self.upm) * s
        return " ".join(p for p in parts if p), width


# ---------------------------------------------------------------- mark geometry
CX, CY, R = 120, 132, 92


def pt(a_deg, r, cx=CX, cy=CY):
    a = math.radians(a_deg)
    return cx + r * math.cos(a), cy + r * math.sin(a)


def crescent(a0, a1, r, tmax, n=72, bias=0.5):
    """Tapered arc band: zero width at both ends, tmax at fraction `bias`."""
    outer, inner = [], []
    for i in range(n + 1):
        f = i / n
        a = a0 + (a1 - a0) * f
        # asymmetric bell so the thick part can sit off-centre
        g = f / bias if f < bias else (1 - f) / (1 - bias)
        t = tmax * math.sin(g * math.pi / 2) ** 1.2
        outer.append(pt(a, r + t / 2))
        inner.append(pt(a, r - t / 2))
    pts = outer + inner[::-1]
    return "M" + " L".join(f"{x:.2f},{y:.2f}" for x, y in pts) + "Z"


def mark_svg(gap, ids):
    """Inner <g> for the mark in a 240x240 box. `gap` = colour of the cut-out lines."""
    g_id, gd_id, au_id, clip_id = ids
    gold_arc = crescent(226, 78, R, 17, bias=0.45)
    green_arc = crescent(282, 420, R - 1, 11, bias=0.4)

    # field rows inside the disc, sweeping from lower-left up to the right.
    # Each curve is (start, control, end) of a quadratic Bezier.
    curves = [
        ((6, 192), (110, 140), (240, 146)),  # horizon
        ((36, 240), (108, 174), (240, 166)),
        ((74, 248), (140, 196), (240, 188)),
        ((114, 252), (168, 216), (240, 210)),
    ]

    def q(c, rev=False):
        a, k, b = c
        if rev:
            a, b = b, a
        return f"{a[0]},{a[1]} Q{k[0]},{k[1]} {b[0]},{b[1]}"

    fills = [gd_id, g_id, gd_id, g_id]
    bands = ""
    for i, fid in enumerate(fills):
        top = curves[i]
        if i + 1 < len(curves):
            bottom = curves[i + 1]
            d = f"M{q(top)} L{q(bottom, rev=True)} Z"
        else:
            d = f"M{q(top)} L240,260 L0,260 Z"
        bands += f'<path d="{d}" fill="url(#{fid})"/>'
    gap_lines = "".join(
        f'<path d="M{q(c)}" fill="none" stroke="{gap}" stroke-width="{6 if i == 0 else 4.5}" stroke-linecap="round"/>'
        for i, c in enumerate(curves)
    )

    # sprout: stem rising on the left of the sun, then two leaves
    stem = "M88,212 C70,180 84,130 104,94"
    big_leaf = "M104,94 C110,54 148,24 194,12 C188,54 158,88 104,94Z"
    big_vein = "M110,88 C130,64 154,42 182,22"
    small_leaf = "M100,100 C86,72 52,60 12,66 C28,96 62,110 100,100Z"
    small_vein = "M94,96 C72,84 48,76 26,70"

    return f"""
  <defs>
    <linearGradient id="{g_id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{GREEN_LIGHT}"/><stop offset="1" stop-color="{GREEN}"/>
    </linearGradient>
    <linearGradient id="{gd_id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{GREEN}"/><stop offset="1" stop-color="{GREEN_DARK}"/>
    </linearGradient>
    <linearGradient id="{au_id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{GOLD_LIGHT}"/><stop offset="1" stop-color="{GOLD_DARK}"/>
    </linearGradient>
    <clipPath id="{clip_id}"><circle cx="{CX}" cy="{CY}" r="{R - 8}"/></clipPath>
  </defs>
  <path d="{gold_arc}" fill="url(#{au_id})"/>
  <path d="{green_arc}" fill="url(#{gd_id})"/>
  <g clip-path="url(#{clip_id})">
    <circle cx="140" cy="146" r="34" fill="url(#{au_id})"/>
    {bands}
    {gap_lines}
  </g>
  <path d="{stem}" fill="none" stroke="{gap}" stroke-width="13" stroke-linecap="round"/>
  <path d="{stem}" fill="none" stroke="url(#{gd_id})" stroke-width="6" stroke-linecap="round"/>
  <path d="{big_leaf}" fill="url(#{g_id})" stroke="{gap}" stroke-width="3" stroke-linejoin="round"/>
  <path d="{big_vein}" fill="none" stroke="{gap}" stroke-width="2.6" stroke-linecap="round"/>
  <path d="{small_leaf}" fill="url(#{gd_id})" stroke="{gap}" stroke-width="3" stroke-linejoin="round"/>
  <path d="{small_vein}" fill="none" stroke="{gap}" stroke-width="2.4" stroke-linecap="round"/>"""


def tiny_leaf(x, y, s, fill):
    """Small accent leaf (the one sitting on the last S of XANTHOS)."""
    return (
        f'<g transform="translate({x:.1f},{y:.1f}) scale({s:.3f}) rotate(-35)">'
        f'<path d="M0,0 C4,-16 16,-26 34,-30 C30,-12 18,-2 0,0Z" fill="{fill}"/>'
        f'<path d="M3,-3 C12,-12 20,-19 29,-26" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>'
        f"</g>"
    )


# ---------------------------------------------------------------- compositions
bold = Font("Poppins-ExtraBold.otf")
semi = Font("Poppins-SemiBold.otf")
med = Font("Poppins-Medium.otf")


def logo(variant="full", reverse=False):
    gap = FOREST if reverse else "#FFFFFF"
    word_fill = "#FFFFFF" if reverse else "url(#xw)"
    sub_fill = GOLD_LIGHT if reverse else "url(#xg)"
    tag_fill = "#E7EEE5" if reverse else INK

    tx = 262  # text starts right of the 240px mark
    x_d, x_w = bold.path("XANTHOS", tx, 150, 116, tracking=-0.01)
    f_d, f_w = semi.path("FARMS LIMITED", tx + 4, 208, 47, tracking=0.155)
    # stretch FARMS LIMITED to the width of XANTHOS
    track = 0.155 + (x_w - 4 - f_w) / (47 * 12)
    f_d, f_w = semi.path("FARMS LIMITED", tx + 4, 208, 47, tracking=track)

    leaf = tiny_leaf(tx + x_w - 52, 70, 0.95, GREEN_LIGHT)
    height, tag = 232, ""
    if variant == "full":
        t_d, t_w = med.path(
            "SUSTAINABLE FARMING  |  HEALTHY FOOD  |  BRIGHTER TOMORROW", tx + 4, 254, 17.5, tracking=0.06
        )
        scale = (x_w - 4) / t_w
        t_d, t_w = med.path(
            "SUSTAINABLE FARMING  |  HEALTHY FOOD  |  BRIGHTER TOMORROW",
            tx + 4, 254, 17.5 * min(scale, 1.15), tracking=0.06,
        )
        tag = f'<path d="{t_d}" fill="{tag_fill}"/>'
        height = 270
    width = math.ceil(tx + x_w + 16)

    sid = "r" if reverse else "n"
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" aria-label="Xanthos Farms Limited">
  <title>Xanthos Farms Limited</title>
  <defs>
    <linearGradient id="xw" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{GREEN}"/><stop offset="1" stop-color="{GREEN_DARK}"/>
    </linearGradient>
    <linearGradient id="xg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{GOLD_LIGHT}"/><stop offset="1" stop-color="{GOLD_DARK}"/>
    </linearGradient>
  </defs>
  <g transform="translate(0,{(height - 240) / 2:.1f})">{mark_svg(gap, (sid + 'g', sid + 'gd', sid + 'au', sid + 'c'))}
  </g>
  <path d="{x_d}" fill="{word_fill}"/>
  {leaf}
  <path d="{f_d}" fill="{sub_fill}"/>
  {tag}
</svg>
"""


def mark(bg=None, pad=0):
    gap = FOREST if bg == FOREST else "#FFFFFF"
    size = 240 + 2 * pad
    back = ""
    if bg:
        back = f'<rect width="{size}" height="{size}" rx="{size * 0.22:.0f}" fill="{bg}"/>'
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" role="img" aria-label="Xanthos Farms">
  <title>Xanthos Farms</title>
  {back}<g transform="translate({pad},{pad})">{mark_svg(gap, ('mg', 'mgd', 'mau', 'mc'))}
  </g>
</svg>
"""


files = {
    "xanthos-logo.svg": logo("full"),
    "xanthos-logo-compact.svg": logo("compact"),
    "xanthos-logo-reverse.svg": logo("full", reverse=True),
    "xanthos-logo-compact-reverse.svg": logo("compact", reverse=True),
    "xanthos-mark.svg": mark(),
    "favicon.svg": mark(bg="#FFFFFF", pad=14),
}
for name, svg in files.items():
    (OUT / name).write_text(svg, encoding="utf-8")
    print("wrote", OUT / name)

# PNG exports via headless Chrome (renders gradients/clip paths correctly)
import re
import subprocess
import tempfile

CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe"


def png(svg_name, out_name, width):
    svg = (OUT / svg_name).read_text(encoding="utf-8")
    vw, vh = map(float, re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg).groups())
    height = round(width * vh / vw)
    with tempfile.TemporaryDirectory() as tmp:
        html = Path(tmp) / "p.html"
        html.write_text(
            f'<html><body style="margin:0;background:transparent">'
            f'<img src="{(OUT / svg_name).as_uri()}" width="{width}" height="{height}" style="display:block">'
            f"</body></html>",
            encoding="utf-8",
        )
        subprocess.run(
            [CHROME, "--headless=new", "--disable-gpu", "--allow-file-access-from-files",
             "--hide-scrollbars", "--default-background-color=00000000",
             f"--window-size={width},{height}", f"--screenshot={OUT / out_name}", html.as_uri()],
            check=True, capture_output=True,
        )
    print("wrote", OUT / out_name)


if Path(CHROME).exists():
    png("favicon.svg", "favicon-32.png", 32)
    png("favicon.svg", "apple-touch-icon.png", 180)
    png("favicon.svg", "icon-512.png", 512)
    png("xanthos-logo.svg", "xanthos-logo.png", 1600)
    png("xanthos-logo-reverse.svg", "xanthos-logo-reverse.png", 1600)
else:
    print("Chrome not found; skipped PNG export")
