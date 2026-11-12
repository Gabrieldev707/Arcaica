import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {AgXToneMapping,CanvasTexture,DepthTexture,DoubleSide,Group,HalfFloatType,InstancedMesh,Mesh,MeshBasicMaterial,MeshPhysicalMaterial,MeshStandardMaterial,NoToneMapping,Object3D,Vector2,WebGLRenderTarget} from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {useArcadia} from '../core/store';
import {artProfile,vesselArtProfile} from './artProfiles';
import {applySurfaceFinish} from './FinishMaterials';
import {currentQuality,quality} from './qualityGovernor';
import {acquireCompletionMaterial} from './completion/materialPool';

/** Shared role calibration. Source assets and Core facts remain unchanged. */
const staticFinishPool=new Map<string,{material:MeshStandardMaterial;users:number}>();
export function useArtMaterials(scene:Group,enabled=true,physicalGlass=true){
 const {settings}=useArcadia();const profile=settings.worldTheme==='VESSEL'?vesselArtProfile(settings.graphics):artProfile(settings.graphics);
 useEffect(()=>{
  if(!enabled)return;
  const originals=new Map<Mesh,MeshStandardMaterial>();const replacements=new Map<MeshStandardMaterial,MeshStandardMaterial>();const shared=new Map<MeshStandardMaterial,string>();const shadows=new Map<Mesh,[boolean,boolean]>();const completionReleases=new Map<MeshStandardMaterial,()=>void>();
  scene.traverse(o=>{
   if(!(o instanceof Mesh)||Array.isArray(o.material))return;const original=o.material as MeshStandardMaterial;
   if(!original.isMeshStandardMaterial)return;originals.set(o,original);shadows.set(o,[o.castShadow,o.receiveShadow]);
   let material=replacements.get(original);if(!material){
    if(original.name.startsWith('CompletionStatic_')){const acquired=acquireCompletionMaterial(original,settings.graphics);material=acquired.material;completionReleases.set(original,acquired.release);replacements.set(original,material);o.material=material;return;}
    const name=original.name;const poolable=!/LED|Accent|Screen|Cyan|Warm|Energy|Display|Face/.test(name);const poolKey=`${original.uuid}:${settings.graphics}:${physicalGlass}`;const pooled=poolable?staticFinishPool.get(poolKey):undefined;
    if(pooled){pooled.users++;material=pooled.material;shared.set(material,poolKey);replacements.set(original,material);o.material=material;if(material.transparent)o.castShadow=false;return;}
    material=original.clone();
    if(/HabitatGlass|HullGlass/.test(name)){
     if(profile.glass==='TRANSMISSION'&&physicalGlass&&(name.includes('HullGlass')||name==='HabitatGlassAlphaFinal')){
      const physical=new MeshPhysicalMaterial({color:'#d5e8ee',roughness:.09,metalness:0,transmission:.89,thickness:.015,ior:1.08,envMapIntensity:1.15,side:DoubleSide});physical.name=name;material.dispose();material=physical;
     }else{
      material.opacity=.025;material.color.set('#b5d0de');material.roughness=.07;material.envMapIntensity=1.20;material.depthWrite=false;
      material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a = 0.012 + 0.060 * pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);\n#include <opaque_fragment>');};material.customProgramCacheKey=()=>`ArcadiaAlphaFresnelGlassV2`;
     }
     o.castShadow=false;o.raycast=()=>{};
    }else if(name.startsWith('AlphaFinish')){material.envMapIntensity=/Metal|Titanium|Brushed/.test(name)?1.3:.9;if(/Leaf/.test(name)){material.roughness=.64;material.envMapIntensity=.25;}if(/Cyan/.test(name)){material.emissiveIntensity=3.3;material.toneMapped=false;}if(/Warm/.test(name)&&!name.includes('Timber')){material.emissiveIntensity=2;material.toneMapped=false;}}else if(name==='RoomRailGlass'){material.opacity=.045;material.depthWrite=false;o.castShadow=false;}else if(name==='RoomCoveWarm'){material.emissiveIntensity=2;material.toneMapped=false;}
    else if(name==='OperationalWorkMat'){material.roughness=.86;material.metalness=0;material.color.set('#263945');material.envMapIntensity=.3;}
    else if(/Mineral|FloorSurface/.test(name)){material.roughness=.29;material.metalness=.035;material.color.set('#c5cec9');material.envMapIntensity=1.25;}
    else if(name==='RoomTitanium'){material.color.set('#738795');material.roughness=.37;material.metalness=.65;material.envMapIntensity=1.2;}
    else if(/Walkway|HullPorcelain/.test(name)){material.color.set('#94aab3');material.roughness=.38;material.metalness=.08;}
    else if(/Polymer|ArchitecturalCoating|Shell/.test(name)){material.roughness=.36;material.metalness=0;material.envMapIntensity=.72;}
    else if(/Anodized|Machined|HullTitanium|HullBrushed|Metal/.test(name)){material.roughness=.33;material.metalness=.72;material.envMapIntensity=1.15;}
    else if(/Leaf/.test(name)){material.roughness=.64;material.metalness=0;material.color.set(material.map?'#ffffff':name.includes('Light')?'#7ea75a':'#396947');material.envMapIntensity=.25;}
    else if(/CoreGlass/.test(name)){material.color.set('#42baf3');material.opacity=.075;material.depthWrite=false;material.roughness=.12;}
    else if(/CoreEnergy/.test(name)){material.color.set('#29b8ff');material.emissive.set('#10a7ff');material.emissiveIntensity=.5;material.opacity=.035;material.transparent=true;material.depthWrite=false;material.toneMapped=false;o.castShadow=false;}
    else if(/Upholstery/.test(name)){material.roughness=.83;material.metalness=0;material.color.set('#506b78');}
    else if(/HabitatCyan|HullCyan|AlphaCyan/.test(name)){material.emissiveIntensity=2.4;material.toneMapped=false;}
    else if(name==='AlphaWarm'){material.emissiveIntensity=1.65;material.toneMapped=false;}
    if(/^AlphaFinal(Floor|Social|Circulation)/.test(name)){
     const physical=new MeshPhysicalMaterial();MeshStandardMaterial.prototype.copy.call(physical,material);
     physical.clearcoat=name.includes('Circulation')?.12:.24;physical.clearcoatRoughness=.30;
     physical.roughness=name.includes('Social')?.40:name.includes('Circulation')?.34:.28;physical.envMapIntensity=1.25;
     material.dispose();material=physical;
    }
    if(/AlphaFinal(Anodized|Machined)/.test(name)){material.roughness=name.includes('Machined')?.27:.35;material.envMapIntensity=1.35;}
    if(name==='AlphaFinalFloorField'){material.color.set('#d6dddc');material.roughness=.31;material.envMapIntensity=1.05;}
    if(name==='AlphaFinalFloorPorcelain'){material.color.set('#e3e0d5');material.roughness=.28;}
    if(name==='AlphaFinalSocialTerrazzo'){material.color.set('#b5b9b0');material.roughness=.44;}
    if(name==='AlphaFinalCirculationCeramic'){material.color.set('#6f91a0');material.roughness=.33;}
    if(name==='AlphaFinalTechnicalTread'){material.color.set('#334f60');material.roughness=.56;}
    if(name==='AlphaFinalSatinShell'||name==='BaySatinShell'){material.color.set('#dae3e6');material.roughness=.31;material.envMapIntensity=.85;}
    if(name==='RoomPorcelain'){material.color.set('#e1e6e5');material.roughness=.33;}
    if(name==='BayMachinedMetal'){material.roughness=.30;material.metalness=.78;material.envMapIntensity=1.2;}
    if(name==='BayTechnicalFloor'){material.roughness=.38;material.metalness=.18;}
    if(name==='AcademyTacticalLED'){material.color.set('#ff5e7c');material.emissive.copy(material.color);material.emissiveIntensity=1.2;material.toneMapped=false;}
    if(/AlphaFinalFabric|FinalRoomWorkSurface/.test(name)){material.metalness=0;material.roughness=.84;}
    if(/Leaf/.test(name)){
     // Waxy leaves should not inherit ceramic-white highlights from the rig.
     const botanical=new MeshPhysicalMaterial();MeshStandardMaterial.prototype.copy.call(botanical,material);
     botanical.specularIntensity=.16;botanical.specularColor.set('#719d54');botanical.roughness=.78;
     material.dispose();material=botanical;
    }
    if(name.startsWith('AlphaFinish')&&/Cyan/.test(name)){material.color.set('#0095ee');material.emissive.set('#008aff');material.emissiveIntensity=1.85;}
    if(name.startsWith('AlphaFinish')&&/Warm/.test(name)&&!name.includes('Timber')){material.color.set('#d8a06d');material.emissive.set('#ffb45c');material.emissiveIntensity=1.15;}
    if(name.startsWith('AlphaFinish')&&/Titanium/.test(name)){material.color.set('#718492');material.metalness=.70;material.roughness=.42;}
    applySurfaceFinish(material);replacements.set(original,material);if(poolable){staticFinishPool.set(poolKey,{material,users:1});shared.set(material,poolKey);}
   }o.material=material;
   // Optical/emissive surfaces do not cast solid architectural shadows. Their
   // opaque bezels and housings remain in the normal shadow pass.
   if(material.transparent||/LED|Cyan|Energy|Display|Screen|WarmLight/.test(material.name)){o.castShadow=false;o.receiveShadow=false;}
  });
  return()=>{originals.forEach((m,o)=>{o.material=m;const flags=shadows.get(o);if(flags)[o.castShadow,o.receiveShadow]=flags;});replacements.forEach((m,original)=>{const release=completionReleases.get(original);if(release){release();return;}const key=shared.get(m),entry=key&&staticFinishPool.get(key);if(entry){entry.users--;if(entry.users===0){entry.material.dispose();staticFinishPool.delete(key!);}}else m.dispose();});};
 },[scene,profile,settings.graphics,enabled,physicalGlass]);
}

