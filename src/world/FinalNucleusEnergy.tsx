import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,Group,MeshBasicMaterial,NormalBlending,ShaderMaterial} from 'three';
import {useArcadia} from '../core/store';
import {projectEnergy} from './commandPresentation';
import {useQuietMotion} from './HabitatLife';

/** Read-only energy projection, in metres. No state is produced by the shader. */
export function FinalNucleusEnergy(){
 const {command,core}=useArcadia();const quiet=useQuietMotion();const energy=projectEnergy(command,core.agents);
 const time=useRef(0),rings=useRef<Group>(null),field=useRef<ShaderMaterial>(null),pulse=useRef<ShaderMaterial>(null);
 const uniforms=useMemo(()=>({uTime:{value:0},uColor:{value:new Color('#008dff')},uPower:{value:.8}}),[]);
 const color=energy.mode==='STANDBY'?'#1595ee':energy.color;
 useFrame((_,dt)=>{
  if(!quiet&&command.emergency==='CLEAR')time.current+=Math.min(dt,.05)*energy.speed;
  uniforms.uTime.value=time.current;uniforms.uColor.value.set(color);uniforms.uPower.value=energy.mode==='PAUSED'?.32:energy.mode==='WORKING'?1:.78;
  for(const material of [field.current,pulse.current])if(material){material.uniforms.uTime.value=time.current;material.uniforms.uColor.value.set(color);material.uniforms.uPower.value=uniforms.uPower.value;}
  if(rings.current){rings.current.rotation.y=time.current*.16;rings.current.userData.energyMode=energy.mode;rings.current.userData.presentationTime=time.current;
   rings.current.traverse(o=>{const material=(o as {material?:MeshBasicMaterial}).material;if(material?.isMeshBasicMaterial)material.color.set(color).multiplyScalar(1.5);});}
 });
 return <group name="HabitatEnergy" scale={[1.16,1.24,1.16]} userData={{visualOnly:true,energyMode:energy.mode,energyState:energy.mode,reducedMotion:quiet,shaderVersion:'REFINEMENT',source:'Core',power:energy.speed}}>
  <mesh name="EnergyPressureChamber" position={[0,1.85,0]}>
   <cylinderGeometry args={[.58,.58,2.44,64,1,true]}/>
   <shaderMaterial ref={field} uniforms={uniforms} transparent depthWrite={false} side={2} blending={NormalBlending} toneMapped={false}
    vertexShader={'varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;void main(){vUv=uv;vNormal=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vView=-p.xyz;gl_Position=projectionMatrix*p;}'}
    fragmentShader={`uniform float uTime;uniform float uPower;uniform vec3 uColor;varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;
     void main(){float y=vUv.y;float theta=vUv.x*6.2831853;float ends=smoothstep(0.,.05,y)*(1.-smoothstep(.95,1.,y));
      float a=pow(.5+.5*cos(theta-y*11.8+uTime*.85),38.);float b=pow(.5+.5*cos(theta+y*8.4-uTime*.57+2.5),48.);
      float halo=pow(.5+.5*cos(theta-y*11.8+uTime*.85),18.);float pulse=exp(-pow((fract(y-uTime*.11)-.5)*38.,2.));
      float grazing=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),3.);
      float alpha=ends*(.035+grazing*.09+(a*.94+b*.76+halo*.24+pulse*.08)*uPower);
      vec3 radiance=mix(uColor*(1.55+a*1.4+b*.85+grazing*.12),vec3(.56,.83,1.)*2.1,a*.30);
      gl_FragColor=vec4(radiance,min(.96,alpha));}`}/>
  </mesh>
  <group ref={rings} name="EnergyReactiveRings">
   {[.72,1.35,2.38,3.04].map((y,i)=><mesh key={y} position={[0,y,0]} rotation={[Math.PI/2,0,i*.95]}><torusGeometry args={[i===1||i===2?.65:.69,.018,6,80,i===1||i===2?Math.PI*1.62:Math.PI*2]}/><meshBasicMaterial color={color} transparent opacity={.78} toneMapped={false}/></mesh>)}
  </group>
  <mesh name="EnergyInnerPulse" position={[0,1.85,0]}><cylinderGeometry args={[.16,.16,2.35,24,1,true]}/><shaderMaterial ref={pulse} uniforms={uniforms} transparent depthWrite={false} toneMapped={false} side={2} vertexShader={'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'} fragmentShader={'uniform float uTime;uniform float uPower;uniform vec3 uColor;varying vec2 vUv;void main(){float bands=pow(.5+.5*sin(vUv.y*56.-uTime*1.4),12.);float ends=sin(vUv.y*3.14159);gl_FragColor=vec4(uColor*1.35,ends*(.10+bands*.26)*uPower);}'}/></mesh>
 </group>;
}
