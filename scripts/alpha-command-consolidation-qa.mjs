import fs from 'node:fs';import crypto from 'node:crypto';import path from 'node:path';
const out='review/alpha-consolidation',results=[];
const check=(name,pass,detail)=>{results.push({name,pass:!!pass,detail});if(!pass)throw new Error(name);};
const read=file=>{const b=fs.readFileSync(file);return {b,json:JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString())};};
const fresh=read('public/assets/arcadia/alpha-consolidation-command.glb'),original=read('public/assets/arcadia/room-command.glb');
const baseline=JSON.parse(fs.readFileSync(`${out}/baseline.json`));
for(const file of ['assets/blender/build_arcadia_assets.py','assets/blender/finish_habitat.py','assets/blender/command_final_art.py','assets/blender/room-command.blend','public/assets/arcadia/room-command.glb']){
 const expected=baseline.find(e=>e.path===file);const hash=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');check(`Original remains byte-identical: ${file}`,!!expected&&hash===expected.sha256);
}
const chairs=fresh.json.nodes.filter(n=>/Strategy chair|operator chair/.test(n.name)),strategy=chairs.filter(n=>n.name.startsWith('Strategy chair')),operators=chairs.filter(n=>n.name.includes('operator chair'));
check('Exactly 4 retained strategy chairs',strategy.length===4&&strategy.map(n=>n.name).sort().join('|')===[1,2,4,5].map(i=>`Strategy chair ${i}`).join('|'),strategy.map(n=>n.name));
check('All 3 approved operator chairs retained',operators.length===3,operators.map(n=>n.name));
const root=fresh.json.nodes.find(n=>n.name==='CommandRoom'),oldRoot=original.json.nodes.find(n=>n.name==='CommandRoom');
for(const key of ['unit','table_height_m','table_diameter_m','ceiling_height_m','visual_reference'])check(`Approved architectural metadata retained: ${key}`,root.extras[key]===oldRoot.extras[key],root.extras[key]);
const audit=JSON.parse(fs.readFileSync(`${out}/staging-command/chair-audit.json`));
check('Removed indices 0 and 3 only',audit.removed.length===2&&audit.removed.map(e=>e.name).join('|')==='Strategy chair 0|Strategy chair 3',audit.removed);
check('Same approved chair ring radius',audit.retained.filter(e=>e.name.startsWith('Strategy')).every(e=>Math.abs(Math.hypot(e.x,e.z)-1.43)<.00001),audit.retained);
const triangles=j=>j.meshes.reduce((s,m)=>s+m.primitives.reduce((p,v)=>p+j.accessors[v.indices].count/3,0),0);
const stats={bytes:fresh.b.length,meshes:fresh.json.meshes.length,materials:fresh.json.materials.length,textures:fresh.json.textures?.length??0,triangles:triangles(fresh.json),previousTriangles:triangles(original.json),oldBytes:original.b.length};
check('Variant geometry does not grow approved Command',stats.triangles<=stats.previousTriangles,stats);
const result={generatedAt:new Date().toISOString(),results,stats};fs.writeFileSync(path.join(out,'command-consolidation-qa.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
