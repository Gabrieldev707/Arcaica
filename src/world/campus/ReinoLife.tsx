import {useEffect, useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, InstancedMesh, MeshStandardMaterial, Object3D, PlaneGeometry, ShaderMaterial} from 'three';
import type {PointLight, Points} from 'three';
import {reinoSlots} from './reinoLayout';

/** Ambient life for the Reino: purely visual, cheap (one draw call per effect), no Core state. */
export function ReinoLife({night}: {night: boolean}) {
  return <>
    {!night && <Butterflies/>}
    {night && <Fireflies/>}
    <FallingLeaves/>
    <Smoke at={forgeChimney()} night={night}/>
    <ForgeLife night={night}/>
    <Smoke at={[-31.97, 4.1, 12.75]} night={night} scale={.7}/>
  </>;
}

/** Mirrors `frame()` in campus_reino_kit.py: a point in a room's yard frame -> three.js world. */
function framePoint(template: string, lx: number, ly: number, h: number): [number, number, number] {
  const [sx, , sz] = reinoSlots[template]; const bx = sx, by = -sz;              // Blender (x, y)
  const l = Math.hypot(bx, by), ux = bx / l, uy = by / l, t = Math.atan2(uy, ux) - Math.PI / 2;
  const wx = bx + lx * Math.cos(t) - ly * Math.sin(t), wy = by + lx * Math.sin(t) + ly * Math.cos(t);
  return [wx, h, -wy];
}
// Forge (build_campus_reino_rooms.py forge()): chimney mouth at local (-1.5, 6.65), 7.45 m; hearth coals at
// (-1.5, 6.35), 1.1 m; anvil face at (-.7, 2.05), .95 m.
const forgeChimney = () => framePoint('WORKSHOP', -1.5, 6.65, 7.6);
const forgeHearth = () => framePoint('WORKSHOP', -1.5, 5.9, 1.5);
const forgeAnvil = () => framePoint('WORKSHOP', -.7, 2.05, .97);

const dummy = new Object3D();

function Butterflies() {
  const count = 14;
  const flies = useMemo(() => Array.from({length: count}, (_, i) => {
    const a = i / count * Math.PI * 2 + .4, r = 6.5 + (i % 4) * 2.2;
    return {x: Math.cos(a) * r, z: Math.sin(a) * r, h: .9 + (i % 3) * .5, phase: i * 1.7, colour: ['#ffd23f', '#ffffff', '#ef6f9a', '#6fe3ff', '#f08a24'][i % 5]};
  }), []);
  const left = useRef<InstancedMesh>(null), right = useRef<InstancedMesh>(null);
  const wing = useMemo(() => new PlaneGeometry(.16, .12).translate(.08, 0, 0), []);
  const mat = useMemo(() => new MeshStandardMaterial({side: DoubleSide, roughness: .6, emissive: '#ffffff', emissiveIntensity: .08}), []);
  useEffect(() => () => {wing.dispose(); mat.dispose();}, [wing, mat]);
  useFrame(({clock}) => {
    const t = clock.elapsedTime;
    flies.forEach((b, i) => {
      const p = t * .35 + b.phase;
      const x = b.x + Math.sin(p * 1.3) * 1.4 + Math.sin(p * 3.1) * .3, z = b.z + Math.cos(p * 1.1) * 1.4, y = b.h + Math.sin(p * 2.3) * .35;
      const yaw = Math.atan2(Math.cos(p * 1.3) * 1.3, -Math.sin(p * 1.1) * 1.1), f = Math.sin(t * 18 + i) * 1.1;
      for (const [ref, side] of [[left, 1], [right, -1]] as const) {
        dummy.position.set(x, y, z); dummy.rotation.set(0, yaw, 0); dummy.rotateX(-Math.PI / 2); dummy.rotateY(side * f); if (side < 0) dummy.rotateZ(Math.PI);
        dummy.updateMatrix(); ref.current?.setMatrixAt(i, dummy.matrix);
      }
    });
    [left, right].forEach(r => {if (r.current) r.current.instanceMatrix.needsUpdate = true;});
  });
  const colours = useMemo(() => flies.map(f => new Color(f.colour)), [flies]);
  const tint = (mesh: InstancedMesh | null) => {if (mesh && !mesh.instanceColor) colours.forEach((c, i) => mesh.setColorAt(i, c));};
  return <>
    <instancedMesh ref={m => {left.current = m; tint(m);}} args={[wing, mat, count]} frustumCulled={false}/>
    <instancedMesh ref={m => {right.current = m; tint(m);}} args={[wing, mat, count]} frustumCulled={false}/>
  </>;
}

