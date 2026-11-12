import {batchImmutableRoomParts} from './immutableRoomBatches';
import {freezeRoomTransforms} from './roomStaticTransforms';
import {VesselRoomDetail} from './VesselRoomDetail';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useAnimations, useTexture, Environment, Lightformer } from '@react-three/drei';
import { Box3, BufferGeometry, Mesh, MeshStandardMaterial, MeshPhysicalMaterial, RepeatWrapping, Texture, Vector3 } from 'three';
import type { Agent, Room } from '../core/types';
import { actions, useArcadia } from '../core/store';
import { assetPaths, assetScale, commandAgentPositions, visualStage } from './visualAssets';
import {useCommandArtwork} from './useCommandArtwork';
import {NucleusEnergy,HoverWake,CommandShimmer} from './HabitatLife';
import {FinalNucleusEnergy} from './FinalNucleusEnergy';
import {AgentVariantKit,calibrateAgentDetailMaterials} from '../agents/AgentVariantKit';
import {projectEnergy} from './commandPresentation';
import {useArtMaterials,useBoundaryHabitat,AgentContact} from './RuntimeArt';
import {artProfile} from './artProfiles';
import {ManagedReflection} from './ManagedReflection.js';
import {AgentOptics} from './AlphaPresentation';
import {shouldFocusRoom} from './cameraPresentation';
import {useAgentAppearance} from '../agents/appearance';

function useAsset(path:string,isolateMaterials=false) {
  // All assets are local/uncompressed: no external Draco or Meshopt decoder.
  const gltf=useGLTF(path,false,false);
  const scene=useMemo(()=>{
    const copy=gltf.scene.clone(true);const materials=new Map();
    copy.traverse(object=>{if(object instanceof Mesh){object.castShadow=true;object.receiveShadow=true;if(isolateMaterials){const source=object.material as MeshStandardMaterial;if(!materials.has(source)){const cloned=source.clone();if(source.name==='Shell'||source.name==='FaceGlass'){const physical=new MeshPhysicalMaterial();MeshStandardMaterial.prototype.copy.call(physical,cloned);physical.clearcoat=source.name==='FaceGlass'?.7:.24;physical.clearcoatRoughness=.15;materials.set(source,physical);cloned.dispose();}else materials.set(source,cloned);}object.material=materials.get(source);}if((object.material as MeshStandardMaterial).transparent){object.castShadow=false;object.raycast=()=>{};}}});
    return copy;
  },[gltf.scene,isolateMaterials]);
  useEffect(()=>()=>{if(isolateMaterials){const materials=new Set<MeshStandardMaterial>();scene.traverse(object=>{if(object instanceof Mesh)materials.add(object.material as MeshStandardMaterial);});materials.forEach(m=>m.dispose());}},[scene,isolateMaterials]);
  return {scene,animations:gltf.animations};
}

