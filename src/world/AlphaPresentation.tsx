import {setOwnedInstance} from './completion/instanceOwnership';
import {useMemo,useRef,useEffect,useLayoutEffect,useCallback} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {AdditiveBlending,Color,Group,InstancedMesh,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,Vector3,PlaneGeometry,ShaderMaterial} from 'three';
import type {Agent,RoomTemplate} from '../core/types';
import {useArcadia} from '../core/store';
import {useArtMaterials} from './RuntimeArt';
import {useQuietMotion} from './HabitatLife';
import {alphaConnections} from './sectorAlphaLayout';
import {normalizedAngle,actionForPresence,headPivotCompensation} from './commandPresentation';
import {roomOccupationSample} from './roomOccupationPresentation';
import {AgentPresence3D} from '../rooms/AgentPresence3D';
import {OrbitalStarField,OrbitalMoon,botanicalCompositions} from './AlphaConsolidation';
import {PlazaInfrastructureArt} from './completion/PlazaInfrastructureArt';
import {ManagedAlphaFinalArchitecture as AlphaFinalArchitecture} from './completion/ManagedAlphaFinalArchitecture';
import {FinalPlazaReflection} from './FinalPlazaReflection';
import {doorwayProximity} from './circulationPresentation';import {ClippedDoorInstances} from './characterLife/ClippedDoorInstances';

function useVisualAsset(path:string){
 const gltf=useGLTF(`/assets/arcadia/${path}.glb`,false,false);
 const scene=useMemo(()=>{const copy=gltf.scene.clone(true);copy.traverse(o=>{if(o instanceof Mesh){o.castShadow=!(o.material as MeshStandardMaterial).transparent;o.receiveShadow=true;o.raycast=()=>{};}});return copy;},[gltf.scene]);
 useArtMaterials(scene);return scene;
}

function Instances({mesh,placements}:{mesh:Mesh;placements:Object3D['matrix'][]}){
 const ref=useRef<InstancedMesh>(null),initialMaterial=useMemo(()=>mesh.material,[mesh]);
 const attach=useCallback((next:InstancedMesh|null)=>setOwnedInstance(ref,next),[]);
 useEffect(()=>()=>setOwnedInstance(ref,null),[]);
 useLayoutEffect(()=>{if(!ref.current)return;placements.forEach((matrix,i)=>ref.current!.setMatrixAt(i,matrix.clone().multiply(mesh.matrixWorld)));ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();});
 useFrame(()=>{if(ref.current&&ref.current.material!==mesh.material)ref.current.material=mesh.material;});
 return <instancedMesh ref={attach} args={[mesh.geometry,initialMaterial,placements.length]} dispose={null} castShadow receiveShadow raycast={()=>{}} userData={{visualOnly:true}}/>;
}
function RepeatedKit({asset,placements}:{asset:string;placements:Object3D['matrix'][]}){
 const scene=useVisualAsset(asset);const meshes=useMemo(()=>{scene.updateMatrixWorld(true);const list:Mesh[]=[];scene.traverse(o=>{if(o instanceof Mesh){const materials=Array.isArray(o.material)?o.material:[o.material];if(!materials.some(m=>/^AlphaFinish(?:Leaf|Stem)/.test(m.name)))list.push(o);}});return list;},[scene]);
 // Material calibration can recreate an InstancedMesh; reapply every commit.
 return <group name={asset} userData={{asset,visualOnly:true}}>{meshes.map((m,i)=><AlphaInstances key={i} mesh={m} placements={placements}/>)}</group>;
}
// Instances initializes on every material commit through its material dependency.
function AlphaInstances(props:Parameters<typeof Instances>[0]){return <Instances {...props}/>;}
function placementsFor(family:number,reduced=false){
 const d=new Object3D();return botanicalCompositions[family].slice(0,reduced?1:2).map((p,i)=>{
  d.position.set(Math.sin(p.angle)*p.radius,-.11,Math.cos(p.angle)*p.radius);d.rotation.set(0,p.angle+i*.43,0);d.scale.setScalar(p.scale);d.updateMatrix();return d.matrix.clone();
 });
}
export function AlphaHabitat(){
 const {settings}=useArcadia();const reduced=settings.graphics==='PERFORMANCE';
 const plants=useMemo(()=>[0,1,2].map(family=>placementsFor(family,reduced)),[reduced]);
 return <group name="AlphaHabitat" userData={{visualOnly:true,sector:'sector-alpha',doorMetadata:alphaConnections.map(c=>c.door)}}>
  <AlphaFinalArchitecture/><FinalPlazaReflection/>
  <PlazaInfrastructureArt/>
  <AlphaDoors/>
  {['broad','fern','canopy'].map((family,i)=><RepeatedKit key={family} asset={`alpha-finish-botanical-${family}`} placements={plants[i]}/>)}
 </group>;
}

