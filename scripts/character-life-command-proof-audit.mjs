import {readFile,writeFile} from 'node:fs/promises';
import {Box3,Vector3} from 'three';
import {loadGLB,furnitureBounds,signedBoxClearance} from './frontend-completion-geometry.mjs';
const out=process.argv[2];if(!out)throw Error('Proof folder required');
const proof=JSON.parse(await readFile(out+'/qa.json','utf8'));
const obstacles=furnitureBounds(await loadGLB('public/assets/arcadia/completion-v3-command.glb'));
let minimum=Infinity,worst;
for(const [index,s]of proof.samples.entries())for(const row of s.rows){
 const offset=row.position.map((value,i)=>value-row.local[i]);
 const body=new Box3(new Vector3(...row.body.min.map((v,i)=>v-offset[i])),new Vector3(...row.body.max.map((v,i)=>v-offset[i])));
 for(const obstacle of obstacles){const clearance=signedBoxClearance(body,obstacle.box);if(clearance<minimum){minimum=clearance;worst={sample:index,id:row.id,wall:s.wall,obstacle:obstacle.name,island:obstacle.island};}}
}
const result={passed:proof.passed&&minimum>=0,source:'Actual animated body bounds from the continuous app proof, against connected-island/rail-triangle bounds of the unchanged authored Command GLB; room translation recovered from actual routine local/world positions. Conservative AABB test, no substitute for human visual review.',minimumFurnitureClearanceMetres:minimum,worst,samples:proof.samples.length,observedPairMinimumMetres:Math.min(...proof.samples.map(s=>s.bodyClearanceMetres)),pairScope:'Simultaneous actual recorded poses only; arbitrary independent route phases are a separate unit test.',scale:proof.samples[0].rows.map(row=>row.scale)};
await writeFile(out+'/'+(process.argv[3]??'furniture-clearance.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(!result.passed)process.exitCode=1;
