import {readFile, readdir, writeFile, mkdir, copyFile, lstat, access} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve, relative, join, dirname, extname, basename, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

// Packages existing files only; no old QA defaults, app invocation or ZIP overwrites.
const root=resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args=process.argv.slice(2);
if(args.some((arg,i)=>arg!=='--include-assets'&&arg!=='--gallery'&&args[i-1]!=='--gallery')) throw new Error('Usage: node scripts/package-alpha-final-review.mjs [--gallery review/alpha-final/comparison.html] [--include-assets]');
const galleryIndex=args.indexOf('--gallery');
if(galleryIndex>=0&&!args[galleryIndex+1]) throw new Error('--gallery requires a file');
const source=join(root,'review/alpha-final');
const gallery=resolve(root,galleryIndex>=0?args[galleryIndex+1]:'review/alpha-final/comparison.html');
if(dirname(gallery)!==source||!/^comparison(?:-[\w-]+)?\.html$/.test(basename(gallery))) throw new Error('Gallery must be a generated comparison HTML directly in review/alpha-final');
const docs=['ALPHA_FINAL_PASS.md','QA_ALPHA_FINAL.md','PERFORMANCE_ALPHA_FINAL.md'];
const handoff=join(root,'ARCADIA_UI_HANDOFF_v0.2/ARCADIA_UI_HANDOFF_v0.2');
const referenceDirs=['00_README','02_UI_APPROVED','03_AGENT_CANONICAL','04_NAVE_PRODUCTION','07_PROMPT'];
for(const path of [gallery,join(source,'capture.json'),join(source,'approved-target.png'),join(source,'legacy-output-incident.json'),...docs.map(doc=>join(root,'docs',doc)),join(root,'ARCADIA_CANONICAL_DOCS_v0.1'),...referenceDirs.map(name=>join(handoff,name))]) await access(path);
const capture=JSON.parse(await readFile(join(source,'capture.json'),'utf8'));
if(capture.shots?.length!==16) throw new Error('Final capture must list 16 shots.');
for(const shot of capture.shots){if(!/^[a-z0-9-]+$/.test(shot.name))throw new Error('Invalid capture name');await access(join(source,'screenshots',shot.name+'.png'));}
for(const video of ['visual-walkthrough.webm','command-routines.webm','airlock-proximity.webm'])await access(join(source,'video',video));

