/** Opt-in production benchmark instrumentation. Absent from normal release builds. */
import {useEffect,useMemo} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Mesh,MeshPhysicalMaterial,Frustum,Matrix4} from 'three';
import {actions,getArcadiaSnapshot} from '../core/store';
export function ProductionBench(){
 const {gl,scene,camera}=useThree();
 const sample=useMemo(()=>({frames:0,calls:0,triangles:0,submissionMs:0,started:0}),[]);
 useEffect(()=>{
  const autoReset=gl.info.autoReset;gl.info.autoReset=false;
  const transmission=new Map<MeshPhysicalMaterial,number>();
  const flags={reflection:true,ao:true,bloom:true,shadows:true};
  const api={flags,scene,camera,gl,sample,
   async refresh(){await actions.refreshBackend();},
   setPlanar(value:boolean){actions.settings({spatialReflections:value});},
   configure(world:'VESSEL'|'CAMPUS',graphics:'HIGH'|'BALANCED'|'PERFORMANCE',roomIndex:number|null){actions.settings({worldTheme:world,graphics,timeMode:'AFTERNOON',spatialReflections:false});actions.navigate('home');if(roomIndex!==null){const room=getArcadiaSnapshot().core.rooms[roomIndex];actions.focusRoom(room.id);actions.enterRoom();}return getArcadiaSnapshot().core.rooms.map(r=>({id:r.id,name:r.name,template:r.template}));},
   transmission(enabled:boolean){scene.traverse(o=>{if(!(o instanceof Mesh))return;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof MeshPhysicalMaterial){if(!transmission.has(m))transmission.set(m,m.transmission);const next=enabled?transmission.get(m)!:0;if(m.transmission!==next){m.transmission=next;m.needsUpdate=true;}}});},
   inventory(){const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));const groups:Record<string,{draws:number;triangles:number}>={};const materials:Record<string,number>={};scene.traverse(o=>{if(!(o instanceof Mesh)||Reflect.get(o,'count')===0)return;let key='architecture';for(let p:typeof o|null=o;p;p=p.parent as typeof o|null){if(!p.visible)return;if(p.userData.asset)key=p.userData.asset;else if(p.userData.roomId)key=p.userData.roomId;}if(o.frustumCulled&&!frustum.intersectsObject(o))return;const row=groups[key]??{draws:0,triangles:0};row.draws++;row.triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;groups[key]=row;for(const m of Array.isArray(o.material)?o.material:[o.material])materials[m.name]=(materials[m.name]??0)+1;});return{groups,materials:Object.entries(materials).sort((a,b)=>b[1]-a[1]).slice(0,20)};},
   info(){const ext=gl.getContext().getExtension('WEBGL_debug_renderer_info');return {sample:{...sample},renderer:ext?gl.getContext().getParameter(ext.UNMASKED_RENDERER_WEBGL):'',canvas:[gl.domElement.width,gl.domElement.height],geometries:gl.info.memory.geometries,textures:gl.info.memory.textures,programs:gl.info.programs?.length,camera:camera.position.toArray(),navigation:getArcadiaSnapshot().navigation,selectedAgentId:getArcadiaSnapshot().selectedAgentId,shadowType:gl.shadowMap.type,settings:{...getArcadiaSnapshot().settings}};}
  };
  Reflect.set(globalThis,'__ARCADIA_PERF__',api);Reflect.set(globalThis,'__ARCADIA_PERF_FLAGS__',flags);
  return()=>{gl.info.autoReset=autoReset;transmission.forEach((v,m)=>{m.transmission=v;m.needsUpdate=true;});Reflect.deleteProperty(globalThis,'__ARCADIA_PERF__');Reflect.deleteProperty(globalThis,'__ARCADIA_PERF_FLAGS__');};
 },[gl,scene,camera,sample]);
 useFrame(()=>{gl.info.reset();sample.started=performance.now();},-1001);
 useFrame(()=>{sample.frames++;sample.calls=gl.info.render.calls;sample.triangles=gl.info.render.triangles;sample.submissionMs=performance.now()-sample.started;},1001);
 return null;
}
