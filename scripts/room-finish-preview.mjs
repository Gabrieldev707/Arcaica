import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('review/room-finish/screenshots',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await page.waitForTimeout(3500);
 for(const stage of ['panorama','focus','room']){
  if(stage==='focus')await page.getByTestId('tag-room-0').click();
  if(stage==='room')await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();
  await page.waitForTimeout(1800);await page.screenshot({path:`review/room-finish/screenshots/${stage}.png`});
 }
 await writeFile('review/room-finish/preview.json',JSON.stringify({errors,renderer:await page.evaluate(()=>window.__ARCADIA_RENDER__)},null,2));
 console.log(JSON.stringify({errors}));
}finally{await browser.close();}
