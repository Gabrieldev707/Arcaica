import {travelEase} from './commandPresentation';
/** Two-link inverse kinematics in the existing repair cell, in metres.
 * Visual time is owned by R3F and frozen by existing accessibility/pause gates. */
export function workshopArmPose(seconds:number){
 const t=((seconds%40)+40)%40;
 let r=.56,z=.18,y=1.18,held=false,phase='IDLE';
 const lerp=(a:number,b:number,q:number)=>a+(b-a)*travelEase(q);
 if(t>=4&&t<8){y=lerp(1.18,.95,(t-4)/4);r=lerp(.56,.60,(t-4)/4);phase='APPROACH';}
 else if(t>=8&&t<11){r=.60;y=.95;held=t>=9;phase='GRASP';}
 else if(t>=11&&t<15){r=.60;y=lerp(.95,1.05,(t-11)/4);held=true;phase='LIFT';}
 else if(t>=15&&t<21){r=.60;y=1.05;z=lerp(.18,-.48,(t-15)/6);held=true;phase='TRANSFER';}
 else if(t>=21&&t<24){r=.60;z=-.48;y=lerp(1.05,.95,(t-21)/3);held=true;phase='LOWER';}
 else if(t>=24&&t<29){r=.60;z=-.48;y=.95;held=true;phase='INSPECT';}
 else if(t>=29&&t<32){r=.60;z=-.48;y=lerp(.95,1.05,(t-29)/3);held=true;phase='LIFT';}
 else if(t>=32&&t<36){r=.60;z=lerp(-.48,.18,(t-32)/4);y=1.05;held=true;phase='RETURN';}
 else if(t>=36&&t<38){r=.60;y=lerp(1.05,.95,(t-36)/2);held=true;phase='LOWER';}
 else if(t>=38){r=lerp(.60,.56,(t-38)/2);y=lerp(.95,1.18,(t-38)/2);phase='RELEASE';}
 const dx=r,dz=z-.18,radial=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx);
 const x=radial-.11,vertical=y+.19-.738,L1=.52,L2=.43;
 const cos=Math.max(-1,Math.min(1,(x*x+vertical*vertical-L1*L1-L2*L2)/(2*L1*L2)));
 const b=-Math.acos(cos),a=Math.atan2(vertical,x)-Math.atan2(L2*Math.sin(b),L1+L2*Math.cos(b));
 const shoulder=a-Math.PI/2,elbow=b+Math.PI/2;
 return {phase,yaw,shoulder,elbow,wrist:-(shoulder+elbow),held,part:[-1.70+r,y,z] as [number,number,number],time:t};
}