export function CanonicalAgent({agent,position=[0,0,0],scale=1,groundY}:{agent:Agent;position?:[number,number,number];scale?:number;groundY?:number}) {
  const cosmetic=useAgentAppearance().saved[agent.id];
  const shell=cosmetic?.shell||agent.appearance.shell;
  const {scene,animations}=useAsset(assetPaths.agent,true);const {actions:animationActions}=useAnimations(animations,scene);
  useEffect(()=>calibrateAgentDetailMaterials(scene),[scene]);
  const {presenceWorld,navigation,command}=useArcadia();const visual=presenceWorld.agents[agent.id];
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{const query=matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduced(query.matches);query.addEventListener('change',update);return()=>query.removeEventListener('change',update);},[]);
  useEffect(()=>{
    const materials=new Set<MeshStandardMaterial>();scene.traverse(object=>{
      if(object.name.startsWith('Face_'))object.visible=object.name===`Face_${visual.presence}`;
      if(object instanceof Mesh)materials.add(object.material as MeshStandardMaterial);
    });
    materials.forEach(material=>{if(material.name.startsWith('PresenceLED')){material.color.set(visual.led).multiplyScalar(.35);material.emissive.set(visual.led);material.emissiveIntensity=visual.intensity*(material.name.includes('Optical')?.80:.45);material.toneMapped=false;}if(material.name==='Shell'){material.color.set(shell);material.roughness=.30;material.metalness=0;}});
    const head=scene.getObjectByName('HeadPivot');if(head)head.rotation.z=visual.tilt;
    const left=scene.getObjectByName('FlipperLeft'),right=scene.getObjectByName('FlipperRight');
    if(left)left.rotation.z=-visual.armAngle+.32;if(right)right.rotation.z=visual.armAngle-.32;
    Object.values(animationActions).forEach(action=>{if(!action)return;action.setEffectiveTimeScale(visual.floatSpeed/1.5);action.setEffectiveWeight(reduced?0:Math.min(1,visual.floatAmplitude/.04));action.paused=reduced||command.emergency!=='CLEAR';action.play();});
  },[scene,animationActions,visual,shell,reduced,command.emergency]);
  const details=useMemo(()=>{const leds:MeshStandardMaterial[]=[];scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material.name.startsWith('PresenceLED'))leds.push(o.material);});return {leds,head:scene.getObjectByName('HeadPivot'),left:scene.getObjectByName('FlipperLeft'),right:scene.getObjectByName('FlipperRight')};},[scene]);
  const phase=useMemo(()=>[...agent.id].reduce((sum,c)=>sum+c.charCodeAt(0),0)*.37,[agent.id]);
  useFrame(({clock})=>{const t=clock.elapsedTime+phase;const motion=!reduced&&visual.presence!=='OFFLINE'&&command.emergency==='CLEAR';const breath=motion?Math.sin(t*.8)*.018:0;const interact=motion&&visual.presence==='WORKING'?Math.sin(t*2.2)*.04:0;if(details.head)details.head.rotation.z=visual.tilt+breath;if(details.left)details.left.rotation.z=-visual.armAngle+.32+breath+interact;if(details.right)details.right.rotation.z=visual.armAngle-.32-breath-interact;details.leds.forEach(m=>{m.emissiveIntensity=visual.intensity*(m.name.includes('Optical')?.80:.45)*(motion?1+Math.sin(t*1.2)*.045:1);});});
  const floor=groundY??(agent.roomId==='room-0'?.333:.350);
  return <group position={position} scale={scale*assetScale.agent} userData={{asset:'agent-canonical',agentId:agent.id,presence:visual.presence,expression:visual.expression,reducedMotion:reduced}} onClick={e=>{e.stopPropagation();if(e.delta>2)return;if(navigation.mode==='ROOM'&&navigation.roomId===agent.roomId)actions.selectAgent(agent.id);else if(agent.roomId)actions.focusRoom(agent.roomId);}}><primitive object={scene} dispose={null}/>{cosmetic&&<AgentVariantKit scene={scene} appearance={cosmetic}/>}<AgentOptics scene={scene} presence={visual.presence} live={!reduced&&visual.presence!=='OFFLINE'&&command.emergency==='CLEAR'}/><HoverWake led={visual.led} power={visual.intensity} ground={(floor+.001-position[1])/(scale*assetScale.agent)} quiet={reduced||command.emergency!=='CLEAR'}/><AgentContact ground={(floor-position[1])/(scale*assetScale.agent)}/></group>;
}

export function CanonicalRoom({room,assetPath,children}:{room:Room;assetPath:string;children:React.ReactNode}) {
  const {scene}=useAsset(assetPath,true);
  useMemo(()=>freezeRoomTransforms(scene),[scene]);
  useCommandArtwork(scene,room.id);useArtMaterials(scene);
  const {navigation,settings,core}=useArcadia();
  useEffect(()=>batchImmutableRoomParts(scene),[scene,settings.graphics]);
  const occupiedAnchors=core.agents.filter(agent=>agent.roomId===room.id).map((_,i)=>commandAgentPositions[i%commandAgentPositions.length]);
  const floorMaps=useMemo(()=>{let surface:MeshStandardMaterial|undefined;scene.traverse(o=>{if(o instanceof Mesh&&(o.material as MeshStandardMaterial).name==='FloorSurface')surface=o.material as MeshStandardMaterial;});const clone=(map:Texture|null|undefined)=>{const copy=map?.clone();if(copy){copy.wrapS=copy.wrapT=RepeatWrapping;copy.repeat.set(3.14,3.14);copy.needsUpdate=true;}return copy;};return {map:clone(surface?.map),normalMap:clone(surface?.normalMap),roughnessMap:clone(surface?.roughnessMap)};},[scene]);
  useEffect(()=>()=>Object.values(floorMaps).forEach(map=>map?.dispose()),[floorMaps]);
  const reflection=navigation.roomId===room.id&&navigation.mode!=='PANORAMA'&&settings.graphics!=='PERFORMANCE'&&settings.spatialReflections===true;
  return <group position={room.position} userData={{asset:'room-command',roomId:room.id,reflectionEnabled:reflection}} onClick={e=>{e.stopPropagation();if(e.delta>2)return;if(shouldFocusRoom(navigation,room.id))actions.focusRoom(room.id);}} onPointerOver={()=>{document.body.style.cursor='pointer';}} onPointerOut={()=>{document.body.style.cursor='auto';}}><primitive object={scene} scale={assetScale.command} dispose={null}/><CommandShimmer scene={scene}/>{reflection&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,.329,0]} receiveShadow><circleGeometry args={[3.14,96]}/><ManagedReflection {...floorMaps} normalScale={[.16,.16]} resolution={settings.graphics==='HIGH'?512:256} blur={[160,50]} mixBlur={.7} mixStrength={.38} mirror={.14} depthScale={.3} minDepthThreshold={.7} maxDepthThreshold={1.2} roughness={.32} metalness={.04}/></mesh>}{occupiedAnchors.map(([x,,z],i)=><mesh key={i} position={[x,.332,z]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}><planeGeometry args={[.82,.70]}/><shaderMaterial transparent depthWrite={false} vertexShader={'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}'} fragmentShader={'varying vec2 vUv; void main(){vec2 p=vUv*2.0-1.0;float a=.22*exp(-dot(p,p)*4.8)*(1.0-smoothstep(.65,1.0,length(p)));gl_FragColor=vec4(0.015,0.025,0.035,a);}'}/></mesh>)}<VesselRoomDetail roomId={room.id}>{children}</VesselRoomDetail></group>;
}

