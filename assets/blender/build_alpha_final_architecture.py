"""Alpha final architecture: versioned, metre-based, Blender -> GLB.
Historic source files/assets are read-only. No Core entity or new destination.
Run Blender --background --python this_file; no GPU bake/browser required.
"""
import sys
sys.dont_write_bytecode=True
import ast,pathlib,json,math,shutil,bpy
from mathutils import Matrix,Vector
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_alpha_finish.py'
tree=ast.parse(source.read_text(encoding='utf-8-sig'));library=[]
for node in tree.body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='reset':break
    library.append(node)
scope={'__file__':str(source),'__name__':'alpha_final_architecture_helpers'}
exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),scope)
api=scope['api'];stage=ROOT/'review/alpha-final/staging-architecture';stage.mkdir(parents=True,exist_ok=True)
api.update(OUT=stage,SRC=stage);api['META'].clear()
globals().update({k:scope[k] for k in ('empty','mat','cube','tube','torus','cylinder','lathe','smooth','finish','kit','curved_bench','plant')})
def reset():
    scope['reset']();bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=False,do_recursive=True)
def palette():
    m={'stone':mat('AlphaFinalFloorPorcelain','#d0d1c5',.39,.018),
       'inner':mat('AlphaFinalSocialTerrazzo','#b8c0b9',.49,.01),
       'walk':mat('AlphaFinalCirculationCeramic','#688592',.49,.035),
       'field':mat('AlphaFinalFloorField','#b4c3c6',.43,.025),
       'deck':mat('AlphaFinalTechnicalTread','#516975',.59,.15),
       'shell':mat('AlphaFinalSatinShell','#c4d1d4',.39,.01),
       'metal':mat('AlphaFinalAnodizedMetal','#536c7b',.41,.77),
       'trim':mat('AlphaFinalMachinedMetal','#a4b9c3',.30,.84),
       'dark':mat('AlphaFinalGraphite','#172e3b',.77,.12),
       'led':mat('AlphaFinishFinalCyan','#1caeea',.42,0,1.8),
       'warm':mat('AlphaFinishFinalWarm','#e0bf93',.48,0,.9),
       'seat':mat('AlphaFinalFabric','#405766',.91,0),
       'wood':mat('AlphaFinalTimber','#967452',.62,0),
       'glass':mat('HabitatGlassAlphaFinal','#aac4cf',.15,0,0,.04),
       'screen':mat('AlphaFinalOpticalDisplay','#092430',.30,.02,.15)}
    for key,prefix,strength in [('stone','porcelain',.16),('field','porcelain',.18),('walk','porcelain',.12),('metal','brushed',.17),('seat','fabric',.38)]:
        file=ROOT/'assets/textures'/(prefix+'-normal.png')
        if not file.exists():continue
        material=m[key];p=material.node_tree.nodes.get('Principled BSDF')
        tex=material.node_tree.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(file),check_existing=True);tex.image.pack();tex.image.colorspace_settings.name='Non-Color'
        normal=material.node_tree.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=strength
        material.node_tree.links.new(tex.outputs['Color'],normal.inputs['Color']);material.node_tree.links.new(normal.outputs['Normal'],p.inputs['Normal'])
    return m

ANGLES=[math.atan2(x,z) for x,z in [(-8.1,-6.25),(8.1,-6.25),(-9.65,3.4),(0,10.2),(9.65,3.4)]]
RADIUS=11.15;ACCESS=[.72,2.42,3.86,5.56]
anchors={f'alpha-{i}':[math.sin(a)*RADIUS,0,math.cos(a)*RADIUS] for i,a in enumerate(ANGLES)}
layout={'radiusMetres':RADIUS,'source':'render-only projection; original Core positions unchanged','slots':anchors,'routes':[],
        'connections':[{'angle':a,'radius':16.9,'doorRadius':16.9+6.06*.62,'galleryInner':22.35,'galleryOuter':24.8} for a in ACCESS]}

def path(root,m,name,a,start,end,width=1.92):
    middle=(start+end)/2;g=empty(name,root,(math.sin(a)*middle,0,math.cos(a)*middle));g.rotation_euler.z=a
    g['start_radius']=start;g['end_radius']=end;g['angle_rad']=a;g['width_m']=width
    cube('Flush path gasket',(0,.049,0),(width+.14,.034,end-start),m['dark'],g,.009)
    cube('Blue ceramic walkable tread',(0,.073,0),(width,.014,end-start-.035),m['walk'],g,.006)
    for sign in (-1,1):
        cube('Machined route reveal',(sign*(width/2+.021),.072,0),(.031,.024,end-start),m['trim'],g,.003)
        cube('Inset route optical ribbon',(sign*(width/2-.03),.084,0),(.018,.005,end-start-.09),m['led'],g,0)
    for j in range(int((end-start)/1.25)):
        cube('Slip-safe expansion joint',(0,.083,-(end-start)/2+.62+j*1.25),(width-.15,.002,.014),m['dark'],g,0)
    return g

