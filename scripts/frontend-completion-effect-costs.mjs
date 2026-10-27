import {spawn} from 'node:child_process';import {mkdir,writeFile} from 'node:fs/promises';
const option=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i<0?fallback:process.argv[i+1];};
const out=option('out','review/frontend-completion-2026-10-06/performance/costs');await mkdir(out,{recursive:true});
const cases=[['control',{}],['population',{population:false}],['agents',{agents:false}],['chassis',{chassis:false}],['drones',{drones:false}],['meteor',{meteor:false}],['display',{displayEffects:false}],...['glass','shadows','ao','bloom','environment','vegetation','shared'].map(x=>[x,{},x])],results=[];
for(const [name,mask,effect='none']of cases){
 const args=['scripts/frontend-completion-performance.mjs','--stage',`cost-${name}`,'--out',`${out}/${name}`,'--views',option('views','panorama'),'--profiles',option('profiles','HIGH,BALANCED,PERFORMANCE'),'--frames',option('frames','120,360'),'--viewport',option('viewport','1440x900'),'--repeats',option('repeats','2'),'--mask',JSON.stringify(mask),'--effect',effect];
 args.push('--phase-seconds','22.68');
 const child=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe']});let log='';child.stdout.on('data',b=>{log+=b;process.stdout.write(b);});child.stderr.on('data',b=>{log+=b;process.stderr.write(b);});const status=await new Promise(r=>child.on('close',r));await writeFile(`${out}/${name}.log`,log);results.push({name,status,mask,effect});await writeFile(`${out}/index.json`,JSON.stringify({results,scope:'Independent ablations. Shared geometry is hidden only in this disposable browser. Costs interact and are not additive.'},null,2));if(status!==0)throw new Error(`${name} diagnostic failed`);
}
