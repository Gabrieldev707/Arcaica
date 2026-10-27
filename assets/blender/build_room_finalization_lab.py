"""Instrument-led visual derivative for the existing Arcadia Laboratory Room."""
from pathlib import Path
import argparse
import bpy
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'assets/blender'))
from room_finalization_common import room_materials, make_beveled_box, assert_inside_bounds, merge_static_meshes_by_material, export_room

parser = argparse.ArgumentParser()
parser.add_argument('--output-blend', required=True)
parser.add_argument('--output-glb', required=True)
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
m = room_materials((0.22, 0.74, 0.93, 1.0))

def pos(x, y, z): return (x, -z, y)  # Runtime XYZ (Y-up) -> Blender XYZ (Z-up).
def box(name, size, at, material, bevel=.025):
    return make_beveled_box(name, (size[0], size[2], size[1]), pos(*at), material, bevel)
def cylinder(name, radius, height, at, material, vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=height, location=pos(*at))
    obj=bpy.context.object; obj.name=name; obj.data.materials.append(material); return obj
def torus(name, radius, minor, at, material):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=minor, major_segments=72, minor_segments=8, location=pos(*at))
    obj=bpy.context.object; obj.name=name; obj.data.materials.append(material); return obj

# Low-profile bonded floor deck and recessed work perimeter define the clear
# central route without changing the approved doorway or room footprint.
cylinder('Lab precision floor index', 2.52, .035, (0,.018,0), m['polymer'], 96)
for radius in (1.74, 2.42): torus('Lab flush instrument circuit', radius, .012, (0,.040,0), m['metal'] if radius>2 else m['accent'])
for x in (-1.7,1.7): box('Lab recessed power raceway',(.035,.014,2.65),(x,.025,-.22),m['metal'],.006)

# Scientific sample-preparation bench with a clear agent-facing approach.
for x in (-.61,.61):
    box('Lab ceramic bench pedestal',(.38,.69,.58),(x,.40,-.29),m['ceramic'],.055)
    box('Lab graphite service inset',(.28,.34,.018),(x,.36,.007),m['graphite'],.008)
box('Lab machined bench frame',(1.68,.105,.93),(0,.80,-.29),m['metal'],.035)
box('Lab ceramic analysis surface',(1.61,.045,.87),(0,.872,-.29),m['ceramic'],.025)
box('Lab rubber sample mat',(.92,.018,.56),(-.12,.902,-.32),m['rubber'],.028)
for x in (-.72,.72): box('Lab quiet task-light guide',(.018,.008,.51),(x,.916,-.32),m['accent'],.004)

# Four separated, readable sample canisters; their glass is localized to the
# instruments and leaves sightlines through the rest of the room open.
for i,x in enumerate((-.47,-.16,.16,.47)):
    cylinder('Lab sample cartridge collar',.078,.018,(x,.927,-.32),m['metal'],24)
    cylinder('Lab sample cartridge',.052,.172,(x,1.02,-.32),m['glass'],24)
    cylinder('Lab sample core',.027,.103,(x,1.035,-.32),m['accent'] if i==1 else m['polymer'],20)
    torus('Lab cartridge safety ring',.058,.006,(x,1.108,-.32),m['accent'])

# Analyzer/scanner at rear left: lens, scan bed, shield and service lamps.
box('Lab analyzer foot',(.72,.51,.65),(-1.46,.33,.18),m['graphite'],.055)
box('Lab analyzer ceramic hood',(.70,.49,.22),(-1.46,.69,.18),m['ceramic'],.055)
box('Lab optical inspection window',(.43,.012,.27),(-1.46,.69,.528),m['glass'],.02)
for x in (-1.65,-1.27): cylinder('Lab analyzer optical lens',.074,.026,(x,.724,.54),m['accent'],24)
box('Lab sample scanning tray',(.52,.06,.36),(-1.46,.40,.61),m['metal'],.018)
box('Lab scanner light bar',(.40,.016,.025),(-1.46,.756,.18),m['accent'],.008)

# Rear display housing is fixed to the wall; R3F supplies only its current
# local room-status pixels on the inset glass surface.
box('Lab display mounting plate',(2.18,1.10,.14),(0,1.75,-1.98),m['graphite'],.055)
box('Lab display satin bezel',(1.88,.83,.07),(0,1.76,-1.88),m['metal'],.045)
box('Lab status display glass',(1.74,.69,.018),(0,1.76,-1.835),m['graphite'],.020)
box('Lab display underglow',(1.36,.012,.012),(0,1.31,-1.824),m['accent'],.004)
for x in (-.90,.90): box('Lab display mounting shoe',(.12,.22,.16),(x,1.15,-1.91),m['metal'],.018)

# Perimeter reagent/sample storage; organized, low and outside the main route.
for x in (1.62,):
    for y in (.39,.80,1.21):
        box('Lab sample storage shelf',(.67,.045,.46),(x,y,-1.24),m['metal'],.016)
        for side in (-1,1):
            box('Lab labelled sample drawer',(.27,.27,.31),(x+side*.16,y+.16,-1.20),m['polymer'],.020)
            box('Lab drawer status tab',(.09,.012,.012),(x+side*.16,y+.20,-1.038),m['accent'],.004)
for x in (1.62,):
    box('Lab specimen cabinet foot',(.76,.18,.62),(x,.12,-1.24),m['ceramic'],.032)

# Single overhead task arm and instrument hood, no full-room glass enclosure.
box('Lab task-light wall mount',(.15,.20,.20),(-1.82,2.22,-1.77),m['metal'],.025)
box('Lab task-light cantilever',(1.28,.065,.065),(-1.18,2.28,-1.73),m['metal'],.024)
box('Lab diffused task-light',( .58,.045,.23),(-.58,2.24,-1.73),m['ceramic'],.035)
box('Lab task-light cove',(.45,.012,.013),(-.58,2.214,-1.73),m['accent'],.006)

scene=bpy.context.scene; scene.unit_settings.system='METRIC'; bpy.context.view_layer.update()
objects=merge_static_meshes_by_material([obj for obj in scene.objects if obj.type=='MESH'])
assert_inside_bounds(objects,(-2.65,2.65,-2.65,2.65,-.02,2.75))
for obj in objects: obj['visualOnly']=True; obj['roomId']='room-1'
export_room(scene,ROOT/args.output_blend,ROOT/args.output_glb)
print('ROOM_FINALIZATION_LAB_EXPORTED',args.output_glb,flush=True)
