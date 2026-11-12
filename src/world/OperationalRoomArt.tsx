import {batchImmutableRoomParts} from './immutableRoomBatches';
import {freezeRoomTransforms} from './roomStaticTransforms';
import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {AdditiveBlending,CanvasTexture,Color,Group,Mesh,MeshStandardMaterial,ShaderMaterial,SRGBColorSpace} from 'three';
import type {CoreState,Room} from '../core/types';
import type {CommandState} from '../nucleus/contracts';
import {useArcadia} from '../core/store';
import {roomContext} from '../rooms/context';
import {useArtMaterials} from './RuntimeArt';
import {useQuietMotion} from './HabitatLife';
import {selectFinishedRoomAsset} from './room-asset-selection.mjs';
import {visualStage} from './visualAssets';
import {ReadOnlyDisplayMotion} from './ReadOnlyDisplayMotion';
import {WorkshopArmMotion} from './WorkshopArmMotion';
import {RoomProcessMotion} from './completion/RoomProcessMotion';

/** Presentation projection only: no timer, mission or operational transition. */
export function projectOperationalRoomState(room:Room,core:CoreState,command:CommandState){
 const context=roomContext(core,command,room.id);
 const agents=core.agents.filter(a=>a.roomId===room.id);
 const mission=core.missions.find(m=>context?.missionIds.includes(m.id)&&m.status==='ACTIVE');
 const working=agents.some(a=>a.presence==='WORKING');
 const thinking=agents.some(a=>a.presence==='THINKING');
 const successful=agents.some(a=>a.presence==='SUCCESS');
 const offline=agents.length>0&&agents.every(a=>a.presence==='OFFLINE');
 const alert=agents.some(a=>a.presence==='ALERT');
 const exhausted=agents.some(a=>a.presence==='EXHAUSTED');
 const paused=command.emergency!=='CLEAR';
 const blocked=agents.some(a=>a.presence==='BLOCKED')||!!context?.blockers.some(b=>!/: (ALERT|EXHAUSTED)$/.test(b));
 const waiting=!!context?.permissionIds.length||agents.some(a=>a.presence==='WAITING');
 const color=paused?'#e4ab57':blocked?'#ee667c':waiting||alert||exhausted?'#e4ab57':offline?'#81939e':thinking?'#b89ae9':successful?'#63d7b5':working?'#67c7ed':room.accent;
 const label=paused?'PAUSADO':blocked?'BLOQUEIO':waiting?'AGUARDA APROVAÇÃO':alert?'ATENÇÃO':exhausted?'RECURSOS LIMITADOS':offline?'OFFLINE':thinking?'EM ANÁLISE':working?'EM OPERAÇÃO':successful?'CONCLUÍDO':'STANDBY';
 return {color,label,mission:mission?.title,agents:agents.length,tasks:context?.taskIds.length??0,permissions:context?.permissionIds.length??0,paused};
}

function useInterior(asset:string){
 const {settings}=useArcadia();
 const wallDerivatives:Record<string,string>={'completion-v7-academy':'character-life-interior-v1-academy','completion-v6-workshop':'character-life-interior-v1-workshop'};asset=wallDerivatives[asset]??asset;
 const gltf=useGLTF(`/assets/arcadia/${asset}.glb`,false,false);
 const scene=useMemo(()=>{const copy=gltf.scene.clone(true);copy.traverse(o=>{if(o instanceof Mesh){o.castShadow=!(o.material as MeshStandardMaterial).transparent;o.receiveShadow=true;o.raycast=()=>{};}});return freezeRoomTransforms(copy);},[gltf.scene]);
 useArtMaterials(scene);useEffect(()=>batchImmutableRoomParts(scene),[scene,settings.graphics]);return scene;
}

