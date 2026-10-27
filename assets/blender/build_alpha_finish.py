"""Alpha finish kit, versioned real Blender -> GLB assets.
No original GLBs, blends or operational data are modified. Source metres, glTF Y up.
Run Blender --background --python assets/blender/build_alpha_finish.py.
"""
import ast,pathlib,sys,json,math,random,bpy
from mathutils import Matrix,Vector
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py'
tree=ast.parse(source.read_text(encoding='utf-8-sig'));library=[]
for node in tree.body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='sys.path.insert':break
    library.append(node)
api={'__file__':str(source),'__name__':'alpha_finish_helpers'}
exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),api)
stage=ROOT/'review/alpha-finish/staging';stage.mkdir(parents=True,exist_ok=True)
api.update(OUT=stage,SRC=stage);sys.path.insert(0,str(ROOT/'assets/blender'))
import integrated_habitat as kit
kit.install(api)
globals().update({k:api[k] for k in ('reset','empty','mat','cube','tube','torus','cylinder','lathe','export','smooth')})

def finish(name):
    bpy.context.view_layer.update()
    for obj in list(bpy.context.scene.objects):
        if obj.type!='MESH':continue
        root=obj.parent
        while root and root.parent:root=root.parent
        world=obj.matrix_world.copy();obj.parent=None;obj.data.transform(world);obj.matrix_world=Matrix.Identity(4);obj.parent=root
    export(name,'review/runtime-final-art/approved-target.png')

def palette():
    m={
      'deck':mat('AlphaFinishPlazaMineral','#c9cbc1',.43,.035),
      'walk':mat('AlphaFinishCirculation','#778e99',.45,.13),
      'ceramic':mat('AlphaFinishSatinCeramic','#cdd7d8',.34,0),
      'shell':mat('AlphaFinishArchitecturalCoating','#b7c6ce',.37,.02),
      'metal':mat('AlphaFinishTitanium','#4a6273',.32,.82),
      'trim':mat('AlphaFinishMachinedMetal','#a2b5c0',.25,.87),
      'dark':mat('AlphaFinishGraphite','#182d3d',.74,.12),
      'seat':mat('AlphaFinishFabric','#455d6b',.9,0),
      'led':mat('AlphaFinishCyan','#36c2f4',.33,0,1.8),
      'warm':mat('AlphaFinishWarm','#edc793',.44,0,1.2),
      'wood':mat('AlphaFinishWarmTimber','#9b7757',.59,0),
      'soil':mat('AlphaFinishSoil','#26322a',.98,0),
      'leaf':mat('AlphaFinishLeaf','#356a3c',.46,0),
      'leaf_light':mat('AlphaFinishLeafLight','#638a43',.48,0),
      'leaf_dark':mat('AlphaFinishLeafDark','#224e37',.51,0),
      'stem':mat('AlphaFinishStem','#586840',.75,0),
      'glass':mat('AlphaFinishGlass','#86b4ca',.14,0,0,.08),
    }
    # Real repeatable micro-normal textures, deliberately no broad grey color map.
    for key,prefix,strength in [('deck','porcelain',.20),('walk','brushed',.14),('metal','brushed',.23),('seat','fabric',.40)]:
        image=ROOT/'assets/textures'/(prefix+'-normal.png')
        if not image.exists():continue
        material=m[key];p=material.node_tree.nodes.get('Principled BSDF')
        tex=material.node_tree.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(image),check_existing=True);tex.image.pack();tex.image.colorspace_settings.name='Non-Color'
        normal=material.node_tree.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=strength
        material.node_tree.links.new(tex.outputs['Color'],normal.inputs['Color']);material.node_tree.links.new(normal.outputs['Normal'],p.inputs['Normal'])
    for key in ('leaf','leaf_light','leaf_dark'):m[key].use_backface_culling=False
    return m

