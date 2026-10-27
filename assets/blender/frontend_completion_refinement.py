"""Real finish geometry shared by the four user-reopened Rooms."""
import math,bpy
from frontend_completion_common import kit,mat,lathe,torus,cylinder,cube,tube,empty

def rounded_slab(name,p,size,radius,material,parent,upright=False):
    x,y,z=p;w,h,d=size;r=min(radius,w/2-.001,d/2-.001);outline=[]
    for cx,cz,start in [(w/2-r,d/2-r,0),(-w/2+r,d/2-r,90),(-w/2+r,-d/2+r,180),(w/2-r,-d/2+r,270)]:
        for i in range(9):
            a=math.radians(start+i*90/8);outline.append((cx+math.cos(a)*r,cz+math.sin(a)*r))
    n=len(outline);verts=[(x+xx,y+zz,z+dy) if upright else (x+xx,y+dy,z+zz) for dy in (-h/2,h/2) for xx,zz in outline]
    faces=[tuple(range(n)),tuple(reversed(range(n,n*2)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    if upright:faces=[tuple(reversed(face)) for face in faces]
    uv=[(xx/w+.5,zz/d+.5) for dy in (-h/2,h/2) for xx,zz in outline]
    obj=kit.mesh(name,verts,faces,material,parent,uv)
    for polygon in obj.data.polygons:polygon.use_smooth=len(polygon.vertices)==4
    return obj

def rounded_panel(name,p,size,radius,material,parent):
    return rounded_slab(name,p,(size[0],size[2],size[1]),radius,material,parent,True)

def flask(name,x,y,z,m,parent,kind='flask',colour=None):
    # Real outer and inner contours with open mouths, not solid cylinder props.
    if kind=='tube':profile=[(0,.021),(.014,.026),(.16,.026),(.172,.027),(.172,.021),(.020,.021),(.014,.014)]
    elif kind=='beaker':profile=[(0,.058),(.012,.067),(.18,.067),(.19,.069),(.19,.061),(.018,.061),(.012,.051)]
    else:profile=[(0,.043),(.018,.068),(.055,.084),(.10,.080),(.16,.031),(.235,.029),(.245,.034),(.245,.024),(.17,.024),(.11,.071),(.055,.075),(.025,.060)]
    obj=lathe(name,profile,m['labglass'],parent,32);obj.location=(x,-z,y)
    radius=.018 if kind=='tube' else .05
    liquid=cylinder(name+'Fluid',(x,y+(.06 if kind=='tube' else .05),z),radius,.07,m[colour or 'bluefluid'],parent,vertices=24)
    liquid['visualOnly']=True
    torus(name+'Meniscus',(x,y+.095,z),radius*.96,.0015,m[colour or 'bluefluid'],parent)
    return obj

def science_materials(m):
    m['labglass']=mat('CompletionGlassScientific','#b1dbec',.12,0,0,.30)
    m['bluefluid']=mat('CompletionStatic_ReagentCobalt','#2864ae',.27,0,0,.82)
    m['tealfluid']=mat('CompletionStatic_ReagentTeal','#209d93',.26,0,0,.82)
    m['amberfluid']=mat('CompletionStatic_ReagentAmber','#dd9632',.29,0,0,.82)
    return m

def micro_drawers(name,x,y,z,width,m,parent,accent=None):
    for i in range(3):
        yy=y+i*.18;rounded_slab(name+'Front',(x,yy,z),(width,.145,.045),.07,m['shell'],parent)
        tube(name+'Pull',[(x-width*.24,yy+.028,z+.035),(x+width*.24,yy+.028,z+.035)],.010,m['metal'],parent)
        if accent:cube(name+'Index',(x-width*.37,yy,z+.034),(.025,.055,.005),accent,parent,.004)