/** Soft additive points with per-point size/alpha (fireflies, smoke). */
const pointVertex = 'attribute float aSize; attribute float aAlpha; varying float vAlpha; void main(){ vAlpha = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * 320.0 / -mv.z; gl_Position = projectionMatrix * mv; }';
const pointFragment = 'uniform vec3 colour; varying float vAlpha; void main(){ vec2 p = gl_PointCoord - .5; float d = length(p); float a = smoothstep(.5, .0, d); gl_FragColor = vec4(colour, a * vAlpha); }';

function usePoints(count: number) {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aSize', new BufferAttribute(new Float32Array(count), 1));
    g.setAttribute('aAlpha', new BufferAttribute(new Float32Array(count), 1));
    return g;
  }, [count]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

function Fireflies() {
  const count = 70; const geometry = usePoints(count); const ref = useRef<Points>(null);
  const seeds = useMemo(() => Array.from({length: count}, (_, i) => {
    const a = (i * 2.399) % (Math.PI * 2), r = 9 + ((i * 37) % 23);
    return {x: Math.cos(a) * r, z: Math.sin(a) * r - 4, y: .4 + (i % 5) * .25, p: i * .77};
  }), []);
  const material = useMemo(() => new ShaderMaterial({uniforms: {colour: {value: new Color('#d8ff7a')}}, vertexShader: pointVertex, fragmentShader: pointFragment, transparent: true, depthWrite: false, blending: AdditiveBlending}), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({clock}) => {
    const t = clock.elapsedTime, pos = geometry.attributes.position.array as Float32Array, size = geometry.attributes.aSize.array as Float32Array, alpha = geometry.attributes.aAlpha.array as Float32Array;
    seeds.forEach((s, i) => {
      pos[i * 3] = s.x + Math.sin(t * .3 + s.p) * 1.2; pos[i * 3 + 1] = s.y + Math.sin(t * .8 + s.p * 2) * .35; pos[i * 3 + 2] = s.z + Math.cos(t * .25 + s.p) * 1.2;
      const blink = Math.max(0, Math.sin(t * 1.6 + s.p * 3)); size[i] = .35; alpha[i] = blink * blink;
    });
    geometry.attributes.position.needsUpdate = true; geometry.attributes.aAlpha.needsUpdate = true; geometry.attributes.aSize.needsUpdate = true;
  });
  return <points ref={ref} geometry={geometry} material={material} frustumCulled={false}/>;
}

/** The smith's hammer: every ~1.6 s a burst of sparks leaps off the anvil and falls, plus the hearth's
 * flickering glow lighting the smithy from inside. */
