"""Campus Reino kit: stylized-fantasy primitives batched per (group, material). Blender Z-up, metres.

Three.js (x, y, z) = Blender (x, z, -y). Layout constants below are the single source for every Reino build script
and are mirrored by `reinoSlots` in src/world/sectorAlphaLayout.ts.
"""
import bpy, bmesh, math, random, json, pathlib, sys
from mathutils import Vector, Matrix, noise

ROOT = pathlib.Path(__file__).resolve().parents[2]
BATCH = {}      # (group, material) -> bmesh
SOFT = {}       # (group, material) -> {BMVert: (centre, weight)}  radial "cloud" normals for foliage
PIVOTS = {}     # group -> Vector (animated groups export with their origin at the pivot)
MATS = {}
PREVIEW_COLOUR = ['MATERIAL']   # set to 'VERTEX' by scripts that paint vertex colours
GROUP = ['main']

# ------------------------------------------------------------------ layout (three.js x, z)
SLOTS3 = {'COMMAND': (0, -21), 'LAB': (16, -4), 'ACADEMY': (-16, -4), 'WORKSHOP': (-18, 7), 'STUDIO': (18, 7)}
GATE3 = (0, 40)
RIVER3 = [(-90, -1), (-55, -6), (-32, -11.5), (-15, -15), (0, -14.5), (15, -15.5), (32, -11.5), (55, -6), (90, -1)]
RIVER_W = 4.6
PLAZA_R = 7.6
HILL3 = (0, -36); HILL_H = 3.4; HILL_TOP = 5.8; HILL_BASE = 13.5

def b3(p):
    """three.js (x, z) -> Blender (x, y)."""
    return Vector((p[0], -p[1]))

def slot(name):
    return b3(SLOTS3[name])

def outward(name):
    v = slot(name); return Vector((v.x, v.y, 0)).normalized()

def frame(name, push=0.0):
    """Local frame at a room yard: local +Y points away from the plaza (building behind), front faces the plaza."""
    u = outward(name); p = slot(name) + u.xy * push
    return Matrix.Translation((p.x, p.y, 0)) @ Matrix.Rotation(math.atan2(u.y, u.x) - math.pi / 2, 4, 'Z')

def _catmull(pts, n=10):
    pts = [Vector(p) for p in pts]; out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n
            out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1]); return out

RIVER = _catmull([b3(p) for p in RIVER3], 12)

def river_dist(x, y):
    p = Vector((x, y)); best = 1e9
    for a, c in zip(RIVER, RIVER[1:]):
        ab = c - a; t = max(0, min(1, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
        best = min(best, (a + ab * t - p).length)
    return best

def hill_h(x, y):
    c = b3(HILL3); d = (Vector((x, y)) - c).length
    if d >= HILL_BASE: return 0.0
    t = 1 - max(0, (d - HILL_TOP)) / (HILL_BASE - HILL_TOP); t = t * t * (3 - 2 * t)
    return HILL_H * t + (noise.noise(Vector((x * .18, y * .18, 3.1))) * .25 * t * (1 - t) * 4 if d > HILL_TOP else 0)

def ground_h(x, y):
    return hill_h(x, y)

# ------------------------------------------------------------------ materials
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]

PALETTE = {
    # name: (hex, roughness, emission strength)
    'StoneA': ('#cdb894', .92, 0), 'StoneB': ('#b9a27c', .94, 0), 'StoneC': ('#dccca8', .9, 0), 'StoneD': ('#a68e6c', .95, 0),
    'Grout': ('#6a5c4a', 1, 0), 'WallStone': ('#c4ad88', .93, 0), 'WallCap': ('#e2d3b0', .88, 0),
    'CastleStone': ('#d8cdb6', .9, 0), 'CastleStoneDark': ('#a99d86', .93, 0), 'GreyStone': ('#9c978c', .95, 0),
    'Bark': ('#6e4b32', .95, 0), 'BarkDark': ('#4f3624', .97, 0), 'BarkBirch': ('#e9e4d6', .9, 0),
    'LeafA': ('#5c9a3a', .85, 0), 'LeafB': ('#477f31', .87, 0), 'LeafC': ('#86bf4f', .82, 0), 'LeafD': ('#36662b', .9, 0),
    'LeafAutumn': ('#d9902f', .85, 0), 'LeafPine': ('#2f5f3a', .9, 0), 'LeafPineLight': ('#3f7a45', .88, 0),
    'Soil': ('#4a3828', 1, 0), 'Tilled': ('#6b4a30', 1, 0), 'Grass': ('#79a84c', .95, 0), 'GrassDark': ('#5f8d3d', .95, 0),
    'Wheat': ('#e6c35c', .9, 0), 'Crop': ('#5f9e3c', .9, 0), 'Hay': ('#d8b45a', .95, 0), 'Sand': ('#e2c98f', .97, 0), 'Mud': ('#a28a63', 1, 0),
    'Water': ('#3d8fb5', .12, 0), 'WaterDeep': ('#2b6f96', .15, 0), 'Reed': ('#6c8f3a', .9, 0), 'Lily': ('#4f8f3a', .7, 0),
    'Wood': ('#a06d3d', .85, 0), 'WoodDark': ('#6b4527', .9, 0), 'WoodPale': ('#c79a63', .85, 0),
    'Plaster': ('#efe2c4', .92, 0), 'PlasterWarm': ('#f1d9b0', .92, 0),
    'ClothRed': ('#c23b2e', .8, 0), 'ClothCream': ('#f2e6c8', .8, 0), 'ClothTeal': ('#1d8c8c', .8, 0),
    'ClothMustard': ('#e3a828', .8, 0), 'ClothIndigo': ('#3c4d9e', .8, 0), 'ClothPlum': ('#7d3a6e', .8, 0), 'ClothRoyal': ('#2f56b0', .8, 0),
    'Iron': ('#2f2c29', .6, 0), 'Brass': ('#c9973f', .4, 0), 'Glass': ('#26384a', .15, 0),
    'LanternGlow': ('#ffb45c', .5, 7.0), 'WindowGlow': ('#ffc677', .5, 4.0), 'ForgeGlow': ('#ff7a2a', .5, 6.0),
    'Arcane': ('#6fe3ff', .4, 5.0), 'Crystal': ('#8ff0ff', .2, 2.5),
    'Apple': ('#c8322a', .55, 0), 'Pumpkin': ('#e07b24', .7, 0), 'Pot': ('#b5653a', .85, 0), 'Sack': ('#cdb98c', .97, 0),
    'FlowerPink': ('#ef6f9a', .8, 0), 'FlowerYellow': ('#ffd23f', .8, 0), 'FlowerWhite': ('#f5f1e6', .8, 0), 'FlowerBlue': ('#6f8ff0', .8, 0), 'FlowerRed': ('#e0453a', .8, 0),
    'Roof': ('#b5532f', .85, 0), 'RoofDark': ('#8f3f24', .88, 0), 'RoofSlate': ('#435a86', .8, 0), 'RoofSlateDark': ('#334569', .82, 0),
    'RoofPlum': ('#5d4290', .8, 0), 'RoofTeal': ('#2f7d77', .8, 0), 'Thatch': ('#c9a456', .97, 0),
    'CowWhite': ('#f3efe6', .9, 0), 'CowSpot': ('#3b2d26', .9, 0), 'CowBrown': ('#9a5b34', .9, 0), 'Pink': ('#e9a6a0', .8, 0), 'Horn': ('#efe3c4', .7, 0), 'Hoof': ('#2b2420', .8, 0),
    'Wool': ('#f1ece0', .97, 0), 'SheepFace': ('#3a3330', .9, 0), 'Beak': ('#f0a02a', .7, 0), 'Comb': ('#d9332b', .7, 0), 'Eye': ('#141210', .3, 0),
    'Straw': ('#d8b45a', .95, 0), 'TargetRed': ('#c8352c', .8, 0), 'TargetWhite': ('#f3ece0', .8, 0),
    'VistaTerrain': ('#ffffff', .95, 0), 'Snow': ('#f3f6fb', .7, 0), 'SnowShade': ('#c9d6ea', .75, 0), 'MountainRock': ('#7d7b80', .95, 0), 'Scree': ('#9a9283', .97, 0),
    'MountainGrass': ('#6f8f4e', .95, 0), 'WaterFall': ('#dff2ff', .3, .6),
    'HenBrown': ('#a5643a', .9, 0), 'HenDark': ('#5a3a26', .9, 0), 'HenCream': ('#f1e3c4', .9, 0), 'Leather': ('#6b4428', .8, 0), 'Coal': ('#2a2624', .95, 0),
    'Paint1': ('#e85d4a', .8, 0), 'Paint2': ('#3f8fd8', .8, 0), 'Paint3': ('#f2c641', .8, 0), 'Paint4': ('#5bb36a', .8, 0),
}

def mat(name):
    if name in MATS: return MATS[name]
    hexv, rough, emit = PALETTE[name[4:] if name.startswith('Flag') else name]   # FlagX: cloth X, waved by its own shader
    m = bpy.data.materials.new('Reino' + name); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*srgb(hexv), 1)
    b.inputs['Roughness'].default_value = rough
    m.diffuse_color = (*srgb(hexv), 1)
    b.inputs['Metallic'].default_value = .55 if name in ('Iron', 'Brass') else 0
    if emit:
        b.inputs['Emission Color'].default_value = (*srgb(hexv), 1)
        b.inputs['Emission Strength'].default_value = emit
    MATS[name] = m; return m

