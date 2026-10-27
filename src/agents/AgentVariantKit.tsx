import {useEffect,useMemo} from 'react';
import {Group,Mesh,MeshStandardMaterial,MeshPhysicalMaterial,MeshBasicMaterial,BufferGeometry,BoxGeometry,CylinderGeometry,TorusGeometry,SphereGeometry,ExtrudeGeometry,Shape} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {AgentAppearance} from './appearance';

/** Identical, read-only material role calibration in Studio and World. Caller
 * owns isolated scene materials; only new detailing roles are affected. */
export function calibrateAgentDetailMaterials(scene:Group){
 scene.traverse(o=>{if(!(o instanceof Mesh)||Array.isArray(o.material))return;const m=o.material as MeshStandardMaterial;
  const roles:Record<string,{roughness:number;metalness:number;environment:number}>={AgentMachined:{roughness:.27,metalness:.78,environment:.90},AgentOpticalRim:{roughness:.19,metalness:.70,environment:.90},AgentGasket:{roughness:.40,metalness:.04,environment:.55}};
  const role=roles[m.name];if(role){m.roughness=role.roughness;m.metalness=role.metalness;m.envMapIntensity=role.environment;}
 });
}

/** Small role hardware on the frozen body/head pivots, never a replacement robot.
 * Only cosmetics are consumed; Presence optics remain owned by World Manager. */