# A continuous floor beneath the existing five Rooms, with stronger role contrast.
reset();m=palette();root=empty('Alpha Final Plaza');root['visualOnly']=True;root['radius_m']=18.04;root['room_radius_m']=RADIUS
cylinder('Continuous dark habitat substrate',(0,-.081,0),18.04,.15,m['dark'],root,vertices=160)
bands=[(0,3.28,'stone',24),(3.31,5.18,'inner',28),(5.22,7.53,'walk',40),(7.57,14.27,'field',48),(14.31,16.67,'deck',48),(16.71,18.035,'field',48)]
for index,(r0,r1,role,count) in enumerate(bands):
    for j in range(count):
        a=j*math.tau/count
        kit.annulus('Role separated habitat deck '+str(index),r0,r1,.041,a+.0008,a+math.tau/count-.0008,m[role],root,5)
for r in (3.295,5.20,7.55,14.29,16.69,18.02):
    kit.annulus('Recessed floor expansion gasket',r-.025,r+.025,.043,0,math.tau,m['dark'],root,160)
    kit.inset_arc('Machined material transition',r+.031,.049,0,math.tau,m['trim'],.009,root)
for r in (5.16,7.50,16.72):
    for j in range(16):
        kit.inset_arc('Recessed circulation guidance',r,.052,j*math.tau/16+.025,(j+1)*math.tau/16-.025,m['warm'] if r==5.16 else m['led'],.014,root)
for i,a in enumerate(ANGLES):
    start=3.28;end=RADIUS-3.07
    path(root,m,'Room inward route '+str(i),a,start,end)
    path(root,m,'Room outward route '+str(i),a,RADIUS+3.06,16.73,1.80)
    layout['routes'].append({'slotId':f'alpha-{i}','angle':a,'inward':[start,end],'outward':[RADIUS+3.06,16.73],'width':1.92})
    for side,r in [('inner',end),('outer',RADIUS+3.06)]:
        g=empty('Room threshold '+str(i)+' '+side,root,(math.sin(a)*r,0,math.cos(a)*r));g.rotation_euler.z=a
        for j in (-1,0,1):cube('Room precise threshold fin',(0,.090,j*.105),(1.78,.008,.018),m['trim'],g,.002)
for i,a in enumerate(ACCESS):path(root,m,'Airlock forecourt '+str(i),a,14.29,17.45,2.96)

# Three shorter seating groups between paths, rather than four long concentric walls.
bench_angles=[.60,3.14,5.68]
for i,a in enumerate(bench_angles):
    g=empty('Finished social bench '+str(i),root);g['angle']=a
    start,end=a-.225,a+.225
    kit.kit.band('Rounded seating ceramic plinth',4.72,.077,.39,start,end,m['shell'],g,.44,24)
    kit.annulus('Warm curved seating surface',4.43,4.94,.459,start+.01,end-.01,m['wood'],g,24)
    kit.kit.band('Fabric crescent backrest',4.95,.48,.86,start+.015,end-.015,m['seat'],g,.072,24)
    kit.kit.band('Ceramic curved seat frame',5.0,.39,.90,start,end,m['shell'],g,.07,24)
    kit.inset_arc('Bench warm courtesy light',4.44,.19,start+.02,end-.02,m['warm'],.010,g)
    for aa in (start,end):
        tube('Brushed seating arm',[(math.sin(aa)*r,y,math.cos(aa)*r) for r,y in ((4.50,.48),(4.50,.65),(4.68,.67),(4.90,.61))],.017,m['trim'],g)
    for aa in (a-.12,a+.12):
        tube('Physical seat foot',[(math.sin(aa)*4.74,.041,math.cos(aa)*4.74),(math.sin(aa)*4.74,.36,math.cos(aa)*4.74)],.032,m['metal'],g)
layout['benchAngles']=bench_angles
finish('alpha-final-plaza')