export function CanonicalNucleus({campus,onOpen}:{campus:boolean;onOpen:()=>void}) {
  const final=!campus&&visualStage==='integrated';
  const {scene}=useAsset(campus?assetPaths.campus:final?'/assets/arcadia/alpha-refinement-nucleus-frame.glb':assetPaths.vessel);useArtMaterials(scene,!campus);
  useEffect(()=>{if(campus)return;const restore:(()=>void)[]=[];scene.traverse(o=>{if(!(o instanceof Mesh)||Array.isArray(o.material))return;if(['HabitatSignGlass','HabitatWood','HabitatLeaf','HabitatLeafLight','HabitatStem','HabitatSoil'].includes(o.material.name)){const visible=o.visible;o.visible=false;restore.push(()=>{o.visible=visible;});return;}if(!['HabitatPolymer','HabitatAnodized','HabitatCyan','HabitatMachined','HabitatWarm','HabitatGasket'].includes(o.material.name))return;const source=o.geometry,p=source.attributes.position,index=source.index;if(!index)return;const keep:number[]=[];for(let i=0;i<index.count;i+=3){const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];const prop=ids.every(n=>Math.hypot(p.getX(n),p.getZ(n))>4.0); if(!prop)keep.push(...ids);}if(keep.length===index.count)return;const g=source.clone();g.setIndex(keep);g.computeBoundingSphere();o.geometry=g;restore.push(()=>{o.geometry=source;g.dispose();});});return()=>restore.forEach(r=>r());},[scene,campus]);
  const {settings,command,core}=useArcadia();
  const energy=projectEnergy(command,core.agents);
  useEffect(()=>{if(!final)return;scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&/Cyan/.test(o.material.name)){const m=o.material as MeshStandardMaterial;m.color.set(energy.mode==='STANDBY'?'#1595ee':energy.color);m.emissive.copy(m.color);m.emissiveIntensity=1.35;}});},[scene,final,energy.color,energy.mode,settings.graphics]);
  const mineral=useMemo(()=>{let material:MeshStandardMaterial|undefined;scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material.name==='HabitatMineral')material=o.material;});return material;},[scene]);
  const plazaMaps=useMemo(()=>{const clone=(map:Texture|null|undefined)=>{const copy=map?.clone();if(copy){copy.wrapS=copy.wrapT=RepeatWrapping;copy.repeat.set(5.72,5.72);copy.offset.set(-2.36,-2.36);copy.needsUpdate=true;}return copy;};return {map:clone(mineral?.map),normalMap:clone(mineral?.normalMap),roughnessMap:clone(mineral?.roughnessMap)};},[mineral]);
  useEffect(()=>()=>Object.values(plazaMaps).forEach(map=>map?.dispose()),[plazaMaps]);
  return <group userData={{asset:campus?'nucleus-campus':'nucleus-vessel'}} scale={campus?assetScale.campus:final?1:assetScale.vessel} onClick={e=>{e.stopPropagation();if(e.delta>2)return;onOpen();}}><primitive object={scene} dispose={null}/>{!campus&&(final?<FinalNucleusEnergy/>:<NucleusEnergy/>)}{!final&&!campus&&artProfile(settings.graphics).reflection>0&&mineral&&<mesh position={[0,.423,0]} rotation={[-Math.PI/2,0,0]} receiveShadow raycast={()=>{}}><circleGeometry args={[8.01,96]}/><ManagedReflection {...plazaMaps} normalScale={[.12,.12]} resolution={artProfile(settings.graphics).reflection} blur={[80,30]} mixBlur={.7} mixStrength={.18} mirror={.10} depthScale={.2} roughness={.32} metalness={.03}/></mesh>}</group>;
}

/** Static habitat shell. It cannot navigate or write operational state. */
export function CanonicalHabitat() {
  const {scene}=useAsset(assetPaths.habitat);useBoundaryHabitat(scene);useArtMaterials(scene);
  return <group userData={{asset:'vessel-habitat'}}><primitive object={scene} dispose={null}/></group>;
}

