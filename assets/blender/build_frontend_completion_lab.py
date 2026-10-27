"""Scientific scanner, connected work surface and integrated storage."""
import sys,pathlib,math,bpy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from frontend_completion_common import reset,palette,zone,empty,mat,cube,cylinder,sphere,torus,tube,lathe,bench,plant,export,version
reset();m=palette();washable={**m,'wood':m['shell']}
scanner=zone('AnalysisScanner');storage=zone('IntegratedSampleStorage');research=zone('ResearchStation');architecture=zone('LabInfrastructure')
cube('ScannerPlinth',(-.62,.39,-.84),(1.12,.70,.76),m['shell'],scanner,.065)
cube('ScannerServiceRecess',(-.62,.40,-.450),(.82,.40,.025),m['metal'],scanner,.035)
cube('FilteredIntakePanel',(-.78,.40,-.433),(.38,.29,.014),m['dark'],scanner,.016)
for i in range(5):cube('MachinedIntakeFin',(-.78,.30+i*.048,-.420),(.31,.012,.025),m['trim'],scanner,.004)
cube('IsolatedControllerCover',(-.37,.40,-.422),(.21,.26,.027),m['shell'],scanner,.018)
cube('ServiceLatch',(-.37,.40,-.401),(.06,.075,.022),m['dark'],scanner,.007)
cube('ScannerTechnicalBase',(-.62,.09,-.84),(1.20,.11,.82),m['metal'],scanner,.035)
cube('ScannerDeck',(-.62,.94,-.84),(1.18,.08,.77),m['trim'],scanner,.045)
cube('InstrumentWorkMat',(-.62,.987,-.84),(.94,.015,.60),m['dark'],scanner,.018)
for x in (-1.13,-.11):
    cube('ScannerStructuralCheek',(x,1.42,-.97),(.105,.97,.52),m['shell'],scanner,.042)
    cube('ScannerServiceReveal',(x,1.43,-.70),(.068,.80,.018),m['metal'],scanner,.011)
    cube('OpticalSlideRail',(x,1.43,-.68),(.022,.70,.018),m['trim'],scanner,.006)
    for y in (1.04,1.82):sphere('CaptiveOpticalFixing',(x,y,-.663),(.013,.013,.008),m['dark'],scanner,segments=12,rings=8)
cube('AnalysisRearHousing',(-.62,1.43,-1.22),(.96,.88,.10),m['metal'],scanner,.06)
cube('ScannerCrown',(-.62,1.93,-.97),(1.14,.13,.63),m['shell'],scanner,.05)
cube('ScannerTaskDiffuser',(-.62,1.857,-.81),(.83,.012,.12),m['cyan'],scanner,.005)
# Optical head is a moving instrument, not a glowing energy column.
optics=empty('AnalysisOpticsPivot',scanner,(-.62,1.63,-1.02));optics['completionPivot']=True
torus('OpticalMachinedAperture',(0,0,0),.18,.035,m['trim'],optics,True)
torus('OpticalIsolationSeal',(0,0,.033),.14,.014,m['dark'],optics,True)
torus('OpticalReadoutRing',(0,0,.038),.125,.004,m['cyan'],optics,True)
sphere('OpticalLens',(0,0,.026),(.12,.12,.06),m['glass'],optics,segments=32,rings=16)
cube('OpticalCarriage',(0,.015,-.12),(.38,.23,.14),m['metal'],optics,.035)
support=empty('AnalysisSampleSupport',scanner,(-.62,1.04,-.84));support['completionPivot']=True
cylinder('SampleChuck',(0,.02,0),.115,.035,m['trim'],support,vertices=32)
cylinder('SampleIsolation',(0,.045,0),.097,.012,m['dark'],support,vertices=24)
sphere('AnalysisSample',(0,.13,0),(.071,.073,.058),m['clay'],support,segments=20,rings=12)
cube('ProtectiveFrontGlazing',(-.62,1.45,-.653),(.91,.73,.012),m['glass'],scanner,.015)
tube('ScannerPowerFeed',[(-.62,.4,-1.24),(-.62,.13,-1.47),(-1.20,.13,-1.47),(-1.20,.72,-1.47)],.018,m['dark'],architecture)

