import type {Presence} from '../core/types';
import type {SupportKind,SupportAction} from './contracts';
export const supportAssetPaths:Record<SupportKind,string>={GIT:'/assets/arcadia/identity-user-v2-git.glb',MAINTENANCE:'/assets/arcadia/identity-v4-maintenance.glb',DRONE:'/assets/arcadia/character-life-v1-drone.glb',MASCOT:'/assets/arcadia/character-life-v1-almofadas.glb'};
export const supportSourceHeights:Record<SupportKind,number>={GIT:.30,MAINTENANCE:.34,DRONE:.22,MASCOT:.28};
/** Presentation time stops with accessibility/emergency/offline gates; no Core time is changed. */
export function advanceSupportPresentationTime(previous:number,delta:number,paused:boolean,reducedMotion:boolean,presence:Presence){
 return paused||reducedMotion||presence==='OFFLINE'?previous:previous+Math.max(0,Math.min(Number.isFinite(delta)?delta:0,.08));
}
/** Same attention colors/intensities as the canonical Presence projection. */
export function supportOptics(presence:Presence){
 const intensity={OFFLINE:.1,IDLE:2,THINKING:1.5,WORKING:2.2,WAITING:1.2,BLOCKED:1.6,ALERT:2.5,SUCCESS:2.2,EXHAUSTED:.55}[presence];
 const color=presence==='OFFLINE'?'#697485':presence==='BLOCKED'?'#ff7287':presence==='ALERT'?'#ff9a64':presence==='WAITING'?'#ffc66b':presence==='SUCCESS'?'#65d5b6':'#23bcff';
 return {color,intensity};
}
/** Pure articulation, no movement authority or invented status. */
export function supportModelPose(kind:SupportKind,presence:Presence,action:SupportAction,time:number){
 const offline=presence==='OFFLINE',rest=action==='REST',moving=action==='PATROL'&&!offline;
 const t=offline?0:time,alive=offline?0:1,present=['PRESENT','GREET'].includes(action),busy=['ANALYZE','INSPECT','REPAIR','SCAN'].includes(action);
 const headYaw=alive*(Math.sin(t*.44)*.10+(busy?Math.sin(t*.71)*.045:0));
 const headPitch=alive*(busy?-.08+Math.sin(t*.6)*.018:present?-.045:Math.sin(t*.53)*.014);
 const headRoll=presence==='THINKING'?.09:presence==='ALERT'?.035:alive*Math.sin(t*.66)*.017;
 const armLeft=kind==='MAINTENANCE'?-.20+(busy?Math.sin(t*1.8)*.13:0):-.06;
 const armRight=kind==='MAINTENANCE'?2.35+(busy?Math.sin(t*1.5)*.09:0):present?1.18+Math.sin(t*1.8)*.07:kind==='GIT'&&busy?.42:.06;
 return {headYaw,headPitch,headRoll,armLeft:offline?-.06:armLeft,armRight:offline?.06:armRight,elbowRight:busy?.15:0,bodyScaleY:1+alive*Math.sin(t*.92)*.010,rootHover:kind==='DRONE'?alive*Math.sin(t*1.1)*.006:0,rootRoll:kind==='DRONE'?alive*Math.sin(t*.73)*.024:0,wheelAngle:moving?t*2.8:0,rotorAngle:kind==='DRONE'&&!offline?t*(busy?23:17):0,tailAngle:kind==='MASCOT'?alive*(rest?Math.sin(t*.6)*.035:Math.sin(t*1.2)*.20):0,pawAngle:kind==='MASCOT'&&['GREET','PLAY'].includes(action)?alive*(.70+Math.sin(t*2.1)*.13):0,blink:offline?1:(t%6.6)>6.39?Math.max(.1,Math.abs((t%6.6-6.49)/.10)):1};
}
