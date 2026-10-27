import {readFile,writeFile} from 'node:fs/promises';
const root='review/frontend-completion-2026-10-06';
function inspect(bytes){const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString().trim());return{bytes:bytes.length,meshes:json.meshes?.length??0,materials:json.materials?.length??0,textures:json.textures?.length??0,triangles:(json.meshes??[]).reduce((n,m)=>n+m.primitives.reduce((s,p)=>s+(p.indices!==undefined?json.accessors[p.indices].count:json.accessors[p.attributes.POSITION].count)/3,0),0)};}
const manifest=JSON.parse(await readFile('public/assets/arcadia/manifest.json','utf8')),rows=[];
for(const room of ['atelier','lab','academy','workshop','command','access','envelope']){
 const records=manifest.assets.filter(a=>JSON.stringify(a).includes(`-${room}.glb`)&&JSON.stringify(a).includes('completion-v')),last=records.at(-1);if(!last)throw new Error(`Missing ${room} manifest entry`);
 const path=Object.values(last).find(v=>typeof v==='string'&&v.endsWith('.glb'));const current=path.startsWith('/assets/')?'public'+path:path;
 const baseline=room==='envelope'?'public/assets/arcadia/alpha-finish-room-shell.glb':`public/assets/arcadia/decor-v2-${room}.glb`;
 const before=inspect(await readFile(baseline)),after=inspect(await readFile(current));rows.push({room,current,baseline,before,after,deltaTriangles:after.triangles/before.triangles-1,deltaMeshes:after.meshes/before.meshes-1});
}
await writeFile(`${root}/performance/asset-inventory.json`,JSON.stringify({rows,scope:'Unique GLB geometry/material/textures, distinct from repeated frame submissions. Versioned append-only derivatives; no geometry quality removed for budgets.'},null,2));console.log(JSON.stringify(rows));
