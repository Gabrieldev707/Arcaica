import {IndexCoverageBadge} from '../../memory/IndexCoverageBadge';
import {ProjectMemoryPanel} from '../../memory/ProjectMemoryPanel';
import {useCallback,useRef,useState} from 'react';
import {actions,useArcadia} from '../../core/store';
import {LocalRuntimeWorkspace} from '../../backend/LocalRuntimeWorkspace';
import {globalSearch,type GlobalSearchResult} from '../../usability/search';
import {useDismissLayer} from '../../usability/dismissal';
import {useKnowledgeGraph} from './useKnowledgeGraph';
import {useKnowledgeActivity} from './useKnowledgeActivity';
import {CortexScene} from './CortexScene';
import {GraphInspector,GraphKindMark,kindLabels} from './GraphInspector';
import {executeAction} from '../../usability/actions';
import {ArrowLeft,Search,FolderPlus,Plus,Pause,Play,RefreshCw,Orbit} from 'lucide-react';
import {searchGraphTarget} from './networkView.mjs';
import type {GraphNode,GraphRequest} from './types';
import './cortex.css';
import './universe.css';

function requestFromRoute(route?:string):GraphRequest{
 const base:GraphRequest={depth:2,nodeLimit:200};
 if(route?.startsWith('connect:'))return {...base,...(route.slice(8)?{projectId:route.slice(8)}:{})};
 if(route?.startsWith('project:'))return {...base,projectId:route.slice(8)};
 if(route?.startsWith('graph:'))try{return {...base,...JSON.parse(decodeURIComponent(route.slice(6)))}}catch{/* backend validates every request */}
 return base;
}
export function NucleusWorkspace({openSearch}:{openSearch?:()=>void}){
 const {navigation}=useArcadia();
 const request=requestFromRoute(navigation.entityId);
 const graph=useKnowledgeGraph(request);
 const [tab,setTab]=useState<'map'|'operation'>('map'),[breathing,setBreathing]=useState(true);
 const [cameraReset,setCameraReset]=useState(0);
 const [memoryPanel,setMemoryPanel]=useState(false);
 const connectionOpen=memoryPanel||!!navigation.entityId?.startsWith('connect:');
 const [selection,setSelection]=useState<{id:string;revision:string}>();
 const [query,setQuery]=useState(''),[search,setSearch]=useState<{revision:string;items:GlobalSearchResult[];error?:string;pending?:boolean}>();
 const searchGeneration=useRef(0);
 const data=graph.snapshot;
 const activity=useKnowledgeActivity(request,data);
 const [queryPulse,setQueryPulse]=useState<{revision:string;ids:string[];at:number}>();
 const [focusRequest,setFocusRequest]=useState<{id:string;at:number;revision:string}>();
 const select=useCallback((id:string)=>{if(data)setSelection({id,revision:data.revision})},[data]);
 // Resolve the identity only against the current authorized snapshot, never an old node object.
 const node=data?.nodes.find(n=>n.id===selection?.id);
 const hits=data&&search?.revision===data.revision?search:undefined;
 const navigate=(next:GraphRequest)=>actions.navigate('nucleus','graph:'+encodeURIComponent(JSON.stringify(next)));
 const expand=(item:GraphNode)=>navigate({depth:2,nodeLimit:200,...(item.kind==='PROJECT'?{projectId:item.id.slice(8)}:{focusId:item.id,...(request.projectId?{projectId:request.projectId}:{})})});
 useDismissLayer({enabled:!!hits&&tab==='map',priority:40,selector:'.cortex-search,.cortex-search-results',close:()=>{searchGeneration.current++;setSearch(undefined)}});
 useDismissLayer({enabled:!!node&&tab==='map'&&!connectionOpen,priority:35,selector:'.cortex-inspector,.cortex-scene,.cortex-picker',close:()=>setSelection(undefined)});
 function focus(id:string){if(data)setFocusRequest({id,at:performance.now(),revision:data.revision})}
 function explore(id:string){const item=data?.nodes.find(n=>n.id===id);if(item)expand(item)}
 async function chooseResult(hit:GlobalSearchResult){
  if(!data)return;const target=searchGraphTarget(hit,data);
  setSearch(undefined);searchGeneration.current++;
  if(target&&data.nodes.some(n=>n.id===target)){focus(target);return}
  if(target?.startsWith('project:')){navigate({projectId:target.slice(8),depth:2,nodeLimit:200});return}
  try{await hit.action()}catch{setSearch({revision:data.revision,items:[],error:'Este registro não está disponível.'})}
 }
 async function submit(){
  const revision=data?.revision;if(!revision)return;
  if(!query.trim()){await graph.refresh();return}
  const generation=++searchGeneration.current;setSearch({revision,items:[],pending:true});
  try{const items=await globalSearch(query);if(generation===searchGeneration.current){setSearch({revision,items});setQueryPulse({revision,ids:data!.nodes.filter(node=>items.some(hit=>node.id===hit.id||node.id.endsWith(':'+hit.id))).map(node=>node.id),at:performance.now()})}}
  catch{if(generation===searchGeneration.current)setSearch({revision,items:[],error:'Não foi possível pesquisar este contexto.'})}
 }
 return <section className="content-panel cortex-workspace" data-surface={tab} data-testid="nucleus-workspace"><header className="cortex-header"><div><small>ARCÁDIA / NÚCLEO</small><h1>Córtex<span className="cortex-live-dot" aria-hidden="true"/></h1><p>Seu universo de memória.</p></div><div className="cortex-header-actions">{openSearch&&<button className="cortex-quiet" onClick={openSearch}><Search size={16} aria-hidden="true"/>Busca global <kbd>Ctrl K</kbd></button>}<button onClick={()=>void executeAction('create-project')}><Plus size={16} aria-hidden="true"/>Novo Project</button><button className="cortex-primary" onClick={()=>void executeAction('connect-project-memory',request.projectId?{projectId:request.projectId}:undefined)}><FolderPlus size={16} aria-hidden="true"/>Conectar Project</button><button className="cortex-quiet" onClick={actions.back}><ArrowLeft size={16} aria-hidden="true"/>Voltar</button></div></header>
  <div className="cortex-toolbar"><div role="tablist" aria-label="Núcleo"><button role="tab" aria-selected={tab==='map'} onClick={()=>setTab('map')}>Córtex</button><button role="tab" aria-selected={tab==='operation'} onClick={()=>setTab('operation')}>Operação</button></div>{tab==='map'&&<button className="cortex-motion" aria-pressed={breathing} onClick={()=>setBreathing(v=>!v)}>{breathing?<Pause size={14} aria-hidden="true"/>:<Play size={14} aria-hidden="true"/>}Ambiente {breathing?'ativo':'pausado'}</button>}</div>
  {tab==='operation'?<LocalRuntimeWorkspace embedded/>:<>
   <form className="cortex-search" onSubmit={e=>{e.preventDefault();void submit()}}><Search size={18} aria-hidden="true"/><input aria-label="Pesquisar no ecossistema" placeholder="Encontrar Project, documento ou memória…" maxLength={120} value={query} onChange={e=>{searchGeneration.current++;setSearch(undefined);setQuery(e.target.value)}}/><button disabled={graph.loading||!data}>{query.trim()?<Search size={15} aria-hidden="true"/>:<RefreshCw size={15} aria-hidden="true"/>}{query.trim()?'Pesquisar contexto':'Atualizar mapa'}</button></form>
   {hits&&<div className="cortex-search-results" aria-live="polite"><span>Consulta local</span>{hits.pending?'Pesquisando…':hits.error||(!hits.items.length?'Nenhum resultado.':null)}{hits.items.map(hit=><button key={hit.id} onClick={()=>void chooseResult(hit)}>{hit.title}<small>{hit.subtitle}</small><IndexCoverageBadge coverage={hit.indexCoverage}/></button>)}</div>}
   <div className="cortex-scope"><button onClick={()=>{setSelection(undefined);setCameraReset(v=>v+1);navigate({depth:2,nodeLimit:200})}}><Orbit size={14} aria-hidden="true"/>Visão do universo</button><span>{request.projectId?(data?.nodes.find(n=>n.id==='project:'+request.projectId)?.title||'Project selecionado'):request.focusId==='personal:local'?'Pessoal':request.focusId?'Pasta selecionada':'Projects e memória pessoal'}</span>{request.cursor&&<button onClick={()=>navigate({...request,cursor:undefined})}>Primeiro recorte</button>}<span className="cortex-gesture">Arraste para olhar · roda para viajar · clique para entrar</span></div>
   <div className="cortex-legend" aria-label="Tipos de registro">{(['PROJECT','SOURCE','DOCUMENT','PERSONAL_MEMORY','AGENT'] as const).map(kind=><span key={kind} data-kind={kind}><GraphKindMark kind={kind}/>{kind==='PERSONAL_MEMORY'?'Memória':kindLabels[kind]}</span>)}</div>
   {graph.loading&&<div className="cortex-state" role="status">Reunindo relações autorizadas…</div>}
   {graph.error&&<div className="cortex-state" role="alert"><p>{graph.error}</p><button onClick={()=>void graph.refresh()}>Tentar novamente</button></div>}
   {activity.error&&<p className="cortex-caption cortex-notice" role="status">Sinais de atividade indisponíveis. <button onClick={activity.retry}>Reconectar sinais</button></p>}
   {activity.latest&&<p className="cortex-caption cortex-live-receipt" role="status">{({SOURCE_READ:'Leitura autorizada',INDEX_STARTED:'Indexação iniciada',INDEX_PROGRESS:'Progresso de indexação',INDEX_COMPLETE:'Indexação concluída',MEMORY_CONFIRMED:'Memória confirmada'})[activity.latest.kind]} · {new Date(activity.latest.occurredAt).toLocaleTimeString()}</p>}
   {data&&<><div className="cortex-map"><CortexScene data={data} signals={activity.signals} signalVersion={activity.version} queryPulse={queryPulse?.revision===data.revision?queryPulse:undefined} breathing={breathing} selected={node?.id} onSelect={select} onExplore={explore} resetVersion={cameraReset} focusId={request.projectId?'project:'+request.projectId:request.focusId} focusRequest={focusRequest?.revision===data.revision?focusRequest:undefined}/>{node&&<GraphInspector node={node} edges={data.edges} close={()=>setSelection(undefined)} expand={expand}/>}</div><nav className="cortex-projects" aria-label="Viajar para um Project">{data.nodes.filter(item=>item.kind==='PROJECT').slice(0,8).map(item=><button key={item.id} aria-pressed={node?.id===item.id} onClick={()=>focus(item.id)}><GraphKindMark kind="PROJECT"/>{item.title}</button>)}</nav><div className="cortex-caption cortex-record-count"><span>{data.nodes.length} registros · {data.edges.length} relações persistidas</span><span>Estrelas ambiente decorativas. Conexões registradas e sinais de operações autorizadas.</span></div>{data.nodes.length<=1&&<p className="cortex-empty">Cadastre um Project, uma memória ou uma fonte autorizada para explorar suas relações.</p>}{data.meta.truncated&&<p className="cortex-coverage">Recorte limitado a {data.meta.nodeLimit} registros. Use a busca para acesso direto.{data.meta.nextCursor&&<button onClick={()=>navigate({...request,cursor:data.meta.nextCursor})}>Próximo recorte</button>}</p>}<details className="cortex-picker"><summary>Explorar registros por lista</summary><div>{data.nodes.map(item=><button key={item.id} aria-pressed={node?.id===item.id} onClick={()=>focus(item.id)}><small>{kindLabels[item.kind]}</small>{item.title}<IndexCoverageBadge coverage={item.indexCoverage}/></button>)}</div></details></>}
   {connectionOpen&&<ProjectMemoryPanel projectId={request.projectId} close={()=>{setMemoryPanel(false);if(navigation.entityId?.startsWith('connect:'))navigate(request)}} connected={id=>{setMemoryPanel(true);navigate({projectId:id,depth:2,nodeLimit:200})}} explore={id=>{setMemoryPanel(false);navigate({projectId:id,depth:2,nodeLimit:200})}}/>}
   <details className="cortex-help"><summary>Como funciona</summary><ol><li><strong>Arraste</strong> para olhar e use a roda para avançar ou recuar. W A S D também movem a câmera quando a cena está em foco.</li><li>Escolha um <strong>Project</strong> para viajar até sua constelação e revelar os registros disponíveis.</li><li><strong>Conectar Project</strong> permite vincular fontes autorizadas ao Project. A indexação compõe as relações reais.</li></ol><p>Estrelas e atmosfera são visuais. Sinais fortes nas conexões correspondem a navegação, pesquisa ou operações autorizadas. A memória considera somente fontes cadastradas e acessos permitidos.</p></details>
  </>}
 </section>;
}