/** Proximity to existing rendered Agents opens the pressure leaves. The state
 * is ephemeral animation only: no operational route or permission is created. */
export function AlphaDoors(){
 const leaf=useVisualAsset('alpha-finish-door-leaf');
 const meshes=useMemo(()=>{leaf.updateMatrixWorld(true);const list:Mesh[]=[];leaf.traverse(o=>{if(o instanceof Mesh)list.push(o);});return list;},[leaf]);
 const {command}=useArcadia();const quiet=useQuietMotion();const amounts=useRef([0,0,0,0]),open=useRef([false,false,false,false]);const point=useMemo(()=>new Vector3(),[]);
 const scene=useThree(s=>s.scene),inhabitants=useRef<Object3D[]>([]),positions=useRef<Vector3[]>([]);
 useEffect(()=>{const scan=()=>{const nodes:Object3D[]=[];scene.traverse(o=>{if(o.userData.asset==='agent-canonical'||o.userData.supportCharacter||o.userData.ambientDoorProxy)nodes.push(o);});inhabitants.current=nodes;};scan();const timer=setInterval(scan,1000);return()=>{clearInterval(timer);inhabitants.current=[];};},[scene]);
 useFrame((_,dt)=>{
  if(command.emergency!=='CLEAR')return;
  let count=0;for(const o of inhabitants.current){if(o.userData.presence==='OFFLINE')continue;let visible=true;for(let ancestor:Object3D|null=o;ancestor;ancestor=ancestor.parent)visible&&=ancestor.visible;if(!visible)continue;o.getWorldPosition(point);const position=positions.current[count]??new Vector3();position.copy(point);positions.current[count++]=position;}positions.current.length=count;const agents=positions.current;
  alphaConnections.forEach((c,i)=>{const r=c.radius+6.06*.62,x=Math.sin(c.angle)*r,z=Math.cos(c.angle)*r;open.current[i]=agents.some(p=>doorwayProximity(p,{x,z,angle:c.angle},open.current[i]));const target=open.current[i]?1:0;amounts.current[i]=quiet?target:amounts.current[i]+(target-amounts.current[i])*(1-Math.exp(-Math.min(dt,.1)*5));});
 });
 return <group name="AlphaDoors" userData={{visualOnly:true,asset:'alpha-finish-door-leaf',travel:1.45}}>{meshes.map((mesh,i)=><ClippedDoorInstances key={i} mesh={mesh} amounts={amounts} open={open}/>)}</group>;
}
/** Each Agent owns its presentation clock; focus/page changes do not restart it. */
export function CommandAgentRoutine({agent,index}:{agent:Agent;index:number}){
 const {command}=useArcadia();const quiet=useQuietMotion();const group=useRef<Group>(null),time=useRef(0);
 useFrame((_,dt)=>{
  if(!group.current)return;
  const mobile=!['OFFLINE','WAITING','BLOCKED','ALERT','EXHAUSTED'].includes(agent.presence),live=!quiet&&command.emergency==='CLEAR'&&mobile;
  if(live)time.current+=Math.min(dt,.10);
  // Keep position when Core pauses/waits; never teleport through furniture.
  const s=roomOccupationSample('COMMAND',index,time.current,'IDLE');
  group.current.position.set(s.x,0,s.z);
  const frame=Math.min(dt,.10),delta=normalizedAngle(s.yaw-group.current.rotation.y),step=delta*(1-Math.exp(-frame*2.65));
  if(live){group.current.rotation.y+=step;const lean=s.lean+Math.max(-.008,Math.min(.012,s.acceleration*.10));group.current.rotation.x+=(lean-group.current.rotation.x)*(1-Math.exp(-frame*4.2));group.current.rotation.z+=(-Math.min(.042,Math.max(-.042,step/Math.max(frame,.001)*.027))-group.current.rotation.z)*(1-Math.exp(-frame*4));}
  group.current.userData.headCompensation=s.headCompensation;
  group.current.userData.gazeYaw=s.headYaw;
  group.current.userData.motionSpeed=live?s.speed:0;group.current.userData.motionAcceleration=live?s.acceleration:0;
  group.current.userData.yawVelocity=live?step/Math.max(dt,.001):0;
  group.current.userData.visualAction=actionForPresence(agent.presence,s.visualAction);
  group.current.userData.thrustMode=!mobile?'IDLE':s.speed>.008?s.acceleration>.012?'ACCELERATE':s.acceleration<-.012?'STOP':'MOVE':'IDLE';
  group.current.userData.action=s.action;group.current.userData.presentationTime=time.current;group.current.userData.presence=agent.presence;
 });
 const start=roomOccupationSample('COMMAND',index,0,'IDLE');
 return <group ref={group} name={`CommandRoutine-${agent.id}`} position={[start.x,0,start.z]} userData={{agentId:agent.id,visualLane:index,visualRoutine:true,visualOnly:true}}><AgentPresence3D agent={agent} position={[0,.45,0]} scale={.85}/></group>;
}

