import {useEffect,useMemo,useRef} from 'react';
import {useGLTF,useAnimations} from '@react-three/drei';
import {useFrame} from '@react-three/fiber';
import {Group,Mesh,MeshStandardMaterial,MeshPhysicalMaterial,Vector2,ShaderMaterial} from 'three';
import {useArcadia} from '../core/store';
import {assetPaths} from '../world/visualAssets';
import {AgentOptics} from '../world/AlphaPresentation';
import {AgentContact} from '../world/RuntimeArt';
import {HoverWake,useQuietMotion} from '../world/HabitatLife';
import {applySurfaceFinish} from '../world/FinishMaterials';
import {useAgentAppearance,agentVariantProfiles} from './appearance';
import {AgentVariantKit,calibrateAgentDetailMaterials} from './AgentVariantKit';
import {AgentTechnicalBay} from './AgentTechnicalBay';
import {SupportBotModel} from '../support/SupportBotModel';
import {ReinoStudio} from '../world/campus/ReinoStudio';
import {ReinoStudioLife} from '../world/campus/ReinoStudioLife';

export function AgentStudioScene(){
 const {navigation,command,core,settings}=useArcadia();const campus=settings.worldTheme==='CAMPUS';const {draft}=useAgentAppearance();const quiet=useQuietMotion();const active=navigation.page==='agents';const support=core.supportBots?.find(b=>b.id===navigation.entityId);
 const gltf=useGLTF(assetPaths.agent,false,false);const group=useRef<Group>(null);
 const scene=useMemo(()=>{const copy=gltf.scene.clone(true);const mats=new Map<MeshStandardMaterial,MeshStandardMaterial>();copy.traverse(o=>{if(!(o instanceof Mesh)||Array.isArray(o.material))return;const source=o.material as MeshStandardMaterial;let mat=mats.get(source);if(!mat){if(source.name==='Shell'||source.name==='FaceGlass'){const p=new MeshPhysicalMaterial();MeshStandardMaterial.prototype.copy.call(p,source);p.clearcoat=source.name==='FaceGlass'?.65:.24;p.clearcoatRoughness=.2;mat=p;}else mat=source.clone();mats.set(source,mat);}o.material=mat;o.castShadow=!mat.transparent;o.receiveShadow=true;o.raycast=()=>{};});return copy;},[gltf.scene]);
 const {actions:clips}=useAnimations(gltf.animations,scene);
 useEffect(()=>calibrateAgentDetailMaterials(scene),[scene]);
 const face=draft.face==='HAPPY'?'SUCCESS':draft.face==='FOCUSED'?'WORKING':'IDLE';
 useEffect(()=>{scene.traverse(o=>{if(o.name.startsWith('Face_'))o.visible=o.name===`Face_${face}`;if(o instanceof Mesh&&!Array.isArray(o.material)){const mat=o.material as MeshStandardMaterial;if(mat.name==='Shell'){const profile=agentVariantProfiles[draft.variant];mat.color.set(draft.shell);mat.roughness=profile.roughness;mat.metalness=profile.metalness;mat.envMapIntensity=.8;}if(mat.name.startsWith('PresenceLED')){mat.color.set(draft.led).multiplyScalar(.35);mat.emissive.set(draft.led);mat.emissiveIntensity=mat.name.includes('Optical')?.72:.42;mat.toneMapped=false;}}});},[scene,draft,face]);
 useEffect(()=>{Object.values(clips).forEach(action=>{if(!action)return;action.play();action.setEffectiveTimeScale(.6);action.setEffectiveWeight(quiet?0:.55);action.paused=!active||quiet||command.emergency!=='CLEAR';});},[clips,active,quiet,command.emergency]);
 useEffect(()=>()=>{const mats=new Set<MeshStandardMaterial>();scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material))mats.add(o.material as MeshStandardMaterial);});mats.forEach(m=>m.dispose());},[scene]);
 const finish=useMemo(()=>{const mat=new MeshStandardMaterial({color:'#475766',roughness:.32,metalness:.75});mat.name='StudioBrushedMetal';applySurfaceFinish(mat);return mat;},[]);
 const glass=useMemo(()=>new ShaderMaterial({vertexShader:'varying vec3 vN;varying vec3 vP;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vP=-p.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 vN;varying vec3 vP;void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vP))),3.);gl_FragColor=vec4(.48,.72,.86,.006+f*.09);}',transparent:true,depthWrite:false,side:2,toneMapped:false}),[]);
 useEffect(()=>()=>finish.dispose(),[finish]);
 useEffect(()=>()=>glass.dispose(),[glass]);
 useFrame(()=>{if(group.current)group.current.userData.previewAppearance={...draft};});
 const size=agentVariantProfiles[draft.variant].previewScale,base=.78;
 const dockProfile=useMemo(()=>[[0,0],[1.15,0],[1.19,.035],[1.19,.16],[1.16,.21],[1.1,.24],[0,.24]].map(p=>new Vector2(...p as [number,number])),[]);
 return <group ref={group} name="AgentStudio" visible={active} userData={{visualOnly:true,preview:true,sourceAsset:'agent-canonical'}}>
  {campus?<><ReinoStudio/><ReinoStudioLife shownId={support?.id}/></>:<>
  <AgentTechnicalBay/>
  <mesh material={finish} castShadow receiveShadow raycast={()=>{}}><latheGeometry args={[dockProfile,96]}/></mesh>
  <mesh position={[0,.25,0]} receiveShadow raycast={()=>{}}><cylinderGeometry args={[1.08,1.08,.025,96]}/><meshStandardMaterial color="#34434c" roughness={.54} metalness={.22}/></mesh>
  {[.11,.23].map(y=><mesh key={y} position={[0,y,0]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}><torusGeometry args={[1.185,.011,8,96]}/><meshStandardMaterial color={draft.accent} emissive={draft.accent} emissiveIntensity={1.8} toneMapped={false}/></mesh>)}
  <mesh position={[0,1.4,0]} rotation={[0,Math.PI*.54,0]} material={glass} raycast={()=>{}}><cylinderGeometry args={[1.23,1.23,2.3,64,1,true,0,Math.PI*.9]}/></mesh>
    <mesh position={[0,2.58,0]} rotation={[-Math.PI/2,0,0]} material={finish} raycast={()=>{}}><torusGeometry args={[1.24,.026,10,96]}/></mesh>
    <mesh position={[0,2.55,0]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}><torusGeometry args={[1.21,.007,8,96]}/><meshStandardMaterial color={draft.accent} emissive={draft.accent} emissiveIntensity={1.2} toneMapped={false}/></mesh>
  </>}
    {support?<group position={[0,support.kind==='DRONE'?.73:.264,0]} scale={support.kind==='DRONE'?7.5:support.kind==='MASCOT'?7.5:6.3} name="StudioSupportPreview" userData={{supportId:support.id,kind:support.kind,presence:support.presence}}><SupportBotModel supportId={support.id} kind={support.kind} presence={support.presence} action={support.action} paused={quiet||command.emergency!=='CLEAR'||!active||!!support.interrupted}/>{support.kind==='DRONE'&&<AgentContact ground={(.263-.73)/7.5}/>}</group>:<group position={[0,base,0]} scale={size} name="StudioAgentPreview" userData={{variant:draft.variant,face}}>
   <primitive object={scene} dispose={null}/><AgentVariantKit scene={scene} appearance={draft}/><AgentOptics scene={scene} presence={face} live={active&&!quiet&&command.emergency==='CLEAR'}/><HoverWake led={draft.led} power={1.75} ground={(.264-base)/size} quiet={quiet||command.emergency!=='CLEAR'||!active}/><AgentContact ground={(.263-base)/size}/>
  </group>}
  {!campus&&<><pointLight position={[-1.5,2.6,1.5]} intensity={15} color="#c3e7ff" distance={7}/><pointLight position={[1.6,1.7,-1]} intensity={10} color="#ffe2c6" distance={5}/></>}
 </group>;
}
