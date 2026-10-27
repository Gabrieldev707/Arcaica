import {useEffect,useState} from 'react';
import {arcadiaApi} from './arcadiaApi';
import {syncProjectGithub} from '../support/githubBridge';
import type {GithubBinding,GithubPublicItem} from './types';

export function ProjectGithubPanel({projectId,projectStatus}:{projectId:string;projectStatus:string}){
 const [bindings,setBindings]=useState<GithubBinding[]>([]);
 const [items,setItems]=useState<Record<string,GithubPublicItem[]>>({});
 const [owner,setOwner]=useState(''),[repo,setRepo]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{
  let live=true;
  setBindings([]);setItems({});setOwner('');setRepo('');setError('');setMessage('');
  void arcadiaApi.github.bindings(projectId).then(values=>{if(!live)return;setBindings(values);for(const value of values.filter(item=>item.status==='ACTIVE'))void arcadiaApi.github.items(projectId,value.id).then(rows=>{if(live)setItems(old=>({...old,[value.id]:rows}))}).catch(()=>{if(live)setError('Não foi possível ler os dados públicos em cache.')})}).catch(()=>{if(live)setError('Não foi possível carregar as associações do GitHub.')});
  return()=>{live=false};
 },[projectId]);
 async function refresh(){
  const values=await arcadiaApi.github.bindings(projectId);
  setBindings(values);
  const loaded=await Promise.all(values.filter(item=>item.status==='ACTIVE').map(async item=>[item.id,await arcadiaApi.github.items(projectId,item.id)] as const));
  setItems(Object.fromEntries(loaded));
 }
 async function run(operation:()=>Promise<unknown>,success:string){
  if(busy)return;
  setBusy(true);setError('');setMessage('');
  try{await operation();await refresh();setMessage(success)}
  catch(cause){setError((cause as {message?:string})?.message||'Não foi possível concluir a consulta pública.')}
  finally{setBusy(false)}
 }
 return <section className="project-github" aria-label="GitHub público do Project">
  <h3>GitHub público</h3><p className="as-note">Associe um repositório público a este Project. Isto consulta metadados sem login; não conecta sua conta GitHub nem concede escrita.</p>
  <div className="project-github-form"><label>Owner<input value={owner} maxLength={39} placeholder="owner" onChange={event=>setOwner(event.target.value)}/></label><label>Repositório<input value={repo} maxLength={100} placeholder="repo" onChange={event=>setRepo(event.target.value)}/></label><button disabled={busy||projectStatus!=='ACTIVE'||!owner.trim()||!repo.trim()} onClick={()=>void run(async()=>{await arcadiaApi.github.bind(projectId,owner.trim(),repo.trim());setOwner('');setRepo('')},'Repositório associado ao Project.')}>Associar</button></div>
  {bindings.filter(binding=>binding.status==='ACTIVE').map(binding=><article key={binding.id} className="as-contract"><strong>{binding.owner}/{binding.repo}</strong><span>Associação pública · {binding.status}</span><div className="button-row"><button disabled={busy||projectStatus!=='ACTIVE'} onClick={()=>void run(()=>syncProjectGithub(projectId,binding),'Metadados públicos atualizados. O Git Bot foi até o lote do projeto mostrar o que chegou.')}>Atualizar issues, PRs e commits</button><button disabled={busy} onClick={()=>void run(()=>arcadiaApi.github.disable(projectId,binding.id),'Associação desativada.')}>Desassociar</button></div><p className="as-note">Até 30 itens recentes por tipo. Dados em cache podem estar defasados até a próxima atualização.</p>{(items[binding.id]||[]).map(item=><div className="project-github-item" key={`${item.kind}:${item.externalId}`}><strong>{item.kind==='PULL_REQUEST'?'PR':item.kind==='ISSUE'?'Issue':'Commit'} {item.number||''}</strong><span>{item.title} · {item.state}</span><small>{new Date(item.updatedAt).toLocaleString('pt-BR')}</small><a href={item.htmlUrl} target="_blank" rel="noopener noreferrer">Abrir no GitHub</a></div>)}</article>)}
  {bindings.some(binding=>binding.status==='DISABLED')&&<p className="as-note">Associações desativadas podem ser reativadas informando o mesmo owner/repositório.</p>}
  {error&&<p role="alert" className="form-error">{error}</p>}{message&&<p role="status">{message}</p>}
 </section>;
}
