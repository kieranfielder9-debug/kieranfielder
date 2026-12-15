"""Generate the Joshua and Caleb Project graphics kit as SVG files.

Every shape follows the brand: flat colour, one even black outline per asset,
and a solid black offset shadow. Lettering is Archivo Black converted to paths,
so the files look the same everywhere.

Usage: python3 make_graphics.py path/to/ArchivoBlack-Regular.ttf out_dir
"""
import math, os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONT, OUT = sys.argv[1], sys.argv[2]
f = TTFont(FONT); GS = f.getGlyphSet(); CMAP = f.getBestCmap(); HM = f['hmtx']; CAP = f['OS/2'].sCapHeight or 700
CREAM, CORAL, PURPLE, YELLOW, INK = "#FFF4D6", "#FF6B4A", "#6C5CE7", "#FFD23F", "#111111"

def text(s, x, y, cap, fill=INK, track=0.02, anchor="start"):
    """Outlined text. y = baseline. Returns (svg, width)."""
    sc = cap / CAP
    w = sum(HM[CMAP[ord(c)]][0] * sc for c in s) + track * cap * (len(s) - 1)
    if anchor == "middle": x -= w / 2
    pen = SVGPathPen(GS); cx = 0
    for c in s:
        g = CMAP[ord(c)]
        GS[g].draw(TransformPen(pen, (sc, 0, 0, -sc, x + cx, y)))
        cx += HM[g][0] * sc + track * cap
    return f'<path fill="{fill}" d="{pen.getCommands()}"/>', w

class Art:
    """Collects shapes; each solid shape can cast the hard shadow."""
    def __init__(s, w, h, sw, sh):
        s.w, s.h, s.sw, s.sh, s.parts = w, h, sw, sh, []
    def el(s, tag, fill, shadow=True, stroke=True, extra="", **a):
        attrs = " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
        if shadow:
            s.parts.append(f'<{tag} {attrs} fill="{INK}" stroke="{INK}" stroke-width="{s.sw}" stroke-linejoin="round" transform="translate({s.sh} {s.sh})"{extra}/>')
        st = f' stroke="{INK}" stroke-width="{s.sw}" stroke-linejoin="round" stroke-linecap="round"' if stroke else ''
        s.parts.append(f'<{tag} {attrs} fill="{fill}"{st}{extra}/>')
    def line(s, pts, w=None, color=INK, dash=None, cap="round"):
        d = f' stroke-dasharray="{dash}"' if dash else ''
        s.parts.append(f'<polyline points="{" ".join(f"{x},{y}" for x, y in pts)}" fill="none" stroke="{color}" stroke-width="{w or s.sw}" stroke-linecap="{cap}" stroke-linejoin="round"{d}/>')
    def path(s, d, fill="none", shadow=False, w=None):
        if shadow: s.parts.append(f'<path d="{d}" fill="{INK}" stroke="{INK}" stroke-width="{w or s.sw}" stroke-linejoin="round" transform="translate({s.sh} {s.sh})"/>')
        s.parts.append(f'<path d="{d}" fill="{fill}" stroke="{INK}" stroke-width="{w or s.sw}" stroke-linejoin="round" stroke-linecap="round"/>')
    def raw(s, x): s.parts.append(x)
    def svg(s, title, bg=None):
        b = f'<rect width="{s.w}" height="{s.h}" fill="{bg}"/>' if bg else ''
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s.w} {s.h}" width="{s.w}" height="{s.h}">'
                f'<title>{title}</title>{b}{"".join(s.parts)}</svg>\n')

def save(name, svg):
    open(os.path.join(OUT, name + ".svg"), "w").write(svg)

def star(cx, cy, r1, r2, n, rot=-90):
    pts = []
    for i in range(n * 2):
        r = r1 if i % 2 == 0 else r2; a = math.radians(rot + i * 180 / n)
        pts.append(f"{cx + r * math.cos(a):.1f},{cy + r * math.sin(a):.1f}")
    return " ".join(pts)

