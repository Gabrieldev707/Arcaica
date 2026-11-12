import {freezeRoomTransforms} from './roomStaticTransforms';
import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, ShaderMaterial, SRGBColorSpace } from 'three';
import type { Room } from '../core/types';
import { useArcadia } from '../core/store';
import { projectOperationalRoomState } from './OperationalRoomArt';
import { useArtMaterials } from './RuntimeArt';
import {ReadOnlyDisplayMotion} from './ReadOnlyDisplayMotion';
import {prepareLabOrderedGlass} from './characterLife/labGlass';
import {attachLabDisplaySweep} from './characterLife/labDisplay';
import {prepareLabRenderBatches} from './characterLife/labBatches';
import {applyLabMaterialPolicy} from './characterLife/labMaterials';
import {RoomProcessMotion} from './completion/RoomProcessMotion';

function useLabScene() {
  const {settings}=useArcadia();
  const gltf = useGLTF('/assets/arcadia/character-life-v1-lab.glb', false, false);
  const scene = useMemo(() => {
    const copy = gltf.scene.clone(true);
    copy.traverse((object) => { if (object instanceof Mesh) { object.castShadow = true; object.receiveShadow = true; object.raycast = () => {}; if(!Array.isArray(object.material)&&object.material.name==='CompletionDisplay')object.visible=false; } });
    return freezeRoomTransforms(copy);
  }, [gltf.scene]);
  useArtMaterials(scene);
  useEffect(()=>{const rollback=applyLabMaterialPolicy(scene,settings.graphics==='AUTO'?'BALANCED':settings.graphics);const glass=prepareLabOrderedGlass(scene);const batches=prepareLabRenderBatches(scene,true);return()=>{batches.dispose();glass();rollback();};},[scene,settings.graphics]);
  return scene;
}

function LabDisplay({ room }: { room: Room }) {
  const { core, command } = useArcadia();
  const state = projectOperationalRoomState(room, core, command);
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas'); canvas.width = 896; canvas.height = 360;
    const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; return map;
  }, []);
  const displayNode=useRef<Group>(null);
  const sweep=useMemo(()=>({time:{value:0},enabled:{value:0}}),[]);
  const material = useMemo(() => {const m=new MeshBasicMaterial({map:texture,toneMapped:false});attachLabDisplaySweep(m,sweep.time,sweep.enabled);return m;},[texture,sweep]);
  useEffect(()=>{const motion=displayNode.current?.parent?.getObjectByName('DisplayMotion-'+room.id),overlay=motion?.children.find(o=>o instanceof Mesh) as Mesh|undefined;if(!motion||!overlay||!(overlay.material instanceof ShaderMaterial))return;const sourceClock=overlay.material.uniforms.uTime,visible=overlay.visible;overlay.visible=false;const update=()=>{sweep.time.value=sourceClock.value;sweep.enabled.value=motion.visible?1:0;};const mesh=displayNode.current?.children.find(o=>o instanceof Mesh) as Mesh|undefined;if(mesh)mesh.onBeforeRender=update;return()=>{overlay.visible=visible;if(mesh)mesh.onBeforeRender=()=>{};};},[room.id,sweep]);
  useEffect(() => () => { texture.dispose(); material.dispose(); }, [texture, material]);
  useEffect(() => {
    const canvas = texture.image as HTMLCanvasElement, context = canvas.getContext('2d')!;
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#102c3a'); gradient.addColorStop(1, '#071720');
    context.fillStyle = gradient; context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#284556'; context.lineWidth = 1;
    for (let x = 350; x < 880; x += 44) { context.beginPath(); context.moveTo(x, 70); context.lineTo(x, 330); context.stroke(); }
    for (let y = 80; y < 340; y += 40) { context.beginPath(); context.moveTo(350, y); context.lineTo(884, y); context.stroke(); }
    context.fillStyle = '#e3eff7'; context.font = '600 27px system-ui'; context.fillText('LABORATÓRIO / ANÁLISE', 28, 48);
    context.fillStyle = state.color; context.font = '600 19px system-ui'; context.fillText(state.label, 30, 83);
    context.fillStyle = '#bdd0dc'; context.font = '500 23px system-ui';
    const title = state.mission ?? 'Bancada de amostras'; context.fillText(title.length > 33 ? `${title.slice(0, 32)}…` : title, 30, 157);
    context.fillStyle = '#7f9eae'; context.font = '500 15px system-ui'; context.fillText(state.mission ? 'MISSÃO ATIVA' : 'ANÁLISE LOCAL · SEM SERVIÇOS EXTERNOS', 30, 184);
    context.strokeStyle = state.color; context.lineWidth = 2;
    const cx = 625, cy = 207;
    for (const radius of [30, 62, 95]) { context.beginPath(); context.arc(cx, cy, radius, 0, Math.PI * 2); context.stroke(); }
    for (let i = 0; i < 8; i++) { const angle = i * Math.PI / 4; context.beginPath(); context.moveTo(cx + Math.cos(angle) * 99, cy + Math.sin(angle) * 99); context.lineTo(cx + Math.cos(angle) * 112, cy + Math.sin(angle) * 112); context.stroke(); }
    context.fillStyle = '#afc7d4'; context.font = '500 14px system-ui';
    context.fillText(`${state.agents} AGENTS · ${state.tasks} TASKS · ${state.permissions} PERMISSÕES`, 30, 286);
    texture.needsUpdate = true;
  }, [room.id, state.color, state.label, state.mission, state.agents, state.tasks, state.permissions, texture]);
  return <group ref={displayNode} name="LabReadOnlyDisplay" position={[0, 0, 0]} userData={{ visualOnly: true }}>
    <mesh position={[.72, 1.76, -2.049]} material={material} raycast={() => {}} userData={{ visualOnly: true }}>
      <planeGeometry args={[1.18, .67]} />
    </mesh>
  </group>;
}

export function LabRoomArt({ room }: { room: Room }) {
  const scene = useLabScene();
  return <group name="LabRoomArt" userData={{ visualOnly: true, roomId: room.id }}>
    <primitive object={scene} dispose={null} />
    <LabDisplay room={room} />
    <RoomProcessMotion scene={scene} roomId={room.id}/>
    <ReadOnlyDisplayMotion roomId={room.id} position={[.72,1.76,-2.045]} size={[1.18,.67]}/>
  </group>;
}

useGLTF.preload('/assets/arcadia/character-life-v1-lab.glb');