def curved_bench(root,m,angle):
    # Crescent seating follows the square's circulation, 2.8m long, 46cm seat.
    start,end=angle-.31,angle+.31
    kit.kit.band('Crescent sculpted ceramic plinth',4.5,.09,.38,start,end,m['ceramic'],root,.47,24)
    kit.annulus('Warm crescent seating',4.21,4.73,.445,start+.01,end-.01,m['wood'],root,32)
    kit.kit.band('Upholstered crescent back',4.74,.46,.89,start+.015,end-.015,m['seat'],root,.075,32)
    kit.kit.band('Satin outer back frame',4.79,.37,.92,start,end,m['ceramic'],root,.08,32)
    kit.inset_arc('Bench warm toe light',4.20,.18,start+.035,end-.035,m['warm'],.012,root)
    for a in (start,end):
        # Rounded loop arms, no block-shaped supports sticking into circulation.
        points=[(math.sin(a)*r,y,math.cos(a)*r) for r,y in ((4.27,.44),(4.27,.67),(4.40,.70),(4.65,.70),(4.73,.60))]
        tube('Machined crescent armrest',points,.018,m['trim'],root)
    for a in (angle-.17,angle+.17):
        tube('Concealed seating foot',[(math.sin(a)*4.48,.07,math.cos(a)*4.48),(math.sin(a)*4.48,.40,math.cos(a)*4.48)],.035,m['metal'],root)

def organic_leaf(name,start,end,width,material,root,twist=0,curve=.17,rows=10):
    a,b=Vector(start),Vector(end);d=b-a;side=Vector((d.z,0,-d.x)).normalized()
    if side.length<.01:side=Vector((1,0,0))
    vs=[];uv=[]
    for i in range(rows+1):
        t=i/rows;c=a+d*t;c.y+=math.sin(t*math.pi)*d.length*curve
        w=math.sin(t*math.pi)**.75*width*(.91+.09*math.sin(t*math.pi*3))
        for j in range(5):
            f=(j-2)/2;p=c+side*w*f
            p.y+=math.sin(t*math.pi)*twist*f-abs(f)**1.3*w*.20
            # Asymmetric curled tip, a broad leaf reads as a blade, not a paddle.
            p.y-=t**5*width*.22;p.x+=math.sin(t*math.pi)*width*.09
            vs.append(tuple(p));uv.append((j/4,t))
    o=kit.flat_mesh(name,vs,[(i*5+j,i*5+j+1,(i+1)*5+j+1,(i+1)*5+j) for i in range(rows) for j in range(4)],material,root,uv)
    smooth(o)

def plant(root,m,family,scale=1,pot=True,seed=13):
    rng=random.Random(seed);base=.42*scale if pot else 0
    if pot:
        lathe('Rounded architectural planter',[(0,.19*scale),(.025*scale,.215*scale),(.31*scale,.29*scale),(.38*scale,.30*scale),(.405*scale,.29*scale),(.42*scale,.265*scale)],m['ceramic'],root,32)
        torus('Planter fine machined lip',(0,.407*scale,0),.278*scale,.009*scale,m['trim'],root)
        cylinder('Recessed soil',(0,.399*scale,0),.263*scale,.01*scale,m['soil'],root,vertices=24)
    if family=='broad':
        for i in range(9):
            a=i*2.399+.3;h=rng.uniform(.66,1.2)*scale;r=rng.uniform(.26,.48)*scale
            p0=(0,base,0);p1=(math.sin(a)*r*.4,base+h*.43,math.cos(a)*r*.4);p2=(math.sin(a)*r,base+h,math.cos(a)*r)
            tube('Curved broad petiole',[p0,p1],.005*scale,m['stem'],root)
            organic_leaf('Asymmetric broad blade',p1,p2,rng.uniform(.09,.17)*scale,m['leaf_light'] if i%4==0 else m['leaf'],root,rng.uniform(-.1,.1)*scale)
    elif family=='fern':
        for i in range(7):
            a=i*2.399;r=rng.uniform(.40,.61)*scale;h=rng.uniform(.34,.60)*scale
            spine=[]
            for j in range(13):
                t=j/12;spine.append((math.sin(a)*r*t,base+h*math.sin(t*1.9),math.cos(a)*r*t))
            tube('Arched fern rachis',spine,.003*scale,m['stem'],root)
            for j in range(1,10):
                t=j/12;start=spine[j];width=.17*scale*math.sin(t*math.pi)**.7
                for s in (-1,1):
                    end=(start[0]+s*math.cos(a)*width+math.sin(a)*.07*scale,start[1]+.016*scale,start[2]-s*math.sin(a)*width+math.cos(a)*.07*scale)
                    organic_leaf('Individual fern leaflet',start,end,.024*scale,m['leaf_light'] if (i+j)%5==0 else m['leaf_dark'],root,s*.01*scale,.06,4)
    else:
        for branch,a in enumerate((.15,2.21,4.47)):
            neck=(math.sin(a)*.12*scale,base+(1.0+branch*.10)*scale,math.cos(a)*.12*scale)
            tube('Living woody curved branch',[(0,base,0),(.02*scale,base+.5*scale,-.02*scale),neck],.014*scale,m['stem'],root)
            for j in range(4):
                aa=a+j*1.7;start=(neck[0],neck[1]-(j%2)*.18*scale,neck[2]);tip=(start[0]+math.sin(aa)*.36*scale,start[1]+.15*scale,start[2]+math.cos(aa)*.36*scale)
                tube('Compound leaf twig',[start,tip],.003*scale,m['stem'],root)
                for k in range(1,4):
                    t=k/4;p=tuple(start[q]+(tip[q]-start[q])*t for q in range(3))
                    for s in (-1,1):
                        end=(p[0]+math.sin(aa)*.12*scale+s*math.cos(aa)*.12*scale,p[1]+.07*scale,p[2]+math.cos(aa)*.12*scale-s*math.sin(aa)*.12*scale)
                        organic_leaf('Glossy compound canopy leaf',p,end,.040*scale,m['leaf_light'] if k==3 else m['leaf_dark'],root,s*.025*scale,.17,6)

