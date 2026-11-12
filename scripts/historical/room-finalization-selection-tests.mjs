import test from 'node:test';
import assert from 'node:assert/strict';
import { selectCommandRoomAsset } from '../../src/world/room-asset-selection.mjs';
import { selectFinishedRoomAsset } from '../../src/world/room-asset-selection.mjs';

test('uses the room-final derivative only for the existing integrated Vessel Command Room', () => {
  assert.equal(selectCommandRoomAsset('VESSEL', 'COMMAND', 'integrated'), '/assets/arcadia/room-final-command.glb');
  assert.equal(selectCommandRoomAsset('VESSEL', 'COMMAND', 'room'), '/assets/arcadia/alpha-consolidation-command.glb');
  assert.equal(selectCommandRoomAsset('CAMPUS', 'COMMAND', 'integrated'), null);
  for (const template of ['LAB', 'WORKSHOP', 'ACADEMY', 'STUDIO']) assert.equal(selectCommandRoomAsset('VESSEL', template, 'integrated'), null);
});

test('finished visual derivatives are selected only for their existing integrated Vessel Room', () => {
  assert.equal(selectFinishedRoomAsset('VESSEL', 'WORKSHOP', 'integrated'), '/assets/arcadia/room-final-workshop.glb');
  assert.equal(selectFinishedRoomAsset('VESSEL', 'ACADEMY', 'integrated'), '/assets/arcadia/room-final-academy.glb');
  assert.equal(selectFinishedRoomAsset('VESSEL', 'STUDIO', 'integrated'), null);
  assert.equal(selectFinishedRoomAsset('CAMPUS', 'WORKSHOP', 'integrated'), null);
  assert.equal(selectFinishedRoomAsset('VESSEL', 'WORKSHOP', 'room'), null);
});