const base=join(root,'entregas');
await mkdir(base,{recursive:true});
let folder=join(base,'Arcadia-Alpha-Final-2026-10-04');
for(let suffix=0;;suffix++) {
  folder=join(base,'Arcadia-Alpha-Final-2026-10-04'+(suffix?`-${suffix}`:''));
  try{await access(folder+'.zip');continue;}catch(error){if(error.code!=='ENOENT')throw error;}
  try{await mkdir(folder);break;}catch(error){if(error.code!=='EEXIST')throw error;}
}
const allowed=new Set(['.png','.jpg','.jpeg','.webp','.svg','.webm','.json','.md','.txt','.log','.html','.pdf','.docx']);
const blockedPart=/^(?:staging(?:[-_].*)?|__pycache__|node_modules|\.git|\.aws|\.codex|\.agents|unit(?:[-_].*)?)$/i;
const blockedName=/(?:^\.env(?:\.|$)|credentials?|secrets?|tokens?\.json|id_rsa|\.pem$|\.key$)/i;
const excluded=[];
async function copyTree(from,to,assets=false){
  const entries=(await readdir(from,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name));
  for(const entry of entries){
    const input=join(from,entry.name),output=join(to,entry.name);
    if(entry.isSymbolicLink())throw new Error(`Refusing symlink: ${relative(root,input)}`);
    if(blockedPart.test(entry.name)||blockedName.test(entry.name)||/^page@.*\.webm$/.test(entry.name)){excluded.push(relative(root,input).replaceAll('\\','/'));continue;}
    if(entry.isDirectory()){await copyTree(input,output,assets);continue;}
    if(!entry.isFile())continue;
    if(!(assets?extname(entry.name)==='.glb':allowed.has(extname(entry.name).toLowerCase()))){excluded.push(relative(root,input).replaceAll('\\','/'));continue;}
    await mkdir(dirname(output),{recursive:true});await copyFile(input,output,constants.COPYFILE_EXCL);
  }
}
await copyTree(source,join(folder,'review/alpha-final'));
for(const doc of docs){await mkdir(join(folder,'docs'),{recursive:true});await copyFile(join(root,'docs',doc),join(folder,'docs',doc),constants.COPYFILE_EXCL);}
await copyTree(join(root,'ARCADIA_CANONICAL_DOCS_v0.1'),join(folder,'referencias/documentacao-canonica'));
for(const name of referenceDirs)await copyTree(join(handoff,name),join(folder,'referencias/handoff',name));
await copyFile(join(source,'approved-target.png'),join(folder,'referencias/TARGET_APROVADO.png'),constants.COPYFILE_EXCL);
if(args.includes('--include-assets')){
  const assetDir=join(root,'public/assets/arcadia');
  for(const name of (await readdir(assetDir)).sort())if((name.startsWith('alpha-final')||name==='agent-canonical.glb')&&name.endsWith('.glb')){
    const input=join(assetDir,name);if((await lstat(input)).isSymbolicLink())throw new Error('Refusing asset symlink');
    await mkdir(join(folder,'assets'),{recursive:true});await copyFile(input,join(folder,'assets',name),constants.COPYFILE_EXCL);
  }
}
const galleryLink='review/alpha-final/'+basename(gallery);
const write=(name,body)=>writeFile(join(folder,name),body,{flag:'wx'});
await write('ABRIR_GALERIA.html',`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${galleryLink}"><title>Arcádia · Alpha Final</title><a href="${galleryLink}">Abrir galeria offline</a></html>`);
await write('README.md',`# Arcádia — Alpha Final / pacote de revisão\n\nSnapshot de evidências existentes, preparado em ${new Date().toISOString()}. Extraia o pacote inteiro e abra ABRIR_GALERIA.html no Chrome/Edge. Funciona offline, sem servidor, instalação ou dependência de CDN.\n\n- A galeria apresenta as 16 capturas finais, comparações com imagens anteriores preservadas e três vídeos WebM originais.\n- Os três documentos em docs explicam o passe, QA, contratos, hashes, performance e limites. Os JSONs e logs em review/alpha-final são evidência bruta; a presença de arquivos de falhas históricas não deve ser confundida com a classificação final.\n- referencias contém documentação canônica e o handoff aprovado, além do target. A prioridade é documentação canônica > referências aprovadas > prompt > interpretação.\n- MANIFESTO_SHA256.json permite verificar todos os arquivos do pacote, exceto o próprio manifesto.\n\n## Limites e integridade\n\nEste é um pacote para análise, não um instalador ou aplicativo completo, e não autoriza implementação. O visual não é declarado 100% fiel ao benchmark. Laboratório e Ateliê permanecem simplificados. HIGH e BALANCED são escolhas manuais; consulte as métricas reais e as condições de medição. Os contratos/Core dos Blocos 01–03 são preservados conforme os registros de hashes e regressão; este empacotador não gera PASS ou aprovação estética.\n\nO incidente de 28 saídas históricas do Foundation QA sobrescritas é documentado honestamente em docs/QA_ALPHA_FINAL.md e review/alpha-final/legacy-output-incident.json. Não há PASS retroativo nem recuperação presumida dos bytes antigos.\n\nStaging, BLEND, caches, node_modules, cópias WebM page@ duplicadas e arquivos com nomes de credenciais foram excluídos. Nenhuma credencial é necessária para abrir a galeria. ${args.includes('--include-assets')?'A pasta assets contém GLBs alpha-final e Agent canônico para auditoria do pipeline; não constitui distribuição executável.':'GLBs não foram incluídos nesta variante do pacote.'}\n\nPara outro agente, leia PARA_O_AGENTE.md. Os prompts históricos nas referências são contexto; não ampliam a autorização atual.\n`);
await write('PARA_O_AGENTE.md',`# Revisão independente — Arcádia / Alpha Final\n\nFaça somente uma análise das evidências. Este documento não autoriza editar código/assets, executar integrações ou iniciar outro bloco. A documentação canônica e as referências aprovadas prevalecem; não reinvente o design para aproximá-lo de uma interpretação nova.\n\n1. Leia README.md, docs/ALPHA_FINAL_PASS.md, docs/QA_ALPHA_FINAL.md e docs/PERFORMANCE_ALPHA_FINAL.md.\n2. Consulte referencias/documentacao-canonica, referencias/handoff e TARGET_APROVADO.png.\n3. Abra ABRIR_GALERIA.html. Examine todas as 16 capturas e os três vídeos. Compare apenas imagens realmente preservadas; pose/câmera/luz podem diferir.\n4. Verifique capture.json, os QA/contratos/hashes e as métricas de performance em review/alpha-final. Não confunda capturas com aprovação visual, browser QA com Tauri nativo ou resultado histórico com resultado atual.\n5. Considere explicitamente o incidente de 28 saídas do Foundation QA sobrescritas; leia o registro original e o relatório final.\n\nAvalie fidelidade, proporção, materiais, iluminação, arquitetura, vegetação, legibilidade e motion. Separe expressão cosmética de Presence operacional. Laboratório/Ateliê são simplificados; HIGH/BALANCED são manuais; o visual não declara 100% de equivalência ao benchmark. Core e Blocos 01–03 devem manter seus contratos.\n\nRetorne achados por severidade, com arquivo/imagem/vídeo, observação, impacto e recomendação limitada ao escopo. Distinga fatos, inferências e o que não pode verificar sem executar o aplicativo completo. Não declare novos PASS, fidelidade total ou autorização de implementação.\n`);
await write('CONTEUDO_EXCLUIDO.json',JSON.stringify({scope:'File selection only; not a secret-content scan or QA verdict.',paths:excluded.sort()},null,2));

async function walk(dir){const paths=[];for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())paths.push(...await walk(path));else paths.push(path);}return paths.sort();}
// Validate local links of the selected gallery, including relative document links.
const html=await readFile(join(folder,galleryLink),'utf8');
for(const match of html.matchAll(/(?:href|src)="([^"#]+)"/g)){
  const target=match[1];if(/^(?:https?:|data:|javascript:)/i.test(target))throw new Error(`Unexpected non-local gallery link: ${target}`);
  const local=resolve(dirname(join(folder,galleryLink)),decodeURIComponent(target));
  if(!local.startsWith(folder+sep))throw new Error(`Gallery link escapes package: ${target}`);
  await access(local);
}
const records=[];
for(const path of await walk(folder)){const bytes=await readFile(path);records.push({path:relative(folder,path).replaceAll('\\','/'),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
await write('MANIFESTO_SHA256.json',JSON.stringify({createdAt:new Date().toISOString(),scope:'Every packaged file except this manifest; integrity inventory, not a QA verdict.',files:records},null,2));
console.log(JSON.stringify({folder,gallery:join(folder,galleryLink),zipSuggested:folder+'.zip',zipCreated:false,files:records.length+1,bytesExcludingManifest:records.reduce((sum,file)=>sum+file.bytes,0),scope:'Portable review bundle only. Existing deliveries untouched.'},null,2));
