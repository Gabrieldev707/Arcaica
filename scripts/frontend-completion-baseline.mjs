import {readdir,mkdir,copyFile,writeFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
export const reviewRoot='review/frontend-completion-2026-10-06';
export async function hashFile(path){const hash=createHash('sha256');for await(const chunk of createReadStream(path))hash.update(chunk);return hash.digest('hex');}
export async function snapshotFiles(root,paths){const entries=[];for(const path of paths){const file=join(root,path);entries.push({path,bytes:(await stat(file)).size,sha256:await hashFile(file)});}return entries;}
async function walk(dir){const files=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=`${dir}/${e.name}`;if(e.isDirectory())files.push(...await walk(p));else if(e.isFile())files.push(p);}return files;}
async function main(){
 for(const dir of ['before/visual','before/active-assets','performance/before','performance/after','iterations','regressions/unit','regressions/functional','assets','after/screenshots','after/video'])await mkdir(`${reviewRoot}/${dir}`,{recursive:true});
 const paths=[];for(const dir of ['src','assets/blender','public/assets/arcadia','scripts','docs'])paths.push(...await walk(dir));
 for(const path of ['package.json','package-lock.json','tsconfig.json','vite.config.ts'])try{await stat(path);paths.push(path);}catch{/* optional configuration absent */}
 const output=`${reviewRoot}/before/hashes.json`;try{await stat(output);throw Error('Baseline already exists; never overwrite');}catch(e){if(e.code!=='ENOENT')throw e;}
 const entries=await snapshotFiles('.',paths);await writeFile(output,JSON.stringify(entries,null,2));await copyFile('public/assets/arcadia/manifest.json',`${reviewRoot}/before/manifest.json`);
 const rollback=[];for(const n of ['atelier','lab','academy','workshop','command','access'])for(const [dir,ext]of [['assets/blender','blend'],['public/assets/arcadia','glb']]){const p=`${dir}/decor-v2-${n}.${ext}`;await copyFile(p,`${reviewRoot}/before/active-assets/decor-v2-${n}.${ext}`);rollback.push(p);}
 const provenance=[];for(const name of ['panorama-overview','room-0-interior','room-1-interior','room-2-interior','room-3-interior','room-4-interior']){const source=`review/room-decoration-2026-10-06/final/screenshots/${name}.png`,target=`${reviewRoot}/before/visual/${name}.png`;await copyFile(source,target);provenance.push({source,target,sha256:await hashFile(source),kind:'Historical previous-pass capture; fresh paired capture follows'});}
 const archives=[];for(const e of await readdir('entregas',{withFileTypes:true}))if(e.isFile()&&e.name.endsWith('.zip')){const path=`entregas/${e.name}`;archives.push({path,sha256:await hashFile(path),bytes:(await stat(path)).size});}
 await writeFile(`${reviewRoot}/before/archives.json`,JSON.stringify(archives,null,2));await writeFile(`${reviewRoot}/before/provenance.json`,JSON.stringify({provenance,rollback},null,2));await writeFile(`${reviewRoot}/REVIEW_STATUS.md`,'VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW\n');
 console.log(JSON.stringify({files:entries.length,archives:archives.length,rollback:rollback.length}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
