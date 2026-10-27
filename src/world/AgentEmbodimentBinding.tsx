import {useLayoutEffect,useId,useState} from 'react';
import type {ReactNode} from 'react';
import {ActorRegistry} from './embodimentProjection.mjs';
const registry=new ActorRegistry();
export function AgentEmbodimentBinding({agentId,actorKey,children}:{agentId:string;actorKey?:string;children:ReactNode}){
 const owner=useId(),[claimed,setClaimed]=useState(false);
 useLayoutEffect(()=>{setClaimed(registry.claim(agentId,owner));return()=>registry.release(agentId,owner)},[agentId,owner]);
 return <group name={`Embodiment-${agentId}`} userData={{agentId,actorKey,operationalActor:true}} visible={claimed}>{claimed&&children}</group>;
}