# Pressure access: chamfered shoulders and broad satin panels, not a generic tube.
reset();m=palette();root=empty('Alpha Final Modular Access');root['visualOnly']=True;root['far_leaf_anchor_m']=6.06;root['runtime_z_scale']=.62
profile=[(-2.02,.04),(-2.02,2.32),(-1.94,2.64),(-1.69,2.93),(-1.32,3.08),(1.32,3.08),(1.69,2.93),(1.94,2.64),(2.02,2.32),(2.02,.04)]
def extrude_skin(name,z0,z1,section,material,parent):
    verts=[(x,y,z) for z in (z0,z1) for x,y in section];n=len(section)
    obj=kit.flat_mesh(name,verts,[(i,i+1,i+1+n,i+n) for i in range(n-1)],material,parent)
    mod=obj.modifiers.new('Pressure skin thickness','SOLIDIFY');mod.thickness=.032;bpy.context.view_layer.objects.active=obj;bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj
cube('Access structural sill',(0,-.184,3.06),(4.20,.32,6.46),m['metal'],root,.045)
cube('Access continuous blue tread',(0,-.020,3.06),(3.15,.020,6.45),m['walk'],root,.009)
for j in range(4):
    z=.25+j*1.47
    extrude_skin('Satin pressure envelope panel '+str(j),z,z+1.455,profile,m['shell'] if j%2==0 else m['field'],root)
    # Fine service lines set into top panels, no protruding roof blocks.
    cube('Access flush dorsal maintenance inset',(0,3.096,z+.72),(.90,.010,.67),m['dark'],root,.002)
    cube('Access narrow dorsal trace',(0,3.103,z+.72),(.62,.005,.014),m['trim'],root,0)
inner=[(x*.974,max(.045,y-.036),0) for x,y in profile]
for z in (.23,1.72,3.21,4.70,6.13):
    tube('Machined chamfered pressure arch',[(x,y,z) for x,y,_ in inner],.031,m['trim'],root)
    if z in (.23,6.13):tube('Airlock precise warm reveal',[(x*.988,y-.018,z-.020) for x,y,_ in inner],.008,m['warm'],root)
for sign in (-1,1):
    cube('Interior graphite kickguard',(sign*1.948,.38,3.10),(.035,.53,5.87),m['dark'],root,.009)
    cube('Interior integrated cove',(sign*1.906,2.54,3.10),(.014,.015,5.88),m['warm'],root,0)
    cube('Inset access floor optical guide',(sign*1.47,-.006,3.07),(.018,.007,6.16),m['led'],root,0)
    for z in (.93,2.40,3.87,5.34):
        cube('Access real service inset',(sign*2.047,.87,z),(.016,.22,.62),m['dark'],root,.004)
        cube('Access embedded service status',(sign*2.058,.87,z-.18),(.009,.060,.040),m['led'],root,.002)
for z in (.18,6.06):
    for sign in (-1,1):
        cube('Airlock rounded pressure jamb',(sign*1.67,1.40,z),(.30,2.84,.21),m['shell'],root,.055)
        cube('Sliding leaf receiving channel',(sign*1.91,1.42,z+.07),(.17,2.89,.10),m['dark'],root,.018)
    cube('Sculpted airlock header',(0,2.91,z),(3.50,.14,.22),m['trim'],root,.035)
    cube('Doorway status strip',(0,2.934,z-.119),(1.30,.012,.005),m['led'],root,0)
finish('alpha-final-access')

# An external circulation gallery connects the existing four access modules.
# It is architecture only, not a new Room or functional route.
reset();m=palette();root=empty('Alpha Final Orbital Hull');root['visualOnly']=True;root['pressure_dome_radius_m']=18.1;root['outer_gallery_radius_m']=24.8
lathe('Integrated main deck load structure',[(-1.43,14.06),(-1.35,16.95),(-1.07,17.72),(-.27,18.08),(-.08,18.065),(-.08,17.82),(-.30,17.56),(-1.04,17.25),(-1.18,14.06)],m['metal'],root,160)
lathe('Main hull satin crown shoulder',[(-.45,18.071),(-.31,18.102),(-.19,18.084),(-.18,17.97)],m['shell'],root,160)
kit.kit.band('Recessed main hull structural belt',18.065,-.95,-.60,0,math.tau,m['dark'],root,.025,160)
for i in range(32):
    a=i*math.tau/32
    kit.inset_arc('Main hull functional cove',18.12,-.30,a+.025,a+math.tau/32-.025,m['led'],.010,root)
    g=empty('Hull radiator service cassette '+str(i),root);g.rotation_euler.z=a
    for j in range(3):cube('Recessed radiator louvre',(0,-.875+j*.095,18.078),(2.6,.025,.020),m['trim'],g,0)
