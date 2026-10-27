import {mergeConfig} from 'vite';
import original from '../vite.config.ts';
const plugin={name:'private-production-memory-observer',enforce:'pre',transform(code,id){
 const path=id.replaceAll('\\','/');if(!path.includes('/src/'))return;
 if(path.endsWith('/world/CanonicalAssets.tsx'))code="import {useThree} from '@react-three/fiber';\n"+code.replace('export function VisualTelemetry() {','export function VisualTelemetry() {\n const memoryState=useThree();useEffect(()=>{const getter=()=>memoryState;Object.assign(window,{__memoryControlRoot:getter});return()=>{if(Reflect.get(window,"__memoryControlRoot")===getter)Reflect.deleteProperty(window,"__memoryControlRoot");};},[memoryState]);');
 if(path.endsWith('/core/store.ts'))code+='\nObject.assign(window,{__memoryControlActions:actions});\n';
 if(path.endsWith('/characterLife/lifeRegistry.ts'))code+='\nObject.assign(window,{__memoryControlRegistry:(canvas:object)=>{const entries=canvases.get(canvas);return {entries:entries?.size??0,owned:[...entries??[]].filter(([,v])=>v.owner!==null).length,keys:[...entries?.keys()??[]]};}});\n';
 // Private read-only actor census uses the existing inspector; no overrides are requested.
 if(path.endsWith('/characterLife/qaBridge.ts'))code=code.replaceAll('import.meta.env.DEV','true');
 return {code,map:null};
}};
export default mergeConfig(original,{plugins:[plugin],build:{outDir:'review/character-life-memory-command-2026-10-11/private-production-v2',emptyOutDir:false},preview:{host:'127.0.0.1',port:1423,strictPort:true},clearScreen:false});
