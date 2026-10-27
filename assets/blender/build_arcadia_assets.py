"""Arcádia v0.2 visual assets. Run with Blender --background --python this_file.
Metres, Z up in Blender; glTF export converts to Y up. Front = Blender -Y.
No generated images, network, fonts, or external asset libraries.
"""
import bpy, math, json, pathlib, random, sys
from mathutils import Matrix, Vector

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/assets/arcadia'
SRC = ROOT / 'assets/blender'
OUT.mkdir(parents=True, exist_ok=True)
META = []

def reset():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for material in list(bpy.data.materials):
        if material.users == 0: bpy.data.materials.remove(material)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1
    scene.render.fps = 24
    scene.frame_start, scene.frame_end = 1, 49

def mat(name, hexvalue, rough=.3, metal=0, emission=0, alpha=1):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*[int(hexvalue[i:i+2],16)/255 for i in (1,3,5)],alpha)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    # UI/reference hex swatches are sRGB; Principled inputs are linear.
    rgb = tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in m.diffuse_color[:3])
    p.inputs['Base Color'].default_value = (*rgb, alpha)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Emission Color'].default_value = (*rgb,1)
    p.inputs['Emission Strength'].default_value = emission
    p.inputs['Alpha'].default_value = alpha
    # Standard PBR gloss/reflection is sufficient for this web kit. Clearcoat on
    # every floor/plant/prop forced the expensive physical shader across the scene.
    p.inputs['Coat Weight'].default_value = 0
    m.use_backface_culling = alpha>=1
    if alpha<1: m.surface_render_method = 'DITHERED'
    return m

def materials():
    return { 'shell':mat('Shell','#dce4ee',.21,0), 'face':mat('FaceGlass','#02060c',.075,0),
      'joint':mat('Joint','#192633',.48,.72), 'metal':mat('Metal','#8898a8',.27,.92),
      'led':mat('PresenceLED','#53d5ff',.24,0,1.1), 'blue':mat('DataBlue','#1388c2',.32,.15,.38),
      'screen':mat('Screen','#0b2443',.3,.12,.25), 'glass':mat('Glass','#bad8e6',.075,.12,0,.22),
      'floor':mat('Porcelain','#d5dfe9',.34,.12), 'green':mat('Leaf','#608b45',.6),
      'wood':mat('Bark','#886444',.82), 'seat':mat('Seat','#314559',.65)}

def xyz(p): return (p[0],-p[2],p[1])
def parent(obj, name, material, par=None):
    obj.name = name
    if material: obj.data.materials.append(material)
    if par: obj.parent = par
    return obj
def empty(name, par=None, pos=(0,0,0)):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.location=xyz(pos);o.parent=par;return o
def smooth(o):
    for p in o.data.polygons:p.use_smooth=True
    return o
def sphere(name,p,s,m,par=None,segments=24,rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=xyz(p))
    o=bpy.context.object;o.scale=(s[0],s[2],s[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return smooth(parent(o,name,m,par))
def cube(name,p,s,m,par=None,bevel=.05):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p));o=bpy.context.object;o.scale=(s[0],s[2],s[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    parent(o,name,m,par)
    if bevel:
        mod=o.modifiers.new('Soft production edges','BEVEL');mod.width=min(bevel,min(s)/3);mod.segments=3
        bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)
        mod=o.modifiers.new('Weighted surface normals','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=mod.name)
    return o
def cylinder(name,p,r,h,m,par=None,r2=None,vertices=48):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices,radius1=r if r2 is None else r2,radius2=r,depth=h,location=xyz(p))
    obj=parent(bpy.context.object,name,m,par)
    for polygon in obj.data.polygons:polygon.use_smooth=len(polygon.vertices)==4
    return obj
def torus(name,p,r,t,m,par=None,vertical=False):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=64,minor_segments=8,location=xyz(p),rotation=(math.pi/2,0,0) if vertical else (0,0,0))
    return smooth(parent(bpy.context.object,name,m,par))
