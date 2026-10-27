"""Approved Atelier creative/preparation/reference/process architecture."""
import sys,pathlib,math,bpy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from frontend_completion_common import reset,palette,zone,empty,mat,cube,cylinder,sphere,tube,bench,shelving,plant,export,version,prop_texture,picture,room_layout,kit

reset();m=palette();m['painting']=prop_texture('PaintingGround','paint-study-v3.png');m['study']=prop_texture('ReferenceGround','reference-study-v3.png')
creative=zone('CreativeZone');preparation=zone('PreparationZone');reference=zone('ReferenceZone');exhibition=zone('ProcessExhibition')
# Timber easel with three real supports and a canvas carrier, not a screen stand.
for x in (-1.87,-1.36):tube('EaselLeg',[(x,.06,.20),(x,.94,-.16),(x,1.83,-.31)],.028,m['wood'],creative)
tube('EaselRearLeg',[(-1.62,.07,-.61),(-1.62,1.35,-.24)],.027,m['wood'],creative)
cube('CanvasCarrier',(-1.62,.96,-.10),(.68,.055,.12),m['wood'],creative,.015)
cube('WorkCanvasFrame',(-1.62,1.37,-.21),(.67,.84,.055),m['wood'],creative,.015)
picture('WorkCanvas',-1.62,1.37,-.159,.61,.78,m['painting'],creative)
# Canvas-in-process: broad colour mass, an unresolved edge and visible ground.
# A narrow untouched ground edge keeps this visibly a work in progress.
lamp=empty('CreativeTaskLight',creative,(-1.95,1.9,-.10));lamp['completionPivot']=True
cube('LightHousing',(0,0,0),(.24,.045,.09),m['metal'],lamp,.015);cube('WarmDiffuser',(0,-.025,.012),(.20,.009,.06),m['warm'],lamp,.003)
tube('LampCable',[(-1.95,1.90,-.10),(-2.02,1.2,-.19),(-1.97,.10,-.20)],.009,m['dark'],creative)
bench('PaintCart',-1.75,.53,.46,.39,m,creative,.72)
for i in range(3):cylinder('Pigment',(-1.89+i*.12,.80,.51),.034,.105,m[('clay','green','canvas')[i]],creative,vertices=16)
cylinder('BrushCup',(-1.85,.81,.38),.038,.10,m['clay'],creative,vertices=20)
for i in range(5):
    x=-1.875+i*.012;y=.86+(i%3)*.015
    tube('BrushHandle',[(x,y,.38),(x+.008,y+.16,.37)],.004,m['wood'],creative)
    cube('BrushFerrule',(x+.008,y+.15,.37),(.012,.025,.011),m['trim'],creative,.002)
    cube('BrushBristles',(x+.008,y+.182,.37),(.014,.035,.01),m['canvas'],creative,.003)

# Right-side modelling surface leaves a clear central cross-aisle.
layout=room_layout('STUDIO');bench('PreparationBench',layout['targets'][1][0],layout['targets'][1][2],.70,1.15,m,preparation,layout['benchSurfaceY']-.04)
cube('CuttingMat',(1.38,.969,-.35),(.55,.012,.79),m['dark'],preparation,.015)
cube('MaquetteBase',(1.38,.99,-.54),(.43,.025,.38),m['clay'],preparation,.009)
for i,(x,h) in enumerate([(1.26,.12),(1.42,.26),(1.53,.17)]):cube('ArchitecturalStudy',(x,1.02+h/2,-.54),(.09,h,.16),m['canvas'],preparation,.008)
for i in range(5):cylinder('MaterialVial',(1.14+i*.12,.99,.05),.025,.08,m[('canvas','clay','green')[i%3]],preparation,vertices=12)
cube('PreparationStorage',(1.68,.46,-.43),(.24,.54,.78),m['shell'],preparation,.025)
for y in (.29,.47,.65):cube('DrawerReveal',(1.68,y,-.015),(.18,.011,.007),m['dark'],preparation,.002)

# Shallow integrated rear cabinetry follows the existing curved shell.
bench('ReferenceBench',0,-1.57,1.46,.34,m,reference,.91)
cube('ReferencePanel',(0,1.6,-1.77),(1.56,.87,.065),m['wood'],reference,.028)
picture('ReferenceGround',0,1.6,-1.715,1.46,.77,m['study'],reference)
cube('ReferenceNicheBack',(0,1.35,-1.87),(1.72,1.75,.09),m['clay'],reference,.06)
for side in (-1,1):
    cube('ReferenceNicheJamb',(side*.88,1.35,-1.80),(.065,1.8,.15),m['shell'],reference,.02)
    tube('ReferenceWarmReveal',[(side*.84,.46,-1.704),(side*.84,2.18,-1.704)],.006,m['warm'],reference)
