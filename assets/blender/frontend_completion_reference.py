"""Reference-led surface/furniture finish for the four existing Rooms only.
Preserves all moving pivots and operating clearances. No Core entities.
"""
import math,bpy
from frontend_completion_common import *
from frontend_completion_refinement import rounded_slab,rounded_panel,flask

def wall_track(name,y,z,width,m,parent,led):
    rounded_slab(name+'Canopy',(0,y,z),(width,.105,.35),.15,m['shell'],parent)
    tube(name+'TaskLight',[(-width/2+.13,y-.065,z+.07),(width/2-.13,y-.065,z+.07)],.009,led,parent)
    # Actual downlight recesses along the workstations; not extra runtime lights.
    for x in (-width*.35,0,width*.35):
        cylinder(name+'Recess',(x,y-.058,z),.058,.012,m['dark'],parent,vertices=24)
        cylinder(name+'Diffuser',(x,y-.066,z),.046,.009,led,parent,vertices=24)

def drawer_box(name,x,y,z,w,h,d,m,parent):
    rounded_panel(name,(x,y,z),(w,h,d),.10,m['shell'],parent)
    rounded_panel(name+'Front',(x,y,z+d/2+.006),(w-.04,h-.05,.018),.07,m['clay'],parent)
    tube(name+'Grip',[(x-w*.2,y+h*.26,z+d/2+.025),(x+w*.2,y+h*.26,z+d/2+.025)],.010,m['trim'],parent)

def atelier(m):
    finish=zone('AtelierReferenceFinish');wall_track('ArtistTaskValance',2.76,-2.03,4.64,m,finish,m['warm'])
    # Coherent base cabinetry, thin real seams and rolling tool storage.
    for x in (-2.16,2.16):
        drawer_box('ArtistSupplyBase',x,.65,-1.64,.64,.46,.32,m,finish)
        for i in range(3):
            tube('RollCanvas',[(x-.18+i*.16,.93,-1.55),(x-.18+i*.16,1.20,-1.55)],.039,m['canvas'],finish)
            torus('RollCanvasTie',(x-.18+i*.16,1.075,-1.55),.04,.003,m['bluepaint'],finish)
    # Portrait study on retained plinth: ears, sculpted hair and a draped shoulder.
    for side in (-1,1):
        sphere('SculpturalEar',(-.62+side*.084,1.11,-1.10),(.018,.030,.015),m['clay'],finish,segments=18,rings=12)
        tube('BustDrape',[(-.62+side*.15,.82,-1.02),(-.62+side*.094,.89,-1.045),(-.62+side*.043,.94,-1.049)],.005,m['canvas'],finish)
    for i in range(10):
        a=i*2.399
        sphere('SculpturalHairLock',(-.62+.078*math.cos(a),1.171+(i%3)*.013,-1.10+.069*math.sin(a)),(.033,.030,.028),m['clay'],finish,segments=14,rings=8)
    # Under-table drawers and sample folios sit inside the existing preparation bay.
    drawer_box('ModelMaterialDrawer',1.55,.65,-.72,.77,.23,.42,m,finish)
    rounded_slab('PreparedFolioStack',(1.64,1.057,.03),(.26,.035,.32),.024,m['canvas'],finish)
    for z in (-.10,-.03,.04):tube('ModelFineRuler',[(1.12,1.064,z),(1.40,1.064,z)],.006,m['trim'],finish)
    # Fine roof/façade lines make the architectural studies legible as maquettes.
    for i,(x,h) in enumerate([(1.26,.12),(1.42,.26),(1.53,.17)]):
        cube('MaquetteRoof',(x,1.031+h,-.54),(.098,.012,.172),m['wood'],finish,.006)
        for k in range(3):cube('MaquetteWindow',(x,1.055+k*.048,-.454),(.046,.021,.002),m['bluepaint'],finish,.002)
    # Broad pencil tray and charcoal studies, not a second wall full of duplicates.
    rounded_slab('ReferenceCharcoalTray',(.32,.963,-1.50),(.30,.018,.17),.02,m['dark'],finish)
    for i in range(5):tube('CharcoalStick',[(.22+i*.043,.983,-1.53),(.22+i*.043,.983,-1.42)],.005,m['canvas'] if i==4 else m['dark'],finish)

