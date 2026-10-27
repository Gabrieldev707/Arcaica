import {readFile,writeFile,readdir,mkdir,copyFile,stat,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {spawn} from 'node:child_process';
const root='review/character-life-memory-command-2026-10-11';
const hash=async path=>{const h=createHash('sha256');for await(const b of createReadStream(path))h.update(b);return h.digest('hex');};
async function walk(dir){const result=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory()){if(!e.name.startsWith('private-production'))result.push(...await walk(p));}else if(e.isFile()&&!p.endsWith('/heap-growth.json'))result.push(p);}return result;}
const status=JSON.parse(await readFile(root+'/review-status.json','utf8')),memory=JSON.parse(await readFile(root+'/memory/corrected-extended/results.json','utf8'));
if(status.visual!=='WAITING_FOR_GABRIEL_REVIEW'||status.humanVisualApproval||!memory.completed)throw Error('Review status or experiment incomplete');
const media=JSON.parse(await readFile(root+'/'+(status.mediaEvidence??'regressions/media/qa.json'),'utf8'));
if(!media.passed)throw Error('Media validation missing or failed');
const files=(await walk(root)).filter(path=>path!==root+'/delivery.json'),source=['src/world/characterLife/OwnedAttachment.tsx','src/world/characterLife/FaceDisplay.tsx','src/world/characterLife/Propulsion.tsx','src/support/SupportActionProps.tsx','src/world/RuntimeArt.tsx','src/world/World.tsx','src/world/circulationPresentation.ts','src/world/completion/roomPresentation.ts','docs/superpowers/plans/2026-10-07-character-life-motion.md','docs/superpowers/specs/2026-10-07-character-life-motion-design.md','.superpowers/sdd/2026-10-07-character-life-motion/progress.md'];
for(const e of await readdir('scripts'))if(e.startsWith('character-life-')&&/memory-|heap-|command-|runtime-cleanup|owned-attachment|bloom-disposal|preservation/.test(e))source.push('scripts/'+e);
let version=1,folder;for(;;version++){folder='entregas/Arcadia-T14-Memory-Command-2026-10-11-v'+version;try{await access(folder);}catch{break;}}await mkdir(folder,{recursive:false});
for(const p of files){const target=folder+'/'+p.slice(root.length+1);await mkdir(target.slice(0,target.lastIndexOf('/')),{recursive:true});await copyFile(p,target);}
for(const p of source){const target=folder+'/source-snapshot/'+p;await mkdir(target.slice(0,target.lastIndexOf('/')),{recursive:true});await copyFile(p,target);}
const manifest=[];for(const p of await walk(folder))manifest.push({path:p.slice(folder.length+1),bytes:(await stat(p)).size,sha256:await hash(p)});
await writeFile(folder+'/manifest.json',JSON.stringify({visual:status.visual,humanVisualApproval:false,memoryGate:status.memoryGate,t14:status.t14,commandTwoAgentProof:status.commandTwoAgentProof,independentReview:status.independentReview,independentReviewComplete:false,previousImmutablePackage:'Arcadia-Character-Life-2026-10-07-Review-Pending-v2.zip',scope:'Small supplement; duplicated private build/static assets and unsanitized native-DOM heap report excluded; originals remain preserved in workspace.',files:manifest},null,2));
const zip=folder+'.zip',exit=await new Promise((resolve,reject)=>{const child=spawn('C:/Users/gabriel/AppData/Local/Programs/Python/Python312/python.exe',['scripts/character-life-archive.py',folder,zip],{windowsHide:true,stdio:'inherit'});child.once('error',reject);child.once('close',resolve);});if(exit!==0)throw Error('ZIP validation failed');
await writeFile(root+'/delivery.json',JSON.stringify({folder,zip,files:manifest.length,verified:true},null,2));console.log(JSON.stringify({folder,zip,files:manifest.length}));
