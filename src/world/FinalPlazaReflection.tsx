import {useMemo} from 'react';
import {useGLTF} from '@react-three/drei';
import {Mesh,MeshStandardMaterial} from 'three';
import {useArcadia} from '../core/store';
import {ManagedReflection} from './ManagedReflection.js';

/** One bounded local reflection of the social floor, never the whole station.
 * HIGH keeps spatial reflections; the other manual profiles keep the PBR finish. */
export function FinalPlazaReflection(){
 const {settings,navigation}=useArcadia();const asset=useGLTF('/assets/arcadia/alpha-final-plaza-v2.glb',false,false);
 const source=useMemo(()=>{let m:MeshStandardMaterial|undefined;asset.scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material.name==='AlphaFinalSocialTerrazzo')m=o.material as MeshStandardMaterial;});return m;},[asset.scene]);
 if(settings.graphics!=='HIGH'||navigation.mode==='ROOM'||settings.spatialReflections!==true)return null;
 return <mesh name="FinalPlazaReflection" position={[0,.052,0]} rotation={[-Math.PI/2,0,0]} receiveShadow raycast={()=>{}} userData={{visualOnly:true,profile:'HIGH',boundedRadius:5.10}}><circleGeometry args={[5.10,96]}/><ManagedReflection normalMap={source?.normalMap} normalScale={[.10,.10]} color="#b8c0b9" resolution={256} blur={[96,40]} mixBlur={.82} mixStrength={.26} mirror={.10} depthScale={.3} roughness={.35} metalness={.025}/></mesh>;
}
