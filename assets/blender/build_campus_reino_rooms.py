"""Campus Reino — the five room buildings, each exported in world position as its own asset.

Run: blender -b -P assets/blender/build_campus_reino_rooms.py -- --room castle --version v1
Rooms: castle (COMMAND), tower (LAB), forge (WORKSHOP), arena (ACADEMY), guild (STUDIO).
Local frame per room: origin = yard where agents stand, +Y = behind (away from the plaza), front faces the plaza.
"""
import sys, pathlib, math, random
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from campus_reino_kit import *

ROOM = arg('--room', 'castle')
TEMPLATE = {'castle': 'COMMAND', 'tower': 'LAB', 'forge': 'WORKSHOP', 'arena': 'ACADEMY', 'guild': 'STUDIO'}[ROOM]
reset(); rnd = random.Random(hash(ROOM) % 1000)
F = frame(TEMPLATE)
STONES = ['StoneA', 'StoneB', 'StoneC', 'StoneD']

def _in_frame(fn):
    """Room geometry is authored in the yard frame: default `parent` to F instead of world."""
    def wrapped(*a, parent=None, **k): return fn(*a, parent=F if parent is None else parent, **k)
    return wrapped
window, gable_ends, shingle_roof, cone_roof, banner, flag, merlons = map(_in_frame, (window, gable_ends, shingle_roof, cone_roof, banner, flag, merlons))

def yard(r=2.8):
    rr = .5
    while rr < r:
        n = max(6, int(math.tau * rr / .42)); ph = rnd.random()
        for i in range(n):
            a = (i + ph) / n * math.tau
            box(rnd.choice(STONES), (rr * math.cos(a), rr * math.sin(a), .035), (.36, math.tau * rr / n * .88, .07), rot=(0, 0, a), bevel=.03, smooth=True, parent=F)
        rr += .42
    box(rnd.choice(STONES), (0, 0, .035), (.6, .6, .07), bevel=.03, smooth=True, parent=F)

def stone_wall(at, size, parent=F, m='WallStone', blocks=True):
    box(m, at, size, bevel=.05, smooth=True, parent=parent)
    if not blocks: return
    sx, sy, sz = size
    for k in range(int(sx * sz * 1.2)):  # protruding stones break up the flat face
        x = at[0] + rnd.uniform(-sx / 2 + .2, sx / 2 - .2); z = at[2] + rnd.uniform(-sz / 2 + .15, sz / 2 - .15)
        box(rnd.choice(['StoneB', 'StoneD', 'CastleStoneDark']), (x, at[1] - sy / 2 - .015, z), (rnd.uniform(.3, .6), .06, rnd.uniform(.18, .3)), bevel=.02, parent=parent)

def timber_face(x0, x1, y, z0, z1, parent=F, diag=True):
    """Dark beams on a plaster face (front face at local y)."""
    for x in (x0, x1, (x0 + x1) / 2): box('WoodDark', (x, y, (z0 + z1) / 2), (.16, .1, z1 - z0), parent=parent)
    for z in (z0, z1): box('WoodDark', ((x0 + x1) / 2, y, z), (x1 - x0 + .16, .1, .16), parent=parent)
    if diag:
        for xa, xb in ((x0, (x0 + x1) / 2), ((x0 + x1) / 2, x1)):
            L = math.hypot(xb - xa, z1 - z0); ang = math.atan2(z1 - z0, xb - xa)
            box('WoodDark', ((xa + xb) / 2, y, (z0 + z1) / 2), (L, .08, .12), rot=(0, -ang if xa == x0 else ang, 0), parent=parent)

def round_tower(cx, cy, z0, r, h, roof='RoofSlate', roof_h=None, flag_colour='ClothRoyal', windows=2, parent=F, crenel=False):
    lathe('CastleStone', [(r * 1.08, 0), (r, .5), (r * .96, h)], at=(cx, cy, z0), segs=18, parent=parent)
    for k in range(3):  # stone bands
        lathe('CastleStoneDark', [(r * 1.0 + .04, 0), (r + .06, .14)], at=(cx, cy, z0 + .6 + k * h / 3), segs=18, parent=parent)
    lathe('WallCap', [(r * 1.12, 0), (r * 1.14, .25)], at=(cx, cy, z0 + h - .1), segs=18, parent=parent)
    if crenel: merlons('CastleStone', (cx, cy), r * 1.05, z0 + h + .3, 14, parent=parent)
    for k in range(windows):
        z = z0 + h * (.45 + .3 * k); a = -math.pi / 2 + (k - (windows - 1) / 2) * .9
        p = (cx + math.cos(a) * (r - .02), cy + math.sin(a) * (r - .02), z)
        window(p, .34, .55, parent=parent @ M((0, 0, 0)), rot=(0, 0, a + math.pi / 2), arch=False)
    if roof:
        cone_roof(roof, (cx, cy, z0 + h + (.35 if crenel else .1)), r * 1.12, roof_h or r * 2.4, segs=18, parent=parent)
        if flag_colour: flag((cx, cy, z0 + h + (roof_h or r * 2.4) + .3), 1.3, flag_colour, parent=parent)