# Service storage seated into the rear/left shell, rather than a loose rack.
cube('LabStorageCarcase',(-1.54,1.03,-1.30),(.54,1.76,.40),m['shell'],storage,.055)
cube('StorageRecess',(-1.54,1.16,-1.081),(.43,1.35,.015),m['dark'],storage,.021)
for row in range(3):
    y=.63+row*.39;cube('StorageShelf',(-1.54,y,-1.02),(.44,.035,.27),m['trim'],storage,.012)
    for i in range(3):
        x=-1.68+i*.14;cylinder('SampleCanister',(x,y+.085,-1.02),.038,.135,m['glass'],storage,vertices=16)
        cylinder('CanisterCap',(x,y+.16,-1.02),.04,.02,m['metal'],storage,vertices=16)
        cylinder('CanisterSample',(x,y+.05,-1.02),.025,.038,m['clay'],storage,vertices=12)
cube('SterileStorageDoor',(-1.54,.30,-1.075),(.44,.35,.045),m['shell'],storage,.022)
cube('StorageHandle',(-1.54,.40,-1.036),(.22,.024,.018),m['metal'],storage,.007)

# Connected right-side research surface, instrument as a secondary silhouette.
bench('ResearchBench',1.43,-.58,.54,1.04,washable,research,.94)
cube('ResearchMat',(1.43,.987,-.60),(.43,.014,.65),m['dark'],research,.02)
cube('MicroscopeFoot',(1.42,1.015,-.56),(.24,.04,.27),m['trim'],research,.024)
tube('MicroscopeCFrame',[(1.36,1.035,-.64),(1.32,1.19,-.70),(1.40,1.35,-.66),(1.46,1.32,-.56)],.025,m['shell'],research)
cylinder('MicroscopeStage',(1.42,1.15,-.53),.077,.021,m['metal'],research,vertices=24)
o=cylinder('MicroscopeObjective',(1.46,1.28,-.53),.036,.14,m['metal'],research,vertices=20);o.rotation_euler.x=.38
cube('ResearchStorage',(1.43,.51,-.75),(.48,.62,.52),m['shell'],research,.03)
for y in (.30,.49,.68):cube('ResearchDrawerGap',(1.43,y,-.476),(.38,.009,.007),m['dark'],research,.002)
tube('ResearchPower',[(-.10,.13,-1.29),(1.42,.13,-1.29),(1.42,.79,-1.02)],.014,m['dark'],architecture)

# Wall simulation panel stays read-only in R3F, seated in a real work niche.
cube('SimulationNicheBack',(.72,1.50,-1.81),(1.42,1.26,.07),m['metal'],architecture,.045)
cube('SimulationPanelBezel',(.72,1.76,-1.75),(1.28,.77,.07),m['shell'],architecture,.04)
cube('SimulationScreenGround',(.72,1.76,-1.707),(1.18,.67,.012),m['screen'],architecture,.015)
for x in (.07,1.37):tube('SimulationReveal',[(x,.95,-1.73),(x,2.12,-1.73)],.005,m['cyan'],architecture)
cube('SimulationConsole',(.72,.92,-1.61),(1.40,.08,.30),m['shell'],architecture,.035)
plant('LabLivingCorner',1.82,.32,m,architecture,.44)
# Human review: actual scientific equipment, open volume and glassware.
from frontend_completion_refinement import rounded_slab,rounded_panel,science_materials,flask,micro_drawers
science_materials(m);m['labblue']=mat('CompletionStatic_LabBlueCeramic','#56899c',.53)
chamber=zone('TestChamber');glassware=zone('ScientificGlassware');benches=zone('ScientificWorkSurfaces')
# Replace the small rectangular scanner housing; retain its independent optical/sample pivots.
for obj in list(bpy.context.scene.objects):
    ancestor=obj.parent;moving=False;inside=False
    while ancestor:
        if ancestor.get('completionPivot'):moving=True
        if ancestor==scanner:inside=True
        ancestor=ancestor.parent
    if inside and not moving and obj.type=='MESH':bpy.data.objects.remove(obj,do_unlink=True)
