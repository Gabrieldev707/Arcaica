import {readFile,writeFile} from 'node:fs/promises';
const file='public/assets/arcadia/manifest.json',manifest=JSON.parse(await readFile(file,'utf8')),qa=JSON.parse(await readFile('review/corrective-visual/assets/qa.json','utf8'));
for(const record of qa.records){const index=manifest.assets.findIndex(a=>a.asset===record.asset);if(index<0)throw new Error(record.asset);manifest.assets[index]={...manifest.assets[index],...record};}
await writeFile(file,JSON.stringify(manifest,null,2)+'\n');
