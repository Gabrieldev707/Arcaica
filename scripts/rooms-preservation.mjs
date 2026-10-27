import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import ts from 'typescript';
const hash=text=>createHash('sha256').update(text).digest('hex').toUpperCase();
const baseline=JSON.parse((await readFile('review/block-03/baseline-hashes.json','utf8')).replace(/^\uFEFF/,''));
const integration=['src/App.tsx','src/world/World.tsx'];const files=[];
for(const entry of baseline){const path=entry.Path.replaceAll('\\','/');const local=path.slice(path.indexOf('/src/')+1);const allowed=integration.includes(local);const current=hash(await readFile(path));const unchanged=current===entry.Hash;files.push({path,unchanged,baseline:entry.Hash,current,approvedIntegration:allowed});if(!allowed)assert.ok(unchanged,`Protected file changed: ${path}`);}
const oldWorld=ts.createSourceFile('World.tsx',await readFile('review/block-03/baseline/World.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const currentWorld=ts.createSourceFile('World.tsx',await readFile('src/world/World.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const functions=['Box','Ring','Cylinder','Plant','Screen','RoomProxy','Nucleus','Scene'];
const geometry=functions.map(name=>{const before=oldWorld.statements.find(s=>ts.isFunctionDeclaration(s)&&s.name?.text===name)?.getText().replaceAll('\r\n','\n');const after=currentWorld.statements.find(s=>ts.isFunctionDeclaration(s)&&s.name?.text===name)?.getText().replaceAll('\r\n','\n');assert.ok(before&&after&&before===after,`Approved world composition changed: ${name}`);return {function:name,unchanged:true,hash:hash(after)};});
const result={files,geometry,protectedUnchanged:files.filter(f=>!f.approvedIntegration&&f.unchanged).length};await writeFile('review/block-03/preservation.json',JSON.stringify(result,null,2));console.log(JSON.stringify({protectedUnchanged:result.protectedUnchanged,worldFunctionsUnchanged:geometry.length},null,2));
