import {BufferAttribute, BufferGeometry, Color, Data3DTexture, LinearFilter, Mesh, MeshStandardMaterial, RedFormat, RepeatWrapping, UnsignedByteType} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Object3D} from 'three';

/** Shared clock for every animated Reino shader (wind, water). Advanced by ReinoMarket. */
export const reinoTime = {value: 0};
/** 1 by day, 0 at night: strength of the drifting cloud shadows. */
export const reinoCloud = {value: 1};
/** 1 = full surface detail (bump + cloud shadows); the quality governor drops it to 0 on its lowest steps. */
export const reinoDetail = {value: 1};

/** Tileable 3-octave value-noise fbm baked once into a 64³ texture (8 world units per tile at frequency 1).
 * One texture fetch replaces ~24 hash evaluations per sample, which dominated the Reino's per-pixel cost. */
let noiseTexture: Data3DTexture | undefined;
export function reinoNoiseTexture() {
  if (noiseTexture) return noiseTexture;
  const N = 64, data = new Uint8Array(N * N * N);
  const lattice = (period: number, seed: number) => {const t = new Float32Array(period ** 3); let x = seed * 2654435761 >>> 0; for (let i = 0; i < t.length; i++) {x ^= x << 13; x ^= x >>> 17; x ^= x << 5; t[i] = (x >>> 0) / 4294967296;} return t;};
  // Two octaves only: a third at 32 cycles per 64 texels sits at the sampling limit and reads as pixel grain up close.
  const octaves = [[8, .64, lattice(8, 1)], [16, .36, lattice(16, 2)]] as const;
  const smooth = (f: number) => f * f * (3 - 2 * f);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (const [period, weight, t] of octaves) {
      const fx = x / N * period, fy = y / N * period, fz = z / N * period;
      const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz), ux = smooth(fx - ix), uy = smooth(fy - iy), uz = smooth(fz - iz);
      const at = (a: number, b: number, c: number) => t[((a % period) * period + (b % period)) * period + (c % period)];
      const x0 = at(ix, iy, iz) + (at(ix + 1, iy, iz) - at(ix, iy, iz)) * ux, x1 = at(ix, iy + 1, iz) + (at(ix + 1, iy + 1, iz) - at(ix, iy + 1, iz)) * ux;
      const x2 = at(ix, iy, iz + 1) + (at(ix + 1, iy, iz + 1) - at(ix, iy, iz + 1)) * ux, x3 = at(ix, iy + 1, iz + 1) + (at(ix + 1, iy + 1, iz + 1) - at(ix, iy + 1, iz + 1)) * ux;
      const y0 = x0 + (x1 - x0) * uy, y1 = x2 + (x3 - x2) * uy;
      v += weight * (y0 + (y1 - y0) * uz);
    }
    data[(z * N + y) * N + x] = Math.round(v * 255);
  }
  noiseTexture = new Data3DTexture(data, N, N, N);
  noiseTexture.format = RedFormat; noiseTexture.type = UnsignedByteType;
  noiseTexture.minFilter = noiseTexture.magFilter = LinearFilter; noiseTexture.wrapS = noiseTexture.wrapT = noiseTexture.wrapR = RepeatWrapping;
  noiseTexture.unpackAlignment = 1; noiseTexture.needsUpdate = true;
  return noiseTexture;
}

type Kind = 'stone' | 'wood' | 'bark' | 'roof' | 'plaster' | 'grass' | 'leaf' | 'crop' | 'cloth' | 'flag' | 'earth' | 'water' | 'plain';
/** wind: sway amplitude; windBase/windSpan: world height where sway starts and reaches full strength. */
type Detail = {amp: number; scale: number; bump: number; bumpScale: number; stretch: [number, number, number]; wind: number; windBase?: number; windSpan?: number; flutter?: boolean};

