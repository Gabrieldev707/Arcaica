import {Suspense, useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import type {ReactNode} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import type {ThreeEvent} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {ACESFilmicToneMapping, BackSide, CanvasTexture, InstancedBufferAttribute, PlaneGeometry, SRGBColorSpace, Color, DirectionalLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D as Object3DNode, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3} from 'three';
import type {Mesh as MeshType, Object3D} from 'three';
import type {Room} from '../../core/types';
import {shouldFocusRoom} from '../cameraPresentation';
import {actions, useArcadia} from '../../core/store';
import {reinoLandAsset, reinoMarketAsset, reinoRoomAssets, reinoVistaAsset} from './reinoLayout';
import {patchReinoGround, prepareReinoScene, reinoCloud, reinoGroundColour, reinoTime} from './reinoMaterials';
import {ReinoLife} from './ReinoLife';
import {ReinoFoliage} from './ReinoFoliage';
import {ReinoCrops} from './ReinoCrops';
import {markWorldHit} from '../worldHit';
import {starryFragment, starryUniforms} from './reinoStarrySky';

type Phase = 'MORNING' | 'AFTERNOON' | 'NIGHT';
type Atmosphere = {sky: string; fog: string; sun: string; sunIntensity: number; sky2: string; ground: string; hemi: number; sunPos: [number, number, number]; exposure: number};

const atmosphere: Record<Phase, Atmosphere> = {
  MORNING: {sky: '#7fbde8', fog: '#d6ebf0', sun: '#fff1d6', sunIntensity: 3.1, sky2: '#dcefff', ground: '#8f7d55', hemi: 1.25, sunPos: [16, 20, 12], exposure: 1.15},
  AFTERNOON: {sky: '#8fc3e6', fog: '#f4d6b0', sun: '#ffcf96', sunIntensity: 3.4, sky2: '#ffe6c6', ground: '#8a6c46', hemi: 1.1, sunPos: [-18, 16, 10], exposure: 1.14},
  // Moonlit, not black: a bright blue moon key + strong blue sky fill, lifted exposure; lanterns still read warm.
  NIGHT: {sky: '#13254a', fog: '#2a3d63', sun: '#b3c8ff', sunIntensity: 1.5, sky2: '#7d9ce0', ground: '#323853', hemi: 1.1, sunPos: [10, 24, -8], exposure: 1.45},
};
// The shadow frustum is centred between the plaza and the castle hill so both stay inside it.
const SHADOW_CENTRE: [number, number, number] = [0, 0, -8];
const skyVertex = 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const skyFragment = 'uniform vec3 top; uniform vec3 horizon; uniform vec3 below; varying vec3 vDir; void main(){ float t = smoothstep(-0.02, 0.45, vDir.y); vec3 c = mix(horizon, top, t); c = mix(c, below, smoothstep(0.0, -0.25, vDir.y)); gl_FragColor = vec4(c, 1.0); }';

function usePhase() {
  const {worldPhase} = useArcadia();
  const phase: Phase = worldPhase in atmosphere ? worldPhase as Phase : 'AFTERNOON';
  return {phase, a: atmosphere[phase], night: phase === 'NIGHT'};
}

/** Sky, fog, light, image-based light from the same sky, and drifting clouds. */
export function ReinoAtmosphere() {
  const {settings} = useArcadia();
  const {a, night} = usePhase();
  const sun = useRef<DirectionalLight>(null);
  const {gl, camera} = useThree();
  // The mountain ring reaches 175 m: open the far plane while the Reino is shown (the Nave keeps its own).
  useEffect(() => {const previous = camera.far; camera.far = 480; camera.updateProjectionMatrix(); return () => {camera.far = previous; camera.updateProjectionMatrix();};}, [camera]);
  useLayoutEffect(() => {
    if (!sun.current) return;
    sun.current.target.position.set(...SHADOW_CENTRE); sun.current.target.updateMatrixWorld();
  }, [a]);
  // RuntimeFinish (shared with the Nave) sets AgX; the Reino palette was tuned under ACES, so hold ACES while it is shown.
  useEffect(() => {const previous = [gl.toneMapping, gl.toneMappingExposure] as const; return () => {[gl.toneMapping, gl.toneMappingExposure] = previous;};}, [gl]);
  useFrame(() => {if (gl.toneMapping !== ACESFilmicToneMapping) gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = a.exposure;});
  const groundMaterial = useMemo(() => {const m = new MeshStandardMaterial({roughness: 1}); patchReinoGround(m); return m;}, []);
  groundMaterial.color.copy(reinoGroundColour(night));
  const shadowSize = settings.graphics === 'HIGH' ? 4096 : 2048;
  return <>
    <color attach="background" args={[a.fog]}/>
    <fog attach="fog" args={[a.fog, 75, night ? 280 : 420]}/>
    {night ? <ReinoStarrySky a={a}/> : <ReinoSky a={a}/>}
    <ReinoEnvironment a={a}/>
    {!night && <ReinoClouds warm={a.sky === atmosphere.AFTERNOON.sky}/>}
    <ReinoRobotLod/>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.12, 0]} receiveShadow material={groundMaterial}>
      <circleGeometry args={[170, 64]}/>
    </mesh>
    <hemisphereLight args={[a.sky2, a.ground, a.hemi]}/>
    <directionalLight ref={sun} position={[a.sunPos[0] + SHADOW_CENTRE[0], a.sunPos[1], a.sunPos[2] + SHADOW_CENTRE[2]]} color={a.sun} intensity={a.sunIntensity} castShadow
      shadow-mapSize={[shadowSize, shadowSize]} shadow-bias={-.0004} shadow-normalBias={.05} shadow-radius={3}
      shadow-camera-near={1} shadow-camera-far={100} shadow-camera-left={-40} shadow-camera-right={40} shadow-camera-top={40} shadow-camera-bottom={-40}/>
    {night && <ReinoLanternLights/>}
  </>;
}

