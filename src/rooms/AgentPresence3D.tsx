import { Suspense } from 'react';
import type { Agent } from '../core/types';
import { AgentLifeRenderer } from '../world/characterLife/AgentLifeRenderer';
import { GrayboxAgent } from '../world/GrayboxAgent';

/** Imported Blender mesh; approved Core Presence controls only its visual projection. */
export function AgentPresence3D(props:{agent:Agent;position?:[number,number,number];scale?:number}) {
  return <Suspense fallback={<GrayboxAgent {...props}/>}><AgentLifeRenderer {...props}/></Suspense>;
}