def lamp_post(x, y, parent=F, z0=0):
    cyl('Iron', (x, y, z0 + 1.0), .05, .06, 2.0, segs=8, parent=parent)
    cyl('Iron', (x, y, z0 + 2.08), .12, .12, .04, segs=6, parent=parent)
    cyl('LanternGlow', (x, y, z0 + 2.2), .085, .085, .22, segs=6, smooth=False, parent=parent)
    cyl('Iron', (x, y, z0 + 2.38), .02, .13, .14, segs=6, parent=parent)

# ===================================================================== CASTLE (Salão do Conselho)
def castle():
    yard(3.0)
    hc = (F.inverted() @ Vector((*b3(HILL3), 0))).xy; top = HILL_H; y_top = hc.y - HILL_TOP + .6
    # grand staircase from the yard up the hill
    steps = 18; run = (y_top - 2.4) / steps; zs = []
    for i in range(steps):
        # Each tread clears the hill under its whole footprint (the hill is a smoothstep, steeper than a straight run),
        # so no grass pokes through the flight.
        y = 2.4 + run * i
        ground = max(hill_h(*(F @ Vector((x, y + t * run, 0))).xy) for x in (-1.9, 0, 1.9) for t in (0, .5, 1))
        zs.append(max(top * (i + 1) / steps, ground + .06, zs[-1] + .05 if zs else 0))
    for i, z in enumerate(zs):
        y = 2.4 + run * i
        box(rnd.choice(['StoneA', 'StoneC']), (0, y + run / 2, z / 2), (2.8, run * 1.02, z), bevel=.03, parent=F)
        for sx in (-1, 1):
            box('CastleStone', (sx * 1.65, y + run / 2, z / 2 + .25), (.4, run * 1.04, z + .5), bevel=.04, smooth=True, parent=F)
    for sx in (-1, 1): lamp_post(sx * 1.65, 2.2, z0=.5); lamp_post(sx * 1.65, y_top - .3, z0=top + .5)
    cx, cy = 0, hc.y + .4; w, d = 10.5, 9.0; z0 = top
    # courtyard floor
    box('StoneC', (cx, cy, z0 + .05), (w, d, .12), parent=F)
    # curtain walls with walkway merlons
    for (x, y, sx, sy) in ((cx, cy + d / 2, w, .9), (cx - w / 2, cy, .9, d), (cx + w / 2, cy, .9, d), (cx - w / 2 + 2.2, cy - d / 2, 3.6, .9), (cx + w / 2 - 2.2, cy - d / 2, 3.6, .9)):
        stone_wall((x, y, z0 + 1.7), (sx, sy, 3.4), m='CastleStone')
        L = max(sx, sy); n = int(L / .55)
        for k in range(n):
            if k % 2: continue
            t = (k + .5) / n - .5
            box('CastleStone', (x + t * sx if sx > sy else x, y + t * sy if sy > sx else y, z0 + 3.65), (.38 if sx > sy else .95, .95 if sx > sy else .38, .5), bevel=.04, parent=F)
    # gatehouse
    gy = cy - d / 2
    for sx in (-1, 1): round_tower(cx + sx * 1.6, gy - .2, z0, .95, 4.6, roof_h=2.2, windows=1)
    stone_wall((cx, gy, z0 + 3.9), (2.4, 1.2, 1.2), m='CastleStone', blocks=False)
    box('WoodDark', (cx, gy - .6, z0 + 1.25), (1.6, .2, 2.5), bevel=.03, parent=F)
    cyl('WoodDark', (cx, gy - .6, z0 + 2.5), .8, .8, .2, segs=16, rot=(math.pi / 2, 0, 0), parent=F)
    for k in range(5): box('Iron', (cx - .64 + k * .32, gy - .72, z0 + 1.5), (.05, .05, 2.6), parent=F)
    banner((cx, gy - .66, z0 + 3.9), .9, 1.3, 'ClothRoyal')
    # corner towers
    for sx in (-1, 1):
        round_tower(cx + sx * w / 2, cy + d / 2, z0, 1.35, 6.0, roof_h=3.2)
        round_tower(cx + sx * w / 2, cy - d / 2, z0, 1.2, 5.2, roof_h=2.8, flag_colour='ClothMustard')
    # keep
    kx, ky = cx - .6, cy + 1.0
    stone_wall((kx, ky, z0 + 3.5), (5.0, 4.2, 7.0), m='CastleStone')
    gable_ends('CastleStone', (kx, ky, z0 + 7.0), 5.0, 4.2, 2.4)
    shingle_roof('RoofSlate', (kx, ky, z0 + 7.0), 5.0, 4.2, 2.4, rows=8, m2='RoofSlateDark', overhang=.35)
    for z in (z0 + 2.2, z0 + 4.6):
        for x in (-1.4, 0, 1.4): window((kx + x, ky - 2.12, z), .5, .8)
    banner((kx, ky - 2.16, z0 + 6.2), 1.1, 1.4, 'ClothRoyal')
    # grand tower with the arcane beacon
    tx, ty = cx + 2.4, cy + 2.6
    round_tower(tx, ty, z0, 1.15, 10.5, roof_h=3.6, windows=3)
    for k in range(5):  # floating crystal shards around the spire
        a = k / 5 * math.tau
        blob('Crystal', (tx + math.cos(a) * 1.5, ty + math.sin(a) * 1.5, z0 + 12.5 + (k % 2) * .5), .14, scale=(1, 1, 2.2), sub=0, amp=0, smooth=False, parent=F)
    blob('Crystal', (tx, ty, z0 + 15.6), .35, scale=(1, 1, 2.0), sub=0, amp=0, smooth=False, parent=F)
    lathe('Arcane', [(1.9, 0), (1.95, 0), (1.95, .05), (1.9, .05)], at=(tx, ty, z0 + 12.9), segs=40, parent=F, cap=False)
    # banners on the stair approach + small garden on the hill top
    for sx in (-1, 1): flag((sx * 2.3, 1.6, 0), 3.2, 'ClothRoyal')
    for k in range(6):
        a = rnd.random() * math.tau
        bush(*(F @ Vector((cx + math.cos(a) * 6.5, cy + math.sin(a) * 5.8, 0))).xy, rnd.uniform(.4, .65), rnd, 50 + k * 7, z0=top - .05)