# ------------------------------------------------------------------ batching
class group:
    """`with group('WindmillSails', pivot=(x, y, z)):` puts geometry in its own exported node (for animation)."""
    def __init__(self, name, pivot=None): self.name = name; self.pivot = pivot
    def __enter__(self):
        GROUP.append(self.name)
        if self.pivot is not None: PIVOTS[self.name] = Vector(self.pivot)
    def __exit__(self, *a): GROUP.pop()

def bm(name):
    key = (GROUP[-1], name)
    if key not in BATCH: BATCH[key] = bmesh.new()
    return BATCH[key]

def _faces(verts):
    return list({f for v in verts for f in v.link_faces})

def _smooth(verts, smooth):
    for f in _faces(verts): f.smooth = smooth

def M(at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    return Matrix.Translation(Vector(at)) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Diagonal((*scale, 1))

def _merge(dst, src, smooth):
    """Append src geometry into dst (bevel destroys verts, so primitives are built in isolation)."""
    vmap = {v: dst.verts.new(v.co) for v in src.verts}
    for f in src.faces:
        nf = dst.faces.new([vmap[v] for v in f.verts]); nf.smooth = smooth
    src.free(); return list(vmap.values())

# ------------------------------------------------------------------ primitives
def box(m, at, size, rot=(0, 0, 0), bevel=0.0, smooth=False, parent=Matrix()):
    if bevel <= 0:
        v = bmesh.ops.create_cube(bm(m), size=1, matrix=parent @ M(at, rot, size))['verts']
        _smooth(v, smooth); return v
    t = bmesh.new()
    bmesh.ops.create_cube(t, size=1, matrix=M((0, 0, 0), (0, 0, 0), size))
    b = min(bevel, min(size) * .45)
    segs = 2 if smooth and min(size) >= .15 else 1   # cobbles/planks: one segment reads the same at a fraction of the triangles
    bmesh.ops.bevel(t, geom=list(t.verts) + list(t.edges), offset=b, segments=segs, profile=.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.transform(t, matrix=parent @ M(at, rot), verts=list(t.verts))
    return _merge(bm(m), t, smooth)

def cyl(m, at, r1, r2, depth, segs=16, rot=(0, 0, 0), smooth=True, parent=Matrix()):
    v = bmesh.ops.create_cone(bm(m), cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth, matrix=parent @ M(at, rot))['verts']
    _smooth(v, smooth); return v

def blob(m, at, radius, scale=(1, 1, 1), sub=2, amp=.18, freq=1.6, seed=0, rot=(0, 0, 0), smooth=True, parent=Matrix(), soft=None, soft_w=.8):
    """Noisy icosphere. soft=world centre -> normals blended toward radial (soft painterly foliage)."""
    key = (GROUP[-1], m); b = bm(m)
    v = bmesh.ops.create_icosphere(b, subdivisions=sub, radius=radius, matrix=Matrix())['verts']
    off = Vector((seed * 7.31, seed * 3.17, seed * 5.53))
    for x in v:
        d = noise.noise(x.co * freq / max(radius, .01) + off)
        x.co = x.co * (1 + amp * d)
    mm = parent @ M(at, rot, scale)
    for x in v: x.co = mm @ x.co
    _smooth(v, smooth)
    if soft is not None:
        c = Vector(soft); s = SOFT.setdefault(key, {})
        for x in v: s[x] = (c, soft_w)
    return v

def lathe(m, profile, at=(0, 0, 0), segs=20, rot=(0, 0, 0), smooth=True, parent=Matrix(), cap=True):
    """profile: [(radius, z)] bottom->top."""
    b = bm(m); mm = parent @ M(at, rot); rings = []
    for r, z in profile:
        rings.append([b.verts.new(mm @ Vector((r * math.cos(a), r * math.sin(a), z))) for a in [i / segs * math.tau for i in range(segs)]])
    for a, c in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            b.faces.new((a[i], a[j], c[j], c[i]))
    if cap:
        if profile[0][0] > 1e-4: b.faces.new(list(reversed(rings[0])))
        if profile[-1][0] > 1e-4: b.faces.new(rings[-1])
    out = [x for ring in rings for x in ring]; _smooth(out, smooth); return out

def tube(m, pts, radii, segs=10, bump=0.0, bump_freq=2.0, twist=0.0, seed=0, cap=True, smooth=True):
    """Loft rings along a polyline with parallel-transported frames."""
    b = bm(m); pts = [Vector(p) for p in pts]; rings = []; normal = None
    off = Vector((seed * 4.1, seed * 2.3, seed * 6.7))
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if normal is None:
            ref = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
            normal = t.cross(ref).normalized()
        else:
            normal = (normal - t * normal.dot(t)).normalized()
        binorm = t.cross(normal); ring = []
        for k in range(segs):
            a = k / segs * math.tau + twist * i
            d = normal * math.cos(a) + binorm * math.sin(a)
            r = radii[i] * (1 + bump * noise.noise(p * bump_freq + d * .7 + off))
            ring.append(b.verts.new(p + d * r))
        rings.append(ring)
    for a, c in zip(rings, rings[1:]):
        for k in range(segs):
            j = (k + 1) % segs
            b.faces.new((a[k], a[j], c[j], c[k]))
    if cap:
        b.faces.new(list(reversed(rings[0]))); b.faces.new(rings[-1])
    out = [x for r in rings for x in r]; _smooth(out, smooth); return out

def ribbon(m, pts, width, z, smooth=True, z_fn=None, uv=False):
    """Flat strip along a 2D polyline (rivers, banks, paths). uv=True: U = metres along, V = 0..1 across (water flow)."""
    b = bm(m); pts = [Vector((p[0], p[1])) for p in pts]; L = []; R = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); n = Vector((-t.y, t.x))
        w = width(i / (len(pts) - 1)) if callable(width) else width
        for side, arr in ((1, L), (-1, R)):
            q = p + n * side * w / 2
            arr.append(b.verts.new((q.x, q.y, z + (z_fn(q.x, q.y) if z_fn else 0))))
    along = [0.0]
    for i in range(1, len(pts)): along.append(along[-1] + (pts[i] - pts[i - 1]).length)
    layer = b.loops.layers.uv.verify() if uv else None
    for i in range(len(pts) - 1):
        f = b.faces.new((R[i], R[i + 1], L[i + 1], L[i]))
        if layer:
            for loop, q in zip(f.loops, ((along[i], 0), (along[i + 1], 0), (along[i + 1], 1), (along[i], 1))): loop[layer].uv = q
    out = L + R; _smooth(out, smooth); return out

def bezier(p0, p1, p2, p3, n):
    p0, p1, p2, p3 = map(Vector, (p0, p1, p2, p3)); out = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append(u ** 3 * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t ** 3 * p3)
    return out

# ------------------------------------------------------------------ nature
def canopy(at, radius, rnd, colours=('LeafD', 'LeafA', 'LeafC'), squash=.78, clumps=11, seed=0, sub=3, soft_at=None, clump_sub=2, amp=.07, soft_w=.6, ragged=0.0, tufts=0):
    """Painterly crown: core + surface clumps, all sharing radial normals so the crown shades as one soft volume.
    ragged > 0 breaks the clumps into leafier, irregular lumps (less 'stack of balls')."""
    c = Vector(at); dark, mid, light = colours; sc = Vector(soft_at) if soft_at is not None else c
    blob(dark, c + Vector((0, 0, -radius * .12)), radius * .92, scale=(1, 1, squash), sub=sub, amp=amp + ragged * .6, freq=1.1 + ragged * 2, seed=seed, soft=sc, soft_w=soft_w + .2)
    golden = math.pi * (3 - math.sqrt(5)); big = 11 / max(clumps, 1)
    for i in range(clumps):
        z = 1 - (i + .5) / clumps * 1.35          # mostly upper hemisphere
        r = math.sqrt(max(0, 1 - z * z)); a = i * golden + seed + rnd.uniform(-.3, .3) * ragged
        d = Vector((math.cos(a) * r, math.sin(a) * r, z * squash))
        size = radius * rnd.uniform(.42, .58) * min(1.3, big ** .35)   # fewer clumps -> larger, smoother lumps
        mat_ = light if z > .35 else mid
        reach = .76 + rnd.uniform(-.08, .12) * ragged
        blob(mat_, c + d * radius * reach, size, scale=(1, 1, .85), sub=clump_sub, amp=amp + ragged, freq=1.2 + ragged * 3.5, seed=seed * 31 + i, rot=(rnd.random(), rnd.random(), rnd.random()), soft=sc, soft_w=soft_w)
    for i in range(tufts):
        # small leafy lumps scattered over the crown surface: they break the smooth balls into foliage
        z = rnd.uniform(-.35, 1); r = math.sqrt(max(0, 1 - z * z)); a = rnd.random() * math.tau
        d = Vector((math.cos(a) * r, math.sin(a) * r, z * squash))
        blob(light if z > .3 else mid, c + d * radius * rnd.uniform(.98, 1.06), radius * rnd.uniform(.14, .22), scale=(1, 1, .8), sub=2, amp=.16, freq=2.0,
             seed=seed * 57 + i, rot=(rnd.random(), rnd.random(), rnd.random()), soft=sc, soft_w=.8)

def tree_round(x, y, h, rnd, seed, z0=0.0, colours=None, far=False, near=False):
    """Broadleaf: the trunk forks into 2-3 limbs and the crown sits on them as separate lobes with gaps between,
    so the silhouette reads as a tree, not a ball. Far trees keep a single lobe."""
    base = Vector((x, y, z0)); lean = Vector((rnd.uniform(-.25, .25), rnd.uniform(-.25, .25), 0))
    path = bezier(base, base + Vector((0, 0, h * .25)), base + lean + Vector((0, 0, h * .42)), base + lean * 1.3 + Vector((0, 0, h * .55)), 7)
    tube('Bark', path, [h * .065 * (1 - i / 10) + .07 + (.14 if i == 0 else 0) for i in range(8)], segs=12, bump=.06, seed=seed)
    for k in range(3):  # root flare
        a = k / 3 * math.tau + rnd.random()
        tube('Bark', [base + Vector((0, 0, h * .08)), base + Vector((math.cos(a) * h * .1, math.sin(a) * h * .1, 0))], [h * .04, h * .015], segs=6, cap=False)
    cols = colours or (('LeafD', 'LeafA', 'LeafC') if rnd.random() < .8 else ('LeafB', 'LeafAutumn', 'FlowerYellow'))
    top = path[-1]; squash = rnd.uniform(.75, .9)
    if far:
        canopy(top + Vector((0, 0, h * .25)), h * .36, rnd, cols, seed=seed, sub=3, clump_sub=3, clumps=5, squash=squash, ragged=.05, soft_w=.72)
        return
    lobes = rnd.choice((2, 3, 3)); a0 = rnd.random() * math.tau
    for k in range(lobes):
        a = a0 + k / lobes * math.tau + rnd.uniform(-.3, .3); reach = h * rnd.uniform(.16, .24); lift = h * rnd.uniform(.2, .34)
        tip = top + Vector((math.cos(a) * reach, math.sin(a) * reach, lift))
        tube('Bark', bezier(top, top + Vector((math.cos(a) * reach * .3, math.sin(a) * reach * .3, lift * .4)), tip - Vector((0, 0, lift * .2)), tip, 5),
             [h * .045, h * .036, h * .028, h * .02, h * .016, h * .013], segs=7, seed=seed + k)
        canopy(tip + Vector((0, 0, h * .06)), h * rnd.uniform(.2, .25), rnd, cols, seed=seed * 7 + k, sub=3, clump_sub=3, clumps=4, squash=squash, ragged=.08, soft_w=.72,
               soft_at=top + Vector((0, 0, h * .38)))
    canopy(top + Vector((0, 0, h * .36)), h * .2, rnd, cols, seed=seed * 7 + 9, sub=3, clump_sub=3, clumps=3, squash=squash, ragged=.08, soft_w=.72)   # crown centre

def _skirt(m, cx, cy, z, R, H, rnd, seed, segs=28, rings=5, droop=.0, soft_c=None):
    """One whorl of conifer branches: a convex skirt whose rim is cut into drooping branch tips."""
    b = bm(m); lobes = rnd.choice((7, 8, 9)); ph = rnd.random() * math.tau; tilt = Vector((rnd.uniform(-.04, .04), rnd.uniform(-.04, .04)))
    off = Vector((seed * 1.7, seed * .9, seed * 2.3)); grid = []
    tip = b.verts.new((cx, cy, z + H))
    for k in range(1, rings + 1):
        f = k / rings; row = []
        for i in range(segs):
            a = i / segs * math.tau
            lobe = .5 + .5 * math.cos(a * lobes + ph)                                    # branch tips
            jag = noise.noise(Vector((math.cos(a) * 2.2, math.sin(a) * 2.2, z * .7)) + off)
            r = R * f ** .85 * (1 + (lobe * .2 + jag * .14) * f ** 2)
            zz = z + H * (1 - f) ** 1.25 - droop * f ** 3 * (.6 + lobe * .7) + (tilt.x * math.cos(a) + tilt.y * math.sin(a)) * R * f
            row.append(b.verts.new((cx + r * math.cos(a), cy + r * math.sin(a), zz)))
        grid.append(row)
    for i in range(segs): b.faces.new((tip, grid[0][i], grid[0][(i + 1) % segs]))
    for k in range(rings - 1):
        for i in range(segs):
            j = (i + 1) % segs; b.faces.new((grid[k][i], grid[k + 1][i], grid[k + 1][j], grid[k][j]))
    under = b.verts.new((cx, cy, z + H * .2))                                              # close the underside
    for i in range(segs): b.faces.new((grid[-1][(i + 1) % segs], grid[-1][i], under))
    vs = [tip, under] + [v for row in grid for v in row]
    for f_ in _faces(vs): f_.smooth = True
    sc = soft_c or Vector((cx, cy, z + H * .35)); soft = SOFT.setdefault((GROUP[-1], m), {})
    for v in vs: soft[v] = (sc, .55)

def tree_pine(x, y, h, rnd, seed, z0=0.0, far=False):
    """Conifer: tapered trunk and 6-8 overlapping whorls of drooping, ragged branches with a slender leader."""
    lean = Vector((rnd.uniform(-.12, .12), rnd.uniform(-.12, .12), 0))
    base = Vector((x, y, z0))
    tube('BarkDark', [base, base + Vector((0, 0, h * .3)) + lean * .3, base + Vector((0, 0, h * .75)) + lean], [h * .055, h * .04, h * .015], segs=8, bump=.08, seed=seed)
    for k in range(3):  # root flare
        a = k / 3 * math.tau + rnd.random()
        tube('BarkDark', [base + Vector((0, 0, h * .06)), base + Vector((math.cos(a) * h * .09, math.sin(a) * h * .09, 0))], [h * .03, h * .012], segs=5, cap=False)
    tiers = 6 if far else rnd.choice((7, 8)); segs = 18 if far else 28
    for i in range(tiers):
        t = i / (tiers - 1); R = h * (.36 - .27 * t) * rnd.uniform(.92, 1.08); H = h * (.2 - .06 * t)
        c = base + lean * (.25 + .75 * t); z = z0 + h * (.2 + .62 * t)
        _skirt('LeafPine' if i % 2 == 0 else 'LeafPineLight', c.x, c.y, z, R, H, rnd, seed * 13 + i, segs=segs, rings=4 if far else 5, droop=R * .25)
    c = base + lean * 1.1
    _skirt('LeafPineLight', c.x, c.y, z0 + h * .9, h * .07, h * .17, rnd, seed * 13 + 99, segs=10, rings=3)

def bush(x, y, s, rnd, seed, z0=0.0, flowers=True):
    c = Vector((x, y, z0 + s * .5))
    blob(rnd.choice(['LeafB', 'LeafD']), c, s, scale=(1.2, 1.1, .78), sub=3, amp=.06, freq=1.2, seed=seed, soft=c, soft_w=.7)
    for k in range(3):
        a = rnd.random() * math.tau
        blob(rnd.choice(['LeafA', 'LeafC']), c + Vector((math.cos(a) * s * .55, math.sin(a) * s * .55, s * .3)), s * .55, sub=3, amp=.06, seed=seed + k + 1, soft=c, soft_w=.6)
    if flowers and rnd.random() < .6:
        f = rnd.choice(['FlowerPink', 'FlowerWhite', 'FlowerYellow', 'FlowerRed'])
        for k in range(5):
            a = rnd.random() * math.tau; e = rnd.uniform(.3, .9)
            blob(f, c + Vector((math.cos(a) * s * .8 * e, math.sin(a) * s * .8 * e, s * .55 * (1.2 - e * .5))), .055, sub=1, amp=0, seed=seed + 10 + k)

def rock(x, y, s, rnd, seed, z0=0.0, m='GreyStone'):
    blob(m, (x, y, z0 + s * .25), s, scale=(1.2, 1, .65), sub=3, amp=.16, freq=.9, seed=seed, rot=(0, 0, rnd.random() * 6), smooth=True)

# ------------------------------------------------------------------ animals (soft, anatomical forms)
def _on_ellipsoid(c, radii, u, a):
    """Surface point + normal on an x-aligned ellipsoid: u along the length (-1..1), a around the long axis."""
    k = math.sqrt(max(0, 1 - u * u))
    p = Vector((u * radii[0], math.cos(a) * radii[1] * k, math.sin(a) * radii[2] * k))
    n = Vector((p.x / radii[0] ** 2, p.y / radii[1] ** 2, p.z / radii[2] ** 2)).normalized()
    return c + p, n

def _patch(m, f, p, n, size, seed, soft_c):
    """Thin coat patch lying on a surface (cow spots): oriented to the normal, shaded with the body's normals."""
    q = n.to_track_quat('Z', 'X').to_matrix().to_4x4()
    blob(m, (0, 0, 0), size, scale=(1.0, .8, .07), sub=2, amp=.25, freq=1.4, seed=seed, parent=f @ Matrix.Translation(p - n * .012) @ q, soft=f @ soft_c, soft_w=.75)

def _leg(m, f, x, y, top, knee=.05, r=(.12, .085, .072, .08)):
    pts = [f @ Vector((x, y, top)), f @ Vector((x + knee, y * 1.03, top * .6)), f @ Vector((x - knee * .4, y, top * .28)), f @ Vector((x, y, .1))]
    tube(m, pts, list(r), segs=9, cap=True)

def cow(x, y, yaw, rnd, seed, z0=0.0, grazing=False, brown=False):
    f = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(yaw, 4, 'Z')
    body = 'CowBrown' if brown else 'CowWhite'
    C = Vector((0, 0, .98)); R = (.84, .45, .47)
    blob(body, C, 1, scale=R, sub=3, amp=.015, seed=seed, parent=f, soft=f @ C, soft_w=.6)
    blob(body, (.4, 0, 1.03), .37, scale=(1.2, 1.02, 1.0), sub=3, amp=.01, seed=seed + 1, parent=f, soft=f @ C, soft_w=.8)   # shoulders, mostly inside the barrel
    blob(body, (-.44, 0, 1.02), .38, scale=(1.2, 1.04, 1.0), sub=3, amp=.01, seed=seed + 2, parent=f, soft=f @ C, soft_w=.8)    # hips
    if not brown:
        for k in range(7):
            p, n = _on_ellipsoid(C, R, rnd.uniform(-.75, .65), rnd.uniform(-.2, 1.5) * (1 if k % 2 else -1))
            _patch('CowSpot', f, p, n, rnd.uniform(.17, .3), seed + 10 + k, C)
    # neck + head
    hx, hz = (1.02, .62) if grazing else (.98, 1.18)
    tube(body, [f @ Vector((.6, 0, 1.08)), f @ Vector((.82, 0, (1.08 + hz) / 2 + .05)), f @ Vector((hx - .08, 0, hz + .05))], [.3, .26, .22], segs=12)
    H = Vector((hx, 0, hz))
    blob(body, H, .25, scale=(1.3, .86, .95), sub=3, amp=.02, parent=f, soft=f @ H, soft_w=.6)
    M_ = H + Vector((.3, 0, -.1)) if not grazing else H + Vector((.26, 0, -.16))
    blob('Pink', M_, .16, scale=(.85, 1.12, .82), sub=3, amp=0, parent=f, soft=f @ M_, soft_w=.6)
    for s in (-1, 1):
        blob('Eye', M_ + Vector((.1, s * .06, .03)), .018, sub=1, amp=0, parent=f)                    # nostrils
        e = H + Vector((.15, s * .17, .09))
        blob('Eye', e, .038, sub=2, amp=0, parent=f); blob('CowWhite', e + Vector((.025, s * .012, .018)), .011, sub=1, amp=0, parent=f)
        blob(body, H + Vector((-.1, s * .3, .1)), .1, scale=(.55, 1.35, .38), rot=(s * .35, 0, 0), sub=2, amp=0, parent=f)  # ears
        tube('Horn', [f @ (H + Vector((-.05, s * .14, .2))), f @ (H + Vector((-.04, s * .23, .3))), f @ (H + Vector((.02, s * .26, .38)))], [.045, .03, .012], segs=6)
    # legs, hooves, udder, tail
    for s in (-1, 1):
        for lx in (.45, -.5):
            _leg(body, f, lx, s * .22, .78, knee=.05 if lx > 0 else -.05)
            cyl('Hoof', (lx, s * .22, .06), .082, .09, .12, segs=10, parent=f)
    U = Vector((-.32, 0, .58)); blob('Pink', U, .15, scale=(1.1, 1, .7), sub=3, amp=0, parent=f, soft=f @ U, soft_w=.6)
    for tx in (-.05, .05):
        for ty in (-.05, .05): cyl('Pink', (U.x + tx, ty, .46), .022, .016, .08, segs=6, parent=f)
    tail = [f @ Vector((-.86, 0, 1.18)), f @ Vector((-.95, 0, 1.0)), f @ Vector((-.97, 0, .8)), f @ Vector((-.96, 0, .62))]
    tube(body, tail, [.032, .026, .022, .02], segs=6, cap=True)
    blob('CowSpot', tail[-1] + Vector((0, 0, -.07)), .065, scale=(1, 1, 1.7), sub=2, amp=.2, soft=tail[-1], soft_w=.5)

def sheep(x, y, yaw, rnd, seed, z0=0.0, grazing=None):
    """Ewe with real proportions: a dense, finely curled fleece standing on visible slim dark legs, a woolly ruff,
    a long dark face (muzzle, eyes with a highlight, ears out to the sides) and a short tail. ~1/3 graze."""
    f = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(yaw, 4, 'Z')
    grazing = rnd.random() < .35 if grazing is None else grazing
    C = Vector((0, 0, .8)); c = f @ C
    blob('Wool', C, .4, scale=(1.45, .98, .88), sub=4, amp=.045, freq=11.0, seed=seed, parent=f, soft=c, soft_w=.55)
    for k, (u, v, w_) in enumerate(((.18, 0, .12), (-.2, 0, .1))):   # gentle swell over shoulders and rump, melted into the fleece
        blob('Wool', C + Vector((u, v, w_)), .3, scale=(1.2, 1.05, .7), sub=3, amp=.05, freq=10.0, seed=seed + k + 1, parent=f, soft=c, soft_w=.95)
    blob('Wool', (.42, 0, .88), .2, scale=(.9, 1.0, 1.0), sub=3, amp=.06, freq=9, parent=f, soft=c, soft_w=.8)          # ruff
    blob('Wool', (-.6, 0, .82), .08, scale=(.9, .8, 1.2), sub=2, amp=.08, parent=f, soft=c, soft_w=.6)                  # tail
    H = Vector((.72, 0, .42)) if grazing else Vector((.7, 0, 1.0))
    tube('Wool', [f @ Vector((.45, 0, .9)), f @ ((Vector((.45, 0, .9)) + H) / 2 + Vector((.03, 0, .05))), f @ (H - Vector((.1, 0, -.02)))], [.17, .14, .1], segs=10)
    hf = f @ Matrix.Translation(H) @ Matrix.Rotation(-1.0 if grazing else -.4, 4, 'Y')
    blob('SheepFace', (0, 0, 0), .14, scale=(1.6, .76, .82), sub=3, amp=.015, parent=hf, soft=hf @ Vector((0, 0, 0)), soft_w=.55)
    blob('SheepFace', (.18, 0, -.03), .085, scale=(1.0, .95, .85), sub=2, amp=0, parent=hf)
    blob('Wool', (-.07, 0, .11), .1, scale=(1.1, 1.0, .55), sub=3, amp=.08, freq=9, parent=hf, soft=hf @ Vector((0, 0, .05)), soft_w=.7)
    for s_ in (-1, 1):
        blob('SheepFace', (-.06, s_ * .16, .04), .085, scale=(.45, 1.55, .28), rot=(s_ * .25, 0, s_ * .2), sub=2, amp=0, parent=hf)
        blob('Pink', (-.055, s_ * .17, .035), .05, scale=(.35, 1.3, .18), rot=(s_ * .25, 0, s_ * .2), sub=1, amp=0, parent=hf)
        blob('Eye', (.08, s_ * .085, .045), .022, sub=2, amp=0, parent=hf)
        blob('CowWhite', (.095, s_ * .097, .056), .007, sub=1, amp=0, parent=hf)
        blob('Eye', (.25, s_ * .035, -.02), .011, sub=1, amp=0, parent=hf)
    for s_ in (-1, 1):
        for lx in (.3, -.3):
            _leg('SheepFace', f, lx, s_ * .16, .62, knee=.035 if lx > 0 else -.035, r=(.065, .045, .04, .042))
            cyl('Hoof', (lx, s_ * .16, .04), .045, .05, .08, segs=8, parent=f)

def chicken(x, y, yaw, seed, z0=0.0):
    """Hen: plump teardrop body, a raised fan of tail feathers, folded wings, small head with comb, wattle,
    beak and eyes, yellow legs with toes. Brown, white or cream by seed."""
    rnd = random.Random(seed)
    f = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(yaw, 4, 'Z')
    body, dark = [('HenBrown', 'HenDark'), ('CowWhite', 'HenCream'), ('HenCream', 'HenBrown')][seed % 3]
    C = Vector((0, 0, .27)); c = f @ C
    blob(body, C, .16, scale=(1.35, .9, 1.0), rot=(0, -.25, 0), sub=3, amp=.02, seed=seed, parent=f, soft=c, soft_w=.6)
    blob(body, (.12, 0, .3), .11, scale=(1.0, .9, 1.1), sub=3, amp=0, parent=f, soft=c, soft_w=.6)                       # breast
    for s_ in (-1, 1): blob(dark, (-.02, s_ * .13, .3), .11, scale=(1.35, .3, .7), rot=(s_ * .15, -.3, 0), sub=2, amp=0, parent=f, soft=c, soft_w=.5)   # wings
    for k in range(5):  # tail fan
        a = (k - 2) * .22
        tube(dark, [f @ Vector((-.16, 0, .32)), f @ Vector((-.24, math.sin(a) * .06, .45)), f @ Vector((-.26, math.sin(a) * .1, .56))], [.045, .035, .008], segs=6)
    H = Vector((.2, 0, .47))
    tube(body, [f @ Vector((.12, 0, .36)), f @ Vector((.17, 0, .42)), f @ H], [.075, .06, .055], segs=8)
    blob(body, H, .07, scale=(1.1, .9, 1.0), sub=3, amp=0, parent=f, soft=f @ H, soft_w=.5)
    for k in range(4): blob('Comb', H + Vector((-.02 + k * .028, 0, .065 - abs(k - 1.5) * .012)), .022, scale=(1, .5, 1.2), sub=1, amp=0, parent=f)
    blob('Comb', H + Vector((.05, 0, -.05)), .022, scale=(.6, .5, 1.3), sub=1, amp=0, parent=f)                       # wattle
    cyl('Beak', (H.x + .085, 0, H.z - .01), .022, .002, .06, segs=8, rot=(0, math.pi / 2, 0), parent=f)
    for s_ in (-1, 1): blob('Eye', H + Vector((.035, s_ * .05, .015)), .011, sub=1, amp=0, parent=f)
    for s_ in (-1, 1):
        tube('Beak', [f @ Vector((0, s_ * .05, .16)), f @ Vector((.01, s_ * .05, .08)), f @ Vector((0, s_ * .05, .01))], [.013, .011, .01], segs=5)
        for t in (-.5, 0, .5): tube('Beak', [f @ Vector((0, s_ * .05, .01)), f @ Vector((.06 * math.cos(t), s_ * .05 + .06 * math.sin(t), .005))], [.007, .005], segs=4)

# ------------------------------------------------------------------ architecture
def shingle_roof(m, at, w, d, h, parent=Matrix(), rows=7, overhang=.3, m2=None, ridge='WoodDark'):
    """Gable roof made of overlapping shingle courses (ridge along local X)."""
    run = d / 2 + overhang; slope = math.atan2(h, run); length = math.hypot(run, h)
    for side in (-1, 1):
        for r in range(rows):
            t = (r + .5) / rows; y = side * (run * t); z = h * (1 - t)
            box(m2 if (m2 and r % 2) else m, (at[0], at[1] + y, at[2] + z + .03), (w + overhang * 2 - r * .01, length / rows * 1.25, .07),
                rot=(-side * slope, 0, 0), bevel=.025, parent=parent)
    box(ridge, (at[0], at[1], at[2] + h + .06), (w + overhang * 2 + .1, .2, .14), bevel=.03, parent=parent)

def gable_ends(m, at, w, d, h, parent=Matrix()):
    """Triangular wall infill under a gable roof (ridge along X)."""
    b = bm(m)
    for sx in (-1, 1):
        x = at[0] + sx * w / 2
        pts = [parent @ Vector((x, at[1] - d / 2, at[2])), parent @ Vector((x, at[1] + d / 2, at[2])), parent @ Vector((x, at[1], at[2] + h))]
        vs = [b.verts.new(p) for p in pts]
        b.faces.new(vs if sx > 0 else list(reversed(vs)))

def cone_roof(m, at, r, h, parent=Matrix(), segs=16, flare=.18, tip='Brass', curl=0.0):
    prof = [(r * (1 + flare), 0), (r, h * .08), (r * .72, h * .35), (r * .42, h * .62), (r * .16, h * .88), (.01, h)]
    v = lathe(m, prof, at=at, segs=segs, parent=parent)
    if curl:
        top = parent @ Vector((at[0], at[1], at[2] + h))
        for x in v:
            k = max(0, (x.co.z - top.z + h * .5) / (h * .5)); x.co.x += curl * k * k
    cyl(tip, (at[0] + curl, at[1], at[2] + h + .12), .05, .01, .3, segs=6, parent=parent)
    return v

def window(at, w, h, parent=Matrix(), frame='WoodDark', rot=(0, 0, 0), arch=True):
    box(frame, at, (w + .12, .1, h + .12), rot=rot, bevel=.02, parent=parent)
    box('WindowGlow', (at[0], at[1] - .03, at[2]), (w, .08, h), rot=rot, parent=parent)
    box(frame, (at[0], at[1] - .06, at[2]), (.04, .04, h), rot=rot, parent=parent)
    box(frame, (at[0], at[1] - .06, at[2]), (w, .04, .04), rot=rot, parent=parent)
    if arch: cyl(frame, (at[0], at[1], at[2] + h / 2), w / 2 + .06, w / 2 + .06, .1, segs=10, rot=(math.pi / 2, 0, 0) if rot == (0, 0, 0) else rot, parent=parent)

def merlons(m, centre, r, z, n, size=.32, parent=Matrix()):
    for i in range(n):
        if i % 2: continue
        a = i / n * math.tau
        box(m, (centre[0] + r * math.cos(a), centre[1] + r * math.sin(a), z), (size, math.tau * r / n * .95, size * 1.2), rot=(0, 0, a), bevel=.03, parent=parent)

def flag(at, h, colour, parent=Matrix(), sigil=True, length=None):
    """Pole with a cloth swallowtail pennant. The cloth is one sheet with UV.x = distance from the pole, so the
    runtime flag shader can wave it from the free end while the hoist stays on the pole."""
    cyl('WoodDark', (at[0], at[1], at[2] + h / 2), .045, .035, h, segs=8, parent=parent)
    blob('Brass', (at[0], at[1], at[2] + h + .06), .07, sub=2, amp=0, parent=parent)
    cyl('Brass', (at[0], at[1], at[2] + h - .02), .055, .055, .05, segs=8, parent=parent)
    L = length or min(1.5, .42 + h * .3); H = L * .55; top = at[2] + h - .08
    b = bm('Flag' + colour); uv = b.loops.layers.uv.verify(); nu, nv = 12, 6; rows = []
    for i in range(nu + 1):
        u = i / nu; row = []
        for j in range(nv + 1):
            v = j / nv
            notch = .32 * L * max(0.0, 1 - abs(v - .5) * 2) * max(0.0, (u - .7) / .3)   # swallowtail cut
            x = .05 + u * L - notch * (1 if u > .7 else 0)
            # resting drape: a lazy S along the length, a little droop at the fly end
            y = math.sin(u * math.pi * 1.7 + v * .5) * .07 * u
            z = top - v * H * (1 - .12 * u) - u * u * .1
            row.append(b.verts.new(parent @ Vector((at[0] + x, at[1] + y, z))))
        rows.append(row)
    for i in range(nu):
        for j in range(nv):
            f = b.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1])); f.smooth = True
            for loop, (a, c) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): loop[uv].uv = (a / nu, c / nv)

