import {mkdir,readFile,writeFile,copyFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='review/sector-alpha';await mkdir(`${out}/before`,{recursive:true});
async function files(dir){const result=[];for(const e of await readdir(dir,{withFileTypes:true})){const path=`${dir}/${e.name}`;if(e.isDirectory())result.push(...await files(path));else result.push(path);}return result;}
const records=[];
for(const path of [...await files('src'),...await files('public/assets/arcadia'),...await files('assets/blender')]){
 const buffer=await readFile(path);records.push({path,sha256:createHash('sha256').update(buffer).digest('hex')});
 if(path.startsWith('src/')){await mkdir(`${out}/before/${path.substring(0,path.lastIndexOf('/'))}`,{recursive:true});await copyFile(path,`${out}/before/${path}`);}
}
await writeFile(`${out}/baseline.json`,JSON.stringify(records,null,2));
await copyFile('review/runtime-final-art/screenshots/panorama.png',`${out}/before/panorama.png`);
await copyFile('review/runtime-final-art/screenshots/room.png',`${out}/before/room.png`);
await copyFile('review/runtime-final-art/performance.json',`${out}/before/performance.json`);
console.log(`Baseline: ${records.length} files; original images/performance retained with their original scope.`);