cube('NicheLintel',(0,2.21,-1.8),(1.83,.085,.18),m['shell'],reference,.025)
tube('ReferenceTaskCove',[(-.80,2.16,-1.7),(.80,2.16,-1.7)],.007,m['warm'],reference)
for x in (-.4,.4):
    cylinder('TrackSpot',(x,2.18,-1.50),.048,.10,m['metal'],reference,vertices=20)
    cylinder('TrackDiffuser',(x,2.121,-1.50),.038,.007,m['warm'],reference,vertices=20)
shelving('MaterialsLibrary',-1.20,-1.52,.54,m,reference)
for j in range(3):
    for i in range(4):cube('StudyBook',(-1.39+i*.09,.56+j*.43,-1.34),(.056,.14+(i%2)*.035,.15),m[('wood','canvas','dark')[i%3]],reference,.007)
plant('AtelierLivingCorner',1.65,-1.48,m,reference,.60)

# A completed sculptural study and one rough process piece, modest density.
cylinder('SculpturePlinth',(-.62,.35,-1.1),.22,.68,m['shell'],exhibition,vertices=32)
cube('PlinthCap',(-.62,.71,-1.1),(.46,.035,.43),m['trim'],exhibition,.025)
sphere('SculptureShoulders',(-.62,.84,-1.10),(.16,.11,.10),m['clay'],exhibition,segments=24,rings=16)
cylinder('SculptureNeck',(-.62,.95,-1.10),.047,.12,m['clay'],exhibition,vertices=20)
sphere('SculptureHead',(-.62,1.10,-1.10),(.084,.115,.085),m['clay'],exhibition,segments=24,rings=16)
sphere('SculptureProfile',(-.62,1.09,-1.017),(.02,.025,.027),m['clay'],exhibition,segments=12,rings=8)
# Replace the disconnected egg/pebble study with one connected bust surface.
# Authored within the same plinth footprint; no borrowed character or new entity.
for name in ('SculptureShoulders','SculptureNeck','SculptureHead','SculptureProfile'):
    obj=bpy.data.objects.get(name)
    if obj:bpy.data.objects.remove(obj,do_unlink=True)
profile=[(.73,.09,.065),(.76,.135,.08),(.81,.18,.10),(.85,.17,.10),(.90,.12,.09),(.94,.058,.052),(.985,.055,.052),(1.015,.068,.067),(1.065,.085,.078),(1.115,.089,.082),(1.16,.081,.074),(1.195,.064,.056),(1.215,.038,.035),(1.225,.001,.001)]
vertices=[];faces=[];segments=32
for y,rx,rz in profile:
    for i in range(segments):
        a=i*2*math.pi/segments
        # Chest/drape has subtle actual folds rather than drawn decals.
        fold=(1+.045*math.cos(a*6)) if y<.92 else 1
        vertices.append((-.62+rx*math.cos(a)*fold,y,-1.1+rz*math.sin(a)*fold))
for ring in range(len(profile)-1):
    for i in range(segments):
        j=(i+1)%segments;faces.append((ring*segments+i,(ring+1)*segments+i,(ring+1)*segments+j,ring*segments+j))
bust=kit.mesh('ConnectedSculpturalStudy',vertices,faces,m['clay'],exhibition)
for polygon in bust.data.polygons:polygon.use_smooth=True
kit.mesh('SculptureNasalContour',[(-.642,1.085,-1.018),(-.598,1.085,-1.018),(-.62,1.125,-1.018),(-.62,1.085,-.997)],[(0,1,3),(1,2,3),(2,0,3)],m['clay'],exhibition)
for side in (-1,1):
    tube('SculptureBrow',[( -.62+side*.019,1.134,-1.021),(-.62+side*.037,1.139,-1.026),(-.62+side*.052,1.133,-1.035)],.004,m['clay'],exhibition)