def person(A, x, y, tunic, s=1.0, arms_up=False, walk=True, shadow=True):
    """A simple figure: round head, tunic, legs. (x, y) = feet centre."""
    sw = A.sw
    if walk: A.line([(x - 10 * s, y), (x - 2 * s, y - 34 * s), (x + 12 * s, y)], w=sw)
    else: A.line([(x - 8 * s, y), (x - 8 * s, y - 34 * s)], w=sw); A.line([(x + 8 * s, y), (x + 8 * s, y - 34 * s)], w=sw)
    if arms_up: A.line([(x - 14 * s, y - 70 * s), (x - 22 * s, y - 100 * s)], w=sw); A.line([(x + 14 * s, y - 70 * s), (x + 22 * s, y - 100 * s)], w=sw)
    A.el("path", tunic, shadow=shadow, d=f"M{x - 16 * s},{y - 32 * s} L{x - 11 * s},{y - 86 * s} L{x + 11 * s},{y - 86 * s} L{x + 16 * s},{y - 32 * s} Z")
    A.el("circle", CREAM, shadow=shadow, cx=x, cy=y - 104 * s, r=16 * s)

def grapes(A, cx, top, r=13, rows=(4, 3, 2, 1), leaf=True):
    A.line([(cx, top - 26), (cx, top)], w=A.sw)
    if leaf: A.el("path", YELLOW, shadow=False, d=f"M{cx},{top - 6} q24,-30 48,-8 q-22,22 -48,8 z")
    y = top + r
    for n in rows:
        for i in range(n):
            A.el("circle", PURPLE, shadow=False, cx=cx + (i - (n - 1) / 2) * r * 1.9, cy=y, r=r)
        y += r * 1.6

# ============ ILLUSTRATIONS ============

# 1. The good report: two spies carrying the grape cluster (Numbers 13:23)
A = Art(640, 420, 8, 10)
A.el("circle", YELLOW, cx=575, cy=70, r=40)
A.line([(40, 372), (600, 372)], w=8)
person(A, 150, 372, CORAL, s=1.8)
person(A, 490, 372, YELLOW, s=1.8)
A.el("rect", INK, shadow=False, stroke=False, x=110, y=218, width=420, height=12, rx=6)   # pole on the shoulders
grapes(A, 320, 256, r=16)
save("illustration-good-report", A.svg("Two spies carry a giant cluster of grapes on a pole"))

# 2. Giants in the land: a small figure stands firm before a huge shadow
A = Art(640, 420, 8, 10)
A.el("rect", PURPLE, x=40, y=40, width=560, height=332, rx=12)
A.el("circle", INK, shadow=False, cx=430, cy=118, r=56)
A.el("path", INK, shadow=False, d="M330,372 L350,190 Q430,160 510,190 L530,372 Z")
A.line([(340, 230), (290, 300)], w=26, color=INK); A.line([(520, 230), (570, 300)], w=26, color=INK)
A.line([(40, 372), (600, 372)], w=8)
person(A, 180, 372, CORAL, s=1.0, walk=False)
A.line([(200, 290), (232, 214)], w=8)                           # arm raising an arrow
A.el("polygon", YELLOW, shadow=False, points="238,196 246,226 222,216")
A.line([(232, 214), (214, 256)], w=8)
save("illustration-giants", A.svg("A small figure stands firm in front of a giant shadow"))

# 3. The land: a map with the journey from camp to city
A = Art(640, 420, 7, 10)
A.el("rect", CREAM, x=30, y=30, width=580, height=360, rx=10)
A.path("M150,30 C180,120 120,190 170,260 S150,360 170,390", fill="none", w=34)
A.raw(f'<path d="M150,30 C180,120 120,190 170,260 S150,360 170,390" fill="none" stroke="{PURPLE}" stroke-width="20" stroke-linecap="butt"/>')
A.line([(96, 330), (170, 300), (260, 316), (330, 250), (420, 230), (480, 150)], w=7, color=CORAL, dash="2 16")
A.el("polygon", YELLOW, points="60,350 96,290 132,350")                                  # tent
A.el("polygon", INK, shadow=False, stroke=False, points="88,350 96,326 104,350")
A.el("rect", CORAL, x=448, y=78, width=120, height=72)                                    # city walls
for i in range(5): A.el("rect", CORAL, shadow=False, x=448 + i * 26, y=62, width=16, height=18)
A.el("path", INK, shadow=False, stroke=False, d="M494,150 v-30 a14,14 0 0 1 28,0 v30 z")
grapes(A, 330, 240, r=9, rows=(3, 2, 1), leaf=False)
A.line([(268, 140), (300, 172)], w=10); A.line([(300, 140), (268, 172)], w=10)           # X marks the spot
A.el("circle", CREAM, cx=560, cy=330, r=32)                                               # compass
A.el("polygon", CORAL, shadow=False, points="560,302 570,330 560,326 550,330")
A.el("polygon", INK, shadow=False, stroke=False, points="560,358 570,330 560,334 550,330")
save("illustration-the-land", A.svg("A map of the journey from camp to the walled city"))

