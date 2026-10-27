import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {BufferAttribute,BufferGeometry,CanvasTexture,Color,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,ShaderMaterial} from 'three';
import {useArcadia} from '../core/store';
import {useArtMaterials} from './RuntimeArt';
import {useQuietMotion} from './HabitatLife';

/** Curated three botanical pairs, never a radial row of repeated pots. */
export const botanicalCompositions=[
 [{angle:.26,radius:14.90,scale:1.03},{angle:2.88,radius:14.72,scale:.88}],
 [{angle:.33,radius:15.16,scale:.87},{angle:4.62,radius:14.93,scale:1.02}],
 [{angle:2.96,radius:15.06,scale:.92},{angle:4.70,radius:15.13,scale:1.05}],
] as const;

function matrices(points:readonly {angle:number;radius:number;scale?:number}[],height=0){
 const dummy=new Object3D();return points.map(p=>{dummy.position.set(Math.sin(p.angle)*p.radius,height,Math.cos(p.angle)*p.radius);dummy.rotation.set(0,p.angle,0);dummy.scale.setScalar(p.scale??1);dummy.updateMatrix();return dummy.matrix.clone();});
}
function useUtilityScene(asset:string){
 const gltf=useGLTF(`/assets/arcadia/${asset}.glb`,false,false);
 const scene=useMemo(()=>{const clone=gltf.scene.clone(true);clone.traverse(o=>{if(o instanceof Mesh){o.raycast=()=>{};o.castShadow=true;o.receiveShadow=true;}});return clone;},[gltf.scene]);
 useArtMaterials(scene);return scene;
}
function UtilityInstances({mesh,placements}:{mesh:Mesh;placements:Matrix4[]}){
 const ref=useRef<InstancedMesh>(null);
 useLayoutEffect(()=>{if(!ref.current)return;placements.forEach((m,i)=>ref.current!.setMatrixAt(i,m.clone().multiply(mesh.matrixWorld)));ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();});
 useFrame(()=>{if(ref.current&&ref.current.material!==mesh.material)ref.current.material=mesh.material;});
 return <instancedMesh ref={ref} args={[mesh.geometry,mesh.material,placements.length]} dispose={null} castShadow receiveShadow raycast={()=>{}} userData={{visualOnly:true,instancedUtility:true}}/>;
}
function UtilityKit({asset,placements}:{asset:string;placements:Matrix4[]}){
 const scene=useUtilityScene(asset);const meshes=useMemo(()=>{scene.updateMatrixWorld(true);const result:Mesh[]=[];scene.traverse(o=>{if(o instanceof Mesh)result.push(o);});return result;},[scene]);
 return <group name={asset} userData={{visualOnly:true,asset,instances:placements.length}}>{meshes.map((mesh,i)=><UtilityInstances key={`${i}-${(mesh.material as MeshStandardMaterial).uuid}`} mesh={mesh} placements={placements}/>)}</group>;
}

/** Existing-circulation furniture, not new capabilities or interactive actions. */
export function AlphaUtilities(){
 const docks=useMemo(()=>matrices([{angle:1.70,radius:5.58},{angle:4.37,radius:5.72}]),[]);
 const signs=useMemo(()=>matrices([{angle:2.94,radius:5.44},{angle:.39,radius:5.48}]),[]);
 return <group name="AlphaUtilities" userData={{visualOnly:true,decoration:'environmental and wayfinding utilities'}}>
  <UtilityKit asset="alpha-consolidation-hover-dock" placements={docks}/>
  <UtilityKit asset="alpha-consolidation-wayfinding" placements={signs}/>
  <WayfindingDisplays placements={signs}/>
 </group>;
}
function WayfindingDisplays({placements}:{placements:Matrix4[]}){
 const material=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;const c=canvas.getContext('2d')!;
  c.fillStyle='#102732';c.fillRect(0,0,512,256);c.fillStyle='#39bfe9';c.fillRect(30,36,4,182);c.fillStyle='#c1d9e1';c.font='500 26px sans-serif';c.fillText('SETOR ALPHA',61,74);c.font='600 39px sans-serif';c.fillStyle='#e5f1f5';c.fillText('NÚCLEO',60,134);c.font='400 27px sans-serif';c.fillStyle='#91b2bf';c.fillText('Salas  /  Circulação',60,190);c.fillStyle='#39bfe9';c.fillText('›',441,133);
  const map=new CanvasTexture(canvas);return new MeshBasicMaterial({map,toneMapped:false});},[]);
 useEffect(()=>()=>{material.map?.dispose();material.dispose();},[material]);
 return <group name="AlphaWayfindingDisplays" userData={{visualOnly:true}}>{placements.map((matrix,i)=><group key={i} matrixAutoUpdate={false} matrix={matrix}>{[-1,1].map(sign=><mesh key={sign} material={material} position={[0,1.008,sign>0?.0495:-.033]} rotation={[0,sign>0?0:Math.PI,0]} raycast={()=>{}}><planeGeometry args={[.385,.215]}/></mesh>)}</group>)}</group>;
}