reset();m=palette();root=empty('Alpha Finish Landscape');root['visualOnly']=True
cylinder('Continuous graphite subfloor',(0,-.075,0),13.95,.15,m['dark'],root,vertices=128)
bands=[(0,3.15,'deck'),(3.17,5.14,'deck'),(5.19,7.14,'walk'),(7.18,11.82,'deck'),(11.87,13.94,'walk')]
for band,(inner,outer,role) in enumerate(bands):
    sectors=32 if band<2 else 48
    for i in range(sectors):
        a=i*math.tau/sectors
        kit.annulus('Precision mineral panel' if role=='deck' else 'Anodized circulation panel',inner,outer,.009,a+.00085,a+math.tau/sectors-.00085,m[role],root,4)
for r in (3.16,5.165,7.16,11.84,13.92):
    kit.annulus('Recessed expansion channel',r-.031,r+.031,.012,0,math.tau,m['dark'],root,128)
    kit.inset_arc('Fine perimeter metal reveal',r+.039,.017,0,math.tau,m['trim'],.013,root)
for r in (5.14,7.14,13.88):
    for i in range(16):kit.inset_arc('Flush circulation beacon',r,.021,i*math.tau/16+.015,(i+1)*math.tau/16-.015,m['warm'] if r==5.14 else m['led'],.018,root)
positions=[(-8.1,-6.25),(8.1,-6.25),(-9.65,3.4),(0,10.2),(9.65,3.4)]
for i,(x,z) in enumerate(positions):
    a=math.atan2(x,z);start=3.15;end=math.hypot(x,z)+2.8;length=end-start
    # xyz=(x,-z,y): Blender +Z rotation maps to Three +Y rotation.
    g=empty('Existing Room route '+str(i),root,(math.sin(a)*(start+end)/2,0,math.cos(a)*(start+end)/2));g.rotation_euler.z=a
    cube('Recessed route foundation',(0,.017,0),(2.02,.025,length),m['dark'],g,.009)
    cube('Satin route tread',(0,.039,0),(1.78,.024,length-.03),m['walk'],g,.008)
    for sign in (-1,1):
        cube('Route metal shoulder',(sign*.948,.038,0),(.055,.025,length),m['trim'],g,.006)
        cube('Embedded route ribbon',(sign*.905,.054,0),(.020,.008,length-.05),m['led'],g,.002)
    for j in range(int(length/.9)):
        cube('Flush transverse route seam',(0,.053,-length/2+.45+j*.9),(1.74,.004,.012),m['dark'],g,0)
    # A short access threshold visually terminates each route at the existing Room.
    gg=empty('Room threshold '+str(i),root,(math.sin(a)*(end-.25),.01,math.cos(a)*(end-.25)));gg.rotation_euler.z=a
    for j in range(3):cube('Threshold slip-safe insert',(0,.048,-.17+j*.13),(1.6,.014,.028),m['metal'],gg,.004)