/** Shared finished architecture of existing Rooms, with isolated accent only. */
export function AlphaRoomShell({accent,template}:{accent:string;template?:RoomTemplate}){
 const walls:Partial<Record<RoomTemplate,string>>={STUDIO:'character-life-walls-v2-studio',LAB:'character-life-walls-v1-lab',ACADEMY:'character-life-walls-v1-academy',WORKSHOP:'character-life-walls-v1-workshop'};const asset=(template&&walls[template])||'completion-v1-envelope';const scene=useVisualAsset(asset);
 const {settings}=useArcadia();
 useEffect(()=>{scene.traverse(o=>{if(!(o instanceof Mesh)||Array.isArray(o.material))return;if(!o.material.transparent)o.raycast=Mesh.prototype.raycast;if(o.material.name==='RoomWall_CoveLED'){o.castShadow=false;(o.material as MeshStandardMaterial).toneMapped=false;}if(o.material.name==='RoomAccentLED'){const m=o.material as MeshStandardMaterial;m.color.set(accent);m.emissive.set(accent);m.emissiveIntensity=1.8;m.toneMapped=false;}});},[accent,scene,settings.graphics]);
 return <group name="AlphaRoomShell" userData={{asset,visualOnly:true,widthScale:1.35,depthScale:1.30}}><primitive object={scene} dispose={null}/></group>;
}

/** Existing orbital background; meteor is owned by the visual life director. */
export function OrbitalAtmosphere(){return <group name="OrbitalAtmosphere" userData={{visualOnly:true}}><OrbitalStarField/><OrbitalMoon/></group>;}

export function NucleusParticles({color,paused}:{color:string;paused:boolean}){
 const ref=useRef<InstancedMesh>(null),time=useRef(0);const quiet=useQuietMotion();const d=useMemo(()=>new Object3D(),[]);const material=useMemo(()=>new MeshBasicMaterial({color:new Color('#21b4ff'),transparent:true,opacity:.58,blending:AdditiveBlending,depthWrite:false,toneMapped:false}),[]);
 useEffect(()=>{material.color.set(color);},[material,color]);useEffect(()=>()=>material.dispose(),[material]);
 useFrame((_,dt)=>{if(!ref.current)return;if(!quiet&&!paused)time.current+=Math.min(dt,.1);for(let i=0;i<24;i++){const phase=i*2.399+time.current*.35;d.position.set(Math.sin(phase)*.83,.6+((i*.133+time.current*.26)%2.3),Math.cos(phase)*.83);d.scale.setScalar(.014+(i%3)*.004);d.updateMatrix();ref.current.setMatrixAt(i,d.matrix);}ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();});
 return <instancedMesh ref={ref} name="NucleusParticles" args={[undefined,material,24]} raycast={()=>{}}><sphereGeometry args={[1,6,4]}/></instancedMesh>;
}

