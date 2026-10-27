import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const out='review/corrective-visual/unit';await mkdir(out,{recursive:true});
for(const [dir,file] of [['world','commandPresentation'],['world','circulationPresentation'],['support','worldPresentation']]){
 const code=ts.transpileModule(await readFile(`src/${dir}/${file}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace("'./commandPresentation'","'./commandPresentation.mjs'");
 await writeFile(`${out}/${file}.mjs`,code);
}
const {circulationSample,doorwayProximity}=await import(`../${out}/circulationPresentation.mjs`);
const {supportPatrolPose}=await import(`../${out}/worldPresentation.mjs`);
// Regression: long quintic traversal looked stationary for seconds after departure.
test('circulating Agent visibly leaves the threshold in ten seconds',()=>{
 const a=circulationSample(0,0),b=circulationSample(0,10);
 assert.ok(Math.hypot(b.x-a.x,b.z-a.z)>3,'ten-second displacement must be legible');
 assert.ok(b.speed>.35&&b.speed<2.5,'travel remains controlled');
});
test('Drone covers its first patrol leg within twenty seconds without teleporting',()=>{
 const p=supportPatrolPose('DRONE',20);
 assert.ok(p.segment>=1,'first leg is over');
 let previous=supportPatrolPose('DRONE',0).position;
 for(let t=.05;t<160;t+=.05){const s=supportPatrolPose('DRONE',t);assert.ok(s.position.every(Number.isFinite));assert.ok(Math.hypot(...s.position.map((v,i)=>v-previous[i]))<.15);previous=s.position;}
});
test('door proximity opens across its throat and closes after crossing, ignores altitude and adjacent lanes',()=>{
 const near=p=>doorwayProximity?.(p,{x:0,z:20,angle:0},false)??false;
 assert.equal(near({x:0,y:.7,z:18.5}),true);
 assert.equal(near({x:0,y:.7,z:23}),false);
 assert.equal(near({x:0,y:5.8,z:20}),false);
 assert.equal(near({x:2.8,y:.7,z:20}),false);
});
