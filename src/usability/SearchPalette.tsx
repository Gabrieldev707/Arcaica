import {IndexCoverageBadge} from '../memory/IndexCoverageBadge';
import {useDismissLayer} from './dismissal';
import {useEffect,useRef,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {isTauri} from '../backend/arcadiaApi';
import {ArrowUpDown,Search,X} from 'lucide-react';
import {globalSearch,searchGroupOrder,type GlobalSearchResult} from './search';
import './usability.css';

const labels:Record<GlobalSearchResult['type'],string>={PROJECT:'Projects',AGENT:'Agents',ROOM:'Rooms',MEMORY:'Memory',ACTIVITY:'Activity',SKILL:'Skills',TASK:'Tasks',NOTE:'Notes',FILE:'Files',CALENDAR:'Calendar',GITHUB:'GitHub público',ACTION:'Actions',SOURCE:'Arquivos indexados',KNOWLEDGE:'Memória pessoal'};

export function SearchPalette({close}:{close:()=>void}){
 const [query,setQuery]=useState(''),[results,setResults]=useState<GlobalSearchResult[]>([]),[active,setActive]=useState(0),[pending,setPending]=useState(false),[error,setError]=useState('');
 const dialog=useRef<HTMLElement>(null);const generation=useRef(0);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{if(!isTauri())return;let gone=false;const stops:(()=>void)[]=[];for(const channel of ['arcadia://workspace-changed','arcadia://knowledge-changed','arcadia://index-status-changed'])void listen(channel,()=>{generation.current++;setResults([]);setRevision(v=>v+1)}).then(stop=>{if(gone)stop();else stops.push(stop)});return()=>{gone=true;stops.forEach(stop=>stop())}},[]);
 useDismissLayer({priority:100,group:'TRANSIENT',selector:'.search-dialog',close});
 const groups=searchGroupOrder.map(type=>({type,items:results.map((result,index)=>({result,index})).filter(item=>item.result.type===type)})).filter(group=>group.items.length>0);
 useEffect(()=>{const value=query.trim();const ticket=++generation.current;let active=true;if(!value){setResults([]);setPending(false);setError('');return}const timer=setTimeout(()=>{setPending(true);void globalSearch(value).then(found=>{if(active&&ticket===generation.current){setResults(found);setActive(0);setError('')}}).catch(()=>{if(active&&ticket===generation.current){setResults([]);setError('Busca local indisponível.')}}).finally(()=>{if(active&&ticket===generation.current)setPending(false)})},120);return()=>{active=false;clearTimeout(timer)}},[query,revision]);
 const indexing=results.some(result=>result.indexCoverage&&['INDEXING','QUEUED'].includes(result.indexCoverage.state));
 useEffect(()=>{if(!indexing||!query.trim())return;const timer=setInterval(()=>{if(document.visibilityState==='visible')setRevision(value=>value+1)},2000);return()=>clearInterval(timer)},[indexing,query]);
 async function choose(result:GlobalSearchResult){try{await result.action();close()}catch{setError('Este item não está mais disponível. Atualize a busca.')}}
 return <div className="modal-backdrop palette-backdrop"><section ref={dialog} role="dialog" aria-modal="true" aria-label="Busca global" className="search-dialog glass palette" onClick={event=>event.stopPropagation()} onKeyDown={event=>{if(event.key==='Tab'){const focusable=Array.from(dialog.current?.querySelectorAll<HTMLElement>('input,button')||[]);if(!focusable.length)return;const first=focusable[0],last=focusable[focusable.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}else if(event.key==='ArrowDown'){event.preventDefault();setActive(i=>Math.min(i+1,results.length-1))}else if(event.key==='ArrowUp'){event.preventDefault();setActive(i=>Math.max(i-1,0))}else if(event.key==='Enter'&&results[active]){event.preventDefault();void choose(results[active])}}}>
  <div className="search-field"><Search size={20}/><input autoFocus aria-label="Buscar na Arcádia" placeholder="Project, Agent, Room, Memory ou ação…" value={query} maxLength={120} onChange={event=>setQuery(event.target.value)}/><button className="icon-button" aria-label="Fechar busca" onClick={close}><X size={18}/></button></div>
  <div className="search-results" role="listbox" aria-label="Resultados da busca">{!query.trim()?<div className="palette-hint"><ArrowUpDown size={18}/>Digite um nome ou comando. Ex.: abrir conexões, criar Agent.</div>:pending?<p className="palette-hint">Buscando dados locais…</p>:results.length?groups.map(group=><div className="palette-group" role="group" aria-label={labels[group.type]} key={group.type}><div className="palette-group-title">{labels[group.type]}</div>{group.items.map(({result,index})=><button key={`${result.type}-${result.id}`} role="option" aria-selected={active===index} className={active===index?'palette-active':''} onMouseEnter={()=>setActive(index)} onClick={()=>void choose(result)}><span><strong>{result.title}</strong><small>{result.subtitle||labels[result.type]}</small></span><IndexCoverageBadge coverage={result.indexCoverage}/></button>)}</div>):<div className="empty"><Search/><h3>Nenhum resultado</h3><p>Tente outro nome ou comando.</p></div>}</div>
  {error&&<p className="palette-error" role="alert">{error}</p>}<footer>↑ ↓ selecionar · Enter abrir <span>Esc fechar</span></footer>
 </section></div>;
}