export function AgentOptics({scene,live,presence}:{scene:Group;live:boolean;presence:Agent['presence']}){
 const time=useRef(0),blinkValue=useRef(1),gaze=useRef(0),nod=useRef(0);const eyes=useMemo(()=>{const list:Mesh[]=[];scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material.name==='PresenceLEDOptical')list.push(o);});return list;},[scene]);
 const halo=useMemo(()=>{const geometry=new PlaneGeometry(.039,.035);const material=new ShaderMaterial({uniforms:{uColor:{value:new Color('#21b4ff')},uOpacity:{value:.18}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform vec3 uColor;uniform float uOpacity;void main(){vec2 p=(vUv-.5)*2.;float r=length(p);float a=exp(-r*r*5.)*(1.-smoothstep(.65,1.,r));gl_FragColor=vec4(uColor*2.,a*uOpacity);}',transparent:true,depthWrite:false,toneMapped:false,blending:AdditiveBlending});const group=new Group();for(const x of [-.029,.029]){const mesh=new Mesh(geometry,material);mesh.position.set(x,.190,.084);mesh.raycast=()=>{};group.add(mesh);}group.name='OpticalHalo';return {group,geometry,material};},[]);
 useEffect(()=>{const head=scene.getObjectByName('HeadPivot');head?.add(halo.group);return()=>{head?.remove(halo.group);};},[scene,halo]);
 useEffect(()=>()=>{halo.geometry.dispose();halo.material.dispose();},[halo]);
 useFrame((_,dt)=>{
  if(live)time.current+=Math.min(dt,.1);const t=time.current%6.7;
  if(live)blinkValue.current=t>6.45?Math.max(.12,Math.abs((t-6.575)/.125)):1;
  const blink=blinkValue.current;eyes.forEach(o=>{o.scale.y=blink;o.position.y=.19*(1-blink);});
  const head=scene.getObjectByName('HeadPivot');let routine:Object3D|null=scene.parent;while(routine&&!routine.userData.visualRoutine)routine=routine.parent;
  if(head){
   if(live){
    const action=routine?.userData.visualAction,phase=time.current+(routine?.userData.visualLane??0)*2.3;
    const purposeful=routine&&['LOOK_AT','MOVE','GO_TO_STATION','RETURN','ANALYZE_PANEL','OBSERVE_HOLOGRAM','TALK_TO_AGENT'].includes(action);
    const aimed=purposeful?Math.min(.65,Math.max(-.65,normalizedAngle((routine!.userData.gazeYaw??0)-routine!.rotation.y))):Math.sin(phase*.29)*.045;
    gaze.current+=(aimed-gaze.current)*(1-Math.exp(-dt*8.5));
    const targetNod=(presence==='THINKING'?.026*Math.sin(phase*.85):presence==='SUCCESS'?-.045:action==='ANALYZE_PANEL'?-.030+Math.sin(phase*.72)*.010:action==='OBSERVE_HOLOGRAM'?-.075+Math.sin(phase*.44)*.008:action==='TALK_TO_AGENT'?Math.sin(phase*1.6)*.026:0)-(routine?.rotation.x??0)*.82;
    nod.current+=(targetNod-nod.current)*(1-Math.exp(-dt*5.5));
   }
   head.rotation.y=gaze.current;head.rotation.x=nod.current;
   // Rotation around the GLB's physical head centre prevents the existing
   // root-origin pivot from sweeping the whole head sideways during a nod.
   const [x,y,z]=headPivotCompensation(head.rotation.x,head.rotation.y,head.rotation.z);head.position.set(x,y,z);
  }
  const visible=eyes.find(o=>o.parent?.visible);if(visible&&!Array.isArray(visible.material))halo.material.uniforms.uColor.value.copy((visible.material as MeshStandardMaterial).emissive);
  halo.material.uniforms.uOpacity.value=(presence==='OFFLINE'?.012:presence==='EXHAUSTED'?.045:.2)*blink;
  scene.userData.visualBlink=blink;scene.userData.visualGaze=gaze.current;scene.userData.visualAction=routine?.userData.visualAction??actionForPresence(presence,'IDLE');
 },.1);
 return null;
}
