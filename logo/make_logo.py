import sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

FONT = sys.argv[1]; OUT = sys.argv[2]
f = TTFont(FONT); gs = f.getGlyphSet(); cmap = f.getBestCmap()
UPM = f['head'].unitsPerEm; hmtx = f['hmtx']
CAP = f['OS/2'].sCapHeight or 700

CREAM, CORAL, PURPLE, YELLOW, INK = "#FFF4D6", "#FF6B4A", "#6C5CE7", "#FFD23F", "#111111"
SW = 10  # the one monoline stroke width

def text(s, x, y, cap_px, track=0.0, fill=INK):
    """Text as outlined paths. y = baseline, cap_px = cap height in px. Returns (svg, width)."""
    sc = cap_px / CAP
    pen = SVGPathPen(gs); cx = 0
    for ch in s:
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (sc, 0, 0, -sc, x + cx, y))
        gs[g].draw(tp)
        cx += hmtx[g][0] * sc + track * cap_px
    cx -= track * cap_px
    return f'<path fill="{fill}" d="{pen.getCommands()}"/>', cx

def emblem(ox, oy):
    """200x200 card at (ox,oy); hard shadow; drawn bow pointing up; arrow tip breaks the frame."""
    T = lambda d: d
    return f'''<g transform="translate({ox},{oy})" stroke-linejoin="miter" stroke-miterlimit="10">
  <rect x="14" y="14" width="200" height="200" rx="12" fill="{INK}"/>
  <rect x="0" y="0" width="200" height="200" rx="12" fill="{PURPLE}" stroke="{INK}" stroke-width="{SW}"/>
  <!-- string, pulled taut in a deep V to the nock -->
  <polyline points="24,104 100,184 176,104" fill="none" stroke="{INK}" stroke-width="{SW}"/>
  <!-- bow limb: coral band, black outline -->
  <path d="M24,106 C24,62 58,48 100,48 C142,48 176,62 176,106" fill="none" stroke="{INK}" stroke-width="{14+2*SW}" stroke-linecap="round"/>
  <path d="M24,106 C24,62 58,48 100,48 C142,48 176,62 176,106" fill="none" stroke="{CORAL}" stroke-width="14" stroke-linecap="round"/>
  <!-- shaft -->
  <line x1="100" y1="186" x2="100" y2="20" stroke="{INK}" stroke-width="{SW}"/>
  <!-- arrowhead, breaking out of the card -->
  <polygon points="100,-30 128,20 72,20" fill="{YELLOW}" stroke="{INK}" stroke-width="{SW}"/>
  <!-- two vanes: Joshua and Caleb -->
  <polygon points="96,114 72,98 72,138 96,154" fill="{YELLOW}" stroke="{INK}" stroke-width="{SW}"/>
  <polygon points="104,114 128,98 128,138 104,154" fill="{CORAL}" stroke="{INK}" stroke-width="{SW}"/>
</g>'''

def tag(x, y, label, cap_px):
    """Flat coral tag with black outline holding a word."""
    t, w = text(label, 0, 0, cap_px, track=0.12)
    padx, pady = cap_px * 0.55, cap_px * 0.5
    W, H = w + 2 * padx, cap_px + 2 * pady
    t, _ = text(label, x + padx, y + pady + cap_px, cap_px, track=0.12)
    return (f'<rect x="{x}" y="{y}" width="{W:.1f}" height="{H:.1f}" rx="6" fill="{CORAL}" stroke="{INK}" stroke-width="{SW}"/>' + t), W, H

def svg(w, h, body, bg=True):
    b = f'<rect width="{w}" height="{h}" fill="{CREAM}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f'<title>The Joshua and Caleb Project</title>{b}{body}</svg>\n')

def save(name, s):
    open(os.path.join(OUT, name), 'w').write(s)

# --- horizontal lockup ---
def horizontal(bg=True):
    ex, ey = 60, 90
    tx = ex + 214 + 56
    l1, w1 = text("JOSHUA", tx, ey + 82, 82, track=0.02)
    l2, w2 = text("& CALEB", tx, ey + 82 + 30 + 82, 82, track=0.02)
    tg, tw, th = tag(tx, ey + 82 + 30 + 82 + 26, "PROJECT", 34)
    W = int(tx + max(w1, w2, tw) + 60)
    return svg(W, 400, emblem(ex, ey) + l1 + l2 + tg, bg)

# --- stacked lockup ---
def stacked(bg=True):
    cap = 70
    _, w1 = text("JOSHUA & CALEB", 0, 0, cap, track=0.02)
    W = int(w1 + 140)
    ex, ey = (W - 214) / 2 + 7, 80
    l1, _ = text("JOSHUA & CALEB", (W - w1) / 2, ey + 214 + 56 + cap, cap, track=0.02)
    _, tw, th = tag(0, 0, "PROJECT", 34)
    tg, _, _ = tag((W - tw) / 2, ey + 214 + 56 + cap + 28, "PROJECT", 34)
    H = int(ey + 214 + 56 + cap + 28 + th + 70)
    return svg(W, H, emblem(ex, ey) + l1 + tg, bg)

def icon(bg=True):
    return svg(300, 300, emblem(43, 60), bg)

save("jcp-logo-horizontal.svg", horizontal())
save("jcp-logo-horizontal-transparent.svg", horizontal(False))
save("jcp-logo-stacked.svg", stacked())
save("jcp-logo-stacked-transparent.svg", stacked(False))
save("jcp-icon.svg", icon())
save("jcp-icon-transparent.svg", icon(False))
print("ok")
