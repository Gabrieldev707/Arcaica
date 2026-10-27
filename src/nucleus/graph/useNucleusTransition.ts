import {useEffect,useLayoutEffect,useState} from 'react';
import {initialTransition,transition,tick} from './immersiveTransition.mjs';
export function useNucleusTransition(open:boolean){
 const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [state,setState]=useState(()=>initialTransition(open,reduced));
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),changed=()=>setReduced(media.matches);media.addEventListener('change',changed);return()=>media.removeEventListener('change',changed)},[]);
 useLayoutEffect(()=>{
  const now=performance.now();setState(s=>transition(transition(s,{type:'REDUCED',value:reduced},now),{type:open?'OPEN':'CLOSE'},now));
  if(!open||reduced)return;
  const timers=[201,401].map(delay=>setTimeout(()=>setState(s=>tick(s,performance.now())),delay));
  return()=>timers.forEach(clearTimeout);
 },[open,reduced]);
 // Gate immediately on navigation, before effects can publish an obsolete frame.
 return state.open===open&&state.reduced===reduced?state:transition(transition(state,{type:'REDUCED',value:reduced},performance.now()),{type:open?'OPEN':'CLOSE'},performance.now());
}