# 4. Your report: clipboard with ticks and a pencil
A = Art(480, 480, 8, 12)
A.el("rect", PURPLE, x=90, y=60, width=300, height=380, rx=14)
A.el("rect", CREAM, x=118, y=100, width=244, height=310, rx=6, shadow=False)
A.el("rect", INK, shadow=False, x=180, y=40, width=120, height=50, rx=8)
for i, done in enumerate([1, 1, 1, 0]):
    y = 140 + i * 66
    A.el("rect", YELLOW if done else CREAM, shadow=False, x=140, y=y, width=34, height=34, rx=4)
    if done: A.line([(147, y + 17), (155, y + 26), (168, y + 8)], w=7, color=INK)
    A.line([(192, y + 10), (330, y + 10)], w=8, color=INK); A.line([(192, y + 26), (290, y + 26)], w=6, color=INK)
A.el("path", YELLOW, d="M320,420 L420,300 L446,322 L346,442 Z")
A.el("path", CORAL, shadow=False, d="M420,300 L432,286 L458,308 L446,322 Z")
A.el("path", CREAM, shadow=False, d="M320,420 L346,442 L310,456 Z")
save("illustration-report", A.svg("A clipboard report with ticked boxes and a pencil"))

# 5. The twelve: ten in cream, two (Joshua and Caleb) stepping forward
A = Art(960, 260, 7, 8)
A.line([(20, 236), (940, 236)], w=7)
for i in range(12):
    x = 58 + i * 77; hero = i in (5, 6)
    person(A, x, 236 - (16 if hero else 0), CORAL if i == 5 else YELLOW if i == 6 else CREAM, s=1.5, walk=False, shadow=hero)
save("illustration-the-twelve", A.svg("Twelve figures; two step forward in colour"))

# 6. Page not found: the arrow missed
A = Art(640, 420, 8, 10)
A.line([(40, 360), (600, 360)], w=8)
for r, c in ((96, CORAL), (68, CREAM), (40, CORAL), (14, CREAM)):
    A.el("circle", c, shadow=(r == 96), cx=470, cy=200, r=r)
A.line([(470, 296), (470, 360)], w=12)
A.line([(96, 360), (236, 196)], w=12)
A.el("polygon", YELLOW, points="256,172 242,232 198,200")
A.el("polygon", CORAL, shadow=False, points="110,344 80,328 96,300 124,320")
A.el("polygon", YELLOW, shadow=False, points="126,326 112,296 138,278 146,306")
t, _ = text("?", 280, 180, 90, fill=PURPLE)
A.raw(f'<g transform="translate(6 6)">{text("?", 280, 180, 90, fill=INK)[0]}</g>' + t)
save("illustration-not-found", A.svg("An arrow stuck in the ground beside a target it missed"))

# ============ ICONS (120 x 120) ============
def icon(name, title, draw):
    A = Art(120, 120, 6, 5); draw(A); save("icon-" + name, A.svg(title))

icon("scripture", "Open book", lambda A: (
    A.el("path", CREAM, d="M60,34 Q38,24 14,30 V92 Q38,86 60,96 Z"),
    A.el("path", YELLOW, d="M60,34 Q82,24 106,30 V92 Q82,86 60,96 Z"),
    A.line([(24, 50), (48, 52)], w=5), A.line([(24, 66), (48, 68)], w=5), A.line([(72, 52), (96, 50)], w=5)))
