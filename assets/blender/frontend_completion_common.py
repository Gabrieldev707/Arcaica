"""Versioned visual-only completion kit. Never executes historical builders."""
import ast, sys, pathlib, math, json, bpy
from mathutils import Matrix
sys.dont_write_bytecode = True
ROOT = pathlib.Path(__file__).resolve().parents[2]
source = ROOT / 'assets/blender/build_arcadia_assets.py'
tree = ast.parse(source.read_text(encoding='utf-8-sig'))
stop = next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='sys.path.insert')
api = {'__file__':str(source),'__name__':'completion_kit'}
exec(compile(ast.Module(body=tree.body[:stop],type_ignores=[]),str(source),'exec'),api)
globals().update({k:api[k] for k in ('reset','empty','mat','cube','cylinder','sphere','torus','tube','arc','lathe')})
import finish_habitat as kit
kit.install(api)

def palette():
    m = {'shell':mat('CompletionStatic_Polymer','#cbd6d9',.39),
         'dark':mat('CompletionStatic_Rubber','#162c37',.78),
         'metal':mat('CompletionStatic_AnodizedMetal','#3e5663',.38,.76),
         'trim':mat('CompletionStatic_MachinedMetal','#99aeb6',.31,.82),
         'wood':mat('CompletionStatic_Timber','#a9855d',.68),
         'canvas':mat('CompletionStatic_Canvas','#e0d6c3',.89),
         'clay':mat('CompletionStatic_Ceramic','#c3b5a5',.63),
         'seat':mat('CompletionStatic_Upholstery','#405961',.88),
         'soil':mat('CompletionStatic_Soil','#302e27',.95),
         'green':mat('CompletionStatic_Leaf','#386148',.77),
         'leaf2':mat('CompletionStatic_LeafLight','#65845a',.79),
         'leaf3':mat('CompletionStatic_LeafDark','#26473d',.79),
         'screen':mat('CompletionDisplay','#092333',.34,.12,.12),
         'glass':mat('CompletionGlass','#a6c9ce',.16,.03,0,.10),
         'warm':mat('CompletionWarmLED','#eed0a0',.48,0,.65),
         'cyan':mat('CompletionCyanLED','#42b6d1',.42,0,.65)}
    # Existing locally authored grain maps; no network or generated concept art.
    p=m['wood'].node_tree.nodes.get('Principled BSDF')
    image=bpy.data.images.load(str(ROOT/'assets/textures/integrated-refinement/wood-color.png'),check_existing=True)
    image.pack();tex=m['wood'].node_tree.nodes.new('ShaderNodeTexImage');tex.image=image
    m['wood'].node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
    for suffix,kind in [('normal','normal'),('roughness','roughness')]:
        texture=m['wood'].node_tree.nodes.new('ShaderNodeTexImage')
        texture.image=bpy.data.images.load(str(ROOT/f'assets/textures/integrated-refinement/wood-{suffix}.png'),check_existing=True)
        texture.image.colorspace_settings.name='Non-Color';texture.image.pack()
        if kind=='normal':
            normal=m['wood'].node_tree.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.28
            m['wood'].node_tree.links.new(texture.outputs['Color'],normal.inputs['Color']);m['wood'].node_tree.links.new(normal.outputs['Normal'],p.inputs['Normal'])
        else:m['wood'].node_tree.links.new(texture.outputs['Color'],p.inputs['Roughness'])
    for role in ('green','leaf2','leaf3'):m[role].use_backface_culling=False
    return m

def zone(name):
    g=empty(name);g['visualOnly']=True;g['completionZone']=name;return g

