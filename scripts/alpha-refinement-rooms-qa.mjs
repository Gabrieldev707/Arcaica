import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
const root=process.cwd(),out=path.join(root,'review/alpha-refinement/rooms');fs.mkdirSync(out,{recursive:true});
const results=[];
function check(name,condition,detail){results.push({name,pass:!!condition,detail});if(!condition)throw new Error(name);}
const stats=[];
const physicalTriangles={};
for(const name of ['academy','workshop']){
 const file=path.join(root,`public/assets/arcadia/alpha-refinement-${name}.glb`),b=fs.readFileSync(file),json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 const binStart=20+b.readUInt32LE(12)+8,bin=b.subarray(binStart);
 const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];let radius=0,entryIntrusions=0,triangles=0;
 const solid=[];
 for(const mesh of json.meshes)for(const primitive of mesh.primitives){
  triangles+=json.accessors[primitive.indices].count/3;
  const a=json.accessors[primitive.attributes.POSITION],v=json.bufferViews[a.bufferView],start=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??12;
  for(let i=0;i<a.count;i++){const xyz=[0,1,2].map(j=>bin.readFloatLE(start+i*stride+j*4));xyz.forEach((p,j)=>{bounds[j]=Math.min(bounds[j],p);bounds[j+3]=Math.max(bounds[j+3],p);});radius=Math.max(radius,Math.hypot(xyz[0],xyz[2]));if(Math.abs(xyz[0])<.71&&xyz[2]>.72&&xyz[1]>.47)entryIntrusions++;}
  const ia=json.accessors[primitive.indices],iv=json.bufferViews[ia.bufferView],ip=(iv.byteOffset??0)+(ia.byteOffset??0),size=ia.componentType===5125?4:2;
  const index=n=>size===4?bin.readUInt32LE(ip+n*size):bin.readUInt16LE(ip+n*size);
  if(json.materials[primitive.material].alphaMode!=='BLEND')for(let i=0;i<ia.count;i+=3){const points=[0,1,2].map(j=>{const v=index(i+j);return [0,1,2].map(k=>bin.readFloatLE(start+v*stride+k*4));});if(Math.max(...points.map(v=>v[1]))<.505||Math.min(...points.map(v=>v[1]))>1.27)continue;solid.push(points);}
 }
 physicalTriangles[name]=solid;
 const info={name,bytes:b.length,meshes:json.meshes.length,materials:json.materials.length,textures:json.textures?.length??0,triangles,bounds,radius,entryIntrusions};stats.push(info);
 check(`${name}: valid Blender GLB source`,b.readUInt32LE(0)===0x46546c67&&b.readUInt32LE(4)===2&&fs.existsSync(path.join(root,`assets/blender/alpha-refinement-${name}.blend`)),info);
 check(`${name}: fits finished shell`,radius<2.65&&bounds[1]>.349&&bounds[4]<2.46,info);
 check(`${name}: front Agent approach remains clear`,entryIntrusions===0,info);
 check(`${name}: material batching and bounded geometry`,info.meshes<=12&&triangles<35000,info);
 check(`${name}: roughness/metal families differ`,json.materials.some(m=>m.name==='FinalRoomTitanium'&&m.pbrMetallicRoughness.metallicFactor>.7)&&json.materials.some(m=>m.name==='FinalRoomCeramic'&&m.pbrMetallicRoughness.metallicFactor<.1),info);
}
function extract(file,name){const text=fs.readFileSync(path.join(root,file),'utf8'),ast=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);const node=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text===name);if(!node)throw new Error(name);return ts.transpileModule(node.getText(ast).replace(/^export /,''),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;}
const runtime=vm.createContext({});vm.runInContext(extract('src/rooms/context.ts','roomContext')+extract('src/world/OperationalRoomArt.tsx','projectOperationalRoomState'),runtime);
const room={id:'room-w',accent:'#eca759',projectId:'project-w',connectorIds:[]},core={rooms:[room],agents:[{id:'agent-w',roomId:room.id,presence:'IDLE'}],missions:[],tasks:[],goals:[],findings:[],connectors:[]},command={emergency:'CLEAR',runs:[],permissions:[],artifacts:[]};
const snapshot=JSON.stringify({core,command}),project=()=>runtime.projectOperationalRoomState(room,core,command);
check('Projection standby uses existing Room accent',project().label==='STANDBY'&&project().color===room.accent,project());
for(const [presence,label] of Object.entries({OFFLINE:'OFFLINE',IDLE:'STANDBY',THINKING:'EM ANÁLISE',WORKING:'EM OPERAÇÃO',WAITING:'AGUARDA APROVAÇÃO',BLOCKED:'BLOQUEIO',ALERT:'ATENÇÃO',SUCCESS:'CONCLUÍDO',EXHAUSTED:'RECURSOS LIMITADOS'})){
 core.agents[0].presence=presence;const before=JSON.stringify({core,command});const state=project();
 check(`Canonical Presence ${presence}: visual projection and immutable`,state.label===label&&JSON.stringify({core,command})===before,state);
}
core.agents[0].presence='WORKING';check('Existing Presence WORKING projects operation',project().label==='EM OPERAÇÃO',project());
core.agents[0].presence='THINKING';check('Existing Presence THINKING projects analysis',project().label==='EM ANÁLISE'&&project().color==='#b89ae9',project());
core.agents[0].presence='BLOCKED';check('Existing Presence BLOCKED projects blocker',project().label==='BLOQUEIO',project());
core.agents[0].presence='IDLE';command.permissions.push({id:'p',status:'PENDING',projectId:room.projectId});check('Scoped existing Permission projects ASK attention',project().label==='AGUARDA APROVAÇÃO'&&project().permissions===1,project());
command.emergency='PAUSED';check('Emergency takes priority and freezes visual animation',project().paused&&project().label==='PAUSADO',project());
command.emergency='CLEAR';command.permissions=[];core.agents[0].presence='IDLE';project();check('Projection never writes Core or Command',JSON.stringify({core,command})===snapshot);
core.missions.push({id:'mission-w',title:'Montagem local existente',status:'ACTIVE',projectIds:[room.projectId],participantAgentIds:[]});check('Active existing Mission supplies real display title',project().mission==='Montagem local existente',project());
function moduleCode(file){return ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;}
const actions={exports:{}},occupation={exports:{}};
vm.runInNewContext(moduleCode('src/world/commandPresentation.ts'),{exports:actions.exports});
vm.runInNewContext(moduleCode('src/world/roomOccupationPresentation.ts'),{exports:occupation.exports,require:()=>actions.exports});
function segmentDistance(p,a,b){const dx=b[0]-a[0],dz=b[2]-a[2],u=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[2])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p.x-a[0]-u*dx,p.z-a[2]-u*dz);}
function triangleDistance(p,v){const cross=(a,b)=>((b[0]-a[0])*(p.z-a[2])-(b[2]-a[2])*(p.x-a[0]));const s=[cross(v[0],v[1]),cross(v[1],v[2]),cross(v[2],v[0])],area=(v[1][0]-v[0][0])*(v[2][2]-v[0][2])-(v[1][2]-v[0][2])*(v[2][0]-v[0][0]);if(Math.abs(area)>1e-10&&(s.every(x=>x>=0)||s.every(x=>x<=0)))return 0;return Math.min(segmentDistance(p,v[0],v[1]),segmentDistance(p,v[1],v[2]),segmentDistance(p,v[2],v[0]));}
for(const name of ['academy','workshop']){
 let minimum=Infinity,worst;const solids=physicalTriangles[name];
 for(let lane=0;lane<2;lane++)for(let t=0;t<=52;t+=.1){const p=occupation.exports.roomOccupationSample(name.toUpperCase(),lane,t,'IDLE');for(const v of solids){const d=triangleDistance(p,v);if(d<minimum){minimum=d;worst={lane,time:t,x:p.x,z:p.z,triangle:v};}}}
 check(`${name}: both full-cycle occupation paths clear actual solid triangle projections`,minimum>.28,{minimumMetres:minimum,bodyRadius:.28,solidTriangles:solids.length,worst});
 stats.find(x=>x.name===name).routineClearance=minimum;
}
const result={generatedAt:new Date().toISOString(),results,assets:stats};fs.writeFileSync(path.join(out,'operational-rooms-qa.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));


