"""Refinement of approved dome/plaza. Static visual props, not entities/state.
Source metres. Existing footprints, eight rear bays and open front remain.
"""
import bpy,math,random
from mathutils import Vector
import finish_habitat as kit

def install(api):
    kit.install(api)
    globals().update({k:api[k] for k in ('ROOT','reset','mat','xyz','parent','empty','smooth','cube','cylinder','torus','tube','arc','lathe','export')})

def textured(name,prefix,color='#ffffff',rough=.6,metal=0):
    material=mat(name,color,rough,metal);p=material.node_tree.nodes.get('Principled BSDF');nodes=material.node_tree.nodes;links=material.node_tree.links
    for role,socket in [('color','Base Color'),('roughness','Roughness'),('normal','Normal')]:
        t=nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(ROOT/'assets/textures/integrated-refinement'/('walk-color.png' if name=='HabitatWalkway' and role=='color' else prefix+'-'+role+'.png')),check_existing=True);t.image.pack()
        if role!='color':t.image.colorspace_settings.name='Non-Color'
        if role=='normal':
            normal=nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.32 if prefix!='leaf' else .48
            links.new(t.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],p.inputs[socket])
        elif role=='roughness':
            sep=nodes.new('ShaderNodeSeparateColor');links.new(t.outputs['Color'],sep.inputs['Color']);links.new(sep.outputs['Green'],p.inputs[socket])
        else:links.new(t.outputs['Color'],p.inputs[socket])
    return material

def palette():
    return {'deck':textured('HabitatMineral','mineral'),
      'walk':textured('HabitatWalkway','mineral','#ffffff',.6),
      'metal':mat('HabitatAnodized','#6d7a84',.38,.82),
      'dark':mat('HabitatGasket','#26323a',.83,.08),
      'shell':mat('HabitatPolymer','#c9ceca',.49,0),
      'trim':mat('HabitatMachined','#9fa9ad',.30,.85),
      'led':mat('HabitatCyan','#7ecbdf',.42,0,.7),
      'warm':mat('HabitatWarm','#ffddb3',.48,0,.75),
      'glass':mat('HabitatGlass','#b6c8d1',.14,.05,0,.115),
      'wood':textured('HabitatWood','wood'),
      'soil':mat('HabitatSoil','#303c2c',.97),
      'leaf':textured('HabitatLeaf','leaf'),
      'leaf_light':textured('HabitatLeafLight','leaf','#dcebc9'),
      'stem':mat('HabitatStem','#496345',.86),
      'screen':mat('HabitatSignGlass','#162c3b',.28,.06,.08)}

def flat_mesh(name,verts,faces,material,par,uv=None):return kit.mesh(name,verts,faces,material,par,uv)
def annulus(name,inner,outer,y,a0,a1,material,par,steps=48):
    vs=[];uv=[]
    for i in range(steps+1):
        a=a0+(a1-a0)*i/steps
        for r in (inner,outer):
            x,z=math.sin(a)*r,math.cos(a)*r;vs.append((x,y,z));uv.append((x/2.8,z/2.8))
    return flat_mesh(name,vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(steps)],material,par,uv)

def inset_arc(name,r,y,a0,a1,material,width,par):
    # A recessed luminous ribbon, not a 48-section round pipe per short segment.
    steps=max(3,int(abs(a1-a0)*r/.18))
    return annulus(name,r-width,r+width,y,a0,a1,material,par,steps)

def curved_leaf(name,start,end,width,material,par,roll=0,fern=False):
    a,b=Vector(start),Vector(end);d=b-a;side=Vector((d.z,0,-d.x)).normalized()
    if side.length<.001:side=Vector((1,0,0))
    vs=[];uv=[]
    for i in range(13):
        t=i/12;c=a+d*t;c.y+=math.sin(t*math.pi)*d.length*.19
        width_at=math.sin(t*math.pi)**.7*width
        if fern:width_at*=.74+.26*abs(math.sin(t*math.pi*9))
        for j in range(5):
            lateral=(j-2)/2;p=c+side*lateral*width_at
            p.y-=abs(lateral)**1.7*width_at*.35;p.y+=lateral*math.sin(t*math.pi)*roll
            vs.append(tuple(p));uv.append((j/4,t))
    leaf=flat_mesh(name,vs,[(i*5+j,i*5+j+1,(i+1)*5+j+1,(i+1)*5+j) for i in range(12) for j in range(4)],material,par,uv);smooth(leaf)
    material.use_backface_culling=False

