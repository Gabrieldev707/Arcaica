import {readFile,writeFile,mkdir} from 'node:fs/promises';
const names=['runtime-qa','support-execution-qa','room-motion-qa','navigation-qa','pointer-qa','nucleus-qa','rooms-qa'];
for(const n of names){let s=await readFile(`scripts/corrective-${n}.mjs`,'utf8');s=s.replaceAll('review/corrective-visual','review/final-alpha-polish/regressions');for(const a of ['command','workshop','academy','agent-bay','agent','git'])s=s.replaceAll(`corrective-${a}`,`polish2-${a}`);await writeFile(`scripts/polish2-${n}.mjs`,s);}
await mkdir('review/final-alpha-polish/regressions/functional',{recursive:true});