/** Gradient dome that follows the camera, so it always sits inside the far plane. */
function ReinoSky({a}: {a: Atmosphere}) {
  const uniforms = useMemo(() => ({top: {value: new Color()}, horizon: {value: new Color()}, below: {value: new Color()}}), []);
  uniforms.top.value.set(a.sky); uniforms.horizon.value.set(a.fog); uniforms.below.value.set(a.fog);
  const dome = useRef<MeshType>(null);
  useFrame(({camera}) => {dome.current?.position.copy(camera.position);});
  return <mesh ref={dome} renderOrder={-1} raycast={() => null} frustumCulled={false}>
    <sphereGeometry args={[100, 32, 16]}/>
    <shaderMaterial side={BackSide} depthWrite={false} fog={false} uniforms={uniforms} vertexShader={skyVertex} fragmentShader={skyFragment}/>
  </mesh>;
}

/** Night dome: the Reino's own Starry Night (see reinoStarrySky.ts). */
function ReinoStarrySky({a}: {a: Atmosphere}) {
  const uniforms = useMemo(() => ({...starryUniforms(), horizon: {value: new Color()}}), []);
  uniforms.horizon.value.set(a.fog);
  const dome = useRef<MeshType>(null);
  useFrame(({camera}) => {dome.current?.position.copy(camera.position);});
  return <mesh ref={dome} renderOrder={-1} raycast={() => null} frustumCulled={false}>
    <sphereGeometry args={[100, 48, 24]}/>
    <shaderMaterial side={BackSide} depthWrite={false} fog={false} uniforms={uniforms} vertexShader={skyVertex} fragmentShader={starryFragment}/>
  </mesh>;
}

/** Prefiltered environment rendered from the Reino sky (blue above, warm horizon, earth below, a sun glow),
 * so metals, water and every surface pick up outdoor light instead of the Nave's studio rig. */