const DETAIL: Record<Kind, Detail> = {
  stone: {amp: .22, scale: 2.6, bump: .55, bumpScale: 7, stretch: [1, 1, 1], wind: 0},
  wood: {amp: .09, scale: 1.1, bump: .1, bumpScale: 6, stretch: [1, 3, 1], wind: 0},
  bark: {amp: .28, scale: 2.2, bump: .9, bumpScale: 5, stretch: [4, .6, 4], wind: 0},
  roof: {amp: .16, scale: 2.0, bump: .3, bumpScale: 8, stretch: [1, 1, 1], wind: 0},
  plaster: {amp: .1, scale: 1.2, bump: .12, bumpScale: 6, stretch: [1, 1, 1], wind: 0},
  grass: {amp: .38, scale: .22, bump: 0, bumpScale: 1, stretch: [1, 1, 1], wind: 0},
  leaf: {amp: .22, scale: .7, bump: 0, bumpScale: 1, stretch: [1, 1, 1], wind: .1, windBase: .8, windSpan: 5},
  crop: {amp: .2, scale: 1.5, bump: 0, bumpScale: 1, stretch: [1, 1, 1], wind: .16, windBase: 0, windSpan: .9},
  cloth: {amp: .04, scale: 4, bump: .03, bumpScale: 14, stretch: [1, 1, 1], wind: .06, windBase: 0, windSpan: .01, flutter: true},
  flag: {amp: .04, scale: 4, bump: 0, bumpScale: 1, stretch: [1, 1, 1], wind: 0},
  earth: {amp: .3, scale: 2.5, bump: .4, bumpScale: 6, stretch: [1, 1, 1], wind: 0},
  water: {amp: .05, scale: .3, bump: .5, bumpScale: 1.6, stretch: [1, 1, 1], wind: 0},
  plain: {amp: 0, scale: 1, bump: 0, bumpScale: 1, stretch: [1, 1, 1], wind: 0},
};

export function reinoKind(name: string): Kind {
  const n = name.replace(/^Reino/, '');
  if (/^Water/.test(n)) return 'water';
  if (/^(Stone|WallStone|WallCap|CastleStone|GreyStone|Grout)/.test(n)) return 'stone';
  if (/^Bark/.test(n)) return 'bark';
  if (/^(Wood|Hay|Straw)/.test(n)) return 'wood';
  if (/^(Roof|Thatch)/.test(n)) return 'roof';
  if (/^Plaster/.test(n)) return 'plaster';
  if (/^(Grass|Vista)/.test(n)) return 'grass';
  if (/^(Crop|Reed|Wheat)/.test(n)) return 'crop';
  if (/^Leaf/.test(n)) return 'leaf';
  if (/^Flag/.test(n)) return 'flag';
  if (/^Cloth/.test(n)) return 'cloth';
  if (/^(Soil|Tilled|Mud|Sand)/.test(n)) return 'earth';
  return 'plain';
}

const NOISE = /* glsl */`
uniform sampler3D reinoNoise;
uniform float reinoDetail;
// Smoothstep-remapped lookup (iq): same single fetch, but C1-continuous, so derivative bump has no voxel steps.
float reinoFbm(vec3 p){vec3 q = p * 8.0 + .5, i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return texture(reinoNoise, (i + f - .5) / 64.0).r;}
`;

