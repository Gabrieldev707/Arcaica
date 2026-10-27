import test from 'node:test';import assert from 'node:assert/strict';
import ts from 'typescript';import {readFile,writeFile,mkdir} from 'node:fs/promises';
const root='review/final-alpha-polish/regressions/regressions/unit/notices';await mkdir(root,{recursive:true});await writeFile(root+'/noticePresentation.mjs',ts.transpileModule(await readFile('src/support/noticePresentation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {supportPermissionOwner}=await import('../'+root+'/noticePresentation.mjs');
const core={supportBots:[{id:'support-git',name:'Git Bot',interrupted:{reason:'PERMISSION'}}]},command={emergency:'CLEAR',notice:{permissionId:'p'},permissions:[{id:'p',status:'PENDING',executionId:'run'}],runs:[{id:'run',plan:{intent:{contextRefs:['support:support-git']}}}]};
test('Pending permission is visibly attributed to the same auxiliary character',()=>assert.equal(supportPermissionOwner(core,command).name,'Git Bot'));
test('Unrelated, granted and dismissed operational notices retain the original presentation',()=>{assert.equal(supportPermissionOwner(core,{...command,notice:undefined}),undefined);assert.equal(supportPermissionOwner(core,{...command,permissions:[{...command.permissions[0],status:'GRANTED'}]}),undefined);assert.equal(supportPermissionOwner(core,{...command,runs:[{id:'run',plan:{intent:{contextRefs:['project:project-0']}}}]}),undefined);});
test('Emergency notice has priority over a bot permission notice',()=>assert.equal(supportPermissionOwner(core,{...command,emergency:'PAUSED'}),undefined));
