"""Approved Command Room + vessel environment kit. Imported by the asset builder.
All prop positions are presentation data, never Arcadia entities/controllers.
"""
import bpy, math, random
from mathutils import Vector

def install(api):
    globals().update({k:api[k] for k in ('ROOT','OUT','SRC','reset','materials','mat','xyz','parent','empty','smooth','sphere','cube','cylinder','torus','tube','arc','lathe','export')})

def texture_material(name,file,rough=.3,metal=.1,emission=0):
    m=mat(name,'#ffffff',rough,metal)
    p=m.node_tree.nodes.get('Principled BSDF');tex=m.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(ROOT/'assets/textures'/file),check_existing=True);tex.image.pack()
    m.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
    if emission:
        m.node_tree.links.new(tex.outputs['Color'],p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=emission
    return m

def palette(final=False):
    m=materials()
    m['floor']=texture_material('FloorSurface','porcelain-tile.png',.28,.10)
    m['panel']=texture_material('CommandDisplay','command-panel.png',.31,.12,.85)
    m['table']=texture_material('StrategyDisplay','strategy-table.png',.2,.18,1)
    m['map']=texture_material('HologramMap','globe-map.png',.3,.1,.85)
    m['seat']=mat('Upholstery','#536576',.67,0)
    m['soil']=mat('Soil','#29372d',.94)
    m['leaf2']=mat('LeafLight','#507844',.48)
    m['leaf3']=mat('LeafDark','#1c482c',.57)
    m['chrome']=mat('PolishedMetal','#b3c5d2',.19,.85)
    m['warm']=mat('WarmLight','#ffe5b7',.3,0,1.6)
    for key,prefix in [('floor','porcelain'),('seat','fabric'),('metal','brushed'),('chrome','brushed')]:
        p=m[key].node_tree.nodes.get('Principled BSDF');nodes=m[key].node_tree.nodes;links=m[key].node_tree.links
        tex=nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(ROOT/'assets/textures'/(prefix+'-normal.png')),check_existing=True);tex.image.colorspace_settings.name='Non-Color';tex.image.pack()
        normal=nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.28 if prefix!='fabric' else .55
        links.new(tex.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],p.inputs['Normal'])
        tex=nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(ROOT/'assets/textures'/(prefix+'-roughness.png')),check_existing=True);tex.image.colorspace_settings.name='Non-Color';tex.image.pack()
        separate=nodes.new('ShaderNodeSeparateColor');links.new(tex.outputs['Color'],separate.inputs['Color']);links.new(separate.outputs['Green'],p.inputs['Roughness'])
    for key in ('green','leaf2','leaf3'):m[key].use_backface_culling=False
    if final:
        from command_final_art import finish_palette
        finish_palette(globals(),m)
    return m

def mesh(name,verts,faces,m,par=None,uv=None):
    data=bpy.data.meshes.new(name);data.from_pydata([xyz(v) for v in verts],[],faces);data.update()
    obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);parent(obj,name,m,par)
    if uv:
        layer=data.uv_layers.new(name='UVMap')
        for poly in data.polygons:
            for loop in poly.loop_indices:layer.data[loop].uv=uv[data.loops[loop].vertex_index]
    return obj

def band(name,r,y0,y1,a0,a1,m,par,thick=0,steps=72,flip=False):
    vs=[];uv=[]
    for i in range(steps+1):
        a=a0+(a1-a0)*i/steps
        for y,v in ((y0,0),(y1,1)):vs.append((math.sin(a)*r,y,math.cos(a)*r));uv.append((1-i/steps if flip else i/steps,v))
    o=mesh(name,vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(steps)],m,par,uv);smooth(o)
    if thick:
        mod=o.modifiers.new('Shell thickness','SOLIDIFY');mod.thickness=thick;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)
    return o

def disc(name,r,y,m,par,tile=False):
    vs=[(0,y,0)];uv=[(.5,.5)]
    for i in range(97):
        a=i*math.tau/96;vs.append((math.sin(a)*r,y,math.cos(a)*r));uv.append((.5+math.sin(a)*(.5 if not tile else r/2),.5+math.cos(a)*(.5 if not tile else r/2)))
    return mesh(name,vs,[(0,i+1,i+2) for i in range(96)],m,par,uv)

