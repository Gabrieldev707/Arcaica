"""Campus Reino — the vista around the kingdom: rolling forested foothills, then a ring of ridged mountains with
rock faces, scree and snow caps (tallest behind the castle, lower towards the gate so the valley stays open).
Replaces the old 'distant hills' blobs of the land asset.

Run: blender -b -P assets/blender/build_campus_reino_vista.py -- --version v1
Blender coords: Z up. The castle sits to Blender +Y (three.js -Z).
"""
import sys, pathlib, math, random
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from campus_reino_kit import *

reset(); rnd = random.Random(23); PREVIEW_COLOUR[0] = 'VERTEX'
R0, R1, R2 = 50.0, 96.0, 175.0          # foothills start, mountains start, outer rim
SEG = 240

def envelope(a):
    """Mountain height by direction: high behind the castle (+Y), lower towards the gate (-Y)."""
    north = (math.sin(a) + 1) / 2
    return 26 + 30 * north ** 1.4

def height(x, y):
    r = math.hypot(x, y); a = math.atan2(y, x)
    if r < R0: return -.2
    p = Vector((x * .012, y * .012, 0))
    # foothills: soft fbm swells
    t = min(1, (r - R0) / (R1 - R0))
    lip = min(1, (r - R0) / 10); lip = lip * lip * (3 - 2 * lip)          # meet the valley floor without a step
    foot = ((noise.fractal(p * 2.4 + Vector((3, 1, 0)), .6, 2.0, 4) * .5 + .5) * (2 + 9 * t) + t * t * 6) * lip - .2 * (1 - lip)
    if r < R1 - 6: return foot
    # mountains: ridged multifractal shaped by the envelope, rising from the foothills
    m = min(1, (r - (R1 - 6)) / 34)
    ridge = noise.ridged_multi_fractal(p * 1.6 + Vector((7, 2, 0)), .9, 2.1, 5, 1.0, 2.2) / 2.2
    peaks = max(0, ridge) ** 1.6 * envelope(a) * (.55 + .45 * (noise.noise(p * .8 + Vector((1, 9, 0))) * .5 + .5))
    return foot + m * m * (3 + peaks)

# ------------------------------------------------------------------ terrain ring (one mesh, colour per vertex)
SEG = 320
radii = [R0 + (R2 - R0) * (i / 58) ** 1.15 for i in range(59)]
def srgb_v(h): return Vector(srgb(h))
COL = {k: srgb_v(v) for k, v in {'grass': '#5f8d3d', 'grass2': '#79a84c', 'meadow': '#6f8f4e', 'scree': '#9a9283', 'rock': '#7d7b80',
       'rock2': '#646268', 'snow': '#f3f6fb', 'snowshade': '#c9d6ea'}.items()}
def smooth(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def colour(x, y, z):
    e = .6
    nx = height(x + e, y) - height(x - e, y); ny = height(x, y + e) - height(x, y - e)
    slope = 1 - 1 / math.sqrt(1 + (nx * nx + ny * ny) / (4 * e * e))      # 0 flat .. 1 vertical
    n1 = noise.noise(Vector((x * .06, y * .06, 5))); n2 = noise.noise(Vector((x * .2, y * .2, 9)))
    c = COL['grass'].lerp(COL['grass2'], .5 + .5 * n1)
    c = c.lerp(COL['meadow'], smooth(R1 - 10, R1 + 10, math.hypot(x, y)))
    c = c.lerp(COL['scree'], smooth(14, 22, z + n2 * 3) * .8)
    c = c.lerp(COL['rock'].lerp(COL['rock2'], .5 + .5 * n2), max(smooth(.35, .6, slope), smooth(20, 27, z + n2 * 3)))
    snow_line = 39 + 4 * n1
    snow = smooth(snow_line, snow_line + 4, z) * (1 - smooth(.55, .8, slope))
    c = c.lerp(COL['snowshade'] if slope > .45 else COL['snow'], snow)
    return c
b_ = bm('VistaTerrain'); col = b_.loops.layers.color.new('Col') if not b_.loops.layers.color else b_.loops.layers.color[0]
grid = []
for r in radii:
    row = []
    for k in range(SEG):
        a = k / SEG * math.tau; x, y = r * math.cos(a), r * math.sin(a); z = height(x, y)
        row.append((b_.verts.new((x, y, z)), colour(x, y, z)))
    grid.append(row)
for i in range(len(radii) - 1):
    for k in range(SEG):
        j = (k + 1) % SEG
        q = [grid[i][k], grid[i][j], grid[i + 1][j], grid[i + 1][k]]
        f = b_.faces.new([v for v, _ in q]); f.smooth = True
        for loop, (_, c) in zip(f.loops, q): loop[col] = (*c, 1)

# ------------------------------------------------------------------ forests on the foothills
placed = 0
for k in range(5000):
    if placed >= 900: break
    a = rnd.random() * math.tau; r = rnd.uniform(R0 + 2, R1 + 10); x, y = r * math.cos(a), r * math.sin(a)
    if noise.noise(Vector((x * .045, y * .045, 8))) < .05: continue          # clumped woods, open meadows between
    z = height(x, y)
    if z > 20: continue
    h = rnd.uniform(3.5, 6.5) * (1.1 - (r - R0) / (R1 - R0) * .35)
    if rnd.random() < .7:   # far conifers: two cheap tiers
        cyl('BarkDark', (x, y, z + h * .1), h * .05, h * .04, h * .2, segs=5)
        for t in range(2):
            cyl('LeafPine' if t == 0 else 'LeafPineLight', (x, y, z + h * (.35 + t * .3)), h * (.3 - t * .1), .02, h * (.55 - t * .1), segs=7)
    else:                   # broadleaf: one soft blob
        cyl('Bark', (x, y, z + h * .2), h * .05, h * .04, h * .4, segs=5)
        blob(rnd.choice(['LeafB', 'LeafD', 'LeafA']), (x, y, z + h * .62), h * .32, scale=(1, 1, .85), sub=2, amp=.12, seed=k, soft=(x, y, z + h * .5), soft_w=.8)
    placed += 1

root, stats = build_objects('ReinoVista')
name = f'campus-reino-vista-{version()}'
preview(ROOT / 'review/campus-reino' / f'{name}-preview.png', cam_loc=(0, -40, 14), target=(0, 60, 18), lens=24)
blend = ROOT / 'assets/blender' / f'{name}.blend'; glb = ROOT / 'public/assets/arcadia' / f'{name}.glb'
assert not blend.exists() and not glb.exists(), 'Preserve iterations: bump the version before rebuilding'
root['visualOnly'] = True
bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True, export_extras=True, export_cameras=False, export_lights=False,
                          export_animations=False, export_vertex_color='ACTIVE')
print(json.dumps({'asset': name, 'glb': str(glb), 'faces': sum(stats.values()), 'materials': len(stats)}))
