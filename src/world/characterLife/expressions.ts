import type {Emotion,Family,Vec3} from './types';
export type FaceShape={aperture:Vec3;angle:number;gaze:Vec3;blink:number;style:number};
export type FamilyReaction={face:FaceShape;headTilt:number;tailWeight:number;earWeight:number;observationHold:number;label:string};
export const emotions:readonly Emotion[]=['HAPPY','FOCUSED','ANGRY','SAD','CONFUSED','SURPRISED','RELAXED','SLEEPY','EXCITED','SUSPICIOUS','PLAYFUL','EXHAUSTED'];
const shapes:Record<Emotion,readonly[number,number,number,number,number]>={HAPPY:[.65,.65,1,0,.04],FOCUSED:[.34,.34,2,-.04,-.025],ANGRY:[.38,.38,3,.16,-.04],SAD:[.40,.40,4,-.11,.05],CONFUSED:[.46,.82,5,.04,.09],SURPRISED:[1,1,6,0,-.02],RELAXED:[.56,.56,0,0,.02],SLEEPY:[.20,.28,7,0,.06],EXCITED:[.90,.90,8,0,-.04],SUSPICIOUS:[.22,.52,9,.09,.06],PLAYFUL:[.12,.73,10,-.05,.08],EXHAUSTED:[.16,.19,11,0,.07]};
const droneLabels:Record<Emotion,string>={HAPPY:'signal acquired',FOCUSED:'tracking',ANGRY:'threat focus',SAD:'weak signal',CONFUSED:'reacquiring',SURPRISED:'new observation',RELAXED:'stable hold',SLEEPY:'low activity',EXCITED:'target acquired',SUSPICIOUS:'verification hold',PLAYFUL:'curious orbit',EXHAUSTED:'low reserve'};
export function makeReaction():FamilyReaction{return{face:{aperture:[0,0,.32],angle:0,gaze:[0,0,0],blink:1,style:0},headTilt:0,tailWeight:0,earWeight:0,observationHold:0,label:''};}
/** Writes reusable output. A family reaction is visual, never a new Presence. */
export function reactionFor(family:Family,emotion:Emotion,out:FamilyReaction):void{
 const shape=shapes[emotion];out.face.aperture[0]=shape[0];out.face.aperture[1]=shape[1];out.face.aperture[2]=.32;out.face.style=shape[2];out.face.angle=shape[3];out.face.gaze[0]=0;out.face.gaze[1]=0;out.face.gaze[2]=0;out.face.blink=1;out.headTilt=shape[4];out.tailWeight=0;out.earWeight=0;out.observationHold=0;out.label=emotion;
 if(family==='DRONE'){out.face.style=['FOCUSED','ANGRY','SUSPICIOUS','CONFUSED'].includes(emotion)?12:0;out.face.aperture[0]=Math.max(.24,shape[0]*.75);out.face.aperture[1]=Math.max(.24,shape[1]*.75);out.face.angle=0;out.headTilt*=.35;out.observationHold=emotion==='SUSPICIOUS'?2.8:emotion==='CONFUSED'?1.8:1.2;out.label=droneLabels[emotion];}
 if(family==='MASCOT'){out.face.aperture[2]=.30;out.headTilt*=1.15;out.tailWeight=emotion==='PLAYFUL'||emotion==='EXCITED'?.9:emotion==='SLEEPY'||emotion==='EXHAUSTED'?.05:.35;out.earWeight=emotion==='SURPRISED'?1:emotion==='SLEEPY'?.15:.55;out.label='feline '+emotion.toLowerCase();}
 if(family==='GIT')out.label='repository '+emotion.toLowerCase();if(family==='MAINTENANCE'){out.headTilt*=.7;out.label='service '+emotion.toLowerCase();}
}
export function safeFaceAlpha(x:number,y:number):number{const radius=Math.hypot(x,y)/.9,t=Math.min(1,Math.max(0,(radius-.9)/.1));return 1-t*t*(3-2*t);}

export function safeFaceSurface(normalZ:number):number{const t=Math.max(0,Math.min(1,(normalZ-.25)/.4));return t*t*(3-2*t);}