def leaf(name,start,end,width,m,par):
    # Tapered, arched leaf blade with a central raised vein, not a sphere proxy.
    a,b=Vector(start),Vector(end);d=b-a;side=Vector((d.z,0,-d.x)).normalized()*width
    if side.length<.001:side=Vector((width,0,0))
    vs=[]
    for i in range(7):
        t=i/6;c=a+d*t;c.y+=math.sin(t*math.pi)*d.length*.13
        w=math.sin(math.pi*t)**.7
        for s in (-1,0,1):
            p=c+side*s*w;p.y-=abs(s)*width*w*.2;vs.append(tuple(p))
    o=mesh(name,vs,[(i*3+j,i*3+j+1,(i+1)*3+j+1,(i+1)*3+j) for i in range(6) for j in range(2)],m,par);smooth(o)

def foliage(name,x,z,y,m,scale=1,par=None,kind='palm'):
    if m.get('_final'):
        from command_final_art import foliage as final_foliage
        return final_foliage(name,x,z,y,m,scale,par,kind)
    g=empty(name,par,(x,y,z));rng=random.Random(name)
    cylinder('Ceramic planter',(0,.13*scale,0),.23*scale,.26*scale,m['shell'],g,r2=.19*scale,vertices=32)
    cylinder('Dark soil',(0,.264*scale,0),.208*scale,.012*scale,m['soil'],g,vertices=24)
    torus('Planter lip',(0,.255*scale,0),.218*scale,.015*scale,m['shell'],g)
    for i in range(12 if kind=='palm' else 21):
        a=i*2.399;h=rng.uniform(.4,.83)*scale;r=rng.uniform(.18,.43)*scale
        sx,sz=math.sin(a),math.cos(a)
        p0=(sx*.03*scale,.26*scale,sz*.03*scale)
        p1=(sx*r*.24,.26*scale+h*.83,sz*r*.24)
        p2=(sx*r,.26*scale+h*.65,sz*r)
        tube('Living stem',[p0,p1,p2],.0045*scale,m['green'],g)
        if kind=='palm':
            for j in range(6):
                t=.27+j*.115;c=Vector(p0).lerp(Vector(p1),min(1,t+.13))
                for side in (-1,1):
                    end=c+Vector((sx*.06+sz*side*.18,-.045,-sx*side*.18+sz*.06))*scale*(1-t*.45)
                    leaf('Palm pinna',tuple(c),tuple(end),.031*scale,m[['green','leaf2','leaf3'][(i+j)%3]],g)
            leaf('Palm tip',p1,p2,.055*scale,m['leaf2'],g)
        else:leaf('Broad leaf',p0,p2,.115*scale,m[['green','leaf2','leaf3'][i%3]],g)
    return g