function ReinoEnvironment({a}: {a: Atmosphere}) {
  const {gl, scene} = useThree();
  useEffect(() => {
    const env = new Scene(); const geometry = new SphereGeometry(50, 32, 16);
    const sky = new ShaderMaterial({side: BackSide, depthWrite: false, uniforms: {top: {value: new Color(a.sky)}, horizon: {value: new Color(a.fog)}, below: {value: new Color(a.ground)}}, vertexShader: skyVertex, fragmentShader: skyFragment});
    env.add(new Mesh(geometry, sky));
    const sunMaterial = new MeshBasicMaterial({color: new Color(a.sun).multiplyScalar(a.sunIntensity * 2.5)});
    const sunMesh = new Mesh(new SphereGeometry(4, 16, 8), sunMaterial); sunMesh.position.set(...a.sunPos).normalize().multiplyScalar(40); env.add(sunMesh);
    const generator = new PMREMGenerator(gl); const target = generator.fromScene(env, .04);
    const previous = scene.environment, intensity = scene.environmentIntensity;
    scene.environment = target.texture; scene.environmentIntensity = 1.05;
    return () => {scene.environment = previous; scene.environmentIntensity = intensity; target.dispose(); generator.dispose(); geometry.dispose(); sky.dispose(); sunMesh.geometry.dispose(); sunMaterial.dispose();};
  }, [gl, scene, a]);
  return null;
}

/** Soft cumulus made of camera-facing puffs (one instanced draw): each cloud is a flat-bottomed cluster of 12-20
 * puffs, lit from above and greyer underneath, drifting slowly. The puff texture is painted once on a canvas. */
function cloudTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  for (let k = 0; k < 26; k++) {   // overlapping soft dabs make a lumpy, irregular puff
    const a = k * 2.399, r = 18 + (k % 5) * 6, x = 64 + Math.cos(a) * (k < 6 ? 6 : 26) * (k % 3 ? .9 : .6), y = 70 + Math.sin(a) * (k < 6 ? 5 : 18);
    const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, 'rgba(255,255,255,.55)'); grd.addColorStop(.6, 'rgba(255,255,255,.22)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
function ReinoClouds({warm}: {warm: boolean}) {
  const ref = useRef<InstancedMesh>(null);
  const puffs = useMemo(() => {
    const out: {m: Matrix4; shade: number}[] = []; const o = new Object3DNode(); let seed = 7;
    const rand = () => {seed = (seed * 16807) % 2147483647; return seed / 2147483647;};
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + rand() * .5, r = 85 + rand() * 65, cx = Math.cos(a) * r, cz = Math.sin(a) * r - 10, cy = 26 + rand() * 14;
      const w = 11 + rand() * 13, n = 16 + Math.floor(rand() * 12);
      for (let k = 0; k < n; k++) {
        const u = rand() * 2 - 1, v = rand();
        const size = (6 + rand() * 7) * (1 - Math.abs(u) * .5) * (w / 20);
        const y = v * v * 9 * (1 - Math.abs(u) * .65);                    // tall dome on a flat base
        o.position.set(cx + u * w, cy + y, cz + (rand() * 2 - 1) * w * .45);
        o.scale.setScalar(size); o.updateMatrix();
        out.push({m: o.matrix.clone(), shade: .55 + .45 * Math.min(1, y / 7)});
      }
    }
    return out;
  }, []);
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(1, 1);
    g.setAttribute('shade', new InstancedBufferAttribute(new Float32Array(puffs.map(p => p.shade)), 1));
    return g;
  }, [puffs]);
  const material = useMemo(() => {
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: {map: {value: cloudTexture()}, top: {value: new Color('#ffffff')}, base: {value: new Color('#b7c3d6')}},
      vertexShader: `attribute float shade; varying vec2 vUv; varying float vShade;
        void main() { vUv = uv; vShade = shade;
          vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float s = length(instanceMatrix[0].xyz);
          c.xy += position.xy * s * vec2(1.6, 1.0);          // billboard, a little wider than tall
          gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 top; uniform vec3 base; varying vec2 vUv; varying float vShade;
        void main() { vec4 t = texture2D(map, vUv); float lit = clamp(vShade + (vUv.y - .5) * .5, 0.0, 1.0);
          gl_FragColor = vec4(mix(base, top, lit) * 1.15, t.a * .95); }`,
    });
    return m;
  }, []);
  useEffect(() => () => {geometry.dispose(); material.uniforms.map.value.dispose(); material.dispose();}, [geometry, material]);
  material.uniforms.base.value.set(warm ? '#c9b4a4' : '#b7c3d6'); material.uniforms.top.value.set(warm ? '#fff3e2' : '#ffffff');
  useLayoutEffect(() => {if (!ref.current) return; puffs.forEach((p, i) => ref.current!.setMatrixAt(i, p.m)); ref.current.instanceMatrix.needsUpdate = true;}, [puffs]);
  useFrame((_, dt) => {if (ref.current) ref.current.rotation.y += dt * .003;});
  return <instancedMesh ref={ref} args={[geometry, material, puffs.length]} frustumCulled={false} raycast={() => null} renderOrder={-.5}/>;
}

