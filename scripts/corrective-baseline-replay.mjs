import {chromium} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
const replacements={command:'room-final-command',workshop:'room-final-workshop',academy:'room-final-academy',agent:'alpha-refinement-agent',git:'support-git',maintenance:'support-maintenance',drone:'support-drone',almofadas:'support-almofadas','agent-bay':'agent-technical-bay'};
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu']});
const page=await browser.newPage({viewport:{width:1920,height:1080}});
try{
 await page.route('**/assets/arcadia/corrective-*.glb',async route=>{const name=new URL(route.request().url()).pathname.split('/').at(-1).replace(/^corrective-|\.glb$/g,'');await route.fulfill({body:await readFile(`public/assets/arcadia/${replacements[name]}.glb`),contentType:'model/gltf-binary'});});
 await page.goto('http://127.0.0.1:1420/');await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='alpha-final-plaza-v3'),null,{timeout:60000});
 await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.settings({graphics:'HIGH'});actions.navigate('home');});await page.waitForTimeout(2200);
 await page.screenshot({path:'review/corrective-visual/before/panorama-asset-replay.png'});
 await writeFile('review/corrective-visual/before/panorama-validity.json',JSON.stringify({invalidOriginal:'panorama.png captured before habitat loading; excluded from comparison',comparison:'panorama-asset-replay.png',method:'Actual current app with HTTP interception serving untouched task-start GLBs. Macro architecture, profiles and camera unchanged; current runtime animation timing retained. This is an art replay, not a historical full-runtime screenshot.',replacements},null,2));
}finally{await browser.close();}