def foliage(name,x,y,z,m,par,scale=1,kind='broad',pot=True):
    g=empty(name,par,(x,y,z));rng=random.Random(name);g.rotation_euler.z=rng.uniform(-.7,.7)
    if pot:
        lathe('Satin planter',[(0,.17*scale),(.03*scale,.18*scale),(.22*scale,.23*scale),(.245*scale,.232*scale),(.254*scale,.218*scale)],m['shell'],g,24)
        torus('Planter rim',(0,.25*scale,0),.22*scale,.009*scale,m['trim'],g)
        cylinder('Planter soil',(0,.245*scale,0),.211*scale,.008*scale,m['soil'],g,vertices=24)
    base=.245*scale if pot else 0
    for i in range(12 if kind=='broad' else 7):
        angle=i*2.399+rng.uniform(-.17,.17);sx,sz=math.sin(angle),math.cos(angle)
        height=rng.uniform(.38,.82)*scale;reach=rng.uniform(.24,.50)*scale
        start=(sx*.025*scale,base,sz*.025*scale)
        if kind=='broad':
            end=(sx*reach,base+height*.8,sz*reach)
            stem_end=(sx*reach*.32,base+height*.42,sz*reach*.32)
            tube('Leaf petiole',[start,stem_end],.0035*scale,m['stem'],g)
            curved_leaf('Organic foliage',stem_end,end,rng.uniform(.08,.14)*scale,m['leaf_light'] if i%3==0 else m['leaf'],g,rng.uniform(-.08,.08)*scale)
        else:
            # Continuous fern silhouette, instead of many floating pinnae/sticks.
            end=(sx*reach*1.13,base+height*.74,sz*reach*1.13)
            stem_end=(sx*reach*.12,base+height*.28,sz*reach*.12)
            tube('Fern petiole',[start,stem_end],.0028*scale,m['stem'],g)
            curved_leaf('Living fern frond',stem_end,end,.08*scale,m['leaf_light'] if i%3==0 else m['leaf'],g,rng.uniform(-.06,.06)*scale,True)
    return g

def beam(name,points,width,depth,m,par):
    # Chamfered rectangular section following the arch, unlike a round pipe.
    profile=[(-.5,-.32),(-.32,-.5),(.32,-.5),(.5,-.32),(.5,.32),(.32,.5),(-.32,.5),(-.5,.32)]
    vs=[]
    for i,p in enumerate(points):
        tangent=Vector(points[min(i+1,len(points)-1)])-Vector(points[max(0,i-1)])
        tangent.normalize();side=Vector((-p[2],0,p[0])).normalized()
        if side.length<.01:side=Vector((1,0,0))
        normal=tangent.cross(side).normalized()
        for u,v in profile:vs.append(tuple(Vector(p)+side*u*width+normal*v*depth))
    faces=[tuple(range(7,-1,-1))]
    for i in range(len(points)-1):
        for j in range(8):faces.append((i*8+j,i*8+(j+1)%8,(i+1)*8+(j+1)%8,(i+1)*8+j))
    faces.append(tuple((len(points)-1)*8+j for j in range(8)))
    return flat_mesh(name,vs,faces,m,par)

def social_bench(name,x,z,angle,m,par,length=1.72):
    g=empty(name,par,(x,.01,z));g.rotation_euler.z=angle
    for xx in (-length*.37,length*.37):
        cube('Bench metal support',(xx,.19,0),(.11,.36,.40),m['metal'],g,.022)
        cube('Support polymer fairing',(xx,.25,0),(.17,.32,.43),m['shell'],g,.025)
    for i in range(4):cube('Warm wood seat',(0,.425,-.15+i*.10),(length,.065,.084),m['wood'],g,.014)
    for i in range(3):cube('Warm wood back',(0,.60+i*.075,-.245),(length,.055,.06),m['wood'],g,.009)
    for xx in (-length*.49,length*.49):tube('Bench armrest',[(xx,.43,.13),(xx,.62,.12),(xx,.65,-.15)],.015,m['trim'],g)
    cube('Recessed courtesy light',(0,.335,.21),(length*.75,.012,.008),m['warm'],g,.002)
    return g

