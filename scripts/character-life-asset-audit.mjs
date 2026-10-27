import {loadGLB} from './frontend-completion-geometry.mjs';import {Box3,Vector3} from 'three';import {writeFile} from 'node:fs/promises';
const families={AGENT:'decor-agent',GIT:'identity-user-v2-git',MAINTENANCE:'identity-v4-maintenance',DRONE:'decor-drone',MASCOT:'decor-almofadas'},report={};
for(const [family,file] of Object.entries(families)){
 const scene=await loadGLB(`public/assets/arcadia/${file}.glb`),nodes=[],meshes=[];scene.traverse(o=>{
  if(/Pivot|Root|Rotor|Wheel|Flipper|Arm|Elbow|Paw|Tail/.test(o.name)&&!o.isMesh)nodes.push({name:o.name,parent:o.parent?.name,position:o.position.toArray(),quaternion:o.quaternion.toArray(),scale:o.scale.toArray(),worldPosition:o.getWorldPosition(new Vector3()).toArray()});
  if(o.isMesh&&(/Face|Nozzle|Hover|Propul|Thrust|Rotor|Ear/.test(o.name)||/Face/.test(o.material?.name??''))){const b=new Box3().setFromObject(o,true);meshes.push({name:o.name,parent:o.parent?.name,material:o.material?.name,bounds:{min:b.min.toArray(),max:b.max.toArray()},localBounds:{min:o.geometry.boundingBox?.min.toArray(),max:o.geometry.boundingBox?.max.toArray()},triangles:(o.geometry.index?.count??o.geometry.attributes.position.count)/3});}
 });report[family]={file,nodes,meshes};console.log(family,nodes.length,meshes.length);
}
await writeFile('review/character-life-motion-2026-10-07/before/rig-audit.json',JSON.stringify(report,null,2));
