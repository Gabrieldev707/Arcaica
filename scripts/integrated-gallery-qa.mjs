import {chromium,expect} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
const root='review/integrated-refinement';const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:1420/review/integrated-refinement/comparison.html');await page.waitForFunction(()=>document.querySelectorAll('.compare img').length===14&&[...document.querySelectorAll('.compare img')].every(i=>i.complete&&i.naturalWidth===2560));
 expect(await page.locator('.compare').count()).toBe(7);expect(await page.locator('#performance tr').count()).toBe(6);
 await page.locator('input').first().fill('75');await expect(page.locator('.compare').first()).toHaveCSS('clip-path','none');expect(await page.locator('.compare').first().evaluate(e=>e.style.getPropertyValue('--split'))).toBe('75%');
 const resources=await page.evaluate(()=>[...new Set([...document.querySelectorAll('img,video,a')].map(e=>e.src||e.href))].filter(u=>u.startsWith(location.origin)));
 const results=[];for(const url of resources){const response=await page.request.get(url);expect(response.ok(),url).toBe(true);results.push({url,status:response.status()});}
 const dimensions=[];for(const name of ['panorama','redoma','praca','piso','nucleo','vegetacao','command-preserved'])for(const dir of ['before','screenshots']){const path=`${root}/${dir}/${name}.png`,bytes=await readFile(path);expect(bytes.readUInt32BE(16)).toBe(2560);expect(bytes.readUInt32BE(20)).toBe(1440);dimensions.push({path,width:2560,height:1440});}
 const video=await readFile(`${root}/motion/habitat-life.webm`);expect(video.length).toBeGreaterThan(10000);expect(errors).toEqual([]);await page.screenshot({path:`${root}/gallery-preview.png`});
 await writeFile(`${root}/gallery-qa.json`,JSON.stringify({passed:true,resources:results,dimensions,errors,videoBytes:video.length,slider:true},null,2));console.log(JSON.stringify({passed:true,resources:results.length,comparisons:7,videoBytes:video.length},null,2));
}finally{await browser.close();}
