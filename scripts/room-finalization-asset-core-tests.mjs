import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAssetRecord, validateManifestAppend } from './room-finalization-asset-core.mjs';

const record = {
  roomId: 'room-2', asset: 'room-final-workshop', path: '/assets/arcadia/room-final-workshop.glb',
  byteLength: 900_000, sha256: 'a'.repeat(64), boundsYUp: [[-2, 2], [0, 2.4], [-2, 2]],
  meshes: 28, triangles: 42_000,
  materials: ['Ceramic', 'Polymer', 'Graphite', 'MachinedMetal', 'Rubber', 'Accent'],
  externalReferences: [], indexedTriangles: true,
};

test('accepts bounded room derivative with shared local materials', () => {
  assert.deepEqual(validateAssetRecord(record).errors, []);
});

test('rejects overwritten/non-room paths, excess geometry and missing surfaces/UV-independent mesh integrity', () => {
  const changed = { ...record, path: '/assets/arcadia/alpha-refinement-workshop.glb', meshes: 60, triangles: 0, materials: ['white'], externalReferences: ['https://example.invalid/texture.png'], indexedTriangles: false };
  const errors = validateAssetRecord(changed).errors.join('\n');
  for (const expected of ['derivative path', 'mesh', 'triangle', 'material', 'external', 'indexed']) assert.match(errors, new RegExp(expected, 'i'));
});

test('permits only append-only derivative manifest entries', () => {
  const before = [{ asset: 'existing', file: '/assets/arcadia/existing.glb', metresBlenderXYZ: [[0, 1], [0, 1], [0, 1]] }];
  assert.deepEqual(validateManifestAppend(before, [...before, { asset: record.asset, file: record.path }]).errors, []);
  const modified = [{ ...before[0], file: '/assets/arcadia/replaced.glb' }];
  assert.match(validateManifestAppend(before, modified).errors.join(' '), /historical/i);
  assert.match(validateManifestAppend(before, [...before, ...before]).errors.join(' '), /duplicate/i);
});