export function StudioReflection() {
  const {settings}=useArcadia();const vessel=settings.worldTheme==='VESSEL'&&visualStage==='integrated';
  return <Environment resolution={vessel?256:128} frames={1} environmentIntensity={vessel?artProfile(settings.graphics).environment*1.32:.55}><Lightformer form="rect" intensity={vessel?4.2:2.5} color="#eef5ff" scale-x={14} scale-y={3} position={[0,9,-3]} rotation={[-Math.PI/2,0,0]}/><Lightformer intensity={vessel?2.5:1} color="#c6e5f2" scale-x={2} scale-y={10} position={[-9,4,1]} rotation={[0,Math.PI/2,0]}/><Lightformer intensity={vessel?3:1.4} color="#ffdec1" scale-x={3} scale-y={7} position={[9,4,-5]} rotation={[0,-Math.PI/2,0]}/>{vessel&&<Lightformer form="ring" intensity={2.4} color="#d6efff" scale={5} position={[0,10,0]} rotation={[-Math.PI/2,0,0]}/>}</Environment>;
}

/** Distant scenery only. Bundled NASA texture, no logical entity or service. */
export function SpaceVista(){
  const texture=useTexture('/assets/arcadia/earth-west.png');
  return <mesh position={[16,12,-38]} rotation={[0,-.20,0]} renderOrder={-1} raycast={()=>{}}><planeGeometry args={[22,22]}/><meshBasicMaterial map={texture} transparent opacity={.62} depthWrite={false} toneMapped={false} fog={false}/></mesh>;
}

/** Read-only dev renderer telemetry for reproducible local QA. No operational writes. */
export function VisualTelemetry() {
  const samples=useRef<number[]>([]),last=useRef(0);const {navigation}=useArcadia();
  useFrame(({gl,scene,camera,clock,size},dt)=>{
    if(!import.meta.env.DEV)return;samples.current.push(dt*1000);if(samples.current.length>180)samples.current.shift();
    if(clock.elapsedTime-last.current<3)return;last.current=clock.elapsedTime;
    const assets:Record<string,unknown>[]=[];scene.traverse(object=>{if(!object.userData.asset)return;const bounds=new Box3().setFromObject(object);const projected=bounds.getCenter(new Vector3()).project(camera);const hover=object.getObjectByName('AgentRoot');const face=object.getObjectByName(`Face_${object.userData.presence}`);assets.push({...object.userData,size:bounds.getSize(new Vector3()).toArray(),screen:{x:(projected.x*.5+.5)*size.width,y:(-.5*projected.y+.5)*size.height},position:object.getWorldPosition(new Vector3()).toArray(),hoverPosition:hover?.getWorldPosition(new Vector3()).toArray(),visibleFace:face?.visible});});
    const sorted=[...samples.current].sort((a,b)=>a-b);const materials=new Set<MeshStandardMaterial>(),textures=new Set<Texture>(),geometries=new Set<BufferGeometry>();let geometryBytes=0,textureBytes=0;
    scene.traverse(o=>{if(!(o instanceof Mesh))return;const list=Array.isArray(o.material)?o.material:[o.material];list.forEach(m=>{materials.add(m as MeshStandardMaterial);Object.values(m).forEach(v=>{if(v instanceof Texture)textures.add(v);});});const geometry=o.geometry as BufferGeometry;if(!geometries.has(geometry)){geometries.add(geometry);Object.values(geometry.attributes).forEach(a=>{geometryBytes+=a.array.byteLength;});geometryBytes+=geometry.index?.array.byteLength||0;}});
    textures.forEach(t=>{const im=t.image as {width?:number;height?:number}|undefined;if(im?.width&&im.height)textureBytes+=im.width*im.height*4*(t.generateMipmaps?4/3:1);});
    Object.assign(window,{__ARCADIA_RENDER__:{stage:visualStage,mode:navigation.mode,camera:camera.position.toArray(),assets,calls:(Reflect.get(window,'__ARCADIA_MAIN_RENDER__')?.calls??gl.info.render.calls),triangles:(Reflect.get(window,'__ARCADIA_MAIN_RENDER__')?.triangles??gl.info.render.triangles),geometries:gl.info.memory.geometries,textures:gl.info.memory.textures,uniqueMaterials:materials.size,transmissionMaterials:[...materials].filter(m=>Number(Reflect.get(m,'transmission'))>0).length,uniqueTextureObjects:textures.size,approxGeometryMiB:geometryBytes/1048576,approxTextureMiB:textureBytes/1048576,frames:sorted.length,medianFrameMs:sorted[Math.floor(sorted.length*.5)],p95FrameMs:sorted[Math.floor(sorted.length*.95)]}});
  });return null;
}



