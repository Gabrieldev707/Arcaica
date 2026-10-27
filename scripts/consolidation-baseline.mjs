import {readFile,writeFile,mkdir,copyFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='review/alpha-consolidation';
async function files(dir){const result=[];for(const entry of await readdir(dir,{withFileTypes:true})){const path=`${dir}/${entry.name}`;if(entry.isDirectory())result.push(...await files(path));else result.push(path);}return result;}
const paths=[...await files('src/core'),...await files('src/nucleus'),...await files('src/rooms'),...await files('public/assets/arcadia'),...await files('assets/blender')];
const records=[];for(const path of paths){const bytes=await readFile(path);records.push({path,sha256:createHash('sha256').update(bytes).digest('hex')});}
await mkdir(`${out}/before/sources`,{recursive:true});
for(const path of ['src/App.tsx','src/world/World.tsx','src/world/RuntimeArt.tsx','src/world/CanonicalAssets.tsx','src/world/AlphaPresentation.tsx','src/world/commandPresentation.ts','src/world/HabitatLife.tsx','src/world/artProfiles.ts','src/world/cameraPresentation.ts'])await copyFile(path,`${out}/before/sources/${path.split('/').at(-1)}`);
await writeFile(`${out}/baseline.json`,JSON.stringify(records,null,2));console.log(`Baseline: ${records.length} existing operational/asset files.`);
