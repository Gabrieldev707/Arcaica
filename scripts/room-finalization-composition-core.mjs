export const ROOM_IDS = Object.freeze(['room-0', 'room-1', 'room-2', 'room-3', 'room-4']);
export const COMPOSITION_DIMENSIONS = Object.freeze([
  'breathingRoom',
  'propClutter',
  'deadZones',
  'equipmentCirculation',
  'protagonistHierarchy',
]);

/** Validate human-reviewed, label-hidden composition evidence against the fixed Command benchmark. */
export function validateCompositionEvidence(records) {
  const errors = [];
  const byRoom = new Map();

  for (const record of records) {
    if (!ROOM_IDS.includes(record.roomId)) {
      errors.push(`Unknown Room ${record.roomId}`);
      continue;
    }
    if (byRoom.has(record.roomId)) errors.push(`Room ${record.roomId} duplicated`);
    byRoom.set(record.roomId, record);
  }

  for (const roomId of ROOM_IDS) {
    const record = byRoom.get(roomId);
    if (!record) {
      errors.push(`Missing Room ${roomId}`);
      continue;
    }
    if (record.labelsHidden !== true) errors.push(`${roomId}: labels must be hidden for identity QA`);
    if (!Number.isInteger(record.identityScore) || record.identityScore < 4 || record.identityScore > 5) {
      errors.push(`${roomId}: identity score must be 4 or 5`);
    }
    if (!record.viewport || !Number.isInteger(record.viewport.width) || !Number.isInteger(record.viewport.height)) {
      errors.push(`${roomId}: viewport dimensions are required`);
    }
    if (typeof record.profile !== 'string' || !record.profile) errors.push(`${roomId}: graphics profile is required`);
    for (const dimension of COMPOSITION_DIMENSIONS) {
      const value = record.scores?.[dimension];
      const minimum = ['room-0', 'room-2', 'room-3'].includes(roomId) ? 4 : 3;
      if (!Number.isInteger(value) || value < minimum || value > 5) {
        errors.push(`${roomId}: ${dimension} must be ${minimum}..5`);
      }
    }
    if (typeof record.overview !== 'string' || !record.overview) errors.push(`${roomId}: label-hidden overview screenshot is required`);
    if (typeof record.detail !== 'string' || !record.detail) errors.push(`${roomId}: detail screenshot is required`);
  }

  const command = byRoom.get('room-0');
  if (command) {
    for (const roomId of ['room-2', 'room-3']) {
      const candidate = byRoom.get(roomId);
      if (!candidate) continue;
      if (candidate.viewport?.width !== command.viewport?.width
        || candidate.viewport?.height !== command.viewport?.height
        || candidate.profile !== command.profile) {
        errors.push(`${roomId}: visual benchmark must match Command viewport and graphics profile`);
      }
    }
  }

  return { passed: errors.length === 0, errors };
}
