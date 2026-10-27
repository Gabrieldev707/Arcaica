import {useEffect,useMemo,useRef,useState} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {AdditiveBlending,Color,DoubleSide,Group,HalfFloatType,Mesh,MeshBasicMaterial,NormalBlending,ShaderMaterial,Vector2,WebGLRenderTarget} from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Pass} from 'three/addons/postprocessing/Pass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {useArcadia} from '../core/store';
import {NucleusParticles} from './AlphaPresentation';
import {projectEnergy,propulsionDrive} from './commandPresentation';
import {propulsionLength,ionSheathVertex,ionSheathFragment,agentPhase,secondaryHoverAttitude} from './agentPropulsionPresentation';

/** Render-only environmental motion. It never produces Core facts/events. */
export function useQuietMotion(){
 const [quiet,setQuiet]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 useEffect(()=>{const query=matchMedia('(prefers-reduced-motion: reduce)');const change=()=>setQuiet(query.matches);query.addEventListener('change',change);return()=>query.removeEventListener('change',change);},[]);return quiet;
}
const vertex='varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';

export function NucleusEnergy(){
 const {command,core}=useArcadia();const quiet=useQuietMotion();const rings=useRef<Group>(null);const field=useRef<ShaderMaterial>(null);
 const paused=command.emergency!=='CLEAR';const waiting=command.permissions.some(p=>p.status==='PENDING');const working=command.runs.some(r=>['STARTING','RUNNING'].includes(r.status));
 const energy=projectEnergy(command,core.agents);const mode=energy.mode;const color=energy.color;
 const uniforms=useMemo(()=>({uTime:{value:0},uPower:{value:1},uColor:{value:new Color('#54ccff')}}),[]);
 useFrame(({clock},dt)=>{
  if(!field.current)return;const u=field.current.uniforms;u.uColor.value.set(color);u.uPower.value=paused?.20:waiting?.64:working?1.1:.85;
  if(!quiet&&!paused)u.uTime.value+=Math.min(dt,.05)*energy.speed;
  if(rings.current){if(!quiet&&!paused)rings.current.rotation.y+=Math.min(dt,.05)*.12;rings.current.scale.setScalar(quiet||paused?1:1+Math.sin(clock.elapsedTime*.8)*.009);}
 });
 return <group name="HabitatEnergy" scale={[1.12,1,1.12]} userData={{visualOnly:true,energyState:mode,reducedMotion:quiet}}>
  <mesh position={[0,4.07,0]} raycast={()=>{}}><cylinderGeometry args={[.76,.76,5.27,64,1,true]}/><shaderMaterial ref={field} uniforms={uniforms} vertexShader={vertex} fragmentShader={'varying vec2 vUv; uniform float uTime,uPower; uniform vec3 uColor; void main(){float wave=fract(vUv.x+vUv.y*2.35-uTime*.08);float d=abs(wave-.5);float line=exp(-pow(d*88.0,2.0));float shoulder=exp(-pow(d*34.0,2.0));float halo=exp(-pow(d*13.0,2.0));float counter=exp(-pow((fract(vUv.x-vUv.y*1.3+uTime*.024)-.5)*105.0,2.0));float rails=pow(.5+.5*cos(vUv.x*75.398),28.0);float ends=smoothstep(0.0,.055,vUv.y)*(1.0-smoothstep(.945,1.0,vUv.y));float pulse=.96+.04*sin(uTime*1.8);float a=ends*(.008+line*.95+shoulder*.35+halo*.14+counter*.12+rails*.035)*uPower;vec3 hot=mix(uColor*3.7,vec3(.70,.94,1.0)*5.0,line*.72);vec3 radiance=mix(uColor*1.9,hot,clamp(line+shoulder*.45,0.0,1.0));gl_FragColor=vec4(radiance*pulse,a);}' } transparent blending={AdditiveBlending} side={DoubleSide} depthWrite={false} toneMapped={false}/></mesh>
  <group ref={rings}>{[2.0,4.07,6.12].map((y,i)=><mesh key={y} position={[0,y,0]} rotation={[-Math.PI/2,0,i*1.6]} raycast={()=>{}}><torusGeometry args={[1.14,.013,6,64,Math.PI*1.5]}/><meshBasicMaterial color={color} transparent opacity={paused?.18:.64} toneMapped={false}/></mesh>)}</group>
  <NucleusParticles color={color} paused={paused}/>
 </group>;
}