icon("conversation", "Two speech bubbles", lambda A: (
    A.el("path", CORAL, d="M14,22 H70 V62 H36 L24,76 V62 H14 Z"),
    A.el("path", YELLOW, d="M50,48 H106 V88 H96 V102 L84,88 H50 Z")))
icon("compass", "Compass", lambda A: (
    A.el("circle", CREAM, cx=60, cy=60, r=44),
    A.el("polygon", CORAL, shadow=False, points="60,24 70,60 60,56 50,60"),
    A.el("polygon", PURPLE, shadow=False, points="60,96 70,60 60,64 50,60")))
icon("questions", "Question mark in a bubble", lambda A: (
    A.el("rect", PURPLE, x=16, y=16, width=88, height=80, rx=10),
    A.raw(text("?", 60, 82, 52, fill=CREAM, anchor="middle")[0])))
icon("time", "Clock", lambda A: (
    A.el("circle", YELLOW, cx=60, cy=60, r=44),
    A.line([(60, 34), (60, 60), (80, 70)], w=7)))
icon("grapes", "Grape cluster", lambda A: grapes(A, 54, 40, r=10, rows=(4, 3, 2, 1)))
icon("calling", "Arrow in a target", lambda A: (
    A.el("circle", CORAL, cx=56, cy=64, r=40), A.el("circle", CREAM, shadow=False, cx=56, cy=64, r=24),
    A.el("circle", CORAL, shadow=False, cx=56, cy=64, r=9),
    A.line([(56, 64), (102, 18)], w=6), A.el("polygon", YELLOW, shadow=False, points="94,14 108,12 106,26")))
icon("heart", "Heart", lambda A: A.el("path", CORAL, d="M60,98 C10,64 14,22 40,22 C52,22 58,32 60,38 C62,32 68,22 80,22 C106,22 110,64 60,98 Z"))
icon("steps", "Footprints walking forward", lambda A: (
    A.el("ellipse", YELLOW, cx=38, cy=84, rx=13, ry=20), *[A.el("circle", YELLOW, shadow=False, cx=26 + i * 8, cy=56 - (i % 2) * 2, r=5) for i in range(4)],
    A.el("ellipse", CORAL, cx=82, cy=56, rx=13, ry=20), *[A.el("circle", CORAL, shadow=False, cx=70 + i * 8, cy=28 - (i % 2) * 2, r=5) for i in range(4)]))
icon("community", "Three figures together", lambda A: (
    A.el("circle", CREAM, cx=30, cy=48, r=12), A.el("path", YELLOW, d="M14,98 V76 Q30,62 46,76 V98 Z"),
    A.el("circle", CREAM, cx=90, cy=48, r=12), A.el("path", PURPLE, d="M74,98 V76 Q90,62 106,76 V98 Z"),
    A.el("circle", CREAM, cx=60, cy=36, r=14), A.el("path", CORAL, d="M40,100 V72 Q60,54 80,72 V100 Z")))
icon("prayer", "Candle flame", lambda A: (
    A.el("rect", CREAM, x=44, y=56, width=32, height=50, rx=4),
    A.el("path", YELLOW, d="M60,20 C76,36 72,50 60,50 C48,50 44,36 60,20 Z"),
    A.line([(60, 50), (60, 58)], w=5)))
icon("arrow", "Arrow pointing up", lambda A: (
    A.el("polygon", YELLOW, points="60,10 90,50 30,50"), A.line([(60, 50), (60, 106)], w=8),
    A.el("polygon", CORAL, shadow=False, points="56,82 42,72 42,96 56,106"), A.el("polygon", CORAL, shadow=False, points="64,82 78,72 78,96 64,106")))

# ============ BADGES / STAMPS (260 x 260) ============
def badge(name, lines, fill, inner=CREAM, points=16):
    A = Art(260, 260, 7, 10)
    A.el("polygon", fill, points=star(130, 130, 116, 100, points))
    A.el("circle", inner, shadow=False, cx=130, cy=130, r=80)
    widest = max(text(l, 0, 0, 1)[1] for l in lines)
    cap = min(30, 118 / widest)
    tot = len(lines) * cap + (len(lines) - 1) * cap * .45; y = 130 - tot / 2 + cap
    for l in lines:
        A.raw(text(l, 130, y, cap, anchor="middle")[0]); y += cap * 1.45
    save("badge-" + name, A.svg(" ".join(lines).title()))
