"""Versioned utility architecture for Alpha. Existing assets are read-only inputs.
Source metres; Blender positive Z rotation becomes Three positive Y rotation.
No Rooms, state, routes, or external integrations are authored here.
"""
import ast,pathlib,sys,json,math,bpy,bmesh,shutil
from mathutils import Matrix,Vector
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_alpha_finish.py';tree=ast.parse(source.read_text(encoding='utf-8-sig'));library=[]
for node in tree.body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='reset':break
    library.append(node)
scope={'__file__':str(source),'__name__':'alpha_consolidation_helpers'}
exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),scope)
stage=ROOT/'review/alpha-consolidation/staging';stage.mkdir(parents=True,exist_ok=True)
api=scope['api'];api.update(OUT=stage,SRC=stage);api['META'].clear()
globals().update({k:scope[k] for k in ('reset','empty','mat','cube','tube','torus','cylinder','lathe','export','smooth','palette','finish','kit')})
scope['stage']=stage

def tech_palette():
    return {'metal':mat('AlphaFinishTechTitanium','#667f8d',.34,.72),
      'trim':mat('AlphaFinishTechMachinedMetal','#b1c3c9',.26,.86),
      'shell':mat('AlphaFinishTechCeramic','#c2d0d0',.37,0),
      'dark':mat('AlphaFinishTechGraphite','#182e3a',.74,.12),
      'cyan':mat('AlphaFinishTechCyan','#27bdf0',.38,0,1.4),
      'warm':mat('AlphaFinishTechWarm','#d8bb8a',.48,0,.7),
      'screen':mat('AlphaFinishTechDisplay','#102a38',.32,.04,.06)}

def environmental_insert(root,m):
    # Fits an existing trough. A purposeful environmental utility enclosure,
    # not an empty planter or a new Core object. 1.10x0.57m, 24cm above rim.
    cube('Satin environmental utility body',(0,.035,0),(1.09,.070,.55),m['metal'],root,.023)
    cube('Recessed filtration panel',(-.20,.076,0),(.49,.013,.39),m['dark'],root,.025)
    for i in range(7):cube('Environmental grille blade',(-.40+i*.065,.092,0),(.023,.016,.31),m['trim'],root,0)
    cylinder('Environmental sensor collar',(.30,.083,0),.135,.038,m['trim'],root,vertices=32)
    cylinder('Optical environment sensing disc',(.30,.108,0),.103,.015,m['screen'],root,vertices=32)
    torus('Fine optical status light',(.30,.119,0),.108,.007,m['cyan'],root)
    p=cube('Slanted instrument face',(0,.17,-.22),(.64,.12,.024),m['screen'],root,.018);p.rotation_euler.x=.31
    for i in range(3):cube('Instrument fine data indicator',(-.21+i*.19,.18,-.204),(.055,.044,.006),m['cyan'] if i==0 else m['warm'],root,.004)

# New plaza derives from the approved versioned floor, without changing its file.
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/alpha-finish-landscape.blend'))
targets=[(math.sin(a)*4.35,math.cos(a)*4.35) for a in (.36,3.04)]
removed=0
for obj in list(bpy.context.scene.objects):
    if obj.type!='MESH' or not obj.data.materials:continue
    name=obj.data.materials[0].name
    if not any(role in name for role in ('Leaf','Stem','Soil')):continue
    bm=bmesh.new();bm.from_mesh(obj.data);delete=[]
    for face in bm.faces:
        centre=obj.matrix_world@face.calc_center_median()
        # Blender source x,-z,y. Two greenery pockets retained; two replaced.
        if any(math.hypot(centre.x-x,-centre.y-z)<1.0 for x,z in targets):delete.append(face)
    removed+=len(delete);bmesh.ops.delete(bm,geom=delete,context='FACES');bm.to_mesh(obj.data);bm.free();obj.data.update()
    if not len(obj.data.polygons):bpy.data.objects.remove(obj,do_unlink=True)
root=next(o for o in bpy.context.scene.objects if o.type=='EMPTY' and o.parent is None)
root.name='Alpha Consolidation Plaza';root['visualOnly']=True;root['greenery_pockets']=2;root['environmental_utilities']=2
m=tech_palette()
for i,a in enumerate((.36,3.04)):
    g=empty('Existing trough environmental insert '+str(i),root,(math.sin(a)*4.35,.466,math.cos(a)*4.35));g.rotation_euler.z=a
    environmental_insert(g,m)
finish('alpha-consolidation-plaza')

reset();m=tech_palette();root=empty('Alpha Consolidation Hover Dock');root['visualOnly']=True;root['diameter_m']=.78
lathe('Dock low tapered mineral foundation',[(0,.31),(.03,.39),(.08,.39),(.105,.33)],m['shell'],root,48)
lathe('Dock machined inset rim',[(.076,.352),(.100,.345),(.121,.30)],m['trim'],root,48)
cylinder('Graphite dock pad',(0,.108,0),.297,.020,m['dark'],root,vertices=48)
for i in range(4):
    a=i*math.pi/2;kit.inset_arc('Dock quadrant induction light',.244,.125,a+.08,a+math.pi/2-.08,m['cyan'],.008,root)
    g=empty('Dock functional sector '+str(i),root);g.rotation_euler.z=a
    cube('Dock inset induction contact',(0,.122,.12),(.049,.008,.14),m['trim'],g,.005)