/** Propulsion and ground light consume existing Presence; they cannot navigate. */
export function HoverWake({led,power,ground,quiet}:{led:string;power:number;ground:number;quiet:boolean}){
 const plume=useRef<ShaderMaterial>(null),wash=useRef<ShaderMaterial>(null),nozzle=useRef<MeshBasicMaterial>(null),time=useRef(0),group=useRef<Group>(null),shaft=useRef<Mesh>(null),lip=useRef<Mesh>(null);
 const root=useRef<ReturnType<Group['getObjectByName']>>(undefined),drive=useRef(propulsionDrive(power,0,0)),priorPower=useRef(power),phase=useRef<number|undefined>(undefined);
 const uniforms=useMemo(()=>({uColor:{value:new Color('#21b4ff')},uPower:{value:0},uTime:{value:0}}),[]);
 const ionColor=useMemo(()=>new Color('#12adff'),[]);
 const energy=Math.min(1,Math.max(0,power/2.2));
 // The source Agent is 28 cm: thrust is small in source metres and ends above
 // the floor. It is a field/ion wake, not a faceted cone or a cartoon flame.
 // GLB HoverBase occupies source Y=0..0.026, with its LED at Y=0.007.
 // Starting the visible field at +0.022 placed its bright end inside that
 // opaque housing. The optical exit is immediately BELOW its Y=0 belly.
 const exit=-.003,bottom=Math.max(ground+.004,-.083),height=Math.max(.020,exit-bottom),center=exit-height*.5;
 useFrame((_,dt)=>{
  if(!quiet)time.current+=Math.min(dt,.05);
  let routine=group.current?.parent;while(routine&&!routine.userData.visualRoutine)routine=routine.parent;
  const target=propulsionDrive(power,routine?.userData.motionSpeed??0,routine?.userData.motionAcceleration??0);
  if(!quiet)drive.current+=(target-drive.current)*(1-Math.exp(-Math.min(dt,.05)*5));
  else if(priorPower.current!==power)drive.current=target;
  priorPower.current=power;
  // Fuel remains saturated cyan: operational attention/error colors belong to
  // the face/LEDs, never an orange combustion flame. Motion controls its drive.
  for(const m of [plume.current,wash.current])if(m){m.uniforms.uColor.value.copy(ionColor);m.uniforms.uPower.value=drive.current;m.uniforms.uTime.value=time.current;}
  if(nozzle.current){nozzle.current.color.copy(ionColor).multiplyScalar(1.65);nozzle.current.opacity=Math.min(.95,drive.current*1.3);}
  if(!root.current)root.current=group.current?.parent?.getObjectByName('AgentRoot');
  // The source clip owns vertical hover. Secondary attitude is additive to
  // the body only, never cumulative position writes or a competing rig.
  // Time/attitude freeze under quiet/Emergency Pause. Presence OFFLINE settles.
  if(phase.current===undefined)phase.current=agentPhase(routine?.userData.agentId||group.current?.parent?.userData.agentId||'preview');
  if(root.current&&!quiet){const {pitch,roll}=secondaryHoverAttitude(time.current,phase.current,power,routine?.userData.yawVelocity??0,routine?.userData.motionAcceleration??0);
   root.current.rotation.x+=(pitch-root.current.rotation.x)*(1-Math.exp(-Math.min(dt,.05)*3.2));root.current.rotation.z+=(roll-root.current.rotation.z)*(1-Math.exp(-Math.min(dt,.05)*3.2));
  }
  const hover=root.current?.position.y??0,actualExit=exit+hover,available=Math.max(.015,actualExit-(ground+.004)),length=propulsionLength(available,drive.current);
  if(shaft.current){shaft.current.position.y=actualExit-length*.5;shaft.current.scale.y=length/height;}
  if(lip.current)lip.current.position.y=actualExit;
  if(group.current){group.current.userData.motionDrive=drive.current;group.current.userData.thrustMode=routine?.userData.thrustMode??'IDLE';group.current.userData.presentationTime=time.current;}
 });
 return <group ref={group} name="HoverWake" userData={{visualOnly:true,technique:'ion-field',reducedMotion:quiet,presenceLED:led}}>
  <mesh ref={shaft} name="IonThrust" position={[0,center,0]} raycast={()=>{}}>
   <planeGeometry args={[.11,height]}/>
   <shaderMaterial ref={plume} uniforms={uniforms} vertexShader={ionSheathVertex} fragmentShader={ionSheathFragment}
    transparent blending={NormalBlending} side={DoubleSide} depthWrite={false} toneMapped={false}/>
  </mesh>
  <mesh ref={lip} name="ThrustNozzle" position={[0,exit,0]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}><torusGeometry args={[.014,.0024,6,24]}/><meshBasicMaterial ref={nozzle} color="#12adff" transparent opacity={energy*.54} blending={AdditiveBlending} depthWrite={false} toneMapped={false}/></mesh>
  <mesh name="ThrustFloorWash" position={[0,ground+.001,0]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}>
   <planeGeometry args={[.19,.19]}/><shaderMaterial ref={wash} uniforms={uniforms} vertexShader={vertex} fragmentShader={'varying vec2 vUv;uniform vec3 uColor;uniform float uPower,uTime;void main(){vec2 p=vUv*2.0-1.0;float r=length(p);float soft=exp(-r*r*6.5);float shoulder=exp(-pow((r-.38)*9.0,2.0))*.09;float edge=1.0-smoothstep(.7,1.0,r);float pulse=.97+.03*sin(uTime*1.8);gl_FragColor=vec4(mix(vec3(.005,.16,1.0),uColor,.12),(soft*.25+shoulder)*edge*uPower*pulse);}' } transparent blending={NormalBlending} depthWrite={false} toneMapped={false}/>
  </mesh>
 </group>;
}

