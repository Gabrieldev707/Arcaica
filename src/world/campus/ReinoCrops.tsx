import {useEffect, useMemo, useRef} from 'react';
import {BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3} from 'three';
import type {Object3D} from 'three';
import {reinoTime} from './reinoMaterials';

/** Field crops as alpha cards instead of lumps: wheat as crossed cards of stalks with drooping golden ears, greens
 * as low rosettes of veined leaves. Spots come from the land asset (userData.plants, build_campus_reino_land.py),
 * so rows line up with the tilled soil. Two instanced draw calls, swaying with the Reino wind. */

type Plant = [number, number, number, number, number];   // x, y, z, kind (0 wheat, 1 greens), row angle

function wheatTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d')!;
  let seed = 5; const rand = () => {seed = (seed * 16807) % 2147483647; return seed / 2147483647;};
  for (let i = 0; i < 16; i++) {
    const x0 = 14 + rand() * 100, lean = (rand() - .5) * 26, top = 30 + rand() * 40;
    g.strokeStyle = `rgb(${150 + rand() * 40},${140 + rand() * 30},${70 + rand() * 30})`; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x0, 256); g.quadraticCurveTo(x0 + lean * .3, 140, x0 + lean, top + 30); g.stroke();
    // the ear: a drooping chain of grains
    g.fillStyle = `rgb(${215 + rand() * 30},${170 + rand() * 30},${70 + rand() * 25})`;
    for (let k = 0; k < 9; k++) {
      const t = k / 8, ex = x0 + lean + Math.sin(t * 1.2) * 9 * Math.sign(lean || 1), ey = top + 30 - t * 34;
      g.beginPath(); g.ellipse(ex - 3, ey, 2.6, 4.6, -.4, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(ex + 3, ey + 1, 2.6, 4.6, .4, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(240,215,140,.8)'; g.lineWidth = .8;   // awns
    for (let k = 0; k < 5; k++) {const ey = top + 26 - k * 7; g.beginPath(); g.moveTo(x0 + lean, ey); g.lineTo(x0 + lean + (k % 2 ? 9 : -9), ey - 12); g.stroke();}
    // a leaf or two on the stalk
    g.fillStyle = 'rgba(225,215,140,.85)';
    g.beginPath(); g.moveTo(x0 + lean * .2, 200); g.quadraticCurveTo(x0 + 18, 170, x0 + 26, 150); g.quadraticCurveTo(x0 + 10, 185, x0 + lean * .2, 205); g.fill();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

function leafTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 128, 0, 0); grd.addColorStop(0, '#5f8f3a'); grd.addColorStop(1, '#a6cf62');
  g.fillStyle = grd; g.beginPath(); g.moveTo(64, 126); g.bezierCurveTo(6, 96, 10, 24, 64, 4); g.bezierCurveTo(118, 24, 122, 96, 64, 126); g.fill();
  g.strokeStyle = 'rgba(230,245,200,.75)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(64, 124); g.lineTo(64, 12); g.stroke();
  g.lineWidth = 1.2; for (let k = 0; k < 6; k++) {const y = 100 - k * 15; g.beginPath(); g.moveTo(64, y); g.lineTo(30 + k * 2, y - 16); g.moveTo(64, y); g.lineTo(98 - k * 2, y - 16); g.stroke();}
  g.strokeStyle = 'rgba(40,70,30,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 126); g.bezierCurveTo(6, 96, 10, 24, 64, 4); g.bezierCurveTo(118, 24, 122, 96, 64, 126); g.stroke();
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

/** Two crossed vertical cards, base at y = 0. */
function crossedCards(w: number, h: number) {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [];
  for (const a of [0, Math.PI / 2]) {
    const cx = Math.cos(a) * w / 2, cz = Math.sin(a) * w / 2;
    const quad = [[-cx, 0, -cz, 0, 0], [cx, 0, cz, 1, 0], [cx, h, cz, 1, 1], [-cx, 0, -cz, 0, 0], [cx, h, cz, 1, 1], [-cx, h, -cz, 0, 1]];
    for (const [x, y, z, u, v] of quad) {pos.push(x, y, z); uv.push(u, v); nor.push(0, 1, 0);}
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  return g;
}
/** A rosette: n leaves radiating from the centre, tilted up. */
function rosette(n: number, len: number, wid: number, tilt: number) {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + (i % 2) * .3, ca = Math.cos(a), sa = Math.sin(a), px = -sa * wid / 2, pz = ca * wid / 2;
    const tip = [ca * len * Math.cos(tilt), len * Math.sin(tilt), sa * len * Math.cos(tilt)];
    const quad = [[-px, 0, -pz, 0, 0], [px, 0, pz, 1, 0], [tip[0] + px, tip[1], tip[2] + pz, 1, 1], [-px, 0, -pz, 0, 0], [tip[0] + px, tip[1], tip[2] + pz, 1, 1], [tip[0] - px, tip[1], tip[2] - pz, 0, 1]];
    for (const [x, y, z, u, v] of quad) {pos.push(x, y, z); uv.push(u, v); nor.push(0, 1, 0);}
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  return g;
}

function cropMaterial(map: CanvasTexture, sway: number, key: string) {
  const m = new MeshStandardMaterial({map, alphaTest: .5, side: DoubleSide, roughness: .9, envMapIntensity: .3});
  m.onBeforeCompile = shader => {
    shader.uniforms.reinoTime = reinoTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float reinoTime;\nvarying float vCropH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float gust = .55 + .45 * sin(reinoTime * .5 - wp.x * .12 - wp.z * .08); gust *= gust;   // waves running across the field
          float k = uv.y * uv.y; vCropH = uv.y;
          transformed.x += (sin(reinoTime * 1.9 + wp.x * .9 + wp.z * .7) * .35 + gust) * ${sway.toFixed(3)} * k;
          transformed.z += cos(reinoTime * 1.6 + wp.x * .7 + wp.z * 1.1) * ${(sway * .6).toFixed(3)} * k; }`)
      // cards share one up-normal: shade by height instead (darker at the base, sunlit tops)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCropH;')
      // Alpha-tested cards lose coverage in the smaller mip levels (alpha averages below the cut) and vanish at a
      // distance or at a lower render scale, leaving the smooth lobe behind. Restore the coverage per mip level.
      .replace('#include <alphatest_fragment>', `{ vec2 texel = vMapUv * vec2(textureSize(map, 0));
          vec2 dx = dFdx(texel), dy = dFdy(texel);
          float lod = max(0.0, .5 * log2(max(dot(dx, dx), dot(dy, dy))));
          diffuseColor.a *= 1.0 + lod * .28; }
        #include <alphatest_fragment>`)
      // double-sided cards: three flips the normal on back faces (pointing it down = dark wedges); keep it up
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', `
      outgoingLight *= mix(.62, 1.08, vCropH);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `reino-crop-${key}`;
  return m;
}

export function ReinoCrops({land, night}: {land: Object3D; night: boolean}) {
  const wheatRef = useRef<InstancedMesh>(null), greensRef = useRef<InstancedMesh>(null);
  const plants = useMemo(() => {
    let raw: string | undefined; land.traverse(o => {if (!raw && typeof o.userData.plants === 'string') raw = o.userData.plants;});
    try {return raw ? JSON.parse(raw) as Plant[] : [];} catch {return [];}
  }, [land]);
  const wheat = useMemo(() => plants.filter(p => p[3] === 0), [plants]), greens = useMemo(() => plants.filter(p => p[3] === 1), [plants]);
  const PER_WHEAT = 4;
  const assets = useMemo(() => ({
    wheatGeo: crossedCards(.55, .95), greensGeo: rosette(9, .28, .17, .55),
    wheatMat: cropMaterial(wheatTexture(), .07, 'wheat'), greensMat: cropMaterial(leafTexture(), .025, 'greens'),
  }), []);
  useEffect(() => () => {assets.wheatGeo.dispose(); assets.greensGeo.dispose(); assets.wheatMat.map?.dispose(); assets.greensMat.map?.dispose(); assets.wheatMat.dispose(); assets.greensMat.dispose();}, [assets]);
  assets.wheatMat.color.set(night ? '#7c86a3' : '#ffffff'); assets.greensMat.color.set(night ? '#6c7f9a' : '#ffffff');
  useEffect(() => {
    let seed = 9; const rand = () => {seed = (seed * 16807) % 2147483647; return seed / 2147483647;};
    const m = new Matrix4(), q = new Quaternion(), s = new Vector3(), p = new Vector3(), up = new Vector3(0, 1, 0), c = new Color();
    const w = wheatRef.current;
    if (w) {
      let i = 0;
      for (const [x, y, z, , ang] of wheat) for (let k = 0; k < PER_WHEAT; k++) {
        const along = (rand() - .5) * .42, across = (rand() - .5) * .22;
        p.set(x + Math.cos(ang) * along + Math.sin(ang) * across, y - .02, z - Math.sin(ang) * along + Math.cos(ang) * across);
        q.setFromAxisAngle(up, rand() * Math.PI); const h = .8 + rand() * .35; s.set(1, h, 1);
        w.setMatrixAt(i, m.compose(p, q, s)); w.setColorAt(i, c.setHSL(.12 + rand() * .03, .55, .62 + rand() * .12)); i++;
      }
      w.count = i; w.instanceMatrix.needsUpdate = true; if (w.instanceColor) w.instanceColor.needsUpdate = true; w.computeBoundingSphere();
    }
    const g = greensRef.current;
    if (g) {
      greens.forEach(([x, y, z], i) => {
        p.set(x, y - .05, z); q.setFromAxisAngle(up, rand() * Math.PI * 2); const k = .85 + rand() * .45; s.set(k, k * (.9 + rand() * .3), k);
        g.setMatrixAt(i, m.compose(p, q, s)); g.setColorAt(i, c.setHSL(.24 + rand() * .06, .45, .58 + rand() * .1));
      });
      g.count = greens.length; g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true; g.computeBoundingSphere();
    }
  }, [wheat, greens]);
  if (!plants.length) return null;
  return <>
    <instancedMesh ref={wheatRef} args={[assets.wheatGeo, assets.wheatMat, Math.max(1, wheat.length * PER_WHEAT)]} receiveShadow raycast={() => null}/>
    <instancedMesh ref={greensRef} args={[assets.greensGeo, assets.greensMat, Math.max(1, greens.length)]} receiveShadow raycast={() => null}/>
  </>;
}
