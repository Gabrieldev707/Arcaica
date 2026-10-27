import {useEffect,useMemo} from 'react';import type {RefObject} from 'react';import {useThree} from '@react-three/fiber';import {CylinderGeometry,PlaneGeometry,ShaderMaterial,Mesh,Vector3,Object3D,FrontSide} from 'three';import {OwnedAttachment} from './OwnedAttachment';
import type {Drive,Gate,LifeState} from './types';import {lifeAllowed} from './clock';import {propulsionVertex,propulsionFragment,washFragment} from './propulsionShader';
/** Consumer only: reads the owner clock/drive and never advances a second one. */
export function Propulsion({socket,drive,gate,groundY,life}:{socket:Object3D;drive:RefObject<Drive>;gate:Gate;groundY:number;life:RefObject<LifeState>}){
 const scene=useThree(s=>s.scene);
 const resources=useMemo(()=>{
  const uniforms={uTime:{value:0},uDrive:{value:.32},uAlpha:{value:.14}},geometry=new CylinderGeometry(.012,.004,1,16,1,true);geometry.translate(0,-.5,0);
  const material=new ShaderMaterial({uniforms,vertexShader:propulsionVertex,fragmentShader:propulsionFragment,transparent:true,depthWrite:false,toneMapped:false,side:FrontSide});
  const jet=new Mesh(geometry,material);jet.name='LifeSocketPropulsion';jet.raycast=()=>{};jet.visible=false;
  const washUniforms={uDrive:{value:.32}},washGeometry=new PlaneGeometry(.38,.38),washMaterial=new ShaderMaterial({uniforms:washUniforms,vertexShader:propulsionVertex,fragmentShader:washFragment,transparent:true,depthWrite:false,toneMapped:false});const wash=new Mesh(washGeometry,washMaterial);wash.name='LifeGroundWash';wash.rotation.x=-Math.PI/2;wash.raycast=()=>{};
  wash.visible=false;return{jet,wash,uniforms,washUniforms,world:new Vector3(),scale:new Vector3()};
 },[]);
 useEffect(()=>{const apply=()=>{
  if(gate.emergency)return;const offline=gate.presence==='OFFLINE'||socket.userData.propulsionEnabled===false;resources.jet.visible=!offline;resources.wash.visible=!offline;
  if(!lifeAllowed(gate)&&!offline)return;
  socket.updateWorldMatrix(true,false);socket.getWorldPosition(resources.world);socket.getWorldScale(resources.scale);resources.jet.scale.y=drive.current.length/Math.max(.01,Math.abs(resources.scale.y));
  resources.uniforms.uTime.value=life.current.time;resources.uniforms.uDrive.value=drive.current.value;resources.uniforms.uAlpha.value=drive.current.alpha;resources.washUniforms.uDrive.value=drive.current.value;
  resources.wash.position.set(resources.world.x,groundY+.003,resources.world.z);resources.wash.visible=!offline&&resources.world.y-groundY<.8;resources.jet.visible=!offline&&drive.current.length>0;
 };socket.userData.applyLifePropulsion=apply;return()=>{if(socket.userData.applyLifePropulsion===apply)delete socket.userData.applyLifePropulsion;};},[socket,drive,life,gate,groundY,resources]);
 useEffect(()=>()=>{resources.jet.geometry.dispose();resources.jet.material.dispose();resources.wash.geometry.dispose();resources.wash.material.dispose();},[resources]);
 return <><OwnedAttachment parent={socket} object={resources.jet}/><OwnedAttachment parent={scene} object={resources.wash}/></>;
}
