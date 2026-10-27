import {IndexCoverageBadge} from '../../memory/IndexCoverageBadge';
import {actions} from '../../core/store';
import {openSource} from '../../memory/navigation';
import type {GraphNode,GraphEdge} from './types';
import {canOpenRecord} from './recordAvailability.mjs';
import {FolderTree,Folder,FileText,Brain,Bot,StickyNote,Orbit,ArrowUpRight,Expand,X} from 'lucide-react';

export const kindLabels:Record<GraphNode['kind'],string>={PROJECT:'Project',PERSONAL:'Pessoal',AGENT:'Agent',SOURCE:'Pasta',DOCUMENT:'Documento',PERSONAL_MEMORY:'Memória pessoal',MEMORY:'Memória do Agent',NOTE:'Nota'};
const kindIcons={PROJECT:FolderTree,PERSONAL:Orbit,AGENT:Bot,SOURCE:Folder,DOCUMENT:FileText,PERSONAL_MEMORY:Brain,MEMORY:Brain,NOTE:StickyNote};
export function GraphKindMark({kind}:{kind:GraphNode['kind']}){const Icon=kindIcons[kind];return <Icon size={15} aria-hidden="true"/>}
export function openGraphRecord(node:GraphNode){
 const id=node.id.slice(node.id.indexOf(':')+1),project=node.projectIds[0];
 switch(node.kind){
  case 'PROJECT':void actions.openProject(id);break;
  case 'AGENT':void actions.openAgent(id);break;
  case 'NOTE':actions.openPersonal('notes',id,project);break;
  case 'PERSONAL_MEMORY':actions.navigate('memory','knowledge:'+id);break;
  case 'MEMORY':actions.openRecord('memory',id,project);break;
  case 'DOCUMENT':if(node.sourceRef)openSource(node.sourceRef);break;
  case 'SOURCE':actions.navigate('memory','sources');break;
  case 'PERSONAL':actions.navigate('memory');break;
 }
}
export function GraphInspector({node,edges,close,expand}:{node:GraphNode;edges:GraphEdge[];close:()=>void;expand:(node:GraphNode)=>void}){
 const related=edges.filter(e=>e.from===node.id||e.to===node.id);
 return <aside className="cortex-inspector" aria-label="Registro selecionado" data-kind={node.kind}><div className="cortex-inspector-heading"><small><GraphKindMark kind={node.kind}/>{kindLabels[node.kind]}</small><button aria-label="Fechar registro" onClick={close}><X size={16} aria-hidden="true"/></button></div><h2>{node.title}</h2><p>{node.state}</p><IndexCoverageBadge coverage={node.indexCoverage} details/><details className="cortex-record-id"><summary>Identificador</summary><small className="cortex-id">{node.id}</small></details><p>{related.length} relações neste recorte.</p>{node.kind==='PROJECT'&&<p>Organiza seus Agents, pastas e memórias. Uma pasta é vinculada a este Project ao ser cadastrada.</p>}{node.kind==='SOURCE'&&<p>Pasta cadastrada como fonte. Os documentos aparecem depois da indexação autorizada.</p>}{related.some(e=>e.state==='HISTORICAL')&&<p>Evidência histórica: a fonte será revalidada ao abrir.</p>}{node.sourceRef&&<p>Referência indexada. Abrir solicita leitura e revalida acesso e versão da fonte.</p>}{!canOpenRecord(node)&&<p>Este documento ainda não possui trecho indexado disponível. Reindexe a fonte para abri-lo.</p>}<div className="cortex-inspector-actions"><button className="cortex-primary" disabled={!canOpenRecord(node)} onClick={()=>openGraphRecord(node)}><ArrowUpRight size={15} aria-hidden="true"/>Abrir registro</button>{['PROJECT','PERSONAL','SOURCE'].includes(node.kind)&&<button onClick={()=>expand(node)}><Expand size={15} aria-hidden="true"/>Explorar contexto</button>}</div></aside>;
}

