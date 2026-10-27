import {readFile,writeFile} from 'node:fs/promises';
const out=process.argv[2];if(!out)throw Error('Folder required');
const {profile}=JSON.parse(await readFile(out+'/retained-allocation-profile.json','utf8')),rows=[];
function visit(node,stack=[]){const f=node.callFrame,path=stack.concat({name:f.functionName,url:f.url,line:f.lineNumber+1});if(node.selfSize>0)rows.push({selfBytes:node.selfSize,stack:path});for(const child of node.children??[])visit(child,path);}
visit(profile.head);rows.sort((a,b)=>b.selfBytes-a.selfBytes);
await writeFile(out+'/allocation-summary.json',JSON.stringify({scope:'Retained statistical allocation samples; not exact retained size or proof of a leak',sampledBytes:rows.reduce((sum,r)=>sum+r.selfBytes,0),top:rows.slice(0,60)},null,2));
console.log(JSON.stringify(rows.slice(0,15).map(r=>({bytes:r.selfBytes,leaf:r.stack.at(-1),parent:r.stack.at(-2)})),null,2));
