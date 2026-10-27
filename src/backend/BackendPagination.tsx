import {useState} from 'react';import {ChevronLeft,ChevronRight} from 'lucide-react';
import {actions,useArcadia} from '../core/store';import {backendPages} from './arcadiaApi';
export function BackendPagination({mode}:{mode:'agents'|'projects'}){
 const {dataSource}=useArcadia();const [busy,setBusy]=useState(false),[error,setError]=useState('');if(dataSource!=='SQLITE')return null;
 const offset=mode==='agents'?backendPages.agentOffset:backendPages.projectOffset,more=mode==='agents'?backendPages.hasMoreAgents:backendPages.hasMoreProjects;
 if(offset===0&&!more)return null;
 async function change(next:number){setBusy(true);setError('');try{await actions.backendPage(mode,next)}catch{setError('Não foi possível carregar a página.')}finally{setBusy(false)}}
 return <nav className="backend-pagination glass" aria-label={`Paginação ${mode}`} aria-busy={busy}><button aria-label="Página anterior" disabled={busy||offset===0} onClick={()=>void change(offset-100)}><ChevronLeft size={16}/></button><span role="status">{busy?'Carregando…':`Página ${Math.floor(offset/100)+1}`}</span><button aria-label="Próxima página" disabled={busy||!more||offset>=999900} onClick={()=>void change(offset+100)}><ChevronRight size={16}/></button>{error&&<small role="alert">{error}</small>}</nav>;
}