/** World-space procedural detail (no UVs needed): colour breakup + bump, foliage wind, animated water. */
function patch(m: MeshStandardMaterial, kind: Kind, closeUp = 1) {
  // closeUp < 1 enlarges the procedural detail for surfaces seen from a metre away (the Ateliê interior).
  const base = DETAIL[kind], d = closeUp === 1 ? base : {...base, scale: base.scale * closeUp, bumpScale: base.bumpScale * closeUp, amp: base.amp * .8};
  if (kind === 'water') {m.roughness = .06; m.metalness = .05; m.envMapIntensity = 1.5;}
  else m.envMapIntensity = kind === 'leaf' || kind === 'grass' ? .35 : .55;
  // Glowing materials keep their exact colour; everything else at least receives the cloud shadows.
  if (kind === 'plain' && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0) return;
  m.onBeforeCompile = shader => {
    shader.uniforms.reinoTime = reinoTime; shader.uniforms.reinoCloud = reinoCloud;
    shader.uniforms.reinoNoise = {value: reinoNoiseTexture()}; shader.uniforms.reinoDetail = reinoDetail;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float reinoTime;\nvarying vec3 vReinoWorld;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${d.wind > 0 ? `{ vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
          float k = clamp((wp.y - ${(d.windBase ?? 0).toFixed(2)}) / ${(d.windSpan ?? 1).toFixed(2)}, 0.0, 1.0);
          float gust = .55 + .45 * sin(reinoTime * .45 + wp.x * .035 + wp.z * .025); gust *= gust;
          ${d.flutter
            ? `float w = sin(reinoTime * 3.4 + wp.x * 2.3 + wp.y * 2.0 + wp.z * 2.1);
               transformed.x += w * ${d.wind.toFixed(3)} * (.5 + gust); transformed.z += w * ${(d.wind * .6).toFixed(3)} * (.5 + gust);`
            : `transformed.x += (sin(reinoTime * 1.3 + wp.x * .45 + wp.z * .3) + gust * .8) * ${d.wind.toFixed(3)} * k;
               transformed.z += cos(reinoTime * 1.05 + wp.x * .3 + wp.z * .5) * ${d.wind.toFixed(3)} * k * (.6 + gust);`} }` : ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvReinoWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    // Flags: uv.x is the distance from the pole. A travelling wave grows towards the fly end; the hoist stays put.
    if (kind === 'flag') shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFlagFold;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 wp0 = (modelMatrix * vec4(position, 1.0)).xyz; float u = uv.x;
          float gust = .6 + .4 * sin(reinoTime * .5 + wp0.x * .05 + wp0.z * .04);
          float ph = reinoTime * 5.2 - u * 7.5 + uv.y * 1.3 + (wp0.x + wp0.z) * .35;
          float wave = (sin(ph) * .16 + sin(ph * 1.9 + 1.3) * .05 + sin(ph * 3.7 + uv.y * 4.0) * .02) * u * (.55 + gust);
          transformed += normalize(objectNormal) * wave; vFlagFold = cos(ph) * u; }`);
    const s = `vec3(${d.stretch.map(v => v.toFixed(2)).join(',')})`;
    const flow = kind === 'water' ? ' + vec3(reinoTime * .35, 0.0, reinoTime * .22)' : '';
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float reinoTime;\nuniform float reinoCloud;\nvarying vec3 vReinoWorld;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float n = reinoFbm(vReinoWorld * ${s} * ${d.scale.toFixed(2)});
          diffuseColor.rgb *= 1.0 + ${d.amp.toFixed(3)} * (n - .5) * 2.0;
          ${kind === 'grass' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.08, .78), smoothstep(.55, .8, reinoFbm(vReinoWorld * .06 + 11.0)));' : ''}
          ${kind === 'water' ? '' : `if (reinoCloud * reinoDetail > .01) { float cloud = reinoFbm(vec3(vReinoWorld.x * .022 + reinoTime * .018, 3.0, vReinoWorld.z * .022 + reinoTime * .011));
          diffuseColor.rgb *= 1.0 - reinoCloud * .24 * smoothstep(.52, .7, cloud); }`} }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${d.bump > 0 ? `if (reinoDetail > .5) { float h = reinoFbm(vReinoWorld * ${s} * ${d.bumpScale.toFixed(2)}${flow});
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
          normal = normalize(abs(det) * normal - ${(d.bump * .25).toFixed(4)} * grad); }` : ''}`);
    if (kind === 'flag') shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFlagFold;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.rgb *= .86 + .2 * vFlagFold;');
    if (kind === 'water') {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRiverUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRiverUv = uv;');
      shader.uniforms.riverBank = {value: m.name === 'ReinoWater' ? 1 : 0};   // only the full-width ribbon has banks
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRiverUv;\nuniform float riverBank;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vRiverUv.x + vRiverUv.y > .001) {
            float edge = abs(vRiverUv.y - .5) * 2.0;
            float streak = reinoFbm(vec3(vRiverUv.x * .35 - reinoTime * .55, vRiverUv.y * 6.0, 1.0));
            float foam = riverBank * smoothstep(.8, .97, edge + (reinoFbm(vec3(vRiverUv.x * 1.6 - reinoTime * .4, vRiverUv.y * 9.0, 4.0)) - .5) * .35);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + vec3(.04, .07, .06), riverBank * smoothstep(.55, 1.0, edge) * .45);
            diffuseColor.rgb += vec3(.06, .08, .09) * smoothstep(.66, .74, streak) * (1.0 - edge);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .97, 1.0), foam * .7);
          }`);
    }
    if (kind === 'water') shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        { float fres = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
          outgoingLight = mix(outgoingLight, outgoingLight * 1.35 + vec3(.05, .08, .1), fres); }
        #include <opaque_fragment>`);
    // Foliage volume: darker underneath, a soft sunlit rim at the silhouette so clumps read as round, not as flat tiles.
    if (kind === 'leaf' || kind === 'crop') shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        { vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float top = dot(normal, up) * .5 + .5;
          outgoingLight *= mix(.7, 1.07, top);
          float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5);
          outgoingLight += diffuseColor.rgb * rim * .3 * (.35 + top); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `reino-${kind}-${closeUp}`;
  m.needsUpdate = true;
}

