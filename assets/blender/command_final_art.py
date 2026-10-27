"""Command-only finishing helpers. Same approved props/layout, refined surfaces."""
import math,random,bpy
from mathutils import Vector

def install(api):
    globals().update({k:api[k] for k in ('mat','mesh','empty','cylinder','torus','tube','cube','texture_material','ROOT')})

def finish_palette(api,m):
    install(api)
    m['furniture']=mat('FurniturePolymer','#e5eaf0',.24,0)
    m['coat']=mat('ArchitecturalCoating','#bdc8ce',.43,.18)
    m['gasket']=mat('WindowGasket','#263844',.72,0)
    m['leaf_final']=texture_material('BotanicalLeaf','botanical-leaf.png',.48,0)
    m['leaf_final'].use_backface_culling=False
    p=m['leaf_final'].node_tree.nodes.get('Principled BSDF');nodes=m['leaf_final'].node_tree.nodes;links=m['leaf_final'].node_tree.links
    tex=nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(ROOT/'assets/textures/botanical-normal.png'),check_existing=True);tex.image.colorspace_settings.name='Non-Color';tex.image.pack()
    normal=nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.45
    links.new(tex.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],p.inputs['Normal'])
    for name in ('left','right','front'):m['operator_'+name]=texture_material('OperatorDisplay_'+name,'operator-'+name+'.png',.25,0,.65)
    m['_final']=True
    p=m['glass'].node_tree.nodes.get('Principled BSDF');p.inputs['Metallic'].default_value=0;p.inputs['Roughness'].default_value=.065;p.inputs['Alpha'].default_value=.13
    p=m['seat'].node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.17,.25,.31,1)
    p=m['map'].node_tree.nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=.65;p.inputs['Metallic'].default_value=0;p.inputs['Emission Strength'].default_value=1.45
    for node in m['map'].node_tree.nodes:
        if node.type=='TEX_IMAGE':node.image=bpy.data.images.load(str(ROOT/'assets/textures/command-hologram.png'),check_existing=True);node.image.pack()
    return m

def blade(name,points,width,m,par,fern=False):
    # One curved surface per frond, continuous UVs and veins; no wire scaffold.
    vs=[];uv=[];a,b,c=[Vector(p) for p in points];side=Vector((c.z-a.z,0,a.x-c.x)).normalized()
    for j in range(19):
        t=j/18;center=(1-t)**2*a+2*(1-t)*t*b+t*t*c
        taper=math.sin(math.pi*t)**.65
        if fern:taper*=.62+.38*abs(math.sin(t*math.pi*8))
        for k in range(5):
            s=(k-2)/2;p=center+side*s*width*taper;p.y-=abs(s)**1.5*width*taper*.33
            p.y+=math.sin(t*math.pi*2+s)*width*.06
            vs.append(tuple(p));uv.append((k/4,t))
    o=mesh(name,vs,[(j*5+k,j*5+k+1,(j+1)*5+k+1,(j+1)*5+k) for j in range(18) for k in range(4)],m,par,uv)
    for face in o.data.polygons:face.use_smooth=True

def foliage(name,x,z,y,m,scale=1,par=None,kind='broad'):
    g=empty(name,par,(x,y,z));rng=random.Random(name)
    cylinder('Glazed ceramic pot',(0,.13*scale,0),.23*scale,.26*scale,m['furniture'],g,r2=.19*scale,vertices=32)
    cylinder('Recessed soil',(0,.247*scale,0),.205*scale,.012*scale,m['soil'],g,vertices=24)
    torus('Planter rolled lip',(0,.255*scale,0),.219*scale,.01*scale,m['furniture'],g)
    for i in range(9 if kind=='palm' else 11):
        a=i*2.399+rng.uniform(-.12,.12);h=rng.uniform(.48,.89)*scale;r=rng.uniform(.27,.47)*scale
        dx,dz=math.sin(a),math.cos(a);start=(dx*.025*scale,.245*scale,dz*.025*scale)
        neck=(dx*r*.12,.245*scale+h*.46,dz*r*.12)
        end=(dx*r,.245*scale+h*(.72 if kind=='palm' else .81),dz*r)
        tube('Tapered petiole',[start,neck],.0025*scale,m['leaf3'],g)
        crest=(dx*r*.40,.245*scale+h*1.15,dz*r*.40)
        blade('Living fern frond' if kind=='palm' else 'Living broad leaf',[neck,crest,end],(.07 if kind=='palm' else .105)*scale,m['leaf_final'],g,kind=='palm')
    return g

def trims(api,m,root):
    install(api)
    # Manufacturing detail on existing columns, floor/platform and screen bezel.
    for i in range(7):
        a=math.pi*.5+i*math.pi/6;x,z=math.sin(a)*3.06,math.cos(a)*3.06
        for yy in (.60,2.84):
            foot=cube('Column machined collar',(x,yy,z),(.115,.05,.215),m['coat'],root,.012);foot.rotation_euler.z=-a
        for yy in (.76,2.62):
            bolt=cylinder('Flush fastener',(x*.986,yy,z*.986),.008,.006,m['chrome'],root,vertices=12);bolt.rotation_euler.x=math.pi/2;bolt.rotation_euler.z=-a
        gasket=cube('Glazing recessed gasket',(x*.996,1.73,z*.996),(.022,2.19,.198),m['gasket'],root,.008);gasket.rotation_euler.z=-a
    for r,y in ((3.16,.275),(3.195,.085)):
        torus('Platform precision trim',(0,y,0),r,.012,m['chrome'],root)
    for i in range(12):
        a=i*math.tau/12
        tube('Deck radial seam',[(math.sin(a)*2.23,.328,math.cos(a)*2.23),(math.sin(a)*3.09,.328,math.cos(a)*3.09)],.0022,m['coat'],root)
    for i in range(18):
        a=math.pi-.48+i*.96/17
        cube('Wall ventilation slot',(math.sin(a)*2.985,.455,math.cos(a)*2.985),(.033,.026,.018),m['gasket'],root,.004)
    for side in (-1,1):
        # Front guardrail glazing clips make thickness and mounting readable.
        a0,a1=(.22,1.57) if side==1 else (-1.57,-.22)
        for j in range(5):
            a=a0+(a1-a0)*j/4
            for yy in (.47,1.03):
                clip=cube('Glass clamp',(math.sin(a)*3.08,yy,math.cos(a)*3.08),(.065,.055,.035),m['chrome'],root,.008);clip.rotation_euler.z=-a
