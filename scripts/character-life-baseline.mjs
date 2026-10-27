import {readdir,mkdir,copyFile,writeFile,stat} from 'node:fs/promises';import {createReadStream} from 'node:fs';import {createHash} from 'node:crypto';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
export const reviewRoot='review/character-life-motion-2026-10-07';
export async function hashFile(path){const h=createHash('sha256');for await(const b of createReadStream(path))h.update(b);return h.digest('hex');}
export async function walk(dir){const files=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=`${dir}/${e.name}`;if(e.isDirectory()){if(e.name!=='__pycache__')files.push(...await walk(p));}else if(e.isFile())files.push(p);}return files;}
export async function snapshotPass(){
 const destination=reviewRoot+'/before/hashes.json';try{await stat(destination);throw Error('Baseline exists; never overwrite');}catch(e){if(e.code!=='ENOENT')throw e;}
 for(const dir of ['before/screenshots','iterations','after/screenshots','after/video','after/raw-video','performance/before','performance/after','regressions/logs','authority'])await mkdir(`${reviewRoot}/${dir}`,{recursive:true});
 const paths=[];for(const dir of ['src','assets/blender','public/assets/arcadia','scripts','docs'])paths.push(...await walk(dir));
 for(const p of ['package.json','package-lock.json','tsconfig.json','vite.config.ts'])paths.push(p);
 for(const p of await walk('review'))if(!p.startsWith(reviewRoot+'/'))paths.push(p);
 for(const p of await walk('entregas'))if(p.endsWith('.zip'))paths.push(p);
 const entries=[];for(const path of paths){entries.push({path,bytes:(await stat(path)).size,sha256:await hashFile(path)});if(entries.length%500===0)console.log(JSON.stringify({hashed:entries.length,total:paths.length}));}
 await writeFile(destination,JSON.stringify(entries,null,2));
 await copyFile('public/assets/arcadia/manifest.json',reviewRoot+'/before/manifest.json');
 for(const p of ['src/rooms/AgentPresence3D.tsx','src/world/HabitatCirculation.tsx','src/support/SupportWorld.tsx','src/support/SupportBotModel.tsx','src/support/SupportActionProps.tsx','src/support/modelPresentation.ts','src/support/worldPresentation.ts','src/world/completion/WorldLifeDirector.tsx','src/world/completion/worldLifePresentation.ts','src/world/completion/AmbientActorInstances.tsx','src/world/completion/ambientSkinning.ts','src/world/LabRoomArt.tsx']){const target=reviewRoot+'/before/source/'+p;await mkdir(target.slice(0,target.lastIndexOf('/')),{recursive:true});await copyFile(p,target);}
 for(const [source,name]of [['docs/superpowers/plans/2026-10-07-character-life-motion.md','plan.md'],['docs/superpowers/specs/2026-10-07-character-life-motion-design.md','spec.md']])await copyFile(source,reviewRoot+'/authority/'+name);
 await writeFile(reviewRoot+'/before/authority.json',JSON.stringify({planApproved:true,implementationAuthorized:true,native:true,labBaseline:150,safe:172,ideal:165,visualStatus:'WAITING_FOR_GABRIEL_REVIEW',createdAt:new Date().toISOString(),entries:entries.length},null,2));
 await writeFile(reviewRoot+'/source-ledger.json',JSON.stringify({changes:[],labSource:'completion-v8-lab',historicalEvidenceProtected:true},null,2));console.log(JSON.stringify({baseline:true,files:entries.length}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await snapshotPass();