def tube(name,points,r,m,par=None):
    curve=bpy.data.curves.new(name,'CURVE');curve.dimensions='3D';curve.resolution_u=8;curve.bevel_depth=r;curve.bevel_resolution=2
    spline=curve.splines.new('POLY');spline.points.add(len(points)-1)
    for v,p in zip(spline.points,points):v.co=(*xyz(p),1)
    obj=bpy.data.objects.new(name,curve);bpy.context.collection.objects.link(obj);obj.parent=par;curve.materials.append(m)
    bpy.context.view_layer.objects.active=obj;obj.select_set(True);bpy.ops.object.convert(target='MESH');obj.select_set(False)
    return obj
def arc(name,r,y,start,end,m,width=.025,par=None,z=0):
    return tube(name,[(math.sin(a)*r,y,z+math.cos(a)*r) for a in [start+(end-start)*i/48 for i in range(49)]],width,m,par)
def curved_band(name,r,low,high,m,par):
    verts=[];faces=[]
    for i in range(65):
        a=math.pi/2+math.pi*i/64
        for y in (low,high):verts.append(xyz((math.sin(a)*r,y,math.cos(a)*r)))
    for i in range(64):faces.append((i*2,i*2+1,i*2+3,i*2+2))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);smooth(parent(o,name,m,par))
    modifier=o.modifiers.new('Wall thickness','SOLIDIFY');modifier.thickness=.1;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=modifier.name)
    return o
def lathe(name,profile,m,par=None,segments=40):
    verts=[];faces=[]
    for y,r in profile:
        verts.extend([(math.cos(i*math.tau/segments)*r,math.sin(i*math.tau/segments)*r,y) for i in range(segments)])
    for j in range(len(profile)-1):
        for i in range(segments):
            k=j*segments+i;n=j*segments+(i+1)%segments;faces.append((k,n,n+segments,k+segments))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);return smooth(parent(o,name,m,par))
def plant(name,x,z,y,m,scale=1):
    g=empty(name,pos=(x,y,z));cube('Planter',(0,.13*scale,0),(.42*scale,.26*scale,.42*scale),m['shell'],g)
    rng=random.Random(name)
    for i in range(7):
        a=i*math.tau/7;h=rng.uniform(.28,.55)*scale
        points=[(0,.22*scale,0),(math.sin(a)*.06*scale,.22*scale+h*.7,math.cos(a)*.06*scale),(math.sin(a)*.17*scale,.22*scale+h,math.cos(a)*.17*scale)]
        tube('Stem',points,.009*scale,m['green'],g)
        leaf=sphere('Leaf',points[-1],(.045*scale,.17*scale,.02*scale),m['green'],g,12,8);leaf.rotation_euler=(.3,0,a)
    return g
def screen(name,p,s,m,par=None):
    g=empty(name,par,p);cube('Screen bezel',(0,0,0),(s[0],s[1],.07),m['shell'],g,.05)
    cube('Screen glass',(0,0,.044),(s[0]-.08,s[1]-.08,.012),m['screen'],g,.015)
    for i in range(5):cube('Data strip',(-s[0]*.3+i*s[0]*.12,-s[1]*.15,.06),(.04,s[1]*(.22+(i%3)*.08),.009),m['blue'],g,.005)
    ring=torus('UI orbit',(s[0]*.24,0,.062),s[1]*.26,.007,m['led'],g,True)
    return g
def chair(name,x,z,a,m):
    g=empty(name,pos=(x,.32,z));g.rotation_euler.z=a
    cylinder('Chair foot',(0,.05,0),.22,.045,m['metal'],g)
    cylinder('Chair stem',(0,.25,0),.055,.4,m['metal'],g)
    cube('Seat shell',(0,.47,0),(.48,.1,.45),m['shell'],g)
    cube('Seat cushion',(0,.53,0),(.4,.045,.35),m['seat'],g)
    cube('Chair back',(0,.74,-.18),(.46,.43,.12),m['shell'],g)
    cube('Chair back pad',(0,.74,-.105),(.36,.32,.035),m['seat'],g)
    for side in (-1,1):cube('Arm rest',(side*.26,.66,0),(.04,.04,.33),m['metal'],g)

