/** Render-only field shape in frozen Agent source metres (height .28m).
 * Rounded pressure sheath supporting the body, not a long opaque laser. */
export function propulsionEnvelope(y:number){
 const u=Math.min(1,Math.max(0,y));
 return {width:.055+.295*Math.pow(Math.max(0,Math.sin(u*Math.PI)),.65),ends:Math.min(1,u/.22)*Math.min(1,(1-u)/.10)};
}
export function propulsionLength(available:number,drive:number){return Math.max(.012,available)*(.54+Math.min(1,Math.max(0,drive))*.18);}
export function agentPhase(id:string){return [...id].reduce((sum,c)=>sum+c.charCodeAt(0),0)*.37;}
export function secondaryHoverAttitude(time:number,phase:number,power:number,turn:number,acceleration:number){
 if(power<.3)return {pitch:0,roll:0};
 const t=time+phase;
 return {pitch:Math.sin(t*.71)*.009-Math.max(-.010,Math.min(.012,acceleration*.08)),roll:Math.sin(t*.53+1.1)*.008-Math.max(-.008,Math.min(.008,turn*.012))};
}
export const ionSheathVertex='varying vec2 vUv;void main(){vUv=uv;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelViewMatrix[0].xyz);vec4 vertical=modelViewMatrix*vec4(0.,position.y,0.,0.);gl_Position=projectionMatrix*(center+vertical+vec4(position.x*s,0.,0.,0.));}';
export const ionSheathFragment=`varying vec2 vUv;uniform vec3 uColor;uniform float uPower,uTime;
void main(){
 float y=vUv.y,x=(vUv.x-.5)*2.;
 float e=pow(max(0.,sin(y*3.14159265)),.65);
 float width=.055+.295*e;
 float r=abs(x)/width;
 float body=exp(-r*r*2.6);
 float edge=exp(-pow((r-.78)*4.4,2.))*.16;
 float radialCore=exp(-pow(x/(width*.38),2.)*2.);
 float ends=smoothstep(0.,.22,y)*(1.-smoothstep(.90,1.,y));
 float ripple=.94+.06*sin(y*18.-uTime*3.);
 float chamber=exp(-pow((y-.78)*8.,2.));
 // Two pressure lenses travel subtly down the ion stream. Analytic ellipses
 // give the field internal structure without a cylinder, mesh or particles.
 float lensY=.75+.012*sin(uTime*1.6);
 float lens0=exp(-pow((length(vec2(x/.24,(y-lensY)/.026))-1.)*5.,2.));
 float lens1=exp(-pow((length(vec2(x/.27,(y-.47)/.030))-1.)*5.,2.))*.62;
 float stream=radialCore*(.52+.48*y)*(.90+.10*sin(y*30.-uTime*4.));
 float exitSpot=exp(-pow(x/.19,2.)*3.)*exp(-pow((y-.94)*24.,2.));
 float a=clamp((body*1.55+edge+stream*.48+exitSpot*.9)*ends*uPower*ripple,0.,.96);
 vec3 blue=vec3(.002,.045,.74);
 vec3 cyan=vec3(.012,.57,1.16);
 vec3 tint=mix(blue,cyan,clamp(stream*(.35+chamber*.58),0.,.87));
 tint+=vec3(.015,.32,.69)*(lens0+lens1)*ends;
 // HDR is confined to a tiny hot exit; the supporting sheath remains blue.
 tint+=vec3(.10,.72,1.4)*exitSpot;
 gl_FragColor=vec4(tint,a);
}`;
