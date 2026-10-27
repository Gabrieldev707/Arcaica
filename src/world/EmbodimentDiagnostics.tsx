import {useRef} from 'react';import {useFrame} from '@react-three/fiber';
import {Mesh,Vector3} from 'three';
/** Read-only QA instrumentation. No IPC, state mutation, asset or animation override. */
export function EmbodimentDiagnostics(){
 const samples=useRef<number[]>([]),elapsed=useRef(0),point=useRef(new Vector3());
 useFrame(({scene,gl,camera},delta)=>{
  if(import.meta.env.VITE_ARCADIA_QA!=='1')return;
  samples.current.push(delta*1000);if(samples.current.length>180)samples.current.shift();elapsed.current+=delta;if(elapsed.current<.5)return;elapsed.current=0;
  const actors:{agentId:string;actorKey?:string;robotAgentId?:string;presence?:string;visible:boolean}[]=[];
  const ambient:{key:string;position:number[];phase:string;screen:number[];inViewport:boolean}[]=[],supports:{id:string;preview:boolean;materials:Record<string,string>}[]=[];
  scene.traverse(object=>{
   let visible=object.visible;for(let parent=object.parent;parent;parent=parent.parent)visible&&=parent.visible;if(!visible)return;
   if(object.userData.ambientDoorProxy){const position=object.getWorldPosition(point.current).toArray();point.current.y+=.45;point.current.project(camera);ambient.push({key:object.userData.renderKey,position,phase:object.userData.phase,screen:point.current.toArray(),inViewport:Math.abs(point.current.x)<1&&Math.abs(point.current.y)<1&&point.current.z>-1&&point.current.z<1})}
   if(!object.name.startsWith('SupportModel-'))return;
   let owner=object.parent;while(owner&&!owner.userData.supportId)owner=owner.parent;if(!owner)return;
   const materials:Record<string,string>={};object.traverse(child=>{if(!(child instanceof Mesh))return;for(const material of Array.isArray(child.material)?child.material:[child.material])if(['SupportCeramic','SupportMachined','PresenceLEDOptical'].includes(material.name)&&'color'in material)materials[material.name]=(material.color as import('three').Color).getHexString()});
   supports.push({id:owner.userData.supportId,preview:owner.name==='StudioSupportPreview',materials});
  });
  scene.traverse(o=>{if(!o.userData.operationalActor)return;let visible=o.visible;for(let p=o.parent;p;p=p.parent)visible&&=p.visible;let robotAgentId:string|undefined,presence:string|undefined;o.traverse(child=>{if(child!==o&&child.userData.asset==='agent-canonical'){robotAgentId=child.userData.agentId;presence=child.userData.presence}});actors.push({agentId:o.userData.agentId,actorKey:o.userData.actorKey,robotAgentId,presence,visible})});
  const sorted=[...samples.current].sort((a,b)=>a-b);Reflect.set(window,'__ARCADIA_EMBODIMENT_QA__',{actors,ambient,supports,medianFrameMs:sorted[Math.floor(sorted.length/2)],p95FrameMs:sorted[Math.floor(sorted.length*.95)],calls:gl.info.render.calls,geometries:gl.info.memory.geometries,textures:gl.info.memory.textures,frames:sorted.length});
 });return null;
}
