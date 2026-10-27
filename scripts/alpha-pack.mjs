import {readFile,writeFile} from 'node:fs/promises';
const path='public/assets/arcadia/manifest.json',manifest=JSON.parse(await readFile(path,'utf8')),entries=JSON.parse(await readFile('review/sector-alpha/staging/metadata.json','utf8'));
manifest.assets=manifest.assets.filter(e=>!entries.some(n=>n.asset===e.asset)).concat(entries);manifest.alphaPass={date:'2026-10-04',scope:'Presentation-only Alpha habitat, no new Rooms/routes',originalFinalArt:'Preserved',domeRadius:18.1};
await writeFile(path,JSON.stringify(manifest,null,2));console.log(`Manifest: ${manifest.assets.length} original + versioned visual assets`);