const shared = new Map<string, MeshStandardMaterial>();
/** One material per name across every Reino GLB (≈320 → ≈90 materials), patched once. */
const closeUpShared = new Map<string, MeshStandardMaterial>();
/** Interior variant of a Reino material: same look, detail noise scaled up for close viewing. */
export function closeUpReinoMaterial(m: MeshStandardMaterial) {
  let c = closeUpShared.get(m.name);
  if (!c) {c = m.clone(); c.name = m.name; patch(c, (m.userData.reinoKind as Kind | undefined) ?? reinoKind(m.name), .3); closeUpShared.set(m.name, c);}
  return c;
}
export function shareReinoMaterial(m: MeshStandardMaterial) {
  let s = shared.get(m.name);
  if (!s) {s = m; s.userData.reinoKind = reinoKind(m.name); patch(s, s.userData.reinoKind); shared.set(m.name, s);}
  return s;
}

/** Ground plane gets the same grass breakup as the exported lawn pieces. */
export function patchReinoGround(m: MeshStandardMaterial) {if (!m.userData.reinoKind) {m.userData.reinoKind = 'grass'; patch(m, 'grass');}}

// Flat or tiny things never need to be in the shadow pass.
const NO_CAST = /Flag|Grass|Grout|Soil|Water|Mud|Sand|Tilled|Stone[A-D]$|Flower|Lily|Arcane|Glow|Crystal|Eye|Beak|Comb|Apple|Brass|Paint|Pink|Hoof/;
const NO_RECEIVE = /Leaf|Wool|Wheat|Crop|Reed/;
// Kept as their own meshes: per-phase glow, animated water, and the lawn tinted by phase.
const KEEP_SEPARATE = /Glow|Arcane|Crystal|Water|Flag|Vista|^ReinoGrass$/;
const groundDay = new Color('#79a84c'), groundNight = new Color('#335a45');

const mergedMaterials = new Map<string, MeshStandardMaterial>();
function mergedMaterial(key: string, kind: Kind, roughness: number, metalness: number) {
  let m = mergedMaterials.get(key);
  if (!m) {m = new MeshStandardMaterial({color: '#ffffff', vertexColors: true, roughness, metalness}); m.name = `ReinoMerged_${key}`; m.userData.reinoKind = kind; patch(m, kind); mergedMaterials.set(key, m);}
  return m;
}

/** Collapse every static mesh of a Reino GLB into one mesh per (kind, shadow flags, metal), with the source colour
 * stored per vertex. ~210 draw calls per pass become ~45, and the shadow and AO passes shrink with them.
 * Meshes are only merged with their siblings, so animated groups (windmill sails) keep their own node. */
function mergeByKind(scene: Object3D) {
  if (scene.userData.reinoMerged) return;
  scene.userData.reinoMerged = true; scene.updateMatrixWorld(true);
  const buckets = new Map<Object3D, Map<string, {geometries: BufferGeometry[]; kind: Kind; cast: boolean; receive: boolean; roughness: number[]; metalness: number}>>();
  const consumed: Mesh[] = [];
  scene.traverse(o => {
    if (!(o instanceof Mesh) || !o.parent) return;
    const m = o.material as MeshStandardMaterial;
    if (KEEP_SEPARATE.test(m.name)) return;
    const kind = reinoKind(m.name), cast = !NO_CAST.test(m.name), receive = !NO_RECEIVE.test(m.name), metal = m.metalness > .2;
    const key = `${kind}|${cast ? 'c' : ''}${receive ? 'r' : ''}|${metal ? 'm' : ''}`;
    const g = new BufferGeometry(); const src = o.geometry as BufferGeometry;
    g.setAttribute('position', src.getAttribute('position').clone()); g.setAttribute('normal', src.getAttribute('normal').clone());
    if (src.index) g.setIndex(src.index.clone());
    g.applyMatrix4(o.matrix);
    const count = g.getAttribute('position').count, colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {colours[i * 3] = m.color.r; colours[i * 3 + 1] = m.color.g; colours[i * 3 + 2] = m.color.b;}
    g.setAttribute('color', new BufferAttribute(colours, 3));
    let byKey = buckets.get(o.parent); if (!byKey) {byKey = new Map(); buckets.set(o.parent, byKey);}
    let b = byKey.get(key); if (!b) {b = {geometries: [], kind, cast, receive, roughness: [], metalness: metal ? m.metalness : 0}; byKey.set(key, b);}
    b.geometries.push(g); b.roughness.push(m.roughness); consumed.push(o);
  });
  consumed.forEach(o => {o.parent?.remove(o);});
  buckets.forEach((byKey, parent) => byKey.forEach((b, key) => {
    const merged = mergeGeometries(b.geometries, false); b.geometries.forEach(g => g.dispose());
    if (!merged) return;
    const rough = b.roughness.reduce((s, r) => s + r, 0) / b.roughness.length;
    const material = mergedMaterial(key, b.kind, Math.round(rough * 20) / 20, b.metalness);
    splitByShadowReach(merged).forEach(({geometry, inside}) => {
      const mesh = new Mesh(geometry, material);
      mesh.name = `ReinoMerged_${key}_${inside ? 'near' : 'far'}`;
      // Beyond the sun's shadow frustum a caster only costs time in the shadow pass.
      mesh.castShadow = b.cast && inside; mesh.receiveShadow = b.receive; mesh.userData.reinoMerged = true;
      parent.add(mesh);
    });
  }));
}

