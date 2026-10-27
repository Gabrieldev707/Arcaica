import {useCallback,useEffect,useState} from 'react';
import {Link2,ArrowUpRight} from 'lucide-react';
import {ServiceIcon} from './ServiceIcon';
import {arcadiaApi,isTauri} from '../backend/arcadiaApi';
import type {ConnectionDefinition} from '../backend/types';
import {actions} from '../core/store';
import './usability.css';

const label:Record<ConnectionDefinition['status'],string>={
 NOT_CONFIGURED:'Configuração pendente',AUTH_REQUIRED:'Autenticação necessária',
 NOT_CONNECTED:'Não conectado',CONNECTING:'Aguardando autorização',
 CONNECTED:'Conectado',DEGRADED:'Verificação necessária',ERROR:'Falha na conexão',
 DISABLED:'Desabilitado',COMING_LATER:'Em preparação',
};

export function ConnectionsView(){
 const [catalog,setCatalog]=useState<ConnectionDefinition[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState('');
 const [category,setCategory]=useState('ALL');
 const refresh=useCallback(async()=>{
  if(!isTauri())return;
  try {setCatalog(await arcadiaApi.connectionCatalog());setError('')}
  catch {setError('Não foi possível carregar o estado das Connections.')}
 },[]);
 useEffect(()=>{void refresh()},[refresh]);
 const connecting=catalog.some(item=>item.status==='CONNECTING');
 useEffect(()=>{if(!connecting)return;const timer=window.setInterval(()=>{void refresh()},3000);return()=>window.clearInterval(timer)},[connecting,refresh]);
 const connect=async()=>{
  setBusy('google-calendar');setError('');
  try {await arcadiaApi.connections.beginGoogleCalendar();await refresh()}
  catch(error){const code=(error as {code?:string})?.code;setError(code==='OAUTH_CLIENT_NOT_CONFIGURED'?'Configure o Client ID OAuth Desktop para ativar o Google Calendar.':'Não foi possível iniciar a conexão com Google Calendar.')}
  finally {setBusy('')}
 };
 const disconnect=async(id:string)=>{
  setBusy('google-calendar');setError('');
  try {await arcadiaApi.connections.disconnect(id);await refresh()}
  catch {setError('Não foi possível desconectar Google Calendar.')}
  finally {setBusy('')}
 };
 const verify=async(id:string)=>{
  setBusy('google-calendar');setError('');
  try {await arcadiaApi.connections.refreshGoogleCalendar(id);await refresh()}
  catch {setError('Não foi possível verificar Google Calendar. A conexão pode precisar de nova autorização.');await refresh()}
  finally {setBusy('')}
 };
 return <section className="content-panel glass connections-view">
  <div className="panel-heading"><div><h1>Connections</h1><p>Conecte serviços ao seu ecossistema.</p></div><Link2 size={23}/></div>
  <p className="connection-summary">Conectadas: {catalog.filter(item=>item.status==='CONNECTED').length} · Não conectadas: {catalog.filter(item=>item.status==='NOT_CONNECTED'||item.status==='AUTH_REQUIRED'||item.status==='NOT_CONFIGURED').length} · Em preparação: {catalog.filter(item=>item.status==='COMING_LATER').length}</p>
  <div className="connection-filters" role="group" aria-label="Filtrar Connections">{[['ALL','Todas'],['PRODUCTIVITY','Organização'],['FILES','Arquivos'],['COMMUNICATION','Comunicação'],['DEVELOPMENT','Desenvolvimento'],['DESIGN','Design']].map(([key,name])=><button key={key} aria-pressed={category===key} className={category===key?'selected':''} onClick={()=>setCategory(key)}>{name}</button>)}</div>
  <div className="connection-grid">{catalog.filter(item=>category==='ALL'||item.category===category).map(item=><article className="connection-card" key={item.key}>
   <header className="connection-identity"><ServiceIcon service={item.key}/><div><h2>{item.name}</h2><small>{item.provider}</small></div></header>
   <p className="connection-description">{item.description}</p>
   <strong className="connection-status" data-status={item.status}><i/>{label[item.status]}</strong>
   {item.status==='COMING_LATER'&&<small className="connection-future">Planejada · integração ainda indisponível</small>}
   {item.key==='github'&&<button className="connection-project-link" onClick={()=>actions.navigate('projects')}>Repositórios públicos nos Projects <ArrowUpRight size={14}/></button>}
   {item.key==='google-calendar'&&item.status!=='NOT_CONFIGURED'&&item.status!=='COMING_LATER'&&<div className="personal-quick">
    {item.status!=='CONNECTED'&&item.status!=='CONNECTING'&&<button disabled={busy!==''} onClick={()=>{void connect()}}>Conectar Google Calendar</button>}
    {item.connectionId&&item.status!=='CONNECTING'&&<button disabled={busy!==''} onClick={()=>{void verify(item.connectionId!)}}>Verificar e sincronizar</button>}
    {item.connectionId&&item.status!=='CONNECTING'&&<button disabled={busy!==''} onClick={()=>{void disconnect(item.connectionId!)}}>Desconectar</button>}
   </div>}
   {item.key==='google-calendar'&&item.status==='NOT_CONFIGURED'&&<><p className="settings-note">A configuração do Google está pendente. Quando conectada, sua agenda aparece em Calendar e Today.</p>{item.connectionId&&<button disabled={busy!==''} onClick={()=>{void disconnect(item.connectionId!)}}>Desconectar</button>}</>}
  </article>)}</div>
  {!catalog.length&&!error&&<p className="settings-note">{isTauri()?'Carregando catálogo local…':'Catálogo disponível no aplicativo desktop.'}</p>}
  {error&&<p role="alert">{error}</p>}
  <button className="text-button" onClick={()=>actions.navigate('settings')}>Abrir Settings</button>
 </section>;
}