def build_habitat(api):
    print('Habitat refinement: architecture and planting',flush=True)
    install(api);reset();m=palette();root=empty('VesselHabitat');root['unit']='metre';root['cutaway']='approved rear dome; front and top remain open for spatial navigation';root['visual_pass']='integrated-refinement'
    cylinder('Habitat foundation',(0,-.16,0),12,.22,m['metal'],root,vertices=128)
    cylinder('Deck substructure',(0,-.035,0),11.94,.055,m['dark'],root,vertices=128)
    # Narrow real gaps reveal a graphite substrate. Existing room footprints unchanged.
    for band,(inner,outer) in enumerate([(0,3.35),(3.38,6.35),(6.38,9.90),(9.93,11.84)]):
        for i in range(24):
            a=i*math.tau/24;annulus('Mineral deck module',inner,outer,.001,a+.001,a+math.tau/24-.001,m['walk'] if band==3 else m['deck'],root,6)
    vs=[];uv=[]
    for i in range(129):
        a=i*math.tau/128
        for r,y in ((3.31*1.12,.197),(3.66*1.12,.071)):
            x,z=math.sin(a)*r,math.cos(a)*r;vs.append((x,y,z));uv.append((x/2.8,z/2.8))
    flat_mesh('Plaza level transition',vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(128)],m['walk'],root,uv)
    annulus('Perimeter circulation inlay',10.26,10.36,.006,0,math.tau,m['metal'],root,128)
    annulus('Gallery inner border',9.93,10.04,.007,0,math.tau,m['trim'],root,128)
    for r in (10.44,11.77):
        for i in range(24):inset_arc('Recessed guidance light',r,.015,i*math.tau/24+.025,(i+1)*math.tau/24-.025,m['led'],.018,root)
    positions=[(-6,-3.4),(5.5,-4.3),(-6.2,4),(0,7.2),(6.2,3.4)]
    for i,(x,z) in enumerate(positions):
        length=math.hypot(x,z);a=math.atan2(x,z);g=empty('Approved access '+str(i),root,(x/2,0,z/2));g.rotation_euler.z=a
        cube('Access metal undercut',(0,.025,0),(1.63,.05,length),m['metal'],g,.018)
        cube('Access mineral surface',(0,.057,0),(1.48,.027,length-.04),m['walk'],g,.014)
        for sign in (-1,1):
            cube('Access graphite edge',(sign*.77,.055,0),(.04,.012,length),m['dark'],g,.003)
            for j in range(int(length/.9)):
                cube('Embedded access LED',(sign*.70,.074,-length/2+.5+j*.9),(.030,.006,.66),m['led'],g,.002)
        # Existing simple plant proxies replaced at precisely their visual anchors.
        if i:
            for sign in (-1,1):foliage('Room-edge botanical '+str(i)+str(sign),x+sign*1.7,.35,z-1.1,m,root,.95,'broad')
    start,end=math.pi*.52,math.pi*1.48
    for i in range(9):
        a=start+(end-start)*i/8;points=[]
        for j in range(49):
            t=j*math.acos(1.7/11.7)/48;points.append((math.sin(a)*11.7*math.cos(t),.32+8.8*math.sin(t),math.cos(a)*11.7*math.cos(t)))
        beam('Load bearing dome arch',points,.24,.32,m['metal'],root)
        inset=[(p[0]*.993,p[1]-.035,p[2]*.993) for p in points]
        tube('Structural soft cove',inset,.009,m['warm'],root)
        x,z=math.sin(a)*11.7,math.cos(a)*11.7
        foot=cube('Dome foot bracket',(x,.30,z),(.46,.60,.42),m['shell'],root,.055);foot.rotation_euler.z=-a
        gasket=cube('Foot isolation pad',(x,.021,z),(.50,.027,.45),m['dark'],root,.012);gasket.rotation_euler.z=-a
        for yy in (.18,.43):
            cap=cube('Foot inspection panel',(x*.979,yy,z*.979),(.26,.13,.025),m['trim'],root,.012);cap.rotation_euler.z=-a
    for i in range(8):
        a0=start+i*(end-start)/8+.015;a1=start+(i+1)*(end-start)/8-.015
        kit.band('Vertical gallery glazing',11.69,.56,2.87,a0,a1,m['glass'],root)
        kit.band('Gallery architectural base',11.71,.05,.49,a0,a1,m['metal'],root,.10)
        for j,(t0,t1) in enumerate([(.30,.62),(.635,.97),(.985,1.415)]):
            vs=[];faces=[]
            for yy in range(10):
                t=t0+(t1-t0)*yy/9
                for xx in range(9):
                    a=a0+(a1-a0)*xx/8;vs.append((math.sin(a)*11.7*math.cos(t),.32+8.8*math.sin(t),math.cos(a)*11.7*math.cos(t)))
            for yy in range(9):
                for xx in range(8):n=yy*9+xx;faces.append((n,n+1,n+10,n+9))
            smooth(flat_mesh('Large curved pressure glazing',vs,faces,m['glass'],root))
        for t in (.30,.627,.977,1.415):
            r=11.7*math.cos(t);y=.32+8.8*math.sin(t)
            arc('Glazing gasket',r,y,a0,a1,m['dark'],.024,root)
            arc('Glazing metal frame',r,y+.014,a0,a1,m['trim'],.035,root)
        arc('Gallery handrail',11.65,2.99,a0,a1,m['trim'],.035,root)
        arc('Gallery functional cove',11.62,.50,a0,a1,m['led'],.009,root)
    for i in range(9):
        a=start+(end-start)*i/8
        for t in (.30,.627,.977):
            r=11.7*math.cos(t);yy=.32+8.8*math.sin(t)
            collar=cube('Arch glazing saddle',(math.sin(a)*r,yy,math.cos(a)*r),(.34,.17,.22),m['trim'],root,.025);collar.rotation_euler.z=-a
        foot_led=cube('Foot architectural beacon',(math.sin(a)*11.49,.51,math.cos(a)*11.49),(.19,.012,.02),m['led'],root,.003);foot_led.rotation_euler.z=-a
    torus('Compression crown',(0,9.025,0),1.70,.08,m['metal'],root)
    torus('Crown gasket',(0,8.984,0),1.67,.022,m['dark'],root)
    for i in range(8):
        a=.56*math.pi+i*.88*math.pi/7;x,z=math.sin(a)*10.92,math.cos(a)*10.92
        g=empty('Gallery planter '+str(i),root,(x,.01,z));g.rotation_euler.z=-a
        cube('Mineral planted enclosure',(0,.24,0),(1.70,.48,.57),m['shell'],g,.12)
        cube('Integrated garden soil',(0,.485,0),(1.49,.013,.39),m['soil'],g,.015)
        for xx in (-.50,0,.50):foliage('Gallery foliage '+str(i)+str(xx),xx,.49,0,m,g,.85,'broad',False)
        if i%2==0:social_bench('Gallery bench '+str(i),x*.948,z*.948,-a,m,root)
    for i in range(10):
        a=i*math.tau/10+.15;foliage('Habitat botanical '+str(i),math.sin(a)*9.85,.015,math.cos(a)*9.85,m,root,1.25,'palm' if i%3==0 else 'broad')
    print('Habitat refinement: batching + baked AO + GLB',flush=True)
    export('vessel-habitat','04_NAVE_PRODUCTION/06_central_plaza_dome.png')

