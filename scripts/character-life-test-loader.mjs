import ts from 'typescript';
import {readFile,writeFile,mkdir,copyFile,stat} from 'node:fs/promises';
import {resolve,relative,dirname,join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function loadLifeModules(paths,{outRoot}={}){
 const custom=!!outRoot,sourceRoot=custom?dirname(resolve(paths[0])):resolve('.');
 const destination=resolve(outRoot??`review/character-life-motion-2026-10-07/regressions/modules/${process.pid}`),built=new Map();
 async function locate(path){for(const name of [path,path.replace(/\.js$/,'')+'.ts',path+'.tsx',path+'.ts',join(path,'index.ts')])try{await stat(name);return name;}catch{/* try next TS suffix */}throw Error(`Missing dependency ${path}`);}
 async function compile(path){
  const full=resolve(path);if(built.has(full))return built.get(full);
  const name=relative(sourceRoot,full);if(name.startsWith('..'))throw Error(`Dependency outside loader source root: ${full}`);
  const out=join(destination,name.replace(/\.(?:ts|tsx|js|mjs)$/,'.mjs'));built.set(full,out);await mkdir(dirname(out),{recursive:true});
  let js=ts.transpileModule(await readFile(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText.replaceAll('import.meta.env.DEV','false').replaceAll('import.meta.env.PROD','true');
  const imports=[...js.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.[^'"]+)['"]/g)];
  for(const m of imports){const requested=resolve(dirname(full),m[1]);let spec;
   if(m[1].endsWith('.json')){const target=resolve(dirname(out),m[1]);await mkdir(dirname(target),{recursive:true});await copyFile(requested,target);js=js.replace(new RegExp(`(from\\s*['"]${m[1].replaceAll('.','\\.')}['"])`),'$1 with {type:"json"}');continue;}
   const dependency=await locate(requested),target=await compile(dependency);spec=relative(dirname(out),target).replaceAll('\\','/');if(!spec.startsWith('.'))spec='./'+spec;
   js=js.replaceAll(`'${m[1]}'`,`'${spec}'`).replaceAll(`"${m[1]}"`,`"${spec}"`);
  }
  await writeFile(out,js);return out;
 }
 const modules={};for(const path of paths)modules[basename(path).replace(/\.(?:ts|tsx|js|mjs)$/,'')]=await import(pathToFileURL(await compile(path)).href);return modules;
}
/** Compatibility only for derived historical tests; no historical outputs. */
export async function loadCompletionModules(names){const paths=names.map(n=>`src/${n.startsWith('world/')||n.startsWith('support/')?n:'world/completion/'+n}.ts`),m=await loadLifeModules(paths);return Object.fromEntries(names.map((n,i)=>[n,m[basename(paths[i],'.ts')]]));}