for a in (.85,2.47,3.64,5.65):curved_bench(root,m,a)
for i,a in enumerate((.36,1.75,3.04,4.78)):
    g=empty('Crescent social planter '+str(i),root,(math.sin(a)*4.35,0,math.cos(a)*4.35));g.rotation_euler.z=a
    cube('Rounded planted ceramic trough',(0,.23,0),(1.20,.46,.68),m['ceramic'],g,.18)
    cube('Inset garden soil',(0,.468,0),(.98,.010,.47),m['soil'],g,.07)
    for j in (-.28,.28):
        p=empty('Pocket botanical '+str(j),g,(j,.478,0));plant(p,m,'fern' if i%2 else 'broad',.58,False,i*7+int(j*10))
finish('alpha-finish-landscape')

def vaulted_surface(name,z0,z1,rx,ry,base,material,root,sections=1):
    # Continuous rounded pressure envelope, not four solid rectangular walls.
    vs=[];uv=[]
    for k in range(sections+1):
        z=z0+(z1-z0)*k/sections
        for j in range(33):
            a=-math.pi/2+j*math.pi/32;vs.append((math.sin(a)*rx,base+math.cos(a)*ry,z));uv.append((j/32,k/sections))
    o=kit.flat_mesh(name,vs,[(k*33+j,k*33+j+1,(k+1)*33+j+1,(k+1)*33+j) for k in range(sections) for j in range(32)],material,root,uv);smooth(o)
    mod=o.modifiers.new('Pressure skin thickness','SOLIDIFY');mod.thickness=.045;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)
    return o

reset();m=palette();root=empty('Alpha Finish Airlock');root['visualOnly']=True;root['length_m']=6.1;root['far_end']='open frame into continuation, no solid bulkhead';root['door_leaf_travel']=1.45
cube('Tapered tunnel understructure',(0,-.20,3.05),(4.13,.30,6.4),m['metal'],root,.08)
cube('Tunnel tread',(0,-.035,3.05),(3.18,.025,6.3),m['walk'],root,.015)
vaulted_surface('Continuous titanium pressure fairing',.26,6.12,2.17,3.26,.12,m['metal'],root,8)
vaulted_surface('Satin inner pressure lining',.33,6.06,2.015,3.05,.12,m['shell'],root,8)
for z in (.25,1.95,3.65,5.35,6.13):
    points=[(math.sin(-math.pi/2+j*math.pi/40)*2.025,.12+math.cos(-math.pi/2+j*math.pi/40)*3.075,z) for j in range(41)]
    tube('Rounded machined pressure rib',points,.040,m['trim'],root)
    if z in (.25,6.13):
        points2=[(x*1.035,y*1.026,z) for x,y,z in points]
        tube('Airlock perimeter compression seal',points2,.071,m['dark'],root)
        tube('Fine luminous access arch',[(x*.983,y*.985,z-.021) for x,y,z in points],.012,m['warm'],root)
for s in (-1,1):
    cube('Lower tunnel wall kickguard',(s*1.92,.47,3.10),(.052,.72,5.80),m['dark'],root,.015)
    tube('Continuous warm interior cove',[(s*1.68,1.78,.32),(s*1.68,1.78,6.04)],.010,m['warm'],root)
    cube('Floor embedded access guide',(s*1.47,-.014,3.08),(.022,.010,6.1),m['led'],root,.002)
    for j in range(4):
        cube('Slim side service inset',(s*1.989,.89,.9+j*1.43),(.018,.24,.64),m['metal'],root,.01)
        cube('Side locator',(s*1.978,.95,.75+j*1.43),(.009,.02,.32),m['led'],root,.001)
for j in range(7):cube('Corridor transverse expansion strip',(0,-.014,.37+j*.84),(3.05,.010,.021),m['dark'],root,0)
# Tapered entrance collars keep a visibly open 2.9m wide / 2.9m high threshold.
for z in (.18,6.06):
    for s in (-1,1):
        cube('Rounded airlock jamb',(s*1.67,1.37,z),(.30,2.80,.23),m['ceramic'],root,.10)
        cube('Door running pocket',(s*1.87,1.4,z+.10),(.22,2.94,.10),m['dark'],root,.02)
    cube('Airlock machined upper lintel',(0,2.89,z),(3.52,.15,.21),m['trim'],root,.05)
    cube('Inset doorway status',(0,2.91,z-.116),(1.47,.022,.010),m['led'],root,.004)
finish('alpha-finish-corridor')

