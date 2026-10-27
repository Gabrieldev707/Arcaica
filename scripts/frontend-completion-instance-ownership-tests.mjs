import test from 'node:test';
import assert from 'node:assert/strict';
import {InstancedMesh,BoxGeometry,MeshStandardMaterial} from 'three';
import {loadCompletionModules} from './frontend-completion-test-loader.mjs';
import {readFile} from 'node:fs/promises';

test('Reconstruction releases only the replaced instance buffer, including ref detach and unmount',async()=>{
 const {instanceOwnership:{setOwnedInstance}}=await loadCompletionModules(['instanceOwnership']);
 const geometry=new BoxGeometry(),material=new MeshStandardMaterial(),a=new InstancedMesh(geometry,material,4),b=new InstancedMesh(geometry,material,4),holder={current:null};
 let aDisposed=0,bDisposed=0,sharedDisposed=0;a.addEventListener('dispose',()=>aDisposed++);b.addEventListener('dispose',()=>bDisposed++);geometry.addEventListener('dispose',()=>sharedDisposed++);material.addEventListener('dispose',()=>sharedDisposed++);
 setOwnedInstance(holder,a);setOwnedInstance(holder,a);assert.equal(aDisposed,0);
 setOwnedInstance(holder,b);assert.equal(aDisposed,1);assert.equal(holder.current,b);
 setOwnedInstance(holder,null);setOwnedInstance(holder,null);assert.equal(bDisposed,1);assert.equal(sharedDisposed,0);
 geometry.dispose();material.dispose();
});

test('Managed access rendering retains the exact protected geometry, transforms, finish and kit composition',async()=>{
 const historical=(await readFile('src/world/AlphaFinalArchitecture.tsx','utf8')).replaceAll('\r\n','\n'),managed=(await readFile('src/world/completion/ManagedAlphaFinalArchitecture.tsx','utf8')).replaceAll('\r\n','\n');
 const normalized=managed.replace('// Resource-owned rendering of the exact historical kit. No architecture or asset edits.\n','').replace("import {setOwnedInstance} from './instanceOwnership';\n",'')
 .replace('useRef,useEffect,useCallback','useRef').replace("from '../../core/store'","from '../core/store'").replace("from '../RuntimeArt'","from './RuntimeArt'").replace("from '../sectorAlphaLayout'","from './sectorAlphaLayout'")
 .replace('const ref=useRef<InstancedMesh|null>(null),initialMaterial=useMemo(()=>mesh.material,[mesh]);\n const attach=useCallback((next:InstancedMesh|null)=>setOwnedInstance(ref,next),[]);\n useEffect(()=>()=>setOwnedInstance(ref,null),[]);','const ref=useRef<InstancedMesh>(null);')
 .replace('<instancedMesh ref={attach} args={[mesh.geometry,initialMaterial,placements.length]}','<instancedMesh ref={ref} args={[mesh.geometry,mesh.material,placements.length]}').replace('export function ManagedAlphaFinalArchitecture()','export function AlphaFinalArchitecture()');
 assert.equal(normalized.replaceAll('\r\n','\n'),historical.replaceAll('\r\n','\n'));
});
