import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location = { search: '' };
const { assetScale } = await import('../src/world/visualAssets.ts');

test('canonical Agent receives the approved six-percent presentation refinement', () => {
  assert.equal(assetScale.agent, 3.18);
  assert.ok(assetScale.agent <= 3.24, 'Agent refinement must remain within the approved eight-percent ceiling');
});
