"""Campus Reino — Praça do Mercado (hero piece): cobbled plaza, Árvore do Núcleo, market stalls, lanterns, roads.

Run: blender -b -P assets/blender/build_campus_reino_market.py -- --version v1
Blender coords: Z up. Three.js (x, y, z) = Blender (x, z, -y).
"""
import sys, pathlib, math, random
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from campus_reino_kit import *

reset(); rnd = random.Random(7)

# Layout (SLOTS3, GATE3, river) lives in campus_reino_kit.
ROADS = [(x, -z) for x, z in SLOTS3.values()] + [(GATE3[0], -GATE3[1])]
PLANTER_R = 2.35; STONES = ['StoneA', 'StoneB', 'StoneC', 'StoneD']
road_angles = sorted(math.atan2(y, x) for x, y in ROADS)

def near_road(angle, r, half_width):
    for a in road_angles:
        d = (angle - a + math.pi) % math.tau - math.pi
        if abs(math.sin(d)) * r < half_width and math.cos(d) > 0: return True
    return False

# ---------------------------------------------------------------- ground
cyl('Grout', (0, 0, .0), PLAZA_R + .25, PLAZA_R + .25, .04, segs=96, smooth=False)
r = PLANTER_R + .55
while r < PLAZA_R - .15:
    n = max(8, int(math.tau * r / .36)); phase = rnd.random()
    for i in range(n):
        a = (i + phase) / n * math.tau
        w = math.tau * r / n * .9
        box(rnd.choice(STONES), (r * math.cos(a), r * math.sin(a), .04 + rnd.uniform(0, .015)), (.3, w, .07 + rnd.uniform(0, .02)),
            rot=(0, 0, a + rnd.uniform(-.06, .06)), bevel=.03, smooth=True)
    r += .33
# curb ring
n = int(math.tau * PLAZA_R / .62)
for i in range(n):
    a = i / n * math.tau
    if near_road(a, PLAZA_R, 1.05): continue
    box('WallStone', (PLAZA_R * math.cos(a), PLAZA_R * math.sin(a), .07), (.42, .58, .16), rot=(0, 0, a), bevel=.04, smooth=True)

# roads: staggered cobbles from plaza edge to each room platform
for x, y in ROADS:
    L = math.hypot(x, y); a = math.atan2(y, x); u = Vector((math.cos(a), math.sin(a), 0)); v = Vector((-u.y, u.x, 0))
    end = min(L - 2.2, 34); s = PLAZA_R - .1; row = 0
    while s < end:
        width = 2.1 if end - s > 3 else 2.1 * max(.35, (end - s) / 3)
        k = 6; off = (row % 2) * .5
        for j in range(k):
            t = ((j + off) / k - .5) * width
            if abs(t) > width / 2: continue
            p = u * s + v * t
            if river_dist(p.x, p.y) < RIVER_W / 2 + 2.6: continue
            box(rnd.choice(STONES), (p.x, p.y, .03 + rnd.uniform(0, .012)), (.32, width / k * .88, .06), rot=(0, 0, a + rnd.uniform(-.08, .08)), bevel=.03, smooth=True)
        for side in (-1, 1):
            p = u * s + v * side * (width / 2 + .16)
            if river_dist(p.x, p.y) < RIVER_W / 2 + 2.6: continue
            if rnd.random() < .5: box('GrassDark', (p.x, p.y, .0), (.34, .2, .05), rot=(0, 0, a), bevel=.02)
        s += .36; row += 1

# ---------------------------------------------------------------- planter + rune ring
n = 22
for i in range(n):
    a = i / n * math.tau
    if abs((a + math.pi / 2 + math.pi) % math.tau - math.pi) < .2: continue   # gap facing the tree-house door
    box('WallStone', (PLANTER_R * math.cos(a), PLANTER_R * math.sin(a), .3), (.42, math.tau * PLANTER_R / n * .97, .58), rot=(0, 0, a), bevel=.05, smooth=True)
    box('WallCap', ((PLANTER_R + .02) * math.cos(a), (PLANTER_R + .02) * math.sin(a), .63), (.52, math.tau * PLANTER_R / n * 1.0, .1), rot=(0, 0, a), bevel=.035, smooth=True)