function OperationalDisplay({room,kind}:{room:Room;kind:'ACADEMY'|'WORKSHOP'}){
 const {core,command}=useArcadia();const state=projectOperationalRoomState(room,core,command);
 const texture=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=448;const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;return map;},[]);
 useEffect(()=>{
  const canvas=texture.image as HTMLCanvasElement,c=canvas.getContext('2d')!;
  c.fillStyle='#0a1b28';c.fillRect(0,0,1024,448);
  const gradient=c.createLinearGradient(0,0,1024,448);gradient.addColorStop(0,'#153545');gradient.addColorStop(1,'#081623');c.fillStyle=gradient;c.fillRect(0,0,1024,448);
  c.strokeStyle='#203d4b';c.lineWidth=1;for(let x=380;x<1024;x+=56){c.beginPath();c.moveTo(x,90);c.lineTo(x,398);c.stroke();}
  for(let y=105;y<398;y+=48){c.beginPath();c.moveTo(374,y);c.lineTo(990,y);c.stroke();}
  c.font='600 26px system-ui';c.fillStyle='#d5e6ed';c.fillText(kind==='ACADEMY'?'ACADEMIA / TREINO TÁTICO':'OFICINA / REPARO E MONTAGEM',36,47);
  c.font='500 20px system-ui';c.fillStyle=state.color;c.fillText(state.label,36,82);
  c.font='500 23px system-ui';c.fillStyle='#deebef';
  const title=state.mission??(kind==='ACADEMY'?'Alvos / simulação':'Inspeção / fabricação');
  c.fillText(title.length>26?`${title.slice(0,25)}…`:title,36,153);
  c.font='500 17px system-ui';c.fillStyle='#91aab8';c.fillText(state.mission?'MISSÃO ATIVA':kind==='ACADEMY'?'ZONA DE SIMULAÇÃO':'BANCADA DE PRECISÃO',36,182);
  const labels=[`${state.agents} AGENTS PRESENTES`,`${state.tasks} TASKS NO CONTEXTO`,`${state.permissions} PERMISSÕES PENDENTES`];
  labels.forEach((label,i)=>{const y=255+i*46;c.fillStyle=state.color;c.fillRect(36,y-12,4,14);c.fillStyle='#b4cad6';c.font='500 17px system-ui';c.fillText(label,54,y);});
  // A technical schematic rather than invented measurement or fabricated score.
  c.strokeStyle=state.color;c.lineWidth=2;
  if(kind==='ACADEMY'){
   const cx=675,cy=242;for(const r of [36,75,111]){c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.stroke();}
   for(let i=0;i<12;i++){const a=i*Math.PI/6;c.beginPath();c.moveTo(cx+Math.sin(a)*116,cy+Math.cos(a)*116);c.lineTo(cx+Math.sin(a)*126,cy+Math.cos(a)*126);c.stroke();}
   c.lineWidth=1;c.beginPath();c.moveTo(526,cy);c.lineTo(824,cy);c.moveTo(cx,93);c.lineTo(cx,391);c.stroke();
   c.strokeRect(cx-13,cy-13,26,26);
  }else{
   c.strokeRect(556,142,236,168);c.strokeRect(629,187,91,73);
   for(let i=0;i<7;i++){const yy=151+i*24;for(const sign of [-1,1]){const xx=sign<0?543:792;c.strokeRect(xx,yy,13,11);c.beginPath();c.moveTo(xx+(sign<0?0:13),yy+5);c.lineTo(sign<0?511:837,yy+5);c.stroke();}}
   c.lineWidth=1;for(const [x,y] of [[580,166],[762,166],[580,283],[762,283]]){c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.stroke();}
   c.fillStyle='#91aab8';c.font='500 15px system-ui';c.fillText('INSPEÇÃO DE COMPONENTES',563,361);
  }
  texture.needsUpdate=true;
 },[texture,state.color,state.label,state.mission,state.agents,state.tasks,state.permissions,kind]);
 useEffect(()=>()=>texture.dispose(),[texture]);
 return <mesh position={[0,kind==='ACADEMY'?2.27:1.65,kind==='ACADEMY'?-2.202:-1.935]} raycast={()=>{}}><planeGeometry args={[kind==='ACADEMY'?1.95:1.77,kind==='ACADEMY'?.88:.80]}/><meshBasicMaterial map={texture} toneMapped={false}/></mesh>;
}

const gridFragment=`varying vec2 vUv;uniform vec3 uColor;uniform float uTime;uniform float uPower;
 void main(){vec2 p=(vUv-.5)*2.;float radius=length(p);float inside=1.-smoothstep(.94,1.,radius);vec2 cell=abs(fract((p+.025)*7.)-.5);float grid=smoothstep(.46,.492,max(cell.x,cell.y));float scan=exp(-pow(radius-fract(uTime*.085),2.)*520.);float cross=(1.-smoothstep(.006,.013,min(abs(p.x),abs(p.y))))*.55;float alpha=(grid*.075+cross*.11+scan*.24)*inside*uPower;gl_FragColor=vec4(uColor,alpha);}`;