# ===================================================================== WIZARD TOWER (Torre de Pesquisa)
def crystal(at, size, tilt=(0, 0), yaw=0.0, parent=F, m='Crystal'):
    """Hexagonal quartz point: a prism capped by a pyramid, slightly tapered (reads as a real crystal)."""
    f = parent @ M(at, (tilt[0], tilt[1], yaw))
    r, hgt = size * .32, size
    lathe(m, [(r * .8, 0), (r, hgt * .12), (r * .92, hgt * .7), (0.001, hgt)], segs=6, smooth=False, parent=f)

def crystal_cluster(at, size, rnd, parent=F, n=5):
    for k in range(n):
        a = k / n * math.tau + rnd.uniform(-.3, .3); lean = .25 + rnd.random() * .45 if k else 0
        crystal((at[0] + math.cos(a) * size * .12 * (k > 0), at[1] + math.sin(a) * size * .12 * (k > 0), at[2]), size * (1 if k == 0 else rnd.uniform(.45, .7)),
                tilt=(math.sin(a) * lean, -math.cos(a) * lean), yaw=rnd.random(), parent=parent)

def tower():
    yard(2.6)
    for k in range(6):  # standing stones with runes around the yard
        a = k / 6 * math.tau + math.pi / 6
        if abs(math.sin(a) + 1) < .3: continue
        p = (math.cos(a) * 3.1, math.sin(a) * 3.1)
        box('GreyStone', (p[0], p[1], .7), (.45, .35, 1.4), rot=(rnd.uniform(-.06, .06), rnd.uniform(-.06, .06), a), bevel=.08, smooth=True, parent=F)
        box('Arcane', (p[0] - math.cos(a) * .18, p[1] - math.sin(a) * .18, .95), (.04, .2, .3), rot=(0, 0, a), parent=F)
        crystal_cluster((p[0], p[1], 1.38), .38, rnd, n=3)
    lathe('Arcane', [(2.75, .075), (2.85, .075), (2.85, .085), (2.75, .085)], segs=64, parent=F, cap=False)
    tx, ty = 0, 5.2
    # stepped plinth, then the shaft in courses of stone (each course a slightly different radius)
    lathe('GreyStone', [(2.5, 0), (2.45, .25), (2.3, .3), (2.25, .62)], at=(tx, ty, 0), segs=32, parent=F)
    z = .55; k = 0
    while z < 8.5:
        hc = rnd.uniform(.36, .5); r = 2.1 - (z / 8.6) * .35
        lathe('CastleStone' if k % 3 else 'CastleStoneDark', [(r + .045 + .02 * (k % 2), z), (r + .045 + .02 * (k % 2), z + hc - .02)], at=(tx, ty, 0), segs=32, rot=(0, 0, k * .4), parent=F, cap=False)
        z += hc; k += 1
    lathe('CastleStone', [(2.1, .5), (1.95, 4.0), (1.74, 8.6)], at=(tx, ty, 0), segs=32, parent=F)   # inner core (closes the shaft)
    for k in range(5):
        a = -math.pi / 2 + (k - 2) * .75; z = 1.6 + k * 1.4; r = 2.1 - z / 8.6 * .35 + .1
        window((tx + math.cos(a) * r, ty + math.sin(a) * r, z), .38, .6, rot=(0, 0, a + math.pi / 2), arch=True)
        box('CastleStoneDark', (tx + math.cos(a) * (r + .05), ty + math.sin(a) * (r + .05), z - .4), (.55, .14, .08), rot=(0, 0, a + math.pi / 2), parent=F)   # sill
    # arched door with iron straps
    box('CastleStoneDark', (tx, ty - 2.1, 1.05), (1.25, .3, 2.1), bevel=.05, smooth=True, parent=F)
    box('WoodDark', (tx, ty - 2.2, .95), (.9, .2, 1.8), bevel=.03, parent=F)
    cyl('WoodDark', (tx, ty - 2.2, 1.85), .45, .45, .2, segs=16, rot=(math.pi / 2, 0, 0), parent=F)
    for z in (.5, 1.3): box('Iron', (tx, ty - 2.31, z), (.86, .03, .06), parent=F)
    # balcony on carved brackets
    lathe('WoodDark', [(2.75, 0), (2.75, .18), (1.7, .18)], at=(tx, ty, 6.2), segs=40, parent=F)
    for k in range(12):
        a = k / 12 * math.tau
        f = F @ M((tx + math.cos(a) * 1.85, ty + math.sin(a) * 1.85, 6.0), (0, 0, a))
        box('WoodDark', (.35, 0, 0), (.8, .14, .14), rot=(0, .5, 0), parent=f)
    for k in range(32):
        a = k / 32 * math.tau; box('Wood', (tx + math.cos(a) * 2.65, ty + math.sin(a) * 2.65, 6.62), (.05, .05, .7), parent=F)
    lathe('Wood', [(2.6, 0), (2.72, 0), (2.72, .08), (2.6, .08)], at=(tx, ty, 6.98), segs=40, parent=F, cap=False)
    # witch-hat roof: flared brim, brass band, a dormer with a glowing window, curled tip with a star
    lathe('WallCap', [(2.0, 0), (2.04, .25)], at=(tx, ty, 8.5), segs=32, parent=F)
    cone_roof('RoofPlum', (tx, ty, 8.7), 2.05, 5.4, segs=36, curl=.9, flare=.32, parent=F)
    lathe('Brass', [(1.62, 0), (1.66, 0), (1.62, .16), (1.58, .16)], at=(tx, ty, 9.25), segs=36, parent=F, cap=False)
    for k in range(9):  # shingle courses: thin rings that follow the cone
        zz = 9.6 + k * .42; rr = 2.05 * (1 - (zz - 8.7) / 5.4) * 1.02
        if rr < .25: break
        lathe('RoofPlum', [(rr + .03, zz), (rr - .05, zz + .1)], at=(tx, ty, 0), segs=36, parent=F, cap=False)
    df = F @ M((tx, ty - 1.35, 9.75), (0, 0, 0))
    box('RoofPlum', (0, 0, 0), (.6, .6, .55), bevel=.03, parent=df)
    box('WindowGlow', (0, -.31, -.02), (.3, .02, .32), parent=df)
    cone_roof('RoofPlum', (0, -.05, .27), .42, .45, segs=4, flare=.1, tip='Brass', parent=df)
    cyl('Brass', (tx + 1.6, ty - 1.0, 9.6), .14, .2, 1.8, segs=12, rot=(0, .9, -.6), parent=F)        # telescope
    lathe('Glass', [(.15, 0), (.15, .02)], at=(tx + 2.25, ty - 1.4, 10.05), segs=12, rot=(0, .9, -.6), parent=F)
    star = F @ M((tx + .9, ty, 14.3))
    for k in range(5):
        a = k / 5 * math.tau
        crystal((0, 0, 0), .32, tilt=(math.cos(a) * math.pi / 2, math.sin(a) * math.pi / 2), parent=star, m='Crystal')
    # floating arcane rings and crystal clusters: their own group so the runtime can turn them slowly
    with group('TowerArcana', pivot=tuple(F @ Vector((tx, ty, 0)))):
        for k, (zz, r) in enumerate(((10.4, 2.5), (11.7, 1.8))):
            lathe('Arcane', [(r, 0), (r + .04, 0), (r + .04, .04), (r, .04)], at=(tx, ty, zz), segs=64, rot=(.15 * (k * 2 - 1), .1, 0), parent=F, cap=False)
            for t in range(10 if k == 0 else 7):   # rune ticks riding the rings
                a = t / (10 if k == 0 else 7) * math.tau
                box('Arcane', (tx + math.cos(a) * (r + .02), ty + math.sin(a) * (r + .02), zz + .02), (.03, .14, .06), rot=(0, 0, a), parent=F)
        for k in range(7):
            a = k / 7 * math.tau
            crystal_cluster((tx + math.cos(a) * 3.2, ty + math.sin(a) * 3.2, 4.6 + (k % 3) * 1.3), .55, rnd, n=3)
    # annex study
    ax, ay = -2.9, 4.0
    stone_wall((ax, ay, .8), (2.4, 2.2, 1.6), m='CastleStone')
    gable_ends('Plaster', (ax, ay, 1.6), 2.4, 2.2, 1.1)
    shingle_roof('RoofPlum', (ax, ay, 1.6), 2.4, 2.2, 1.1, rows=5, overhang=.25)
    window((ax, ay - 1.12, .95), .45, .5, arch=False)
    for k in range(4): blob('Pot', (ax + 1.4, ay - 1.2 + k * .45, .25), .2, scale=(1, 1, 1.2), sub=2, amp=0, parent=F)
    crystal_cluster((ax + 1.4, ay - 1.65, .0), .5, rnd, n=4)