export function buildAgentVariantKit(appearance:Pick<AgentAppearance,'variant'|'accessory'|'accent'|'shell'>){
  const head=new Group(),body=new Group();head.name='RoleHeadHardware';body.name='RoleBodyHardware';
  head.userData.visualOnly=body.userData.visualOnly=true;
  const shell=new MeshPhysicalMaterial({color:appearance.shell,metalness:appearance.variant==='DRONE'?.26:.08,roughness:.28,clearcoat:.28,clearcoatRoughness:.24});
  const metal=new MeshPhysicalMaterial({color:'#263d4d',metalness:.76,roughness:.28,clearcoat:.15});
  const black=new MeshPhysicalMaterial({color:'#020b14',metalness:.08,roughness:.13,clearcoat:.68,clearcoatRoughness:.15});
  const accent=new MeshBasicMaterial({color:appearance.accent,toneMapped:false});
  const geometries=new Set<BufferGeometry>();
  const add=(parent:Group,geometry:BoxGeometry|CylinderGeometry|TorusGeometry|SphereGeometry|ExtrudeGeometry,material:MeshPhysicalMaterial|MeshBasicMaterial,p:[number,number,number],r:[number,number,number]=[0,0,0])=>{geometries.add(geometry);const mesh=new Mesh(geometry,material);mesh.position.set(...p);mesh.rotation.set(...r);mesh.castShadow=true;mesh.receiveShadow=true;mesh.raycast=()=>{};parent.add(mesh);return mesh;};
  if(appearance.variant==='DRONE'){
   // Twin observation pods broaden the silhouette without rotors, legs or a
   // new face. A real recessed lens reads as hardware rather than a tiny ear.
   const housing=new CylinderGeometry(.023,.025,.025,24),rim=new TorusGeometry(.016,.0025,6,24),lens=new SphereGeometry(.014,20,12);
   for(const sign of [-1,1]){
    add(head,housing,shell,[sign*.100,.196,-.008],[0,0,Math.PI/2]);
    add(head,rim,metal,[sign*.117,.196,-.008],[0,Math.PI/2,0]);
    const optic=add(head,lens,black,[sign*.119,.196,-.008]);optic.scale.set(.22,1,1);
    add(body,new BoxGeometry(.031,.012,.036),metal,[sign*.060,.047,-.024],[0,0,sign*.10]);
    add(body,new BoxGeometry(.023,.003,.025),accent,[sign*.061,.054,-.024]);
    // Forward-facing observation apertures make function legible from a
    // frontal view; the side pods no longer read only as oversized ears.
    add(head,new CylinderGeometry(.013,.015,.009,20),metal,[sign*.103,.196,.013],[Math.PI/2,0,0]);
    const frontLens=add(head,new SphereGeometry(.010,20,12),black,[sign*.103,.196,.019]);frontLens.scale.z=.28;
    add(head,new TorusGeometry(.012,.0014,6,20),metal,[sign*.103,.196,.020]);
   }
   // A forward sensor aperture in the body leaves the canonical eyes intact.
   add(body,new CylinderGeometry(.014,.015,.008,24),metal,[0,.080,.042],[Math.PI/2,0,0]);
   const camera=add(body,new SphereGeometry(.010,20,12),black,[0,.080,.047]);camera.scale.z=.25;
   add(body,new TorusGeometry(.011,.0014,6,24),accent,[0,.080,.050]);
   // Dorsal survey backbone kept behind the unchanged rounded head/body.
   add(body,new BoxGeometry(.029,.028,.015),metal,[0,.095,-.043]);
   for(const x of [-.007,.007])add(body,new BoxGeometry(.003,.018,.004),metal,[x,.095,-.052]);
  }else if(appearance.variant==='GITHUB'||appearance.accessory==='BADGE'){
   // Bevelled repository plate with an actual branching topology: three
   // nodes and a fork, not the former blank square with a diagonal slash.
   const shape=new Shape(),w=.040,h=.032,r=.006;shape.moveTo(-w/2+r,-h/2);shape.lineTo(w/2-r,-h/2);shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);shape.lineTo(w/2,h/2-r);shape.quadraticCurveTo(w/2,h/2,w/2-r,h/2);shape.lineTo(-w/2+r,h/2);shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);shape.lineTo(-w/2,-h/2+r);shape.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
   add(body,new ExtrudeGeometry(shape,{depth:.0025,bevelEnabled:true,bevelThickness:.001,bevelSize:.001,bevelSegments:2,steps:1,curveSegments:4}),metal,[0,.082,.040]);
   const nodes:[number,number][]=[[-.008,-.009],[-.008,.009],[.009,.009]];
   const ring=new TorusGeometry(.003,.0010,6,16);
   nodes.forEach(([x,y])=>add(body,ring,accent,[x,.082+y,.045]));
   add(body,new BoxGeometry(.0015,.012,.0014),accent,[-.008,.082,.045]);
   add(body,new BoxGeometry(.014,.0015,.0014),accent,[0,.083,.045],[0,0,.53]);
   add(body,new BoxGeometry(.0015,.005,.0014),accent,[.009,.087,.045]);
   // Compact rear compute cartridge, softened caps and service grooves.
   add(body,new BoxGeometry(.043,.047,.015),metal,[0,.070,-.043]);
   for(const x of [-.013,0,.013])add(body,new BoxGeometry(.003,.027,.003),shell,[x,.070,-.052]);
   // Two rounded compute cartridges frame the repository service pack. They
   // broaden the rear silhouette without human limbs or replacement armor.
   for(const sign of [-1,1]){
    add(body,new CylinderGeometry(.009,.009,.041,20),metal,[sign*.033,.070,-.054]);
    const cap=new SphereGeometry(.009,16,10);
    for(const y of [.0495,.0905]){const m=add(body,cap,shell,[sign*.033,y,-.054]);m.scale.y=.55;}
    add(body,new TorusGeometry(.0091,.0008,5,20),accent,[sign*.033,.083,-.054],[Math.PI/2,0,0]);
   }
  }else if(appearance.accessory==='SENSOR'){
   add(head,new CylinderGeometry(.016,.017,.014,20),metal,[.093,.196,0],[0,0,Math.PI/2]);
   add(head,new TorusGeometry(.011,.0016,6,20),accent,[.101,.196,0],[0,Math.PI/2,0]);
  }
  // Head/body stay articulated independently. Within each pivot, static role
  // hardware is batched by material (Drone 6 calls, repository 3 calls).
  for(const parent of [head,body]){
   const batches=new Map<MeshPhysicalMaterial|MeshBasicMaterial,BufferGeometry[]>();
   for(const child of parent.children){if(!(child instanceof Mesh))continue;child.updateMatrix();const geometry=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();geometry.applyMatrix4(child.matrix);const material=child.material as MeshPhysicalMaterial|MeshBasicMaterial;const list=batches.get(material)||[];list.push(geometry);batches.set(material,list);}
   parent.clear();
   for(const [material,parts] of batches){const geometry=mergeGeometries(parts);parts.forEach(g=>g.dispose());if(!geometry)continue;geometries.add(geometry);const mesh=new Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.raycast=()=>{};parent.add(mesh);}
  }
  return {head,body,materials:[shell,metal,black,accent],geometries};
}
export function AgentVariantKit({scene,appearance}:{scene:Group;appearance:Pick<AgentAppearance,'variant'|'accessory'|'accent'|'shell'>}){
 const {variant,accessory,accent,shell}=appearance;
 const kit=useMemo(()=>buildAgentVariantKit({variant,accessory,accent,shell}),[variant,accessory,accent,shell]);
 useEffect(()=>{const head=scene.getObjectByName('HeadPivot'),body=scene.getObjectByName('AgentRoot');head?.add(kit.head);body?.add(kit.body);return()=>{head?.remove(kit.head);body?.remove(kit.body);};},[scene,kit]);
 useEffect(()=>()=>{kit.materials.forEach(m=>m.dispose());kit.geometries.forEach(g=>g.dispose());},[kit]);
 return null;
}