kit.annulus('Pressure socket sill',17.89,18.14,.018,0,math.tau,m['trim'],root,160)
lathe('Gallery load bearing orbital ring',[(-.88,22.31),(-.92,24.22),(-.73,24.81),(-.17,24.83),(-.09,24.73),(-.09,22.33),(-.28,22.23),(-.78,22.26)],m['metal'],root,192)
kit.kit.band('Gallery recessed graphite belt',24.84,-.68,-.39,0,math.tau,m['dark'],root,.025,192)
for i in range(64):
    a=i*math.tau/64
    kit.annulus('Continuous gallery modular deck',22.35,24.78,.007,a+.0005,a+math.tau/64-.0005,m['field'] if i%4 else m['deck'],root,4)
    if i%2==0:kit.inset_arc('Gallery courtesy cove',24.64,.025,a+.017,a+math.tau/64-.017,m['warm'],.012,root)
for r in (22.36,24.73):kit.inset_arc('Gallery inset circulation ribbon',r,.020,0,math.tau,m['led'],.012,root)
kit.kit.band('Outer gallery pressure glazing',24.77,.85,2.99,0,math.tau,m['glass'],root,0,192)
kit.kit.band('Outer gallery architectural base',24.79,.09,.84,0,math.tau,m['shell'],root,.045,192)
for r in (22.36,24.78):
    torus('Gallery machined roof perimeter',(0,3.11,0),r,.034,m['trim'],root)
    kit.inset_arc('Gallery roof functional reveal',r-.045,3.07,0,math.tau,m['warm'],.010,root)
kit.annulus('Gallery continuous glass canopy',22.35,24.78,3.10,0,math.tau,m['glass'],root,192)
for i in range(24):
    a=i*math.tau/24;g=empty('Gallery integrated structural bay '+str(i),root);g.rotation_euler.z=a
    cube('Pressure gallery slender outer spine',(0,1.55,24.77),(.075,3.02,.105),m['trim'],g,.015)
    cube('Pressure gallery roof tie',(0,3.113,23.56),(.075,.082,2.44),m['metal'],g,.018)

openings=sorted([(a-.102,a+.102) for a in ACCESS]);cursor=0
for lo,hi in openings+[(math.tau,math.tau)]:
    if lo>cursor:
        kit.kit.band('Gallery inner pressure glazing',22.34,.84,2.98,cursor,lo,m['glass'],root,0,max(6,int((lo-cursor)*22)))
        kit.kit.band('Gallery inner opaque sill',22.34,.09,.84,cursor,lo,m['shell'],root,.04,max(6,int((lo-cursor)*22)))
    cursor=hi
for i,a in enumerate(ACCESS):
    g=empty('Existing access gallery continuation '+str(i),root,(math.sin(a)*20.52,0,math.cos(a)*20.52));g.rotation_euler.z=a;g['angle']=a;g['gallery_threshold_radius']=22.35
    cube('Access gallery structural bridge',(0,-.28,.67),(4.14,.52,5.18),m['metal'],g,.06)
    cube('Access gallery continuous floor',(0,-.016,1.05),(3.17,.026,3.00),m['walk'],g,.011)
    extrude_skin('Access tapered continuation envelope',-.15,1.99,profile,m['shell'],g)
    # Exterior supports blend the connection into the ring; no sealed box return.
    for sign in (-1,1):
        cube('Continuation floor guidance',(sign*1.47,.003,1.05),(.021,.007,2.92),m['led'],g,0)
        cube('Continuation structural foot',(sign*2.04,-.31,.93),(.20,.49,2.05),m['trim'],g,.018)
        cube('Continuation warm cove',(sign*1.907,2.54,.91),(.014,.012,2.07),m['warm'],g,0)
    tube('Gallery opening compression seam',[(x,y,1.91) for x,y in profile],.025,m['trim'],g)
finish('alpha-final-orbital-hull')