# ===================================================================== FORGE (Forja / Oficina)
def anvil(x, y, z0=0.0, yaw=0.0):
    f = F @ M((x, y, z0), (0, 0, yaw))
    lathe('BarkDark', [(.36, 0), (.34, .3), (.33, .52), (.3, .55), (0.001, .55)], segs=14, parent=f)       # stump
    for k in range(6): box('BarkDark', (math.cos(k) * .3, math.sin(k) * .3, .08), (.14, .1, .16), rot=(0, 0, k), parent=f)
    box('Iron', (0, 0, .62), (.34, .26, .14), bevel=.03, parent=f)                                         # foot
    box('Iron', (0, 0, .74), (.22, .16, .14), bevel=.02, parent=f)                                         # waist
    box('Iron', (-.02, 0, .87), (.52, .2, .14), bevel=.025, parent=f)                                      # face
    cyl('Iron', (.4, 0, .88), .085, .01, .3, segs=10, rot=(0, math.pi / 2, 0), parent=f)                    # horn
    box('Iron', (-.3, 0, .88), (.1, .18, .1), bevel=.02, parent=f)                                         # heel
    cyl('WoodDark', (.05, .2, 1.0), .025, .025, .32, segs=6, rot=(math.pi / 2, 0, .4), parent=f)            # hammer resting on it
    box('Iron', (.05, .36, 1.0), (.12, .07, .07), bevel=.015, parent=f)