def export(name,reference):
    bpy.context.scene.frame_set(1)
    bpy.context.view_layer.update()
    if name in ('room-command','nucleus-vessel','vessel-habitat'):
        # Bake static pivots into a common origin before material batching.
        # A rotated station pivot otherwise inflates GLTF bounding-box corners.
        for obj in list(bpy.context.scene.objects):
            if obj.type!='MESH':continue
            ancestor=obj.parent
            while ancestor and ancestor.parent:ancestor=ancestor.parent
            transform=obj.matrix_world.copy()
            obj.parent=None;obj.data.transform(transform);obj.matrix_world=Matrix.Identity(4)
            obj.parent=ancestor
        bpy.context.view_layer.update()
    # Batch static props by material; Agent additionally keeps articulated/face pivots.
    batches={}
    for obj in list(bpy.context.scene.objects):
        if obj.type=='MESH' and obj.data.materials:
            key=(obj.data.materials[0].name,obj.parent.name if name=='agent-canonical' and obj.parent else '')
            batches.setdefault(key,[]).append(obj)
    for (material,pivot),objects in batches.items():
        if len(objects)<2:continue
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:obj.select_set(True)
        bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
        bpy.context.object.name=f'Batch_{material}_{pivot}'
    # Dense bevels share material batches. Reduce redundant triangles on static
    # props; never decimate the articulated Agent or change presence pivots.
    if name in ('room-command','nucleus-vessel','vessel-habitat'):
        for obj in list(bpy.context.scene.objects):
            if obj.type!='MESH' or len(obj.data.polygons)<1800:continue
            bpy.context.view_layer.objects.active=obj
            mod=obj.modifiers.new('Web static surface optimization','DECIMATE')
            mod.ratio=.82
            mod.use_collapse_triangulate=True
            bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.update()
    if name in ('room-command','nucleus-vessel','vessel-habitat'):
        # Real Blender AO baked into vertex color: contact depth without another
        # runtime post-processing pass. Emissive and glass keep their radiometry.
        scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=16
        scene.render.bake.target='VERTEX_COLORS'
        bpy.ops.object.select_all(action='DESELECT');selected=[]
        for obj in scene.objects:
            if obj.type!='MESH':continue
            p=obj.data.materials[0].node_tree.nodes.get('Principled BSDF')
            if p.inputs['Alpha'].default_value<1 or p.inputs['Emission Strength'].default_value>0:continue
            layer=obj.data.color_attributes.new(name='BakedContact',type='BYTE_COLOR',domain='CORNER')
            obj.data.color_attributes.active_color=layer;obj.select_set(True);selected.append(obj)
        if selected:
            bpy.context.view_layer.objects.active=selected[0];bpy.ops.object.bake(type='AO')
            for obj in selected:
                for value in obj.data.color_attributes['BakedContact'].data:
                    ao=value.color[0];shade=.62+.38*ao;value.color=(shade,shade,shade,1)
    bpy.ops.wm.save_as_mainfile(filepath=str(SRC/(name+'.blend')))
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_yup=True,export_animations=True,export_animation_mode='SCENE',export_apply=True,export_extras=True,export_cameras=False,export_lights=False,export_force_sampling=True,export_vertex_color='ACTIVE')
    verts=[]
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH': verts.extend([obj.matrix_world@Vector(c) for c in obj.bound_box])
    bounds=[[min(v[i] for v in verts),max(v[i] for v in verts)] for i in range(3)]
    META.append({'asset':name,'source':f'assets/blender/{name}.blend','file':f'/assets/arcadia/{name}.glb','reference':reference,'metresBlenderXYZ':bounds,'meshObjects':sum(o.type=='MESH' for o in bpy.context.scene.objects),'bytes':(OUT/(name+'.glb')).stat().st_size})

