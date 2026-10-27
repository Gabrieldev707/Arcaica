"""Campus Reino — the land around the plaza: castle hill, river + stone bridge, fields, pastures with animals,
windmill, farmhouse, forests and distant hills.

Run: blender -b -P assets/blender/build_campus_reino_land.py -- --version v1
"""
import sys, pathlib, math, random
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from campus_reino_kit import *
from campus_reino_kit import _catmull

reset(); rnd = random.Random(11)

def rect(cx, cy, w, h, ang):
    c, s = math.cos(ang), math.sin(ang)
    return [(cx + c * x - s * y, cy + s * x + c * y) for x, y in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]

def inside(poly, x, y, pad=0.0):
    (ax, ay), (bx, by), _, (dx, dy) = poly
    ux, uy = bx - ax, by - ay; vx, vy = dx - ax, dy - ay; px, py = x - ax, y - ay
    lu = math.hypot(ux, uy); lv = math.hypot(vx, vy)
    a = (px * ux + py * uy) / lu; b = (px * vx + py * vy) / lv
    return -pad <= a <= lu + pad and -pad <= b <= lv + pad

# ------------------------------------------------------------------ zones (Blender coords)
FIELD_WHEAT = (-31, 25, 13, 8, .25)
FIELD_CROP = (29, 24, 12, 8, -.2)
PASTURE_COW = (25, -21, 13, 9, .15)
PASTURE_SHEEP = (-25, -21, 12, 8, -.1)
ORCHARD_ZONE = (37, -5, 10, 7, .1)
ZONES = [rect(*z) for z in (FIELD_WHEAT, FIELD_CROP, PASTURE_COW, PASTURE_SHEEP, ORCHARD_ZONE)]
TRACK_SEGS = [((-1.6, -23), (-12, -21)), ((-12, -21), (-22, -17.5)), ((-22, -17.5), (-30, -15.5)), ((1.6, -23), (10, -22)), ((10, -22), (18.5, -20.5)),
              ((-19.5, -29), (-41, -29.5)), ((-41, -29.5), (-41.5, -8)), ((-38, 30.5), (-24, 33.5)), ((31, -11.5), (43, -10)), ((29.5, -13.6), (33, -13.6))]
ROAD_ENDS = [slot(n) for n in SLOTS3] + [b3(GATE3)]
HILL_C = b3(HILL3)
BUILDINGS = [(slot(n) + outward(n).xy * (6.5 if n == 'COMMAND' else 4.5), 9.5 if n == 'COMMAND' else 7.5) for n in SLOTS3]