/** Static visual kit, not a Core Room/sector. Four gateway modules in five draws. */
export function OrbitalHull(){
 const hull=useGLTF('/assets/arcadia/vessel-hull.glb',false,false);
 const scene=useMemo(()=>{const copy=hull.scene.clone(true);copy.traverse(o=>{if(o instanceof Mesh){o.castShadow=!(o.material as MeshStandardMaterial).transparent;o.receiveShadow=true;o.raycast=()=>{};}});return copy;},[hull.scene]);useArtMaterials(scene);
 const placements=useMemo(()=>[.72,2.42,3.86,5.56].map(a=>{const dummy=new Object3D();dummy.position.set(Math.sin(a)*16.9,0,Math.cos(a)*16.9);dummy.rotation.y=a+Math.PI;dummy.updateMatrix();return dummy.matrix.clone();}),[]);
 const sign=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d')!;c.fillStyle='#0c202d';c.fillRect(0,0,512,96);c.fillStyle='#d0eaf7';c.font='600 32px sans-serif';c.textAlign='center';c.fillText('CIRCULAÇÃO',256,58);const texture=new CanvasTexture(canvas);return new MeshBasicMaterial({map:texture,toneMapped:false});},[]);
 useEffect(()=>()=>{sign.map?.dispose();sign.dispose();},[sign]);
 return <group name="OrbitalHull" userData={{visualOnly:true,asset:'vessel-hull'}}><primitive object={scene} dispose={null}/>{placements.map((matrix,i)=><group key={i} matrixAutoUpdate={false} matrix={matrix}><mesh position={[0,3.23,.565]} material={sign} raycast={()=>{}}><planeGeometry args={[2.75,.40]}/></mesh></group>)}</group>;
}
function GatewayInstances({mesh,placements}:{mesh:Mesh;placements:ReturnType<Object3D['matrix']['clone']>[]}){
 const ref=useRef<InstancedMesh>(null),initialMaterial=useMemo(()=>mesh.material,[mesh]);useEffect(()=>{const node=ref.current;return()=>{node?.dispose();};},[]);useLayoutEffect(()=>{if(!ref.current)return;placements.forEach((matrix,i)=>ref.current!.setMatrixAt(i,matrix.clone().multiply(mesh.matrixWorld)));ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();});useFrame(()=>{if(ref.current)ref.current.material=mesh.material;});
 return <instancedMesh dispose={null} ref={ref} args={[mesh.geometry,initialMaterial,placements.length]} castShadow receiveShadow raycast={()=>{}} userData={{visualOnly:true,instancedArchitecture:true}}/>;
}