cyl('Soil', (0, 0, .42), PLANTER_R - .12, PLANTER_R - .12, .2, segs=48, smooth=False)
for i in range(40):
    a = rnd.random() * math.tau; rr = rnd.uniform(1.1, PLANTER_R - .35)
    blob(rnd.choice(['Grass', 'GrassDark', 'LeafC']), (rr * math.cos(a), rr * math.sin(a), .56), rnd.uniform(.14, .26), scale=(1, 1, .55), sub=1, amp=.25, seed=i)
for i in range(18):
    a = rnd.random() * math.tau; rr = rnd.uniform(1.3, PLANTER_R - .3)
    blob(rnd.choice(['FlowerPink', 'FlowerYellow', 'FlowerWhite', 'FlowerBlue']), (rr * math.cos(a), rr * math.sin(a), .66), .07, sub=1, amp=.1, seed=100 + i)
# arcane rune ring inlaid in the floor
lathe('Arcane', [(PLANTER_R + .3, .08), (PLANTER_R + .3, .095), (PLANTER_R + .38, .095), (PLANTER_R + .38, .08)], segs=96, smooth=False, cap=False)
for i in range(24):
    a = (i + .5) / 24 * math.tau; rr = PLANTER_R + .2
    p = (rr * math.cos(a), rr * math.sin(a), .088)
    kind = i % 3
    if kind == 0: box('Arcane', p, (.04, .16, .012), rot=(0, 0, a))
    elif kind == 1: box('Arcane', p, (.12, .04, .012), rot=(0, 0, a + .6))
    else: box('Arcane', p, (.09, .09, .012), rot=(0, 0, a + math.pi / 4))

# ---------------------------------------------------------------- Árvore do Núcleo (tree-house)
from campus_reino_treehouse import build_treehouse
build_treehouse(rnd)

# hanging crystal lanterns from the canopy
for k in range(6):
    a = k / 6 * math.tau + .2; rr = rnd.uniform(2.4, 3.2); top = 6.4 + rnd.uniform(-.2, .4); h = rnd.uniform(.9, 1.4)
    p = Vector((math.cos(a) * rr, math.sin(a) * rr, top))
    cyl('Iron', p - Vector((0, 0, h / 2)), .012, .012, h, segs=5)
    blob('Crystal', p - Vector((0, 0, h + .16)), .13, scale=(1, 1, 1.9), sub=0, amp=0, seed=300 + k, smooth=False)
# floating motes around the trunk
for k in range(14):
    a = rnd.random() * math.tau; rr = rnd.uniform(1.4, 2.6); z = rnd.uniform(1.4, 3.6)
    blob('Arcane', (math.cos(a) * rr, math.sin(a) * rr, z), .035, sub=1, amp=0, seed=400 + k)

# ---------------------------------------------------------------- market stalls
CLOTHS = [('ClothRed', 'ClothCream'), ('ClothTeal', 'ClothCream'), ('ClothMustard', 'ClothRed'), ('ClothIndigo', 'ClothMustard'), ('ClothPlum', 'ClothCream'), ('ClothTeal', 'ClothMustard')]
GOODS = ['fruit', 'pumpkin', 'cloth', 'crystal', 'pots', 'fruit']

