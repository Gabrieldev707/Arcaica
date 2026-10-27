import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {BufferGeometry,BufferAttribute,InstancedMesh,Object3D,ShaderMaterial} from 'three';
import {useArcadia} from '../core/store';
import {useQuietMotion} from './HabitatLife';

/** Two four-lobed butterflies with an attached thorax, never Core entities. */
export function PlazaButterflyLife(){
 const {command}=useArcadia(),quiet=useQuietMotion(),time=useRef(0),ref=useRef<InstancedMesh>(null);
 const props=useMemo(()=>{const geometry=new BufferGeometry(),vertices:number[]=[],uv:number[]=[],parts:number[]=[];
  for(const sign of [-1,1])for(const lobe of [0,1]){
   const contour=Array.from({length:25},(_,i)=>{const a=i*Math.PI*2/24;return [sign*(.045+(lobe===0?.053:.039)*Math.cos(a)*(1+.10*Math.sin(a))), (lobe===0?.031:-.032)+(lobe===0?.046:.030)*Math.sin(a)];});
   for(let i=0;i<24;i++)for(const [j,[x,z]] of [[sign*.020,lobe===0?.014:-.020],contour[i],contour[i+1]].entries()){vertices.push(x,.003,z);uv.push(j===0?0:1,z/.16+.5);parts.push(0);}
  }
  // Narrow tapered thorax/abdomen with actual volume, plus two antennae.
  for(let ring=0;ring<2;ring++)for(let i=0;i<8;i++){
   const a=i*Math.PI/4,b=(i+1)*Math.PI/4,r=ring===0?.0055:.0035,z=ring===0?-.033:.034;
   for(const p of [[0,.010,z],[Math.cos(a)*r,.010+Math.sin(a)*r,.012],[Math.cos(b)*r,.010+Math.sin(b)*r,.012]]){vertices.push(...p);uv.push(.5,.5);parts.push(1);}
  }
  for(const sign of [-1,1])for(const p of [[sign*.002,.011,.031],[sign*.004,.011,.031],[sign*.013,.014,.056],[sign*.002,.011,.031],[sign*.013,.014,.056],[sign*.011,.014,.056]]){vertices.push(...p);uv.push(.5,.5);parts.push(1);}
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(vertices),3));geometry.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));geometry.setAttribute('part',new BufferAttribute(new Float32Array(parts),1));geometry.computeVertexNormals();
  const material=new ShaderMaterial({uniforms:{uTime:{value:0}},vertexShader:'uniform float uTime;attribute float part;varying vec2 vUv;varying float vPart,vShade;void main(){vUv=uv;vPart=part;vec3 p=position;float phase=instanceMatrix[3].x*.6;float angle=.18+sin(uTime*16.+phase);if(part<.5){p.y+=abs(p.x)*sin(angle)+pow(abs(p.x)/.10,1.6)*.006;p.x*=cos(angle);}vShade=.66+.34*abs(cos(angle));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}',fragmentShader:'varying vec2 vUv;varying float vPart,vShade;void main(){if(vPart>.5){gl_FragColor=vec4(.035,.052,.048,1.);return;}float edge=smoothstep(.79,.97,vUv.x);float veins=pow(.5+.5*cos(vUv.y*38.+vUv.x*12.),16.);vec3 c=mix(vec3(.47,.27,.075),vec3(.022,.046,.052),edge);c=mix(c,vec3(.81,.66,.36),pow(.5+.5*cos(vUv.y*55.),32.)*edge*.7);c*=vShade*(1.-veins*.44);gl_FragColor=vec4(c,1.);}',side:2,toneMapped:true});return {geometry,material,dummy:new Object3D()};},[]);
 useEffect(()=>()=>{props.geometry.dispose();props.material.dispose();},[props]);
 useFrame((_,delta)=>{if(!ref.current)return;if(!quiet&&command.emergency==='CLEAR')time.current+=Math.min(delta,.1);const t=time.current;props.material.uniforms.uTime.value=t;
  for(let i=0;i<2;i++){const p=t*.30+i*2.5;props.dummy.position.set(4.5+Math.sin(p)*.75,1.18+Math.sin(p*1.6)*.16,14.3+Math.cos(p)*.55);props.dummy.rotation.set(.08,Math.atan2(Math.cos(p)*.75,-Math.sin(p)*.55),Math.sin(p)*.18);props.dummy.updateMatrix();ref.current.setMatrixAt(i,props.dummy.matrix);}ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();ref.current.userData.presentationTime=t;
 });
 return <instancedMesh ref={ref} name="PlazaButterflies" args={[props.geometry,props.material,2]} dispose={null} raycast={()=>{}} userData={{visualOnly:true,count:2,reducedMotion:quiet}}/>;
}
