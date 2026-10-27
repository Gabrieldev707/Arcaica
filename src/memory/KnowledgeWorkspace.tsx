import {IndexCoverageBadge} from './IndexCoverageBadge';
import {useEffect,useState,useMemo,useRef,type ReactNode} from 'react';
import {BookOpen,ArrowLeft} from 'lucide-react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi,isTauri} from '../backend/arcadiaApi';
import {actions,useArcadia} from '../core/store';
import {MemorySourcesPanel} from './MemorySourcesPanel';
import {SourceInspector} from './SourceInspector';
import {openSource,sourceFromRoute} from './navigation';
import type {PersonalMemory,MemoryEvidence,KnowledgeHit} from './types';
import './memory.css';
const kinds:Record<string,string>={PREFERENCE:'Preferência',FACT:'Fato',DECISION:'Decisão',SESSION_SUMMARY:'Resumo',CONTEXT:'Contexto'};
export function KnowledgeWorkspace({children}:{children:ReactNode}){
 const {navigation}=useArcadia();const id=navigation.entityId;
 const tab=id==='sources'?'sources':id==='context'||(id&&!id.startsWith('knowledge:')&&!id.startsWith('source:'))?'context':'personal';
 const [items,setItems]=useState<PersonalMemory[]>([]),[selected,setSelected]=useState<PersonalMemory>(),[evidence,setEvidence]=useState<MemoryEvidence[]>([]);
 const [query,setQuery]=useState(''),[hits,setHits]=useState<KnowledgeHit[]>([]),[kind,setKind]=useState('DECISION'),[content,setContent]=useState(''),[editing,setEditing]=useState(false),[form,setForm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const ref=useMemo(()=>sourceFromRoute(id),[id]);
 const [revision,setRevision]=useState(0);const queryGeneration=useRef(0);
 useEffect(()=>{if(!isTauri())return;let gone=false;const stops:(()=>void)[]=[];for(const channel of ['arcadia://workspace-changed','arcadia://knowledge-changed','arcadia://index-status-changed'])void listen(channel,()=>{queryGeneration.current++;setItems([]);setHits([]);setEvidence([]);setRevision(v=>v+1)}).then(stop=>{if(gone)stop();else stops.push(stop)});return()=>{gone=true;stops.forEach(stop=>stop())}},[]);
 const [sessionEvents,setSessionEvents]=useState<[string,string,string][]>([]),[sessionEvent,setSessionEvent]=useState('');
 useEffect(()=>{if(isTauri())void arcadiaApi.knowledge.sessionEvents().then(setSessionEvents).catch(()=>setSessionEvents([]))},[]);
 useEffect(()=>{if(!isTauri())return;const ticket=++queryGeneration.current;let live=true;const timer=setTimeout(()=>{void Promise.all([arcadiaApi.knowledge.list(query),query.trim()?arcadiaApi.workspace.search(query):Promise.resolve([])]).then(([m,h])=>{if(live&&ticket===queryGeneration.current){setItems(m);setHits(h)}}).catch(e=>{if(live)setError(e.message)})},200);return()=>{live=false;clearTimeout(timer)}},[query,revision]);
 useEffect(()=>{let live=true;if(id?.startsWith('knowledge:')){void arcadiaApi.knowledge.get(id.slice(10)).then(m=>{if(live)setSelected(m)}).catch(e=>{if(live)setError(e.message)})}return()=>{live=false}},[id]);
 useEffect(()=>{let live=true;setEvidence([]);if(selected)void arcadiaApi.knowledge.evidence(selected.id).then(e=>{if(live)setEvidence(e)}).catch(e=>{if(live){setSelected(undefined);setError(e.message)}});return()=>{live=false}},[selected,revision]);
 async function perform(fn:()=>Promise<unknown>){setBusy(true);setError('');try{await fn();setItems(await arcadiaApi.knowledge.list(query))}catch(e){setError((e as {message:string}).message||'Memória indisponível.')}finally{setBusy(false)}}
 return <section className="content-panel glass usability-surface knowledge-workspace"><div className="panel-heading"><div><h1>Memória</h1><p>Decisões que ficam. Fontes que você pode conferir.</p></div><BookOpen size={24}/></div>
  <nav className="memory-tabs" aria-label="Áreas da memória">{[['personal','Pessoal e busca'],['sources','Fontes do computador'],['context','Project / Agent']].map(([key,label])=><button key={key} aria-pressed={tab===key} onClick={()=>actions.navigate('memory',key==='personal'?undefined:key)}>{label}</button>)}</nav>
  {ref&&<SourceInspector key={id} reference={ref}/>}
  {tab==='sources'?<MemorySourcesPanel/>:tab==='context'?children:<>
   <div className="memory-section-heading"><label className="memory-search">Buscar memórias e arquivos<input aria-label="Buscar memória e fontes" value={query} maxLength={512} onChange={e=>setQuery(e.target.value)} placeholder="Uma decisão, assunto ou arquivo…"/></label><button disabled={!isTauri()} onClick={()=>{setEditing(false);setContent('');setForm(v=>!v)}}>Nova memória</button></div>
   {!isTauri()&&<p>Abra o aplicativo desktop para acessar sua memória local.</p>}
   {form&&<form className="memory-form" onSubmit={e=>{e.preventDefault();void perform(async()=>{const value=editing&&selected?await arcadiaApi.knowledge.correct(selected,content):await arcadiaApi.knowledge.propose(kind,content,[],kind==='SESSION_SUMMARY'?sessionEvent||undefined:undefined);setSelected(value);setForm(false);setContent('')})}}><label>Tipo<select disabled={editing} value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(kinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>{kind==='SESSION_SUMMARY'&&!editing&&<label>Conversa de origem<select required value={sessionEvent} onChange={e=>setSessionEvent(e.target.value)}><option value="">Selecione um evento de conversa registrado</option>{sessionEvents.map(([id,type,date])=><option key={id} value={id}>{new Date(date).toLocaleString('pt-BR')} · {type}</option>)}</select></label>}<label>{editing?'Correção' :'O que lembrar'}<textarea value={content} onChange={e=>setContent(e.target.value)} required maxLength={16384} rows={4}/></label><small>{editing?'A versão anterior fica no histórico.':'Revise e confirme a proposta após salvar.'}</small><div className="memory-actions"><button type="submit" disabled={busy}>Salvar memória</button><button type="button" onClick={()=>setForm(false)}>Cancelar</button></div></form>}
   {selected&&<article className="memory-inspector" aria-label="Memória selecionada"><div className="memory-section-heading"><h2>{kinds[selected.kind]}</h2><button onClick={()=>setSelected(undefined)}>Fechar</button></div><span className="memory-status">{selected.status==='PROPOSED'?'Proposta — aguardando sua confirmação':selected.status==='CONFIRMED'?'Confirmada':'Versão anterior'}</span><p className="memory-content">{selected.content}</p><small>{new Date(selected.createdAt).toLocaleString('pt-BR')} · {selected.source==='MODEL'?'Sugestão de modelo':'Registro do usuário'}</small>
    <div className="memory-actions">{selected.status==='PROPOSED'&&<button disabled={busy} onClick={()=>void perform(async()=>setSelected(await arcadiaApi.knowledge.confirm(selected)))}>Confirmar memória</button>}{['PROPOSED','CONFIRMED'].includes(selected.status)&&<><button disabled={busy} onClick={()=>{setContent(selected.content);setKind(selected.kind);setEditing(true);setForm(true)}}>Corrigir</button><button disabled={busy} onClick={()=>void perform(async()=>{await arcadiaApi.knowledge.archive(selected);setSelected(undefined)})}>Esquecer</button></>}{selected.supersedesId&&<button onClick={()=>void perform(async()=>setSelected(await arcadiaApi.knowledge.get(selected.supersedesId!)))}>Ver versão anterior</button>}</div>
    <small>Esquecer retira da busca; não apaga arquivos nem backups.</small><details><summary>Proveniência</summary>{evidence.map(e=><p key={e.id}>{e.origin.startsWith('WORKSPACE')?'Arquivo referenciado':e.origin==='SESSION'?'Conversa registrada':'Registro da memória'} · {new Date(e.observedAt).toLocaleString('pt-BR')}{e.sourceRef?<button onClick={()=>openSource(e.sourceRef!)}>Consultar fonte</button>:!e.available?' · fonte sem acesso atual':' · evento registrado'}</p>)}</details>
   </article>}
   <div className="memory-results">{items.map(m=><button key={m.id} onClick={()=>{setSelected(m);setError('')}}><strong>{m.content.slice(0,140)}</strong><small>{kinds[m.kind]} · {m.status==='PROPOSED'?'Proposta':'Confirmada'}</small></button>)}</div>
   {hits.length>0&&<><h2 className="memory-results-title">Nos arquivos indexados</h2><div className="memory-results">{hits.map(h=><button key={h.source.documentId} onClick={()=>openSource(h.source)}><strong>{h.title}</strong><small>{h.excerpt}</small><IndexCoverageBadge coverage={h.indexCoverage}/></button>)}</div></>}
   {!items.length&&!hits.length&&!error&&<p className="memory-empty">Nenhuma memória encontrada. Registre uma decisão ou adicione uma fonte.</p>}
  </>}
  {error&&<p role="alert">{error}</p>}<button className="text-button" onClick={actions.back}><ArrowLeft size={15}/>Voltar</button>
 </section>
}