def banner(at, w, h, colour, parent=Matrix(), sigil=True, rot=0.0):
    box('WoodDark', (at[0], at[1], at[2] + h / 2 + .05), (w + .2, .06, .06), rot=(0, 0, rot), parent=parent)
    box(colour, (at[0], at[1], at[2]), (w, .03, h), rot=(0, 0, rot), parent=parent)
    for s in (-1, 1): box(colour, (at[0] + s * w / 4, at[1], at[2] - h / 2 - .08), (w / 2 - .02, .03, .18), rot=(0, 0, rot), parent=parent)
    if sigil:
        b = bm('Arcane'); p = parent @ M((at[0], at[1] - .03, at[2] + .05), (0, 0, rot))
        tri = [b.verts.new(p @ Vector(q)) for q in ((-w * .22, 0, -h * .15), (w * .22, 0, -h * .15), (0, 0, h * .22))]
        b.faces.new(tri)

def fence(pts, rnd, z_fn=None):
    pts = [Vector(p) for p in pts]
    for a, c in zip(pts, pts[1:]):
        L = (c - a).length; n = max(1, int(L / 1.6)); d = (c - a) / n; ang = math.atan2(d.y, d.x)
        for i in range(n + 1):
            p = a + d * i; z = z_fn(p.x, p.y) if z_fn else 0
            box('WoodDark', (p.x, p.y, z + .45), (.12, .12, .9), rot=(0, 0, rnd.uniform(-.1, .1)), bevel=.02)
        for hgt in (.35, .7):
            m_ = (a + c) / 2; z = z_fn(m_.x, m_.y) if z_fn else 0
            box('Wood', (m_.x, m_.y, z + hgt), (L, .07, .1), rot=(0, rnd.uniform(-.02, .02), ang), bevel=.015)

