import{useEffect,useRef,type MutableRefObject}from'react';
import{useFrame,useThree}from'@react-three/fiber';
import{Euler,Vector3}from'three';
import{travelPosition}from'./universe.mjs';

/** User-controlled travel; never captures the pointer lock or runs backend work. */
export function UniverseCamera({active,lookTarget,onManual}:{active:boolean;lookTarget:MutableRefObject<Vector3>;onManual:()=>void}){
 const{camera,gl,invalidate}=useThree(),keys=useRef(new Set<string>()),direction=useRef(new Vector3()),right=useRef(new Vector3()),rotation=useRef(new Euler(0,0,0,'YXZ'));
 const move=(vector:Vector3,distance:number)=>{const before=camera.position.clone();camera.position.fromArray(travelPosition(before.toArray(),vector.toArray(),distance));lookTarget.current.add(camera.position.clone().sub(before));camera.updateMatrixWorld();invalidate()};
 useEffect(()=>{
  const canvas=gl.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','Navegar no universo: arraste para olhar, roda para viajar; W A S D para mover');
  if(!active)return;let drag:{id:number;x:number;y:number}|undefined;
  const down=(e:PointerEvent)=>{if(e.button!==0)return;canvas.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)};
  const pointer=(e:PointerEvent)=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(!dx&&!dy)return;onManual();rotation.current.setFromQuaternion(camera.quaternion,'YXZ');rotation.current.y-=dx*.0025;rotation.current.x=Math.max(-1.35,Math.min(1.35,rotation.current.x-dy*.0025));camera.quaternion.setFromEuler(rotation.current);camera.getWorldDirection(direction.current);lookTarget.current.copy(camera.position).addScaledVector(direction.current,20);invalidate()};
  const up=()=>{drag=undefined};
  const wheel=(e:WheelEvent)=>{e.preventDefault();onManual();camera.getWorldDirection(direction.current);const before=camera.position.clone();camera.position.fromArray(travelPosition(before.toArray(),direction.current.toArray(),-e.deltaY*.018));lookTarget.current.add(camera.position.clone().sub(before));camera.updateMatrixWorld();invalidate()};
  const key=(e:KeyboardEvent)=>{if(document.activeElement!==canvas||!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return;e.preventDefault();keys.current.add(e.code);onManual();invalidate()};
  const release=(e:KeyboardEvent)=>keys.current.delete(e.code);const clear=()=>{keys.current.clear();drag=undefined};
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',pointer);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wheel,{passive:false});canvas.addEventListener('keydown',key);canvas.addEventListener('blur',clear);window.addEventListener('keyup',release);window.addEventListener('blur',clear);
  return()=>{clear();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',pointer);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wheel);canvas.removeEventListener('keydown',key);canvas.removeEventListener('blur',clear);window.removeEventListener('keyup',release);window.removeEventListener('blur',clear)};
 },[active,camera,gl,invalidate,lookTarget,onManual]);
 useFrame((_,delta)=>{if(!active||!keys.current.size)return;camera.getWorldDirection(direction.current);right.current.crossVectors(direction.current,camera.up).normalize();const forward=Number(keys.current.has('KeyW')||keys.current.has('ArrowUp'))-Number(keys.current.has('KeyS')||keys.current.has('ArrowDown')),side=Number(keys.current.has('KeyD')||keys.current.has('ArrowRight'))-Number(keys.current.has('KeyA')||keys.current.has('ArrowLeft'));direction.current.multiplyScalar(forward).addScaledVector(right.current,side);if(direction.current.lengthSq())move(direction.current,Math.min(delta,.05)*10)});
 return null;
}
