import {chromium,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});const page=await browser.newPage({viewport:{width:1440,height:900}});const errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:1420/review/runtime-final-art/comparison.html');await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0));
 const images=await page.locator('img').evaluateAll(list=>list.map(i=>({src:i.getAttribute('src'),width:i.naturalWidth,height:i.naturalHeight})));expect(images.length).toBe(24);expect(images.filter(i=>i.src!=='approved-target.png').every(i=>i.width===2560&&i.height===1440)).toBe(true);
 const sliders=page.getByRole('slider');expect(await sliders.count()).toBe(7);await sliders.first().fill('75');expect(await page.locator('.before').first().evaluate(o=>o.style.clipPath)).toBe('inset(0px 25% 0px 0px)');
 await expect(page.locator('tbody tr')).toHaveCount(10);await page.locator('video').evaluate(v=>v.load());await page.waitForFunction(()=>document.querySelector('video').readyState>=1);expect(await page.locator('video').evaluate(v=>Number.isFinite(v.duration)&&v.duration>5)).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);expect(errors).toEqual([]);
 await writeFile('review/runtime-final-art/gallery-qa.json',JSON.stringify({images,comparisons:7,performanceRows:10,video:true,errors,passed:true},null,2));
}finally{await browser.close();}