def seg_dist(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (a + ab * t - p).length

def free(x, y, clear=1.0):
    p = Vector((x, y))
    if p.length < PLAZA_R + 1.5 + clear: return False
    if river_dist(x, y) < RIVER_W / 2 + .8 + clear: return False
    if any(seg_dist(p, Vector((0, 0)), e) < 1.6 + clear for e in ROAD_ENDS): return False
    if any((p - c).length < r + clear for c, r in BUILDINGS): return False
    if any(inside(z, x, y, clear + .8) for z in ZONES): return False
    if (p - HILL_C).length < HILL_TOP + 2.5 + clear: return False
    if (p - Vector((34, 27))).length < 4 + clear: return False      # windmill
    if (p - Vector((-33, -14))).length < 8 + clear: return False    # farmyard (house, well, coop, laundry, woodpile)
    if any(seg_dist(p, Vector(a), Vector(b)) < 1.1 + clear for a, b in TRACK_SEGS): return False   # tracks, walls, hives
    if (p - Vector((-21.5, 19.5))).length < 2.5 + clear or (p - Vector((2.2, -9.3))).length < .8 + clear: return False
    return True

# ------------------------------------------------------------------ castle hill (terrain only; the castle is its own asset)
rings, segs = 22, 64; b = bm('Grass'); grid = []
for i in range(rings + 1):
    r = HILL_BASE * i / rings; row = []
    for k in range(segs if i else 1):
        a = k / segs * math.tau; x = HILL_C.x + r * math.cos(a); y = HILL_C.y + r * math.sin(a)
        row.append(b.verts.new((x, y, hill_h(x, y) - .02)))
    grid.append(row)
for k in range(segs): b.faces.new((grid[0][0], grid[1][k], grid[1][(k + 1) % segs]))
for i in range(1, rings):
    for k in range(segs):
        j = (k + 1) % segs; b.faces.new((grid[i][k], grid[i + 1][k], grid[i + 1][j], grid[i][j]))
for f in b.faces: f.smooth = True
for k in range(26):  # flowers and rocks on the hill slopes
    a = rnd.random() * math.tau; r = rnd.uniform(HILL_TOP + 1, HILL_BASE - 1); x = HILL_C.x + r * math.cos(a); y = HILL_C.y + r * math.sin(a)
    if abs(x - HILL_C.x) < 2.2 and y < HILL_C.y: continue  # castle stairs
    if k % 3 == 0: rock(x, y, rnd.uniform(.3, .6), rnd, 900 + k, z0=hill_h(x, y) - .1)
    else: bush(x, y, rnd.uniform(.35, .6), rnd, 950 + k * 7, z0=hill_h(x, y) - .05)

# ------------------------------------------------------------------ river, banks, reeds, lilies, stones
ribbon('Mud', RIVER, RIVER_W + 1.9, -.05)
ribbon('Sand', RIVER, RIVER_W + 1.1, -.035)
ribbon('Water', RIVER, RIVER_W, .0, uv=True)
ribbon('WaterDeep', RIVER, RIVER_W * .45, .004, uv=True)
for i, p in enumerate(RIVER[2:-2], 2):
    if abs(p.x) < 4: continue     # keep the bridge clear
    t = (RIVER[i + 1] - RIVER[i - 1]).normalized(); n = Vector((-t.y, t.x))
    for side in (-1, 1):
        q = p + n * side * (RIVER_W / 2 + rnd.uniform(.2, .8))
        if rnd.random() < .35: rock(q.x, q.y, rnd.uniform(.18, .38), rnd, 1000 + i * 2 + side, z0=-.05, m=rnd.choice(['GreyStone', 'StoneD']))
        if rnd.random() < .45 and abs(p.x) < 60:
            for r in range(rnd.randint(4, 8)):
                o = Vector((rnd.uniform(-.35, .35), rnd.uniform(-.35, .35))); h = rnd.uniform(.5, 1.1)
                cyl('Reed', (q.x + o.x, q.y + o.y, h / 2), .02, .008, h, segs=4, rot=(rnd.uniform(-.15, .15), rnd.uniform(-.15, .15), 0))
                if r == 0: blob('BarkDark', (q.x + o.x, q.y + o.y, h - .05), .04, scale=(1, 1, 2.5), sub=1, amp=0)
    if rnd.random() < .3 and abs(p.x) < 50:
        q = p + n * rnd.uniform(-1.3, 1.3)
        for l in range(rnd.randint(2, 4)):
            o = Vector((rnd.uniform(-.5, .5), rnd.uniform(-.5, .5)))
            cyl('Lily', (q.x + o.x, q.y + o.y, .02), .2, .2, .015, segs=10, smooth=False)
            if l == 0 and rnd.random() < .5: blob('FlowerPink', (q.x + o.x, q.y + o.y, .07), .06, sub=1, amp=0)

# ------------------------------------------------------------------ stone bridge on the castle road
cross = min(RIVER, key=lambda p: abs(p.x)).y; half = 5.0
def deck_z(y): return max(.06, 1.05 * math.cos(min(1, abs(y - cross) / half) * math.pi / 2) ** 1.2)
n = 26
for i in range(n):
    y0 = cross - half + i * 2 * half / n; y1 = y0 + 2 * half / n; ym = (y0 + y1) / 2; z = deck_z(ym)
    slope = math.atan2(deck_z(y1) - deck_z(y0), y1 - y0)
    for j in range(5):
        x = (j - 2) * .5 + (i % 2) * .12
        box(rnd.choice(['StoneA', 'StoneB', 'StoneC']), (x, ym, z), (.46, 2 * half / n * .95, .12), rot=(slope, 0, 0), bevel=.03, smooth=True)
    box('CastleStoneDark', (0, ym, z - .32), (2.7, 2 * half / n * 1.02, .55), rot=(slope, 0, 0))
    for sx in (-1, 1):
        box('CastleStone', (sx * 1.38, ym, z + .32), (.28, 2 * half / n * 1.02, .55), rot=(slope, 0, 0), bevel=.04, smooth=True)
        box('WallCap', (sx * 1.38, ym, z + .64), (.36, 2 * half / n * 1.04, .1), rot=(slope, 0, 0), bevel=.03)
for sx in (-1, 1):  # arch face voussoirs on both sides
    for k in range(13):
        a = math.pi * k / 12; y = cross - math.cos(a) * 2.6; z = math.sin(a) * .85 - .05
        box('CastleStone', (sx * 1.36, y, z), (.32, .42, .3), rot=(a - math.pi / 2, 0, 0), bevel=.04, smooth=True)
for sy in (-1, 1):
    for sx in (-1, 1):
        y = cross + sy * (half - .2)
        cyl('CastleStone', (sx * 1.45, y, .55), .2, .22, 1.1, segs=8)
        cyl('Iron', (sx * 1.45, y, 1.25), .1, .06, .3, segs=6)
        cyl('LanternGlow', (sx * 1.45, y, 1.48), .08, .08, .18, segs=6, smooth=False)
        cyl('Iron', (sx * 1.45, y, 1.62), .02, .12, .12, segs=6)

# ------------------------------------------------------------------ fields
PLANTS = []   # [x, y, z (three.js), kind 0 wheat / 1 greens, row angle]
def field(spec, crop):
    cx, cy, w, h, ang = spec; c, s = math.cos(ang), math.sin(ang)
    box('Tilled', (cx, cy, -.02), (w + .4, h + .4, .1), rot=(0, 0, ang))
    rows = int(h / .7)
    for r in range(rows):
        y = -h / 2 + (r + .5) * h / rows
        px, py = cx - s * y, cy + c * y
        box('Soil', (px, py, .05), (w, .32, .12), rot=(0, 0, ang), bevel=.06, smooth=True)
        for k in range(int(w / .45)):
            x = -w / 2 + (k + .5) * w / int(w / .45)
            qx, qy = cx + c * x - s * y, cy + s * x + c * y
            # Wheat and leafy greens are drawn at runtime as alpha cards (ReinoCrops.tsx); only their spots are exported.
            if crop == 'wheat': PLANTS.append([round(qx, 3), .1, round(-qy, 3), 0, round(ang, 3)])
            elif crop == 'veg':
                if (k + r) % 5 == 0:
                    blob('Pumpkin', (qx, qy, .2), .2, scale=(1.15, 1.15, .78), sub=2, amp=.06, freq=4, seed=k)
                    for t in range(3): cyl('Crop', (qx + math.cos(t * 2.1) * .22, qy + math.sin(t * 2.1) * .22, .12), .012, .012, .22, segs=4, rot=(.9, 0, t * 2.1))
                else: PLANTS.append([round(qx, 3), .1, round(-qy, 3), 1, round(ang, 3)])
    fence(rect(cx, cy, w + 1.2, h + 1.2, ang) + [rect(cx, cy, w + 1.2, h + 1.2, ang)[0]], rnd)
    for k in range(3):  # hay bales
        x, y = cx + c * (w / 2 + 1.6) - s * (k - 1) * 1.4, cy + s * (w / 2 + 1.6) + c * (k - 1) * 1.4
        cyl('Hay', (x, y, .45), .45, .45, .8, segs=14, rot=(0, math.pi / 2, ang + .3 * k))

field(FIELD_WHEAT, 'wheat')
field(FIELD_CROP, 'veg')

# scarecrow in the wheat
sx, sy = FIELD_WHEAT[0] + 1, FIELD_WHEAT[1] + .3
cyl('WoodDark', (sx, sy, 1.0), .05, .05, 2.0, segs=6)
box('WoodDark', (sx, sy, 1.55), (1.4, .07, .07))
blob('Sack', (sx, sy, 1.95), .22, sub=2, amp=.05)
cyl('Straw', (sx, sy, 2.2), .38, .05, .3, segs=10)
box('ClothRed', (sx, sy, 1.35), (.5, .25, .6), bevel=.05)

# ------------------------------------------------------------------ pastures and animals
def pasture(spec):
    pts = rect(*spec); fence(pts + [pts[0]], rnd)
    cx, cy = spec[0], spec[1]
    cyl('WoodDark', (cx + spec[2] / 2 - 1.2, cy + spec[3] / 2 - 1.0, .3), .55, .5, .6, segs=12)   # water trough
    cyl('Water', (cx + spec[2] / 2 - 1.2, cy + spec[3] / 2 - 1.0, .58), .47, .47, .04, segs=12)

pasture(PASTURE_COW); pasture(PASTURE_SHEEP)
for k, (dx, dy, yaw, graze, brown) in enumerate([(-3, -1.5, .4, False, False), (1.5, 1.8, 2.6, True, False), (3.5, -1.8, -1.2, True, True), (-1, 2.5, 1.7, False, False), (-4.5, 2, -.4, True, False)]):
    cow(PASTURE_COW[0] + dx, PASTURE_COW[1] + dy, yaw, rnd, 1200 + k * 9, grazing=graze, brown=brown)
for k in range(7):
    a = k / 7 * math.tau; r = rnd.uniform(1, 3.2)
    sheep(PASTURE_SHEEP[0] + math.cos(a) * r * 1.3, PASTURE_SHEEP[1] + math.sin(a) * r, rnd.random() * math.tau, rnd, 1300 + k * 11)

# farmhouse with thatch roof + chickens (beside the sheep)
fh = Matrix.Translation((-33, -14, 0)) @ Matrix.Rotation(.5, 4, 'Z')
box('WallStone', (0, 0, .5), (4.2, 3.2, 1.0), bevel=.06, smooth=True, parent=fh)
box('PlasterWarm', (0, 0, 1.6), (4.0, 3.0, 1.2), parent=fh)
for x in (-1.95, 0, 1.95): box('WoodDark', (x, -1.52, 1.6), (.16, .1, 1.2), parent=fh)
box('WoodDark', (0, -1.52, 2.15), (4.1, .1, .14), parent=fh)
gable_ends('PlasterWarm', (0, 0, 2.2), 4.0, 3.0, 1.5, parent=fh)
shingle_roof('Thatch', (0, 0, 2.2), 4.0, 3.0, 1.55, parent=fh, rows=6, overhang=.45, ridge='Hay')
box('WoodDark', (-.9, -1.58, .8), (.8, .1, 1.5), bevel=.03, parent=fh)
window((1.0, -1.6, 1.6), .55, .5, parent=fh, arch=False)
cyl('WallStone', (1.5, .6, 3.2), .3, .26, 1.6, segs=8, parent=fh)
for k in range(5): chicken(-33 + rnd.uniform(-3, 3), -14 - rnd.uniform(2.2, 4.5), rnd.random() * math.tau, 1400 + k)

# ------------------------------------------------------------------ windmill (sails are an animated group)
WM = Vector((34, 27, 0))
lathe('CastleStone', [(2.0, 0), (1.85, 1.5), (1.55, 4.0), (1.35, 5.6), (1.45, 5.7)], at=WM, segs=14)
for k in range(10): box('WoodDark', (WM.x + math.cos(k / 10 * math.tau) * 1.86, WM.y + math.sin(k / 10 * math.tau) * 1.86, 1.4), (.12, .2, .1), rot=(0, 0, k / 10 * math.tau))
cone_roof('RoofDark', (WM.x, WM.y, 5.65), 1.55, 2.0, segs=14, flare=.12)
box('WoodDark', (WM.x, WM.y - 1.9, .8), (.9, .2, 1.5), bevel=.03)
for z in (2.6, 4.2): window((WM.x, WM.y - 1.7, z), .4, .5, arch=False)
hub = WM + Vector((0, -1.75, 5.4))
cyl('WoodDark', (hub.x, hub.y + .3, hub.z), .14, .14, .8, segs=8, rot=(math.pi / 2, 0, 0))
with group('WindmillSails', pivot=hub):
    cyl('Iron', (hub.x, hub.y - .12, hub.z), .22, .22, .2, segs=10, rot=(math.pi / 2, 0, 0))
    for k in range(4):
        a = k / 4 * math.tau + .3; d = Vector((math.cos(a), 0, math.sin(a)))
        box('WoodDark', hub + d * 2.3 + Vector((0, -.18, 0)), (.12, .1, 4.6), rot=(0, -a + math.pi / 2, 0))
        perp = Vector((math.cos(a + math.pi / 2), 0, math.sin(a + math.pi / 2)))
        box('ClothCream', hub + d * 2.6 + perp * .42 + Vector((0, -.22, 0)), (.8, .03, 3.4), rot=(0, -a + math.pi / 2, 0))
        for j in range(5): box('WoodDark', hub + d * (1.2 + j * .7) + perp * .42 + Vector((0, -.24, 0)), (.86, .04, .05), rot=(0, -a + math.pi / 2, 0))

# ------------------------------------------------------------------ farm life details (orchard, walls, well, cart, hives, coop, laundry...)
def drystone_wall(pts, h=.8):
    pts = [Vector(p) for p in pts]
    for a, c in zip(pts, pts[1:]):
        L = (c - a).length; d = (c - a).normalized(); ang = math.atan2(d.y, d.x); n = Vector((-d.y, d.x))
        for course in range(3):
            s = .0 if course % 2 == 0 else .25; t = s
            while t < L:
                w = rnd.uniform(.38, .62); q = a + d * min(L, t + w / 2) + n * rnd.uniform(-.04, .04)
                box(rnd.choice(['StoneB', 'StoneD', 'GreyStone', 'WallStone']), (q.x, q.y, .14 + course * .24), (w * .96, .5 - course * .06, .26), rot=(0, 0, ang + rnd.uniform(-.06, .06)), bevel=.07, smooth=True)
                t += w
        for t in [i * .5 for i in range(int(L / .5) + 1)]:  # flat cap stones + moss
            q = a + d * min(L, t)
            box(rnd.choice(['WallCap', 'StoneC']), (q.x, q.y, h - .04), (.5, .46, .1), rot=(0, 0, ang + rnd.uniform(-.1, .1)), bevel=.04, smooth=True)
            if rnd.random() < .35: blob('GrassDark', (q.x, q.y, h + .02), .14, scale=(1.4, 1, .4), sub=2, amp=.2, seed=int(t * 13))

def apple_tree(x, y, h, seed):
    path = bezier((x, y, 0), (x + .1, y, h * .3), (x - .15, y + .1, h * .45), (x, y, h * .55), 6)
    tube('Bark', path, [.2, .17, .15, .13, .12, .11, .1], segs=10, bump=.08, seed=seed)
    c = Vector((x, y, h * .78))
    canopy(c, h * .4, rnd, ('LeafD', 'LeafA', 'LeafC'), squash=.8, clumps=6, seed=seed, sub=3, clump_sub=3)
    for k in range(16):  # apples hanging on the crown surface
        a = rnd.random() * math.tau; z = rnd.uniform(-.5, .6); r = math.sqrt(1 - z * z)
        q = c + Vector((math.cos(a) * r, math.sin(a) * r, z * .8)) * h * .43
        blob('Apple', q, .07, sub=2, amp=0, seed=seed + k)
    for k in range(4):  # windfalls
        a = rnd.random() * math.tau; r = rnd.uniform(.6, 1.6)
        blob('Apple', (x + math.cos(a) * r, y + math.sin(a) * r, .06), .065, sub=2, amp=0)

def basket(x, y, full=True):
    lathe('WoodPale', [(.18, 0), (.24, .1), (.27, .26), (.28, .3)], at=(x, y, 0), segs=14)
    lathe('WoodDark', [(.28, .29), (.3, .32)], at=(x, y, 0), segs=14, cap=False)
    if full:
        for k in range(7): blob('Apple', (x + rnd.uniform(-.14, .14), y + rnd.uniform(-.14, .14), .3 + rnd.uniform(0, .05)), .065, sub=2, amp=0)

def well(x, y):
    lathe('WallStone', [(.85, 0), (.85, .75), (.62, .75), (.62, .1)], at=(x, y, 0), segs=18)
    for k in range(18):
        a = k / 18 * math.tau
        box(rnd.choice(['StoneB', 'GreyStone']), (x + math.cos(a) * .86, y + math.sin(a) * .86, .38), (.18, .32, .22), rot=(0, 0, a), bevel=.04, smooth=True)
    cyl('WaterDeep', (x, y, .45), .6, .6, .02, segs=16)
    for s in (-1, 1): box('WoodDark', (x + s * .78, y, 1.25), (.12, .12, 1.7), bevel=.02)
    box('WoodDark', (x, y, 1.75), (1.8, .1, .1)); cyl('Wood', (x, y, 1.75), .09, .09, 1.3, segs=8, rot=(0, math.pi / 2, 0))
    for s in (-1, 1): box('Roof', (x, y + s * .38, 2.1), (2.0, .85, .07), rot=(s * .55, 0, 0), bevel=.02)
    cyl('Sack', (x, y, 1.25), .01, .01, 1.0, segs=4)
    lathe('Wood', [(.14, 0), (.16, .22), (.17, .25)], at=(x, y, .78), segs=10)

def hay_cart(x, y, yaw):
    f = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
    box('Wood', (0, 0, .75), (2.2, 1.2, .1), bevel=.02, parent=f)
    for s in (-1, 1):
        box('WoodDark', (0, s * .6, .95), (2.2, .07, .35), parent=f)
        cyl('WoodDark', (-.2, s * .72, .52), .52, .52, .1, segs=16, rot=(math.pi / 2, 0, 0), parent=f)
        cyl('Iron', (-.2, s * .72, .52), .1, .1, .14, segs=8, rot=(math.pi / 2, 0, 0), parent=f)
        for k in range(6):  # spokes
            a = k / 6 * math.pi
            box('Wood', (-.2, s * .72, .52), (.9, .04, .05), rot=(0, a, 0), parent=f)
    for s in (-1, 1): box('Wood', (1.6, s * .35, .62), (1.4, .07, .07), rot=(0, .15, 0), parent=f)
    blob('Hay', (0, 0, 1.15), .6, scale=(1.6, .9, .7), sub=3, amp=.2, freq=2.5, seed=int(x * 10), parent=f)
    for k in range(10): box('Hay', (rnd.uniform(-.9, .9), rnd.uniform(-.5, .5), 1.45 + rnd.uniform(-.1, .1)), (.4, .02, .02), rot=(0, rnd.uniform(-.3, .3), rnd.random() * 3), parent=f)

def skep(x, y):
    lathe('Straw', [(.3, 0), (.32, .12), (.3, .3), (.22, .46), (.1, .56), (.001, .6)], at=(x, y, .52), segs=14)
    for z in (.62, .74, .86): lathe('Hay', [(.315, 0), (.33, .03)], at=(x, y, z - .52 + .52), segs=14, cap=False)
    box('WoodDark', (x, y - .3, .58), (.12, .04, .06))

def coop(x, y, yaw):
    f = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
    for sx in (-1, 1):
        for sy in (-1, 1): box('WoodDark', (sx * .6, sy * .45, .3), (.08, .08, .6), parent=f)
    box('WoodPale', (0, 0, .95), (1.4, 1.1, .7), bevel=.02, parent=f)
    for k in range(5): box('WoodDark', (-.56 + k * .28, -.56, .95), (.04, .03, .7), parent=f)
    gable_ends('WoodPale', (0, 0, 1.3), 1.4, 1.1, .5, parent=f)
    shingle_roof('Roof', (0, 0, 1.3), 1.4, 1.1, .5, rows=3, overhang=.15, parent=f)
    box('Eye', (.3, -.56, .9), (.25, .02, .3), parent=f)
    box('Wood', (.3, -1.0, .32), (.3, 1.0, .04), rot=(.62, 0, 0), parent=f)
    for k in range(4): box('WoodDark', (.3, -.75 - k * .15, .2 + k * .12), (.3, .03, .02), rot=(.62, 0, 0), parent=f)

def laundry(a, b):
    a, b = Vector(a), Vector(b)
    for p in (a, b): box('WoodDark', (p.x, p.y, .9), (.09, .09, 1.8))
    sag = [a.lerp(b, t) for t in [i / 8 for i in range(9)]]
    tube('Sack', [Vector((p.x, p.y, 1.72 - math.sin(i / 8 * math.pi) * .18)) for i, p in enumerate(sag)], [.008] * 9, segs=4)
    d = (b - a).normalized(); ang = math.atan2(d.y, d.x)
    for k, m in enumerate(['ClothCream', 'ClothRed', 'ClothTeal', 'ClothCream', 'ClothMustard']):
        t = (k + 1) / 6; p = a.lerp(b, t); z = 1.72 - math.sin(t * math.pi) * .18
        box(m, (p.x, p.y, z - .28), (.42, .02, .55), rot=(.05, 0, ang + .05 * k), parent=Matrix())

def woodpile(x, y, yaw):
    f = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
    for r in range(4):
        for k in range(5 - r):
            cyl('Wood', (-.6 + k * .3 + r * .15, 0, .14 + r * .25), .13, .13, 1.0, segs=10, rot=(math.pi / 2, 0, 0), parent=f)
    cyl('WoodDark', (1.2, 0, .25), .3, .32, .5, segs=12, parent=f)
    box('Iron', (1.2, .05, .62), (.06, .3, .12), rot=(.4, 0, 0), parent=f); cyl('WoodPale', (1.2, -.12, .78), .03, .03, .6, segs=5, rot=(.5, 0, 0), parent=f)

def haystack(x, y, s=1.0):
    lathe('Hay', [(1.1 * s, 0), (1.15 * s, .5 * s), (.95 * s, 1.2 * s), (.55 * s, 1.8 * s), (.15 * s, 2.15 * s), (.001, 2.3 * s)], at=(x, y, 0), segs=16)
    cyl('WoodDark', (x, y, 2.3 * s + .15), .04, .03, .5, segs=5)

def signpost(x, y, targets):
    cyl('WoodDark', (x, y, 1.1), .07, .06, 2.2, segs=8)
    for k, (ang, colour) in enumerate(targets):
        f = Matrix.Translation((x, y, 1.75 - k * .32)) @ Matrix.Rotation(ang, 4, 'Z')
        box('WoodPale', (.42, 0, 0), (.8, .05, .22), bevel=.015, parent=f)
        cyl('WoodPale', (.86, 0, 0), .11, .001, .12, segs=3, rot=(0, math.pi / 2, 0), parent=f)
        box(colour, (.35, -.03, 0), (.12, .02, .1), parent=f)

FARM = Vector((-33, -14))
ORCHARD = (37, -5, 10, 7, .1)
TRACKS = [[(-1.6, -23), (-12, -21), (-22, -17.5), (-30, -15.5)], [(1.6, -23), (10, -22), (18.5, -20.5)]]
WALLS = [[(-19.5, -29), (-41, -29.5), (-41.5, -8)], [(-38, 30.5), (-24, 33.5)], [(31, -11.5), (43, -10)]]

for t in TRACKS:  # packed dirt farm tracks with a grass crown
    ribbon('Mud', _catmull([Vector(p) for p in t], 6), 1.5, -.035)
    ribbon('GrassDark', _catmull([Vector(p) for p in t], 6), .35, -.03)
for w in WALLS: drystone_wall(w)
for i in range(3):
    for j in range(2):
        cx, cy, ww, hh, ang = ORCHARD
        u, v = (i - 1) * ww / 3, (j - .5) * hh / 2.2
        apple_tree(cx + math.cos(ang) * u - math.sin(ang) * v, cy + math.sin(ang) * u + math.cos(ang) * v, rnd.uniform(3.0, 3.6), 1500 + i * 7 + j)
basket(ORCHARD[0] - 3.6, ORCHARD[1] - 2.8); basket(ORCHARD[0] - 2.9, ORCHARD[1] - 3.1, full=False)
box('Wood', (ORCHARD[0] + 1.1, ORCHARD[1] - 1.0, 1.4), (.06, .06, 2.9), rot=(0, .3, 0)); box('Wood', (ORCHARD[0] + 1.5, ORCHARD[1] - 1.0, 1.4), (.06, .06, 2.9), rot=(0, .3, 0))
for k in range(8): box('Wood', (ORCHARD[0] + 1.3 - .05 * k + .25, ORCHARD[1] - 1.0, .25 + k * .33), (.45, .04, .04))
box('WoodDark', (31.2, -13.6, .45), (2.6, .5, .08), bevel=.02); [box('WoodDark', (31.2 + s * 1.1, -13.6, .22), (.1, .4, .44)) for s in (-1, 1)]
for k in range(4): skep(30.1 + k * .72, -13.6)
well(FARM.x + 4.2, FARM.y + 3.4)
coop(FARM.x - 4.4, FARM.y + 4.2, .4)
laundry((FARM.x + 2.6, FARM.y - 3.2), (FARM.x + 5.8, FARM.y - 4.4))
woodpile(FARM.x - 3.8, FARM.y - 3.2, .5)
hay_cart(-21.5, 19.5, 2.6)
for p, s in (((-39, 19), 1.0), ((-40.5, 22.5), .85), ((37, 19.5), .95)): haystack(*p, s)
signpost(2.2, -9.3, [(-math.pi / 2, 'ClothRoyal'), (math.pi + .3, 'TargetRed'), (.25, 'ClothTeal')])

# ------------------------------------------------------------------ forests, groves, bushes, rocks, flowers
PANORAMA_EYE = b3((0, 40))
def sightline(x, y):
    """Keep a corridor from each room yard towards the panorama camera free of tall trees, so every building shows."""
    p = Vector((x, y))
    for n in SLOTS3:
        s0 = slot(n); d = (PANORAMA_EYE - s0).normalized()
        if seg_dist(p, s0, s0 + d * 14) < 3.4: return True
    return False

placed = 0; tries = 0
while placed < 150 and tries < 6000:
    tries += 1
    a = rnd.random() * math.tau; r = rnd.uniform(12, 62) ** 1.0
    x, y = r * math.cos(a), r * math.sin(a)
    if y < -26 and abs(x) < 16: continue        # keep the camera foreground open
    if not free(x, y, 1.6) or sightline(x, y): continue
    h = rnd.uniform(3.4, 5.6) * (1.15 if r > 40 else 1)
    if rnd.random() < (.45 if y > 20 or r > 40 else .2): tree_pine(x, y, h * 1.25, rnd, 2000 + placed * 5, z0=ground_h(x, y), far=r > 36)
    else: tree_round(x, y, h, rnd, 2000 + placed * 5, z0=ground_h(x, y), far=r > 36, near=r < 36)
    placed += 1
placed = 0; tries = 0
while placed < 110 and tries < 6000:
    tries += 1
    a = rnd.random() * math.tau; r = rnd.uniform(9, 40); x, y = r * math.cos(a), r * math.sin(a)
    if not free(x, y, .3): continue
    if placed % 4 == 0: rock(x, y, rnd.uniform(.25, .7), rnd, 3000 + placed)
    else: bush(x, y, rnd.uniform(.35, .7), rnd, 3100 + placed * 7)
    placed += 1
for k in range(90):  # wildflower dots in the meadow
    a = rnd.random() * math.tau; r = rnd.uniform(9, 30); x, y = r * math.cos(a), r * math.sin(a)
    if not free(x, y, 0): continue
    blob(rnd.choice(['FlowerYellow', 'FlowerWhite', 'FlowerPink', 'FlowerBlue', 'FlowerRed']), (x, y, .08), .06, sub=1, amp=0)

# (the horizon is the separate vista asset: build_campus_reino_vista.py)

root, stats = build_objects('ReinoLand')
name = f'campus-reino-land-{version()}'
preview(ROOT / 'review/campus-reino' / f'{name}-preview.png', cam_loc=(0, -55, 38), target=(0, 4, 0), lens=35)
export(name, root, stats, {'visualOnly': True, 'plants': json.dumps(PLANTS)})