/** One draw call for a deep, varied star field. No particle objects or lights. */
export function OrbitalStarField(){
 const {settings,command}=useArcadia();const quiet=useQuietMotion();const {gl}=useThree();const time=useRef(0);
 const count=settings.graphics==='PERFORMANCE'?600:settings.graphics==='HIGH'?1400:1000;
 const field=useMemo(()=>{
  let seed=17103;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const positions=new Float32Array(count*3),tones=new Float32Array(count*3),sizes=new Float32Array(count),phases=new Float32Array(count);
  for(let i=0;i<count;i++){
   const x=(random()-.5)*215,y=(random()-.35)*155,z=-35-random()*77;
   positions.set([x,y,z],i*3);const brightness=.60+Math.pow(random(),3)*.85;
   const tone=new Color(i%13===0?'#d6c8a8':i%7===0?'#9abaca':'#c4d2d7');tone.multiplyScalar(brightness);tones.set(tone.toArray(),i*3);
   sizes[i]=i%43===0?2.5:1.05+random()*.80;phases[i]=random()*Math.PI*2;
  }
  const geometry=new BufferGeometry();geometry.setAttribute('position',new BufferAttribute(positions,3));geometry.setAttribute('starColor',new BufferAttribute(tones,3));geometry.setAttribute('starSize',new BufferAttribute(sizes,1));geometry.setAttribute('starPhase',new BufferAttribute(phases,1));geometry.computeBoundingSphere();
  const material=new ShaderMaterial({uniforms:{uTime:{value:0},uPixelRatio:{value:1}},vertexShader:'attribute vec3 starColor;attribute float starSize;attribute float starPhase;uniform float uTime;uniform float uPixelRatio;varying vec3 vColor;void main(){vColor=starColor*(.96+.04*sin(uTime*.23+starPhase));gl_PointSize=starSize*uPixelRatio;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 vColor;void main(){float r=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(.35,1.,r);gl_FragColor=vec4(vColor,a);}',transparent:true,depthWrite:false,toneMapped:false});
  return {geometry,material};
 },[count]);
 useEffect(()=>()=>{field.geometry.dispose();field.material.dispose();},[field]);
 useFrame((_,dt)=>{if(!quiet&&command.emergency==='CLEAR')time.current+=Math.min(dt,.1);field.material.uniforms.uTime.value=time.current;field.material.uniforms.uPixelRatio.value=gl.getPixelRatio();});
 return <points name="OrbitalStarField" geometry={field.geometry} material={field.material} dispose={null} raycast={()=>{}} userData={{visualOnly:true,points:count,depthRange:[35,112],drawCalls:1}}/>;
}

/** Small local lunar albedo/crater map, subordinate to the station composition. */
export function OrbitalMoon(){
 const map=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const c=canvas.getContext('2d')!;c.fillStyle='#818c94';c.fillRect(0,0,256,128);let seed=43;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<90;i++){const x=random()*256,y=random()*128,r=2+random()*10;const g=c.createRadialGradient(x+r*.20,y-r*.24,.2,x,y,r);g.addColorStop(0,'rgba(51,61,69,.30)');g.addColorStop(.63,'rgba(63,71,79,.15)');g.addColorStop(.85,'rgba(179,185,189,.15)');g.addColorStop(1,'rgba(132,142,148,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}return new CanvasTexture(canvas);},[]);
 useEffect(()=>()=>map.dispose(),[map]);
 return <mesh name="OrbitalMoon" position={[-27,10,-62]} raycast={()=>{}} userData={{visualOnly:true}}><sphereGeometry args={[1.5,24,16]}/><meshStandardMaterial map={map} color="#acb6bf" roughness={1} metalness={0}/></mesh>;
}

