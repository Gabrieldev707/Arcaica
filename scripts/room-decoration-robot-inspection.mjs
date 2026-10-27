import {chromium} from '@playwright/test';import {mkdir} from 'node:fs/promises';
const root='review/room-decoration-2026-10-06/iterations/robot-projected-final';await mkdir(root,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--enable-webgl']});
try{const page=await browser.newPage({viewport:{width:1920,height:1080}});await page.goto('http://127.0.0.1:1420/');await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command'),null,{timeout:60000});
for(const id of ['support-git','support-maintenance']){
 await page.evaluate(async id=>{const {actions}=await import('/src/core/store.ts');actions.settings({graphics:'HIGH'});actions.navigate('agents',id);},id);await page.waitForTimeout(1500);
 await page.addStyleTag({content:'.app>:not(.world-canvas){display:none!important}.world-labels{display:none!important}'});
 for(const [side,eye] of [['front',[.0,1.55,2.50]],['rear',[.65,1.6,-2.5]],['side',[-2.5,1.6,.3]]]){await page.evaluate(eye=>window.__ARCADIA_VISUAL_CAMERA__(eye,[0,1.45,0]),eye);await page.waitForTimeout(800);await page.screenshot({path:`${root}/${id}-${side}.png`});}
} }finally{await browser.close();}
