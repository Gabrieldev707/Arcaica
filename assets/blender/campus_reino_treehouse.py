"""Árvore do Núcleo as a tree-house: a tall, fat bulbous trunk with a round door and glowing round windows, two
wrap-around decks, a cabin and a hut bolted to the trunk, a little boat lodged in the high branches, ladders, a rope
swing, and a lookout poking out of an umbrella crown held high above the structures (so they stay in view).
An original homage to classic cartoon tree forts; arcane veins keep it part of the Arcádia."""
import math
from mathutils import Vector, Matrix
from campus_reino_kit import (box, cyl, blob, lathe, tube, bezier, canopy, gable_ends, shingle_roof, window,
                              cone_roof, flag, bm, _faces)

BASE = .5
FRONT = -math.pi / 2          # faces the panorama camera
STONES = ['StoneA', 'StoneB', 'StoneC', 'StoneD']

def build_treehouse(rnd):
    trunk = bezier((0, 0, BASE), (.2, -.1, 2.9), (-.3, .2, 5.6), (0, .15, 8.2), 20)
    def _tr(i):
        t = i / 20
        return [1.75, 1.5][i] if i < 2 else 1.42 - .66 * t + .22 * math.sin(t * math.pi * 1.3)
    trunk_r = [_tr(i) for i in range(21)]
    tube('Bark', trunk, trunk_r, segs=18, bump=.1, bump_freq=1.3, twist=.05, seed=1)
    for k in range(6):  # carved bark ridges
        pts = []; rad = []
        for i, p in enumerate(trunk[:-2]):
            ang = k / 6 * math.tau + i * .16
            pts.append(p + Vector((math.cos(ang), math.sin(ang), 0)) * trunk_r[i] * .95); rad.append(.13 * (1 - i / 24))
        tube('BarkDark', pts, rad, segs=7, bump=.1, seed=20 + k)
    for k in range(4):  # arcane veins
        pts = [p + Vector((math.cos(k / 4 * math.tau + 1.3 + i * .3), math.sin(k / 4 * math.tau + 1.3 + i * .3), 0)) * trunk_r[i + 1] * 1.05 for i, p in enumerate(trunk[1:-4])]
        tube('Arcane', pts, [.03] * len(pts), segs=6)

    def trunk_at(z):
        i = min(range(len(trunk)), key=lambda k: abs(trunk[k].z - z)); return trunk[i], trunk_r[i]

    def on_trunk(a, z, out=0.0):
        """Frame on the trunk surface: local +Y points outward, Z up."""
        c, r = trunk_at(z); d = Vector((math.cos(a), math.sin(a), 0)); p = Vector((c.x, c.y, z)) + d * (r + out)
        return Matrix.Translation(p) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z')

    # round front door + stepping stones through the planter gap
    f = on_trunk(FRONT, 1.25, -.12)
    box('WoodPale', (0, .02, -.05), (1.12, .3, 1.5), bevel=.04, parent=f)
    box('WoodDark', (0, .1, -.08), (.9, .3, 1.38), bevel=.03, parent=f)
    cyl('WoodPale', (0, .02, .7), .56, .56, .3, segs=20, rot=(math.pi / 2, 0, 0), parent=f)
    cyl('WoodDark', (0, .1, .62), .45, .45, .3, segs=20, rot=(math.pi / 2, 0, 0), parent=f)
    for x in (-.22, 0, .22): box('Wood', (x, .26, -.05), (.04, .02, 1.3), parent=f)
    blob('Brass', (.3, .3, -.05), .05, sub=1, amp=0, parent=f)
    cyl('WoodPale', (.85, .25, .2), .025, .025, .5, segs=5, parent=f)
    cyl('LanternGlow', (.85, .25, .55), .07, .07, .18, segs=6, smooth=False, parent=f)
    for k in range(4):
        y = -1.55 - k * .42
        box(rnd.choice(STONES), (rnd.uniform(-.05, .05), y, .56 if k < 2 else .1), (.75, .38, .1), bevel=.03, smooth=True)

    # round glowing windows
    for a, z in ((FRONT + .95, 2.45), (FRONT - 1.05, 3.5), (math.pi / 2 - .3, 2.8), (.35, 4.7), (FRONT + .25, 4.95), (math.pi - .4, 4.4), (FRONT + .6, 6.9), (FRONT - .35, 7.4), (math.pi / 2 + .5, 6.6)):
        f = on_trunk(a, z, -.06)
        cyl('WoodPale', (0, .08, 0), .34, .34, .2, segs=16, rot=(math.pi / 2, 0, 0), parent=f)
        cyl('WindowGlow', (0, .15, 0), .26, .26, .1, segs=16, rot=(math.pi / 2, 0, 0), parent=f)
        box('WoodDark', (0, .21, 0), (.5, .03, .04), parent=f); box('WoodDark', (0, .21, 0), (.04, .03, .5), parent=f)
        box('WoodDark', (0, .22, -.36), (.55, .16, .06), parent=f)

    # wrap-around balcony
    DECK_Z = 3.0; a0, a1 = FRONT - 1.25, FRONT + 1.7; steps = 22
    for i in range(steps):
        a = a0 + (a1 - a0) * (i + .5) / steps; c, r = trunk_at(DECK_Z); d = Vector((math.cos(a), math.sin(a), 0))
        mid = Vector((c.x, c.y, DECK_Z)) + d * (r + .45)
        box(rnd.choice(['Wood', 'WoodPale']), mid, (1.15, (r + .6) * (a1 - a0) / steps * .92, .08), rot=(0, 0, a), bevel=.015)
        outer = Vector((c.x, c.y, DECK_Z)) + d * (r + .98)
        if i % 2 == 0: box('WoodDark', outer + Vector((0, 0, .38)), (.07, .07, .72), rot=(0, 0, a))
        box('Wood', outer + Vector((0, 0, .74)), (.07, (r + 1) * (a1 - a0) / steps * 1.04, .07), rot=(0, 0, a))
        if i % 4 == 1:
            tube('WoodDark', [Vector((c.x, c.y, DECK_Z - 1.1)) + d * (r - .05), outer + Vector((0, 0, -.06))], [.05, .05], segs=5)

    # cabin bolted to the trunk
    f = on_trunk(.25, 4.0, -.2)
    box('WoodPale', (0, .85, 0), (1.9, 1.5, 1.35), bevel=.03, parent=f)
    for x in (-.95, .95): box('WoodDark', (x, .85, 0), (.1, 1.55, 1.4), parent=f)
    box('WoodDark', (0, .85, -.68), (2.0, 1.6, .1), parent=f)
    f2 = f @ Matrix.Translation((0, .85, .68)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')
    gable_ends('WoodPale', (0, 0, 0), 1.5, 1.9, .85, parent=f2)
    shingle_roof('Roof', (0, 0, 0), 1.5, 1.9, .85, rows=4, overhang=.22, m2='RoofDark', parent=f2)
    window((0, 1.62, .05), .45, .45, parent=f, arch=False)
    for x in (-.7, .7): tube('WoodDark', [f @ Vector((x, 1.4, -.68)), f @ Vector((x * .6, .1, -1.6))], [.06, .06], segs=5)
    cyl('GreyStone', (.6, 1.1, 1.2), .14, .12, .9, segs=8, parent=f)

    def ladder(p0, p1, width=.45, rungs=.32):
        p0, p1 = Vector(p0), Vector(p1); d = (p1 - p0); side = Vector((-d.y, d.x, 0)).normalized() * width / 2
        for sgn in (-1, 1): tube('WoodDark', [p0 + side * sgn, p1 + side * sgn], [.035, .035], segs=5)
        n = int(d.length / rungs)
        for k in range(1, n):
            q = p0 + d * (k / n); tube('Wood', [q - side, q + side], [.025, .025], segs=4)
    c, r = trunk_at(1.5); d = Vector((math.cos(FRONT + .8), math.sin(FRONT + .8), 0))
    ladder(Vector((c.x, c.y, .55)) + d * (r + .75), Vector((c.x, c.y, DECK_Z + .05)) + d * (r + .45))
    c, r = trunk_at(3.5); d = Vector((math.cos(FRONT + 1.55), math.sin(FRONT + 1.55), 0))
    ladder(Vector((c.x, c.y, DECK_Z + .05)) + d * (r + .55), Vector((c.x, c.y, 4.3)) + d * (r + .35))

    # upper deck with a hut, reached by a second ladder
    DECK2 = 5.9; b0, b1 = FRONT - 1.5, FRONT + .5
    for i in range(16):
        a = b0 + (b1 - b0) * (i + .5) / 16; c, r = trunk_at(DECK2); d = Vector((math.cos(a), math.sin(a), 0))
        box(rnd.choice(['Wood', 'WoodPale']), Vector((c.x, c.y, DECK2)) + d * (r + .4), (1.0, (r + .5) * (b1 - b0) / 16 * .92, .08), rot=(0, 0, a), bevel=.015)
        outer = Vector((c.x, c.y, DECK2)) + d * (r + .86)
        if i % 2 == 0: box('WoodDark', outer + Vector((0, 0, .34)), (.06, .06, .64), rot=(0, 0, a))
        box('Wood', outer + Vector((0, 0, .66)), (.06, (r + .9) * (b1 - b0) / 16 * 1.04, .06), rot=(0, 0, a))
        if i % 4 == 2: tube('WoodDark', [Vector((c.x, c.y, DECK2 - 1.0)) + d * (r - .05), outer + Vector((0, 0, -.05))], [.045, .045], segs=5)
    f = on_trunk(FRONT - 1.05, DECK2 + .55, -.15)
    box('PlasterWarm', (0, .6, 0), (1.3, 1.0, 1.0), bevel=.03, parent=f)
    for x in (-.65, .65): box('WoodDark', (x, .6, 0), (.09, 1.05, 1.05), parent=f)
    f3 = f @ Matrix.Translation((0, .6, .5)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')
    gable_ends('PlasterWarm', (0, 0, 0), 1.0, 1.3, .6, parent=f3)
    shingle_roof('RoofTeal', (0, 0, 0), 1.0, 1.3, .6, rows=3, overhang=.2, parent=f3)
    window((0, 1.12, .02), .38, .4, parent=f, arch=False)
    c, r = trunk_at(4.6); d = Vector((math.cos(FRONT - .55), math.sin(FRONT - .55), 0))
    ladder(Vector((c.x, c.y, DECK_Z + .05)) + d * (r + .5), Vector((c.x, c.y, DECK2 + .05)) + d * (r + .38))

    # a little boat lodged in the high branches, mast and pennant up
    c, r = trunk_at(7.3); ba = FRONT + 1.15; bd = Vector((math.cos(ba), math.sin(ba), 0))
    BC = Vector((c.x, c.y, 7.35)) + bd * (r + 1.0)
    bf = Matrix.Translation(BC) @ Matrix.Rotation(ba + math.pi / 2, 4, 'Z') @ Matrix.Rotation(.12, 4, 'X')
    hull = bm('Wood'); L, W, D = 2.6, .95, .6; rings = []
    for i in range(13):
        u = i / 12 * 2 - 1; w = W / 2 * max(.04, (1 - u * u) ** .55); dep = D * (.75 + .25 * (1 - u * u)); lift = .18 * u ** 4
        rings.append([hull.verts.new(bf @ Vector((u * L / 2, w * math.sin(th), lift - dep * math.cos(th)))) for th in [(-.5 + k / 8) * math.pi for k in range(9)]])
    for a_, b_ in zip(rings, rings[1:]):
        for k in range(8): hull.faces.new((a_[k], a_[k + 1], b_[k + 1], b_[k]))
    for f_ in _faces([v for ring in rings for v in ring]): f_.smooth = True
    for side in (0, 8):
        tube('WoodDark', [ring[side].co + Vector((0, 0, .03)) for ring in rings], [.04] * 13, segs=5)
    box('WoodPale', (0, 0, -.1), (L * .8, W * .8, .05), parent=bf)
    cyl('WoodDark', (0, 0, .75), .045, .035, 1.7, segs=6, parent=bf)
    sail = bm('ClothCream'); sv = []
    for i in range(5):
        for j in range(4):
            z = .35 + i * .26; x = -.05 - j * .25 * (1 - i * .12); bulge = math.sin(j / 3 * math.pi) * .14
            sv.append(sail.verts.new(bf @ Vector((x, bulge, z))))
    for i in range(4):
        for j in range(3): sail.faces.new((sv[i * 4 + j], sv[i * 4 + j + 1], sv[(i + 1) * 4 + j + 1], sv[(i + 1) * 4 + j]))
    for f_ in _faces(sv): f_.smooth = True
    flag((0, 0, 1.6), .15, 'ClothRed', parent=bf, length=.5)
    for k in (-1, 1):  # the branch cradling it
        tube('Bark', [Vector((c.x, c.y, 6.6)) + bd * (r - .1), BC + Vector((0, 0, -.55)) + Vector((-bd.y, bd.x, 0)) * k * .7], [.22, .12], segs=8, bump=.1, seed=70 + k)

    # festoon lights draped under both deck rails (they glow at night)
    for dz, (s0, s1), rr in ((DECK_Z, (a0, a1), 1.0), (DECK2, (b0, b1), .88)):
        c, r = trunk_at(dz); n = 9
        for i in range(n):
            u0, u1 = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n
            for t in range(1, 4):
                u = u0 + (u1 - u0) * t / 4; sag = math.sin(t / 4 * math.pi) * .16
                q = Vector((c.x, c.y, dz + .62 - sag)) + Vector((math.cos(u), math.sin(u), 0)) * (r + rr)
                blob('LanternGlow' if t != 2 else 'WindowGlow', q, .035, sub=1, amp=0)

    # rope swing
    sa = FRONT - 1.9; sw = Vector((math.cos(sa), math.sin(sa), 0)) * 2.9; side = Vector((-math.sin(sa), math.cos(sa), 0))
    for x in (-.28, .28):
        q = sw + side * x; cyl('Sack', (q.x, q.y, 2.6), .012, .012, 3.4, segs=4)
    box('WoodPale', (sw.x, sw.y, .92), (.25, .7, .06), rot=(0, 0, sa), bevel=.015)

    # buttress roots, clear of the door path
    for k, a in enumerate((.2, 1.2, 2.2, 3.1, 3.85, 5.6)):
        c, s = math.cos(a), math.sin(a); end = rnd.uniform(3.0, 3.5)
        path = bezier((c * .6, s * .6, BASE + 1.3), (c * 1.5, s * 1.5, BASE + .6), (c * 2.3, s * 2.3, .95), (c * end, s * end, .06), 14)
        path[-1].z = .07; path[-2].z = max(path[-2].z, .1)
        tube('Bark', path, [.55 * (1 - i / 14) ** .8 + .07 for i in range(15)], segs=10, bump=.14, seed=40 + k)
        if k % 2 == 0:
            vp = [p + Vector((0, 0, .55 * (1 - i / 14) ** .8 + .06)) for i, p in enumerate(path[1:-3], 1)]
            tube('Arcane', vp, [.024] * len(vp), segs=5)

    # branches into a big puffy crown
    tips = []
    for k in range(8):
        a = k / 8 * math.tau + .5; c, s = math.cos(a), math.sin(a)
        front = math.cos(a - FRONT)                           # 1 = towards the plaza camera
        reach = rnd.uniform(2.4, 3.2) * (1 - .25 * max(0, front)); lift = rnd.uniform(1.3, 2.0) + .6 * max(0, front); start = Vector(trunk[16 + k % 4])
        path = bezier(start, start + Vector((c * .8, s * .8, .5)), start + Vector((c * reach * .7, s * reach * .7, lift * .8)), start + Vector((c * reach, s * reach, lift)), 10)
        tube('Bark', path, [.4 * (1 - i / 11) + .08 for i in range(11)], segs=9, bump=.1, seed=60 + k)
        tips.append(path[-1])
    tips.append(Vector((-.5, .8, 10.0)))
    CROWN = Vector((0, .6, 9.2)); LOOK = Vector((1.3, -.2, 10.2))
    for i, t in enumerate(tips):
        canopy(t + Vector((0, 0, .15)), 1.95 if i == len(tips) - 1 else rnd.uniform(1.4, 1.7), rnd, ('LeafD', 'LeafA', 'LeafC'), squash=.68, clumps=8, seed=200 + i, soft_at=CROWN, sub=3, clump_sub=3, ragged=.08)
    for k in range(10):
        a = k / 10 * math.tau + .2; rr = rnd.uniform(1.4, 2.4); q = Vector((math.cos(a) * rr, math.sin(a) * rr + .5, 8.9 + rnd.uniform(-.2, .3)))
        if (q.xy - LOOK.xy).length < 1.2: continue
        blob(rnd.choice(['LeafA', 'LeafB']), q, rnd.uniform(1.0, 1.3), scale=(1, 1, .7), sub=4, amp=.1, freq=1.2, seed=260 + k, soft=CROWN, soft_w=.85)

    # lookout room poking out of the crown
    lathe('WoodPale', [(.8, 0), (.82, 1.1)], at=LOOK, segs=14)
    lathe('WoodDark', [(.92, -.12), (.92, 0), (.5, 0)], at=LOOK, segs=14)
    for k in range(4):
        a = k / 4 * math.tau + .4
        f = Matrix.Translation(LOOK + Vector((math.cos(a) * .8, math.sin(a) * .8, .6))) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z')
        box('WindowGlow', (0, 0, 0), (.36, .06, .4), parent=f); box('WoodDark', (0, .02, 0), (.46, .05, .5), parent=f)
    cone_roof('Roof', (LOOK.x, LOOK.y, LOOK.z + 1.1), .95, 1.3, segs=14, flare=.15)
    flag((LOOK.x, LOOK.y, LOOK.z + 2.4), 1.0, 'ClothRoyal')
    tube('WoodDark', [LOOK + Vector((0, 0, -.1)), Vector(trunk[-1]) + Vector((.2, -.1, 0))], [.18, .14], segs=8)

    for k in range(40):  # blossoms
        a = rnd.random() * math.tau; rr = rnd.uniform(0, 3.4); z = 10.6 - rr * .35 + rnd.uniform(-.1, .2)
        blob('Crystal' if k % 4 == 0 else 'FlowerWhite', (math.cos(a) * rr, math.sin(a) * rr, z), .07, sub=1, amp=0, seed=600 + k)
