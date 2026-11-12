import {useEffect, useMemo, useRef} from 'react';
import {Box3,Raycaster, Vector3} from 'three';
import {secondaryObstacles} from '../nature/natureLayout';
import type {Object3D} from 'three';
import {useFrame, useThree} from '@react-three/fiber';
import type {OrbitControls as OrbitControlsImpl} from 'three-stdlib';
import {reinoGround} from './ReinoActors';

/** Keeps the Campus camera inside the world: never under the ground, the hill or the bridge (1 m clearance), never
 * out into the foothills (horizontal radius 46 m), and its orbit target on the village (radius 38 m, 0.3-6 m high).
 * Runs every frame and right after each OrbitControls change, so neither damping nor panning can sneak past it. */
const CLEAR = 1.0, CAMERA_R = 46, TARGET_R = 38;

export function ReinoCameraGuard() {
  const camera = useThree(s => s.camera), scene = useThree(s => s.scene);
  const ray = useMemo(() => new Raycaster(), []), dir = useMemo(() => new Vector3(), []), last = useMemo(() => new Vector3(1e9, 0, 0), []);
  const solids = useRef<{list: Object3D[]; at: number}>({list: [], at: -1}); const frame = useRef(0);
  const controls = useThree(s => s.controls) as unknown as OrbitControlsImpl | null;
  const vegetation=useMemo(()=>secondaryObstacles().map(p=>new Box3(new Vector3(...p.crown.min),new Vector3(...p.crown.max))),[]);
  const canopyHit=useMemo(()=>new Vector3(),[]);
  const guard = () => {
    const p = camera.position, r = Math.hypot(p.x, p.z);
    if (r > CAMERA_R) {p.x *= CAMERA_R / r; p.z *= CAMERA_R / r;}
    // Towards the forest ring the floor rises above the tree crowns, so a wide low orbit never ends inside a tree.
    const edge = Math.max(0, Math.min(1, (Math.hypot(p.x, p.z) - 32) / 12));
    const floor = reinoGround(p.x, p.z) + CLEAR + edge * edge * 8;
    if (p.y < floor) p.y = floor;
    const t = controls?.target;
    if (t) {
      const tr = Math.hypot(t.x, t.z);
      if (tr > TARGET_R) {t.x *= TARGET_R / tr; t.z *= TARGET_R / tr;}
      t.y = Math.min(6, Math.max(reinoGround(t.x, t.z) + .3, t.y));
    }
  };
  useEffect(() => {
    if (!controls) return;
    controls.addEventListener('change', guard);
    return () => controls.removeEventListener('change', guard);
  });
  /** Spring arm: buildings and the tree-house between the orbit target and the camera pull the camera in front of
   * them. Ray-tested every other frame, only when the camera moved and is low enough to be among the buildings. */
  const springArm = (time: number) => {
    const t = controls?.target; if (!t || camera.position.y > 16 || camera.position.distanceToSquared(last) < 1e-4) return;
    if (time - solids.current.at > 3) {
      const list: Object3D[] = []; scene.traverse(o => {if (/^(Reino_(castle|tower|forge|arena|guild)|ReinoMarket)$/.test(o.name)) list.push(o);});
      solids.current = {list, at: time};
    }
    dir.subVectors(camera.position, t); const distance = dir.length(); if (distance < .5) return; dir.divideScalar(distance);
    ray.set(t, dir); ray.far = distance; ray.near = .2;
    const hit = ray.intersectObjects(solids.current.list, true).find(h => h.object.visible && !/Glow|Arcane|Crystal|Flag|Cloth/.test(String((h.object as {material?: {name?: string}}).material?.name ?? '')));
    let nearest=hit?.distance??distance;
    for(const bounds of vegetation){const point=ray.ray.intersectBox(bounds,canopyHit);if(point){const d=point.distanceTo(t);if(d>.2&&d<nearest)nearest=d;}}
    if(nearest<distance)camera.position.copy(t).addScaledVector(dir,Math.max(.6,nearest-.45));
    last.copy(camera.position);
  };
  useFrame(({clock}) => {guard(); if (++frame.current % 2 === 0) springArm(clock.elapsedTime);});
  return null;
}
