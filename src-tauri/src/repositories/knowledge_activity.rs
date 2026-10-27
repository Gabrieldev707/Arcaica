use crate::domain::{knowledge_activity::*,AppResult,AppError};
use rusqlite::{Connection,Transaction,params};
use serde::{Serialize,Deserialize};
#[derive(Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct StoredReceipt{pub receipt:KnowledgeReceipt,pub subject_id:String}
pub struct Row{pub cursor:i64,pub event_id:String,pub occurred_at:String,pub payload:String,pub event_type:String}
#[allow(clippy::too_many_arguments)]
pub fn record(tx:&Transaction<'_>,subject:&str,kind:ReceiptKind,source:Option<&str>,document:Option<&str>,revision:Option<&str>,project:Option<&str>,memory:Option<&str>,agent:Option<&str>,job:Option<&str>,title:&str)->AppResult<KnowledgeReceipt>{
 crate::domain::validation::id(subject)?;
 let subject_agent=super::access::subject(tx,subject)?.and_then(|s|s.agent_id);
 let now=chrono::Utc::now().to_rfc3339();let mut receipt=KnowledgeReceipt{event_id:String::new(),kind,occurred_at:now.clone(),source_id:source.map(Into::into),document_id:document.map(Into::into),revision_id:revision.map(Into::into),memory_id:memory.map(Into::into),project_id:project.map(Into::into),agent_id:agent.map(Into::into).or(subject_agent),job_id:job.map(Into::into)};receipt.validate()?;
 let payload=serde_json::to_value(StoredReceipt{receipt:receipt.clone(),subject_id:subject.into()}).map_err(|_|AppError::Internal)?;
 let event_kind=match kind{ReceiptKind::SourceRead=>"SOURCE_READ",ReceiptKind::IndexStarted=>"INDEX_STARTED",ReceiptKind::IndexProgress=>"INDEX_PROGRESS",ReceiptKind::IndexComplete=>"INDEX_COMPLETE",ReceiptKind::MemoryConfirmed=>"PERSONAL_MEMORY_CONFIRMED"};
 receipt.event_id=super::history::record_change_payload(tx,event_kind,project,agent,title,&now,&payload)?;Ok(receipt)
}
pub fn scan(c:&Connection,after:i64)->rusqlite::Result<Vec<Row>>{
 let mut s=c.prepare("SELECT rowid,id,occurred_at,payload_json,type FROM events WHERE rowid>?1 ORDER BY rowid LIMIT 1000")?;
 let rows=s.query_map([after],|r|Ok(Row{cursor:r.get(0)?,event_id:r.get(1)?,occurred_at:r.get(2)?,payload:r.get(3)?,event_type:r.get(4)?}))?.collect();rows
}
pub fn memory_in_scope(c:&Connection,id:&str,project:Option<&str>)->rusqlite::Result<bool>{
 c.query_row("SELECT EXISTS(SELECT 1 FROM personal_memories m WHERE m.id=?1 AND m.status='CONFIRMED' AND (?2 IS NULL OR EXISTS(SELECT 1 FROM memory_evidence e WHERE e.personal_memory_id=m.id AND e.origin='WORKSPACE_PROJECT:'||?2)))",params![id,project],|r|r.get(0))
}
