import type {RefObject} from 'react';import type {Presence} from '../core/types';import type {SupportKind,SupportAction} from './contracts';import type {LifeState,Gate} from '../world/characterLife/types';import {SupportLifeRenderer} from '../world/characterLife/SupportLifeRenderer';
/** Public renderer API retained; visual implementation owns no operational state. */
export function SupportBotModel(props:{supportId?:string;kind:SupportKind;presence:Presence;action:SupportAction;paused:boolean;life?:RefObject<LifeState>;lifeKey?:string;gate?:Gate}){return <SupportLifeRenderer {...props}/>;}
