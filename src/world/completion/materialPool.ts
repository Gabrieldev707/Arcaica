import {MeshStandardMaterial,Texture} from 'three';
import {isCompletionStatic} from './materialRoles';
import {applySurfaceFinish} from '../FinishMaterials';
const pool=new Map<string,{material:MeshStandardMaterial;owners:number}>();
function textureKey(texture:Texture){return[texture.uuid,texture.channel,texture.wrapS,texture.wrapT,texture.flipY,texture.colorSpace,texture.offset.toArray(),texture.repeat.toArray(),texture.center.toArray(),texture.rotation,texture.matrixAutoUpdate,texture.matrix.toArray()];}
function signature(source:MeshStandardMaterial,profile:string){
 const properties:Record<string,unknown>={profile,role:source.name,type:source.type};
 for(const [key,value] of Object.entries(source)){
  if(['uuid','id','version','userData','name'].includes(key))continue;
  if(value instanceof Texture)properties[key]=textureKey(value);
  else if(value&&typeof value==='object'&&'toArray' in value&&typeof value.toArray==='function')properties[key]=value.toArray();
  else if(value===null||['number','boolean','string'].includes(typeof value))properties[key]=value;
 }
 return JSON.stringify(properties);
}
export function acquireCompletionMaterial(source:MeshStandardMaterial,profile:string){
 const key=isCompletionStatic(source)?signature(source,profile):null;let entry=key?pool.get(key):undefined;
 if(!entry){const material=source.clone();if(key)applySurfaceFinish(material);entry={material,owners:0};if(key)pool.set(key,entry);}
 entry.owners++;let released=false;const owned=entry;
 return{material:owned.material,release(){if(released)return;released=true;owned.owners--;if(!owned.owners){owned.material.dispose();if(key)pool.delete(key);}}};
}
export function completionMaterialPoolStats(){return{entries:pool.size,owners:[...pool.values()].reduce((total,e)=>total+e.owners,0)};}