def build_plaza(api):
    print('Plaza refinement: core and social space',flush=True)
    install(api);reset();m=palette();root=empty('NucleusVessel');root['canonical_height_m']=8;root['visual_pass']='integrated-refinement';root['reference']='06_central_plaza_dome';root.scale.x=1.12;root.scale.y=1.12;root['plaza_diameter_factor']=1.12
    cylinder('Plaza foundation',(0,.20,0),7.2,.4,m['metal'],root,vertices=128)
    cylinder('Graphite expansion layer',(0,.406,0),7.15,.018,m['dark'],root,vertices=128)
    for i in range(24):
        a=i*math.tau/24
        for inner,outer in [(0,2.30),(2.33,5.03),(5.06,7.12)]:annulus('Plaza mineral modules',inner,outer,.421,a+.002,a+math.tau/24-.002,m['deck'],root,5)
    for inner,outer in [(2.27,2.33),(4.80,5.03),(6.88,7.10)]:annulus('Plaza circulation metal inlay',inner,outer,.428,0,math.tau,m['trim'],root,96)
    for r in (2.35,5.06,6.82):
        for i in range(12):inset_arc('Plaza guidance segments',r,.437,i*math.tau/12+.06,(i+1)*math.tau/12-.06,m['led'],.020,root)
    lathe('Core podium',[(.42,1.97),(.47,1.97),(.53,1.83),(.59,1.83),(.63,1.62),(.71,1.62),(.76,1.42)],m['shell'],root,96)
    lathe('Podium metal reveal',[(.52,1.82),(.55,1.85),(.58,1.85),(.60,1.78)],m['metal'],root,96)
    torus('Podium architectural light',(0,.605,0),1.74,.015,m['led'],root)
    lathe('Core machined base',[(.76,1.31),(.84,1.34),(1.02,1.31),(1.13,1.15),(1.31,1.13)],m['metal'],root,80)
    for i in range(16):
        a=i*math.tau/16
        g=empty('Core service sector',root);g.rotation_euler.z=a
        cube('Base service inset',(0,.985,1.31),(.12,.13,.027),m['dark'],g,.012)
        cube('Base service lamp',(0,1.00,1.335),(.06,.008,.006),m['warm'],g,.002)
    sleeve=mat('CoreGlass','#9bb5c4',.16,.03,0,.07)
    energy=mat('CoreEnergy','#63cfff',.32,0,.35,.022)
    cylinder('Pressure energy sleeve',(0,4.07,0),1.04,5.50,sleeve,root,vertices=64)
    cylinder('Energy optical column',(0,4.07,0),.70,5.46,energy,root,vertices=48)
    for yy in (1.36,6.73):
        cylinder('Energy emitter plate',(0,yy,0),.88,.045,m['dark'],root,vertices=48)
        torus('Emitter focus ring',(0,yy+.03,0),.72,.022,m['led'],root)
    for i in range(12):
        a=i*math.tau/12;x,z=math.sin(a)*1.01,math.cos(a)*1.01
        cylinder('Core luminous channel',(x,4.07,z),.008,5.46,m['led'],root,vertices=8)
        for yy in (1.47,6.65):
            g=empty('Channel coupling',root,(x,yy,z));g.rotation_euler.z=-a
            cube('Channel collar',(0,0,0),(.065,.12,.052),m['trim'],g,.013)
    for yy in (1.35,6.79):
        torus('Core collar metal',(0,yy,0),1.10,.048,m['trim'],root)
        torus('Core isolation ring',(0,yy+.04,0),1.06,.014,m['dark'],root)
    for yy in (1.4,6.73):
        torus('Core polymer annular collar',(0,yy,0),1.20,.075,m['shell'],root)
        torus('Core collar light',(0,yy+.04,0),1.10,.012,m['led'],root)
    lathe('Approved halo crown',[(6.91,1.08),(7.08,1.24),(7.18,1.80),(7.29,1.88),(7.39,1.86),(7.46,1.44),(7.65,1.44),(7.78,1.28),(8,1.28)],m['shell'],root,96)
    lathe('Halo underside metal',[(7.10,1.29),(7.16,1.72),(7.19,1.72)],m['metal'],root,96)
    for yy,rr in ((7.19,1.71),(7.48,1.44),(7.80,1.26)):torus('Crown inset light',(0,yy,0),rr,.012,m['led'],root)
    for i in range(6):
        a=i*math.tau/6
        kit.band('Curved bench enclosure',5.56,.43,1.22,a+.16,a+.60,m['shell'],root,.42)
        kit.band('Curved bench back',5.92,1.23,1.92,a+.16,a+.60,m['shell'],root,.10)
        for j in range(4):annulus('Curved warm seat slat',5.17+j*.12,5.26+j*.12,1.25,a+.17,a+.59,m['wood'],root,16)
        inset_arc('Bench warm courtesy light',5.22,.80,a+.20,a+.56,m['warm'],.012,root)
        for offset in (.22,.44,.58):foliage('Plaza organic planter '+str(i)+str(offset),math.sin(a+offset)*6.70,.43,math.cos(a+offset)*6.70,m,root,1.25,'palm' if i%3==0 else 'broad')
        if i%2==0:
            # Retain the three approved information props; no new functional controls.
            g=empty('Existing information prop '+str(i),root,(math.sin(a+.80)*5.25,.43,math.cos(a+.80)*5.25));g.rotation_euler.z=-a-.80
            cube('Information support',(0,.10,0),(.46,.20,.34),m['metal'],g,.04)
            cube('Information body',(0,1.07,0),(.39,1.80,.12),m['shell'],g,.04)
            cube('Information illustration',(0,1.22,.071),(.29,1.32,.006),m['screen'],g,.02)
            for j in range(3):torus('Illustrative orbit',(0,1.36-j*.29,.078),.07,.002,m['led'],g,True)
    print('Plaza refinement: batching + baked AO + GLB',flush=True)
    # Bake horizontal layout scale once; old exporter expects identity root.
    from mathutils import Matrix
    bpy.context.view_layer.update()
    transforms=[(o,o.matrix_world.copy()) for o in bpy.context.scene.objects if o.type=='MESH']
    root.scale=(1,1,1);bpy.context.view_layer.update()
    for o,matrix in transforms:o.matrix_world=matrix
    bpy.context.view_layer.update()
    export('nucleus-vessel','04_NAVE_PRODUCTION/06_central_plaza_dome.png')
