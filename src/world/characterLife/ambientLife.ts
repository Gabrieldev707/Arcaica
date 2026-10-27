import {createLifeState,advanceLife,lifeDelta} from './clock';import {writeLayer} from './agentGestures';import {applyResolvedPose,mapRig} from './rig';import {updateMotion,deriveDrive} from './motion';import type {Rig} from './rig';import type {LifeState,Family,Gate,MotionState,Drive,Vec3} from './types';import type {Matrix4,Object3D,Group} from 'three';
const skinJoints=new WeakMap<Rig,readonly Object3D[]>();
export function bindAmbientSkinRig(rig:Rig,joints:readonly Object3D[]):void{skinJoints.set(rig,joints);}
/** Director owns one data clock/key; no Presence, facts, permissions or notices. */
export function stepAmbientLife(state:LifeState,family:Family,delta:number,active:boolean,paused:boolean,reducedMotion:boolean):void{const gate:Gate={presence:null,active,emergency:paused,interrupted:false,reducedMotion};if(lifeDelta(delta,gate)===0)return;advanceLife(state,delta,gate);const t=state.time+(state.seed%997)*.023,industrial=family==='GIT'||family==='MAINTENANCE',layers=state.layers;writeLayer(layers,0,'head','npc-life','IDLE',1,Math.sin(t*.41)*.018,Math.sin(t*.23)*.063,Math.sin(t*.31)*.008);writeLayer(layers,1,'leftArm','npc-life','IDLE',1,0,0,industrial?-.04:Math.sin(t*.53)*.02);writeLayer(layers,2,'rightArm','npc-life','IDLE',1,0,0,industrial?.04:Math.sin(t*.47)*.02);writeLayer(layers,3,'bodyAttitude','npc-life','IDLE',1,0,0,Math.sin(t*.37)*.004);layers[3].pose.translation[1]=industrial?0:Math.sin(t*1.2)*.003;layers.length=4;state.resolved.head=layers[0];state.resolved.leftArm=layers[1];state.resolved.rightArm=layers[2];state.resolved.bodyAttitude=layers[3];}
/** All visible streams use these same stable source indices. */
export function packVisibleActorSlots(visibility:readonly boolean[],outIndices:number[]):number{let count=0;for(let i=0;i<visibility.length;i++)if(visibility[i])outIndices[count++]=i;return count;}
/** Consumer writes articulated transforms once, then copies into reused buffers. */
export function ambientJointMatrices(rig:Rig,life:LifeState,out:Matrix4[],delta=1/60):void{applyResolvedPose(rig,life,delta);rig.root.updateMatrixWorld(true);const joints=skinJoints.get(rig);if(!joints)throw Error('Unbound ambient skin rig');for(let i=0;i<joints.length;i++)out[i].copy(joints[i].matrixWorld);}

export type AmbientLifeRecord={life:LifeState;motion:MotionState;drive:Drive;delta:number;active:boolean};
export function createAmbientLife(seed:number):AmbientLifeRecord{return{life:createLifeState(seed),motion:{previous:[0,0,0],initialized:false,speed:0,acceleration:0,distance:0},drive:{value:.32,length:.067,alpha:.235},delta:0,active:false};}
export function stepAmbientActor(record:AmbientLifeRecord,family:Family,position:Vec3,delta:number,active:boolean,paused:boolean,reducedMotion:boolean):void{
 record.delta=lifeDelta(delta,{presence:null,active,emergency:paused,interrupted:false,reducedMotion});if(record.delta===0){record.active=false;return;}
 if(!record.active)record.motion.initialized=false;record.active=true;
 stepAmbientLife(record.life,family,record.delta,true,false,false);updateMotion(record.motion,position,record.delta,true);deriveDrive(record.drive,record.motion,.8,Math.max(.15,position[1]-.085));
}
/** Each actor needs its own interpolation/rest buffers even though geometry is shared. */
export function cloneAmbientRig(source:Group,family:Family,joints:readonly Object3D[]):Rig{
 const root=source.clone(true),body=root.getObjectByName('BodyMotionRoot');if(body?.parent===root){root.updateMatrixWorld(true);for(const child of [...body.children])root.attach(child);root.remove(body);}
 const rig=mapRig(root,family),mapped=joints.map(j=>{const target=j===source?root:root.getObjectByName(j.name);if(!target)throw Error('Missing ambient joint '+j.name);return target;});bindAmbientSkinRig(rig,mapped);return rig;
}
