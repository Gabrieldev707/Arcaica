import {chromium} from '@playwright/test';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage();page.on('pageerror',e=>console.log('ERROR',e.message));
await page.goto('http://127.0.0.1:1420/');await page.waitForTimeout(6000);
console.log(await page.evaluate(async()=>{const urls=performance.getEntriesByType('resource').map(r=>r.name).filter(n=>n.includes('/core/store'));const mod=await import('/src/core/store.ts');mod.actions.navigate('agents','support-git');return {urls,nav:mod.getArcadiaSnapshot().navigation};}));
await page.waitForTimeout(1000);console.log(await page.evaluate(async()=>({nav:(await import('/src/core/store.ts')).getArcadiaSnapshot().navigation,heading:document.querySelector('h1')?.textContent,bot:!!document.querySelector('[data-testid="support-showcase"]')})));
await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Agentes',exact:true}).click();await page.waitForTimeout(1000);console.log('UI',await page.locator('h1').allTextContents());
await page.getByRole('button',{name:'Inspecionar Git Bot',exact:true}).click();await page.waitForTimeout(1000);console.log('BOT UI',await page.locator('h1').allTextContents());await browser.close();