def prop_texture(name,file):
    material=mat('CompletionStatic_'+name,'#ffffff',.88)
    image=bpy.data.images.load(str(ROOT/'assets/textures/frontend-completion'/file),check_existing=True);image.pack()
    tex=material.node_tree.nodes.new('ShaderNodeTexImage');tex.image=image
    material.node_tree.links.new(tex.outputs['Color'],material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    return material

def picture(name,x,y,z,width,height,material,parent):
    return kit.mesh(name,[(x-width/2,y-height/2,z),(x+width/2,y-height/2,z),(x+width/2,y+height/2,z),(x-width/2,y+height/2,z)],[(0,1,2,3)],material,parent,[(0,0),(1,0),(1,1),(0,1)])

def room_layout(name):
    return json.loads((ROOT/'src/world/completion/roomLayout.json').read_text(encoding='utf-8'))[name]

def bench(name,x,z,width,depth,m,g,height=.92):
    cube(name+'Top',(x,height,z),(width,.08,depth),m['wood'],g,.035)
    cube(name+'Apron',(x,height-.12,z),(width-.10,.10,depth-.10),m['metal'],g,.018)
    for sx in (-1,1):
        cube(name+'Pedestal',(x+sx*(width/2-.14),height*.46,z),(.12,height-.12,depth-.12),m['shell'],g,.028)
        cube(name+'Foot',(x+sx*(width/2-.14),.075,z),(.25,.045,depth+.04),m['metal'],g,.018)
    cube(name+'CableChannel',(x,height-.24,z-depth*.38),(width-.25,.065,.07),m['dark'],g,.01)

def shelving(name,x,z,width,m,g):
    cube(name+'Back',(x,1.2,z),(width,1.72,.07),m['wood'],g,.025)
    for sx in (-1,1):cube(name+'End',(x+sx*width*.48,1.2,z+.13),(.055,1.72,.30),m['shell'],g,.016)
    for i in range(4):
        y=.47+i*.43;cube(name+'Shelf',(x,y,z+.14),(width-.1,.055,.30),m['wood'],g,.013)
        cube(name+'TaskEdge',(x,y+.04,z+.03),(width-.15,.009,.009),m['warm'],g,.003)

def plant(name,x,z,m,g,scale=.66):
    # Existing Room shell deck is at .373m, not the habitat origin.
    # Reuse the approved continuous frond technique, reducing wire-like pinnae.
    import command_final_art as botanical
    botanical.install({**api,'mesh':kit.mesh,'texture_material':kit.texture_material})
    if 'leaf_final' not in m:
        m['leaf_final']=kit.texture_material('CompletionStatic_BotanicalLeaf','botanical-leaf.png',.68,0)
        m['leaf_final'].use_backface_culling=False
    return botanical.foliage(name,x,z,.373,{**m,'furniture':m['shell']},scale,g,'broad')

def export(room,version='v1',global_static=False,cross_zone_materials=(),batch_opaque=False):
    name=f'completion-{version}-{room}';blend=ROOT/'assets/blender'/f'{name}.blend';glb=ROOT/'public/assets/arcadia'/f'{name}.glb'
    assert not blend.exists() and not glb.exists(), 'Preserve iterations: increment --version before rebuilding'
    bpy.context.view_layer.update();batches={}
    for o in list(bpy.context.scene.objects):
        if o.type!='MESH':continue
        for modifier in list(o.modifiers):
            bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=modifier.name)
        # Zone metadata stays inspectable; moving pivots retain their transforms.
        par=o.parent
        shared=len(o.data.materials)==1 and o.data.materials[0].name in cross_zone_materials
        if batch_opaque and len(o.data.materials)==1:
            material=o.data.materials[0]
            shader=material.node_tree.nodes.get('Principled BSDF') if material.use_nodes else None
            # Keep transparent surfaces separately sorted, and the actual ceramic
            # sculpture/maquette geometry owned by the four Atelier zones.
            eligible=material.name!='CompletionDisplay' and not (room=='atelier' and material.name=='CompletionStatic_Ceramic')
            shared |= bool(eligible and shader and shader.inputs['Alpha'].default_value>=.999 and not shader.inputs['Alpha'].is_linked)
        while par and not par.get('completionPivot') and (global_static or shared or not par.get('completionZone')):par=par.parent
        transform=o.matrix_world.copy();o.parent=par
        local=(par.matrix_world.inverted()@transform) if par else transform
        o.data.transform(local);o.matrix_world=par.matrix_world.copy() if par else Matrix.Identity(4)
        if par:o.matrix_parent_inverse=Matrix.Identity(4);o.matrix_basis=Matrix.Identity(4)
        if len(o.data.materials)==1:batches.setdefault((o.data.materials[0].name,par.name if par else ''),[]).append(o)
    for (material,parent),objects in batches.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        if len(objects)>1:bpy.ops.object.join()
        bpy.context.object.name='CompletionBatch_'+material+'_'+parent
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_extras=True,export_cameras=False,export_lights=False,export_animations=False)
    print(json.dumps({'asset':name,'blend':str(blend),'glb':str(glb),'metres':True,'versioned':True}))

def version():
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    return args[args.index('--version')+1] if '--version' in args else 'v1'