def stall(angle, radius, idx):
    W, D = 2.5, 1.5
    face = Matrix.Translation((radius * math.cos(angle), radius * math.sin(angle), 0)) @ Matrix.Rotation(angle - math.pi / 2, 4, 'Z')
    # local: +Y points away from the tree, front at -Y
    c1, c2 = CLOTHS[idx % len(CLOTHS)]
    box('WoodDark', (0, 0, .07), (W + .2, D + .2, .12), bevel=.03, parent=face)
    for sx in (-1, 1):
        for sy, h in ((-1, 2.25), (1, 2.6)):
            box('Wood', (sx * W / 2, sy * D / 2, h / 2), (.13, .13, h), bevel=.02, parent=face)
    box('Wood', (0, -D / 2 + .1, .55), (W - .1, .5, .9), bevel=.03, parent=face)              # counter
    box('WoodDark', (0, -D / 2 + .1, 1.02), (W + .05, .62, .07), bevel=.02, parent=face)       # counter top
    box('WoodDark', (0, D / 2 - .1, 1.3), (W - .2, .3, .06), bevel=.015, parent=face)          # back shelf
    box('WoodDark', (0, D / 2 - .1, 1.75), (W - .2, .3, .06), bevel=.015, parent=face)
    # striped awning sloping toward the plaza + scalloped valance
    stripes = 7; slope = math.atan2(2.62 - 2.08, D + .55); length = math.hypot(D + .55, .54)
    for k in range(stripes):
        x = ((k + .5) / stripes - .5) * (W + .35)
        box(c1 if k % 2 == 0 else c2, (x, -.27, 2.37), ((W + .35) / stripes, length, .045), rot=(slope, 0, 0), parent=face)
    for k in range(stripes * 2):
        x = ((k + .5) / (stripes * 2) - .5) * (W + .35)
        blob(c1 if (k // 2) % 2 == 0 else c2, (x, -D / 2 - .53, 2.0), .1, scale=(.95, .25, 1.2), sub=1, amp=0, seed=k, parent=face)
    # hanging sign with a rune
    box('Wood', (W / 2 + .05, -D / 2 - .45, 1.75), (.05, .5, .34), bevel=.015, parent=face)
    box('Arcane' if GOODS[idx] == 'crystal' else 'ClothCream', (W / 2 + .08, -D / 2 - .45, 1.75), (.02, .22, .16), parent=face)
    cyl('Iron', (W / 2, -D / 2 - .3, 2.0), .012, .012, .5, segs=5, rot=(math.pi / 2, 0, 0), parent=face)
    goods(GOODS[idx], face, W, D, idx)
    # barrels + crates + sacks beside the stall
    for j, (x, y) in enumerate(((W / 2 + .55, .25), (W / 2 + .5, -.45))):
        if (idx + j) % 2 == 0:
            lathe('Wood', [(.28, 0), (.33, .2), (.35, .38), (.33, .56), (.28, .74)], at=(x, y, .01), segs=14, parent=face)
            for z in (.12, .62): lathe('Iron', [(.3, z), (.315, z), (.315, z + .04), (.3, z + .04)], at=(x, y, .01), segs=14, parent=face)
        else:
            box('Wood', (x, y, .25), (.5, .5, .48), rot=(0, 0, .2 * j), bevel=.03, parent=face)
            box('WoodDark', (x, y, .25), (.52, .1, .5), rot=(0, 0, .2 * j), parent=face)
    blob('Sack', (-W / 2 - .45, -.1, .28), .3, scale=(1, .9, 1.05), sub=2, amp=.08, seed=idx, parent=face)
    blob('Sack', (-W / 2 - .4, .45, .22), .25, scale=(1, .95, .95), sub=2, amp=.08, seed=idx + 9, parent=face)

def goods(kind, face, W, D, idx):
    y0 = -D / 2 + .1; z0 = 1.06
    if kind == 'fruit':
        for b in range(3):
            x = (b - 1) * .72
            box('Wood', (x, y0, z0 + .07), (.6, .44, .14), bevel=.015, parent=face)
            for k in range(9):
                blob('Apple' if (b + idx) % 2 == 0 else 'FlowerYellow', (x + (k % 3 - 1) * .16, y0 + (k // 3 - 1) * .12, z0 + .17), .075, sub=1, amp=.05, seed=k + b * 9, parent=face)
    elif kind == 'pumpkin':
        for k in range(5):
            blob('Pumpkin', ((k - 2) * .42, y0, z0 + .12), .17 + .03 * (k % 2), scale=(1.15, 1.15, .78), sub=2, amp=.06, freq=4, seed=k, parent=face)
    elif kind == 'cloth':
        for k, c in enumerate(['ClothRed', 'ClothTeal', 'ClothMustard', 'ClothIndigo', 'ClothPlum']):
            cyl(c, ((k - 2) * .4, y0, z0 + .12), .11, .11, .44, segs=12, rot=(0, math.pi / 2, .1 * k), parent=face)
    elif kind == 'crystal':
        for k in range(6):
            blob('Crystal', ((k - 2.5) * .34, y0, z0 + .17), .09, scale=(1, 1, 2.0), sub=0, amp=0, seed=k, rot=(0, .2 * (k % 3 - 1), k), smooth=False, parent=face)
        for k in range(4):
            blob('Crystal', ((k - 1.5) * .5, D / 2 - .1, 1.45), .07, scale=(1, 1, 1.8), sub=0, amp=0, seed=k + 20, smooth=False, parent=face)
    elif kind == 'pots':
        for k in range(5):
            lathe('Pot', [(.08, 0), (.15, .08), (.16, .18), (.09, .28), (.1, .33)], at=((k - 2) * .42, y0, z0), segs=14, parent=face)
    for k in range(4):  # back shelf jars
        lathe('Pot', [(.05, 0), (.08, .06), (.08, .14), (.05, .18)], at=((k - 1.5) * .5, D / 2 - .1, 1.33), segs=10, parent=face)

gaps = []
for a, b in zip(road_angles, road_angles[1:] + [road_angles[0] + math.tau]):
    gaps.append(((a + b) / 2, b - a))
for i, (a, span) in enumerate(gaps):
    stall(a, 5.85, i)

# ---------------------------------------------------------------- lanterns, benches, greenery
def lamp(x, y, rot):
    f = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rot, 4, 'Z')
    cyl('Iron', (0, 0, .08), .16, .2, .16, segs=8, parent=f)
    cyl('Iron', (0, 0, 1.45), .045, .055, 2.7, segs=8, parent=f)
    box('Iron', (.22, 0, 2.72), (.5, .05, .05), parent=f)
    cyl('Iron', (.42, 0, 2.62), .11, .11, .04, segs=6, parent=f)
    cyl('LanternGlow', (.42, 0, 2.48), .085, .085, .24, segs=6, smooth=False, parent=f)
    cyl('Iron', (.42, 0, 2.33), .1, .07, .06, segs=6, parent=f)
    cyl('Iron', (.42, 0, 2.66), .02, .13, .12, segs=6, parent=f)

for a in road_angles:
    for side in (-1, 1):
        p = Vector((math.cos(a), math.sin(a), 0)) * (PLAZA_R + .2) + Vector((-math.sin(a), math.cos(a), 0)) * side * 1.55
        lamp(p.x, p.y, a + (math.pi / 2 if side < 0 else -math.pi / 2))

for i in range(5):  # curved stone benches around the planter, facing the tree
    a = (i + .5) / 5 * math.tau + .25; rr = PLANTER_R + 1.6
    f = Matrix.Translation((rr * math.cos(a), rr * math.sin(a), 0)) @ Matrix.Rotation(a, 4, 'Z')
    box('WallStone', (0, -.45, .22), (.36, .3, .4), bevel=.04, smooth=True, parent=f)
    box('WallStone', (0, .45, .22), (.36, .3, .4), bevel=.04, smooth=True, parent=f)
    box('Wood', (0, 0, .46), (.48, 1.45, .09), bevel=.025, parent=f)

root, stats = build_objects('ReinoMarket')
name = f'campus-reino-market-{version()}'
preview(ROOT / 'review/campus-reino' / f'{name}-preview.png', cam_loc=(0, -25, 19))
preview(ROOT / 'review/campus-reino' / f'{name}-preview-close.png', cam_loc=(5, -11, 5.5), target=(0, 0, 2.6), lens=35)
export(name, root, stats, {'visualOnly': True, 'plazaRadius': PLAZA_R})
