import {mergeConfig} from 'vite';
import original from '../vite.config.ts';
// Private diagnostic host only. No transform is present in the normal app/build.
const masks={
 AgentLifeRenderer:['B','G'],SupportLifeRenderer:['B','F','G'],
 AmbientLifeInstances:['B','C','G'],WorldLifeDirector:['G'],SupportWorld:['F','G'],
 FaceDisplay:['B','D','G'],Propulsion:['B','D','E','G'],SupportActionProps:['B','D','G'],
 AgentStudioScene:['G'],
};
const plugin={name:'private-memory-isolation',enforce:'pre',transform(code,id){
 if(!id.replaceAll('\\','/').includes('/src/'))return;
 let changed=false;
 for(const name of ['AgentLifeRenderer','SupportLifeRenderer','FaceDisplay','Propulsion','SupportActionProps']){
  if(!code.includes('export function '+name+'('))continue;
  const anchor=' useEffect(';
  const pos=code.indexOf(anchor,code.indexOf('const resources=useMemo'));
  if(pos<0)throw Error('Owned resource diagnostic anchor absent: '+name);
  code=code.slice(0,pos)+'\n useEffect(()=>{const w=window as unknown as {__memoryOwned?:{family:string,live:boolean,ref:WeakRef<object>}[]};const record={family:'+JSON.stringify(name)+',live:true,ref:new WeakRef(resources)};(w.__memoryOwned??=[]).push(record);return()=>{record.live=false;};},[resources]);\n'+code.slice(pos);changed=true;
 }
 for(const [name,disabled] of Object.entries(masks)){
  const needle='export function '+name+'(';
  if(!code.includes(needle))continue;
  code=code.replace(needle,'function '+name+'MemoryImpl(');
  code+='\nexport function '+name+'(props:Parameters<typeof '+name+'MemoryImpl>[0]){const mode=new URLSearchParams(location.search).get("memoryCase")??"A";return '+JSON.stringify(disabled)+'.includes(mode)?null:<'+name+'MemoryImpl {...props}/>;}\n';changed=true;
 }
 if(id.endsWith('/characterLife/lifeRegistry.ts')){
  code+='\nexport function __memoryRegistryStats(canvas:object){const entries=canvases.get(canvas);return {entries:entries?.size??0,owned:[...entries??[]].filter(([,v])=>v.owner!==null).length,keys:[...entries?.keys()??[]]};}\n';changed=true;
 }
 if(id.endsWith('/characterLife/qaBridge.ts')){
  code+='\nexport function __memoryQaStats(canvas:object){const b=canvases.get(canvas);return {entries:b?.actors.size??0,keys:[...b?.actors.keys()??[]]};}\n';changed=true;
 }
 return changed?{code,map:null}:undefined;
}};
export default mergeConfig(original,{plugins:[plugin],cacheDir:'node_modules/.vite-memory-isolation',server:{host:'127.0.0.1',port:1421,strictPort:true,hmr:false,watch:null},clearScreen:false});
