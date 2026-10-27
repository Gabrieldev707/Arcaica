"""Existing threshold finish and two reusable plaza utility models."""
import sys,pathlib,bpy,math
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from frontend_completion_common import *
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/decor-v2-access.blend'))
objects=[o for o in bpy.context.scene.objects if o.type=='MESH'];root=zone('ThresholdFinish');root['connectionCount']=4;root['usefulOpening']=1.85
for o in objects:
    matrix=o.matrix_world.copy();o.parent=root;o.matrix_world=matrix
m=palette()
for side in (-1,1):
    cube('ThresholdMachinedJamb',(side*1.0,.90,2.78),(.075,1.06,.12),m['metal'],root,.018)
    cube('ThresholdCompressionSeal',(side*.952,.89,2.77),(.017,1.01,.065),m['dark'],root,.004)
    cube('ThresholdLocator',(side*1.0,.93,2.851),(.019,.49,.009),m['cyan'],root,.004)
    cube('ThresholdRecessedFoot',(side*1.0,.401,2.78),(.12,.09,.16),m['trim'],root,.014)
export('access',version())
reset();m=palette();root=empty('PlazaInfrastructure');root['visualOnly']=True;root['supportCount']=2;root['wayfindingCount']=2
placements=[]
for kind,angles,radius in [('SupportDock',[1.70,4.37],4.05),('Wayfinding',[2.94,.39],4.60)]:
    for angle in angles:placements.append({'kind':kind,'x':math.sin(angle)*radius,'z':math.cos(angle)*radius,'yaw':angle})
root['placements']=placements
dock=zone('SupportDock');dock.parent=root
cylinder('TechnicalDockFoot',(0,.11,0),.31,.10,m['metal'],dock,vertices=40)
lathe('ContouredDockSupport',[(.16,.28),(.21,.26),(.29,.19),(.34,.24)],m['shell'],dock,40)
torus('DockInterfaceReveal',(0,.34,0),.215,.006,m['cyan'],dock)
cylinder('DockIsolationSurface',(0,.347,0),.20,.016,m['dark'],dock,vertices=40)
cube('DockServiceSocket',(0,.24,.251),(.13,.052,.023),m['trim'],dock,.008)
sign=zone('Wayfinding');sign.parent=root
cube('OrientationFoot',(0,.085,0),(.44,.04,.24),m['metal'],sign,.025)
cube('OrientationSpine',(0,.51,-.026),(.085,.83,.075),m['trim'],sign,.019)
cube('OrientationFrame',(0,1.0,0),(.65,.39,.065),m['shell'],sign,.04)
for side in (-1,1):cube('OrientationInset',(0,1.0,side*.039),(.58,.31,.012),m['screen'],sign,.02)
export('plaza',version())
