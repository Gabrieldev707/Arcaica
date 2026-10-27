import {useMemo,useEffect} from 'react';
import {useGLTF} from '@react-three/drei';
import {CanvasTexture,Mesh,MeshStandardMaterial,MeshBasicMaterial,SRGBColorSpace} from 'three';
import {useArtMaterials} from '../world/RuntimeArt';
import {useArcadia} from '../core/store';

function BayServiceDisplays(){
 const {navigation,core}=useArcadia();
 const selected=core.supportBots?.find(b=>b.id===navigation.entityId)??core.agents.find(a=>a.id===navigation.entityId)??core.agents[0];
 const texture=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;return map;},[]);
 const material=useMemo(()=>new MeshBasicMaterial({map:texture,toneMapped:false}),[texture]);
 useEffect(()=>{const c=(texture.image as HTMLCanvasElement).getContext('2d')!;c.fillStyle='#0a1c29';c.fillRect(0,0,512,192);c.strokeStyle='#294657';c.lineWidth=1;for(let x=190;x<512;x+=32){c.beginPath();c.moveTo(x,12);c.lineTo(x,180);c.stroke();}c.fillStyle='#abc9d6';c.font='500 17px system-ui';c.fillText('ARCÁDIA / BAY',20,35);c.font='500 15px system-ui';c.fillStyle='#4bacce';c.fillText(selected.presence,20,68);c.fillStyle='#8daebd';c.fillText('LOCAL PREVIEW',20,154);c.strokeStyle='#4aadc9';c.lineWidth=2;for(const r of [28,48,69]){c.beginPath();c.arc(350,96,r,0,Math.PI*2);c.stroke();}c.strokeRect(338,84,24,24);texture.needsUpdate=true;},[texture,selected.presence]);
 useEffect(()=>()=>{texture.dispose();material.dispose();},[texture,material]);
 return <group name="BayServiceDisplays" userData={{visualOnly:true}}>{[-3.65,-1.86,0,1.86,3.65].map(x=><mesh key={x} position={[x,2.20,-3.7+Math.abs(x)*.16+.12]} material={material} raycast={()=>{}}><planeGeometry args={[1.18,.435]}/></mesh>)}</group>;
}

/** Static metre-based Blender asset, never a Room or operational entity. */
export function AgentTechnicalBay(){
 const gltf=useGLTF('/assets/arcadia/polish2-agent-bay.glb',false,false);
 const scene=useMemo(()=>{const copy=gltf.scene.clone(true);copy.traverse(o=>{if(o instanceof Mesh){o.castShadow=!(o.material as MeshStandardMaterial).transparent;o.receiveShadow=true;o.raycast=()=>{};}});return copy;},[gltf.scene]);
 useArtMaterials(scene);
 return <group name="AgentTechnicalBay" userData={{visualOnly:true,asset:'polish2-agent-bay',metres:true}}><primitive object={scene} dispose={null}/><BayServiceDisplays/><pointLight position={[-2.7,3,-2.4]} color="#74c5ee" intensity={22} distance={6}/><pointLight position={[2.7,2.8,-2.2]} color="#ffe0bd" intensity={18} distance={6}/></group>;
}