/** Linear HDR scene, one final tone-map. Shared scene depth avoids a normals pass. */
class LinearDepthPass extends RenderPass{
 ao?:GTAOPass;
 override render(...args:Parameters<RenderPass['render']>){const [renderer,,readBuffer]=args;const mapping=renderer.toneMapping;renderer.toneMapping=NoToneMapping;try{super.render(...args);}finally{renderer.toneMapping=mapping;}this.ao?.setGBuffer(readBuffer.depthTexture??undefined);if(import.meta.env.DEV)Object.assign(window,{__ARCADIA_MAIN_RENDER__:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}});}
}
export function RuntimeFinish(){
 const {settings}=useArcadia();const profile=settings.worldTheme==='VESSEL'?vesselArtProfile(settings.graphics):artProfile(settings.graphics);const {gl,scene,camera,size}=useThree();const dpr=useThree(s=>s.viewport.dpr);
 const pipeline=useMemo(()=>{
  if(!profile.aoScale)return null;
  const target=new WebGLRenderTarget(1,1,{type:HalfFloatType,depthTexture:new DepthTexture(1,1)});const composer=new EffectComposer(gl,target);
  // EffectComposer's clone also needs its own depth storage when buffers swap.
  composer.renderTarget2.depthTexture=new DepthTexture(1,1);
  const render=new LinearDepthPass(scene,camera);const ao=new GTAOPass(scene,camera,512,512);ao.updateGtaoMaterial({radius:.78,thickness:.15,distanceFallOff:.7,samples:profile.aoSamples,screenSpaceRadius:false});ao.updatePdMaterial({samples:8,radius:4});ao.blendIntensity=profile.aoStrength;render.ao=ao;
  const bloom=new UnrealBloomPass(new Vector2(512,512),profile.bloom,.18,1.65);const smaa=new SMAAPass();const output=new OutputPass();composer.addPass(render);composer.addPass(ao);composer.addPass(bloom);composer.addPass(smaa);composer.addPass(output);return {composer,ao,bloom,smaa,output,render};
 },[gl,scene,camera,profile]);
 useEffect(()=>{const previous=[gl.toneMapping,gl.toneMappingExposure,gl.transmissionResolutionScale] as const;gl.toneMapping=AgXToneMapping;gl.toneMappingExposure=1.05;gl.transmissionResolutionScale=.5;return()=>{[gl.toneMapping,gl.toneMappingExposure,gl.transmissionResolutionScale]=previous;};},[gl]);
 // Bloom is a soft blur: half resolution reads the same and saves several full-size blur passes.
 useEffect(()=>{if(!pipeline)return;const pr=gl.getPixelRatio();pipeline.composer.setPixelRatio(pr);pipeline.composer.setSize(size.width,size.height);pipeline.bloom.setSize(Math.max(1,Math.round(size.width*pr*.5)),Math.max(1,Math.round(size.height*pr*.5)));pipeline.ao.setSize(Math.max(1,Math.round(size.width*pr*profile.aoScale)),Math.max(1,Math.round(size.height*pr*profile.aoScale)));},[pipeline,gl,size,profile,dpr]);
 useEffect(()=>{if(import.meta.env.DEV)Object.assign(window,{__ARCADIA_ART__:{profile:settings.graphics,ao:!!pipeline,transmission:profile.glass,sharedDepth:true},__ARCADIA_ART_EFFECTS__:pipeline});return()=>{pipeline?.ao.gtaoMaterial.dispose();pipeline?.ao.dispose();pipeline?.bloom.materialHighPassFilter.dispose();pipeline?.bloom.dispose();pipeline?.smaa.dispose();pipeline?.output.dispose();pipeline?.composer.dispose();Reflect.deleteProperty(window,'__ARCADIA_MAIN_RENDER__');Reflect.deleteProperty(window,'__ARCADIA_ART_EFFECTS__');};},[pipeline,profile,settings.graphics]);
 useFrame((_,dt)=>{if(pipeline){const q=quality.adaptive?currentQuality():null;const flags=import.meta.env.VITE_ARCADIA_BENCH==='1'?Reflect.get(globalThis,'__ARCADIA_PERF_FLAGS__'):undefined;pipeline.ao.enabled=(q?q.ao:true)&&flags?.ao!==false;pipeline.bloom.enabled=(q?q.bloom:true)&&flags?.bloom!==false;if(flags)gl.shadowMap.enabled=flags.shadows;pipeline.composer.render(dt);}else gl.render(scene,camera);},1);return null;
}