def agent():
    reset();m=materials();root=empty('AgentRoot');root['canonical_height_m']=.28;root['canonical_width_m']=.22
    m['eye']=mat('PresenceLEDOptical','#53d5ff',.3,0,2)
    for key,weight in [('shell',.22),('face',.45)]:
        p=m[key].node_tree.nodes.get('Principled BSDF');p.inputs['Coat Weight'].default_value=weight;p.inputs['Coat Roughness'].default_value=.16
    head=empty('HeadPivot',root)
    sphere('HeadShell',(0,.195,0),(.096,.085,.079),m['shell'],head,64,40)
    # Visor is a conforming optical lens on the head, not a second oval stuck on it.
    verts=[xyz((0,.194,.081))];faces=[]
    def visor(x,y):return math.sqrt(max(0,1-(x/.096)**2-((y-.195)/.085)**2))*.079+.002
    for j in range(1,13):
        r=j/12
        for i in range(64):
            a=i*math.tau/64;x=math.cos(a)*.077*r;y=.194+math.sin(a)*.059*r
            verts.append(xyz((x,y,visor(x,y))))
    for i in range(64):faces.append((0,1+i,1+(i+1)%64))
    for j in range(11):
        for i in range(64):n=1+j*64+i;k=1+j*64+(i+1)%64;faces.append((n,n+64,k+64,k))
    data=bpy.data.meshes.new('Optical lens');data.from_pydata(verts,[],faces);data.update()
    obj=bpy.data.objects.new('FaceGlass',data);bpy.context.collection.objects.link(obj);smooth(parent(obj,'FaceGlass',m['face'],head))
    tube('Visor machined perimeter',[(math.cos(a)*.078,.194+math.sin(a)*.060,visor(math.cos(a)*.078,.194+math.sin(a)*.060)) for a in [i*math.tau/96 for i in range(97)]],.0012,m['joint'],head)
    for side in (-1,1):
        ear=sphere('SideLED',(side*.094,.193,0),(.007,.022,.019),m['led'],head)
        ear=sphere('SideCap',(side*.099,.193,0),(.005,.018,.016),m['shell'],head)
    tube('RearSeam',[(0,.273,-.013),(0,.25,-.065),(0,.195,-.08),(0,.15,-.057)],.0009,m['metal'],head)
    cylinder('Neck',(0,.107,0),.027,.022,m['joint'],root)
    torus('Collar',(0,.1,0),.03,.006,m['joint'],root)
    body=lathe('BodyShell',[(.016,0),(.019,.012),(.026,.020),(.042,.034),(.065,.047),(.085,.052),(.097,.050),(.104,.038),(.104,0)],m['shell'],root,64)
    body.scale.y=.73
    lathe('HoverBase',[(0,0),(0,.008),(.003,.018),(.008,.025),(.019,.031),(.026,.024),(.026,0)],m['joint'],root,64)
    torus('HoverLED',(0,.007,0),.017,.0025,m['led'],root)
    tube('BodyAccent',[(-.047,.081,.022),(-.029,.033,.021),(0,.024,.022),(.029,.033,.021),(.047,.081,.022)],.0016,m['led'],root)
    for side,label in [(-1,'Left'),(1,'Right')]:
        shoulder=empty('Flipper'+label,root,(side*.052,.087,0))
        sphere('Joint'+label,(0,0,0),(.013,.017,.018),m['joint'],shoulder)
        flipper=lathe('Wing'+label,[(-.071,0),(-.066,.006),(-.050,.014),(-.029,.020),(-.012,.021),(.005,.014),(.009,0)],m['shell'],shoulder,40)
        flipper.scale=(.55,.62,1);flipper.rotation_euler.y=side*-.2
    for state in ('OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED'):
        face=empty('Face_'+state,head)
        for side in (-1,1):
            x=side*.029
            if state=='BLOCKED':
                for sign in (-1,1):tube('EyeX',[(x-.01,.188-sign*.01,.081),(x+.01,.188+sign*.01,.081)],.002,m['eye'],face)
            elif state=='SUCCESS':
                tube('EyeSmile',[(x+.011*math.cos(a),.187+.009*math.sin(a),.081) for a in [i*math.pi/12 for i in range(13)]],.002,m['eye'],face)
            else:
                h=.002 if state in ('OFFLINE','EXHAUSTED') else .004 if state in ('WORKING','WAITING') else .008 if state=='THINKING' and side==-1 else .014 if state=='ALERT' else .011
                outline=[(x-.011,.19-h*.48,.081),(x+.011,.19-h*.48,.081)]
                outline += [(x+math.cos(a)*.011,.19+math.sin(a)*h,.081) for a in [i*math.pi/24 for i in range(25)]]
                data=bpy.data.meshes.new('Optical LED aperture');data.from_pydata([xyz(p) for p in outline],[],[tuple(range(len(outline)))]);data.update()
                obj=bpy.data.objects.new('EyeLED',data);bpy.context.collection.objects.link(obj);parent(obj,'EyeLED',m['eye'],face)
        face['presence']=state
    for frame,height in ((1,0),(13,.006),(25,0),(37,-.006),(49,0)):
        root.location.z=height;root.keyframe_insert(data_path='location',frame=frame)
    root.animation_data.action.name='Hover'
    export('agent-canonical','03_AGENT_CANONICAL/01_agent_base_turnaround.png')

