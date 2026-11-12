import {UltimateNature} from './nature/UltimateNature';
import {VesselShadowCache} from './VesselShadowCache';
import {VesselRoomDetail} from './VesselRoomDetail';
import {ProductionBench} from './ProductionBench';
import {EmbodimentDiagnostics} from './EmbodimentDiagnostics';
import {presentationClock} from './presentationClock.mjs';
import {worldActors} from './embodimentProjection.mjs';
import {AgentEmbodimentBinding} from './AgentEmbodimentBinding';
import { Suspense, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, RoundedBox } from '@react-three/drei';
import { DirectionalLight, Object3D, PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsType } from 'three-stdlib';
import { actions, useArcadia } from '../core/store';
import type { Agent, Room, WorldTheme } from '../core/types';
import type { CSSProperties } from 'react';
import { ChevronRight } from 'lucide-react';
import { AgentPresence3D } from '../rooms/AgentPresence3D';
import {TagMotion} from '../foundation/tagMotion';
import { roomContext } from '../rooms/context';
import { GrayboxAgent } from './GrayboxAgent';
import { CanonicalRoom, CanonicalNucleus, SpaceVista, VisualTelemetry } from './CanonicalAssets';
import {ManagedStudioEnvironment} from './completion/ManagedStudioEnvironment';
import { commandAgentPositions, visualStage } from './visualAssets';
import {RuntimeFinish,DomeFront,PressureShell} from './RuntimeArt';
import {AlphaHabitat,AlphaRoomShell,CommandAgentRoutine,OrbitalAtmosphere} from './AlphaPresentation';
import {roomPosition} from './sectorAlphaLayout';
import {ReinoAtmosphere,ReinoMarket,ReinoRoom} from './campus/ReinoWorld';
import {ReinoCirculatingAgent,ReinoSupportWorld,ReinoYardAgent} from './campus/ReinoActors';
import {ReinoBmo} from './campus/ReinoBmo';
import {ReinoCameraGuard} from './campus/ReinoCameraGuard';
import {RoomRepoHealth} from './RoomRepoHealth';
import {FrameCpuProbe,QualityGovernor,ShadowThrottle} from './qualityGovernor';
import {cameraLimits,panoramaEye,reinoPanoramaEye,reinoPanoramaTarget,shouldFocusRoom} from './cameraPresentation';
import {allowMissedClick,pointerTravel} from './pointerPresentation';
import {AgentStudioScene} from '../agents/AgentStudioScene';
import {AcademyRoomArt,WorkshopRoomArt} from './OperationalRoomArt';
import {AtelierRoomArt} from './AtelierRoomArt';
import {RoomAgentRoutine} from './RoomAgentRoutine';
import {HabitatCirculatingAgent} from './HabitatCirculation';
import {circulationIds,circulationLanes} from './circulationPresentation';
import {SupportWorld} from '../support/SupportWorld';
import {selectCommandRoomAsset} from './room-asset-selection.mjs';
import {LabRoomArt} from './LabRoomArt';
import {RoomAccessArt} from './RoomAccessArt';
import {WorldLifeDirector} from './completion/WorldLifeDirector';

