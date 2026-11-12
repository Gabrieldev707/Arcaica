import {Group,Object3D,Box3,Vector3,Quaternion,AnimationMixer} from 'three';import type {AnimationAction,AnimationClip} from 'three';import type {Channel,Family,Pose,LifeState} from './types';
export type Rig={root:Group;nodes:Partial<Record<Channel,Object3D[]>>;rest:Map<Object3D,Pose>;bodyRoot:Object3D;head:Object3D|null;face?:Object3D};
const buffers=new WeakMap<Rig,{q:Quaternion;offset:Quaternion;position:Vector3;scale:Vector3}>();
/** Rebind on mount after uncacheRoot; never retain invalid StrictMode actions. */
export function configureRigClips(mixer:AnimationMixer,out:AnimationAction[],source:readonly AnimationClip[],speed:number,weight:number):void{out.length=0;for(const clip of source){const action=mixer.clipAction(clip);action.setEffectiveTimeScale(speed);action.setEffectiveWeight(weight);action.play();out.push(action);}}
export function mapRig(root:Group,family:Family):Rig{
 const bodyRoot=new Group();bodyRoot.name='BodyMotionRoot';const children=[...root.children];root.add(bodyRoot);for(const child of children)bodyRoot.add(child);
 const head=root.getObjectByName('HeadPivot')??null;
 // The canonical export puts head geometry at Y=.195 but its pivot at zero.
 // Recenter hierarchy while preserving every rest-space world vertex.
 if(family==='AGENT'&&head&&Math.abs(head.position.y)<1e-5){root.updateMatrixWorld(true);const center=new Box3().setFromObject(head).getCenter(new Vector3());head.worldToLocal(center);const y=center.y;head.position.y+=y;for(const child of head.children)child.position.y-=y;head.userData.lifePivotCorrection=y;}
 // Feline rigid torso rotates about its physical centre; paws/tail remain independent.
 if(family==='MASCOT'){const body=root.getObjectByName('BodyPivot');if(body){const torso=new Group();torso.name='MascotTorsoPivot';torso.position.set(0,.09,.008);body.add(torso);root.updateMatrixWorld(true);for(const child of [...body.children])if(child!==torso&&child instanceof Object3D&&Reflect.get(child,'isMesh'))torso.attach(child);}}
 const names:Partial<Record<Channel,string[]>>={head:['HeadPivot'],bodyAttitude:[family==='MASCOT'?'MascotTorsoPivot':'BodyMotionRoot'],leftArm:[family==='AGENT'?'FlipperLeft':'ArmLeft'],rightArm:[family==='AGENT'?'FlipperRight':'ArmRight'],elbow:['ElbowRight'],wheels:['WheelLeft','WheelRight'],rotors:['RotorLeftSpinPivot','RotorRightSpinPivot'],paws:['PawFrontLeft','PawFrontRight','PawRearLeft','PawRearRight'],tail:['TailPivot'],ears:['EarLeftPivot','EarRightPivot']};
 const nodes:Rig['nodes']={},rest=new Map<Object3D,Pose>();
 for(const channel in names){const found=names[channel as Channel]!.flatMap(name=>{const node=root.getObjectByName(name);return node?[node]:[];});nodes[channel as Channel]=found;for(const node of found)rest.set(node,{translation:node.position.toArray(),quaternion:node.quaternion.toArray(),scale:node.scale.toArray()});}
 const rig={root,nodes,rest,bodyRoot,head};buffers.set(rig,{q:new Quaternion(),offset:new Quaternion(),position:new Vector3(),scale:new Vector3()});root.updateMatrixWorld(true);return rig;
}
export function applyResolvedPose(rig:Rig,state:Pick<LifeState,'resolved'>,delta:number):void{
 if(!Number.isFinite(delta)||delta<=0)return;const f=1-Math.exp(-Math.min(delta,.1)*16),scratch=buffers.get(rig)!;
 for(const channel in rig.nodes){const layer=state.resolved[channel as Channel],weight=layer?Math.min(1,Math.max(0,layer.weight)):0;
  for(const node of rig.nodes[channel as Channel]!){const rest=rig.rest.get(node)!;
   scratch.position.set(...rest.translation);scratch.scale.set(...rest.scale);scratch.q.set(...rest.quaternion);
   if(layer){scratch.position.x+=layer.pose.translation[0]*weight;scratch.position.y+=layer.pose.translation[1]*weight;scratch.position.z+=layer.pose.translation[2]*weight;scratch.scale.x*=1+(layer.pose.scale[0]-1)*weight;scratch.scale.y*=1+(layer.pose.scale[1]-1)*weight;scratch.scale.z*=1+(layer.pose.scale[2]-1)*weight;scratch.offset.set(...layer.pose.quaternion);scratch.offset.identity().slerp(scratch.q.set(...layer.pose.quaternion),weight);scratch.q.set(...rest.quaternion).multiply(scratch.offset);}
   node.position.lerp(scratch.position,f);node.scale.lerp(scratch.scale,f);node.quaternion.slerp(scratch.q,f);
  }
 }
}
