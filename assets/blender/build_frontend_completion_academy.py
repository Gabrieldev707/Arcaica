"""Agent resistance/carry apparatus and Red Team training; free central arena."""
import sys,pathlib,math,bpy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from frontend_completion_common import reset,palette,zone,empty,mat,cube,cylinder,sphere,torus,tube,lathe,plant,export,version,room_layout
reset();m=palette();layout=room_layout('ACADEMY');m['accent']=mat('OperationalAccentLED','#dd627a',.4,0,.75)
arena=zone('SimulationArena');resistance=zone('ResistanceAssembly');load=zone('LoadAssembly');tactical=zone('TacticalAssembly')
arena['clearanceIgnore']=True
cylinder('ArenaTechnicalSubstrate',(0,.396,0),1.34,.055,m['metal'],arena,vertices=72)
cylinder('ArenaImpactSurface',(0,.428,0),1.30,.014,m['dark'],arena,vertices=72)
torus('ArenaBoundary',(0,.44,0),1.26,.009,m['accent'],arena)
torus('ArenaMachinedLip',(0,.416,0),1.335,.012,m['trim'],arena)
# Two inclined load-bearing frames make the resistance machine recognisable in silhouette.
for side in (-1,1):
    x=-1.86+side*.18
    tube('InclinedResistanceFrame',[(x,.08,.26),(x,.19,.20),(x,1.44,-.40),(x,1.76,-.51)],.043,m['metal'],resistance)
    tube('ProtectedResistanceBrace',[(x,.1,-.71),(x,.70,-.57),(x,1.44,-.40)],.031,m['shell'],resistance)
    cube('AnchoredFoot',(x,.07,-.2),(.15,.08,1.05),m['dark'],resistance,.035)
cube('ResistanceCrossHead',(-1.86,1.78,-.51),(.55,.11,.18),m['shell'],resistance,.04)
for x in (-2.03,-1.69):
    torus('GuardedCablePulley',(x,1.66,-.415),.10,.022,m['trim'],resistance,True)
    sphere('PulleyHub',(x,1.66,-.40),(.03,.03,.014),m['metal'],resistance,segments=16,rings=10)
tube('ContinuousResistanceCable',[(-2.03,.39,-.36),(-2.03,1.66,-.40),(-1.69,1.66,-.40),(-1.69,1.22,-.14)],.009,m['dark'],resistance)
lathe('ProtectedDamper',[(.20,.13),(.24,.15),(.61,.14),(.69,.10),(.98,.065)],m['shell'],resistance,32).location.x=-1.86
# Lathe is Blender-Z up; local x/y offset is authored explicitly.
damper=bpy.data.objects['ProtectedDamper'];damper.location.y=.40
cube('DamperGuard',(-1.86,.58,-.245),(.24,.40,.025),m['metal'],resistance,.026)
for i in range(4):cube('DamperVent',(-1.86,.45+i*.08,-.225),(.17,.018,.011),m['dark'],resistance,.004)
handle=empty('ResistanceHandlePivot',resistance,(-1.69,1.21,-.10));handle['completionPivot']=True
cylinder('GripCableSocket',(0,.045,-.025),.025,.09,m['trim'],handle,vertices=16)
tube('ResistanceGrip',[(-.11,0,0),(.11,0,0)],.027,m['dark'],handle)
for x in (-.125,.125):sphere('GripEnd',(x,0,0),(.035,.035,.035),m['trim'],handle,segments=16,rings=8)

# Physical loads use contoured holders and inclined supports; no repeated boxes.
for x in (-1.46,-.90):tube('LoadRackInclinedFrame',[(x,.10,-1.38),(x,.16,-1.78),(x,1.35,-1.74)],.033,m['metal'],load)
for row in range(3):
    y=.44+row*.31;cube('IndexedLoadRail',(-1.18,y,-1.52),(.70,.065,.26),m['shell'],load,.022)
    for i in range(3):
        x=-1.41+i*.23;tube('AgentLoadHandle',[(x-.065,y+.09,-1.48),(x+.065,y+.09,-1.48)],.015,m['trim'],load)
        for dx in (-.077,.077):sphere('ContouredLoad',(x+dx,y+.09,-1.48),(.044,.068,.054),m['dark'],load,segments=16,rings=10)
support=empty('LoadSupport',load,(-1.18,1.45,-1.64));support['completionPivot']=True
cube('LoadCradleCrossRail',(0,-.15,0),(.62,.055,.24),m['metal'],support,.023)
for x in (-.16,.16):torus('ContouredLoadCradle',(x,-.115,0),.083,.013,m['dark'],support)
for x in (-.16,.16):sphere('CalibratedLoadSphere',(x,0,0),(.135,.135,.135),m['metal'],support,segments=24,rings=16)

