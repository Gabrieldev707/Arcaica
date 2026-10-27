"""Neutral industrial derivatives. Official sources and textures are read only."""
import sys,pathlib,bpy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from frontend_completion_common import *
for kind,source in [('git','identity-user-v2-git'),('maintenance','identity-v4-maintenance')]:
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender'/f'{source}.blend'))
    for o in list(bpy.context.scene.objects):
        if o.type=='MESH' and any(m and m.name in ('GitHubOfficialMark','ServiceInsigniaInk') for m in o.data.materials):bpy.data.objects.remove(o,do_unlink=True)
    # Other expression meshes are omitted from this purely ambient chassis.
    for name in [o.name for o in bpy.context.scene.objects]:
        o=bpy.data.objects.get(name)
        if o and o.name.startswith('Face_') and not o.name.startswith('Face_IDLE'):
            for child in list(o.children_recursive):bpy.data.objects.remove(child,do_unlink=True)
            bpy.data.objects.remove(o,do_unlink=True)
    for o in bpy.context.scene.objects:
        if o.type=='EMPTY':o['completionPivot']=True;o['visualOnly']=True
    body=bpy.data.objects.get('BodyPivot');mark=empty('AmbientIndustrialMark',body);mark['completionPivot']=True;mark['visualOnly']=True
    ink=mat('CompletionStatic_IndustrialInk','#255168',.72,0)
    for i in range(3):cube('IndustrialSlot',((i-1)*.011,.085,.071),(.006,.021,.004),ink,mark,.002)
    export(kind+'-chassis',version())