function Box({position=[0,0,0],size=[1,1,1],color='#e3eaf1'}:{position?:[number,number,number];size?:[number,number,number];color?:string}){return <RoundedBox position={position} args={size} radius={Math.min(.12,...size.map(n=>n/3))} smoothness={2} castShadow receiveShadow><meshStandardMaterial color={color} roughness={.35} metalness={.22}/></RoundedBox>;}
function Ring({radius=1,y=0,color='#72cfff'}:{radius?:number;y?:number;color?:string}){return <mesh rotation={[-Math.PI/2,0,0]} position={[0,y,0]}><torusGeometry args={[radius,.025,6,72]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.3}/></mesh>;}
function Cylinder({radius=1,height=.2,y=0,color='#edf1f6'}:{radius?:number;height?:number;y?:number;color?:string}){return <mesh position={[0,y,0]} castShadow receiveShadow><cylinderGeometry args={[radius,radius,height,48]}/><meshStandardMaterial color={color} metalness={.32} roughness={.4}/></mesh>;}
const AgentProxy = visualStage==='graybox'?GrayboxAgent:AgentPresence3D;
function Plant({position=[0,0,0],large=false}:{position?:[number,number,number];large?:boolean}){return <group position={position} scale={large?1.5:1}><Box size={[.4,.3,.4]} position={[0,.15,0]}/><mesh position={[0,.55,0]}><cylinderGeometry args={[.035,.05,.7,8]}/><meshStandardMaterial color="#665342"/></mesh>{[0,1,2].map(i=><mesh key={i} position={[Math.sin(i*2)*.14,.8+i*.15,Math.cos(i*2)*.14]} scale={[.33,.3,.33]} castShadow><icosahedronGeometry args={[1,1]}/><meshStandardMaterial color={['#4e8767','#68a17a','#487d57'][i]}/></mesh>)}</group>;}
function Screen({position,color='#58baff',wide=false}:{position:[number,number,number];color?:string;wide?:boolean}){return <group position={position}><Box size={[wide?3.1:1.1,.8,.13]} color="#283d55"/><mesh position={[0,0,.075]}><planeGeometry args={[wide?2.95:.95,.64]}/><meshStandardMaterial color="#0d2946" emissive="#143b62" emissiveIntensity={.6}/></mesh>{[0,1,2,3,4].map(i=><Box key={i} size={[.07,.16+i%3*.13,.025]} position={[i*.14-.3,-.15+i%3*.045,.095]} color={color}/>)}</group>;}
function BoundAgent({agent,children}:{agent:Agent;children:React.ReactNode}){return <AgentEmbodimentBinding agentId={agent.id} actorKey={agent.actorKey}>{children}</AgentEmbodimentBinding>}
function RoomProxy({room,world,agents}:{room:Room;world:WorldTheme;agents:Agent[]}){
 room={...room,position:roomPosition(room,world,visualStage==='integrated')};
 if(world==='CAMPUS')return <ReinoRoom room={room}>{agents.map((agent,i)=><BoundAgent key={agent.id} agent={agent}><ReinoYardAgent agent={agent} index={i} template={room.template}><AgentProxy agent={agent} position={[0,.05,0]} scale={.85}/></ReinoYardAgent></BoundAgent>)}</ReinoRoom>;
 const commandAsset=selectCommandRoomAsset(world,room.template,visualStage);
 if(commandAsset)return <Suspense fallback={<RoomGraybox room={room} world={world} agents={agents}/>}><CanonicalRoom room={room} assetPath={commandAsset}>{visualStage==='integrated'&&<RoomAccessArt roomId={room.id} command/>}{agents.map((agent,i)=><BoundAgent key={agent.id} agent={agent}>{visualStage==='integrated'?<CommandAgentRoutine key={agent.id} agent={agent} index={i}/>:<AgentProxy key={agent.id} agent={agent} position={commandAgentPositions[i%commandAgentPositions.length]} scale={.85}/>}</BoundAgent>)}</CanonicalRoom></Suspense>;
 return <RoomGraybox room={room} world={world} agents={agents}/>;
}
function RoomGraybox({room,world,agents}:{room:Room;world:WorldTheme;agents:Agent[]}){
 const campus=world==='CAMPUS';
 const finished=!campus&&visualStage==='integrated';
 const {navigation}=useArcadia();
 return <group position={room.position}>
 <group userData={{roomId:room.id}} onClick={e=>{e.stopPropagation();if(e.delta>2)return;if(shouldFocusRoom(navigation,room.id))actions.focusRoom(room.id);}} onPointerOver={()=>{document.body.style.cursor='pointer';}} onPointerOut={()=>{document.body.style.cursor='auto';}}>
 {finished?<Suspense fallback={null}><AlphaRoomShell accent={room.accent} template={room.template}/></Suspense>:<><Cylinder radius={2.65} height={.4} y={.05} color={campus?'#ddcfb7':'#a6b5c8'}/><Cylinder radius={2.5} height={.1} y={.3} color={campus?'#f0e2c8':'#e0e7f0'}/><Ring radius={2.5} y={.36} color={room.accent}/></>}
 {finished&&<Suspense fallback={null}><RoomAccessArt roomId={room.id}/></Suspense>}
 {!finished&&(!campus||room.template!=='ACADEMY')&&<><Box size={[4.3,1.65,.3]} position={[0,1.18,-1.8]} color={campus?'#ece1cf':'#dbe4ef'}/><Box size={[.22,1.4,2.5]} position={[-2.1,1.08,-.5]} color={campus?'#e9dfcd':'#c6d3e4'}/><Box size={[.22,1.4,2.5]} position={[2.1,1.08,-.5]} color={campus?'#e9dfcd':'#c6d3e4'}/></>}
 <VesselRoomDetail roomId={room.id}>
 {room.template==='COMMAND'&&<><Screen position={[0,1.45,-1.6]} wide/><Cylinder radius={1.02} height={.18} y={.9}/><Cylinder radius={.35} height={.5} y={.59} color="#667d96"/><Ring radius={.8} y={1.01} color={room.accent}/><mesh position={[0,1.28,0]}><sphereGeometry args={[.24,20,20]}/><meshStandardMaterial color={room.accent} wireframe emissive={room.accent} emissiveIntensity={1}/></mesh></>}
 {finished&&room.template==='LAB'&&<Suspense fallback={null}><LabRoomArt room={room}/></Suspense>}
 {!finished&&room.template==='LAB'&&<><Cylinder radius={.65} height={.2} y={.6}/><mesh position={[0,1.35,0]}><cylinderGeometry args={[.52,.52,1.4,32,1,true]}/><meshPhysicalMaterial color={room.accent} transparent opacity={.2} roughness={.1} side={2}/></mesh><Ring radius={.58} y={2.08} color={room.accent}/><Ring radius={.58} y={.7} color={room.accent}/><Box position={[-1.25,.75,.1]} size={[.7,.8,1.6]}/><Screen position={[1.2,1.25,-1.6]}/></>}
 {finished&&room.template==='WORKSHOP'&&<Suspense fallback={null}><WorkshopRoomArt room={room}/></Suspense>}
 {!finished&&room.template==='WORKSHOP'&&<><Box position={[0,.8,0]} size={[2.1,.35,1.1]}/><Box position={[-1.4,.9,-1.4]} size={[.8,1.3,.5]} color="#607187"/><group position={[1.4,.55,-.6]}><Cylinder radius={.35} height={.25}/><Box position={[0,.6,0]} size={[.22,1,.22]} color={room.accent}/><Box position={[-.35,1.1,0]} size={[.9,.2,.2]} color={room.accent}/></group><Screen position={[0,1.3,-1.6]}/></>}
 {finished&&room.template==='ACADEMY'&&<Suspense fallback={null}><AcademyRoomArt room={room}/></Suspense>}
 {!finished&&room.template==='ACADEMY'&&<><Cylinder radius={1.5} height={.08} y={.4} color={campus?'#d9c49f':'#35445c'}/><Ring radius={1.4} y={.46} color={room.accent}/>{[-1,1].map(x=><group key={x} position={[x*1.7,.4,-.9]}><Cylinder radius={.3} height={.2}/><Box position={[0,.65,0]} size={[.3,1.1,.3]} color={campus?'#9d754b':'#2c3542'}/></group>)}</>}
  {finished&&room.template==='STUDIO'&&<AtelierRoomArt room={room}/>}
  {!finished&&room.template==='STUDIO'&&<><Box position={[.4,.8,.1]} size={[1.7,.16,1]}/><Box position={[-1.25,1.2,-.3]} size={[.9,1.3,.08]} color="#eee7d7"/><mesh position={[-1.25,1.21,-.24]}><circleGeometry args={[.26,32]}/><meshStandardMaterial color={room.accent}/></mesh><Box position={[0,1.1,-1.55]} size={[2.4,1,.2]} color="#9c8c78"/></>}
 {campus&&room.template==='LAB'&&<group position={[0,0,-1.4]}><mesh position={[0,2.65,0]} castShadow><cylinderGeometry args={[.65,.8,2.9,12]}/><meshStandardMaterial color="#eee4d3"/></mesh><mesh position={[0,4.25,0]}><sphereGeometry args={[.9,16,12,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color="#76afd3" metalness={.45} roughness={.22}/></mesh><Ring radius={.95} y={4.2}/></group>}
 {!(world==='VESSEL'&&visualStage==='integrated')&&[-1.7,1.7].map(x=><Plant key={x} position={[x,.35,-1.1]}/>)}
 {agents.map((agent,i)=><BoundAgent key={agent.id} agent={agent}>{finished&&(room.template==='ACADEMY'||room.template==='WORKSHOP'||room.template==='LAB'||room.template==='STUDIO')?<RoomAgentRoutine key={agent.id} agent={agent} index={Math.max(0,room.agentIds.indexOf(agent.id))} template={room.template}/>:<AgentProxy key={agent.id} agent={agent} position={[i===0?-.8:.9,.45,1]} scale={.85}/>}</BoundAgent>)}
 </VesselRoomDetail>
 </group>

 </group>;
}
function Nucleus({campus,onOpen}:{campus:boolean;onOpen:()=>void}){return <group onClick={e=>{e.stopPropagation();if(e.delta>2)return;onOpen();}}><Cylinder radius={2.3} height={.3} y={.2}/><Ring radius={2.15} y={.4}/>{campus?<><mesh position={[0,2.05,0]} rotation={[0,0,.12]} castShadow><cylinderGeometry args={[.3,.6,3.4,10]}/><meshStandardMaterial color="#78604a"/></mesh>{[0,1,2,3,4,5,6].map(i=><mesh key={i} position={[Math.sin(i*2.4)*1.1,3.7+(i%3)*.45,Math.cos(i*2.4)*1.05]} scale={[1.15,.9,1.1]} castShadow><icosahedronGeometry args={[1.2,2]}/><meshStandardMaterial color={i%2?'#6e9c67':'#508566'}/></mesh>)}<mesh position={[0,2,.34]}><cylinderGeometry args={[.028,.035,2.8,8]}/><meshStandardMaterial color="#81dfff" emissive="#81dfff" emissiveIntensity={1.5}/></mesh></>:<><Cylinder radius={.95} height={.3} y={.65}/><Ring radius={1.05} y={.85}/><mesh position={[0,1.95,0]}><cylinderGeometry args={[.77,.77,2.2,48,1,true]}/><meshPhysicalMaterial color="#70d7ff" transparent opacity={.18} side={2} roughness={.08}/></mesh><Ring radius={.85} y={3.1}/>{[0,1,2,3,4].map(i=><mesh key={i} position={[Math.sin(i*1.3)*.35,1.95,Math.cos(i*1.3)*.35]}><cylinderGeometry args={[.017,.017,2.2,8]}/><meshStandardMaterial color="#94e4ff" emissive="#75ccff" emissiveIntensity={2}/></mesh>)}<mesh position={[0,1.9,0]}><icosahedronGeometry args={[.42,1]}/><meshStandardMaterial color="#76cfff" wireframe emissive="#76cfff" emissiveIntensity={1.2}/></mesh></>}</group>;}
  function CameraRig(){const {navigation:observedNavigation,settings,core}=useArcadia();const lastWorldNavigation=useRef(observedNavigation);if(observedNavigation.page!=='nucleus')lastWorldNavigation.current=observedNavigation;const navigation=observedNavigation.page==='nucleus'?lastWorldNavigation.current:observedNavigation;const {camera,size}=useThree();const controls=useRef<OrbitControlsType>(null);const moving=useRef(true);const room=core.rooms.find(r=>r.id===navigation.roomId);const target=useRef(new Vector3());const eye=useRef(new Vector3(0,19,25));
 const position=room&&roomPosition(room,settings.worldTheme,visualStage==='integrated');const roomX=position?.[0]||0;const roomZ=position?.[2]||0;
 const canonicalRoom=settings.worldTheme==='VESSEL'&&room?.template==='COMMAND'&&['room','integrated'].includes(visualStage);const vessel=settings.worldTheme==='VESSEL'&&visualStage==='integrated';const targetY=navigation.mode==='ROOM'?(canonicalRoom?1.15:1):navigation.mode==='PANORAMA'&&vessel?1.5:0;
   const studio=navigation.page==='agents';const dronePreview=studio&&core.supportBots?.some(bot=>bot.id===navigation.entityId&&bot.kind==='DRONE')===true;
 useEffect(()=>{if(!(camera instanceof PerspectiveCamera))return;if(studio)camera.setViewOffset(size.width,size.height,size.width>1150?120:100,0,size.width,size.height);else if(canonicalRoom&&navigation.mode!=='PANORAMA')camera.setViewOffset(size.width,size.height,size.width>900?160:145,0,size.width,size.height);else camera.clearViewOffset();},[camera,size.width,size.height,canonicalRoom,navigation.mode,studio]);
 const aspect=size.width/size.height;const limits=studio?{min:2.6,max:7}:cameraLimits(navigation.mode);
 const suspendedCamera=useRef<{position:Vector3;orbit:Vector3;target:Vector3;eye:Vector3;moving:boolean;key:string}|null>(null);
 useLayoutEffect(()=>{const key=[navigation.mode,roomX,roomZ,settings.worldTheme,studio].join('|');
 if(observedNavigation.page==='nucleus'){if(!suspendedCamera.current&&controls.current)suspendedCamera.current={position:camera.position.clone(),orbit:controls.current.target.clone(),target:target.current.clone(),eye:eye.current.clone(),moving:moving.current,key};return;}
 if(suspendedCamera.current){const saved=suspendedCamera.current;suspendedCamera.current=null;if(saved.key===key&&controls.current){camera.position.copy(saved.position);controls.current.target.copy(saved.orbit);target.current.copy(saved.target);eye.current.copy(saved.eye);moving.current=saved.moving;controls.current.enableDamping=false;controls.current.update();return;}}
 if(navigation.mode==='PANORAMA'&&settings.worldTheme==='CAMPUS')target.current.set(...reinoPanoramaTarget);else target.current.set(roomX,targetY,roomZ);eye.current.set(...(navigation.mode==='PANORAMA'?(settings.worldTheme==='CAMPUS'?reinoPanoramaEye:panoramaEye(vessel,aspect)):navigation.mode==='FOCUS'?[roomX+6,8,roomZ+9]:canonicalRoom?[roomX+3.4,4.1,roomZ+7.2]:vessel?[roomX+3.1,4.55,roomZ+7.0]:[roomX+2.3,3.7,roomZ+5.3]) as [number,number,number]);moving.current=true;if(controls.current){controls.current.enabled=false;controls.current.enableDamping=false;controls.current.update();}},[navigation.mode,observedNavigation.page,roomX,roomZ,targetY,canonicalRoom,vessel,aspect,settings.worldTheme,camera,studio]);
 useFrame((_,dt)=>{const orbit=controls.current;if(!orbit)return;if(moving.current){orbit.enabled=false;orbit.enableDamping=false;const speed=1-Math.exp(-dt*5);camera.position.lerp(eye.current,speed);orbit.target.lerp(target.current,speed);orbit.update();if(camera.position.distanceTo(eye.current)<.02&&orbit.target.distanceTo(target.current)<.02){camera.position.copy(eye.current);orbit.target.copy(target.current);orbit.update();moving.current=false;orbit.enableDamping=true;}}orbit.enabled=!moving.current&&['home','agents'].includes(navigation.page)&&!document.querySelector('[aria-modal="true"]');});
 useEffect(()=>{if(!import.meta.env.DEV)return;Object.assign(window,{__ARCADIA_VISUAL_CAMERA__:(eye:[number,number,number],target:[number,number,number])=>{if(!controls.current)return;moving.current=false;camera.position.set(...eye);controls.current.target.set(...target);controls.current.update();}});return()=>{Reflect.deleteProperty(window,'__ARCADIA_VISUAL_CAMERA__');};},[camera]);
   useLayoutEffect(()=>{if(!studio||!(camera instanceof PerspectiveCamera))return;target.current.set(0,1.38,0);eye.current.set(.15,dronePreview?3.9:2.7,5.6);moving.current=true;camera.setViewOffset(size.width,size.height,size.width>1150?120:100,0,size.width,size.height);},[studio,dronePreview,camera,size.width,size.height]);
 // Campus walking camera: pan across the village on the ground plane, zoom towards the cursor down to street level;
 // ReinoCameraGuard keeps it above the ground and inside the valley.
 const reinoWalk=settings.worldTheme==='CAMPUS'&&!studio&&navigation.page==='home';
 return <><OrbitControls ref={controls} makeDefault minDistance={reinoWalk?3.2:limits.min} maxDistance={limits.max} minPolarAngle={.12} maxPolarAngle={reinoWalk?Math.PI/2.06:Math.PI/2.3} enablePan={reinoWalk} screenSpacePanning={false} panSpeed={.9} zoomToCursor={reinoWalk} dampingFactor={.09} zoomSpeed={.7}/>{settings.worldTheme==='CAMPUS'&&!studio&&<ReinoCameraGuard/>}</>;
}
function HabitatLighting(){
 const light=useRef<DirectionalLight>(null);const {navigation,core,settings,worldPhase}=useArcadia();const room=core.rooms.find(r=>r.id===navigation.roomId);const position=room&&roomPosition(room,settings.worldTheme,visualStage==='integrated');const studio=navigation.page==='agents';const close=navigation.mode!=='PANORAMA'&&!studio;const command=close&&room?.template==='COMMAND';const x=close?position?.[0]||0:0,z=close?position?.[2]||0:0;const extent=close||studio?5.4:29;const refined=close&&!command&&!studio&&settings.worldTheme==='VESSEL';const warmRoom=room?.template==='STUDIO'||room?.template==='WORKSHOP';const mapSize=settings.graphics==='HIGH'?4096:2048;
 useEffect(()=>{if(!light.current)return;light.current.target.position.set(x,0,z);light.current.target.updateMatrixWorld();},[x,z]);
 // three allocates the shadow target once; a runtime preset change must drop it or the old-size map is sampled with the new mapSize.
 useLayoutEffect(()=>{const shadow=light.current?.shadow;if(!shadow?.map||shadow.map.width===mapSize)return;shadow.map.dispose();shadow.map=null;},[mapSize]);
 return <><ambientLight intensity={.025}/><hemisphereLight args={['#c4d9ef','#142435',command?.16:.12]}/><directionalLight ref={light} position={studio?[-3,7,4]:[x-9,12,z-9]} color={worldPhase==='AFTERNOON'?'#ffe6cd':'#edf3ff'} intensity={command?4.1:studio?2.7:refined?2.8:3.6} castShadow shadow-mapSize={[mapSize,mapSize]} shadow-bias={-.00012} shadow-normalBias={.012} shadow-camera-near={.5} shadow-camera-far={85} shadow-camera-left={-extent} shadow-camera-right={extent} shadow-camera-top={extent} shadow-camera-bottom={-extent}/><directionalLight position={[9,5,9]} intensity={command?.85:.62} color="#b9d9ed"/>
 <pointLight position={[x-(refined?2.0:1.8),refined?2.55:2.7,z-(refined?1.8:1.4)]} intensity={refined?25:18} distance={refined?6:5} decay={2} color={refined?(warmRoom?'#ffd29a':room?.template==='ACADEMY'?'#ed8a98':'#b8e7f8'):'#d4eeff'}/><pointLight position={[x+(refined?2.1:1.7),refined?2.45:2.3,z+(refined?-.6:.4)]} intensity={refined?20:12} distance={refined?5.8:4.5} decay={2} color={refined?(warmRoom?'#ffdfb6':'#b9dded'):'#ffe8cc'}/><pointLight position={[0,2.7,0]} intensity={28} distance={7} decay={2} color="#74c8ef"/></>;
}
function Scene({labelNodes}:{labelNodes:LabelNodes}){const {core:domainCore,settings,navigation,worldPhase:phase,dataSource}=useArcadia();const core={...domainCore,agents:worldActors(domainCore.agents,dataSource==='SQLITE')};const campus=settings.worldTheme==='CAMPUS';const night=phase==='NIGHT';
 // Arcádia is an ecosystem, not a game: each agent stays in the room of its project, so the Reino has no touring agents.
 const campusIds:string[]=[];
 const production=!campus&&visualStage==='integrated';
 return <>{campus?<ReinoAtmosphere/>:<><color attach="background" args={[campus?(night?'#1a3144':'#bccfd8'):production?'#050b16':'#101d33']}/><fog attach="fog" args={[campus?(night?'#1a3144':'#bccfd8'):production?'#050b16':'#101d33',production?55:38,production?120:85]}/>{production?<HabitatLighting/>:<><ambientLight intensity={visualStage==='graybox'?(night?.7:1.5):(night?.35:.55)}/><hemisphereLight args={[night?'#adc9ee':'#eaf5ff',campus?'#607755':'#465c80',visualStage==='graybox'?1.5:.8]}/><directionalLight position={[4,16,8]} intensity={visualStage==='graybox'?(night?2:3):(night?1.6:2.1)} color={phase==='AFTERNOON'?'#ffe0b1':'#f6f5ff'} castShadow shadow-bias={-.00015} shadow-normalBias={.025} shadow-mapSize={[2048,2048]} shadow-camera-left={-22} shadow-camera-right={22} shadow-camera-top={22} shadow-camera-bottom={-22}/></>}</>}
 {(production||campus)&&<RuntimeFinish/>}<group name="HabitatWorld" visible={navigation.page!=='agents'}>
 {production&&<><SpaceVista/><OrbitalAtmosphere/></>}
 {!campus&&!production&&<Stars radius={65} depth={30} count={2100} factor={2.4} fade speed={.035}/>}
 {campus?<Suspense fallback={null}><ReinoMarket/></Suspense>:(visualStage==='integrated')?<Suspense fallback={null}><AlphaHabitat/><PressureShell/><DomeFront/></Suspense>:<><mesh rotation={[-Math.PI/2,0,0]} position={[0,-.25,0]} receiveShadow><circleGeometry args={[campus?35:17,96]}/><meshStandardMaterial color={campus?(night?'#405b51':'#8fa98a'):'#263c58'} roughness={.65}/></mesh>
 {!campus&&<><Ring radius={15} y={-.2} color="#5f8ab6"/><Ring radius={16} y={-.2} color="#426289"/>{[0,1,2,3,4,5,6,7].map(i=><mesh key={i} rotation={[0,i*Math.PI/4,0]} position={[Math.sin(i*Math.PI/4)*15,3,Math.cos(i*Math.PI/4)*15]}><boxGeometry args={[.15,6,.15]}/><meshStandardMaterial color="#49617e" metalness={.5}/></mesh>)}</>}
 {core.rooms.map(room=>{const length=Math.hypot(room.position[0],room.position[2]);return <group key={`path-${room.id}`} position={[room.position[0]/2,-.03,room.position[2]/2]} rotation={[0,Math.atan2(room.position[0],room.position[2]),0]}><Box size={[1.3,.18,length]} color={campus?'#ddd4bd':'#aebed3'}/></group>;})}</>}
 {(campus||production)&&<Suspense fallback={null}><UltimateNature world={settings.worldTheme} graphics={settings.graphics}/></Suspense>}
 {core.rooms.map(room=><RoomProxy key={room.id} room={room} world={settings.worldTheme} agents={core.agents.filter(a=>a.roomId===room.id&&(!production||!circulationIds.some(id=>id===a.id))&&(!campus||!campusIds.includes(a.id)))}/>)}
 {production&&circulationIds.map(id=>{const agent=core.agents.find(a=>a.id===id);return agent&&<BoundAgent key={id} agent={agent}><HabitatCirculatingAgent agent={agent} lane={circulationLanes[id]}/></BoundAgent>;})}
 {production&&<Suspense fallback={null}><SupportWorld/></Suspense>}
 {campus&&<Suspense fallback={null}><ReinoSupportWorld/><ReinoBmo/></Suspense>}
 {campus&&campusIds.map((id,index)=>{const agent=core.agents.find(a=>a.id===id);const room=agent&&core.rooms.find(r=>r.id===agent.roomId);return agent&&room?<BoundAgent key={id} agent={agent}><ReinoCirculatingAgent agent={agent} index={index} home={roomPosition(room,'CAMPUS',true)}><AgentProxy agent={agent} position={[0,.05,0]} scale={.85}/></ReinoCirculatingAgent></BoundAgent>:null;})}
 {!campus&&(visualStage==='integrated'?<Suspense fallback={<Nucleus campus={campus} onOpen={()=>actions.navigate('nucleus')}/>}><CanonicalNucleus campus={campus} onOpen={()=>actions.navigate('nucleus')}/></Suspense>:<Nucleus campus={campus} onOpen={()=>actions.navigate('nucleus')}/>)}
 </group><Suspense fallback={null}>{navigation.page==='agents'&&<AgentStudioScene/>}</Suspense>
 {visualStage!=='graybox'&&!campus&&<ManagedStudioEnvironment/>}<VisualTelemetry/>{import.meta.env.VITE_ARCADIA_BENCH==='1'&&<ProductionBench/>}<QualityGovernor graphics={settings.graphics}/>{campus?<ShadowThrottle/>:<VesselShadowCache/>}{import.meta.env.DEV&&<FrameCpuProbe/>}
 <EmbodimentDiagnostics/><WorldLifeDirector active={production&&navigation.page!=='agents'}/><CameraRig/><LabelProjection nodes={labelNodes}/>
 </>;
}
type LabelNodes = {current: Record<string, HTMLDivElement | null>};
function LabelProjection({nodes}:{nodes:LabelNodes}){
 const {core:domainCore,settings,navigation,dataSource}=useArcadia();const core={...domainCore,agents:worldActors(domainCore.agents,dataSource==='SQLITE')};const {camera,size,scene}=useThree();const point=useRef(new Vector3());const gate=useRef(new TagMotion());
 const routines=useMemo(()=>new Map<string,Object3D>(),[scene,settings.worldTheme]);
 useEffect(()=>{const ids=new Set(core.agents.map(a=>a.id));for(const id of routines.keys())if(!ids.has(id))routines.delete(id);},[routines,core.agents]);
 const anchors=useMemo(()=>{
  const agents=core.rooms.flatMap(room=>core.agents.filter(a=>a.roomId===room.id).map((agent,i)=>{const canonical=!['graybox','agent'].includes(visualStage)&&settings.worldTheme==='VESSEL'&&room.template==='COMMAND';const anchor=canonical?commandAgentPositions[i%commandAgentPositions.length]:[i===0?-.8:.9,.45,1];const position=roomPosition(room,settings.worldTheme,visualStage==='integrated');return {id:agent.id,roomId:room.id,agent:true,position:[position[0]+anchor[0],1.4,position[2]+anchor[2]]};}));
  return [...core.rooms.map(room=>{const position=roomPosition(room,settings.worldTheme,visualStage==='integrated');return {id:room.id,roomId:room.id,agent:false,position:[position[0],settings.worldTheme==='CAMPUS'&&room.template==='LAB'?5.5:2.8,position[2]]};}),{id:'nucleus',roomId:undefined,agent:false,position:settings.worldTheme==='VESSEL'&&visualStage==='integrated'?[0,4.05,0]:[0,.3,2.3]},...agents];
 },[core.rooms,core.agents,settings.worldTheme]);
 useFrame(({clock})=>{
  const moving=gate.current.update(clock.elapsedTime,camera.position.toArray(),camera.quaternion.toArray(),camera instanceof PerspectiveCamera?camera.fov:40);
  anchors.forEach(({id,position,roomId,agent})=>{const node=nodes.current[id];if(!node)return;const contextual=agent?navigation.mode==='ROOM'&&roomId===navigation.roomId:navigation.mode==='PANORAMA'||navigation.mode==='FOCUS'&&id!=='nucleus';if(navigation.page!=='home'||!contextual){node.style.visibility='hidden';node.inert=true;return;}point.current.set(position[0],position[1],position[2]);if(agent&&settings.worldTheme==='VESSEL'&&visualStage==='integrated'){let routine=routines.get(id);let owner=routine;while(owner?.parent)owner=owner.parent;if(owner!==scene){routine=scene.getObjectByName(`CommandRoutine-${id}`)||scene.getObjectByName(`RoomRoutine-${id}`)||scene.getObjectByName(`Circulation-${id}`);if(routine)routines.set(id,routine);else routines.delete(id);}if(routine){routine.getWorldPosition(point.current);point.current.y+=1.35;}}const distance=point.current.distanceTo(camera.position);point.current.project(camera);const x=(point.current.x*.5+.5)*size.width;const y=(-point.current.y*.5+.5)*size.height;
   node.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;
   const visible=navigation.page==='home'&&contextual&&point.current.z<1&&point.current.z>-1&&x>65&&x<size.width-65&&y>55&&y<size.height-65;
   node.style.visibility=visible?'visible':'hidden';
   const flag=(name:string,value:boolean)=>{const next=String(value);if(node.getAttribute(name)!==next)node.setAttribute(name,next);};
   flag('data-moving',moving);flag('data-secondary',navigation.mode==='FOCUS'&&roomId!==navigation.roomId);flag('data-distant',distance>26);flag('data-selected',roomId===navigation.roomId);node.inert=!visible||moving&&!node.contains(document.activeElement);
  });
 });return null;
}
function WorldPresentationClock(){
 const clock=useThree(s=>s.clock),mode=useThree(s=>s.frameloop),timeline=useMemo(()=>presentationClock(),[]);
 useFrame(()=>timeline.record(clock.elapsedTime),-100);
 useLayoutEffect(()=>{if(mode==='never')timeline.pause();else{clock.elapsedTime=timeline.resume();clock.oldTime=performance.now()}},[clock,mode,timeline]);
 return null;
}
export function World({renderEnabled=true,presentationVisible=renderEnabled}:{renderEnabled?:boolean;presentationVisible?:boolean}){
 const {core:domainCore,settings,command,presenceWorld,navigation,dataSource}=useArcadia();
 const core={...domainCore,agents:worldActors(domainCore.agents,dataSource==='SQLITE')};
 const nodes=useRef<Record<string,HTMLDivElement|null>>({});const campus=settings.worldTheme==='CAMPUS';
 const start=useRef({x:0,y:0});const gesture=useRef({travel:0,releasedAt:-Infinity,wheelAt:-Infinity});
 return <div className="world-canvas" data-testid="world-canvas" data-render-enabled={renderEnabled} style={renderEnabled?undefined:{visibility:presentationVisible?'visible':'hidden',pointerEvents:'none'}} onPointerDownCapture={e=>{if(e.target instanceof HTMLCanvasElement){start.current={x:e.clientX,y:e.clientY};gesture.current.travel=0}}} onPointerUpCapture={e=>{if(e.target instanceof HTMLCanvasElement){gesture.current.travel=pointerTravel(start.current,{x:e.clientX,y:e.clientY});gesture.current.releasedAt=performance.now()}}} onWheelCapture={e=>{if(e.target instanceof HTMLCanvasElement)gesture.current.wheelAt=performance.now()}}>
  <Canvas frameloop={renderEnabled?'always':'never'} onPointerMissed={e=>{if(e.type==='click'&&navigation.page==='home'&&navigation.mode==='FOCUS'&&allowMissedClick(gesture.current,performance.now()))actions.back()}} shadows={settings.graphics!=='PERFORMANCE'} dpr={settings.graphics==='HIGH'?[1,2]:[1,1.5]} camera={{position:[0,19,25],fov:40,near:.1,far:150}} gl={{antialias:true}}><WorldPresentationClock/><Suspense fallback={null}><Scene labelNodes={nodes}/></Suspense></Canvas>
  <div className="world-labels">{core.rooms.map(room=><div className="world-label" key={room.id} ref={node=>{nodes.current[room.id]=node}}><button className="room-tag glass" data-testid={`tag-${room.id}`} data-agent-presences={room.agentIds.map(id=>presenceWorld.agents[id]?.presence).join(',')} onClick={()=>{if(shouldFocusRoom(navigation,room.id))actions.focusRoom(room.id)}}><span className="room-marker" style={{background:room.accent}}/><span><strong>{campus?room.campusName:room.name}</strong><small>{room.agentIds.length} {room.agentIds.length===1?'agente':'agentes'} <span className={roomContext(core,command,room.id)?.blockers.length||roomContext(core,command,room.id)?.permissionIds.length?'amber':'green'}>● {roomContext(core,command,room.id)?.blockers.length?'Atenção':roomContext(core,command,room.id)?.permissionIds.length?'Permissão':'Online'}</span></small><RoomRepoHealth template={room.template}/></span><ChevronRight size={16}/></button></div>)}
   {core.agents.map(agent=><div className="world-label" key={agent.id} ref={node=>{nodes.current[agent.id]=node}}><button className="rp-agent-tag glass" data-testid={`world-agent-${agent.id}`} data-presence={presenceWorld.agents[agent.id].presence} data-expression={presenceWorld.agents[agent.id].expression} style={{'--presence-led':presenceWorld.agents[agent.id].led} as CSSProperties} onClick={()=>actions.selectAgent(agent.id)}><i/><strong>{agent.name}</strong><small>{presenceWorld.agents[agent.id].label}</small></button></div>)}
   <div className="world-label" ref={node=>{nodes.current.nucleus=node}}><button className="nucleus-tag glass" onClick={()=>actions.navigate('nucleus')}>{campus?'Árvore do Núcleo':'Núcleo'}<ChevronRight size={13}/></button></div>
  </div>
 </div>;
}





