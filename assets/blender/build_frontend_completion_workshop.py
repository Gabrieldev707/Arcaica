"""Connected repair cell, retaining the approved arm and its IK coordinates."""
import sys,pathlib,ast,math,bpy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from frontend_completion_common import *
reset();m=palette();m.update(accent=mat('OperationalAccentLED','#e4ab57',.4,0,.65),rubber=m['dark'],copper=m['trim'])
cell=zone('RepairCell');fabricator=zone('FabricationStation');architecture=zone('WorkshopInfrastructure')
# Read only one function from the historical builder; never execute its exports.
tree=ast.parse((ROOT/'assets/blender/build_final_alpha_polish.py').read_text(encoding='utf-8-sig'))
function=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='articulated_arm')
exec(compile(ast.Module(body=[function],type_ignores=[]),'retained_arm','exec'),globals())
articulated_arm(m,cell)
for o in list(bpy.context.scene.objects):
    if o.name.startswith('Repair'):o['completionPivot']=True
    if o.name.startswith(('Arm workcell tray','Arm workcell carrier','Workcell power feed')):bpy.data.objects.remove(o,do_unlink=True)
# Machine bed physically joins arm, pickup cradle and optical inspection cradle.
cube('ContinuousMachineBed',(-1.37,.35,-.22),(1.14,.62,1.36),m['shell'],cell,.07)
cube('BedServiceInset',(-1.37,.38,.472),(.89,.38,.025),m['metal'],cell,.035)
cube('BedToolDrawer',(-1.08,.39,.493),(.43,.28,.019),m['dark'],cell,.015)
cube('CaptiveDrawerPull',(-1.08,.40,.513),(.21,.025,.022),m['trim'],cell,.006)
cube('TechnicalBedTop',(-1.39,.68,-.22),(1.20,.065,1.41),m['metal'],cell,.025)
for z in (.18,-.48):
    cube('RaisedPrecisionTray',(-1.10,.86,z),(.32,.08,.30),m['trim'],cell,.026)
    cube('IsolatedTrayCarrier',(-1.10,.918,z),(.17,.014,.17),m['dark'],cell,.012)
    for x in (-1.225,-.975):cube('CradleLocatingStop',(x,.933,z),(.019,.048,.17),m['metal'],cell,.008)
# Rear optical inspection bridge; feed terminates on the fixed chassis.
for x in (-1.45,-.75):cube('ScannerBridgeSupport',(x,1.04,-.75),(.055,.69,.08),m['metal'],cell,.015)
cube('InspectionOpticalBridge',(-1.10,1.41,-.66),(.82,.10,.34),m['shell'],cell,.035)
cylinder('InspectionOpticalLens',(-1.10,1.348,-.48),.07,.02,m['screen'],cell,vertices=24)
torus('InspectionOpticalLED',(-1.10,1.338,-.48),.075,.006,m['cyan'],cell)
tube('TerminatedOpticalPower',[(-1.77,.70,-.90),(-1.44,.70,-.90),(-1.44,1.40,-.76)],.012,m['dark'],cell)
cube('RearToolServiceRail',(-1.30,1.30,-1.36),(1.21,.48,.085),m['metal'],cell,.028)
for i in range(4):
    cube('IndexedToolSocket',(-1.70+i*.22,1.27,-1.29),(.12,.22,.04),m['dark'],cell,.019)
    tube('RetainedServiceTool',[(-1.70+i*.22,1.18,-1.26),(-1.70+i*.22,1.36,-1.26)],.017,m['trim'],cell)