/** Withdrawn in the finish pass: the old butterflies failed the visual target. */
export function PlazaButterflies(){return null;}

class MainViewMetrics extends Pass{
 constructor(){super();this.needsSwap=false;}
 override render(renderer:Parameters<RenderPass['render']>[0]){if(import.meta.env.DEV)Object.assign(window,{__ARCADIA_MAIN_RENDER__:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}});}
}
/** HIGH-only HDR bloom. Existing lower presets keep local analytic glows. */
export function HabitatBloom(){
 const {gl,scene,camera,size}=useThree();const bundle=useMemo(()=>{
  // SMAA preserves thin glazing/LED edges and avoids multisample HDR resolve
  // artifacts with nested planar reflections on the integrated AMD GPU.
  const target=new WebGLRenderTarget(1,1,{type:HalfFloatType});
  const composer=new EffectComposer(gl,target);const scenePass=new RenderPass(scene,camera);const bloom=new UnrealBloomPass(new Vector2(512,512),.12,.28,1.25);const output=new OutputPass();const smaa=new SMAAPass();
  composer.addPass(scenePass);composer.addPass(new MainViewMetrics());composer.addPass(bloom);composer.addPass(smaa);composer.addPass(output);return {composer,bloom,scenePass,output,smaa};
 },[gl,scene,camera]);
 useEffect(()=>{bundle.composer.setPixelRatio(gl.getPixelRatio());bundle.composer.setSize(size.width,size.height);},[bundle,gl,size.width,size.height]);
 useEffect(()=>()=>{bundle.bloom.dispose();bundle.smaa.dispose();bundle.output.dispose();bundle.composer.dispose();Reflect.deleteProperty(window,'__ARCADIA_MAIN_RENDER__');},[bundle]);
 useFrame((_,dt)=>bundle.composer.render(dt),1);return null;
}

/** A slow light shimmer on the existing hologram, without fabricating data. */
export function CommandShimmer({scene}:{scene:Group}){
 const quiet=useQuietMotion();const {command}=useArcadia();
 // Existing artwork stays intact; only the approved globe rotates, at a quiet rate.
 const globe=useMemo(()=>{let mesh:Mesh|undefined;scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material.name==='HologramMap')mesh=o;});return mesh;},[scene]);
 useFrame((_,dt)=>{if(globe&&!quiet&&command.emergency==='CLEAR')globe.rotation.y+=Math.min(dt,.05)*.025;});
 return <group userData={{visualOnly:true,hologramActive:!quiet&&command.emergency==='CLEAR'}}/>;
}

