import {useDismissLayer} from './dismissal';
import {useEffect,useState} from 'react';
import {setCompanionMood} from './companionSignal';
import {recentWorldHit} from '../world/worldHit';
import {MessageCircle,Send,X} from 'lucide-react';
import {resolveCompanionCommand,type GlobalSearchResult} from './search';
import './usability.css';

type CompanionState='IDLE'|'INPUT'|'ACTING'|'ERROR';
export function Companion(){
 const [open,setOpen]=useState(false),[input,setInput]=useState(''),[state,setState]=useState<CompanionState>('IDLE'),[message,setMessage]=useState(''),[choices,setChoices]=useState<GlobalSearchResult[]>([]);
 async function choose(result:GlobalSearchResult){setState('ACTING');try{await result.action();setMessage(`Aberto: ${result.title}`);setInput('');setChoices([]);setState('INPUT')}catch{setMessage('Este item não está mais disponível.');setState('ERROR')}}
 async function submit(){if(!input.trim())return;setState('ACTING');setChoices([]);try{const outcome=await resolveCompanionCommand(input);if(outcome.status==='MATCH'){await choose(outcome.matches[0]);return}if(outcome.status==='AMBIGUOUS'){setChoices(outcome.matches);setMessage('Encontrei mais de uma opção. Escolha uma.');setState('INPUT');return}setMessage('Não encontrei esse comando local. Tente “abrir conexões” ou “criar Agent”.');setState('ERROR')}catch{setMessage('Não consegui consultar os dados locais agora.');setState('ERROR')}}
 useDismissLayer({enabled:open,priority:90,group:'TRANSIENT',selector:'.companion-shell',close:()=>setOpen(false),canClose:()=>state!=='ACTING'&&!recentWorldHit()});
 // BMO (the Companion's body in the Reino) opens the panel when clicked, and wears the panel's mood on its screen.
 useEffect(()=>{const openFromWorld=()=>{setOpen(true);setState('INPUT')};window.addEventListener('arcadia:companion-open',openFromWorld);return()=>window.removeEventListener('arcadia:companion-open',openFromWorld)},[]);
 useEffect(()=>{setCompanionMood(open?state:'CLOSED')},[open,state]);
 return <div className="companion-shell"><button className="companion-toggle glass" aria-label="Abrir Companion" aria-expanded={open} onClick={()=>{setOpen(value=>!value);setState('INPUT')}}><MessageCircle size={19}/><span>Companion</span></button>{open&&<aside className="companion-panel glass" aria-label="Companion local"><div className="panel-heading"><div><h2>Companion</h2><p>Comandos locais e navegação.</p></div><button className="icon-button" aria-label="Fechar Companion" onClick={()=>setOpen(false)}><X size={17}/></button></div><p className="companion-status" role="status" data-state={state}>{message||'O que você quer abrir?'}</p>{choices.length>0&&<div className="companion-choices">{choices.map(item=><button key={`${item.type}-${item.id}`} onClick={()=>void choose(item)}>{item.title}<small>{item.type}</small></button>)}</div>}<form onSubmit={event=>{event.preventDefault();void submit()}}><input autoFocus aria-label="Comando do Companion" placeholder="Ex.: abrir Agent Atlas" maxLength={120} value={input} disabled={state==='ACTING'} onChange={event=>setInput(event.target.value)}/><button aria-label="Executar comando" disabled={state==='ACTING'||!input.trim()} type="submit"><Send size={17}/></button></form><small>Comandos determinísticos. Sem modelo de IA nesta versão.</small></aside>}</div>;
}
