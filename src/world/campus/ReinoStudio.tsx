import {useEffect, useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {Mesh} from 'three';
import type {MeshStandardMaterial} from 'three';
import {useArcadia} from '../../core/store';
import {closeUpReinoMaterial, prepareReinoScene} from './reinoMaterials';

const studioAsset = '/assets/arcadia/campus-reino-studio-v3.glb';

/** Campus version of the agent studio: the Ateliê dos Autômatos (assets/blender/build_campus_reino_studio.py),
 * a timber-and-stone guild workshop around a rune dais, replacing the Nave's white technical bay. */
export function ReinoStudio() {
  const {scene} = useGLTF(studioAsset, false, false);
  const {worldPhase} = useArcadia(); const night = worldPhase === 'NIGHT';
  useEffect(() => {
    prepareReinoScene(scene, night);
    // The sun lights the hall as if through its windows; the walls and roof must not shadow it.
    scene.traverse(o => {if (o instanceof Mesh) {o.castShadow = false; o.receiveShadow = true; o.raycast = () => {}; if (!Array.isArray(o.material)) o.material = closeUpReinoMaterial(o.material as MeshStandardMaterial);}});
  }, [scene, night]);
  const gear = useMemo(() => scene.getObjectByName('ReinoStudio_StudioGear'), [scene]);
  useFrame((_, dt) => {if (gear) gear.rotation.y += Math.min(dt, .1) * .25;});
  return <group name="ReinoStudio" userData={{visualOnly: true}}>
    <primitive object={scene} dispose={null}/>
    <pointLight position={[0, 1.1, -7.6]} color="#ff9a4a" intensity={night ? 26 : 14} distance={9} decay={2}/>
    <pointLight position={[0, 4.4, 0]} color="#ffc98a" intensity={night ? 30 : 16} distance={9} decay={2}/>
    <pointLight position={[-1.6, 2.4, 1.8]} color="#cfe9ff" intensity={10} distance={6} decay={2}/>
    <pointLight position={[0, .7, 0]} color="#6fe3ff" intensity={4} distance={3} decay={2}/>
  </group>;
}
useGLTF.preload(studioAsset, false, false);