cylinder('Dock identification centre',(0,.122,0),.052,.006,m['screen'],root,vertices=24)
finish('alpha-consolidation-hover-dock')

reset();m=tech_palette();root=empty('Alpha Consolidation Wayfinding');root['visualOnly']=True;root['height_m']=1.16
lathe('Wayfinding stable foot',[(0,.14),(.025,.185),(.055,.17),(.078,.10)],m['metal'],root,32)
cube('Slim wayfinding spine',(0,.56,-.017),(.068,.99,.052),m['trim'],root,.018)
cube('Wayfinding sculpted tablet',(0,1.005,0),(.48,.31,.061),m['shell'],root,.068)
cube('Wayfinding inset display',(0,1.008,.037),(.417,.246,.014),m['screen'],root,.035)
cube('Wayfinding locator lamp',(-.168,.999,.048),(.012,.162,.006),m['cyan'],root,.003)
for i in range(3):cube('Wayfinding panel trace',(-.04+i*.085,.933,.048),(.042,.011,.005),m['trim'],root,.002)
finish('alpha-consolidation-wayfinding')

reset();m=tech_palette();root=empty('Alpha Consolidation Access Union');root['visualOnly']=True;root['source_axis']='local +Z outward'
# A thin architectural join ties the existing vaulted access to the pressure
# envelope and deck. No additional tunnel or endpoint is fabricated.
for sign in (-1,1):
    points=[(sign*2.12,-.08,-.62),(sign*2.10,.28,-.46),(sign*1.96,1.36,-.13),(sign*1.90,2.83,.10)]
    tube('Integrated pressure join spine',points,.045,m['trim'],root)
    cube('Pressure join deck footing',(sign*2.09,-.07,-.38),(.28,.18,.58),m['shell'],root,.05)
    cube('Pressure joint isolation',(sign*2.09,-.164,-.38),(.31,.029,.61),m['dark'],root,.009)
    cube('Join inset locator',(sign*1.92,.51,-.12),(.028,.34,.025),m['cyan'],root,.004)
pts=[(math.sin(-math.pi/2+i*math.pi/32)*1.94,.12+math.cos(-math.pi/2+i*math.pi/32)*3.22,.10) for i in range(33)]
tube('Union continuous pressure seam',pts,.037,m['metal'],root)
tube('Union inner warm reveal',[(x*.985,y-.026,z-.046) for x,y,z in pts],.008,m['warm'],root)
for y in (1.10,1.74):
    for sign in (-1,1):cube('Pressure joint interface plate',(sign*1.96,y,-.042),(.084,.14,.023),m['metal'],root,.016)
finish('alpha-consolidation-access-union')

# Refine the existing access envelope in a new output: no historic file is saved.
# Aperture, inner lining, leaves, threshold and6.06m far anchor remain unchanged.
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/alpha-finish-corridor.blend'))
root=next(o for o in bpy.context.scene.objects if o.type=='EMPTY' and o.parent is None)
root.name='Alpha Consolidation Modular Access';root['visualOnly']=True;root['far_leaf_anchor_m']=6.06;root['refinement']='layered satin fairing, preserved inner pressure aperture'
coat=mat('AlphaFinishTechArchitecturalCoating','#a5bac4',.46,.06)
coat2=mat('AlphaFinishTechSecondaryCoating','#becdd0',.43,.04)
for obj in bpy.context.scene.objects:
    if obj.type!='MESH' or not obj.data.materials or obj.data.materials[0].name.split('.')[0]!='AlphaFinishTitanium':continue
    obj.data.materials.append(coat);obj.data.materials.append(coat2)
    changed_vertices=set()
    for face in obj.data.polygons:
        c=sum((obj.data.vertices[i].co for i in face.vertices),Vector())/len(face.vertices)
        depth=-c.y;radius=(c.x/2.17)**2+((c.z-.12)/3.26)**2
        if c.z>.50 and .24<depth<6.14 and .89<radius<1.12:
            face.material_index=1+(int((depth-.25)/1.465)%2)
            for index in face.vertices:changed_vertices.add(index)
    for index in changed_vertices:
        v=obj.data.vertices[index]
        if v.co.z>2.65:v.co.z=2.65+(v.co.z-2.65)*.78
    obj.data.update()
m=tech_palette()
# Modest repeated service inserts subdivide the broad fairing without creating
# extra tunnel volumes. Thin, fitted geometry rather than floating decoration.
for j in range(4):
    depth=.89+j*1.42
    for sign in (-1,1):
        p=cube('Access shoulder service insert',(sign*1.90,1.81,depth),(.037,.28,.82),m['dark'],root,.009)
        cube('Shoulder fine diagnostic slit',(sign*1.923,1.81,depth-.25),(.009,.12,.035),m['cyan'],root,.002)
    cube('Roof machined service seam',(0,3.272,depth),(.74,.025,.63),m['metal'],root,.012)
    cube('Roof inset panel',(0,3.287,depth),(.53,.006,.42),m['dark'],root,.009)
finish('alpha-consolidation-corridor')

(stage/'architecture-metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8')
for entry in api['META']:
    for ext,destination in [('glb',ROOT/'public/assets/arcadia'),('blend',ROOT/'assets/blender')]:shutil.copy2(stage/(entry['asset']+'.'+ext),destination/(entry['asset']+'.'+ext))
print('ALPHA_CONSOLIDATION_ARCHITECTURE',{'removedBotanicalFaces':removed,'assets':api['META']},flush=True)
