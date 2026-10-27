import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { validateCompositionEvidence } from './room-finalization-composition-core.mjs';

function arg(name, fallback) { const index = process.argv.indexOf(`--${name}`); return index < 0 ? fallback : process.argv[index + 1]; }
const input = arg('scores', 'review/room-finalization/composition-scores.json');
const out = arg('out', 'review/room-finalization/final/composition-qa.json');
const records = JSON.parse(await readFile(input, 'utf8'));
for (const record of records) {
  for (const key of ['overview', 'detail']) {
    const file = path.resolve(path.dirname(input), record[key]);
    await readFile(file);
  }
}
const validation = validateCompositionEvidence(records);
assert.ok(validation.passed, validation.errors.join('\n'));
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, JSON.stringify({ passed: true, benchmarkRoom: 'room-0', benchmarkViewport: records.find((room) => room.roomId === 'room-0')?.viewport, checks: validation, records }, null, 2));
console.log(JSON.stringify({ passed: true, rooms: records.length, out }, null, 2));