def lab(m):
    finish=zone('LabReferenceFinish');wall_track('ScientificServiceValance',2.80,-2.42,4.43,m,finish,m['cyan'])
    # Finish the actual scientific test chamber with machined isolation hardware.
    cx=-1.14;cz=-1.50
    torus('ChamberCapIsolation',(cx,2.35,cz),.652,.012,m['metal'],finish)
    torus('ChamberBaseSeal',(cx,.604,cz),.644,.006,m['dark'],finish)
    for i in range(12):
        a=i*2*math.pi/12
        cylinder('ChamberCaptiveFastener',(cx+math.sin(a)*.59,2.443,cz+math.cos(a)*.59),.014,.014,m['dark'],finish,vertices=12)
    # Rear-left reagent bay follows the shell, out of the retained scanner route.
    x=-2.54;z=-1.14
    rounded_panel('SterileReagentCabinet',(x,1.56,z),(.48,2.16,.40),.16,m['shell'],finish)
    rounded_panel('ReagentCabinetRecess',(x,1.65,z+.205),(.38,1.63,.022),.12,m['labblue'],finish)
    for row in range(4):
        yy=.99+row*.33
        rounded_slab('ReagentShelf',(x,yy,z+.28),(.39,.032,.30),.07,m['shell'],finish)
        tube('ReagentShelfCove',[(x-.16,yy+.015,z+.167),(x+.16,yy+.015,z+.167)],.004,m['cyan'],finish)
        for j in range(3):
            xx=x-.13+j*.13
            flask('StockReagentBottle',xx,yy+.019,z+.275,m,finish,'beaker',('bluefluid','tealfluid','amberfluid')[j])
            cylinder('StockBottleClosure',(xx,yy+.218,z+.275),.038,.018,m['shell'],finish,vertices=20)
    drawer_box('SterileSupplyDrawer',x,.68,z+.06,.43,.23,.38,m,finish)
    # Bench measurement instrument has an optical barrel, stage controls and cable.
    for side in (-1,1):
        sphere('MicroscopeFocusDial',(1.32+side*.045,1.17,-.62),(.023,.024,.026),m['dark'],finish,segments=16,rings=10)
    tube('MicroscopeBinocular',[ (1.43,1.40,-.69),(1.46,1.43,-.74)],.018,m['metal'],finish)
    sphere('MicroscopeEyepiece',(1.46,1.43,-.745),(.023,.023,.020),m['dark'],finish,segments=16,rings=10)
    # Real pipettes and specimen dishes complete the preparation station.
    for i in range(3):
        tube('BenchPipette',[(1.30+i*.095,1.15,-.22),(1.30+i*.095,1.38,-.22)],.009,m['shell'],finish)
        cylinder('PipetteButton',(1.30+i*.095,1.385,-.22),.014,.019,m['labblue'],finish,vertices=16)
    for x in (.60,.87):
        cylinder('SpecimenDish',(x,1.147,-1.76),.065,.023,m['labglass'],finish,vertices=32)
        torus('SpecimenDishRim',(x,1.16,-1.76),.066,.002,m['trim'],finish)