def chair(name,x,z,a,m,par):
    g=empty(name,par,(x,.33,z));g.rotation_euler.z=a
    cylinder('Lift piston',(0,.23,0),.033,.28,m['chrome'],g)
    cylinder('Chair hub',(0,.07,0),.07,.07,m['joint'],g)
    for i in range(5):
        angle=i*math.tau/5;px,pz=math.sin(angle)*.24,math.cos(angle)*.24
        tube('Chrome caster spoke',[(0,.095,0),(px*.6,.065,pz*.6),(px,.045,pz)],.013,m['chrome'],g)
        wheel=sphere('Caster',(px,.026,pz),(.029,.026,.019),m['joint'],g,12,8);wheel.rotation_euler.z=-angle
    # Continuous swept seat/back shell with ergonomic lateral curvature.
    profile=[(.36,.23,.235),(.385,.12,.24),(.39,-.08,.235),(.41,-.17,.23),(.48,-.22,.225),(.64,-.255,.215),(.83,-.27,.195),(.90,-.245,.18)]
    def upholstery(name,profile,material,offset=0):
        # Smooth ergonomic curves from the same approved profile landmarks.
        dense=[]
        for j in range(len(profile)-1):
            p0=Vector(profile[max(0,j-1)]);p1=Vector(profile[j]);p2=Vector(profile[j+1]);p3=Vector(profile[min(len(profile)-1,j+2)])
            for step in range(2):
                t=step/2;dense.append(tuple(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t)))
        dense.append(profile[-1]);profile=dense
        vs=[];uv=[]
        for yy,zz,w in profile:
            for i in range(13):
                t=(i-6)/6;vs.append((w*t,yy+abs(t)**3*.024,zz+offset+abs(t)**2*.027));uv.append((i/12*8,len(vs)//13*2))
        o=mesh(name,vs,[(j*13+i,j*13+i+1,(j+1)*13+i+1,(j+1)*13+i) for j in range(len(profile)-1) for i in range(12)],material,g,uv)
        smooth(o);mod=o.modifiers.new('Cushion shell thickness','SOLIDIFY');mod.thickness=.024;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)
        mod=o.modifiers.new('Tailored rounded rim','BEVEL');mod.width=.012;mod.segments=3;bpy.ops.object.modifier_apply(modifier=mod.name)
    upholstery('Ergonomic ceramic shell',profile,m.get('furniture',m['shell']))
    upholstery('Upholstered seat',[(.414,.195,.19),(.423,.06,.195),(.42,-.12,.19)],m['seat'])
    upholstery('Upholstered back',[(.49,-.19,.178),(.64,-.224,.176),(.81,-.231,.16),(.854,-.22,.151)],m['seat'])
    if m.get('_final'):
        for side in (-1,1):
            tube('Tailored back seam',[(side*.161,.515,-.178),(side*.161,.65,-.213),(side*.147,.805,-.220)],.0018,m['coat'],g)
        cube('Recline housing',(0,.337,-.06),(.22,.07,.20),m['joint'],g,.02)
    for side in (-1,1):
        tube('Arm support',[(side*.20,.39,-.09),(side*.28,.51,-.06),(side*.28,.58,.12)],.016,m['chrome'],g)
        cube('Arm pad',(side*.275,.587,.042),(.066,.038,.22),m['shell'],g,.012)
        tube('Chair edge piping',[(side*w,yy,zz) for yy,zz,w in profile[2:]],.004,m['chrome'],g)

def monitor(name,p,w,h,m,par,rotation=0,display=None):
    g=empty(name,par,p);g.rotation_euler.z=rotation
    cube('Monitor white body',(0,0,-.026),(w,h,.055),m['shell'],g,.025)
    cube('Monitor black bezel',(0,0,.009),(w-.023,h-.023,.012),m['face'],g,.012)
    mesh('Monitor artwork',[(-w*.477,-h*.459,.016),(w*.477,-h*.459,.016),(w*.477,h*.459,.016),(-w*.477,h*.459,.016)],[(0,1,2,3)],display or m['panel'],g,[(0,0),(1,0),(1,1),(0,1)])
    return g

def station(name,x,z,a,m,par):
    g=empty(name,par,(x,.33,z));g.rotation_euler.z=a
    for side in (-1,1):
        cube('Station cabinet',(side*.61,.335,-.015),(.31,.67,.57),m['shell'],g,.09)
        cube('Cabinet skirting',(side*.61,.057,-.015),(.29,.09,.55),m['metal'],g,.02)
        if side==-1:
            for j in range(3):
                cube('Drawer front',(side*.61,.23+j*.14,.282),(.26,.122,.012),m['floor'],g,.009)
                cube('Drawer handle',(side*.61,.27+j*.14,.295),(.07,.012,.013),m['chrome'],g,.003)
    cube('Curved-edge counter',(0,.704,0),(1.6,.092,.68),m.get('furniture',m['shell']),g,.14)
    if m.get('_final'):
        cube('Counter metal undercut',(0,.657,0),(1.54,.012,.62),m['coat'],g,.03)
        for side in (-1,1):
            for j in range(7):cube('Cabinet ventilation',(side*.61,.17+j*.026,-.304),(.17,.007,.004),m['gasket'],g,0)
        torus('Cable pass-through',(.57,.755,-.22),.028,.004,m['joint'],g)
    tube('Counter inset LED',[(-.72,.75,.30),(-.76,.75,.24),(-.76,.75,-.23),(-.70,.75,-.29),(.70,.75,-.29),(.76,.75,-.23),(.76,.75,.24),(.72,.75,.30)],.006,m['led'],g)
    for side in (-1,1):
        cube('Display foot',(side*.32,.763,-.13),(.23,.018,.10),m['metal'],g,.014)
        cube('Display stem',(side*.32,.86,-.17),(.027,.18,.028),m['metal'],g,.008)
        role='left' if name.startswith('Left') else 'right' if name.startswith('Right') else 'front'
        monitor('Operator monitor',(side*.32,1.02,-.19),.60,.32,m,g,side*.08,m.get('operator_'+role))
    cube('Keyboard bed',(-.10,.766,.145),(.43,.024,.14),m['joint'],g,.012)
    for row in range(3):
        for col in range(11):cube('Keycap',(-.282+col*.035,.782,.108+row*.037),(.026,.008,.025),m['seat'],g,0)
    mouse=sphere('Mouse',(.28,.785,.145),(.032,.016,.043),m['joint'],g,12,8)
    foliage('Desktop plant'+name,-.61,-.10,.751,m,.24,g,'broad')
    foliage('Desktop plant right'+name,.61,-.10,.751,m,.25,g,'broad')

def build_command(api):
    install(api);reset();m=palette(final=True);root=empty('CommandRoom')
    root['unit']='metre';root['table_height_m']=.75;root['table_diameter_m']=2.2;root['ceiling_height_m']=2.8;root['visual_reference']='04_NAVE_PRODUCTION/01_command_room.png'
    cylinder('Foundation',(0,.13,0),3.2,.26,m['metal'],root,vertices=96)
    cylinder('Porcelain floor substrate',(0,.292,0),3.155,.065,m['shell'],root,vertices=96)
    disc('Tiled floor',3.14,.327,m['floor'],root,True)
    for r in (2.17,3.11):torus('Inset floor light',(0,.331,0),r,.009,m['led'],root)
    band('Lower curved ceramic wall',3.06,.33,.58,math.pi*.49,math.pi*1.51,m['shell'],root,.12)
    band('Upper curved ceramic wall',3.06,2.90,3.13,math.pi*.49,math.pi*1.51,m['shell'],root,.12)
    # Six glazed structural bays, recessed cove, rear panoramic screen.
    for i in range(6):
        a0=math.pi*.5+i*math.pi/6+.026;a1=a0+math.pi/6-.052
        band('Window glass bay',3.065,.60,2.89,a0,a1,m['glass'],root)
    for i in range(7):
        a=math.pi*.5+i*math.pi/6
        x,z=math.sin(a)*3.06,math.cos(a)*3.06
        post=cube('Window column',(x,1.73,z),(.09,2.34,.19),m['shell'],root,.035);post.rotation_euler.z=-a
        arc('Window sill',2.97,.60,a+.02,a+math.pi/6-.02,m['chrome'],.018,root) if i<6 else None
        sphere('Cove downlight',(x*.96,2.82,z*.96),(.035,.014,.045),m['warm'],root,12,8)
    arc('Roof cutaway beam',3.05,3.13,math.pi*.49,math.pi*1.51,m['shell'],.062,root)
    arc('Ceiling cove LED',2.94,2.90,math.pi*.49,math.pi*1.51,m['led'],.012,root)
    arc('Floor wall LED',2.93,.56,math.pi*.5,math.pi*1.5,m['led'],.009,root)
    # Curved screen conforms to the wall, surrounded by ceramic and chrome trim.
    a0,a1=math.pi-.68,math.pi+.68
    band('Command display housing',2.93,1.17,2.34,a0-.014,a1+.014,m['shell'],root,.065)
    band('Command black bezel',2.875,1.21,2.30,a0,a1,m['face'],root,.015)
    band('Panoramic command screen',2.855,1.235,2.275,a0+.015,a1-.015,m['panel'],root,flip=True)
    for yy in (1.205,2.305):arc('Display cyan rim',2.86,yy,a0,a1,m['led'],.007,root)
    for a in (a0,a1):tube('Display edge',[(math.sin(a)*2.86,1.21,math.cos(a)*2.86),(math.sin(a)*2.86,2.30,math.cos(a)*2.86)],.007,m['led'],root)
    # Table height is measured from finished floor to rim top.
    lathe('Strategy pedestal',[(.329,.51),(.38,.57),(.45,.46),(.86,.36),(.95,.61)],m['metal'],root,64)
    torus('Pedestal underlight',(0,.40,0),.53,.022,m['led'],root)
    cylinder('Strategy ceramic rim',(0,1.025,0),1.10,.10,m['shell'],root,vertices=96)
    cylinder('Strategy metal inset',(0,1.078,0),1.035,.008,m['chrome'],root,vertices=96)
    disc('Strategy data surface',1.015,1.083,m['table'],root)
    torus('Display rim LED',(0,1.086,0),1.022,.006,m['led'],root)
    globe=sphere('Holographic data globe',(0,1.41,0),(.282,.282,.282),m['map'],root,48,24)
    if m.get('_final'):
        for loop in globe.data.uv_layers.active.data:loop.uv.x=(loop.uv.x+.25)%1
        globe['front_calibrated']=True
    for yy,r in ((1.16,.24),(1.41,.287),(1.65,.145)):torus('Hologram latitude',(0,yy,0),r,.0022,m['led'],root)
    for a in (0,math.pi/3,math.pi*2/3):
        ring=torus('Hologram meridian',(0,1.41,0),.29,.002,m['led'],root,True);ring.rotation_euler.z=a
    for a in (0,math.pi*2/3,math.pi*4/3):
        pad=cube('Table control pad',(math.sin(a)*1.08,1.087,math.cos(a)*1.08),(.16,.019,.07),m['shell'],root,.02);pad.rotation_euler.z=-a
    for i in range(6):
        a=.12+i*math.tau/6;chair('Strategy chair '+str(i),math.sin(a)*1.43,math.cos(a)*1.43,-a+math.pi,m,root)
    station('Left operator station',-2.45,-.32,math.pi/2,m,root)
    station('Right operator station',2.45,-.32,-math.pi/2,m,root)
    station('Front operator station',-1.42,2.24,-.52,m,root)
    chair('Left operator chair',-1.53,-.2,-math.pi/2,m,root)
    chair('Right operator chair',1.53,-.2,math.pi/2,m,root)
    chair('Front operator chair',-1.2,1.72,-.52,m,root)
    # Glass panels and metal posts are actual guard-rail surfaces, with entry gap.
    for side in (-1,1):
        a0,a1=(.22,1.57) if side==1 else (-1.57,-.22)
        band('Front glass balustrade',3.08,.38,1.12,a0,a1,m['glass'],root)
        arc('Guard top rail',3.08,1.13,a0,a1,m['chrome'],.016,root)
        arc('Guard base rail',3.08,.38,a0,a1,m['chrome'],.015,root)
        for j in range(5):
            a=a0+(a1-a0)*j/4;x,z=math.sin(a)*3.08,math.cos(a)*3.08
            cylinder('Guard-rail post',(x,.75,z),.018,.76,m['chrome'],root,vertices=12)
    for x in (-.62,.62):
        cube('Entrance jamb',(x,.72,3.05),(.11,.80,.16),m['shell'],root,.028)
        cube('Entrance strip',(x,.73,3.14),(.024,.56,.012),m['led'],root,.004)
    cube('Entrance threshold',(0,.33,3.08),(1.14,.023,.20),m['shell'],root,.018)
    for i,(x,z,s) in enumerate([(-2.3,-1.92,1.05),(2.3,-1.92,1.05),(-2.80,1.20,.85),(2.72,1.32,1.03),(-.98,-2.72,.65),(.98,-2.72,.65)]):foliage('Command foliage '+str(i),x,z,.33,m,s,root,'palm' if i%2 else 'broad')
    # Approved wall shelves add natural detail without new logical surfaces.
    for side in (-1,1):
        shelf=empty('Plant shelf',root,(side*2.23,.33,-2.05));shelf.rotation_euler.z=side*.65
        cube('Shelf cabinet',(0,.23,0),(.43,.46,.28),m['shell'],shelf,.065)
        for j in range(3):
            cube('Floating shelf',(0,.74+j*.40,0),(.45,.045,.29),m['shell'],shelf,.018)
            foliage('Shelf fern'+str(side)+str(j),0,0,.767+j*.40,m,.35,shelf,'broad')
    from command_final_art import trims
    trims(globals(),m,root)
    export('room-command','04_NAVE_PRODUCTION/01_command_room.png')

def dome_arc(name,r,h,a,m,par):
    points=[]
    for i in range(33):
        t=i*math.pi/2/32;points.append((math.sin(a)*r*math.cos(t),.32+h*math.sin(t),math.cos(a)*r*math.cos(t)))
    tube(name,points,.19 if name in ('Dome rib','Lateral glazed arch') else .07,m,par)

def build_vessel(api):
    install(api);reset();m=palette();root=empty('VesselHabitat');root['unit']='metre';root['cutaway']='open front quadrant and roof for navigable isometric presentation'
    cylinder('Habitat foundation',(0,-.16,0),12,.22,m['metal'],root,vertices=128)
    cylinder('Habitat floor base',(0,-.04,0),11.94,.055,m['metal'],root,vertices=128)
    disc('Habitat tiled deck',11.88,-.011,m['floor'],root,True)
    for r in (10.55,11.82):torus('Habitat floor circuit',(0,.007,0),r,.014,m['led'],root)
    # Walkways follow approved logical room positions; the model does not own rooms.
    positions=[(-6,-3.4),(5.5,-4.3),(-6.2,4),(0,7.2),(6.2,3.4)]
    for i,(x,z) in enumerate(positions):
        length=math.hypot(x,z);a=math.atan2(x,z)
        g=empty('Room access '+str(i),root,(x/2,0,z/2));g.rotation_euler.z=a
        cube('Access deck',(0,.053,0),(1.52,.106,length),m['floor'],g,.045)
        for side in (-1,1):
            cube('Access LED',(side*.61,.111,0),(.018,.008,length-.1),m['led'],g,.002)
        # Wide level circulation is continuous with the plaza; no tiny fencing
        # inside the social space. Room entrance platforms retain their guardrail.
    # Outer habitat gallery. Open front leaves every room selectable.
    for i in range(8):
        a0=math.pi*.52+i*math.pi*.96/8;a1=a0+math.pi*.96/8-.025
        band('Rear gallery glass',11.70,.4,3.10,a0,a1,m['glass'],root)
        band('Gallery architectural sill',11.71,.10,.44,a0,a1,m['metal'],root,.15)
        arc('Gallery handrail',11.70,3.12,a0,a1,m['chrome'],.045,root)
        a=(a0+a1)/2;x,z=math.sin(a)*11.7,math.cos(a)*11.7
        c=cube('Gallery structural column',(x,1.7,z),(.24,3.30,.28),m['metal'],root,.045);c.rotation_euler.z=-a
        dome_arc('Dome rib',11.70,8.8,a,m['shell'],root)
        dome_arc('Dome rib inlay',11.54,8.64,a,m['metal'],root)
    # Glazed rear roof patches: low opacity, see-through architecture.
    domeglass=mat('DomeGlass','#abcbdc',.09,.4,0,.28)
    for i in range(8):
        a0=math.pi*.52+i*math.pi*.96/8;a1=a0+math.pi*.96/8-.026
        vs=[];faces=[]
        for j in range(13):
            t=.29+(math.pi*.44-.29)*j/12
            for k in range(9):
                a=a0+(a1-a0)*k/8;vs.append((math.sin(a)*11.7*math.cos(t),.32+8.8*math.sin(t),math.cos(a)*11.7*math.cos(t)))
        for j in range(12):
            for k in range(8):n=j*9+k;faces.append((n,n+1,n+10,n+9))
        smooth(mesh('Dome glass section',vs,faces,domeglass,root))
    for r,y in ((11.72,.31),(11.70,3.0),(9.8,5.12)):
        arc('Gallery structural ring',r,y,math.pi*.51,math.pi*1.49,m['metal'],.12,root)
        arc('Gallery cove LED',r-.09,y-.025,math.pi*.51,math.pi*1.49,m['led'],.014,root)
    # Crown and lateral entrance arches make the room-containing volume readable.
    torus('Dome compression crown',(0,8.99,0),1.7,.11,m['metal'],root)
    torus('Crown architectural light',(0,8.91,0),1.58,.02,m['led'],root)
    for a in (.42*math.pi,1.58*math.pi):
        dome_arc('Lateral glazed arch',11.7,8.8,a,m['metal'],root)
    for i in range(8):
        a=.56*math.pi+i*.88*math.pi/7
        x,z=math.sin(a)*10.75,math.cos(a)*10.75
        garden=empty('Gallery planted seating '+str(i),root,(x,.015,z));garden.rotation_euler.z=-a
        cube('Garden ceramic body',(0,.24,0),(1.78,.48,.60),m['shell'],garden,.15)
        cube('Garden soil bed',(0,.485,0),(1.56,.016,.40),m['soil'],garden,.04)
        cube('Social bench',(0,.45,.54),(1.65,.12,.43),m['wood'],garden,.04)
        for xx in (-.53,0,.53):foliage('Gallery fern'+str(i)+str(xx),xx,0,.49,m,.92,garden,'broad')
    # Exterior planting completes the habitat without changing room footprints.
    for i in range(12):
        a=i*math.tau/12+.15;x,z=math.sin(a)*9.95,math.cos(a)*9.95
        foliage('Habitat garden '+str(i),x,z,.015,m,1.20,root,'palm' if i%2 else 'broad')
    export('vessel-habitat','04_NAVE_PRODUCTION/06_central_plaza_dome.png')

def build_nucleus(api):
    install(api);reset();m=palette();root=empty('NucleusVessel');root['canonical_height_m']=8
    cylinder('Plaza foundation',(0,.20,0),7.2,.4,m['metal'],root,vertices=128)
    disc('Plaza tiled floor',7.14,.406,m['floor'],root,True)
    for r in (2.1,6.94):torus('Plaza trace',(0,.421,0),r,.015,m['led'],root)
    lathe('Core platform',[(.41,1.95),(.48,1.96),(.54,1.73),(.63,1.70),(.70,1.48),(.76,1.48)],m['shell'],root,96)
    torus('Platform light',(0,.60,0),1.72,.02,m['led'],root)
    lathe('Core lower machinery',[(.75,1.30),(.85,1.36),(1.1,1.32),(1.22,1.08),(1.34,1.08)],m['metal'],root,64)
    for yy in (1.10,1.31,6.78,7.01):torus('Core structural band',(0,yy,0),1.08,.035,m['chrome'],root)
    cylinder('Glass energy sleeve',(0,4.07,0),1.04,5.5,m['glass'],root,vertices=64)
    cylinder('Energy center',(0,4.07,0),.56,5.46,m['blue'],root,vertices=48)
    for i in range(16):
        a=i*math.tau/16;x,z=math.sin(a)*1.01,math.cos(a)*1.01
        cylinder('Blue energy channel',(x,4.07,z),.010,5.46,m['led'],root,vertices=8)
        for yy in (1.48,6.66):cube('Channel bracket',(x,yy,z),(.06,.09,.06),m['chrome'],root,.01)
    for yy in (1.4,6.73):
        torus('Ceramic column ring',(0,yy,0),1.20,.10,m['shell'],root)
        torus('Column ring LED',(0,yy+.04,0),1.10,.021,m['led'],root)
    lathe('Halo crown',[(6.91,1.08),(7.09,1.24),(7.17,1.76),(7.27,1.88),(7.41,1.86),(7.49,1.46),(7.65,1.46),(7.77,1.28),(8,1.28)],m['shell'],root,96)
    for yy,rr in ((7.19,1.71),(7.48,1.44),(7.80,1.26)):torus('Crown luminous seam',(0,yy,0),rr,.02,m['led'],root)
    for i in range(6):
        a=i*math.tau/6
        # Curved ceramic bench/jardiniere in the same social plaza sectors.
        band('Curved bench body',5.55,.43,1.22,a+.15,a+.61,m['shell'],root,.58)
        band('Curved bench back',5.92,.97,1.95,a+.15,a+.61,m['shell'],root,.14)
        arc('Bench wood cushion',5.52,1.25,a+.18,a+.58,m['wood'],.22,root)
        arc('Bench accent',5.24,.65,a+.18,a+.58,m['led'],.012,root)
        for offset in (.22,.42,.59):foliage('Plaza living fern'+str(i)+str(offset),math.sin(a+offset)*6.39,math.cos(a+offset)*6.39,.43,m,1.6,root,'broad')
        if i%2==0:
            info=empty('Information terminal '+str(i),root,(math.sin(a+.78)*5.10,.43,math.cos(a+.78)*5.10));info.rotation_euler.z=-a-.78
            cube('Terminal pedestal',(0,.12,0),(.51,.24,.40),m['shell'],info,.055)
            cube('Terminal pillar',(0,1.07,0),(.39,1.80,.12),m['shell'],info,.06)
            monitor('Information display',(0,1.22,.08),.30,1.36,m,info)
    export('nucleus-vessel','04_NAVE_PRODUCTION/06_central_plaza_dome.png')
