import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCompositionEvidence } from './room-finalization-composition-core.mjs';

const rooms = ['room-0', 'room-1', 'room-2', 'room-3', 'room-4'];
const score = {
  breathingRoom: 4,
  propClutter: 4,
  deadZones: 4,
  equipmentCirculation: 4,
  protagonistHierarchy: 4,
};
const fixture = rooms.map((roomId) => ({
  roomId,
  labelsHidden: true,
  identityScore: 4,
  viewport: { width: 2560, height: 1440 },
  profile: 'HIGH',
  scores: { ...score },
  overview: `${roomId}/overview.png`,
  detail: `${roomId}/detail.png`,
}));

test('requires exactly one label-hidden identity record for every existing Room', () => {
  assert.deepEqual(validateCompositionEvidence(fixture).errors, []);
  assert.ok(validateCompositionEvidence(fixture.slice(1)).errors.some((error) => error.includes('room-0')));
  assert.ok(validateCompositionEvidence([...fixture, fixture[0]]).errors.some((error) => error.includes('duplicated')));
  assert.ok(validateCompositionEvidence(fixture.map((entry, i) => i === 4 ? { ...entry, labelsHidden: false } : entry)).errors.some((error) => error.includes('labels')));
});

test('blocks poor identity, crowding, excess props, dead zones and circulation imbalance', () => {
  for (const key of Object.keys(score)) {
    const changed = fixture.map((entry, i) => i === 2 ? { ...entry, scores: { ...entry.scores, [key]: 2 } } : entry);
    assert.ok(validateCompositionEvidence(changed).errors.some((error) => error.includes('room-2')));
  }
  const weakIdentity = fixture.map((entry, i) => i === 1 ? { ...entry, identityScore: 2 } : entry);
  assert.ok(validateCompositionEvidence(weakIdentity).errors.some((error) => error.includes('room-1')));
});

test('Academy and Workshop must match Command viewport and graphics profile', () => {
  for (const roomId of ['room-2', 'room-3']) {
    const changed = fixture.map((entry) => entry.roomId === roomId ? { ...entry, viewport: { width: 1920, height: 1080 } } : entry);
    assert.ok(validateCompositionEvidence(changed).errors.some((error) => error.includes(roomId) && error.includes('benchmark')));
  }
  const profileMismatch = fixture.map((entry) => entry.roomId === 'room-2' ? { ...entry, profile: 'BALANCED' } : entry);
  assert.ok(validateCompositionEvidence(profileMismatch).errors.some((error) => error.includes('room-2') && error.includes('benchmark')));
});
