import {useMemo,useRef,useEffect} from 'react';
import {createPortal,useFrame,useThree} from '@react-three/fiber';
import {Lightformer} from '@react-three/drei';
import {Scene,CubeCamera,WebGLCubeRenderTarget,WebGLRenderTarget,HalfFloatType,PMREMGenerator} from 'three';
import {useArcadia} from '../../core/store';import {artProfile} from '../artProfiles';import {visualStage} from '../visualAssets';

/** Same approved Lightformer rig; explicitly owns two bounded prefiltered maps. */
export function ManagedStudioEnvironment(){
 const {settings}=useArcadia(),{gl,scene}=useThree(),vessel=settings.worldTheme==='VESSEL'&&visualStage==='integrated';
 const virtualScene=useMemo(()=>new Scene(),[]),maps=useRef(new Map<boolean,WebGLRenderTarget>()),dirty=useRef(true);
 useEffect(()=>{dirty.current=true;},[vessel,settings.graphics]);
 useEffect(()=>{const owned=maps.current,previous=scene.environment,intensity=scene.environmentIntensity;return()=>{scene.environment=previous;scene.environmentIntensity=intensity;owned.forEach(target=>target.dispose());owned.clear();};},[scene]);
 useFrame(()=>{
  if(!dirty.current)return;let target=maps.current.get(vessel);
  if(!target){const cube=new WebGLCubeRenderTarget(vessel?256:128);cube.texture.type=HalfFloatType;const camera=new CubeCamera(.1,1000,cube),generator=new PMREMGenerator(gl),autoClear=gl.autoClear;
   try{gl.autoClear=true;virtualScene.updateMatrixWorld(true);camera.update(gl,virtualScene);target=generator.fromCubemap(cube.texture);maps.current.set(vessel,target);}finally{gl.autoClear=autoClear;cube.dispose();generator.dispose();}
  }
  scene.environment=target.texture;scene.environmentIntensity=vessel?artProfile(settings.graphics).environment*1.32:.55;dirty.current=false;
 });
 return createPortal(<><Lightformer form="rect" intensity={vessel?4.2:2.5} color="#eef5ff" scale-x={14} scale-y={3} position={[0,9,-3]} rotation={[-Math.PI/2,0,0]}/><Lightformer intensity={vessel?2.5:1} color="#c6e5f2" scale-x={2} scale-y={10} position={[-9,4,1]} rotation={[0,Math.PI/2,0]}/><Lightformer intensity={vessel?3:1.4} color="#ffdec1" scale-x={3} scale-y={7} position={[9,4,-5]} rotation={[0,-Math.PI/2,0]}/>{vessel&&<Lightformer form="ring" intensity={2.4} color="#d6efff" scale={5} position={[0,10,0]} rotation={[-Math.PI/2,0,0]}/>}</>,virtualScene);
}
