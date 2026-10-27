import {useEffect,useLayoutEffect,useRef} from 'react';import type {RefObject} from 'react';import {useStore,useThree} from '@react-three/fiber';import type {RenderCallback} from '@react-three/fiber';import {claimLife,releaseLife} from './lifeRegistry';import {createLifeState} from './clock';import {seedForKey} from './bindings';import type {Family,Gate,LifeState} from './types';
export function useCharacterLife({key,external}:{key:string;family:Family;gate:Gate;external?:RefObject<LifeState>}):RefObject<LifeState>{
 const scene=useThree(s=>s.scene),owner=useRef(Symbol('character-life')),local=useRef(createLifeState(seedForKey(key)));
 useEffect(()=>{if(external)return;local.current=claimLife(scene,key,seedForKey(key),owner.current).life;const token=owner.current;return()=>releaseLife(scene,key,token);},[scene,key,external]);return external??local;
}
/** Route callbacks use layout subscriptions at priority0. This effect subscription
 * is deliberately appended after those routes, before the priority1 composer.
 * It never takes over rendering (priority stays0), including the Campus. */
export function usePresentationFrame(callback:RenderCallback):void{
 const store=useStore(),ref=useRef(callback);useLayoutEffect(()=>{ref.current=callback;});useEffect(()=>store.getState().internal.subscribe(ref,0,store),[store]);
}
