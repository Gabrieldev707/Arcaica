import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const before=process.argv.includes('--before');const root=`review/runtime-final-art/${before?'before':'screenshots'}`;await mkdir(root,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const page=await browser.newPage({viewport:{width:2560,height:1440},reducedMotion:'reduce'});const errors=[],external=[],checks=[];
page.on('pageerror',error=>errors.push(error.message));page.on('request',r=>{if(!/^(http:\/\/127\.0\.0\.1:1420\/|blob:http:\/\/127\.0\.0\.1:1420\/|data:)/.test(r.url()))external.push(r.url());});
const shots=[['panorama',null,null],['redoma',[16,9,20],[0,2,-1]],['praca',[7,5,10],[0,1,0]],['piso',[8,9,13],[0,.1,2]],['nucleo',[3.3,2.8,5.2],[0,1.7,0]],['vegetacao',[-10,2.7,9],[-6.5,.65,5.2]]];
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='vessel-pressure-shell')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='nucleus-vessel'),null,{timeout:30000});await page.waitForTimeout(2400);
 await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption('HIGH');await page.getByLabel('Período do dia').selectOption('AFTERNOON');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Início',exact:true}).click();await page.waitForTimeout(1800);
 for(const [name,eye,target] of shots){if(eye){await page.evaluate(({eye,target})=>window.__ARCADIA_VISUAL_CAMERA__(eye,target),{eye,target});await page.waitForTimeout(500);}await page.mouse.move(2500,40);await page.screenshot({path:`${root}/${name}.png`});checks.push({name,width:2560,height:1440,eye,target,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight)});}
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Núcleo',exact:true}).click();await expect(page.getByTestId('nucleus-surface')).toBeVisible();await page.waitForTimeout(2000);await page.screenshot({path:`${root}/command-preserved.png`});
 await page.keyboard.press('Escape');await expect(page.getByTestId('room-drawer')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByTestId('app')).toHaveAttribute('data-room-mode','PANORAMA');
 expect(errors).toEqual([]);expect(external).toEqual([]);expect(checks.some(c=>c.overflow)).toBe(false);
 await writeFile(`${root}/qa.json`,JSON.stringify({checks,errors,externalRequests:external,commandAndBack:true},null,2));
}finally{await browser.close();}
