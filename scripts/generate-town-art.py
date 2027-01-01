#!/usr/bin/env python3
"""Draws the per-town location artwork (public/images/locations/towns/<slug>.svg).

Same palette and 800x450 scene as the area artwork in public/images/locations/.
Each town gets one recognisable, checkable local feature (see LANDMARK below).
Run: python3 scripts/generate-town-art.py
"""
import os, math

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "images", "locations", "towns")
STONE, STONE_D, WIN, ROOF, GRASS, HILL, LEAF, TRUNK, WATER, CLOUD, SUN = (
    "#c9a27e", "#a77f5e", "#0a4a6b", "#a85f4a", "#3f6c58", "#4d7d69", "#6f9c86", "#a77f5e", "#5aa7cc", "#fffdf8", "#f4c97b")
GROUND = 340

def r(x, y, w, h, f, rx=0, extra=""): return f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" rx="{rx}" fill="{f}" {extra}/>'
def c(x, y, rad, f, extra=""): return f'<circle cx="{x:g}" cy="{y:g}" r="{rad:g}" fill="{f}" {extra}/>'
def poly(pts, f): return '<polygon points="' + " ".join(f"{a:g},{b:g}" for a, b in pts) + f'" fill="{f}"/>'
def tree(x, y, s=1.1):
    return (f'<g transform="translate({x:g} {y:g}) scale({s})">' + r(-3, -8, 6, 18, TRUNK) + c(0, -22, 18, LEAF) + c(-11, -12, 12, LEAF) + c(11, -12, 12, LEAF) + "</g>")
def cloud(x, y, s): return (f'<g transform="translate({x} {y}) scale({s})" fill="{CLOUD}" opacity=".85">' + c(0, 0, 18, CLOUD) + c(24, -8, 24, CLOUD) + c(52, 0, 16, CLOUD) + r(-18, 0, 86, 18, CLOUD, 9) + "</g>")
def windows(x, y, w, h, cols=3, rows=3):
    out = []
    for i in range(cols):
        for j in range(rows):
            out.append(r(x + 8 + i * (w - 16 - 8) / max(cols - 1, 1), y + 14 + j * ((h - 30) / max(rows, 1)), 8, 12, WIN, 1))
    return "".join(out)