def command_room():
    reset();m=materials();root=empty('CommandRoom');root['unit']='metre';root['table_height_m']=.75;root['table_diameter_m']=2.2
    cylinder('Foundation',(0,.13,0),2.8,.26,m['metal'],root)
    cylinder('Floor',(0,.29,0),2.74,.07,m['floor'],root)
    for r in (1.7,2.68):torus('FloorLight',(0,.334,0),r,.012,m['led'],root)
    # Back curved structure, open front for Room/Focus cameras. No opaque ceiling.
    curved_band('Lower curved wall',2.61,.33,.92,m['shell'],root)
    curved_band('Window band',2.61,.92,2.15,m['glass'],root)
    curved_band('Upper curved wall',2.61,2.15,2.45,m['shell'],root)
    for i in range(7):
        a=-1.5+i*3/6;x=math.sin(a)*2.61;z=-math.cos(a)*2.61
        post=cube('WindowMullion',(x,1.4,z),(.08,2.14,.18),m['shell'],root,.018);post.rotation_euler.z=-a
    arc('Upper rail',2.64,2.45,math.pi/2,math.pi*1.5,m['shell'],.09,root)
    arc('Wall cove light',2.5,2.2,math.pi/2,math.pi*1.5,m['led'],.015,root)
    screen('Main command panel',(0,1.52,-2.43),(2.9,1.02),m,root)
    # Height .75 above finished floor, diameter 2.20.
    cylinder('Table pedestal',(0,.62,0),.45,.6,m['metal'],root)
    cylinder('Strategy table',(0,1.02,0),1.1,.11,m['shell'],root)
    cylinder('Table display',(0,1.081,0),1.02,.012,m['screen'],root)
    for r in (.28,.67,1.04):torus('Table data ring',(0,1.093,0),r,.01,m['led'],root)
    globe=sphere('Hologram globe',(0,1.35,0),(.26,.26,.26),m['glass'],root)
    for a in (0,math.pi/2):
        ring=torus('Globe meridian',(0,1.35,0),.265,.006,m['blue'],root,True);ring.rotation_euler.z=a
    for i in range(5):
        a=math.pi*.55+i*math.tau/5;chair('Strategy chair',math.sin(a)*1.55,math.cos(a)*1.55,-a,m)
    for side in (-1,1):
        station=empty('OperatorStation',root,(side*2,.33,-.42));station.rotation_euler.z=side*.9
        cube('Desk',(0,.71,0),(1.3,.1,.52),m['shell'],station)
        for x in (-.5,.5):cube('Desk leg',(x,.35,0),(.2,.7,.45),m['shell'],station)
        screen('Operator monitor',(0,.98,-.2),(.92,.43),m,station)
        cube('Keyboard',(0,.773,.08),(.5,.01,.18),m['joint'],station,.01)
    # Transparent guard rail leaves agents and aisle visible.
    arc('Front glass rail',2.65,.8,-math.pi*.44,math.pi*.44,m['glass'],.025,root)
    for x,z in ((-2,-1.6),(2,-1.6),(-2.35,.7),(2.35,.7)):
        plant('Command plant'+str(x)+str(z),x,z,.33,m,.75)
    export('room-command','04_NAVE_PRODUCTION/01_command_room.png')

