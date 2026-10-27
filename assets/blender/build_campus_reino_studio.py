"""Campus Reino — Ateliê dos Autômatos: the Campus version of the agent/support studio (the Nave uses its white
technical bay). A round guild workshop in timber and stone: rune dais in the middle (where the robot is shown),
hearth, shelves of books and potions, a workbench with gears and robot parts, banners, a candle wheel.

Run: blender -b -P assets/blender/build_campus_reino_studio.py -- --version v1
Centred on the origin. The camera looks from Blender -Y towards +Y, so the richest wall is the back (+Y) half.
Every surface faces inwards (boxes / capped cylinders), so it reads from inside without double-sided materials.
"""
import sys, pathlib, math, random
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from campus_reino_kit import *

reset(); rnd = random.Random(31)
R = 8.6; H = 6.2; STONES = ['StoneA', 'StoneB', 'StoneC', 'StoneD']

# ---------------------------------------------------------------- floor: planks, a stone ring, the rune dais
for k in range(-int(R / .32), int(R / .32) + 1):
    y = k * .32; half = math.sqrt(max(0, R * R - y * y))
    x = -half
    while x < half - .2:
        L = min(rnd.uniform(1.4, 2.6), half - x)
        box(rnd.choice(['Wood', 'WoodPale', 'Wood']), (x + L / 2, y, -.03), (L - .02, .3, .06), bevel=.012)
        x += L
rr = 1.7
while rr < 2.9:
    n = max(8, int(math.tau * rr / .45)); ph = rnd.random()
    for i in range(n):
        a = (i + ph) / n * math.tau
        box(rnd.choice(STONES), (rr * math.cos(a), rr * math.sin(a), .01), (.38, math.tau * rr / n * .9, .06), rot=(0, 0, a), bevel=.025, smooth=True)
    rr += .42
# dais: the model stands at three y ≈ .264 (same as the Nave dock)
lathe('CastleStone', [(1.32, 0), (1.32, .14), (1.25, .2), (1.2, .245), (0.001, .245)], segs=48)
lathe('CastleStoneDark', [(1.36, 0), (1.36, .05)], segs=48, cap=False)
lathe('Arcane', [(1.06, .246), (1.1, .246), (1.1, .25), (1.06, .25)], segs=64, cap=False)
for k in range(12):  # rune marks around the dais rim
    a = k / 12 * math.tau
    box('Arcane', (1.27 * math.cos(a), 1.27 * math.sin(a), .17), (.03, .12, .05), rot=(0, 0, a))
for a in (math.pi / 2 + .8, math.pi / 2 - .8, math.pi + .5, -.5):  # crystal posts on the stone ring, clear of the camera side
    p = Vector((math.cos(a), math.sin(a), 0)) * 2.45
    cyl('CastleStone', (p.x, p.y, .35), .16, .2, .7, segs=8)
    blob('Crystal', (p.x, p.y, .92), .13, scale=(1, 1, 2.0), sub=0, amp=0, smooth=False)

# ---------------------------------------------------------------- walls: stone courses with timber posts
SEG = 28
for i in range(SEG):
    a = (i + .5) / SEG * math.tau; w = math.tau * R / SEG
    f = Matrix.Translation((R * math.cos(a), R * math.sin(a), 0)) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z')
    back = math.sin(a) > -.15
    window_here = back and i % 4 == 1
    for row in range(int(H / .5)):
        z = .25 + row * .5
        if window_here and 2.0 < z < 4.4: continue
        off = (row % 2) * .5
        for c in range(2):
            x = (c - .5 + off * .5) * w / 2
            box(rnd.choice(['WallStone', 'StoneB', 'StoneD', 'WallStone']), (x, rnd.uniform(-.03, .03), z), (w / 2 - .03, .5, .47), bevel=.05, smooth=True, parent=f)
    if window_here:
        box('WallStone', (0, 0, 3.2), (w, .5, .1), parent=f)
        box('WindowGlow', (0, .2, 3.2), (w * .62, .05, 2.2), parent=f)
        for x in (-w * .33, w * .33): box('WoodDark', (x, -.02, 3.2), (.12, .55, 2.4), parent=f)
        box('WoodDark', (0, -.02, 3.2), (.06, .5, 2.2), parent=f); box('WoodDark', (0, -.02, 3.2), (w * .66, .5, .06), parent=f)
        box('WoodDark', (0, -.25, 2.05), (w * .8, .3, .1), parent=f)   # sill
    if i % 2 == 0:  # timber post
        box('WoodDark', (-w / 2, -.32, H / 2), (.26, .2, H), bevel=.03, parent=f)
    lathe('WoodDark', [(R - .25, H + .02), (R + .4, H + .02)], segs=SEG * 2, cap=False)