def tenement(x, w, h, cols=3):
    rows = max(int((h - 20) // 24), 1)
    return r(x, GROUND - h, w, h, STONE) + r(x - 2, GROUND - h - 6, w + 4, 8, "#8a6a4e") + windows(x, GROUND - h, w, h, cols, rows)
def house(x, w=46, h=34, col="#ecd9b8"):
    return r(x, GROUND - h, w, h, col) + poly([(x - 4, GROUND - h), (x + w / 2, GROUND - h - 22), (x + w + 4, GROUND - h)], ROOF) + r(x + w / 2 - 5, GROUND - 18, 10, 18, WIN) + r(x + 6, GROUND - 26, 9, 9, WIN, 1) + r(x + w - 15, GROUND - 26, 9, 9, WIN, 1)
def arch_win(x, y, w, h): return f'<path d="M{x:g} {y+h:g}V{y+w/2:g}a{w/2:g} {w/2:g} 0 0 1 {w:g} 0V{y+h:g}Z" fill="{WIN}"/>'
def battlements(x, y, w, f, n=None):
    n = n or int(w // 12); step = w / n
    return "".join(r(x + i * step + 1, y - 8, step * .55, 8, f) for i in range(n))
def keep(x, w, h, f=STONE):
    return (r(x, GROUND - h, w, h, f) + battlements(x, GROUND - h, w, f) + r(x + w / 2 - 6, GROUND - 26, 12, 26, "#6b4a35", 6) +
            "".join(r(x + 12 + i * ((w - 36) / 2), GROUND - h + 22, 6, 18, WIN, 2) for i in range(3)))
def water_band(y=GROUND - 22, h=24): return r(0, y, 800, h, WATER, 0, 'opacity=".55"')

def sc_abbey():  # Paisley Abbey: long nave, west tower with battlements
    return (r(230, GROUND - 78, 330, 78, STONE) + poly([(230, GROUND - 78), (395, GROUND - 120), (560, GROUND - 78)], "#8a6a4e") +
            "".join(arch_win(250 + i * 42, GROUND - 62, 20, 44) for i in range(7)) +
            r(150, GROUND - 150, 84, 150, STONE) + battlements(150, GROUND - 150, 84, STONE, 7) + arch_win(180, GROUND - 120, 24, 50) + tree(110, GROUND - 4, 1.3) + tree(610, GROUND - 4, 1.2) + tree(670, GROUND - 4, 1))
def sc_mausoleum():  # Hamilton Mausoleum: portico + dome
    return (r(280, GROUND - 90, 230, 90, STONE) + r(250, GROUND - 14, 290, 14, "#8a6a4e") + r(300, GROUND - 130, 190, 44, STONE) +
            f'<path d="M310 {GROUND-130}a85 85 0 0 1 170 0Z" fill="#6f9c86"/>' + r(392, GROUND - 232, 6, 22, "#8a6a4e") +
            "".join(r(300 + i * 40, GROUND - 82, 12, 68, "#e8d3b0") for i in range(6)) + tree(190, GROUND - 4, 1.4) + tree(640, GROUND - 4, 1.4) + tree(700, GROUND - 4, 1.1))
def sc_crane():  # Clydebank: Titan Crane over the river + clock tower
    rd = "#b85c3c"
    return (water_band(GROUND - 30, 32) + r(330, GROUND - 200, 14, 200, rd) + r(430, GROUND - 200, 14, 200, rd) + r(330, GROUND - 210, 114, 16, rd) +
            r(250, GROUND - 238, 340, 14, rd) + poly([(330, GROUND - 224), (387, GROUND - 270), (444, GROUND - 224)], rd) + r(582, GROUND - 238, 22, 70, "#8a6a4e") + r(244, GROUND - 238, 8, 120, WIN) +
            r(120, GROUND - 100, 40, 100, STONE) + poly([(116, GROUND - 100), (140, GROUND - 140), (164, GROUND - 100)], "#8a6a4e") + c(140, GROUND - 72, 11, "#fffdf8") + tree(680, GROUND - 4, 1.2))
def sc_clocktower():  # Rutherglen: Town Hall clock tower
    return (tenement(100, 120, 90, 4) + r(300, GROUND - 120, 200, 120, STONE) + arch_win(330, GROUND - 90, 26, 60) + arch_win(440, GROUND - 90, 26, 60) +
            r(370, GROUND - 230, 60, 230, STONE) + c(400, GROUND - 190, 18, "#fffdf8") + r(399, GROUND - 202, 2, 14, WIN) + r(400, GROUND - 190, 10, 2, WIN) +
            poly([(364, GROUND - 230), (400, GROUND - 292), (436, GROUND - 230)], "#8a6a4e") + tree(580, GROUND - 4, 1.4) + tree(650, GROUND - 4, 1.2))
def sc_deancastle():  # Kilmarnock: Dean Castle keep
    return keep(300, 170, 170) + r(270, GROUND - 120, 40, 120, STONE) + poly([(262, GROUND - 120), (290, GROUND - 156), (318, GROUND - 120)], ROOF) + tree(150, GROUND - 4, 1.4) + tree(560, GROUND - 4, 1.4) + tree(630, GROUND - 4, 1.1)
def sc_towerhouse():  # Motherwell: Dalzell-style tower house in woods
    return (keep(330, 110, 160) + r(440, GROUND - 110, 70, 110, STONE) + poly([(436, GROUND - 110), (475, GROUND - 146), (514, GROUND - 110)], ROOF) +
            "".join(tree(60 + i * 62, GROUND - 4, 1.2 + (i % 3) * .15) for i in range(5)) + "".join(tree(560 + i * 62, GROUND - 4, 1.2 + (i % 2) * .2) for i in range(4)))
def sc_stirling():  # Stirling Castle on its crag + Wallace Monument
    crag = poly([(180, GROUND), (260, GROUND - 120), (340, GROUND - 160), (520, GROUND - 150), (570, GROUND - 100), (620, GROUND)], "#8a7a68")
    cas = r(300, GROUND - 226, 220, 66, STONE) + battlements(300, GROUND - 226, 220, STONE) + r(340, GROUND - 262, 40, 40, STONE) + poly([(334, GROUND - 262), (360, GROUND - 296), (386, GROUND - 262)], ROOF) + "".join(arch_win(400 + i * 32, GROUND - 214, 12, 30) for i in range(3))
    mon = f'<path d="M690 {GROUND}L700 {GROUND-150}H724L734 {GROUND}Z" fill="{STONE}"/>' + r(694, GROUND - 170, 36, 20, STONE) + battlements(694, GROUND - 170, 36, STONE, 4)
    return crag + cas + mon + tree(130, GROUND - 4, 1.3) + tree(650, GROUND - 4, 1.1)
def sc_kelpies():  # Falkirk: the Kelpies
    def head(x, flip):
        s = -1 if flip else 1
        return (f'<g transform="translate({x} {GROUND}) scale({s} 1)" fill="#8fa3ad">' + poly([(-40, 0), (-24, -150), (-6, -250), (30, -300), (56, -290), (66, -266), (40, -238), (28, -186), (36, 0)], "#8fa3ad") +
                poly([(30, -300), (34, -328), (46, -296)], "#8fa3ad") + c(48, -272, 3.5, "#2c4a5a") + "".join(f'<path d="M{-30+i*10} {-20-i*30}L{20+i*4} {-60-i*30}" stroke="#6b8794" stroke-width="2"/>' for i in range(6)) + "</g>")
    return water_band(GROUND - 16, 18) + head(300, False) + head(500, True) + tree(120, GROUND - 4, 1.3) + tree(700, GROUND - 4, 1.2)
def sc_bridge():  # Ayr: Brig o' Doon
    br = (f'<path fill-rule="evenodd" fill="{STONE}" d="M180 {GROUND}V{GROUND-60}Q400 {GROUND-150} 620 {GROUND-60}V{GROUND}ZM270 {GROUND}A130 95 0 0 1 530 {GROUND}Z"/>'
          + r(180, GROUND - 66, 440, 8, "#8a6a4e"))
    return water_band(GROUND - 8, 12) + br + tree(130, GROUND - 4, 1.4) + tree(670, GROUND - 4, 1.3) + tree(730, GROUND - 4, 1.1)
def sc_canal():  # Coatbridge/Airdrie: chimney, canal, terraces
    return (water_band(GROUND - 14, 16) + r(560, GROUND - 230, 26, 230, "#b0603f") + r(554, GROUND - 238, 38, 12, "#8a4630") + r(430, GROUND - 70, 180, 70, STONE) + poly([(424, GROUND - 70), (520, GROUND - 100), (616, GROUND - 70)], "#8a6a4e") +
            tenement(120, 90, 100, 3) + tenement(224, 80, 80, 3) + tree(360, GROUND - 4, 1.2) + tree(700, GROUND - 4, 1.2))
def sc_hillside():  # Greenock: hillside homes above the Clyde, small ferry
    hill = poly([(0, GROUND), (0, GROUND - 190), (200, GROUND - 230), (420, GROUND - 120), (560, GROUND)], HILL)
    hs = "".join(f'<g transform="translate({20+i*62+j*18} {-(i*12)-j*34}) ">{house(0,34,26)}</g>' for j in range(3) for i in range(5))
    ferry = r(560, GROUND - 22, 120, 14, "#fffdf8") + r(590, GROUND - 40, 60, 18, "#fffdf8") + r(620, GROUND - 56, 10, 16, ROOF)
    return hill + hs + water_band(GROUND - 20, 22) + ferry + tree(730, GROUND - 4, 1.2)
def sc_woodland():  # Bearsden/Milngavie: woodland + West Highland Way marker
    ob = f'<path d="M600 {GROUND}L606 {GROUND-110}L622 {GROUND-110}L628 {GROUND}Z" fill="#8a8f93"/>' + poly([(606, GROUND - 110), (614, GROUND - 130), (622, GROUND - 110)], "#8a8f93") + r(626, GROUND - 90, 60, 16, "#a77f5e") + poly([(686, GROUND - 90), (704, GROUND - 82), (686, GROUND - 74)], "#a77f5e")
    path = f'<path d="M520 {GROUND}Q580 {GROUND-30} 700 {GROUND-20}L720 {GROUND}Z" fill="#e8d3b0"/>'
    return "".join(tree(40 + i * 58, GROUND - 4, 1.3 + (i % 3) * .2) for i in range(8)) + house(480, 50, 36) + path + ob + tree(740, GROUND - 4, 1.2)
def sc_glen():  # Newton Mearns/Giffnock: park glen with waterfall + villas
    rocks = poly([(300, GROUND), (330, GROUND - 130), (470, GROUND - 130), (500, GROUND)], "#8a8f93")
    fall = "".join(r(372 + i * 14, GROUND - 130, 7, 120, "#ffffff", 3, 'opacity=".9"') for i in range(4))
    return rocks + fall + r(320, GROUND - 14, 160, 14, WATER, 0, 'opacity=".7"') + tree(240, GROUND - 4, 1.5) + tree(560, GROUND - 4, 1.5) + house(60, 52, 40) + house(130, 46, 34, "#e8d3b0") + house(620, 52, 40) + house(690, 46, 34, "#e8d3b0")
def sc_newtown():  # Cumbernauld: Campsie hills behind low flat-roofed blocks + walkway
    hills = poly([(0, GROUND), (0, GROUND - 120), (160, GROUND - 190), (320, GROUND - 130), (520, GROUND - 200), (800, GROUND - 110), (800, GROUND)], "#5d8a76")
    blk = r(170, GROUND - 90, 280, 90, "#d9c6a8") + r(170, GROUND - 96, 280, 8, "#8a6a4e") + "".join(r(184 + i * 34, GROUND - 74 + (k * 28), 22, 14, WIN, 1) for i in range(8) for k in range(2)) + r(450, GROUND - 56, 130, 10, "#8a6a4e") + r(580, GROUND - 100, 70, 100, "#d9c6a8") + r(574, GROUND - 106, 82, 8, "#8a6a4e")
    return hills + blk + house(690, 46, 34) + tree(120, GROUND - 4, 1.3) + tree(670, GROUND - 4, 1.0)
def sc_university():  # West End: university tower on Gilmorehill + bay-windowed tenements
    hill = poly([(0, GROUND), (120, GROUND - 120), (300, GROUND - 140), (460, GROUND - 100), (560, GROUND)], HILL)
    tow = r(330, GROUND - 270, 46, 150, STONE) + r(324, GROUND - 130, 58, 20, STONE) + poly([(330, GROUND - 270), (353, GROUND - 330), (376, GROUND - 270)], "#6f9c86") + "".join(r(336 + i * 14, GROUND - 250, 6, 28, WIN, 2) for i in range(3)) + r(280, GROUND - 190, 40, 70, STONE) + poly([(276, GROUND - 190), (300, GROUND - 228), (324, GROUND - 190)], "#6f9c86")
    return hill + tow + tenement(540, 80, 110, 3) + tenement(626, 90, 90, 3) + tenement(10, 70, 70, 2) + tree(480, GROUND - 4, 1.3) + tree(740, GROUND - 4, 1.1)
def sc_southside():  # Southside: tenement terraces + Queen's Park trees
    return tenement(40, 110, 130, 4) + tenement(158, 100, 110, 3) + tenement(266, 110, 120, 4) + tree(470, GROUND - 4, 1.6) + tree(540, GROUND - 4, 1.4) + tree(610, GROUND - 4, 1.7) + tree(690, GROUND - 4, 1.3) + r(500, GROUND - 160, 3, 60, "#8a6a4e")
def sc_park():  # East Kilbride: new-town houses beside a wooded park and burn
    return "".join(tree(40 + i * 56, GROUND - 4, 1.3 + (i % 3) * .2) for i in range(6)) + water_band(GROUND - 10, 12) + house(430, 50, 36) + house(500, 54, 38, "#e8d3b0") + house(578, 50, 36) + house(650, 56, 40, "#e8d3b0") + tree(740, GROUND - 4, 1.2)

def sc_townhall():  # Renfrew: Town Hall clock tower and spire beside the Clyde
    return (water_band(GROUND - 20, 22) + r(270, GROUND - 110, 260, 110, STONE) + "".join(arch_win(292 + i * 48, GROUND - 86, 22, 52) for i in range(5)) +
            r(372, GROUND - 250, 56, 140, STONE) + c(400, GROUND - 214, 17, "#fffdf8") + r(399, GROUND - 226, 2, 13, WIN) + r(400, GROUND - 214, 9, 2, WIN) +
            poly([(366, GROUND - 250), (400, GROUND - 330), (434, GROUND - 250)], "#6f9c86") + tenement(110, 100, 86, 3) + tree(600, GROUND - 4, 1.3) + tree(670, GROUND - 4, 1.1))
def sc_dunfermline():  # Dunfermline Abbey: long nave with round-arched windows, square west tower
    return (r(180, GROUND - 84, 380, 84, STONE) + poly([(180, GROUND - 84), (370, GROUND - 124), (560, GROUND - 84)], "#8a6a4e") +
            "".join(arch_win(204 + i * 46, GROUND - 66, 20, 46) for i in range(8)) +
            r(560, GROUND - 190, 90, 190, STONE) + battlements(560, GROUND - 190, 90, STONE, 8) + arch_win(590, GROUND - 150, 30, 60) + r(556, GROUND - 16, 98, 16, "#8a6a4e") +
            tree(110, GROUND - 4, 1.3) + tree(700, GROUND - 4, 1.2) + tree(150, GROUND - 4, 1.0))
def sc_riverpath():  # Livingston: houses among trees beside a river path and footbridge
    bridge = r(330, GROUND - 40, 150, 8, "#8a6a4e") + r(340, GROUND - 32, 4, 32, "#8a6a4e") + r(466, GROUND - 32, 4, 32, "#8a6a4e") + r(330, GROUND - 60, 150, 3, "#8a6a4e") + r(330, GROUND - 60, 3, 20, "#8a6a4e") + r(477, GROUND - 60, 3, 20, "#8a6a4e")
    return (water_band(GROUND - 16, 18) + bridge + house(60, 52, 40) + house(130, 46, 34, "#e8d3b0") + house(580, 52, 40) + house(650, 46, 34, "#e8d3b0") + tree(260, GROUND - 4, 1.5) + tree(520, GROUND - 4, 1.5) + tree(30, GROUND - 4, 1.1))

SCENES = {
    "paisley": ("#bfdcea", sc_abbey), "hamilton": ("#bfdcea", sc_mausoleum), "clydebank": ("#c9e1ec", sc_crane), "rutherglen-cambuslang": ("#bfdcea", sc_clocktower),
    "kilmarnock": ("#bfdcea", sc_deancastle), "motherwell-wishaw": ("#c9e1ec", sc_towerhouse), "stirling": ("#c9e1ec", sc_stirling), "falkirk-grangemouth": ("#cfe3ec", sc_kelpies),
    "ayr": ("#bfdcea", sc_bridge), "coatbridge-airdrie": ("#c9e1ec", sc_canal), "greenock-gourock": ("#bfdcea", sc_hillside), "bearsden-milngavie": ("#bfdcea", sc_woodland),
    "newton-mearns-giffnock": ("#bfdcea", sc_glen), "cumbernauld": ("#c9e1ec", sc_newtown), "west-end-glasgow": ("#bfdcea", sc_university), "southside-glasgow": ("#bfdcea", sc_southside),
    "east-kilbride": ("#bfdcea", sc_park),
    "renfrew": ("#bfdcea", sc_townhall), "dunfermline": ("#c9e1ec", sc_dunfermline), "livingston": ("#bfdcea", sc_riverpath),
}

def build(slug, sky, fn):
    bg = (f'<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{sky}"/><stop offset="1" stop-color="#f8efdc"/></linearGradient></defs>'
          + r(0, 0, 800, 450, "url(#s)") + c(120, 95, 40, SUN) + cloud(90, 80, 1) + cloud(560, 60, .8)
          + f'<path d="M0 {GROUND-40}Q130 {GROUND-130} 300 {GROUND-70}T560 {GROUND-90}T800 {GROUND-105}V450H0Z" fill="{WATER}" opacity=".45"/>'
          + f'<path d="M0 {GROUND-90}Q90 {GROUND-190} 210 {GROUND-120}T450 {GROUND-150}Q620 {GROUND-220} 800 {GROUND-140}V450H0Z" fill="{HILL}" opacity=".8"/>'
          + r(0, GROUND, 800, 110, GRASS))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">{bg}{fn()}{r(0, GROUND, 800, 4, "#2f5444")}</svg>'

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for slug, (sky, fn) in SCENES.items():
        open(os.path.join(OUT, slug + ".svg"), "w").write(build(slug, sky, fn))
    print(len(SCENES), "written to", os.path.abspath(OUT))
