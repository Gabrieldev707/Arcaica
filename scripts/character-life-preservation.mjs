import {readFile,writeFile} from 'node:fs/promises';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {reviewRoot,hashFile,walk} from './character-life-baseline.mjs';
const allowed=new Set(['src/world/completion/qaBridge.ts','src/world/OperationalRoomArt.tsx','src/world/AtelierRoomArt.tsx','src/world/AlphaPresentation.tsx','src/world/World.tsx','src/rooms/AgentPresence3D.tsx','src/world/HabitatCirculation.tsx','src/support/SupportWorld.tsx','src/support/SupportBotModel.tsx','src/support/SupportActionProps.tsx','src/support/modelPresentation.ts','src/support/worldPresentation.ts','src/world/completion/WorldLifeDirector.tsx','src/world/completion/worldLifePresentation.ts','src/world/completion/AmbientActorInstances.tsx','src/world/completion/ambientSkinning.ts','src/world/LabRoomArt.tsx','public/assets/arcadia/manifest.json','docs/superpowers/plans/2026-10-07-character-life-motion.md','docs/superpowers/specs/2026-10-07-character-life-motion-design.md']);
// Gabriel explicitly authorized only Atlas/Iris internal visual routes on 2026-10-11.
// Core, Command GLB, furniture, scale, layout JSON and other habitat lanes stay protected.
allowed.add('src/world/circulationPresentation.ts');
allowed.add('src/world/completion/roomPresentation.ts');
// Explicit user exception: only missing high-pass cleanup; verify its exact diff below.
allowed.add('src/world/RuntimeArt.tsx');
const own=p=>(/^assets\/blender\/character-life-interior-v\d+-(lab|academy|workshop)\.blend$/.test(p)||/^public\/assets\/arcadia\/character-life-interior-v\d+-(lab|academy|workshop)\.glb$/.test(p))||p.startsWith('src/world/characterLife/')||p.startsWith('scripts/character-life-')||/^assets\/blender\/character(?:_life_[a-z]+\.py|-life-v\d+-(lab|drone|almofadas)\.blend)$/.test(p)||/^assets\/blender\/character-life-walls-v\d+-(studio|lab|academy|workshop)\.blend$/.test(p)||/^public\/assets\/arcadia\/character-life-walls-v\d+-(studio|lab|academy|workshop)\.glb$/.test(p)||/^public\/assets\/arcadia\/character-life-v\d+-(lab|drone|almofadas)\.glb$/.test(p);
export async function verifyPass(){const before=JSON.parse(await readFile(reviewRoot+'/before/hashes.json'));const changes=[],failures=[];
 const protectedRuntimeBefore=await readFile('review/character-life-memory-command-2026-10-11/before/source/src/world/RuntimeArt.tsx','utf8');
 const expectedRuntime=protectedRuntimeBefore.replace('pipeline?.bloom.dispose();','pipeline?.bloom.materialHighPassFilter.dispose();pipeline?.bloom.dispose();');
 if(await readFile('src/world/RuntimeArt.tsx','utf8')!==expectedRuntime)failures.push('RuntimeArt.tsx exceeds the one-statement cleanup exception');
 for(const e of before){try{const current=await hashFile(e.path);if(current!==e.sha256){changes.push(e.path);if(!allowed.has(e.path)&&!own(e.path))failures.push(e.path);}}catch{failures.push(e.path);}}
 const known=new Set(before.map(e=>e.path));for(const root of ['src','scripts','assets/blender','public/assets/arcadia'])for(const p of await walk(root))if(!known.has(p)&&!own(p))failures.push(`Unapproved addition: ${p}`);
 const old=JSON.parse(await readFile(reviewRoot+'/before/manifest.json')),now=JSON.parse(await readFile('public/assets/arcadia/manifest.json'));if(JSON.stringify(old.assets)!==JSON.stringify(now.assets.slice(0,old.assets.length)))failures.push('manifest prefix');
 const result={passed:failures.length===0,changes,failures,protectedChecked:before.length};await writeFile(reviewRoot+'/regressions/preservation.json',JSON.stringify(result,null,2));return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const r=await verifyPass();console.log(JSON.stringify(r));if(!r.passed)process.exitCode=1;}