/** Campus-only detail LOD for the robots: their tiny trim meshes (joints, gaskets, seams, rims) are invisible at
 * panorama distance but cost a draw call each. Hide them beyond 16 m, bring them back up close. Only meshes this
 * component hid are ever re-shown, so the robots' own visibility logic (faces, states) is untouched. */
// Only genuinely tiny trim: shells (Ceramic), machined arms and elastomer bodies carry the silhouette and stay visible.
const ROBOT_TRIM = /Joint|Gasket|Seam|OpticalRim|Fastener|Bolt/;
function ReinoRobotLod() {
  const {scene, camera} = useThree();
  const cache = useRef<{meshes: Mesh[]; at: number}>({meshes: [], at: -1}); const tick = useRef(0); const p = useMemo(() => new Vector3(), []);
  useEffect(() => () => {cache.current.meshes.forEach(m => {if (m.userData.reinoLodHidden) {m.visible = true; m.userData.reinoLodHidden = false;}});}, []);
  useFrame(({clock}) => {
    if (++tick.current % 10) return;
    if (clock.elapsedTime - cache.current.at > 2) {   // robots mount lazily; refresh the candidate list now and then
      const meshes: Mesh[] = [];
      scene.traverse(o => {if (o instanceof Mesh && !Array.isArray(o.material) && ROBOT_TRIM.test(o.material.name) && !o.name.startsWith('ReinoMerged')) meshes.push(o);});
      cache.current = {meshes, at: clock.elapsedTime};
    }
    cache.current.meshes.forEach(m => {
      const far = m.getWorldPosition(p).distanceTo(camera.position) > 16;
      if (far && m.visible) {m.visible = false; m.userData.reinoLodHidden = true;}
      else if (!far && m.userData.reinoLodHidden) {m.visible = true; m.userData.reinoLodHidden = false;}
    });
  });
  return null;
}

/** Warm pools of light at each road mouth plus the trunk glow (night only). */
function ReinoLanternLights() {
  // Each point light is evaluated for every lit pixel: three warm pools (gate road, castle road, plaza back) are enough;
  // the other lanterns glow through their emissive + bloom.
  const spots = useMemo(() => [[0, 30], [0, -21], [16, -4]].map(([x, z]) => {const l = Math.hypot(x, z); return [x / l * 7.6, 2.4, z / l * 7.6] as [number, number, number];}), []);
  return <>
    {spots.map((p, i) => <pointLight key={i} position={p} color="#ffad55" intensity={22} distance={9} decay={2}/>)}
    <pointLight position={[0, 1.6, -3]} color="#ffc677" intensity={10} distance={6} decay={2}/>
  </>;
}