reset();m=palette();root=empty('Alpha Finish Sliding Leaf');root['travel_m']=1.45;root['visualOnly']=True
cube('Machined pressure leaf',(0,1.4,0),(1.44,2.82,.083),m['metal'],root,.022)
cube('Satin pressure leaf inset',(0,1.42,-.054),(1.29,2.61,.020),m['shell'],root,.020)
cube('Leaf optical inset',(0,1.65,-.070),(.93,.86,.014),m['dark'],root,.075)
cube('Leaf fine locator',(.5,1.43,-.074),(.022,.55,.012),m['led'],root,.006)
for y in (.38,.58):cube('Leaf lower relief',(0,y,-.073),(1.10,.012,.009),m['trim'],root,.003)
finish('alpha-finish-door-leaf')

reset();m=palette();root=empty('Alpha Finish Hero Core Frame');root['visualOnly']=True;root['height_m']=3.72
lathe('Sculpted ground podium',[(.025,1.60),(.09,1.61),(.14,1.55),(.22,1.33),(.27,1.31)],m['ceramic'],root,96)
lathe('Dark podium undercut',[(.07,1.59),(.09,1.59),(.12,1.54)],m['dark'],root,96)
torus('Podium integrated light',(0,.145,0),1.5,.014,m['led'],root)
lathe('Layered reactor base',[(.28,1.04),(.32,1.11),(.43,1.10),(.49,.90),(.60,.80),(.63,.72)],m['metal'],root,80)
for y,r in ((.33,1.10),(.49,.90),(.65,.74),(3.09,.70),(3.27,.95),(3.46,1.1)):
    torus('Machined annular retaining band',(0,y,0),r,.030,m['trim'],root)
for i in range(8):
    a=i*math.tau/8
    # Low service petals and a separate crown rib break the unadorned tube silhouette.
    g=empty('Reactor service petal '+str(i),root);g.rotation_euler.z=a
    p=cube('Curved angled reactor service plate',(0,.48,.97),(.26,.31,.065),m['shell'],g,.037);p.rotation_euler.x=-.52
    cube('Reactor service optic',(0,.48,1.014),(.07,.075,.010),m['led'],g,.006)
    points=[(math.sin(a)*.81,.62,math.cos(a)*.81),(math.sin(a)*.65,.98,math.cos(a)*.65),(math.sin(a)*.64,2.76,math.cos(a)*.64),(math.sin(a)*.76,3.17,math.cos(a)*.76)]
    kit.beam('Tapered reactor structural spine',points,.052,.087,m['metal'],root)
    tube('Spine inset energy trace',[(x*.986,y,z*.986) for x,y,z in points],.006,m['led'],root)
lathe('Hero layered ceramic halo',[(3.08,.67),(3.18,.81),(3.24,1.01),(3.31,1.08),(3.41,1.08),(3.47,.91),(3.52,.80),(3.68,.78),(3.72,.70)],m['ceramic'],root,96)
lathe('Halo satin metal reveal',[(3.27,1.025),(3.30,1.085),(3.335,1.085)],m['metal'],root,96)
for y,r in ((.61,.75),(3.16,.77),(3.345,1.08),(3.52,.80)):
    torus('Halo calibrated emissive seam',(0,y,0),r,.009,m['led'],root)
for i in range(12):
    a=i*math.tau/12
    kit.inset_arc('Crown segmented dark insert',.89,3.50,a+.045,a+math.tau/12-.045,m['dark'],.025,root)
for a in (1.0,4.14):
    g=empty('Slim plaza information surface',root,(math.sin(a)*2.18,0,math.cos(a)*2.18));g.rotation_euler.z=a
    cube('Information flush foot',(0,.024,0),(.50,.048,.32),m['metal'],g,.045)
    cube('Information stem',(0,.42,0),(.052,.80,.056),m['trim'],g,.012)
    p=cube('Tilted glass information surface',(0,.85,0),(.53,.28,.021),m['dark'],g,.045);p.rotation_euler.x=.48
    for j in range(3):cube('Information fine data trace',(-.15+j*.15,.85,.020),(.034,.08+j*.025,.004),m['led'],g,.004)
finish('alpha-finish-nucleus-frame')

for family in ('broad','fern','canopy'):
    reset();m=palette();root=empty('Alpha Finish Botanical '+family);root['visualOnly']=True;root['family']=family
    plant(root,m,family,1.03,True,37)
    finish('alpha-finish-botanical-'+family)
(stage/'metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8')
print('ALPHA_FINISH_EXPORTS',[(e['asset'],e['bytes'],e['meshObjects']) for e in api['META']],flush=True)
