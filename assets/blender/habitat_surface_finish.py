"""Final material calibration after inspecting real R3F screenshots."""
import bpy,pathlib

FINISH={
 'HabitatAnodized':('#9ca8ae',.42,.55,None),
 'HabitatMachined':('#b0b8bc',.35,.65,None),
 'HabitatGasket':('#596269',.86,.05,None),
 'HabitatCyan':('#8cdbed',.42,0,1.25),
 'HabitatWarm':('#ffddb3',.48,0,1.0),
 'CoreEnergy':('#286d91',.36,.08,.65),
}
def finish_scene(scene):
    root=pathlib.Path(__file__).resolve().parents[2]
    materials={obj.data.materials[0] for obj in scene.objects if obj.type=='MESH' and obj.data.materials}
    for material in materials:
        p=material.node_tree.nodes.get('Principled BSDF')
        if material.name in FINISH:
            color,rough,metal,emission=FINISH[material.name]
            srgb=[int(color[i:i+2],16)/255 for i in (1,3,5)];linear=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in srgb]
            p.inputs['Base Color'].default_value=(*linear,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
            if emission is not None:p.inputs['Emission Color'].default_value=(*linear,1);p.inputs['Emission Strength'].default_value=emission
        # Rebind authored roughness maps, including newly packed source files.
        for node in material.node_tree.nodes:
            if node.type!='TEX_IMAGE' or not node.image:continue
            name=pathlib.Path(node.image.filepath).name
            if name=='mineral-roughness.png':
                node.image=bpy.data.images.load(str(root/'assets/textures/habitat-refinement'/name),check_existing=False);node.image.colorspace_settings.name='Non-Color';node.image.pack()
