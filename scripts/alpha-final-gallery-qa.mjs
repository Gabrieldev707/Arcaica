import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,expect} from '@playwright/test';
const packaged=process.argv.includes('--package');
const bundle=packaged?JSON.parse(await readFile('entregas/ultimo-pacote-alpha-final.json','utf8')):null;
const out='review/alpha-final',checks=[],errors=[],external=[];
let filesVerified=0;
if(bundle){
 const manifest=JSON.parse(await readFile(join(bundle.folder,'MANIFESTO_SHA256.json'),'utf8'));
 for(const row of manifest.files){
  const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
  expect(sha(await readFile(join(bundle.folder,row.path))),row.path).toBe(row.sha256);
  if(row.path.startsWith('review/alpha-final/')&&/\.(png|webm)$/.test(row.path))expect(sha(await readFile(row.path)),`source ${row.path}`).toBe(row.sha256);
 }filesVerified=manifest.files.length;
 checks.push('All packaged files match SHA256; screenshot/video originals match sources');
}
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url())&&(packaged||!r.url().startsWith('http://127.0.0.1:1420/')))external.push(r.url());});
try{
 await page.goto(packaged?pathToFileURL(join(bundle.folder,'ABRIR_GALERIA.html')).href:'http://127.0.0.1:1420/review/alpha-final/comparison.html');
 if(packaged)await page.waitForURL(/comparison(?:-[\w-]+)?\.html/);
 const buttons=page.getByRole('navigation',{name:'Todas as 16 capturas'}).getByRole('button');expect(await buttons.count()).toBe(16);
 for(let i=0;i<16;i++){await buttons.nth(i).click();await expect.poll(()=>page.locator('#after').evaluate(e=>e.complete&&e.naturalWidth===2560&&e.naturalHeight===1440)).toBe(true);expect(await buttons.nth(i).getAttribute('aria-pressed')).toBe('true');}
 checks.push('All16 actual 2560×1440 captures decode and selection works');
 await buttons.first().click();await expect.poll(()=>page.locator('#before').evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);await page.getByLabel('Antes / depois', {exact:true}).fill('80');expect(await page.locator('#before').evaluate(e=>e.style.clipPath)).toContain('20%');checks.push('Preserved before capture and slider work');
 for(const index of [2,3]){await buttons.nth(index).click();expect(await page.locator('#slider').isDisabled()).toBe(true);expect(await page.locator('#before').isHidden()).toBe(true);}checks.push('Views without an equivalent preserved before capture disable comparison');
 const videos=[];
 for(let i=0;i<3;i++){const video=page.locator('video').nth(i);await video.evaluate(e=>{e.muted=true;e.load();});await expect.poll(()=>video.evaluate(e=>Number.isFinite(e.duration)&&e.duration>0),{timeout:20000}).toBe(true);await video.evaluate(e=>e.play());await expect.poll(()=>video.evaluate(e=>e.currentTime),{timeout:10000}).toBeGreaterThan(0);videos.push(await video.evaluate(e=>({duration:e.duration,width:e.videoWidth,height:e.videoHeight})));await video.evaluate(e=>e.pause());}checks.push('All3 original WebM videos decode and play');
 await page.setViewportSize({width:780,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);checks.push('Gallery fits780px viewport');
 expect(errors).toEqual([]);expect(external).toEqual([]);
 const result={passed:true,packaged,filesVerified,checks,videos,errors,external,scope:'Actual gallery and file:// portable bundle. No product approval or native qualification.'};
 await writeFile(`${out}/${packaged?'package':'gallery'}-qa.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({passed:true,packaged,checks:checks.length,filesVerified}));
}finally{await browser.close();}
