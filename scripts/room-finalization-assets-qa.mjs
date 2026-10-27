import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Box3, Mesh } from 'three';
import { ROOM_ASSETS, validateAssetRecord, validateManifestAppend } from './room-finalization-asset-core.mjs';

function argument(name, fallback) { const index = process.argv.indexOf(`--${name}`); return index < 0 ? fallback : process.argv[index + 1]; }
const selected = argument('room', 'all');
const manifestPath = argument('manifest', 'public/assets/arcadia/manifest.json');
const baselinePath = argument('baseline', 'review/room-finalization/before/room-bounds.json');
const outputPath = argument('out', 'review/room-finalization/asset-qa.json');
const baselineManifestPath = 'review/room-finalization/before/asset-manifest.json';
const rooms = selected === 'all' ? Object.keys(ROOM_ASSETS) : selected.split(',');
for (const room of rooms) assert.ok(ROOM_ASSETS[room], `Unknown room ${room}`);
globalThis.self = globalThis;
globalThis.createImageBitmap = async (blob) => {
  const data = Buffer.from(await blob.arrayBuffer());
  const png = data.subarray(1, 4).toString() === 'PNG';
  const jpeg = data[0] === 0xff && data[1] === 0xd8;
  assert.ok(png || jpeg, 'Image must be an embedded PNG or JPEG');
  return { width: png ? data.readUInt32BE(16) : 1, height: png ? data.readUInt32BE(20) : 1, close() {} };
};

const [currentManifest, baselineManifest, boundsBaseline] = await Promise.all([
  readFile(manifestPath, 'utf8').then(JSON.parse),
  readFile(baselineManifestPath, 'utf8').then(JSON.parse),
  readFile(baselinePath, 'utf8').then(JSON.parse),
]);
const manifestAudit = validateManifestAppend(baselineManifest.assets, currentManifest.assets);
assert.ok(manifestAudit.passed, manifestAudit.errors.join('\n'));
const result = [];
for (const roomId of rooms) {
  const asset = ROOM_ASSETS[roomId];
  const manifestEntry = currentManifest.assets.find((entry) => entry.asset === asset);
  assert.ok(manifestEntry, `${roomId}: derivative manifest entry missing`);
  const glbPath = path.join('public', manifestEntry.file.replace(/^\//, ''));
  const bytes = await readFile(glbPath);
  assert.equal(bytes.readUInt32LE(0), 0x46546c67, `${roomId}: invalid GLB magic`);
  assert.equal(bytes.readUInt32LE(4), 2, `${roomId}: invalid GLB version`);
  const jsonLength = bytes.readUInt32LE(12);
  const gltfJson = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
  assert.equal((gltfJson.buffers ?? []).some((entry) => entry.uri), false, `${roomId}: external buffer reference`);
  assert.equal((gltfJson.images ?? []).some((entry) => entry.uri), false, `${roomId}: external image reference`);
  assert.equal((gltfJson.extensionsRequired ?? []).some((extension) => /draco|meshopt/i.test(extension)), false, `${roomId}: decoder dependency`);
  const binary = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const gltf = await new GLTFLoader().parseAsync(binary, '');
  gltf.scene.updateMatrixWorld(true);
  let meshes = 0, triangles = 0, indexedTriangles = true, finiteTransforms = true;
  const materialNames = new Set();
  gltf.scene.traverse((object) => {
    if (!object.matrixWorld.elements.every(Number.isFinite)) finiteTransforms = false;
    if (!(object instanceof Mesh)) return;
    meshes += 1;
    const count = object.geometry.index?.count ?? object.geometry.attributes.position?.count ?? 0;
    triangles += count / 3;
    if (!object.geometry.index || count % 3 !== 0) indexedTriangles = false;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materialNames.add(material.name);
  });
  assert.ok(finiteTransforms, `${roomId}: NaN/Infinity transform`);
  const box = new Box3().setFromObject(gltf.scene);
  const boundsYUp = [[box.min.x, box.max.x], [box.min.y, box.max.y], [box.min.z, box.max.z]];
  const record = { roomId, asset, path: manifestEntry.file, byteLength: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), boundsYUp, meshes, triangles: Math.floor(triangles), indexedTriangles, materials: [...materialNames], externalReferences: [...(gltfJson.buffers ?? []), ...(gltfJson.images ?? [])].filter((entry) => entry.uri).map((entry) => entry.uri) };
  const validation = validateAssetRecord(record);
  assert.ok(validation.passed, `${roomId}: ${validation.errors.join('; ')}`);
  const baseline = boundsBaseline.rooms.find((entry) => entry.roomId === roomId);
  assert.ok(baseline, `${roomId}: task-start room envelope missing`);
  for (let axis = 0; axis < 3; axis++) {
    assert.ok(record.boundsYUp[axis][0] >= baseline.existingRoomEnvelopeYUp[axis][0] - .01, `${roomId}: min bound exceeds baseline envelope`);
    assert.ok(record.boundsYUp[axis][1] <= baseline.existingRoomEnvelopeYUp[axis][1] + .01, `${roomId}: max bound exceeds baseline envelope`);
  }
  result.push({ ...record, materials: record.materials.sort() });
}
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify({ passed: true, manifestHistoricalEntriesUnchanged: baselineManifest.assets.length, results: result }, null, 2));
console.log(JSON.stringify({ passed: true, assets: result.length, output: outputPath }, null, 2));
