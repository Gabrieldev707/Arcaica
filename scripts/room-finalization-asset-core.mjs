const ROOM_ASSETS = Object.freeze({
  'room-0': 'room-final-command',
  'room-1': 'room-final-lab',
  'room-2': 'room-final-workshop',
  'room-3': 'room-final-academy',
  'room-4': 'room-final-atelier',
});
const REQUIRED_MATERIALS = ['Ceramic', 'Polymer', 'Graphite', 'MachinedMetal', 'Rubber', 'Accent'];

export function validateAssetRecord(record) {
  const errors = [];
  const asset = ROOM_ASSETS[record?.roomId];
  if (!asset) errors.push(`Unknown room ${record?.roomId}`);
  if (asset && record.asset !== asset) errors.push(`${record.roomId}: derivative asset key must be ${asset}`);
  if (asset && record.path !== `/assets/arcadia/${asset}.glb`) errors.push(`${record.roomId}: derivative path must be /assets/arcadia/${asset}.glb`);
  if (!Number.isSafeInteger(record?.byteLength) || record.byteLength < 1024 || record.byteLength > 12_000_000) errors.push('GLB byte length must be between 1 KB and 12 MB');
  if (!/^[a-f\d]{64}$/i.test(record?.sha256 ?? '')) errors.push('GLB SHA-256 is required');
  if (!Array.isArray(record?.boundsYUp) || record.boundsYUp.length !== 3 || record.boundsYUp.some((range) => !Array.isArray(range) || range.length !== 2 || !range.every(Number.isFinite) || range[0] >= range[1])) {
    errors.push('Y-up bounds must contain finite increasing X/Y/Z ranges');
  } else {
    const [[minX, maxX], [minY, maxY], [minZ, maxZ]] = record.boundsYUp;
    if (minX < -3.35 || maxX > 3.35 || minZ < -3.35 || maxZ > 3.35 || minY < -.05 || maxY > 3.5) errors.push('Room derivative exceeds the existing local envelope');
  }
  if (!Number.isInteger(record?.meshes) || record.meshes < 1 || record.meshes >= 60) errors.push('Mesh count must be 1..59');
  if (!Number.isInteger(record?.triangles) || record.triangles < 1 || record.triangles > 300_000) errors.push('Triangle count must be 1..300000');
  if (record?.indexedTriangles !== true) errors.push('Room meshes must use indexed triangles');
  if (!Array.isArray(record?.materials)) errors.push('Material name list is required');
  else for (const material of REQUIRED_MATERIALS) if (!record.materials.includes(material)) errors.push(`Shared room material missing: ${material}`);
  if (!Array.isArray(record?.externalReferences) || record.externalReferences.length) errors.push('GLB must not contain external texture/decoder references');
  return { passed: errors.length === 0, errors };
}

export function validateManifestAppend(before, after) {
  const errors = [];
  const key = (entry) => entry?.asset;
  const beforeKeys = new Set(before.map(key));
  const afterCounts = new Map();
  for (const entry of after) afterCounts.set(key(entry), (afterCounts.get(key(entry)) ?? 0) + 1);
  for (const [asset, count] of afterCounts) if (count > 1) errors.push(`Duplicate manifest asset ${asset}`);
  const current = new Map(after.map((entry) => [key(entry), entry]));
  for (const entry of before) {
    const actual = current.get(key(entry));
    if (!actual || JSON.stringify(actual) !== JSON.stringify(entry)) errors.push(`Historical manifest entry changed: ${key(entry)}`);
  }
  for (const entry of after) {
    if (beforeKeys.has(key(entry))) continue;
    if (!Object.values(ROOM_ASSETS).includes(key(entry))) errors.push(`Unexpected manifest append ${key(entry)}`);
    if (!entry.file?.endsWith(`/${entry.asset}.glb`)) errors.push(`Derivative manifest file mismatch: ${key(entry)}`);
  }
  return { passed: errors.length === 0, errors };
}

export { ROOM_ASSETS, REQUIRED_MATERIALS };
