import type {SupportAction} from '../../support/contracts';import type {Gate,Vec3} from './types';import {lifeAllowed} from './clock';
export const scanSocket:Vec3=[0,-.012,.015];export const scanGeometry={radius:.035,height:.18,position:[0,-.039,.081] as Vec3,rotationX:-Math.PI/2+.45};
export function scanActive(action:SupportAction,phase:string,gate:Gate):boolean{return lifeAllowed(gate)&&(action==='SCAN'||action==='ANALYZE'||action==='PATROL'&&phase==='OBSERVE');}
