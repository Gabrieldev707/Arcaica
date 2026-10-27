import {RequestEpoch} from '../backend/productState.mjs';
import {useCallback,useEffect,useRef,useState} from 'react';
import {arcadiaApi} from '../backend/arcadiaApi';
import type {BackendAgentSkill,BackendApproval,BackendMemory,BackendPermissionRule,BackendSkill} from '../backend/types';

export function AgentBackendPanels({tab,agentId,projectId}:{tab:'capabilities'|'memory';agentId:string;projectId?:string}){
 const [skillOffset,setSkillOffset]=useState(0),[memoryOffset,setMemoryOffset]=useState(0);
 const [skills,setSkills]=useState<BackendSkill[]>([]);const [links,setLinks]=useState<BackendAgentSkill[]>([]);
 const [rules,setRules]=useState<BackendPermissionRule[]>([]);const [approvals,setApprovals]=useState<BackendApproval[]>([]);const [memories,setMemories]=useState<BackendMemory[]>([]);
 const [newSkillKey,setNewSkillKey]=useState('');const [newSkillName,setNewSkillName]=useState('');const [note,setNote]=useState('');const [decision,setDecision]=useState<'ALLOW'|'ASK'|'DENY'>('DENY');
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [saved,setSaved]=useState(false);
 const epoch=useRef(new RequestEpoch());
 const refresh=useCallback(async()=>{const token=epoch.current.begin();const [catalog,bindings,policies,pending,entries]=await Promise.all([arcadiaApi.skills.list(skillOffset),arcadiaApi.skills.listForAgent(agentId,skillOffset),arcadiaApi.permissions.listRules(agentId,projectId),arcadiaApi.permissions.listApprovals(agentId),arcadiaApi.memory.list(agentId,projectId,memoryOffset)]);if(!epoch.current.current(token))return;setSkills(catalog);setLinks(bindings);setRules(policies);setApprovals(pending);setMemories(entries);setDecision(policies.find(rule=>rule.agentId===agentId&&rule.capabilityKey==='memory.read'&&rule.scopeKey==='')?.decision||'DENY');},[agentId,projectId,skillOffset,memoryOffset]);
 useEffect(()=>{const requests=epoch.current;void refresh().catch(()=>setError('Não foi possível carregar os dados persistidos.'));return()=>{requests.begin()};},[refresh,tab]);
 async function mutate(operation:()=>Promise<unknown>){setBusy(true);setError('');setSaved(false);try{await operation();await refresh();setSaved(true);}catch(cause){setError((cause as {message?:string})?.message||'Não foi possível salvar.');}finally{setBusy(false);}}
 const agentRule=rules.find(r=>r.agentId===agentId&&r.capabilityKey==='memory.read'&&r.scopeKey==='');const projectRule=rules.find(r=>r.projectId===projectId&&r.capabilityKey==='memory.read'&&r.scopeKey==='');const effective=agentRule||projectRule;
 if(tab==='capabilities')return <><p className="as-kicker">SKILLS E PERMISSÕES LOCAIS</p>
  {skills.length?skills.map(skill=>{const link=links.find(item=>item.skillId===skill.id);return <label className="as-contract" key={skill.id} style={{display:'flex',justifyContent:'space-between',gap:12}}><span><strong>{skill.name}</strong><small> {skill.key} · {skill.origin}</small></span><input type="checkbox" checked={link?.enabled||false} disabled={busy} onChange={event=>void mutate(()=>arcadiaApi.skills.setForAgent(agentId,skill.id,event.target.checked,link?.priority||0))}/></label>}):<p className="as-empty">Nenhuma Skill cadastrada.</p>}
  <div className="as-contract"><strong>Nova Skill customizada</strong><label>Chave<input value={newSkillKey} onChange={event=>setNewSkillKey(event.target.value)} placeholder="minha.skill"/></label><label>Nome<input value={newSkillName} onChange={event=>setNewSkillName(event.target.value)}/></label><button disabled={busy||!newSkillKey||!newSkillName} onClick={()=>void mutate(async()=>{const skill=await arcadiaApi.skills.create(newSkillKey,newSkillName,'');await arcadiaApi.skills.setForAgent(agentId,skill.id,true);setNewSkillKey('');setNewSkillName('');})}>Criar e vincular</button></div>
  <div className="as-contract"><strong>Permissão de leitura da memória local</strong><p className="as-note">Política: {effective?.decision||'DENY'} · origem: {agentRule?'Agent':projectRule?'Project':'fallback local'}. Agent DENY prevalece.</p><label>Regra do Agent<select value={decision} onChange={event=>setDecision(event.target.value as typeof decision)}><option value="DENY">DENY</option><option value="ASK">ASK</option><option value="ALLOW">ALLOW</option></select></label><button disabled={busy} onClick={()=>void mutate(()=>arcadiaApi.permissions.setRule({agentId,capabilityKey:'memory.read',scopeKey:'',decision}))}>Salvar permissão</button>{rules.filter(rule=>Boolean(projectId)&&rule.projectId===projectId&&rule.capabilityKey==='memory.read').map(rule=><p key={rule.id}>Project: {rule.decision}</p>)}</div>
  {approvals.length>0&&<p className="as-note">Há aprovação pendente. Conclua a leitura na área Runtime deste Agent.</p>}
  <nav className="button-row" aria-label="Paginação Skills"><button disabled={busy||skillOffset===0} onClick={()=>setSkillOffset(v=>v-100)}>Skills anteriores</button><span>Página {skillOffset/100+1}</span><button disabled={busy||skills.length<100||skillOffset>=999900} onClick={()=>setSkillOffset(v=>v+100)}>Próximas Skills</button></nav>{saved&&<p role="status">Salvo nos dados locais.</p>}
  {error&&<p role="alert">{error}</p>}
 </>;
 return <><p className="as-kicker">MEMÓRIA PERSISTENTE</p><h3 className="as-context-title">Memória do Agent</h3>
  <label>Nova nota<textarea value={note} maxLength={16384} onChange={event=>setNote(event.target.value)}/></label><button disabled={busy||!note.trim()} onClick={()=>void mutate(async()=>{await arcadiaApi.memory.create({agentId,kind:'NOTE',content:note.trim(),source:'USER'});setNote('');})}>Guardar nota</button>
  {memories.length?memories.map(memory=><article className="as-contract" key={memory.id}><strong>{memory.kind} · {memory.source}</strong><p>{memory.content}</p><small>{new Date(memory.createdAt).toLocaleString('pt-BR')}</small><button disabled={busy} onClick={()=>void mutate(()=>arcadiaApi.memory.archive(memory.id))}>Arquivar</button></article>):<p className="as-empty">Sem memória registrada.</p>}
  <nav className="button-row" aria-label="Paginação Memory"><button disabled={busy||memoryOffset===0} onClick={()=>setMemoryOffset(v=>v-100)}>Notas anteriores</button><span>Página {memoryOffset/100+1}</span><button disabled={busy||memories.length<100||memoryOffset>=999900} onClick={()=>setMemoryOffset(v=>v+100)}>Próximas notas</button></nav>{saved&&<p role="status">Salvo nos dados locais.</p>}{error&&<p role="alert">{error}</p>}
 </>;
}




