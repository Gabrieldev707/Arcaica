import {mergeConfig} from 'vite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import original from './character-life-memory-production-vite.mjs';
const beforeRoot='review/character-life-memory-command-2026-10-11/before/';
const historicalRoutes=JSON.parse(readFileSync(beforeRoot+'command-source-hashes.json','utf8')).entries;
// Private experiment only: protected RuntimeArt.tsx is NOT edited.
const plugin={name:'private-missing-bloom-disposal',enforce:'pre',transform(code,id){
 const path=id.replaceAll('\\','/');
 const route=historicalRoutes.find(entry=>path.endsWith('/'+entry.path));
 if(route){const bytes=readFileSync(beforeRoot+'source/'+route.path);if(createHash('sha256').update(bytes).digest('hex')!==route.sha256)throw Error('Private comparison route hash mismatch');return {code:bytes.toString('utf8'),map:null};}
 if(!id.replaceAll('\\','/').endsWith('/src/world/RuntimeArt.tsx'))return;
 const needle='pipeline?.bloom.dispose();';
 if(!code.includes(needle))throw Error('Bloom cleanup anchor absent');
 return {code:code.replace(needle,'pipeline?.bloom.materialHighPassFilter.dispose();'+needle),map:null};
}};
export default mergeConfig(original,{plugins:[plugin],build:{outDir:'review/character-life-memory-command-2026-10-11/private-production-bloom-candidate-v2',emptyOutDir:false},preview:{host:'127.0.0.1',port:1424,strictPort:true}});
