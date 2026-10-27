use crate::{domain::{knowledge_graph::*,permission::Decision,AppError,AppResult},repositories::{knowledge_graph as repo,history,project},services::access::AccessService};
use rusqlite::{Connection,TransactionBehavior};
use sha2::{Sha256,Digest};
use std::collections::{BTreeMap,BTreeSet};

pub struct KnowledgeGraphService;
fn digest(value:&str)->String{format!("{:x}",Sha256::digest(value.as_bytes()))}
fn personal()->GraphNode{GraphNode{id:"personal:local".into(),kind:GraphKind::Personal,title:"Pessoal".into(),project_ids:vec![],state:"LOCAL".into(),source_ref:None,index_coverage:None}}
impl KnowledgeGraphService {
 pub fn snapshot(c:&mut Connection,subject:&str,q:&GraphRequest)->AppResult<GraphSnapshot>{
  q.validate()?;AccessService::user(c,subject)?;
  let tx=c.transaction_with_behavior(TransactionBehavior::Deferred)?;
  let mut project_id=q.project_id.clone();let mut source_id=None;let mut is_personal=false;
  if let Some(focus)=q.focus_id.as_deref(){
   if focus=="personal:local"{if project_id.is_some(){return Err(AppError::InvalidInput)}is_personal=true}
   else if let Some(id)=focus.strip_prefix("project:"){if project_id.as_deref().is_some_and(|p|p!=id){return Err(AppError::InvalidInput)}project_id=Some(id.into())}
   else if let Some(id)=focus.strip_prefix("source:"){source_id=Some(id.to_string())}
   else{return Err(AppError::InvalidInput)}
  }
  if let Some(p)=&project_id{if !matches!(project::status(&tx,p)?.as_deref(),Some("ACTIVE"|"PAUSED")){return Err(AppError::NotFound)}}
  let overview=project_id.is_none()&&!is_personal&&source_id.is_none();
  let network_overview=overview&&q.depth==2&&q.node_limit>=4;
  let scope=digest(&serde_json::to_string(&("source-landmarks-v1",subject,&project_id,&q.focus_id,q.depth,q.node_limit)).map_err(|_|AppError::Internal)?);
  let revision=digest(&format!("{}:{scope}:{}",history::event_cursor(&tx)?,crate::repositories::index_coverage::revision(&tx)?));
  let after=if let Some(cursor)=&q.cursor{let cursor:GraphCursor=serde_json::from_str(cursor).map_err(|_|AppError::InvalidInput)?;if cursor.scope!=scope||cursor.revision!=revision{return Err(AppError::Conflict)}cursor.after}else{String::new()};
  let mut anchors=Vec::new();
  if let Some(p)=&project_id{anchors.extend(repo::projects(&tx,Some(p),"",1)?)}else{anchors.push(personal())}
  // Overview is a bounded sample of real Project subgraphs, not invented links.
  // Cursors page Project groups; drilling into a Project retains full leaf paging.
  let mut network_next=None;let mut sampled=false;
  let mut network_projects=Vec::new();
  if network_overview{
   let groups=8usize.min((q.node_limit as usize).saturating_sub(1)/3);
   if groups>0{network_projects=repo::projects(&tx,None,&after,groups+1)?;if network_projects.len()>groups{network_projects.truncate(groups);network_next=network_projects.last().map(|n|n.id.clone())}anchors.extend(network_projects.clone())}
  }
  let preview_ids:BTreeSet<_>=network_projects.iter().flat_map(|n|n.project_ids.iter().cloned()).collect();
  let mut allowed=Vec::new();let mut sources=Vec::new();
  if !overview||network_overview{
   for src in repo::source_candidates(&tx,project_id.as_deref(),source_id.as_deref())?{
        let scopes:Vec<Option<String>>=if let Some(p)=&project_id{vec![Some(p.clone())]}else if src.project_ids.is_empty(){vec![None]}else{src.project_ids.iter().cloned().map(Some).collect()};
    let mut visible_projects=Vec::new();let mut visible=false;
    for p in scopes{if network_overview&&!p.as_ref().is_some_and(|id|preview_ids.contains(id)){continue}if AccessService::evaluate(&tx,subject,"workspace.read",&src.id,p.as_deref())?==Decision::Allow{allowed.push((src.id.clone(),p.clone()));visible=true;if let Some(p)=p{visible_projects.push(p)}}}
    if visible{visible_projects.sort();visible_projects.dedup();sources.push(GraphNode{id:format!("source:{}",src.id),kind:GraphKind::Source,title:src.display_name,project_ids:visible_projects,state:"ENABLED".into(),source_ref:None,index_coverage:None})}
   }
   if let Some(s)=&source_id{let source=sources.iter().find(|n|n.id==format!("source:{s}")).ok_or(AppError::NotFound)?;anchors.push(source.clone())}
  }
  // Keep a bounded number of authorized folder landmarks on every Project page.
  // Otherwise document:* IDs fill the budget before source:* and hide the path
  // from Project to folder. Leave capacity for at least one pageable leaf.
  if project_id.is_some()&&source_id.is_none()&&q.node_limit>=4{
   anchors.extend(sources.iter().take(2.min((q.node_limit as usize).saturating_sub(2))).cloned());
  }
  let budget=(q.node_limit as usize).saturating_sub(anchors.len());
  let mut candidates=if network_overview{
   let mut nodes=Vec::new();let per_group=12usize.min(budget/network_projects.len().max(1));
   for p in &network_projects{
    let id=&p.project_ids[0];let group_sources:Vec<_>=sources.iter().filter(|n|n.project_ids.contains(id)).take(2.min(per_group)).cloned().collect();
    let remaining=per_group.saturating_sub(group_sources.len());let scopes:Vec<_>=allowed.iter().filter(|(_,p)|p.as_deref()==Some(id)).cloned().collect();let mut leaves=repo::leaves(&tx,Some(id),false,None,&scopes,true,"",remaining+1)?;
    sampled|=leaves.len()>remaining||sources.iter().filter(|n|n.project_ids.contains(id)).count()>group_sources.len();leaves.truncate(remaining);nodes.extend(group_sources);nodes.extend(leaves);
   }nodes
  }else if overview{repo::projects(&tx,None,&after,budget+1)?}else{repo::leaves(&tx,project_id.as_deref(),is_personal,source_id.as_deref(),&allowed,q.depth==2||source_id.is_some(),&after,budget+1)?};
  if !overview&&source_id.is_none(){candidates.extend(sources.into_iter().filter(|n|n.id>after))}
  let anchor_ids:BTreeSet<_>=anchors.iter().map(|n|n.id.clone()).collect();
  candidates.retain(|n|!anchor_ids.contains(&n.id));candidates.sort_by(|a,b|a.id.cmp(&b.id));candidates.dedup_by(|a,b|a.id==b.id);
  let mut truncated=candidates.len()>budget||sampled||network_next.is_some();candidates.truncate(budget);
  let mut last=candidates.last().map(|n|n.id.clone());
  anchors.extend(candidates);anchors.truncate(q.node_limit as usize);
  let mut coverage=std::collections::BTreeMap::new();
  for n in &mut anchors{if n.kind==GraphKind::Project{n.index_coverage=super::index_coverage::IndexCoverageService::for_project(&tx,subject,n.id.trim_start_matches("project:"))?}else{let source=if n.kind==GraphKind::Source{Some(n.id.trim_start_matches("source:").to_string())}else{n.source_ref.as_ref().map(|r|r.source_id.clone())};if let Some(source)=source{let scope=n.source_ref.as_ref().and_then(|r|r.project_id.clone()).or_else(||n.project_ids.first().cloned());let key=(source,scope);if !coverage.contains_key(&key){coverage.insert(key.clone(),super::index_coverage::IndexCoverageService::for_source(&tx,subject,&key.0,key.1.as_deref())?);}n.index_coverage=coverage.get(&key).cloned().flatten();}}n.title=n.title.chars().filter(|c|!c.is_control()).take(120).collect()}
  let ids:BTreeSet<_>=anchors.iter().map(|n|n.id.clone()).collect();let mut edges=BTreeMap::new();
  for n in &anchors{
   let mut parents:Vec<String>=n.project_ids.iter().map(|p|format!("project:{p}")).collect();
   if n.project_ids.is_empty()&&n.kind!=GraphKind::Project&&n.kind!=GraphKind::Personal{parents.push("personal:local".into())}
   if let Some(r)=&n.source_ref{parents.push(format!("source:{}",r.source_id))}
   for parent in parents{if parent!=n.id&&ids.contains(&parent){let id=format!("{parent}>{}",n.id);edges.insert(id.clone(),GraphEdge{id,from:parent,to:n.id.clone(),relation:GraphRelation::Contains,origin_id:n.id.split_once(':').map(|(_,id)|id).unwrap_or(&n.id).into(),state:"RECORDED".into()});}}
  }
  for e in repo::evidence(&tx,&ids.iter().cloned().collect::<Vec<_>>())?{edges.insert(e.id.clone(),e);}
  if edges.len()>1000{truncated=true}let mut edges:Vec<_>=edges.into_values().take(1000).collect();
  // Bound the serialized response too; only ancestors may remain at very small budgets.
  while serde_json::to_vec(&(&anchors,&edges)).map_err(|_|AppError::Internal)?.len()>500*1024{
   if anchors.len()<=anchor_ids.len(){return Err(AppError::Unavailable)}anchors.pop();truncated=true;
   let kept:BTreeSet<_>=anchors.iter().map(|n|&n.id).collect();edges.retain(|e|kept.contains(&e.from)&&kept.contains(&e.to));
   last=anchors.iter().rev().find(|n|!anchor_ids.contains(&n.id)).map(|n|n.id.clone());
  }
  if network_overview{last=network_next}
  let next_cursor=if truncated{last.map(|after|serde_json::to_string(&GraphCursor{version:1,scope,revision:revision.clone(),after}).map_err(|_|AppError::Internal)).transpose()?}else{None};
  let result=GraphSnapshot{revision,nodes:anchors,edges,meta:GraphMeta{truncated,next_cursor,coverage:"REGISTERED_LOCAL_DATA".into(),node_limit:q.node_limit,edge_limit:1000}};
  if serde_json::to_vec(&result).map_err(|_|AppError::Internal)?.len()>512*1024{return Err(AppError::Unavailable)}
  tx.commit()?;Ok(result)
 }
}