# ------------------------------------------------------------------ build / export
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); BATCH.clear(); MATS.clear(); SOFT.clear(); PIVOTS.clear(); GROUP[:] = ['main']

def build_objects(root_name):
    root = bpy.data.objects.new(root_name, None); bpy.context.scene.collection.objects.link(root)
    stats = {}; groups = {}
    for (gname, name), b in BATCH.items():
        if gname not in groups:
            if gname == 'main': groups[gname] = root
            else:
                e = bpy.data.objects.new(f'{root_name}_{gname}', None); e.parent = root
                e.location = PIVOTS.get(gname, Vector()); bpy.context.scene.collection.objects.link(e); groups[gname] = e
        b.normal_update(); b.verts.index_update()
        normals = [v.normal.copy() for v in b.verts]
        for v, (c, w) in SOFT.get((gname, name), {}).items():
            if v.is_valid:
                r = (v.co - c); r = r.normalized() if r.length > 1e-6 else v.normal
                normals[v.index] = (v.normal * (1 - w) + r * w).normalized()
        pivot = PIVOTS.get(gname, Vector()) if gname != 'main' else Vector()
        if pivot.length: bmesh.ops.translate(b, vec=-pivot, verts=list(b.verts))
        me = bpy.data.meshes.new(f'{root_name}_{gname}_{name}'); b.to_mesh(me); b.free()
        me.normals_split_custom_set_from_vertices(normals)
        me.materials.append(mat(name))
        ob = bpy.data.objects.new(f'{root_name}_{gname}_{name}', me); ob.parent = groups[gname]
        bpy.context.scene.collection.objects.link(ob)
        stats[f'{gname}/{name}'] = len(me.polygons)
    BATCH.clear(); SOFT.clear(); return root, stats

