import {spawn} from 'node:child_process';
const port=process.env.ARCADIA_BENCH_PORT??'4181';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--outDir','review/performance/production-build','--host','127.0.0.1','--port',port,'--strictPort'],{stdio:'ignore'});
process.on('SIGINT',()=>{server.kill();process.exit(130)});
try{let ready=false;for(let n=0;n<80;n++){try{const response=await fetch(`http://127.0.0.1:${port}`,{signal:AbortSignal.timeout(1000)});if(response.ok){ready=true;break}}catch{/* preview is still starting */}await new Promise(r=>setTimeout(r,250))}if(!ready)throw Error('Production preview not ready');console.log('Production preview ready');const bench=spawn(process.execPath,['scripts/benchmark-production.mjs',`--url=http://127.0.0.1:${port}`,...process.argv.slice(2)],{stdio:'inherit'});process.exitCode=await new Promise((resolve,reject)=>{bench.on('exit',resolve);bench.on('error',reject)});}finally{server.kill()}
