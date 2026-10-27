import {readFile,writeFile} from 'node:fs/promises';
const path='public/assets/arcadia/manifest.json',manifest=JSON.parse(await readFile(path,'utf8'));
for(const source of ['review/alpha-consolidation/staging/architecture-metadata.json','review/alpha-consolidation/staging-rooms/metadata.json','review/alpha-consolidation/staging-command/metadata.json'])for(const asset of JSON.parse(await readFile(source,'utf8'))){const index=manifest.assets.findIndex(a=>a.asset===asset.asset);if(index<0)manifest.assets.push(asset);else manifest.assets[index]=asset;}
await writeFile(path,JSON.stringify(manifest,null,2)+'\n');console.log(`Asset manifest: ${manifest.assets.length} versioned assets.`);