// Shadow frustum of the Reino sun: ±40 m around (0, -8). Kept in sync with SHADOW_CENTRE in ReinoWorld.tsx.
const SHADOW_X = 0, SHADOW_Z = -8, SHADOW_REACH = 40;

/** Split one merged geometry into triangles inside / outside the shadow frustum (shared vertex buffers). */
function splitByShadowReach(g: BufferGeometry): {geometry: BufferGeometry; inside: boolean}[] {
  const index = g.index; if (!index) return [{geometry: g, inside: true}];
  const pos = g.getAttribute('position'), near: number[] = [], far: number[] = [];
  for (let t = 0; t < index.count; t += 3) {
    const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2);
    const x = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3 - SHADOW_X, z = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3 - SHADOW_Z;
    (Math.abs(x) < SHADOW_REACH && Math.abs(z) < SHADOW_REACH ? near : far).push(a, b, c);
  }
  if (!far.length || !near.length) return [{geometry: g, inside: near.length > 0}];
  return [[near, true], [far, false]].map(([ids, inside]) => {
    const part = new BufferGeometry();
    for (const name of Object.keys(g.attributes)) part.setAttribute(name, g.getAttribute(name));
    part.setIndex(ids as number[]); part.computeBoundingSphere();
    return {geometry: part, inside: inside as boolean};
  });
}

export function prepareReinoScene(scene: Object3D, night: boolean) {
  mergeByKind(scene);
  scene.traverse(o => {
    if (!(o instanceof Mesh) || o.userData.reinoMerged) return;
    const m = shareReinoMaterial(o.material as MeshStandardMaterial); o.material = m;
    o.castShadow = !NO_CAST.test(m.name);
    o.receiveShadow = !NO_RECEIVE.test(m.name);
    // Blender exports emission strength as-is; tone mapping turns anything above ~1.5 white, so cap it per phase.
    if (/Arcane/.test(m.name)) m.emissiveIntensity = night ? 1.3 : .9;
    else if (/Crystal/.test(m.name)) m.emissiveIntensity = night ? 1.6 : .6;
    else if (/LanternGlow/.test(m.name)) m.emissiveIntensity = night ? 3 : .8;
    else if (/WindowGlow/.test(m.name)) m.emissiveIntensity = night ? 2.4 : .25;
    else if (/ForgeGlow/.test(m.name)) m.emissiveIntensity = night ? 3 : 1.6;
    if (m.name === 'ReinoGrass') m.color.copy(night ? groundNight : groundDay);
    // Blender writes an empty default colour layer first; the painted one arrives as COLOR_1.
    if (/Vista/.test(m.name) && o.geometry.getAttribute('color_1')) {o.geometry.setAttribute('color', o.geometry.getAttribute('color_1')); o.geometry.deleteAttribute('color_1');}
    if (/Vista/.test(m.name) && o.geometry.getAttribute('color')) {m.vertexColors = true; m.color.set(night ? '#7d8fb0' : '#ffffff'); m.needsUpdate = true;}
  });
}
export const reinoGroundColour = (night: boolean) => night ? groundNight : groundDay;