def forge():
    """Smithy facing the plaza: stone U of walls, an open timber front under a deep slate roof, the forge hearth
    with a glowing bed of coals and a big chimney, bellows, anvil on a stump, quench trough, tool wall,
    grindstone, coal and timber, a hanging sign; brass pipes and a half-built automaton for the arcane trade."""
    yard(2.6)
    cx, cy, w, d, hw = 0.0, 5.3, 6.6, 4.6, 2.7
    front = cy - d / 2
    box('StoneC', (cx, cy, .06), (w, d, .12), bevel=.02, parent=F)
    stone_wall((cx, cy + d / 2 - .3, hw / 2), (w, .6, hw), m='WallStone')
    for sx in (-1, 1): stone_wall((cx + sx * (w / 2 - .3), cy + .35, hw / 2), (.6, d - .7, hw), m='WallStone')
    for x in (-w / 2 + .3, -1.1, 1.1, w / 2 - .3):
        box('WoodDark', (x, front + .15, hw / 2 + .06), (.26, .26, hw), bevel=.03, parent=F)
        for s_ in (-1, 1):
            if abs(x) > 2 and s_ * x > 0: continue
            box('WoodDark', (x + s_ * .32, front + .15, hw - .32), (.6, .14, .14), rot=(0, s_ * .7, 0), parent=F)
    box('WoodDark', (cx, front + .15, hw + .1), (w + .3, .3, .3), bevel=.03, parent=F)
    gable_ends('Plaster', (cx, cy, hw + .25), w, d, 2.1)
    shingle_roof('RoofSlate', (cx, cy - .35, hw + .25), w + .3, d + 1.6, 2.1, rows=9, m2='RoofSlateDark', overhang=.5)
    # forge hearth (back-left) with coals, hood and chimney
    hx, hy = -1.5, cy + 1.1
    box('CastleStone', (hx, hy, .5), (1.9, 1.3, 1.0), bevel=.06, smooth=True, parent=F)
    box('CastleStoneDark', (hx, hy, 1.02), (2.0, 1.4, .08), bevel=.03, parent=F)
    box('Coal', (hx, hy - .05, 1.07), (1.3, .8, .06), parent=F)
    for k in range(14):
        blob('ForgeGlow' if k % 3 else 'Coal', (hx + rnd.uniform(-.55, .55), hy - .05 + rnd.uniform(-.3, .3), 1.12), rnd.uniform(.06, .11), sub=1, amp=.25, seed=k, parent=F)
    for k in range(4):
        t = k / 4
        box('CastleStone', (hx, hy + .15 * t, 1.75 + k * .32), (1.9 - t * .9, 1.3 - t * .5, .34), bevel=.04, smooth=True, parent=F)
    stone_wall((hx, hy + .25, 4.9), (1.05, 1.05, 4.6), m='GreyStone')
    lathe('CastleStoneDark', [(.62, 0), (.66, .25)], at=(hx, hy + .25, 7.2), segs=12, parent=F)
    box('ForgeGlow', (hx, hy + .25, 7.42), (.55, .55, .06), parent=F)
    # bellows on the right of the hearth
    bf = F @ M((hx + 1.35, hy - .1, .9), (0, 0, -.2))
    box('Wood', (0, 0, .1), (.85, .5, .05), parent=bf); box('Wood', (0, 0, .42), (.85, .5, .05), rot=(0, -.25, 0), parent=bf)
    blob('Leather', (0, 0, .26), .32, scale=(1.3, .78, .45), sub=2, amp=.05, parent=bf)
    cyl('Brass', (-.55, 0, .2), .05, .03, .4, segs=8, rot=(0, math.pi / 2, 0), parent=bf)
    cyl('WoodDark', (.5, 0, .55), .03, .03, .9, segs=6, rot=(0, -.9, 0), parent=bf)
    box('WoodDark', (0, 0, -.45), (.2, .2, .9), parent=bf)
    # tool wall (right wall, inside)
    tx = w / 2 - .62
    box('WoodDark', (tx, cy + .2, 1.75), (.06, 2.2, .1), parent=F)
    for k in range(7):
        y = cy - .7 + k * .32
        cyl('WoodDark', (tx - .05, y, 1.45), .022, .022, .7, segs=5, parent=F)
        if k % 2: box('Iron', (tx - .05, y, 1.82), (.08, .16, .1), bevel=.015, parent=F)
        else:
            for s_ in (-1, 1): box('Iron', (tx - .05, y + s_ * .03, 1.05), (.03, .02, .5), rot=(s_ * .08, 0, 0), parent=F)
    for k in range(3):  # horseshoes on the front post
        lathe('Iron', [(.11, 0), (.13, 0), (.13, .03), (.11, .03)], at=(1.1, front - .01, 1.2 + k * .3), segs=10, rot=(math.pi / 2, 0, 0), parent=F, cap=False)
    # brass boiler with pipes and a gear: the arcane-tech trade
    bx, by = 1.4, cy + 1.3
    lathe('Brass', [(.32, 0), (.38, .1), (.4, .9), (.32, 1.05), (.1, 1.12)], at=(bx, by, .12), segs=16, parent=F)
    tube('Brass', [F @ Vector((bx, by, 1.1)), F @ Vector((bx, by, 1.6)), F @ Vector((hx + .6, hy + .3, 1.8)), F @ Vector((hx + .45, hy + .3, 1.95))], [.05] * 4, segs=8)
    cyl('Brass', (bx + .42, by, .7), .26, .26, .05, segs=18, rot=(0, math.pi / 2, 0), parent=F)
    for k in range(10):
        a = k / 10 * math.tau
        box('Brass', (bx + .42, by + math.cos(a) * .29, .7 + math.sin(a) * .29), (.05, .06, .06), rot=(a, 0, 0), parent=F)
    # workbench with a half-built automaton (inside right, near the front)
    wb = F @ M((1.9, cy - .5, 0))
    box('Wood', (0, 0, .85), (1.4, .7, .08), bevel=.02, parent=wb)
    for x in (-.62, .62):
        for y in (-.28, .28): box('WoodDark', (x, y, .42), (.08, .08, .84), parent=wb)
    blob('CowWhite', (-.2, 0, 1.1), .2, scale=(1, .9, 1.1), sub=3, amp=0, parent=wb)
    blob('Glass', (-.2, -.17, 1.12), .12, scale=(1, .4, .7), sub=2, amp=0, parent=wb)
    box('Iron', (.3, 0, .95), (.32, .2, .14), bevel=.02, parent=wb)
    for k in range(3): cyl('Brass', (.25 + k * .12, .2, .9), .05, .05, .03, segs=10, parent=wb)
    # anvil out front, quench trough, grindstone
    anvil(-.7, 2.05, yaw=.15)
    box('WoodDark', (1.15, 2.35, .32), (1.3, .55, .55), bevel=.04, parent=F)
    box('Water', (1.15, 2.35, .58), (1.15, .42, .03), parent=F)
    for k in range(3): box('Iron', (1.15, 2.35 + (k - 1) * .15, .6), (1.32, .03, .05), parent=F)
    gf = F @ M((3.1, 1.6, 0), (0, 0, .4))
    for s_ in (-1, 1): box('WoodDark', (s_ * .25, 0, .45), (.08, .5, .9), parent=gf)
    cyl('GreyStone', (0, 0, .78), .42, .42, .14, segs=20, rot=(0, math.pi / 2, 0), parent=gf)
    cyl('Iron', (0, 0, .78), .03, .03, .7, segs=6, rot=(0, math.pi / 2, 0), parent=gf)
    box('WoodDark', (.38, .15, .62), (.06, .3, .06), parent=gf)
    box('Wood', (0, .55, .2), (.3, .25, .4), parent=gf)
    # coal heap and timber stack outside the left wall
    for k in range(18):
        blob('Coal', (-w / 2 - .7 + rnd.uniform(-.45, .45), cy - .6 + rnd.uniform(-.5, .5), .08 + rnd.random() * .25), rnd.uniform(.12, .2), sub=1, amp=.3, seed=40 + k, parent=F)
    for k in range(9): cyl('Wood', (-w / 2 - .55, cy + .9 + (k % 3) * .3, .17 + (k // 3) * .28), .14, .14, 1.1, segs=8, rot=(math.pi / 2, 0, math.pi / 2), parent=F)
    # hanging sign on an iron bracket: an anvil silhouette
    sx, sy, sz = w / 2 + .2, front + .15, 2.35
    box('Iron', (sx - .15, sy, sz + .5), (.8, .05, .05), parent=F)
    for s_ in (-.25, .25): cyl('Iron', (sx + s_, sy, sz + .3), .012, .012, .38, segs=4, parent=F)
    box('WoodPale', (sx, sy, sz), (.75, .06, .5), bevel=.02, parent=F)
    box('Iron', (sx, sy - .04, sz + .05), (.42, .02, .1), parent=F); box('Iron', (sx, sy - .04, sz - .08), (.14, .02, .16), parent=F)
    cyl('Iron', (sx + .26, sy - .04, sz + .06), .045, .005, .14, segs=6, rot=(0, math.pi / 2, 0), parent=F)
    lamp_post(2.3, -1.1); lamp_post(-2.3, -1.1)

# ===================================================================== ARENA (Campo de Treino / Academia)
def arena():
    cx, cy, R = 0, 5.0, 4.4
    cyl('Sand', (cx, cy, .04), R, R, .08, segs=48, smooth=False, parent=F)
    for k in range(36):  # low stone ring wall, open toward the plaza
        a = k / 36 * math.tau
        if abs(math.sin(a) + 1) < .12: continue
        box(rnd.choice(['CastleStone', 'WallStone']), (cx + math.cos(a) * (R + .25), cy + math.sin(a) * (R + .25), .45), (.5, math.tau * (R + .25) / 36 * .98, .9), rot=(0, 0, a), bevel=.05, smooth=True, parent=F)
        box('WallCap', (cx + math.cos(a) * (R + .25), cy + math.sin(a) * (R + .25), .95), (.62, math.tau * (R + .25) / 36, .1), rot=(0, 0, a), bevel=.03, parent=F)
    for tier in range(3):  # bleachers around the back half
        r = R + 1.0 + tier * .8; h = .5 + tier * .5
        for k in range(18):
            a = math.pi * .1 + k / 18 * math.pi * .8
            box('Wood', (cx + math.cos(a) * r, cy + math.sin(a) * r, h), (.7, math.pi * r / 18 * .95, .14), rot=(0, 0, a), bevel=.03, parent=F)
            box('WoodDark', (cx + math.cos(a) * r, cy + math.sin(a) * r, h / 2), (.5, .14, h), rot=(0, 0, a), parent=F)
    for sx in (-1, 1): flag((cx + sx * 1.2, cy - R - .4, 0), 3.4, 'TargetRed')
    banner((cx, cy + R + 3.2, 2.6), 2.2, 1.6, 'TargetRed')
    for sx in (-1, 1): cyl('WoodDark', (cx + sx * 1.3, cy + R + 3.2, 1.75), .07, .07, 3.5, segs=6, parent=F)
    def dummy(x, y, yaw):
        f = F @ Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
        cyl('WoodDark', (0, 0, .7), .06, .06, 1.4, segs=6, parent=f)
        blob('Straw', (0, 0, 1.15), .3, scale=(1, .8, 1.3), sub=2, amp=.1, parent=f)
        blob('Sack', (0, 0, 1.68), .2, sub=2, amp=.05, parent=f)
        box('WoodDark', (0, 0, 1.3), (1.0, .08, .08), parent=f)
        box('ClothRed', (0, -.25, 1.12), (.3, .02, .3), parent=f)
    dummy(cx - 1.8, cy + .6, .3); dummy(cx, cy + 1.6, 0); dummy(cx + 1.8, cy + .6, -.3)
    for sx in (-1, 1):  # archery targets
        f = F @ Matrix.Translation((cx + sx * 3.0, cy + 2.6, 0)) @ Matrix.Rotation(-sx * .5, 4, 'Z')
        for k, (r, m) in enumerate(((.62, 'TargetRed'), (.48, 'TargetWhite'), (.34, 'TargetRed'), (.18, 'TargetWhite'), (.08, 'ClothMustard'))):
            cyl(m, (0, -k * .02, 1.15), r, r, .1, segs=24, rot=(math.pi / 2, 0, 0), parent=f)
        for lx in (-.4, .4): box('WoodDark', (lx, .15, .55), (.08, .08, 1.3), rot=(.25, 0, 0), parent=f)
    box('WoodDark', (cx + 3.5, cy - 1.4, .9), (.1, 1.4, .1), parent=F)
    for k in range(4): cyl('Wood', (cx + 3.45, cy - 1.95 + k * .36, .75), .03, .03, 1.5, segs=5, rot=(0, .12, 0), parent=F)
    yard(2.0)

# ===================================================================== GUILD (Ateliê / Guilda dos Artesãos)
def guild():
    yard(2.6)
    hx, hy = 0, 5.0; w, d = 5.2, 3.8
    stone_wall((hx, hy, .75), (w, d, 1.5))
    box('PlasterWarm', (hx, hy, 1.95), (w - .1, d - .1, .9), parent=F)
    box('PlasterWarm', (hx, hy - .2, 3.35), (w + .5, d + .5, 1.9), parent=F)   # overhanging upper floor
    timber_face(hx - (w + .5) / 2 + .05, hx + (w + .5) / 2 - .05, hy - .2 - (d + .5) / 2 - .01, 2.42, 4.28)
    for x in (-1.6, 0, 1.6): box('WoodDark', (hx + x, hy - d / 2 - .25, 2.42), (.14, .5, .14), parent=F)  # jetty brackets
    gable_ends('PlasterWarm', (hx, hy - .2, 4.3), w + .5, d + .5, 2.4)
    shingle_roof('RoofTeal', (hx, hy - .2, 4.3), w + .5, d + .5, 2.4, rows=9, overhang=.4, ridge='WoodDark')
    # dormer
    box('PlasterWarm', (hx + .9, hy - 1.7, 5.15), (1.1, .9, .9), parent=F)
    shingle_roof('RoofTeal', (hx + .9, hy - 1.7, 5.6), 1.1, .9, .5, rows=3, overhang=.15)
    window((hx + .9, hy - 2.17, 5.1), .45, .45, arch=False)
    for x in (-1.5, 1.5):
        window((hx + x, hy - (d + .5) / 2 - .23, 3.35), .6, .7, arch=False)
        box('WoodDark', (hx + x, hy - (d + .5) / 2 - .4, 2.9), (.8, .26, .18), parent=F)
        for k in range(4): blob(rnd.choice(['FlowerPink', 'FlowerRed', 'FlowerYellow']), (hx + x - .3 + k * .2, hy - (d + .5) / 2 - .4, 3.05), .08, sub=1, amp=0, parent=F)
    box('WoodDark', (hx - 1.1, hy - d / 2 - .02, .95), (1.0, .14, 1.9), bevel=.03, parent=F)
    window((hx + 1.0, hy - d / 2 - .03, 1.2), 1.1, .7, arch=False)
    # hanging guild sign: a painter's palette
    box('Iron', (hx - 2.0, hy - d / 2 - .8, 2.65), (.05, 1.0, .05), parent=F)
    blob('WoodPale', (hx - 2.0, hy - d / 2 - 1.05, 2.25), .38, scale=(1.2, .12, 1), sub=2, amp=0, parent=F)
    for k, m in enumerate(['Paint1', 'Paint2', 'Paint3', 'Paint4']):
        blob(m, (hx - 2.25 + k * .17, hy - d / 2 - 1.1, 2.32 + (k % 2) * .08), .055, scale=(1, .5, 1), sub=1, amp=0, parent=F)
    # tapestries on the side wall
    for k, m in enumerate(['ClothPlum', 'ClothMustard']):
        box(m, (hx + w / 2 + .03, hy - .8 + k * 1.4, 1.95), (.03, .9, 1.4), parent=F)
    # easels with canvases in the yard
    for k, (x, y, yaw) in enumerate(((-1.6, .9, .35), (1.7, 1.1, -.4), (.1, 2.0, 0))):
        f = F @ Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z')
        for lx in (-.3, .3): box('WoodPale', (lx, 0, .75), (.05, .05, 1.5), rot=(.12, 0, 0), parent=f)
        box('WoodPale', (0, .25, .7), (.05, .05, 1.4), rot=(-.35, 0, 0), parent=f)
        box('WoodPale', (0, -.05, .78), (.75, .1, .05), parent=f)
        box('ClothCream', (0, -.1, 1.2), (.7, .03, .8), rot=(.12, 0, 0), parent=f)
        for j in range(3):
            box(['Paint1', 'Paint2', 'Paint3', 'Paint4'][(j + k) % 4], (-.2 + j * .2, -.13, 1.1 + (j % 2) * .2), (.18, .02, .24), rot=(.12, 0, 0), parent=f)
    cyl('Pot', (2.6, -.6, .35), .3, .25, .7, segs=12, parent=F)       # pottery wheel + pots
    cyl('WoodDark', (2.6, -.6, .73), .38, .38, .06, segs=16, parent=F)
    lathe('Pot', [(.08, 0), (.16, .1), (.17, .2), (.08, .32)], at=(2.6, -.6, .76), segs=12, parent=F)
    for k in range(5):
        a = rnd.random() * math.tau
        bush(*(F @ Vector((hx + math.cos(a) * 3.6, hy + 1 + math.sin(a) * 2.6, 0))).xy, rnd.uniform(.35, .55), rnd, 70 + k * 7)

{'castle': castle, 'tower': tower, 'forge': forge, 'arena': arena, 'guild': guild}[ROOM]()
root, stats = build_objects(f'Reino_{ROOM}')
name = f'campus-reino-{ROOM}-{version()}'
c = F @ Vector((0, 6, 0)); eye = F @ Vector((7, -11, 7))
preview(ROOT / 'review/campus-reino' / f'{name}-preview.png', cam_loc=tuple(eye), target=(c.x, c.y, 2.5 if ROOM != 'castle' else 5), lens=30)
export(name, root, stats, {'visualOnly': True, 'template': TEMPLATE})
