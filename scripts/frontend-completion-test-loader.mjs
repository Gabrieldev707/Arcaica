import ts from 'typescript';
import {readFile,writeFile,mkdir,copyFile,stat} from 'node:fs/promises';
import {resolve,relative,dirname,join} from 'node:path';import {pathToFileURL} from 'node:url';
const destination=resolve(`review/frontend-completion-2026-10-06/regressions/unit/modules/${process.pid}`);
export async function loadCompletionModules(names){
 const built=new Map();
 async function compile(path){
  const full=resolve(path),out=join(destination,relative(resolve('src'),full).replace(/\.ts$/,'.mjs'));if(built.has(full))return built.get(full);built.set(full,out);await mkdir(dirname(out),{recursive:true});
  const source=await readFile(full,'utf8');let js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  const paths=[...js.matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g)];
  for(const match of paths){const requested=resolve(dirname(full),match[1]);if(match[1].endsWith('.json')){const target=resolve(dirname(out),match[1]);await mkdir(dirname(target),{recursive:true});await copyFile(requested,target);js=js.replace(new RegExp(`(from\\s*["']${match[1].replaceAll('.', '\\.')}["'])`), '$1 with {type:"json"}');continue;}
   let dependency=requested;try{await stat(dependency);}catch{dependency=requested.replace(/\.js$/,'')+'.ts';}await compile(dependency);const spec=match[1].replace(/\.ts$/,'').replace(/\.js$/,'')+'.mjs';js=js.replaceAll(`'${match[1]}'`,`'${spec}'`).replaceAll(`"${match[1]}"`,`"${spec}"`);
  }await writeFile(out,js);return out;
 }
 const modules={};for(const name of names){const file=name.startsWith('world/')||name.startsWith('support/')?`src/${name}.ts`:`src/world/completion/${name}.ts`;modules[name]=await import(pathToFileURL(await compile(file)).href);}return modules;
}
