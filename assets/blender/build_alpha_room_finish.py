"""Reusable visual shell for the four existing Alpha rooms.

No new rooms, entities, controller or props. Preserve existing interior anchors.
Source metres / Blender Z up; glTF Y up, front +Z. Frozen assets untouched.
"""
import ast, pathlib, sys, json, math, bpy, shutil
from mathutils import Matrix

ROOT = pathlib.Path(__file__).resolve().parents[2]
source = ROOT / 'assets/blender/build_arcadia_assets.py'
library = []
for node in ast.parse(source.read_text(encoding='utf-8-sig')).body:
    if isinstance(node, ast.Expr) and isinstance(node.value, ast.Call) and ast.unparse(node.value.func) == 'sys.path.insert':
        break
    library.append(node)
api = {'__file__': str(source), '__name__': 'alpha_room_helpers'}
exec(compile(ast.Module(body=library, type_ignores=[]), str(source), 'exec'), api)
stage = ROOT / 'review/alpha-finish/staging-room'
stage.mkdir(parents=True, exist_ok=True)
api.update(OUT=stage, SRC=stage)
sys.path.insert(0, str(ROOT / 'assets/blender'))
import integrated_habitat as kit
kit.install(api)
globals().update({k: api[k] for k in ('reset', 'empty', 'mat', 'cube', 'tube', 'lathe', 'export')})
reset()
m = kit.palette()
# Layered architectural material families: ceramic finish, anodized support,
# rubber seals and a brushed mechanical edge. Runtime accent affects LED only.
m['ceramic'] = mat('RoomCeramic', '#c8d1d5', .36, .025)
m['panel'] = mat('RoomPanelSatin', '#d6dcdd', .49, .015)
m['metal'] = mat('RoomTitanium', '#526571', .35, .76)
m['trim'] = mat('RoomBrushed', '#a9bac2', .29, .82)
m['gasket'] = mat('RoomGasket', '#1f303a', .87, .02)
m['led'] = mat('RoomAccentLED', '#7dc9df', .43, 0, 1.12)
m['warm'] = mat('RoomCoveWarm', '#f0d3ad', .5, 0, .55)
m['glass'] = mat('RoomRailGlass', '#a1c6d4', .1, .03, 0, .115)
root = empty('Alpha existing room architectural shell')
root['visualOnly'] = True
root['radius_m'] = 2.65
root['floor_y_m'] = .35
root['front_axis'] = '+Z'
root['protectedInteriorAnchors'] = True

# Stronger base reading without growing the current footprint.
lathe('Machined structural plinth', [(-.145, 2.52), (-.12, 2.61), (.04, 2.65), (.19, 2.65), (.26, 2.59), (.30, 2.50)], m['metal'], root, 96)
lathe('Recessed lower ceramic skirt', [(.08, 2.645), (.19, 2.645), (.245, 2.60)], m['ceramic'], root, 96)
kit.inset_arc('Flush base accent', 2.636, .049, 0, math.tau, m['led'], .009, root)
kit.inset_arc('Perimeter structural gasket', 2.52, .333, 0, math.tau, m['gasket'], .035, root)
kit.inset_arc('Brushed floor edge', 2.545, .345, 0, math.tau, m['trim'], .027, root)
for i in range(16):
    a0 = i * math.tau / 16 + .0014
    a1 = (i + 1) * math.tau / 16 - .0014
    kit.annulus('Modular room floor sector', .82, 2.485, .35, a0, a1, m['deck'], root, 8)
kit.annulus('Quiet central work area', 0, .817, .35, 0, math.tau, m['deck'], root, 64)
kit.inset_arc('Thin work area metal seam', .82, .352, 0, math.tau, m['trim'], .003, root)

rear_start, rear_end = math.pi / 2, math.pi * 1.5
# Continuous curved structural backing, finished panel inserts separated by
# narrow shadow gaps. Height 2.45m leaves clear room identities in Panorama.
kit.kit.band('Rear structural sandwich', 2.475, .35, 2.44, rear_start, rear_end, m['metal'], root, .10, 80)
for i in range(8):
    a0 = rear_start + i * math.pi / 8 + .005
    a1 = rear_start + (i + 1) * math.pi / 8 - .005
    kit.kit.band('Curved ceramic wall panel', 2.407, .53, 2.32, a0, a1, m['panel'] if i % 3 == 1 else m['ceramic'], root, .024, 12)
    # Actual mechanical inset at each panel foot; avoids flat white wall slab.
    kit.kit.band('Wall service foot', 2.401, .43, .525, a0, a1, m['trim'], root, .016, 12)
    kit.inset_arc('Panel upper recessed illumination', 2.38, 2.286, a0 + .014, a1 - .014, m['warm'], .007, root)

