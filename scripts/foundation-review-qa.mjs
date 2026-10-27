import {chromium,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {contrastRatio} from '../review/frontend-foundation/unit/preferences.mjs';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const results=[];
async function test(name,run){const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});try{await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await run(page);results.push({name,passed:true});}catch(error){results.push({name,passed:false,error:String(error)});}finally{await page.close();}}
try{
 await test('targeted permission opens once; later Core events and manual room entry preserve user scroll',async page=>{
  await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Núcleo',exact:true}).click();
  await page.getByRole('button',{name:'Simular pedido em outra tela',exact:true}).click();
  await page.getByRole('button',{name:'Abrir notificações'}).click();
  await page.getByRole('complementary',{name:'Notificações'}).getByRole('button').filter({hasText:'Permissão necessária'}).first().click();
  const nucleus=page.getByTestId('nucleus');await expect(nucleus).toBeVisible();await page.waitForTimeout(500);
  expect(await nucleus.evaluate(el=>el.scrollTop)).toBeGreaterThan(100);
  await nucleus.evaluate(el=>{el.scrollTop=0;});
  // An existing engine event clones command.permissions. No QA-only product state or adapter.
  await page.evaluate(async()=>{const {commandEngine}=await import('/src/core/store.ts');commandEngine.setBudget(10000);});
  await page.waitForTimeout(500);expect(await nucleus.evaluate(el=>el.scrollTop)).toBeLessThan(5);
  await page.keyboard.press('Escape');await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();await page.waitForTimeout(500);
  expect(await nucleus.evaluate(el=>el.scrollTop)).toBeLessThan(5);
 });
 await test('pause modal owns shortcuts, recovers escaped focus, and restores its trigger on cancellation',async page=>{
  await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Núcleo',exact:true}).click();
  const pause=page.getByRole('button',{name:'Pausar tudo',exact:true});await pause.click();const modal=page.getByRole('alertdialog',{name:'Pausar todas as execuções?'});await expect(modal).toBeVisible();
  await page.keyboard.press('Control+k');await expect(page.getByRole('dialog',{name:'Buscar na Arcádia'})).toHaveCount(0);
  await page.keyboard.press('Meta+k');await expect(page.getByRole('dialog',{name:'Buscar na Arcádia'})).toHaveCount(0);
  await page.getByRole('button',{name:'Opções de navegação',exact:true}).evaluate(el=>el.focus());await page.keyboard.press('Tab');expect(await modal.evaluate(el=>el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Shift+Tab');expect(await modal.evaluate(el=>el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');await expect(modal).toHaveCount(0);await expect(pause).toBeFocused();await expect(page.getByRole('button',{name:'Retomar sistema',exact:true})).toHaveCount(0);
 });
 await test('actual nested entity action text keeps 4.5:1 contrast in both themes at glass limits',async page=>{
  for(const theme of ['LIGHT','DARK'])for(const opacity of [.35,.94]){
   await page.evaluate(async({theme,opacity})=>{const {actions}=await import('/src/core/store.ts');const {setPresentation}=await import('/src/foundation/presentation.ts');actions.settings({uiTheme:theme});setPresentation({opacity});},{theme,opacity});
   for(const route of ['Projetos','Salas','Agentes']){
    await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:route,exact:true}).click();
    const values=await page.locator('.entity-card>span').evaluateAll(elements=>elements.map(el=>{const rgb=s=>s.match(/[\d.]+/g).map(Number);return {text:rgb(getComputedStyle(el).color),panel:rgb(getComputedStyle(el.closest('.content-panel')).backgroundColor),card:rgb(getComputedStyle(el.parentElement).backgroundColor)};}));
    expect(values.length).toBeGreaterThan(0);
    for(const value of values)for(const backdrop of [[0,0,0],[255,255,255]]){
     const panel=value.panel.slice(0,3).map((v,i)=>v*value.panel[3]+backdrop[i]*(1-value.panel[3]));
     const card=value.card.slice(0,3).map((v,i)=>v*value.card[3]+panel[i]*(1-value.card[3]));
     expect(contrastRatio(value.text.slice(0,3),card),`${theme}/${opacity}/${route}`).toBeGreaterThanOrEqual(4.5);
    }
   }
  }
 });
}finally{await browser.close();await writeFile(process.env.ARCADIA_FOUNDATION_REVIEW_OUT||`review/frontend-foundation/review-${process.argv.includes('--red')?'red':'qa'}.json`,JSON.stringify({results},null,2));console.log(JSON.stringify(results,null,2));}
if(results.some(r=>!r.passed))process.exitCode=1;
