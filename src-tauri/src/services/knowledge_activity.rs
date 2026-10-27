use crate::{domain::{knowledge_activity::*,permission::Decision,AppResult},repositories::{knowledge_activity as repo,history,workspace,project,knowledge_search,access},services::access::AccessService};
use rusqlite::{Connection,TransactionBehavior};
pub struct KnowledgeActivityService;
impl KnowledgeActivityService{
 pub fn cursor(c:&Connection,subject:&str)->AppResult<i64>{AccessService::user(c,subject)?;Ok(history::event_cursor(c)?)}
 pub fn activity(c:&mut Connection,subject:&str,q:&ActivityQuery)->AppResult<ActivityPage>{
  AccessService::user(c,subject)?;q.validate()?;let tx=c.transaction_with_behavior(TransactionBehavior::Deferred)?;
  if let Some(p)=&q.project_id{if project::status(&tx,p)?.as_deref()!=Some("ACTIVE"){return Ok(ActivityPage{items:vec![],cursor:q.after.max(history::event_cursor(&tx)?),truncated:false})}}
  let rows=repo::scan(&tx,q.after)?;let mut cursor=q.after;let mut items=Vec::new();let count=rows.len();
  for row in rows{cursor=row.cursor;
   let Ok(stored)=serde_json::from_str::<repo::StoredReceipt>(&row.payload)else{continue};let mut r=stored.receipt;
   let kind=match r.kind{ReceiptKind::SourceRead=>"SOURCE_READ",ReceiptKind::IndexStarted=>"INDEX_STARTED",ReceiptKind::IndexProgress=>"INDEX_PROGRESS",ReceiptKind::IndexComplete=>"INDEX_COMPLETE",ReceiptKind::MemoryConfirmed=>"PERSONAL_MEMORY_CONFIRMED"};if row.event_type!=kind{continue}
   if r.validate().is_err(){continue}let Some(producer)=access::subject(&tx,&stored.subject_id)?else{continue};if !producer.enabled{continue}
   if let Some(source)=&r.source_id{
    let Some(src)=workspace::get(&tx,source)?else{continue};if src.status!="ENABLED"{continue}
    let scopes=if let Some(p)=&q.project_id{vec![Some(p.clone())]}else if let Some(p)=&r.project_id{vec![Some(p.clone())]}else if src.project_ids.is_empty(){vec![None]}else{src.project_ids.iter().cloned().map(Some).collect()};
    let mut allowed=None;for scope in scopes{let producer_scope=if producer.kind=="AGENT"{r.project_id.as_deref()}else{scope.as_deref()};if AccessService::evaluate(&tx,subject,"workspace.read",source,scope.as_deref())?==Decision::Allow&&AccessService::evaluate(&tx,&stored.subject_id,"workspace.read",source,producer_scope)?==Decision::Allow{allowed=Some(scope);break}}
    let Some(scope)=allowed else{continue};r.project_id=scope;
    if let(Some(d),Some(v))=(&r.document_id,&r.revision_id){let Some(reference)=knowledge_search::reference(&tx,d,v)?else{continue};if reference.source_id!=*source||reference.state!="CURRENT"||reference.document_state!="CURRENT"{continue}}
   }else if r.kind!=ReceiptKind::MemoryConfirmed{continue}
   if let Some(memory)=&r.memory_id{if !repo::memory_in_scope(&tx,memory,q.project_id.as_deref())?{continue}}
   r.event_id=row.event_id;r.occurred_at=row.occurred_at;items.push(r);if items.len()>=q.limit as usize{break}
  }
  let more=cursor<history::event_cursor(&tx)?;let result=ActivityPage{items,cursor,truncated:more||count==1000};tx.commit()?;Ok(result)
 }
}