badge("good-report", ["GOOD", "REPORT"], CORAL)
badge("followed-fully", ["FOLLOWED", "FULLY"], YELLOW)
badge("twelve-of-twelve", ["12 OF 12", "DONE"], PURPLE, inner=YELLOW)
badge("first-report", ["FIRST", "REPORT"], YELLOW, inner=CREAM, points=12)
badge("seven-day-streak", ["7 DAY", "STREAK"], CORAL, inner=YELLOW, points=20)

# ============ PATTERNS AND DIVIDERS ============
A = Art(160, 160, 5, 4)
for (x, y, c) in ((40, 40, CORAL), (120, 120, YELLOW)):
    A.line([(x, y + 22), (x, y - 10)], w=5); A.el("polygon", c, shadow=False, points=f"{x},{y - 24} {x + 11},{y - 6} {x - 11},{y - 6}")
for (x, y) in ((120, 40), (40, 120)): A.el("rect", PURPLE, shadow=False, x=x - 7, y=y - 7, width=14, height=14, rx=2)
save("pattern-arrows", A.svg("Repeating pattern of arrows and squares"))

A = Art(1200, 48, 6, 0)
A.raw(f'<rect width="1200" height="48" fill="{YELLOW}"/>')
A.line([(i * 40, 34 if i % 2 else 14) for i in range(31)], w=6)
A.raw(f'<rect width="1200" height="48" fill="none" stroke="{INK}" stroke-width="8"/>')
save("divider-zigzag", A.svg("Yellow zigzag divider strip"))

A = Art(1200, 60, 6, 0)
A.raw(f'<path d="M0,0 H1200 V30 ' + " ".join(f"L{1200 - i * 40 - 20},54 L{1200 - (i + 1) * 40},30" for i in range(30)) + f' Z" fill="{CORAL}" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>')
save("divider-ticket-edge", A.svg("Coral ticket-edge divider"))

# ============ SOCIAL SHARE CARD (1200 x 630) ============
paper = ("<filter id='p'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/>"
         "<feColorMatrix values='0 0 0 0 .32  0 0 0 0 .24  0 0 0 0 .12  0 0 0 2.4 -1.35'/></filter>")
A = Art(1200, 630, 10, 14)
A.raw(f"<defs>{paper}</defs><rect width='1200' height='630' fill='{CREAM}'/><rect width='1200' height='630' filter='url(#p)' opacity='.5'/>")
A.raw(f'<rect x="0" y="0" width="1200" height="630" fill="none" stroke="{INK}" stroke-width="16"/>')
emb = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "logo", "jcp-icon-transparent.svg")).read()
inner = emb[emb.index("<g"):emb.rindex("</g>") + 4]
A.raw(f'<g transform="translate(60 170) scale(1.3)">{inner.replace("translate(43,60)", "translate(0,0)")}</g>')
x = 420
t, w = text("FAITH QUESTIONNAIRES · ONLINE", 0, 0, 18, track=.12)
A.el("rect", YELLOW, shadow=False, x=x, y=96, width=w + 36, height=44, rx=6)
A.raw(text("FAITH QUESTIONNAIRES · ONLINE", x + 18, 127, 18, track=.12)[0])
H = min(84, 720 / text("LOOK CLOSELY.", 0, 0, 1)[1])
A.raw(text("GO IN.", x, 170 + H * 1.25, H)[0]); A.raw(text("LOOK CLOSELY.", x, 170 + H * 2.55, H)[0])
_, w = text("REPORT BACK.", 0, 0, H)
A.el("rect", CORAL, x=x - 4, y=170 + H * 2.9, width=w + 36, height=H * 1.42, rx=8)
A.raw(text("REPORT BACK.", x + 14, 170 + H * 4.07, H)[0])
A.raw(text("THE JOSHUA AND CALEB PROJECT", x, 560, 22, track=.08)[0])
save("social-share-card", A.svg("The Joshua and Caleb Project: Go in. Look closely. Report back."))
print("done")