# Tactical interface uses a curved protected target on a structural cantilever.
for x in (1.43,1.94):tube('TacticalTriangulatedStand',[(x,.07,-1.08),(x,.07,-.18),(x,1.1,-.86)],.037,m['metal'],tactical)
cube('TacticalSpine',(1.70,1.19,-.91),(.66,.15,.23),m['shell'],tactical,.04)
target=empty('TacticalTarget',tactical,(1.70,1.25,-.69));target['completionPivot']=True
torus('TacticalTargetArmour',(0,0,0),.26,.042,m['shell'],target,True)
torus('TacticalTargetIsolation',(0,0,.02),.216,.016,m['dark'],target,True)
torus('TacticalTargetReadout',(0,0,.04),.19,.007,m['accent'],target,True)
sphere('TacticalImpactSurface',(0,0,.005),(.19,.19,.035),m['dark'],target,segments=28,rings=16)
tube('TacticalServiceFeed',[(1.70,.17,-1.12),(1.70,.85,-1.12),(1.70,1.19,-.91)],.017,m['dark'],tactical)
# Existing operational monitor is integrated rather than competing with the training arena.
cube('TacticalWallBack',(0,1.49,-1.995),(2.13,1.35,.09),m['metal'],tactical,.065)
cube('EvaluationFrame',(0,1.67,-1.968),(2.07,1.0,.07),m['shell'],tactical,.045)
cube('EvaluationScreen',(0,1.67,-1.923),(1.96,.89,.015),m['screen'],tactical,.015)
plant('AcademyLivingEdge',1.82,.54,m,tactical,.39)
# Human review: physical equipment volume, charcoal floor and red tactical character.
from frontend_completion_refinement import rounded_slab,rounded_panel,micro_drawers
physical=zone('PhysicalTrainingKit');physical['clearanceIgnore']=False
m['trainingfloor']=mat('CompletionStatic_TrainingRubber','#303b44',.87)
m['redcove']=mat('CompletionTrainingRedLED','#e65a69',.42,0,.85)
m['redtrim']=mat('CompletionStatic_TrainingRedPolymer','#af4050',.61)
cylinder('FullTrainingRubberDeck',(0,.382,0),3.15,.014,m['trainingfloor'],arena,vertices=96)
# Full-size inclined training bench with shaped pads and a real triangulated frame.
for x in (-2.65,-2.18):
    tube('TrainingBenchFrame',[(x,.47,1.45),(x,.76,.98),(x,.47,.34)],.035,m['metal'],physical)
seat=rounded_slab('TrainingSeat',(-2.415,.85,1.14),(.65,.10,.65),.17,m['dark'],physical)
back=empty('TrainingBenchBack',physical,(-2.415,.92,.67));back.rotation_euler.x=.55
rounded_slab('TrainingInclinedBack',(0,.30,0),(.65,.62,.13),.07,m['dark'],back)
for x in (-2.76,-2.075):tube('TrainingSeatAccent',[(x,.91,.95),(x,.91,1.35)],.007,m['redtrim'],physical)
# Recognisable hanging apparatus in the side training bay, away from Agent lanes.
tube('SuspensionCantilever',[(2.77,.43,-1.33),(2.77,2.62,-1.33),(2.36,2.62,-1.05)],.057,m['metal'],physical)
rounded_panel('SuspensionServiceHousing',(2.77,1.66,-1.33),(.20,1.64,.22),.09,m['shell'],physical)
pendulum=empty('TrainingPendulum',physical,(2.36,2.55,-1.05));pendulum['completionPivot']=True
bag=lathe('ContouredTrainingBag',[(0,.13),(.045,.18),(.10,.205),(.74,.205),(.81,.18),(.86,.11)],m['dark'],pendulum,48);bag.location.z=-1.78
for yy in (-1.68,-1.05):torus('BagReinforcement',(0,yy,0),.204,.013,m['redtrim'],pendulum)
tube('TrainingBagSuspension',[(0,-.92,0),(0,-.03,0)],.013,m['trim'],pendulum)
# Broader equipment wall with physical weights, folded training mats and medicine loads.
rounded_panel('TrainingEquipmentWall',(.32,1.53,-2.44),(2.95,2.12,.22),.27,m['shell'],physical)
for row in range(2):
    yy=.75+row*.36
    rounded_slab('TrainingWeightShelf',(.10,yy,-2.10),(2.45,.055,.44),.16,m['metal'],physical)
    for i in range(6):
        x=-.91+i*.38
        tube('FreeWeightGrip',[(x-.07,yy+.10,-2.09),(x+.07,yy+.10,-2.09)],.025,m['trim'],physical)
        for dx in (-.11,.11):cylinder('PhysicalFreeWeight',(x+dx,yy+.10,-2.09),.068,.065,m['dark'],physical,vertices=24)
for x in (-.82,-.10,.62):sphere('TrainingMedicineLoad',(x,1.59,-2.18),(.22,.22,.22),m['dark'],physical,segments=28,rings=18)
for side in (-1,1):tube('TrainingWallRedCove',[(side*1.62,.5,-2.34),(side*1.62,2.62,-2.34)],.009,m['redcove'],physical)
plant('TrainingOrganicCorner',-2.60,-1.1,m,physical,.58)
for name in ('TacticalWallBack','EvaluationFrame','EvaluationScreen'):
    o=bpy.data.objects[name];o.location.z+=.60;o.location.y+=.29
from frontend_completion_reference import finish_reference
finish_reference('academy',m)
export('academy',version(),batch_opaque=True,cross_zone_materials=[m[r].name for r in ('shell','metal','dark','trim')])