# Glazing seams follow the approved18.1m ellipsoid; no extra full arches/cage.
def glazing_joints(name,start,end,bays,rear):
    reset();m=palette();root=empty('Alpha Final Pressure Joints');root['visualOnly']=True;root['boundary_radius_m']=18.1;root['rear']=rear
    top=math.acos(1.8/18.1)
    for t in (.34,.762,1.105):
        r=18.1*math.cos(t);y=.05+10.85*math.sin(t)
        for j in range(bays):
            a0=start+(end-start)*j/bays+.005;a1=start+(end-start)*(j+1)/bays-.005
            kit.inset_arc('Pressure glazing edge spacer',r+.011,y+.002,a0,a1,m['dark'],.015,root)
            kit.inset_arc('Fine pressure glazing metal cap',r+.018,y+.009,a0,a1,m['trim'],.009,root)
    for i in range(bays+1):
        a=start+(end-start)*i/bays
        g=empty('Pressure dome integrated saddle '+str(i),root,(math.sin(a)*18.07,0,math.cos(a)*18.07));g.rotation_euler.z=a
        cube('Sculpted dome footing',(0,.17,0),(.38,.34,.45),m['shell'],g,.044)
        cube('Dome isolation gasket',(0,.051,0),(.42,.035,.49),m['dark'],g,.008)
        cube('Dome inset technical plate',(0,.212,-.234),(.24,.14,.016),m['trim'],g,.009)
        cube('Dome footing locator',(0,.13,-.244),(.13,.012,.006),m['warm'],g,.002)
        for t in (.34,.762,1.105):
            r=18.1*math.cos(t);y=.05+10.85*math.sin(t)
            gg=empty('Glazing interface saddle',root,(math.sin(a)*r,y,math.cos(a)*r));gg.rotation_euler.z=a
            cube('Glazing clamped interface',(0,.016,0),(.22,.065,.14),m['trim'],gg,.008)
    if rear:
        torus('Pressure crown detailed compression',(0,.05+10.85*math.sin(top)+.018,0),1.815,.035,m['trim'],root)
        for i in range(12):
            a=i*math.tau/12;g=empty('Pressure crown fastener '+str(i),root);g.rotation_euler.z=a
            cube('Crown locking tab',(0,.05+10.85*math.sin(top)+.049,1.81),(.085,.017,.12),m['metal'],g,.006)
    finish(name)
glazing_joints('alpha-final-pressure-joints-rear',math.pi/2,math.pi*1.5,4,True)
glazing_joints('alpha-final-pressure-joints-front',-math.pi/2,math.pi/2,3,False)

# Two open orbital sculptures and two small environmental modules, not garden fill.
reset();m=palette();root=empty('Alpha Final Technological Plaza Props');root['visualOnly']=True
for i,(a,r) in enumerate(((2.76,5.05),(4.43,5.0))):
    g=empty('Orbital environmental sculpture '+str(i),root,(math.sin(a)*r,.043,math.cos(a)*r));g.rotation_euler.z=a
    lathe('Sculpture low mineral foot',[(0,.24),(.04,.30),(.11,.30),(.16,.24)],m['shell'],g,40)
    cube('Sculpture technical support',(0,.46,0),(.060,.69,.073),m['trim'],g,.011)
    ring=torus('Orbital habitat sculpture',(0,.94,0),.37,.024,m['metal'],g,vertical=True);ring.rotation_euler.y=.30
    ring=torus('Inner brushed orbital ellipse',(0,.94,0),.29,.014,m['trim'],g,vertical=True);ring.rotation_euler.y=-.40
    cylinder('Environmental energy optic',(0,.95,0),.06,.14,m['screen'],g,vertices=24)
    torus('Environmental soft status trace',(0,.98,0),.064,.007,m['led'],g)
for i,a in enumerate((1.99,3.56)):
    g=empty('Existing floor environmental utility '+str(i),root,(math.sin(a)*5.05,.043,math.cos(a)*5.05));g.rotation_euler.z=a
    cube('Environmental satin low utility',(0,.16,0),(.72,.32,.43),m['shell'],g,.072)
    cube('Environmental graphite filter inset',(0,.328,0),(.52,.014,.27),m['dark'],g,.022)
    for j in range(6):cube('Environmental filtration fin',(-.22+j*.088,.340,0),(.022,.009,.21),m['trim'],g,0)
    cube('Environmental slanted readout',(0,.25,.229),(.35,.078,.013),m['screen'],g,.009)
    cube('Environmental warm locator',(.23,.25,.238),(.012,.072,.005),m['warm'],g,0)
finish('alpha-final-plaza-technology')

for entry in api['META']:entry['reference']='review/alpha-final/approved-target.png'
(stage/'architecture-metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8')
(stage/'layout-anchors.json').write_text(json.dumps(layout,indent=2),encoding='utf-8')
for entry in api['META']:
    for ext,destination in [('glb',ROOT/'public/assets/arcadia'),('blend',ROOT/'assets/blender')]:shutil.copy2(stage/(entry['asset']+'.'+ext),destination/(entry['asset']+'.'+ext))
print('ALPHA_FINAL_ARCHITECTURE',{'assets':api['META'],'anchors':anchors},flush=True)
