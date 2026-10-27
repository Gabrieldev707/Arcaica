import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {ShaderMaterial,Group} from 'three';
import {useArcadia} from '../core/store';
import {useQuietMotion} from './HabitatLife';
import {completionDisplayEnabled} from './completion/qaBridge';

/** Graphical schematic sweep only. No measurement, texture upload or Core write. */
export function ReadOnlyDisplayMotion({roomId,position,size}:{roomId:string;position:[number,number,number];size:[number,number]}){
 const {navigation,command}=useArcadia(),quiet=useQuietMotion(),time=useRef(0),node=useRef<Group>(null);
 const material=useMemo(()=>new ShaderMaterial({uniforms:{uTime:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform float uTime;void main(){float x=.42+fract(uTime*.12)*.54;float sweep=exp(-pow((vUv.x-x)*80.,2.));float mask=smoothstep(.39,.44,vUv.x)*(1.-smoothstep(.88,.96,vUv.x))*smoothstep(.12,.19,vUv.y)*(1.-smoothstep(.84,.9,vUv.y));gl_FragColor=vec4(.25,.66,.82,sweep*mask*.13);}',transparent:true,depthWrite:false,toneMapped:false}),[]);
 useEffect(()=>()=>material.dispose(),[material]);
 useFrame((_,dt)=>{const enabled=completionDisplayEnabled(roomId);if(!quiet&&command.emergency==='CLEAR'&&enabled&&navigation.roomId===roomId&&navigation.mode!=='PANORAMA')time.current+=Math.min(dt,.1);material.uniforms.uTime.value=time.current;if(node.current){node.current.visible=enabled;node.current.userData.presentationTime=time.current;}});
 return <group ref={node} name={`DisplayMotion-${roomId}`} userData={{visualOnly:true,illustrative:true}}><mesh position={position} material={material} raycast={()=>{}}><planeGeometry args={size}/></mesh></group>;
}