# Secondary fabrication surface is part of the same technical cell language.
bench('FabricationDeck',1.63,-.98,.76,.73,{**m,'wood':m['metal']},fabricator,.95)
cube('FabricatorIsolationBase',(1.63,1.03,-1.05),(.57,.075,.48),m['dark'],fabricator,.03)
for x in (1.36,1.90):cube('FabricatorGuide',(x,1.34,-1.15),(.045,.58,.045),m['trim'],fabricator,.008)
cube('FabricatorBridge',(1.63,1.64,-1.15),(.62,.085,.18),m['shell'],fabricator,.03)
cube('FabricatorCarriage',(1.63,1.47,-1.14),(.17,.19,.16),m['metal'],fabricator,.025)
cube('FabricatorWorkpiece',(1.63,1.11,-1.02),(.19,.11,.16),m['shell'],fabricator,.028)
tube('FixedFabricationFeed',[(1.97,.17,-1.07),(1.97,.91,-1.07),(1.93,.91,-1.15)],.013,m['dark'],fabricator)
cube('WorkshopWallBack',(0,1.65,-2.005),(1.92,.97,.08),m['metal'],architecture,.04)
cube('WorkshopWallFrame',(0,1.65,-1.981),(1.88,.92,.055),m['shell'],architecture,.038)
cube('WorkshopScreen',(0,1.65,-1.948),(1.77,.80,.012),m['screen'],architecture,.01)
plant('WorkshopLivingEdge',1.94,.55,m,architecture,.38)
# Human review: tool wall, parts preparation, enclosed fabrication and amber finish.
from frontend_completion_refinement import rounded_slab,rounded_panel,micro_drawers
wall=zone('WorkshopToolWall');m['amberpanel']=mat('CompletionStatic_WorkshopAmber','#c78435',.54,.12)
m['workglass']=mat('CompletionGlassFabricator','#95b8c4',.13,0,0,.20)
# Rear working wall is a cabinet system rather than one isolated screen.
rounded_panel('WorkshopServiceWall',(0,1.65,-2.44),(4.10,2.12,.24),.32,m['shell'],wall)
rounded_panel('ToolPanelBack',(-1.16,1.68,-2.286),(1.64,1.18,.055),.02,m['metal'],wall)
for row in range(4):
    for col in range(11):
        cylinder('PegboardPerforation',(-1.85+col*.137,1.19+row*.29,-2.245),.008,.008,m['dark'],wall,vertices=8)
# Actual service tools: shafts, grips, wrench jaws and plier silhouettes.
for i in range(7):
    x=-1.86+i*.22;y=1.47+(i%2)*.13
    tube('ToolShaft',[(x,y,-2.21),(x,y+.26,-2.21)],.013,m['trim'],wall)
    rounded_slab('ToolHandle',(x,y-.035,-2.21),(.05,.16,.043),.018,m['amberpanel'],wall)
    if i%2:
        tube('WrenchJaw',[(x-.038,y+.32,-2.21),(x-.04,y+.26,-2.21),(x+.04,y+.26,-2.21),(x+.038,y+.32,-2.21)],.012,m['trim'],wall)
    else:
        for sign in (-1,1):tube('PlierArm',[(x,y+.24,-2.21),(x+sign*.036,y+.33,-2.21)],.009,m['trim'],wall)
# Captive drawer banks and a broad, capsule-ended repair preparation counter.
rounded_slab('RepairPreparationCounter',(-.87,1.009,-1.99),(2.78,.085,.62),.20,m['shell'],wall)
for x in (-1.78,.01):
    rounded_slab('RepairDrawerChassis',(x,.72,-2.01),(.57,.63,.50),.12,m['metal'],wall)
    micro_drawers('RepairToolDrawer',x,.51,-1.732,.47,m,wall,m['amberpanel'])
for i in range(4):
    x=-1.73+i*.43
    rounded_slab('PartsTray',(x,1.062,-1.95),(.33,.035,.31),.08,m['dark'],wall)
    cylinder('RepairSpareCoupler',(x,1.11,-1.95),.06,.08,m['trim'],wall,vertices=24)
    torus('CouplerIsolation',(x,1.15,-1.95),.061,.006,m['amberpanel'],wall)
# Transparent printer guard, chamfered machine housing and tangible storage drawers.
for x in (1.315,1.945):cube('FabricatorProtectiveSide',(x,1.40,-1.06),(.012,.64,.50),m['workglass'],fabricator,.004)
cube('FabricatorProtectiveFront',(1.63,1.40,-.79),(.62,.64,.012),m['workglass'],fabricator,.004)
rounded_slab('FabricatorTopHousing',(1.63,1.77,-1.07),(.74,.17,.66),.18,m['amberpanel'],fabricator)
rounded_slab('FabricatorLowerHousing',(1.63,.72,-1.00),(.69,.47,.63),.17,m['shell'],fabricator)
micro_drawers('FabricatorServiceDrawer',1.63,.57,-.660,.53,m,fabricator,m['amberpanel'])
for x in (-2.06,2.06):tube('WorkshopTaskWarmCove',[(x,.52,-2.24),(x,2.62,-2.24)],.01,m['accent'],wall)
plant('WorkshopOrganicEntry',-2.58,.92,m,wall,.61)
from frontend_completion_reference import finish_reference
finish_reference('workshop',m)
export('workshop',version(),batch_opaque=True,cross_zone_materials=[m[r].name for r in ('shell','dark','metal','trim')])

