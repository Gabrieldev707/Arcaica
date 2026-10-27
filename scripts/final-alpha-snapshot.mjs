import {readdir,readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const base='review/final-alpha-polish';
for(const d of ['before','iterations','final','human-review/screenshots','human-review/video','performance','regressions','assets'])await mkdir(`${base}/${d}`,{recursive:true});
const files=[];
async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=`${dir}/${e.name}`;if(e.isDirectory())await walk(p);else{const bytes=await readFile(p);files.push({path:p,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}}}
for(const dir of ['src','assets/blender','public/assets/arcadia','scripts','docs'])await walk(dir);
await writeFile(`${base}/before/hashes.json`,JSON.stringify(files,null,2));
await copyFile('public/assets/arcadia/manifest.json',`${base}/before/manifest.json`);
await writeFile(`${base}/REVIEW_STATUS.md`,'VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW\n');
await writeFile(`${base}/iterations/ledger.md`, `# Corrective Pass 2 — execução Native\n\nRuling: a especificação aprovada e o plano Native continuam válidos; o prompt de Gabriel é a correção vinculante deste passe. Agent Bay/ambientação/circulação foram expressamente incluídos no prompt atual. Nenhuma expansão funcional.\nRuling: checkout sem Git; snapshot SHA256 substitui commits/worktree. Fontes e evidências históricas preservadas.\nSequência: baseline → Command/Lab → Oficina articulada → Academia industrial → Ateliê → Bay → bots/rotas/portas → performance → QA/evidências → revisão técnica independente → Gabriel.\nCausa observada: braço exportado estático; chegada Maintenance usa offset fixo e orientação fixa.\n`);
console.log({snapshotFiles:files.length});