# Cap follows the radius, with warm light confined underneath; no glowing pipe.
kit.annulus('Curved wall upper ceramic cap', 2.365, 2.555, 2.446, rear_start, rear_end, m['ceramic'], root, 96)
kit.kit.band('Upper mechanical reveals', 2.40, 2.335, 2.415, rear_start, rear_end, m['gasket'], root, .02, 80)
kit.inset_arc('Upper cap brushed reveal', 2.553, 2.448, rear_start, rear_end, m['trim'], .009, root)
kit.inset_arc('Low perimeter circulation light', 2.368, .41, rear_start, rear_end, m['led'], .008, root)

# Vertical fitted joints, not heavy columns. End jambs are softly radiused.
for i in range(9):
    a = rear_start + i * math.pi / 8
    x, z = math.sin(a) * 2.415, math.cos(a) * 2.415
    jamb = cube('Fitted wall seam rib', (x, 1.443, z), (.025, 1.986, .040), m['trim'], root, .009)
    jamb.rotation_euler.z = -a
for a in (rear_start, rear_end):
    x, z = math.sin(a) * 2.465, math.cos(a) * 2.465
    jamb = cube('Finished terminal wall jamb', (x, 1.41, z), (.165, 2.13, .235), m['ceramic'], root, .065)
    jamb.rotation_euler.z = -a
    cube('Terminal lower mechanical trim', (x, .48, z), (.168, .19, .24), m['trim'], root, .023)

# A true walk-through opening, 1.5m wide, at +Z. Each side is a glass ribbon
# with minimal titanium foot and hand rail. Interior agent anchors untouched.
opening = .31
for a0, a1 in ((-math.pi/2, -opening), (opening, math.pi/2)):
    kit.kit.band('Curved front pressure rail glass', 2.45, .43, 1.065, a0, a1, m['glass'], root, .012, 44)
    kit.inset_arc('Front guard brushed hand rail', 2.45, 1.081, a0, a1, m['trim'], .022, root)
    kit.inset_arc('Front guard low structural rail', 2.45, .41, a0, a1, m['metal'], .035, root)
    for i in range(4):
        a = a0 + (a1 - a0) * i / 3
        foot = cube('Slim rail fitted support', (math.sin(a)*2.45, .71, math.cos(a)*2.45), (.028, .60, .052), m['trim'], root, .007)
        foot.rotation_euler.z = -a
    kit.inset_arc('Front rail inset accent', 2.455, .431, a0 + .013, a1 - .013, m['led'], .006, root)
cube('Integrated entry threshold', (0, .348, 2.38), (1.49, .013, .34), m['trim'], root, .008)
for s in (-1, 1):
    cube('Entry threshold guide', (s*.72, .357, 2.37), (.012, .007, .29), m['led'], root, .003)

# Bake all static pivots to the one reusable origin. Export batches per
# material, allowing four rooms to use instancing in R3F without source clones.
bpy.context.view_layer.update()
for obj in list(bpy.context.scene.objects):
    if obj.type != 'MESH':
        continue
    transform = obj.matrix_world.copy()
    obj.parent = None
    obj.data.transform(transform)
    obj.matrix_world = Matrix.Identity(4)
    obj.parent = root
export('alpha-finish-room-shell', 'ARCADIA_UI_HANDOFF_v0.2/ARCADIA_UI_HANDOFF_v0.2/04_NAVE_PRODUCTION/02_laboratory.png')
(stage/'metadata.json').write_text(json.dumps(api['META'], indent=2), encoding='utf-8')
shutil.copy2(stage/'alpha-finish-room-shell.glb', ROOT/'public/assets/arcadia/alpha-finish-room-shell.glb')
shutil.copy2(stage/'alpha-finish-room-shell.blend', ROOT/'assets/blender/alpha-finish-room-shell.blend')
print('ROOM_SHELL_FINISH_EXPORT', json.dumps(api['META']), flush=True)