for pivot in (optics,support):pivot.location.x-=.52;pivot.location.y+=.66
for obj in list(bpy.context.scene.objects):
    if obj.name.startswith('ScannerPowerFeed'):bpy.data.objects.remove(obj,do_unlink=True)
storage.location.x=-.82
architecture.location.y=.35
# A sealed scientific test capsule; no energy flow or global Nucleus likeness.
cx=-1.14;cz=-1.50
cylinder('TestChamberIsolation',(cx,.465,cz),.68,.17,m['metal'],chamber,vertices=64)
cylinder('TestChamberCeramicBase',(cx,.59,cz),.64,.13,m['shell'],chamber,vertices=64)
torus('TestChamberLowerLight',(cx,.67,cz),.577,.008,m['cyan'],chamber)
cylinder('TestChamberCap',(cx,2.30,cz),.655,.16,m['shell'],chamber,vertices=64)
cylinder('ChamberMachinedCrown',(cx,2.405,cz),.60,.06,m['trim'],chamber,vertices=64)
torus('ChamberUpperTaskLight',(cx,2.212,cz),.574,.008,m['cyan'],chamber)
for angle in (-1.10,1.10,math.pi):
    x=cx+math.sin(angle)*.59;z=cz+math.cos(angle)*.59
    rounded_slab('ChamberStructuralPost',(x,1.45,z),(.105,1.53,.13),.045,m['shell'],chamber)
    tube('ChamberPostSeal',[(x, .71,z-.045),(x,2.18,z-.045)],.008,m['dark'],chamber)
glass=lathe('ScientificPressureGlass',[(.71,.566),(2.215,.566)],m['labglass'],chamber,64);glass.location=(cx,-cz,0)
# Substantial capsule-ended counter and connected reagent preparation surface.
rounded_slab('ResearchCurvedTop',(1.60,1.008,-.49),(.98,.074,1.48),.20,m['shell'],benches)
rounded_slab('RearAnalysisCounter',(1.15,1.045,-2.02),(2.28,.085,.69),.22,m['shell'],benches)
for x in (.37,1.93):
    rounded_slab('SterileBenchCabinet',(x,.72,-2.02),(.48,.65,.55),.14,m['shell'],benches)
    micro_drawers('SterileBenchDrawer',x,.51,-1.724,.40,m,benches,m['labblue'])
rounded_slab('ReagentTray',(1.10,1.105,-1.99),(1.78,.035,.45),.13,m['labblue'],glassware)
for i in range(5):
    flask('ErlenmeyerFlask',.49+i*.27,1.127,-1.95,m,glassware,colour=('bluefluid','tealfluid','amberfluid')[i%3])
for i in range(3):flask('GraduatedBeaker',.62+i*.36,1.127,-2.15,m,glassware,'beaker',('tealfluid','bluefluid','amberfluid')[i])
# Physical double-row tube rack with real clear rounded-bottom tubes.
rounded_slab('TestTubeRackBase',(1.75,1.045,-.03),(.43,.026,.32),.065,m['metal'],glassware)
for z in (-.14,.045):
    cube('TestTubeRackRail',(1.75,1.145,z),(.43,.025,.055),m['trim'],glassware,.014)
    for i in range(5):flask('GlassTestTube',1.58+i*.083,1.069,z,m,glassware,'tube',('bluefluid','tealfluid','amberfluid')[i%3])
# Rear service wall is rounded and split by illumination/storage, not a plain panel.
rounded_panel('LabArchitecturalBack',(0,1.64,-2.63),(3.90,2.30,.18),.30,m['shell'],benches)
for x in (-1.94,1.94):tube('SterileWallCove',[(x,.52,-2.514),(x,2.76,-2.514)],.009,m['cyan'],benches)
plant('LabOrganicEntryLeft',-2.50,.32,m,benches,.66)
plant('LabOrganicEntryRight',2.51,.83,m,benches,.58)
from frontend_completion_reference import finish_reference
finish_reference('lab',m)
export('lab',version(),batch_opaque=True,cross_zone_materials=[m[r].name for r in ('shell','dark','metal','trim')])

