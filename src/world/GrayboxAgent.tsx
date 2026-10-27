import {markWorldHit} from './worldHit';import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { Agent } from '../core/types';
import { actions, useArcadia } from '../core/store';

/** Same graybox shell, dark face and flippers; only display, emissives and pose consume Presence. */
export function GrayboxAgent({agent,position=[0,0,0],scale=1}:{agent:Agent;position?:[number,number,number];scale?:number}) {
  const {presenceWorld,navigation}=useArcadia();const visual=presenceWorld.agents[agent.id];
  const ref=useRef<Group>(null);const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{const query=matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduced(query.matches);query.addEventListener('change',update);return()=>query.removeEventListener('change',update);},[]);
  useFrame(({clock})=>{if(ref.current){ref.current.position.y=position[1]+(reduced?0:Math.sin(clock.elapsedTime*visual.floatSpeed+position[0])*visual.floatAmplitude);}});
  const material=<meshStandardMaterial color={visual.led} emissive={visual.led} emissiveIntensity={visual.intensity}/>;
  return <group ref={ref} position={position} scale={scale} rotation={[0,0,visual.tilt]} onClick={e=>{e.stopPropagation();if(e.delta>2)return;markWorldHit();if(navigation.mode!=='PANORAMA'&&navigation.roomId===agent.roomId)actions.selectAgent(agent.id);else if(agent.roomId)actions.focusRoom(agent.roomId);}}>
    <mesh position={[0,.64,0]} scale={[1,.86,.83]} castShadow><sphereGeometry args={[.32,24,20]}/><meshStandardMaterial color={agent.appearance.shell} roughness={.22} metalness={.18}/></mesh>
    <mesh position={[0,.65,.22]} scale={[1,.72,.25]}><sphereGeometry args={[.27,24,20]}/><meshStandardMaterial color="#07111d" roughness={.14}/></mesh>
    {[-1,1].map(side=><group key={side}>
      <group position={[side*.1,.66,.285]}>
        {visual.expression==='error'?[-1,1].map(cross=><mesh key={cross} rotation={[0,0,cross*Math.PI/4]}><boxGeometry args={[.018,.11,.015]}/>{material}</mesh>):visual.expression==='smile'?<mesh><torusGeometry args={[.041,.01,6,20,Math.PI]}/>{material}</mesh>:<mesh rotation={[0,0,visual.expression==='thinking'?side*.2:0]} scale={['focused','tired','off','waiting'].includes(visual.expression)?[1.5,.35,.5]:[1,visual.expression==='alert'?1.5:visual.expression==='thinking'&&side===-1?.65:1.2,.5]}><sphereGeometry args={[.045,12,12]}/>{material}</mesh>}
      </group>
      <mesh position={[side*.24,.22,0]} rotation={[0,0,side*visual.armAngle]} scale={[.09,.25,.1]} castShadow><sphereGeometry args={[1,16,16]}/><meshStandardMaterial color={agent.appearance.shell} roughness={.3}/></mesh>
    </group>)}
    <mesh position={[0,.24,0]} scale={[.21,.27,.16]} castShadow><sphereGeometry args={[1,20,20]}/><meshStandardMaterial color={agent.appearance.shell} roughness={.3}/></mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.025,0]}><torusGeometry args={[.13,.025,6,72]}/>{material}</mesh>
  </group>;
}


