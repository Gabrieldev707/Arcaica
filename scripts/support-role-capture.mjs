import {chromium,expect} from '@playwright/test';import {mkdir,writeFile} from 'node:fs/promises';
const root='review/alpha-refinement/support-roles';await mkdir(root,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),page=await browser.newPage({viewport:{width:2560,height:1440}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{await page.goto('http://127.0.0.1:1420/');await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command'),null,{timeout:60000});
 await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.settings({graphics:'HIGH',timeMode:'AFTERNOON'});const {setPresentation}=await import('/src/foundation/presentation.ts');setPresentation({navigation:'COMPACT'});});
 for(const [id,presence,action,name] of [['support-git','SUCCESS','PRESENT','git-confirming'],['support-maintenance','ALERT','WAIT','maintenance-warning'],['support-drone','THINKING','SCAN','drone-observing'],['support-drone','WORKING','PATROL','drone-focused'],['support-mascot','WAITING','WAIT','almofadas-winking'],['support-mascot','WORKING','PLAY','almofadas-playing']]){
  await page.evaluate(async e=>{const {actions}=await import('/src/core/store.ts');actions.supportEvent({...e,id:crypto.randomUUID(),timestamp:new Date().toISOString(),taskLabel:`Demonstração local: ${e.action}`});actions.navigate('agents',e.botId);},{botId:id,presence,action});await page.waitForTimeout(2200);await expect(page.getByTestId('support-showcase')).toBeVisible();await page.mouse.move(2500,30);await page.screenshot({path:`${root}/${name}.png`});
 }
 expect(errors).toEqual([]);await writeFile(root+'/qa.json',JSON.stringify({passed:true,resolution:[2560,1440],scope:'Real app, explicit Core state observations; six role-specific expressions and poses',errors},null,2));console.log('Role expressions captured: PASS');
}finally{await browser.close();}
