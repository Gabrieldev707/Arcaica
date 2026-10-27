import {readdir,readFile,writeFile,mkdir,copyFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const review='review/room-decoration-2026-10-06',delivery='entregas/Arcadia-Room-Decoration-2026-10-06-Review-v1',zip=delivery+'.zip';
for(const path of [delivery,zip]){let exists=true;try{await access(path);}catch{exists=false;}assert.ok(!exists,`Preserve existing ${path}`);}
await mkdir(delivery,{recursive:true});const manifest=[];
async function copy(source,target){await mkdir(target.slice(0,target.lastIndexOf('/')),{recursive:true});await copyFile(source,target);const bytes=await readFile(target);manifest.push({path:target.slice(delivery.length+1),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
async function tree(source,target){for(const e of await readdir(source,{withFileTypes:true})){const s=`${source}/${e.name}`,t=`${target}/${e.name}`;if(e.isDirectory())await tree(s,t);else await copy(s,t);}}
await tree(review,delivery);
const assetQA=JSON.parse(await readFile(`${review}/assets/qa.json`,'utf8')),robotQA=JSON.parse(await readFile(`${review}/assets/robot-qa.json`,'utf8'));
for(const a of [...assetQA.records,...robotQA.records]){await copy(`public${a.file}`,`${delivery}/implementation/public${a.file}`);await copy(a.source,`${delivery}/implementation/${a.source}`);}
await copy('public/assets/arcadia/branding/GitHub_User_Approved.png',`${delivery}/implementation/public/assets/arcadia/branding/GitHub_User_Approved.png`);
const audit=JSON.parse(await readFile(`${review}/regressions/preservation.json`,'utf8'));
for(const path of audit.changed.filter(p=>p.startsWith('src/')))await copy(path,`${delivery}/implementation/${path}`);
await copy('src/world/RoomAccessArt.tsx',`${delivery}/implementation/src/world/RoomAccessArt.tsx`);
for(const e of await readdir('assets/blender'))if(e.endsWith('.py')&&/decoration/.test(e))await copy(`assets/blender/${e}`,`${delivery}/implementation/assets/blender/${e}`);
for(const e of await readdir('scripts'))if(e.endsWith('.mjs')&&/^(room-decoration|decor-reg)/.test(e))await copy(`scripts/${e}`,`${delivery}/implementation/scripts/${e}`);
await writeFile(`${delivery}/IMPLEMENTATION_SCOPE.md`,'Snapshot de fontes/GLB/Blend modificados para análise. Não é cópia executável completa do app; depende do projeto C:\\Dev\\Arcaica e dos helpers/assets originais preservados. comparison.html funciona offline neste pacote. Nenhum segredo/configuração privada incluído.\n');
await writeFile(`${delivery}/package-manifest.json`,JSON.stringify({at:new Date().toISOString(),visualStatus:'WAITING_FOR_GABRIEL_REVIEW',scope:'Complete current review folder plus active visual derivatives and changed source subset',files:manifest},null,2));
const py="import pathlib,zipfile,sys; root=pathlib.Path(sys.argv[1]); z=zipfile.ZipFile(sys.argv[2],'x',zipfile.ZIP_DEFLATED,compresslevel=6); [z.write(p,p.relative_to(root).as_posix()) for p in root.rglob('*') if p.is_file()]; z.close()";
const result=spawnSync('C:/Users/gabriel/AppData/Local/Programs/Python/Python312/python.exe',['-c',py,delivery,zip],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);
const verified=spawnSync('C:/Users/gabriel/AppData/Local/Programs/Python/Python312/python.exe',['-c',"import zipfile,json,hashlib,sys; z=zipfile.ZipFile(sys.argv[1]); m=json.loads(z.read('package-manifest.json')); bad=[f['path'] for f in m['files'] if hashlib.sha256(z.read(f['path'])).hexdigest()!=f['sha256']]; assert not bad,bad; assert z.testzip() is None; print(json.dumps({'passed':True,'checked':len(m['files'])}))",zip],{encoding:'utf8'});assert.equal(verified.status,0,verified.stderr);
const data=await readFile(zip);await writeFile(`${review}/regressions/package-qa.json`,JSON.stringify({at:new Date().toISOString(),passed:true,verification:JSON.parse(verified.stdout),folder:delivery,zip,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')},null,2));console.log(verified.stdout,zip,data.length);