/** Soft analytic contact for every Presence, without another shadow render pass. */
export function AgentContact({ground}:{ground:number}){
 return <mesh name="AgentContact" position={[0,ground,0]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}><planeGeometry args={[.19,.14]}/><shaderMaterial transparent depthWrite={false} vertexShader={'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'} fragmentShader={'varying vec2 vUv;void main(){vec2 p=(vUv-.5)*2.;float a=.24*exp(-dot(p,p)*4.5)*(1.-smoothstep(.55,1.,length(p)));gl_FragColor=vec4(.015,.023,.03,a);}'}/></mesh>;
}

/** Retire the small overview dome at runtime without modifying its frozen GLB.
 * Only the old architectural batches are filtered; floor/plants stay in place.
 */
export function useBoundaryHabitat(scene:Group){
 useEffect(()=>{
  const restore:(()=>void)[]=[];
  scene.traverse(o=>{
   if(!(o instanceof Mesh)||Array.isArray(o.material))return;const name=o.material.name;
   if(name==='HabitatGlass'){const visible=o.visible;o.visible=false;restore.push(()=>{o.visible=visible;});return;}
   if(!/HabitatAnodized|HabitatMachined|HabitatGasket|HabitatPolymer|HabitatWarm|HabitatCyan/.test(name))return;
   const source=o.geometry,p=source.attributes.position,index=source.index;if(!index)return;const retained:number[]=[];
   for(let i=0;i<index.count;i+=3){const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];const high=ids.some(n=>p.getY(n)>3.1);const innerDome=ids.every(n=>Math.hypot(p.getX(n),p.getZ(n))>11.25)&&ids.some(n=>p.getY(n)>.65);if(!high&&!innerDome)retained.push(...ids);}
   if(retained.length===index.count)return;const geometry=source.clone();geometry.setIndex(retained);geometry.computeBoundingBox();geometry.computeBoundingSphere();o.geometry=geometry;restore.push(()=>{o.geometry=source;geometry.dispose();});
  });return()=>restore.forEach(f=>f());
 },[scene]);
}

