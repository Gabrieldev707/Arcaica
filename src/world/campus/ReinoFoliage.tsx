import {useEffect, useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {CanvasTexture, Color, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3} from 'three';
import type {BufferAttribute, Object3D} from 'three';
import {reinoTime} from './reinoMaterials';

/** Leafy crowns for the Reino trees. The exported crowns are smooth lobes (good for shading and shadows, but they
 * read as balls); this scatters camera-facing leaf-cluster cards over their surface: alpha-cut, tinted by the
 * crown's own colour, lit with the crown's outward normal (so the crown still shades as one volume) and swaying
 * in the wind. One instanced draw call. Cards receive shadows; the lobes underneath keep casting them. */

const MAX_CARDS = 40000, DENSITY = 1.6;   // cards per m² of crown surface

let leafTex: CanvasTexture | undefined;
function leafClusterTexture() {
  if (leafTex) return leafTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
  let seed = 3; const rand = () => {seed = (seed * 16807) % 2147483647; return seed / 2147483647;};
  // ~55 pointed leaves fanning out from the middle, lighter towards the top: a small sprig seen from outside.
  for (let i = 0; i < 55; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 92, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * .9;
    const len = 26 + rand() * 18, wid = len * (.38 + rand() * .12), rot = a + (rand() - .5) * 1.2;
    const shade = 105 + Math.floor((1 - (y / 256)) * 110 + rand() * 40);
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = `rgb(${shade},${shade},${shade})`;
    g.beginPath(); g.moveTo(-len / 2, 0); g.quadraticCurveTo(0, -wid, len / 2, 0); g.quadraticCurveTo(0, wid, -len / 2, 0); g.fill();
    g.strokeStyle = `rgba(0,0,0,.18)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke();
    g.restore();
  }
  leafTex = new CanvasTexture(c); leafTex.colorSpace = SRGBColorSpace; leafTex.anisotropy = 4;
  return leafTex;
}

type Cards = {matrices: Matrix4[]; colours: Color[]; normals: Float32Array; phase: Float32Array};

/** Area-weighted samples over every merged leaf mesh under the given roots. */
function scatter(roots: Object3D[]): Cards {
  const tris: {m: Mesh; t: number; area: number}[] = []; let total = 0;
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), ab = new Vector3(), ac = new Vector3();
  for (const root of roots) root.traverse(o => {
    if (!(o instanceof Mesh) || !/ReinoMerged_leaf/.test(String((o.material as MeshStandardMaterial).name))) return;
    o.updateMatrixWorld(true);
    const pos = o.geometry.getAttribute('position') as BufferAttribute, index = o.geometry.index; if (!index) return;
    for (let t = 0; t < index.count; t += 3) {
      a.fromBufferAttribute(pos, index.getX(t)).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(pos, index.getX(t + 1)).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(pos, index.getX(t + 2)).applyMatrix4(o.matrixWorld);
      const rad = Math.hypot(a.x, a.z); if (rad > 90) continue;     // village + the foothill woods of the vista
      const col = o.geometry.getAttribute('color') as BufferAttribute | undefined;
      if (col) {const ia = index.getX(t); if (col.getZ(ia) / Math.max(1e-4, col.getY(ia)) > .25) continue;}   // conifers keep their needle skirts
      const area = ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() / 2 * (rad > 55 ? .5 : 1);   // sparser far away
      tris.push({m: o, t, area}); total += area;
    }
  });
  const count = Math.min(MAX_CARDS, Math.floor(total * DENSITY));
  const out: Cards = {matrices: [], colours: [], normals: new Float32Array(count * 3), phase: new Float32Array(count)};
  let seed = 11; const rand = () => {seed = (seed * 16807) % 2147483647; return seed / 2147483647;};
  // cumulative areas for weighted picks
  const cum = new Float64Array(tris.length); let acc = 0; tris.forEach((x, i) => {acc += x.area; cum[i] = acc;});
  const n = new Vector3(), p = new Vector3(), na = new Vector3(), nb = new Vector3(), nc = new Vector3();
  for (let k = 0; k < count; k++) {
    const r = rand() * acc; let lo = 0, hi = cum.length - 1; while (lo < hi) {const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid;}
    const {m, t} = tris[lo], g = m.geometry, pos = g.getAttribute('position') as BufferAttribute, nor = g.getAttribute('normal') as BufferAttribute, col = g.getAttribute('color') as BufferAttribute | undefined, idx = g.index!;
    let u = rand(), v = rand(); if (u + v > 1) {u = 1 - u; v = 1 - v;}
    const ia = idx.getX(t), ib = idx.getX(t + 1), ic = idx.getX(t + 2);
    a.fromBufferAttribute(pos, ia); b.fromBufferAttribute(pos, ib); c.fromBufferAttribute(pos, ic);
    p.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v).applyMatrix4(m.matrixWorld);
    na.fromBufferAttribute(nor, ia); nb.fromBufferAttribute(nor, ib); nc.fromBufferAttribute(nor, ic);
    n.copy(na).multiplyScalar(1 - u - v).addScaledVector(nb, u).addScaledVector(nc, v).transformDirection(m.matrixWorld);
    const lift = rand(); p.addScaledVector(n, .2 + lift * lift * .6);    // most sit on the lobe, some stand well out: a ragged, leafy outline
    const s = 1.15 + rand() * 1.0 + lift * .4;
    out.matrices.push(new Matrix4().makeScale(s, s, s).setPosition(p));
    const tint = col ? new Color(col.getX(ia), col.getY(ia), col.getZ(ia)) : new Color('#5c9a3a');
    tint.multiplyScalar(.9 + rand() * .25);
    out.colours.push(tint);
    out.normals.set([n.x, n.y, n.z], k * 3); out.phase[k] = rand() * 6.283;
  }
  return out;
}

export function ReinoFoliage({roots, night}: {roots: Object3D[]; night: boolean}) {
  const ref = useRef<InstancedMesh>(null); const done = useRef(false); const wait = useRef(0);
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({map: leafClusterTexture(), alphaTest: .45, roughness: .85, envMapIntensity: .35});
    m.onBeforeCompile = shader => {
      shader.uniforms.reinoTime = reinoTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float reinoTime;\nattribute vec3 aLeafNormal;\nattribute float aPhase;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = aLeafNormal;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(1.0, 0.0, 0.0);\n#endif')
        .replace('#include <begin_vertex>', `
          // Face the camera: the card's local x/y become the camera's right/up (instanceMatrix carries no rotation).
          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float c = cos(aPhase), s = sin(aPhase);
          vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
          vec3 transformed = camRight * q.x + camUp * q.y;
          vec4 wc = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float gust = .55 + .45 * sin(reinoTime * .45 + wc.x * .035 + wc.z * .025);
          float sway = sin(reinoTime * 1.6 + aPhase + wc.x * .3) * .06 * (.6 + gust) * (.5 + position.y);
          transformed += camRight * sway + vec3(0.0, sin(reinoTime * 2.3 + aPhase) * .015, 0.0);`);
      // Same foliage finish as the lobes: darker underneath, a soft rim of light.
      shader.fragmentShader = shader.fragmentShader
      // Alpha-tested cards lose coverage in the smaller mip levels (alpha averages below the cut) and vanish at a
      // distance or at a lower render scale, leaving the smooth lobe behind. Restore the coverage per mip level.
      .replace('#include <alphatest_fragment>', `{ vec2 texel = vMapUv * vec2(textureSize(map, 0));
          vec2 dx = dFdx(texel), dy = dFdy(texel);
          float lod = max(0.0, .5 * log2(max(dot(dx, dx), dot(dy, dy))));
          diffuseColor.a *= 1.0 + lod * .28; }
        #include <alphatest_fragment>`)
      .replace('#include <opaque_fragment>', `
        { vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float top = dot(normal, up) * .5 + .5;
          outgoingLight *= mix(.62, 1.1, top);
          float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5);
          outgoingLight += diffuseColor.rgb * rim * .25 * (.35 + top); }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'reino-leaf-cards';
    return m;
  }, []);
  const geometry = useMemo(() => new PlaneGeometry(1, 1), []);
  useEffect(() => () => {geometry.dispose(); material.dispose();}, [geometry, material]);
  material.color.set(night ? '#6d7f99' : '#ffffff');
  useFrame((_, dt) => {
    if (done.current) return;
    if (ref.current && wait.current === 0) ref.current.count = 0;
    if ((wait.current += dt) < 1) return;   // wait for the Reino scenes to be merged
    const mesh = ref.current; if (!mesh || !roots.length || !roots.every(r => r.userData.reinoMerged)) return;
    done.current = true;
    const cards = scatter(roots);
    const count = cards.matrices.length;
    cards.matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    cards.colours.forEach((c, i) => mesh.setColorAt(i, c));
    geometry.setAttribute('aLeafNormal', new InstancedBufferAttribute(cards.normals, 3));
    geometry.setAttribute('aPhase', new InstancedBufferAttribute(cards.phase, 1));
    mesh.count = count; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (import.meta.env.DEV) Object.assign(window, {__REINO_LEAF_CARDS__: count});
  });
  return <instancedMesh ref={ref} name="ReinoLeafCards" args={[geometry, material, MAX_CARDS]} raycast={() => null} frustumCulled={false}/>;
}