def nucleus():
    reset();m=materials();root=empty('NucleusVessel');root['canonical_height_m']=8
    cylinder('Plaza foundation',(0,.2,0),4.8,.4,m['floor'],root)
    for r in (2.1,3.7,4.6):torus('Plaza trace',(0,.41,0),r,.035,m['led'],root)
    cylinder('Core plinth',(0,.65,0),1.55,.5,m['shell'],root)
    cylinder('Core base',(0,1.07,0),1.1,.35,m['metal'],root)
    torus('Base energy ring',(0,1.28,0),1.05,.075,m['led'],root)
    cylinder('Glass column',(0,4.1,0),.98,5.5,m['glass'],root)
    cylinder('Data column',(0,4.1,0),.55,5.45,m['blue'],root)
    for i in range(12):
        a=i*math.tau/12;x=math.sin(a)*.98;z=math.cos(a)*.98
        cylinder('Energy conduit',(x,4.1,z),.017,5.5,m['led'],root,vertices=8)
    for y in (1.5,6.7,7.15):
        torus('Core structural ring',(0,y,0),1.15,.13,m['shell'],root)
        torus('Core luminous ring',(0,y+.09,0),1.07,.033,m['led'],root)
    cylinder('Crown',(0,7.55,0),1.6,.35,m['shell'],root)
    torus('Crown rim',(0,7.73,0),1.46,.065,m['led'],root)
    cylinder('Crown upper',(0,7.89,0),1.2,.22,m['metal'],root)
    for i in range(6):
        a=i*math.tau/6;x=math.sin(a)*3;z=math.cos(a)*3
        plant('Plaza planter'+str(i),x,z,.42,m,1.4)
        bench=cube('Plaza bench',(math.sin(a+.22)*3.6,.75,math.cos(a+.22)*3.6),(1.3,.5,.52),m['shell'],root);bench.rotation_euler.z=a
    export('nucleus-vessel','04_NAVE_PRODUCTION/06_central_plaza_dome.png')

def tree():
    reset();m=materials();root=empty('NucleusTree');root['canonical_height_m']=6.5
    cylinder('Tree island',(0,.15,0),3.6,.3,m['shell'],root)
    cylinder('Garden',(0,.32,0),3.4,.04,m['green'],root)
    torus('Garden trace',(0,.35,0),3.45,.025,m['led'],root)
    lathe('Organic trunk',[(.35,.55),(.6,.7),(1.2,.42),(2.1,.3),(3,.35),(3.7,.22),(4.4,.05)],m['wood'],root)
    rng=random.Random(42)
    for i in range(10):
        a=i*math.tau/10;dx,dz=math.sin(a),math.cos(a)
        points=[(dx*.24,.36,dz*.24),(dx*.85,.42,dz*.85),(dx*1.6,.34,dz*1.6)]
        tube('Root',points,.11,m['wood'],root)
        points=[(0,2.3+i%3*.3,0),(dx*.7,3.5,dz*.7),(dx*1.7,4.4,dz*1.7),(dx*2.2,4.9,dz*2.2)]
        tube('Branch',points,.11,m['wood'],root)
        vein=[(dx*.05,.4,dz*.05),(dx*.34,1.7,dz*.34),(dx*.12,2.7,dz*.12),(dx*.75,3.7,dz*.75)]
        tube('Energy vein',vein,.014,m['led'],root)
        for j in range(4):
            x=dx*(1.2+j*.35)+rng.uniform(-.2,.2);z=dz*(1.2+j*.35)+rng.uniform(-.2,.2);h=4.9+rng.uniform(-.2,.7)
            sphere('Canopy cluster',(x,h,z),(.65,.6,.65),m['green'],root,12,8)
            for k in range(4):
                leaf=sphere('Canopy leaf',(x+rng.uniform(-.5,.5),h+.4+rng.uniform(-.2,.3),z+rng.uniform(-.5,.5)),(.12,.035,.2),m['green'],root,8,6);leaf.rotation_euler.z=rng.random()*math.tau
    export('nucleus-campus','05_CAMPUS_PRODUCTION/06_nucleus_tree_OFFICIAL.png')

sys.path.insert(0,str(SRC))
from finish_habitat import build_command, build_vessel, build_nucleus
previous=json.loads((OUT/'manifest.json').read_text())['assets']
targets=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['agent-canonical','room-command','nucleus-vessel','vessel-habitat']
for name,builder in [('agent-canonical',agent),('room-command',lambda:build_command(globals())),('nucleus-vessel',lambda:build_nucleus(globals())),('vessel-habitat',lambda:build_vessel(globals()))]:
    if name in targets:builder()
META.extend(item for item in previous if item['asset'] not in targets)
(OUT/'manifest.json').write_text(json.dumps({'pipeline':'Blender → glTF 2.0 GLB → R3F','blender':bpy.app.version_string,'units':'metres','assets':META},indent=2),encoding='utf8')
print('ARCADIA_ASSETS_EXPORTED',len(META))
