import {readFile,readdir,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const baseline=JSON.parse(await readFile('review/alpha-final/baseline.json','utf8'));
const changes=[],unchanged=[];
for(const row of baseline.files){const bytes=await readFile(row.path),sha256=hash(bytes);if(sha256!==row.sha256)changes.push({path:row.path,before:row.sha256,after:sha256,bytes:bytes.length});else unchanged.push(row.path);}
async function files(dir){let result=[];for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name).replaceAll('\\','/');if(entry.isDirectory()&&entry.name!=='__pycache__')result.push(...await files(path));else if(entry.isFile())result.push(path);}return result;}
const known=new Set(baseline.files.map(r=>r.path)),added=[];
for(const path of [...await files('src'),...await files('public/assets/arcadia'),...await files('assets/blender')])if(!known.has(path)){const bytes=await readFile(path);added.push({path,sha256:hash(bytes),bytes:bytes.length});}
const previous=JSON.parse(await readFile('entregas/ultimo-pacote-alpha.json','utf8'));
const manifest=JSON.parse(await readFile(join(previous.folder,'MANIFESTO_SHA256.json'),'utf8'));
for(const row of manifest.files)assert.equal(hash(await readFile(join(previous.folder,row.path))),row.sha256,'Preserved prior package '+row.path);
const archive=await readFile(previous.zip);
await writeFile('review/alpha-final/source-diff.json',JSON.stringify({createdAt:new Date().toISOString(),scope:'Baseline current-source comparison, not Git history. Workspace is not a Git repository.',changes,added,unchanged,previousPackage:{folder:previous.folder,zip:previous.zip,filesVerified:manifest.files.length,zipBytes:(await stat(previous.zip)).size,zipSha256:hash(archive),scope:'Prior folder matches its original manifest. ZIP hash recorded now, not a synthesized pre-pass hash.'}},null,2));
console.log(JSON.stringify({changed:changes.length,added:added.length,unchanged:unchanged.length,previousPackageFilesVerified:manifest.files.length}));