function AcademyProjection({color,paused}:{color:string;paused:boolean}){
 const quiet=useQuietMotion();const grid=useMemo(()=>new ShaderMaterial({uniforms:{uColor:{value:new Color('#ffffff')},uTime:{value:0},uPower:{value:.65}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:gridFragment,transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false}),[]);
 const target=useRef<Group>(null);const time=useRef(0);
 useEffect(()=>{grid.uniforms.uColor.value.set(color);grid.uniforms.uPower.value=paused?.24:.65;},[color,paused,grid]);
 useEffect(()=>()=>grid.dispose(),[grid]);
 useFrame((_,dt)=>{if(quiet||paused)return;time.current+=Math.min(dt,.1);grid.uniforms.uTime.value=time.current;if(target.current){target.current.rotation.y=Math.sin(time.current*.31)*.16;target.current.position.y=1.18+Math.sin(time.current*.68)*.025;}});
 return <group name="AcademyStateProjection" userData={{visualOnly:true}}>
  <mesh position={[0,.439,0]} rotation={[-Math.PI/2,0,0]} material={grid} raycast={()=>{}}><planeGeometry args={[2.70,2.70]}/></mesh>
  <group ref={target} position={[0,1.18,-.39]}>
   {[.23,.31].map((r,i)=><mesh key={r} rotation={[0,0,i*.23]} raycast={()=>{}}><torusGeometry args={[r,.005,6,48]}/><meshBasicMaterial color={color} transparent opacity={paused?.10:.42} blending={AdditiveBlending} depthWrite={false} toneMapped={false}/></mesh>)}
   <mesh raycast={()=>{}}><octahedronGeometry args={[.095,0]}/><meshBasicMaterial color={color} wireframe transparent opacity={paused?.10:.54} depthWrite={false} toneMapped={false}/></mesh>
  </group>
 </group>;
}

function Interior({room,kind}:{room:Room;kind:'ACADEMY'|'WORKSHOP'}){
 const {core,command,settings}=useArcadia();const selected=selectFinishedRoomAsset(settings.worldTheme,kind,visualStage);
 const scene=useInterior(selected?selected.replace('/assets/arcadia/','').replace('.glb',''):(kind==='ACADEMY'?'alpha-refinement-academy':'alpha-refinement-workshop'));
 const state=projectOperationalRoomState(room,core,command);
 useEffect(()=>{scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material.name==='OperationalAccentLED'){const m=o.material as MeshStandardMaterial;m.color.set(state.color);m.emissive.set(state.color);m.emissiveIntensity=state.paused?.5:1.22;m.toneMapped=false;}if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material.name==='OperationalScannerGlass'){o.material.depthWrite=false;o.castShadow=false;}});},[scene,state.color,state.paused,settings.graphics]);
 return <group name={kind==='ACADEMY'?'AcademyInterior':'WorkshopInterior'} userData={{visualOnly:true,roomId:room.id,projectionState:state.label}}>
  <primitive object={scene} dispose={null}/><OperationalDisplay room={room} kind={kind}/>
  <ReadOnlyDisplayMotion roomId={room.id} position={[0,kind==='ACADEMY'?2.27:1.65,kind==='ACADEMY'?-2.196:-1.929]} size={[kind==='ACADEMY'?1.95:1.77,kind==='ACADEMY'?.88:.80]}/>
  {kind==='ACADEMY'&&<RoomProcessMotion scene={scene} roomId={room.id}/>}
  {kind==='ACADEMY'&&<AcademyProjection color={state.color} paused={state.paused}/>}
  {kind==='WORKSHOP'&&<WorkshopArmMotion scene={scene}/>}
 </group>;
}
export function AcademyRoomArt({room}:{room:Room}){return <Interior room={room} kind="ACADEMY"/>;}
export function WorkshopRoomArt({room}:{room:Room}){return <Interior room={room} kind="WORKSHOP"/>;}
