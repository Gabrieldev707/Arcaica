import {readFile,writeFile} from 'node:fs/promises';
const root=process.argv[2];if(!root)throw Error('Diagnostic folder required');
const data=JSON.parse(await readFile(root+'/heap-growth.json','utf8')),groups=new Map();
for(const row of data.delta){const key=row.key.startsWith('native:<')?'native:DOM '+(row.key.match(/^native:<([a-zA-Z0-9]+)/)?.[1]??'element'):row.key;const entry=groups.get(key)??{key,before:{count:0,bytes:0},after:{count:0,bytes:0},countDelta:0,bytesDelta:0};for(const side of ['before','after'])for(const field of ['count','bytes'])entry[side][field]+=row[side][field];entry.countDelta+=row.countDelta;entry.bytesDelta+=row.bytesDelta;groups.set(key,entry);}
data.delta=[...groups.values()].sort((a,b)=>b.bytesDelta-a.bytesDelta);
for(const path of data.paths)path.containsConditionalWeakMapEdge=path.path.some(p=>p.edge?.includes('part of key'));
data.scope+=' Native DOM HTML names replaced by element-tag classes. Paths containing conditional WeakMap ephemeron edges are flagged and do not alone prove strong retention.';
await writeFile(root+'/heap-growth-sanitized.json',JSON.stringify(data,null,2));
