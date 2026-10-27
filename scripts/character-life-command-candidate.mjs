import {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance} from './frontend-completion-geometry.mjs';
import {loadLifeModules} from './character-life-test-loader.mjs';
import {writeFile} from 'node:fs/promises';
const {commandPresentation}=await loadLifeModules(['src/world/commandPresentation.ts']);
const {travelEase}=commandPresentation;
const candidates=[[[.6,2.35],[.9,1.6],[.9,.9],[1.72,.9],[.9,.9],[.6,1.75],[.6,2.35]],[[-1.65,1.75],[-1.72,.85],[-1.65,1.75],[-.6,1.75],[-.6,2.35],[-.6,1.75],[-1.65,1.75]]];
const body=await loadGLB('public/assets/arcadia/decor-agent.glb'),parts=furnitureBounds(await loadGLB('public/assets/arcadia/completion-v3-command.glb'));
const {fixtures}=await loadLifeModules(['src/support/fixtures.ts']);
const bot=fixtures.createSupportBots().find(b=>b.kind==='GIT'),anchor=bot.location.anchor;
const git=worldBodyBounds({x:anchor[0]+8.827619,y:anchor[1],z:anchor[2]+6.811435,yaw:-2.22,scale:3.25},await loadGLB('public/assets/arcadia/identity-user-v2-git.glb'));
const lanes=candidates.map(points=>points.slice(1).flatMap((b,i)=>Array.from({length:40},(_,j)=>{const a=points[i],u=travelEase(j/39);return worldBodyBounds({x:a[0]+(b[0]-a[0])*u,z:a[1]+(b[1]-a[1])*u,y:.45,scale:2.703,yaw:Math.atan2(b[0]-a[0],b[1]-a[1])},body);})));let furniture=Infinity,other=Infinity,official=Infinity,worst;
for(const [lane,boxes]of lanes.entries())for(const [i,box]of boxes.entries()){official=Math.min(official,signedBoxClearance(box,git));for(const part of parts){const gap=signedBoxClearance(box,part.box);if(gap<furniture){furniture=gap;worst={lane,i,part:part.name};}}}
for(const a of lanes[0])for(const b of lanes[1])other=Math.min(other,signedBoxClearance(a,b));
const result={scope:'Candidate geometry audit only, not actual app proof',candidates,furniture,other,official,worst};await writeFile('review/character-life-memory-command-2026-10-11/regressions/command-candidate.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