# ceiling: radial beams over a plank disc (bottom cap faces down, into the room)
cyl('WoodDark', (0, 0, H + .25), R + .5, R + .5, .3, segs=64)
for k in range(12):
    a = k / 12 * math.tau
    box('Wood', (math.cos(a) * R / 2, math.sin(a) * R / 2, H - .05), (R, .24, .3), rot=(0, 0, a), bevel=.03)
lathe('Wood', [(1.1, H - .25), (1.3, H - .25), (1.3, H + .1), (1.1, H + .1)], segs=24)

# ---------------------------------------------------------------- candle wheel over the dais
cyl('Iron', (0, 0, H - .9), .02, .02, 1.7, segs=6)
lathe('Iron', [(1.5, H - 1.78), (1.56, H - 1.78), (1.56, H - 1.7), (1.5, H - 1.7)], segs=48, cap=False)
for k in range(10):
    a = k / 10 * math.tau; p = Vector((math.cos(a), math.sin(a), 0)) * 1.53
    cyl('PlasterWarm', (p.x, p.y, H - 1.62), .035, .035, .16, segs=6)
    blob('LanternGlow', (p.x, p.y, H - 1.5), .03, scale=(1, 1, 1.6), sub=1, amp=0)
for k in range(4):
    a = k / 4 * math.tau
    tube('Iron', [Vector((0, 0, H - .1)), Vector((math.cos(a) * 1.53, math.sin(a) * 1.53, H - 1.72))], [.012, .012], segs=4, cap=False)

# ---------------------------------------------------------------- back wall: hearth with embers
def at_wall(a, inset, z=0.0):
    return Matrix.Translation(((R - inset) * math.cos(a), (R - inset) * math.sin(a), z)) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z')   # local -Y faces into the room
hf = at_wall(math.pi / 2, .7)
box('CastleStone', (0, 0, 1.1), (3.0, 1.2, 2.2), bevel=.06, smooth=True, parent=hf)
box('Soil', (0, -.25, .75), (1.7, .9, 1.2), parent=hf)
box('CastleStoneDark', (0, -.1, 2.3), (3.3, 1.5, .25), bevel=.04, parent=hf)
box('CastleStone', (0, .1, 4.2), (2.2, .9, 3.6), bevel=.05, smooth=True, parent=hf)
for k in range(5):
    box('BarkDark', (rnd.uniform(-.5, .5), -.35, .25 + k * .05), (1.1, .14, .14), rot=(0, rnd.uniform(-.2, .2), rnd.uniform(-.6, .6)), parent=hf)
for k in range(8):
    blob('ForgeGlow', (rnd.uniform(-.55, .55), -.4, .22 + rnd.uniform(0, .12)), rnd.uniform(.06, .11), sub=1, amp=.2, seed=k, parent=hf)