tube('SculptureMouth',[(-.640,1.061,-1.025),(-.62,1.058,-1.033),(-.600,1.061,-1.025)],.003,m['clay'],exhibition)
cube('UnfinishedStudy',(.37,.995,-1.56),(.19,.12,.18),m['clay'],reference,.035)
# Integrated consumables/finish storage rather than an isolated empty rack.
for row in (0,2):
    for i in range(4):
        cylinder('GlazeContainer',(-1.37+i*.105,.51+row*.43,-1.28),.029,.095,m[('clay','green','canvas')[i%3]],reference,vertices=12)
        cylinder('ContainerLid',(-1.37+i*.105,.566+row*.43,-1.28),.03,.013,m['metal'],reference,vertices=12)
# Human review: widened architectural occupation, real art storage and warm work surfaces.
from frontend_completion_refinement import rounded_slab,rounded_panel,micro_drawers
m['ochre']=mat('CompletionStatic_ArtistOchre','#b57b35',.70)
m['bluepaint']=mat('CompletionStatic_ArtistBlue','#305f80',.73)
m['redpaint']=mat('CompletionStatic_ArtistTerracotta','#ad5540',.74)
wall=zone('ArtMaterialWall')
# Shelving sits into the enlarged rear corners, leaving the central working aisle open.
for side in (-1,1):
    x=side*2.16
    rounded_panel('ArtLibraryCarcase',(x,1.43,-1.88),(.72,1.87,.43),.16,m['wood'],wall)
    cube('ArtLibraryRecess',(x,1.53,-1.651),(.59,1.52,.018),m['dark'],wall,.018)
    for row in range(4):
        yy=.83+row*.36
        rounded_slab('ArtLibraryShelf',(x,yy,-1.56),(.61,.045,.40),.10,m['canvas'],wall)
        tube('ArtLibraryCove',[(x-.25,yy+.020,-1.69),(x+.25,yy+.020,-1.69)],.005,m['warm'],wall)
        for j in range(4):
            xx=x-.22+j*.14
            if row%2:
                cylinder('ArtistPigmentJar',(xx,yy+.082,-1.52),.041,.11,m[('ochre','bluepaint','redpaint','green')[j]],wall,vertices=20)
                cylinder('ArtistPigmentLid',(xx,yy+.143,-1.52),.043,.017,m['metal'],wall,vertices=20)
            else:cube('ArtistPortfolio',(xx,yy+.11,-1.54),(.085,.20,.22),m[('canvas','bluepaint','wood','redpaint')[j]],wall,.016)
    micro_drawers('ArtSupplyDrawer',x,.54,-1.644,.60,m,wall)
# Organic, thick worktops give the four zones a furniture scale instead of model stands.
rounded_slab('CreativePaletteTable',(-1.77,.984,.46),(.61,.065,.63),.15,m['wood'],creative)
rounded_slab('ModelPreparationTop',(1.50,1.007,-.38),(.94,.073,1.47),.18,m['wood'],preparation)
rounded_slab('ModelPreparationDrawer',(1.76,.69,-.38),(.30,.48,1.1),.12,m['shell'],preparation)
for j in range(6):
    cylinder('PaletteColour',(-1.93+(j%3)*.105,1.027,.34+(j//3)*.14),.041,.008,m[('ochre','bluepaint','redpaint','green','canvas','clay')[j]],creative,vertices=20)
# Warm plaster backing is rounded and recessed rather than a flat white rectangle.
rounded_panel('ArtWallWarmPlaster',(0,1.53,-2.26),(2.98,2.05,.14),.28,m['clay'],wall)
for side in (-1,1):tube('ArtNicheWarmCove',[(side*1.48,.55,-2.17),(side*1.48,2.45,-2.17)],.009,m['warm'],wall)
tube('ArtCeilingTaskTrack',[(-2.3,2.60,-1.67),(2.3,2.60,-1.67)],.021,m['metal'],wall)
for x in (-1.9,-.7,.7,1.9):
    cylinder('ArtTrackLight',(x,2.56,-1.67),.063,.115,m['metal'],wall,vertices=24)
    cylinder('ArtTrackDiffuser',(x,2.499,-1.67),.055,.007,m['warm'],wall,vertices=24)
plant('ArtOrganicPlanterLeft',-2.45,.45,m,wall,.72)
plant('ArtOrganicPlanterRight',2.50,.35,m,wall,.70)
from frontend_completion_reference import finish_reference
finish_reference('atelier',m)
export('atelier',version(),batch_opaque=True,cross_zone_materials=[m[role].name for role in ('shell','dark','metal','trim','wood','canvas')])