def academy(m):
    finish=zone('AcademyReferenceFinish');wall_track('TrainingTaskValance',2.87,-2.24,4.32,m,finish,m['redcove'])
    # Weight silhouettes: hexagonal physical plates with captive handles and red hubs.
    for obj in list(bpy.context.scene.objects):
        if obj.name.startswith('PhysicalFreeWeight'):bpy.data.objects.remove(obj,do_unlink=True)
    for row in range(2):
        yy=.75+row*.36
        for i in range(6):
            x=-.91+i*.38
            for dx in (-.11,.11):
                weight=cylinder('HexFreeWeight',(x+dx,yy+.12,-2.09),.087,.060,m['dark'],finish,vertices=6);weight.rotation_euler.y=math.pi/2
                hub=cylinder('HexWeightHub',(x+dx+(.031 if dx>0 else -.031),yy+.12,-2.09),.027,.004,m['redtrim'],finish,vertices=20);hub.rotation_euler.y=math.pi/2
    # Measured bench height/back angle and rounded pads; preserve aisle footprint.
    for i in range(3):
        rounded_slab('FoldedTrainingMat',(.75,1.42+i*.052,-2.10),(.40,.045,.25),.040,m['clay'],finish)
    for x in (-.72,-.34):
        cylinder('HydrationCanister',(x,1.17,-2.05),.044,.22,m['redtrim'],finish,vertices=24)
        cylinder('CanisterGrip',(x,1.282,-2.05),.027,.018,m['dark'],finish,vertices=24)
    # Contoured suspended bag with a visible angled steel chain, collar and seam.
    pivot=bpy.data.objects['TrainingPendulum']
    for side in (-1,1):tube('BagChain',[(side*.13,-.97,0),(side*.045,-.08,0)],.008,m['trim'],pivot)
    tube('BagStitchedSeam',[(0,-1.68,.207),(0,-1.08,.207)],.003,m['redtrim'],pivot)
    # Calibration apparatus keeps its Agent/Red Team character, without human dummy.
    for i in range(3):cube('TrainingGripCalibration',(-1.86,.86+i*.045,-.250),(.13,.006,.007),m['redtrim'],finish,.002)

def workshop(m):
    finish=zone('WorkshopReferenceFinish');wall_track('WorkshopServiceValance',2.79,-2.30,4.32,m,finish,m['accent'])
    # Existing repair bed becomes a machined workcell, not a pedestal.
    for x in (-1.78,-1.58):
        for z in (-.73,-.51,-.29,-.07,.15):
            cylinder('WorkcellLocatingHole',(x,.719,z),.013,.006,m['dark'],finish,vertices=12)
    for yy in (.29,.36,.43):tube('BedVent',[( -1.73,yy,.489),(-1.42,yy,.489)],.005,m['dark'],finish)
    # Unoccupied left technical bay: one integrated supply column with captive bins.
    x=-2.51;z=-1.15
    rounded_panel('RepairPartsCabinet',(x,1.50,z),(.51,2.0,.41),.15,m['metal'],finish)
    for row in range(4):
        yy=.80+row*.37
        rounded_slab('RepairPartsShelf',(x,yy,z+.26),(.44,.035,.34),.07,m['shell'],finish)
        for j in range(2):
            xx=x-.12+j*.24
            rounded_panel('CaptiveComponentBin',(xx,yy+.105,z+.28),(.21,.17,.26),.035,m['dark'],finish)
            rounded_panel('ComponentBinIndex',(xx,yy+.10,z+.416),(.12,.045,.006),.006,m['amberpanel'],finish)
    # Visible printer nozzle/bed and service material, retaining the existing carriage.
    cylinder('PrinterNozzle',(1.63,1.353,-1.14),.015,.050,m['trim'],finish,vertices=20)
    torus('PrintBedMachinedRim',(1.63,1.079,-1.02),.18,.004,m['accent'],finish)
    rounded_slab('RepairESDSurface',(-1.68,.723,-.32),(.26,.011,.72),.025,m['dark'],finish)
    for i in range(3):
        cylinder('StoredRepairBattery',(.65+i*.21,1.075,-2.13),.061,.10,m['amberpanel'],finish,vertices=24)
        cylinder('BatteryContact',(.65+i*.21,1.128,-2.13),.023,.008,m['trim'],finish,vertices=16)

def finish_reference(room,m):
    {'atelier':atelier,'lab':lab,'academy':academy,'workshop':workshop}[room](m)