function useReinoScene(scene: Object3D, night: boolean) {
  useEffect(() => {prepareReinoScene(scene, night);}, [scene, night]);
}

/** Praça do Mercado with the tree-house Árvore do Núcleo, plus the land around it. The tree opens the Núcleo. */
export function ReinoMarket() {
  const {scene} = useGLTF(reinoMarketAsset, false, false);
  const {scene: land} = useGLTF(reinoLandAsset, false, false);
  const {scene: vista} = useGLTF(reinoVistaAsset, false, false);
  const {night} = usePhase();
  useReinoScene(scene, night); useReinoScene(land, night); useReinoScene(vista, night);
  reinoCloud.value = night ? 0 : 1;
  const sails = useMemo(() => land.getObjectByName('ReinoLand_WindmillSails'), [land]);
  const foliageRoots = useMemo(() => [scene], [scene]);
  useFrame((_, dt) => {reinoTime.value += dt; if (sails) sails.rotation.z += dt * .45;});
  const three = useThree(st => st.scene);
  useEffect(() => {if (import.meta.env.DEV) Object.assign(window, {__REINO_SCENE__: three});}, [three]);
  return <group>
    <primitive object={vista} dispose={null}/>
    <primitive object={land} dispose={null}/>
    <primitive object={scene} dispose={null}/>
    <ReinoLife night={night}/>
    <ReinoFoliage roots={foliageRoots} night={night}/>
    <ReinoCrops land={land} night={night}/>
    <mesh position={[0, 3.6, 0]} onClick={e => {e.stopPropagation(); if (e.delta > 2) return; markWorldHit(); actions.navigate('nucleus');}}>
      <cylinderGeometry args={[1.6, 1.9, 7, 12]}/>
      <meshBasicMaterial transparent opacity={0} depthWrite={false}/>
    </mesh>
  </group>;
}

/** One room building, exported in world position; clicking it focuses the room like the yard does. */
function ReinoBuilding({template, onSelect}: {template: string; onSelect: (e: ThreeEvent<MouseEvent>) => void}) {
  const {scene} = useGLTF(reinoRoomAssets[template], false, false);
  const {night} = usePhase();
  useReinoScene(scene, night);
  // Animated nodes exported as their own groups (the wizard tower's floating rings and crystals).
  const arcana = useMemo(() => scene.getObjectByName('Reino_tower_TowerArcana'), [scene]);
  useFrame((_, dt) => {if (arcana) arcana.rotation.y += Math.min(dt, .1) * .12;});
  return <primitive object={scene} dispose={null} onClick={onSelect}
    onPointerOver={() => {document.body.style.cursor = 'pointer';}} onPointerOut={() => {document.body.style.cursor = 'auto';}}/>;
}

/** Campus room: the building plus the yard where the room's agents stand. */
export function ReinoRoom({room, children}: {room: Room; children: ReactNode}) {
  const {navigation} = useArcadia();
  const select = (e: ThreeEvent<MouseEvent>) => {e.stopPropagation(); if (e.delta > 2) return; markWorldHit(); if (shouldFocusRoom(navigation, room.id)) actions.focusRoom(room.id);};
  return <>
    {reinoRoomAssets[room.template] && <Suspense fallback={null}><ReinoBuilding template={room.template} onSelect={select}/></Suspense>}
    <group position={room.position} userData={{roomId: room.id}}>
      <mesh position={[0, .3, 0]} onClick={select}>
        <cylinderGeometry args={[2.6, 2.6, .6, 20]}/>
        <meshBasicMaterial transparent opacity={0} depthWrite={false}/>
      </mesh>
      {children}
    </group>
  </>;
}
useGLTF.preload(reinoMarketAsset, false, false);
useGLTF.preload(reinoLandAsset, false, false);
useGLTF.preload(reinoVistaAsset, false, false);
Object.values(reinoRoomAssets).forEach(path => useGLTF.preload(path, false, false));