cyl('Iron', (0, -.6, .7), .02, .02, .9, segs=5, rot=(0, math.pi / 2, 0), parent=hf)
blob('Iron', (0, -.6, .55), .2, scale=(1, 1, .8), sub=2, amp=0, parent=hf)   # cauldron
# big gear on the chimney breast: the arcane-tech guild mark
gf = hf @ Matrix.Translation((0, -.48, 4.0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
cyl('Brass', (0, 0, 0), .72, .72, .1, segs=24, parent=gf)
for k in range(12):
    a = k / 12 * math.tau
    box('Brass', (math.cos(a) * .78, math.sin(a) * .78, 0), (.18, .16, .1), rot=(0, 0, a), parent=gf)
cyl('WoodDark', (0, 0, -.04), .42, .42, .12, segs=20, parent=gf)
blob('Arcane', (0, 0, -.1), .14, sub=2, amp=0, parent=gf)

# ---------------------------------------------------------------- shelves of books, potions and scrolls
BOOKS = ['ClothRed', 'ClothTeal', 'ClothMustard', 'ClothIndigo', 'ClothPlum', 'ClothRoyal', 'WoodDark']
def shelf(a):
    f = at_wall(a, .55)
    for x in (-1.0, 1.0): box('WoodDark', (x, 0, 1.6), (.1, .5, 3.2), parent=f)
    for k in range(5):
        z = .35 + k * .68
        box('Wood', (0, 0, z), (2.1, .5, .06), parent=f)
        x = -.95
        while x < .9:
            if rnd.random() < .22:   # a potion or a scroll in between the books
                if rnd.random() < .5: blob(rnd.choice(['Crystal', 'Glass']), (x + .07, -.05, z + .1), .07, scale=(1, 1, 1.2), sub=1, amp=0, parent=f)
                else: cyl('Sack', (x + .07, -.05, z + .06), .045, .045, .32, segs=6, rot=(math.pi / 2, 0, 0), parent=f)
                x += .17; continue
            t = rnd.uniform(.06, .11); hgt = rnd.uniform(.32, .5)
            box(rnd.choice(BOOKS), (x + t / 2, -.02, z + .03 + hgt / 2), (t, .34, hgt), rot=(0, rnd.uniform(-.06, .06), 0), parent=f)
            x += t + .01
for a in (math.pi / 2 + .62, math.pi / 2 - .62, math.pi + .35, -.35): shelf(a)

# ---------------------------------------------------------------- workbench with gears and a half-built automaton
wf = at_wall(.55, 1.6)
box('Wood', (0, 0, .92), (2.6, 1.0, .1), bevel=.02, parent=wf)
for x in (-1.15, 1.15):
    for y in (-.38, .38): box('WoodDark', (x, y, .45), (.12, .12, .9), parent=wf)
for k in range(5):
    r = rnd.uniform(.1, .22); p = (rnd.uniform(-1.0, .2), rnd.uniform(-.3, .3), .99)
    cyl('Brass' if k % 2 else 'Iron', p, r, r, .04, segs=14, parent=wf)
    for t in range(8):
        a = t / 8 * math.tau
        box('Brass' if k % 2 else 'Iron', (p[0] + math.cos(a) * (r + .025), p[1] + math.sin(a) * (r + .025), .99), (.04, .035, .04), rot=(0, 0, a), parent=wf)
blob('CowWhite', (.75, 0, 1.25), .22, scale=(1, 1, 1.1), sub=3, amp=0, parent=wf)          # an automaton head on the bench
blob('Glass', (.75, -.17, 1.27), .12, scale=(1, .4, .7), sub=2, amp=0, parent=wf)
for s in (-1, 1): blob('Arcane', (.75 + s * .05, -.21, 1.28), .025, sub=1, amp=0, parent=wf)
box('Iron', (.1, .25, 1.0), (.5, .08, .04), rot=(0, 0, .3), parent=wf)                     # tools
cyl('WoodDark', (-.1, .3, 1.0), .03, .03, .35, segs=6, rot=(0, math.pi / 2, .5), parent=wf)
lamp = wf @ Matrix.Translation((-1.0, .3, .97))
cyl('Iron', (0, 0, .25), .02, .02, .5, segs=5, parent=lamp); cyl('LanternGlow', (0, 0, .55), .06, .06, .14, segs=6, smooth=False, parent=lamp)
# a second bench on the other side with scrolls and a lectern
lf = at_wall(math.pi - .35 - .9, 1.4)
box('WoodDark', (0, 0, .55), (.5, .5, 1.1), bevel=.03, parent=lf)
box('Wood', (0, -.05, 1.15), (.8, .6, .06), rot=(.35, 0, 0), parent=lf)
box('PlasterWarm', (0, -.08, 1.19), (.62, .44, .02), rot=(.35, 0, 0), parent=lf)

# ---------------------------------------------------------------- banners, barrels, crates, rugs
for a, c in ((math.pi / 2 + 1.25, 'ClothRoyal'), (math.pi / 2 - 1.25, 'ClothRoyal'), (math.pi / 2 + 1.9, 'ClothMustard'), (math.pi / 2 - 1.9, 'ClothMustard')):
    banner((0, 0, 4.2), .9, 1.8, c, parent=at_wall(a, .32))
for k, a in enumerate((-.9, -1.3, 3.9, 4.25, -2.0)):
    p = Vector((math.cos(a), math.sin(a), 0)) * (R - 1.1)
    if k % 2: box('Wood', (p.x, p.y, .3), (.6, .6, .6), rot=(0, 0, a), bevel=.03)
    else:
        lathe('Wood', [(.3, 0), (.36, .35), (.3, .7), (0.001, .7)], at=(p.x, p.y, 0), segs=14)
        for z in (.12, .58): lathe('Iron', [(.33, z), (.34, z + .04)], at=(p.x, p.y, 0), segs=14, cap=False)
cyl('ClothRed', (0, -3.9, .015), 1.4, 1.4, .02, segs=32, smooth=False)       # rug in front of the dais (camera side)
cyl('ClothMustard', (0, -3.9, .03), 1.1, 1.1, .02, segs=32, smooth=False)
for s in (-1, 1):  # two lamp posts flanking the front of the dais
    cyl('Iron', (s * 2.2, -1.9, 1.0), .04, .05, 2.0, segs=8)
    cyl('LanternGlow', (s * 2.2, -1.9, 2.12), .08, .08, .22, segs=6, smooth=False)
    cyl('Iron', (s * 2.2, -1.9, 2.3), .02, .12, .14, segs=6)


# ---------------------------------------------------------------- v3: the workshop comes alive
# rose windows (stained glass) high on the back wall, either side of the chimney
for a in (math.pi / 2 + .42, math.pi / 2 - .42):
    f = at_wall(a, .32, 4.6)
    cyl('WoodDark', (0, -.05, 0), .78, .78, .14, segs=24, rot=(math.pi / 2, 0, 0), parent=f)
    cyl('WindowGlow', (0, -.1, 0), .66, .66, .06, segs=24, rot=(math.pi / 2, 0, 0), parent=f)
    for k in range(8):
        b = k / 8 * math.tau
        box(['Paint1', 'Paint2', 'Paint3', 'Paint4'][k % 4], (math.cos(b) * .42, -.14, math.sin(b) * .42), (.26, .02, .2), rot=(0, -b, 0), parent=f)
        box('WoodDark', (math.cos(b) * .33, -.15, math.sin(b) * .33), (.62, .03, .04), rot=(0, -b, 0), parent=f)
    cyl('Crystal', (0, -.16, 0), .14, .14, .03, segs=12, rot=(math.pi / 2, 0, 0), parent=f)

# brass pipes running round the wall with gauges and valves
for z in (2.45, 2.62):
    pts = []
    for k in range(25):
        a = math.pi / 2 - 2.2 + 4.4 * k / 24
        pts.append(Vector(((R - .45) * math.cos(a), (R - .45) * math.sin(a), z)))
    tube('Brass', pts, [.045] * len(pts), segs=8, cap=False)
for k, a in enumerate((math.pi / 2 - 1.6, math.pi / 2 + 1.6, math.pi / 2 - .95, math.pi / 2 + .95)):
    f = at_wall(a, .55, 2.53)
    cyl('Brass', (0, -.1, 0), .14, .14, .06, segs=16, rot=(math.pi / 2, 0, 0), parent=f)
    cyl('PlasterWarm', (0, -.14, 0), .11, .11, .02, segs=16, rot=(math.pi / 2, 0, 0), parent=f)
    box('Iron', (.03, -.155, .02), (.08, .01, .012), rot=(0, .6 + k, 0), parent=f)
    if k % 2: cyl('TargetRed', (0, -.05, -.35), .07, .07, .03, segs=10, parent=f)

# lanterns hanging on chains from the beams, herbs drying between them
for k in range(6):
    a = k / 6 * math.tau + .25; p = Vector((math.cos(a), math.sin(a), 0)) * 4.6
    cyl('Iron', (p.x, p.y, H - .65), .008, .008, 1.3, segs=4)
    cyl('Iron', (p.x, p.y, H - 1.35), .11, .09, .05, segs=6)
    cyl('LanternGlow', (p.x, p.y, H - 1.5), .075, .075, .22, segs=6, smooth=False)
    for t in range(4): cyl('Iron', (p.x + math.cos(t * 1.57) * .08, p.y + math.sin(t * 1.57) * .08, H - 1.5), .008, .008, .24, segs=3)
    cyl('Iron', (p.x, p.y, H - 1.64), .02, .1, .06, segs=6)
for k in range(9):
    a = k / 9 * math.tau + .6; p = Vector((math.cos(a), math.sin(a), 0)) * rnd.uniform(5.6, 7.2)
    for t in range(3):
        q = p + Vector((rnd.uniform(-.2, .2), rnd.uniform(-.2, .2), 0))
        cyl('Sack', (q.x, q.y, H - .45), .006, .006, .5, segs=3)
        blob(rnd.choice(['LeafB', 'LeafD', 'FlowerYellow', 'LeafA']), (q.x, q.y, H - .82), .09, scale=(.6, .6, 1.8), sub=1, amp=.3, seed=k * 3 + t)

# map table with a globe, a telescope on a tripod, potted plants
mt = at_wall(math.pi + .9, 2.4)
box('WoodDark', (0, 0, .78), (1.5, 1.0, .07), bevel=.02, parent=mt)
for x in (-.65, .65):
    for y in (-.4, .4): box('WoodDark', (x, y, .38), (.08, .08, .76), parent=mt)
box('PlasterWarm', (-.15, 0, .82), (1.0, .7, .01), rot=(0, 0, .1), parent=mt)
for k in range(5): box(['ClothRed', 'ClothTeal', 'Brass'][k % 3], (-.4 + k * .17, rnd.uniform(-.2, .2), .83), (.05, .05, .01), parent=mt)
lathe('Brass', [(.12, 0), (.04, .04), (.03, .18)], at=(.5, .2, .81), segs=10, parent=mt)
blob('ClothTeal', (.5, .2, 1.17), .17, sub=3, amp=0, parent=mt)
lathe('Brass', [(.19, 0), (.2, 0), (.2, .02), (.19, .02)], at=(.5, .2, 1.17), segs=24, rot=(1.2, 0, 0), parent=mt, cap=False)
tp = at_wall(math.pi + 1.45, 2.0)
for k in range(3):
    a = k / 3 * math.tau
    tube('WoodDark', [tp @ Vector((0, 0, 1.25)), tp @ Vector((math.cos(a) * .4, math.sin(a) * .4, 0))], [.025, .02], segs=5)
cyl('Brass', (0, 0, 1.4), .08, .12, 1.0, segs=12, rot=(0, -.9, .3), parent=tp)
for k, a in enumerate((-.75, 4.0, math.pi / 2 + 2.5)):
    p = Vector((math.cos(a), math.sin(a), 0)) * (R - 1.0)
    lathe('Pot', [(.16, 0), (.22, .25), (.2, .4), (.0, .38)], at=(p.x, p.y, 0), segs=12)
    for t in range(6):
        b = t / 6 * math.tau
        blob(['LeafA', 'LeafC', 'LeafB'][t % 3], (p.x + math.cos(b) * .14, p.y + math.sin(b) * .14, .55 + (t % 2) * .15), .16, scale=(1, 1, 1.4), sub=2, amp=.15, seed=k * 9 + t)

# robot parts hung on a wall board (the guild's arcane trade): an arm, a hand, eyes, gears
rb = at_wall(math.pi / 2 - 1.95, .45, 1.2)
box('WoodPale', (0, 0, 1.0), (2.0, .08, 1.5), bevel=.02, parent=rb)
for x in (-.6, .6): tube('CowWhite', [rb @ Vector((x, -.08, 1.55)), rb @ Vector((x + .08, -.1, 1.15)), rb @ Vector((x, -.1, .75))], [.07, .06, .05], segs=8)
blob('CowWhite', (0, -.1, 1.25), .22, sub=3, amp=0, parent=rb)
blob('Glass', (0, -.27, 1.27), .13, scale=(1, .35, .7), sub=2, amp=0, parent=rb)
for s_ in (-1, 1): blob('Arcane', (s_ * .06, -.31, 1.29), .025, sub=1, amp=0, parent=rb)
for k in range(4):
    r = .1 + k * .03; c = (-.75 + k * .5, -.08, .45)
    cyl('Brass', c, r, r, .03, segs=12, rot=(math.pi / 2, 0, 0), parent=rb)

# rune workstation: a lectern with a glowing arcane panel (the guild's "terminal")
ws = at_wall(-.12, 1.7)
box('WoodDark', (0, 0, .5), (.9, .6, 1.0), bevel=.03, parent=ws)
box('Brass', (0, -.05, 1.25), (.86, .08, .56), rot=(.35, 0, 0), bevel=.02, parent=ws)
box('Arcane', (0, -.1, 1.27), (.72, .02, .42), rot=(.35, 0, 0), parent=ws)
for k in range(3): box('Crystal', (-.28 + k * .28, -.2, 1.02), (.12, .1, .05), parent=ws)

# a big gear wheel in the roof, its own node so it can turn
with group('StudioGear', pivot=(0, 0, H - .25)):
    cyl('Brass', (0, 0, H - .25), 1.0, 1.0, .08, segs=32)
    for k in range(16):
        a = k / 16 * math.tau
        box('Brass', (math.cos(a) * 1.07, math.sin(a) * 1.07, H - .25), (.2, .14, .08), rot=(0, 0, a))
    cyl('WoodDark', (0, 0, H - .3), .55, .55, .08, segs=24)
    for k in range(6):
        a = k / 6 * math.tau
        box('Brass', (math.cos(a) * .5, math.sin(a) * .5, H - .34), (.9, .08, .05), rot=(0, 0, a))

root, stats = build_objects('ReinoStudio')
name = f'campus-reino-studio-{version()}'
preview(ROOT / 'review/campus-reino' / f'{name}-preview.png', cam_loc=(.15, -5.6, 2.7), target=(0, 0, 1.38), lens=30)
export(name, root, stats, {'visualOnly': True})