def export(name, root, stats, extras=None):
    blend = ROOT / 'assets/blender' / f'{name}.blend'; glb = ROOT / 'public/assets/arcadia' / f'{name}.glb'
    assert not blend.exists() and not glb.exists(), 'Preserve iterations: bump the version before rebuilding'
    for k, v in (extras or {}).items(): root[k] = v
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True, export_extras=True, export_cameras=False, export_lights=False, export_animations=False)
    print(json.dumps({'asset': name, 'glb': str(glb), 'faces': sum(stats.values()), 'materials': len(stats)}))

def preview(path, cam_loc=(0, -32, 23), target=(0, 0, 1.5), lens=50, size=(1600, 1000)):
    scn = bpy.context.scene
    cam = bpy.data.objects.new('PreviewCam', bpy.data.cameras.new('PreviewCam')); scn.collection.objects.link(cam)
    cam.location = cam_loc; cam.data.lens = lens; cam.data.clip_end = 400
    d = Vector(target) - Vector(cam_loc); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    scn.camera = cam
    scn.render.engine = 'BLENDER_WORKBENCH'
    scn.display.shading.light = 'STUDIO'; scn.display.shading.color_type = PREVIEW_COLOUR[0]
    scn.display.shading.show_shadows = True; scn.display.shading.show_cavity = True
    scn.render.resolution_x, scn.render.resolution_y = size; scn.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)

def version():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return args[args.index('--version') + 1] if '--version' in args else 'v1'

def arg(name, default=None):
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return args[args.index(name) + 1] if name in args else default