function ForgeLife({night}: {night: boolean}) {
  const count = 36; const geometry = usePoints(count);
  const material = useMemo(() => new ShaderMaterial({uniforms: {colour: {value: new Color('#ffb347')}}, vertexShader: pointVertex, fragmentShader: pointFragment, transparent: true, depthWrite: false, blending: AdditiveBlending}), []);
  const anvil = useMemo(forgeAnvil, []), hearth = useMemo(forgeHearth, []);
  const seeds = useMemo(() => Array.from({length: count}, (_, i) => ({a: i * 2.39, v: 1.4 + (i * 37 % 10) / 10 * 1.6, up: 1.6 + (i * 53 % 10) / 10 * 1.4})), []);
  const light = useRef<PointLight>(null);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({clock}) => {
    const t = clock.elapsedTime, pos = geometry.attributes.position.array as Float32Array, size = geometry.attributes.aSize.array as Float32Array, alpha = geometry.attributes.aAlpha.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const strike = Math.floor(t / 1.6 + (i % 3) * .02), age = t - strike * 1.6 - (i % 3) * .05, sd = seeds[i];
      const a = sd.a + strike * 1.7, u = Math.max(0, age);
      pos[i * 3] = anvil[0] + Math.cos(a) * sd.v * u * .55; pos[i * 3 + 1] = anvil[1] + sd.up * u - 4.9 * u * u; pos[i * 3 + 2] = anvil[2] + Math.sin(a) * sd.v * u * .55;
      const live = age > 0 && age < .7 && pos[i * 3 + 1] > .05;
      size[i] = live ? .16 : 0; alpha[i] = live ? (1 - age / .7) : 0;
    }
    geometry.attributes.position.needsUpdate = true; geometry.attributes.aAlpha.needsUpdate = true; geometry.attributes.aSize.needsUpdate = true;
    if (light.current) light.current.intensity = (night ? 16 : 7) * (.82 + .12 * Math.sin(t * 9.1) + .08 * Math.sin(t * 23.7));
  });
  return <>
    <points geometry={geometry} material={material} frustumCulled={false} renderOrder={3}/>
    <pointLight ref={light} position={hearth} color="#ff8a3a" distance={8} decay={2}/>
  </>;
}

function Smoke({at, night, scale = 1}: {at: [number, number, number]; night: boolean; scale?: number}) {
  const count = 26; const geometry = usePoints(count);
  const material = useMemo(() => new ShaderMaterial({uniforms: {colour: {value: new Color()}}, vertexShader: pointVertex, fragmentShader: pointFragment, transparent: true, depthWrite: false}), []);
  material.uniforms.colour.value.set(night ? '#4a5266' : '#d9d4cc');
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({clock}) => {
    const t = clock.elapsedTime, pos = geometry.attributes.position.array as Float32Array, size = geometry.attributes.aSize.array as Float32Array, alpha = geometry.attributes.aAlpha.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const life = ((t * .16 + i / count) % 1);            // 0 -> 1 over ~6 s, staggered
      const drift = life * life * 2.6;
      pos[i * 3] = at[0] + drift * .9 + Math.sin(t * .6 + i) * .15 * life; pos[i * 3 + 1] = at[1] + life * 4.5 * scale; pos[i * 3 + 2] = at[2] + drift * .4;
      size[i] = (1.1 + life * 5.2) * scale; alpha[i] = Math.sin(life * Math.PI) * .6;
    }
    geometry.attributes.position.needsUpdate = true; geometry.attributes.aAlpha.needsUpdate = true; geometry.attributes.aSize.needsUpdate = true;
  });
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={2}/>;
}

let leafTexture: CanvasTexture | undefined;
function FallingLeaves() {
  const count = 18; const ref = useRef<InstancedMesh>(null);
  const leaves = useMemo(() => Array.from({length: count}, (_, i) => ({a: i * 2.4, r: 1.5 + (i % 5) * .5, speed: .055 + (i % 4) * .015, spin: 1 + (i % 3)})), []);
  const geo = useMemo(() => new PlaneGeometry(.16, .1), []);
  const mat = useMemo(() => {
    if (!leafTexture) {const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(16, 16, 15, 8, 0, 0, Math.PI * 2); g.fill(); leafTexture = new CanvasTexture(c);}
    return new MeshStandardMaterial({color: '#86bf4f', alphaMap: leafTexture, transparent: true, alphaTest: .4, side: DoubleSide, roughness: .8});
  }, []);
  useEffect(() => () => {geo.dispose(); mat.dispose();}, [geo, mat]);
  useFrame(({clock}) => {
    const t = clock.elapsedTime;
    leaves.forEach((l, i) => {
      const life = (t * l.speed + i / count) % 1, y = 9.6 - life * 9.4, a = l.a + life * 4, r = l.r + life * 2.6;
      dummy.position.set(Math.cos(a) * r, Math.max(.08, y), Math.sin(a) * r);
      dummy.rotation.set(t * l.spin + i, t * .7 * l.spin, Math.sin(t * 2 + i) * .8); dummy.scale.setScalar(life > .97 ? 0 : 1); dummy.updateMatrix();
      ref.current?.setMatrixAt(i, dummy.matrix);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, count]} frustumCulled={false}/>;
}
