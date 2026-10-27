"""Iteration02 geometry derivative. Preserves iteration01 and historical assets.
Only new plaza/access/hull outputs, no GPU bake or Core/controller writes.
"""
import sys
sys.dont_write_bytecode=True
import pathlib,json,hashlib,shutil
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_alpha_final_architecture.py'
text=source.read_text(encoding='utf-8').split('# Glazing seams follow',1)[0]
stage=ROOT/'review/alpha-final/iterations/02/staging-architecture';stage.mkdir(parents=True,exist_ok=True)
preserve=[]
for asset in ('plaza','access','orbital-hull','pressure-joints-rear','pressure-joints-front','plaza-technology'):
    for ext,directory in [('glb','public/assets/arcadia'),('blend','assets/blender')]:
        path=ROOT/directory/('alpha-final-'+asset+'.'+ext)
        preserve.append({'path':str(path.relative_to(ROOT)).replace('\\','/'),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
for file in ('assets/blender/build_alpha_final_architecture.py','review/alpha-final/staging-architecture/architecture-metadata.json','review/alpha-final/architecture-qa.json'):
    path=ROOT/file;preserve.append({'path':file,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
(stage/'iteration01-protected.json').write_text(json.dumps(preserve,indent=2),encoding='utf-8')

def replace(before,after):
    global text
    assert before in text,before[:100]
    text=text.replace(before,after)

replace("stage=ROOT/'review/alpha-final/staging-architecture'","stage=ROOT/'review/alpha-final/iterations/02/staging-architecture'")
replace("'field':mat('AlphaFinalFloorField','#b4c3c6',.43,.025),", "'field':mat('AlphaFinalFloorField','#b4c3c6',.43,.025),\n       'field_light':mat('AlphaFinalFloorFieldLight','#c1cdcd',.42,.02),\n       'field_cool':mat('AlphaFinalFloorFieldCool','#a9bdc3',.47,.025),\n       'floorjoint':mat('AlphaFinalDeckJoint','#687a80',.65,.035),")
old="""for index,(r0,r1,role,count) in enumerate(bands):
    for j in range(count):
        a=j*math.tau/count
        kit.annulus('Role separated habitat deck '+str(index),r0,r1,.041,a+.0008,a+math.tau/count-.0008,m[role],root,5)"""
new="""for index,(r0,r1,role,count) in enumerate(bands):
    rows=4 if index==3 else 2 if index in (2,4) else 1
    for row in range(rows):
        inner=r0+(r1-r0)*row/rows;outer=r0+(r1-r0)*(row+1)/rows
        # Staggered tangential tiles interrupt uniform radial CAD spokes.
        panels=count if rows==1 else max(28,int(math.tau*(inner+outer)/2/1.42))
        shift=(row%2)*math.pi/panels
        for j in range(panels):
            a=j*math.tau/panels+shift
            variant=role
            if role=='field':variant='field_light' if (j+row*3)%11==0 else 'field_cool' if (j+row*5)%13==0 else role
            kit.annulus('Staggered modular habitat deck '+str(index),inner+(.006 if row else 0),outer-(.006 if row<rows-1 else 0),.041,a+.00055,a+math.tau/panels-.00055,m[variant],root,4)
        if row<rows-1:kit.inset_arc('Short-grid recessed row joint',outer,.043,0,math.tau,m['dark'],.004,root)
        # Inset short machined service markers, not decorative full-width lines.
        if index in (3,4):
            for j in range(8):
                a=j*math.tau/8+row*.13
                kit.inset_arc('Inset short deck service marker',inner+.12,.045,a,a+.034,m['trim'],.010,root)"""
replace(old,new)
replace("layout['benchAngles']=bench_angles\nfinish('alpha-final-plaza')", """layout['benchAngles']=bench_angles
botanical=scope['palette']()
layout['gardenPockets']=[{'angle':1.76,'radius':3.65,'halfAngle':.155},{'angle':3.10,'radius':3.65,'halfAngle':.155}]
for i,pocket in enumerate(layout['gardenPockets']):
    angle=pocket['angle'];a0,a1=angle-.155,angle+.155
    g=empty('Curved living plaza pocket '+str(i),root)
    g['angle']=angle;g['radius']=3.65
    kit.kit.band('Organic pocket outer ceramic wall',3.94,.055,.383,a0,a1,m['shell'],g,.047,22)
    kit.kit.band('Organic pocket inner ceramic wall',3.37,.055,.383,a0,a1,m['shell'],g,.047,22)
    kit.annulus('Rounded pocket recessed base',3.39,3.92,.064,a0,a1,m['shell'],g,22)
    kit.annulus('Organic pocket living soil',3.416,3.894,.371,a0+.006,a1-.006,botanical['soil'],g,22)
    for a in (a0,a1):
        section=[(math.sin(a)*r,y,math.cos(a)*r) for r,y in ((3.37,.055),(3.94,.055),(3.94,.383),(3.37,.383))]
        o=kit.flat_mesh('Closed planter soft end',section,[(0,1,2,3)],m['shell'],g)
        mod=o.modifiers.new('Planter end thickness','SOLIDIFY');mod.thickness=.035;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)
    kit.inset_arc('Planter warm embedded courtesy trace',3.945,.132,a0+.016,a1-.016,m['warm'],.007,g)
    for j,offset in enumerate((-.073,.073)):
        a=angle+offset;p=empty('Living pocket plant '+str(j),g,(math.sin(a)*3.65,.380,math.cos(a)*3.65));p.rotation_euler.z=a+.4*j
        plant(p,botanical,'broad' if (i+j)%2==0 else 'fern',.55 if (i+j)%2==0 else .58,False,71+i*13+j*7)
finish('alpha-final-plaza-v2')""")

old_profile="profile=[(-2.02,.04),(-2.02,2.32),(-1.94,2.64),(-1.69,2.93),(-1.32,3.08),(1.32,3.08),(1.69,2.93),(1.94,2.64),(2.02,2.32),(2.02,.04)]"
new_profile="profile=[(-2.02,.04),(-2.02,1.02),(-2.02,2.32),(-1.94,2.64),(-1.69,2.93),(-1.32,3.08),(1.32,3.08),(1.69,2.93),(1.94,2.64),(2.02,2.32),(2.02,1.02),(2.02,.04)]"
replace(old_profile,new_profile)
replace("verts=[(x,y,z) for z in (z0,z1) for x,y in section];n=len(section)","verts=[(x*(.87+.13*math.sin(math.pi*max(0,min(1,(z+.15)/6.45)))),y,z) for z in (z0,z1) for x,y in section];n=len(section)")
replace("    extrude_skin('Satin pressure envelope panel '+str(j),z,z+1.455,profile,m['shell'] if j%2==0 else m['field'],root)","""    extrude_skin('Tapered satin roof fairing '+str(j),z,z+1.455,profile[2:10],m['shell'] if j%2==0 else m['field'],root)
    for side in (profile[:2],profile[-2:]):extrude_skin('Pressure lower structural kickguard',z,z+1.455,side,m['metal'],root)
    for side in (profile[1:3],profile[-3:-1]):extrude_skin('Habitable side pressure glazing',z,z+1.455,side,m['glass'],root)""")
replace("    extrude_skin('Access tapered continuation envelope',-.15,1.99,profile,m['shell'],g)","""    extrude_skin('Continuation tapered satin shoulders',-.15,1.99,profile[2:10],m['shell'],g)
    for side in (profile[:2],profile[-2:]):extrude_skin('Continuation structural kickguard',-.15,1.99,side,m['metal'],g)
    for side in (profile[1:3],profile[-3:-1]):extrude_skin('Continuation inhabited glazing',-.15,1.99,side,m['glass'],g)""")
replace("finish('alpha-final-access')","finish('alpha-final-access-v2')")
replace("finish('alpha-final-orbital-hull')","finish('alpha-final-orbital-hull-v2')")
floor,access=text.split('# Pressure access:',1)
floor=floor.replace("m['dark']","m['floorjoint']")
floor=floor.replace("r-.025,r+.025,.043","r-.008,r+.008,.043")
floor=floor.replace("r+.031,.049","r+.015,.049")
floor=floor.replace("cylinder('Continuous dark habitat substrate',(0,-.081,0),18.04,.15,m['floorjoint'],root,vertices=160)","cylinder('Continuous dark habitat substrate',(0,-.081,0),18.04,.15,m['floorjoint'],root,vertices=160)\ncylinder('Shallow light floor joint backing',(0,.025,0),18.04,.028,m['floorjoint'],root,vertices=160)")
text=floor+'# Pressure access:'+access
if '--plaza-only' in sys.argv:text=floor
text+="""
for entry in api['META']:entry['reference']='review/alpha-final/approved-target.png'
old_metadata_file=stage/'architecture-metadata.json'
if old_metadata_file.exists():
    old_entries=json.loads(old_metadata_file.read_text(encoding='utf-8'))
    replaced={entry['asset'] for entry in api['META']}
    api['META'].extend(entry for entry in old_entries if entry['asset'] not in replaced)
(stage/'architecture-metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8')
(stage/'layout-anchors.json').write_text(json.dumps(layout,indent=2),encoding='utf-8')
for entry in api['META']:
    for ext,destination in [('glb',ROOT/'public/assets/arcadia'),('blend',ROOT/'assets/blender')]:shutil.copy2(stage/(entry['asset']+'.'+ext),destination/(entry['asset']+'.'+ext))
print('ALPHA_FINAL_ARCHITECTURE_V2',api['META'],flush=True)
"""
scope_run={'__file__':str(source),'__name__':'alpha_final_architecture_v2'}
exec(compile(text,str(source),'exec'),scope_run)
