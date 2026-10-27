import { spawn } from 'node:child_process';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = 'review/alpha-finish';
for (const file of ['performance.json', 'effect-costs.json']) await copyFile(`${root}/${file}`, `${root}/iterations/02-${file}`);
const jobs = ['finish-checks', 'finish-verification', 'finish-navigation-qa', 'finish-doors-qa', 'runtime-art-performance', 'finish-costs', 'finish-report', 'finish-gallery', 'finish-gallery-qa', 'finish-report'];
for (const name of jobs) {
  console.log(`START ${name}`);
  const args = [`scripts/${name}.mjs`, ...(name === 'finish-verification' ? ['life', 'profiles'] : [])];
  const code = await new Promise((resolve, reject) => {
    const process = spawn(globalThis.process.execPath, args, { stdio: 'inherit', env: { ...globalThis.process.env, ARCADIA_REVIEW_OUT: root, ARCADIA_REGRESSION_OUT: `${root}/regression` } });
    process.once('error', reject);
    process.once('exit', resolve);
  });
  if (code !== 0) throw new Error(`${name} failed: ${code}`);
  console.log(`END ${name}`);
}
const summary = JSON.parse(await readFile(`${root}/qa-summary.json`, 'utf8'));
if (!summary.checksPassed || !summary.regressionPassed || !summary.rows.every(row => row.passed)) throw new Error('Final evidence contains a failed check');
const sources = ['src/world/RuntimeArt.tsx', 'src/world/CanonicalAssets.tsx', 'src/world/AlphaPresentation.tsx', 'src/world/cameraPresentation.ts', 'src/world/HabitatLife.tsx', 'src/world/World.tsx', 'public/assets/arcadia/manifest.json'];
const hashes = [];
for (const path of sources) hashes.push({ path, sha256: createHash('sha256').update(await readFile(path)).digest('hex') });
await writeFile(`${root}/final-provenance.json`, JSON.stringify({ generatedAt: new Date().toISOString(), scope: 'Browser/GPU evidence, protected local contracts and assets; no native qualification or visual acceptance inferred', hashes, summary }, null, 2));
console.log('Final evidence verified');