export function PressureShell(){
 const gltf=useGLTF('/assets/arcadia/alpha-pressure-rear.glb',false,false);
 const scene=useMemo(()=>{const copy=gltf.scene.clone(true);copy.traverse(o=>{if(o instanceof Mesh){o.castShadow=!(o.material as MeshStandardMaterial).transparent;o.receiveShadow=true;o.raycast=()=>{};}});return copy;},[gltf.scene]);useArtMaterials(scene);
 return <group name="HabitatBoundaryShell" userData={{visualOnly:true,asset:'vessel-pressure-shell',boundaryRadius:18.1}}><primitive object={scene} dispose={null}/></group>;
}


/** Overview pressure shell; cutaway in Focus/Room is presentation only. */
export function DomeFront(){
 const gltf=useGLTF('/assets/arcadia/alpha-pressure-front.glb',false,false);const {navigation}=useArcadia();
 const scene=useMemo(()=>{const copy=gltf.scene.clone(true);copy.traverse(o=>{if(o instanceof Mesh){o.castShadow=false;o.receiveShadow=true;o.raycast=()=>{};}});return copy;},[gltf.scene]);useArtMaterials(scene);
 return <group name="DomeFront" visible={navigation.mode==='PANORAMA'} userData={{visualOnly:true,asset:'vessel-dome-front'}}><primitive object={scene} dispose={null}/></group>;
}
/** Small organic kit repeated with varied scale/rotation. Whole kit distance LOD. */
export function GalleryBotanicals(){
 const gltf=useGLTF('/assets/arcadia/vessel-botanical-kit.glb',false,false);const group=useRef<Group>(null);
 const scene=useMemo(()=>gltf.scene.clone(true),[gltf.scene]);useArtMaterials(scene);
 const meshes=useMemo(()=>{const result:Mesh[]=[];scene.updateMatrixWorld(true);scene.traverse(o=>{if(o instanceof Mesh)result.push(o);});return result;},[scene]);
 const placements=useMemo(()=>Array.from({length:12},(_,i)=>{const a=.11+i*Math.PI*2/12;const dummy=new Object3D();dummy.position.set(Math.sin(a)*14.95,-.11,Math.cos(a)*14.95);dummy.rotation.y=a+.4*i;dummy.scale.setScalar(.90+(i%3)*.10);dummy.updateMatrix();return dummy.matrix.clone();}),[]);
 useFrame(({camera})=>{if(group.current)group.current.visible=camera.position.length()<52;});
 return <group ref={group} name="GalleryBotanicals" userData={{visualOnly:true,instancedVegetation:true}}>{meshes.map((mesh,i)=><GatewayInstances key={i} mesh={mesh} placements={placements}/>)}</group>;
}
