import {chromium} from '@playwright/test';
const b=await chromium.connectOverCDP(process.env.ARCADIA_QA_CDP??'http://127.0.0.1:9361');const p=b.contexts()[0].pages()[0];
console.log(await p.evaluate(async()=>{const invoke=window.__TAURI_INTERNALS__.invoke;const id=await invoke('plugin:app|identifier');if(id!=='local.arcadia.masterloopqa')throw Error('QA required');const m=await import('/src/core/store.ts');m.actions.navigate('tasks');const monitors=await invoke('monitoring_request',{input:{action:'list'}});for(const monitor of monitors)if(monitor.enabled)await invoke('monitoring_request',{input:{action:'setEnabled',sourceId:monitor.sourceId,enabled:false}});return{monitors,worldPaused:true}}));

await b.close();
