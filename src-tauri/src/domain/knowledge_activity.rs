use serde::{Serialize,Deserialize};
use super::{AppResult,AppError};
#[derive(Debug,Clone,Copy,PartialEq,Eq,Serialize,Deserialize)]
#[serde(rename_all="SCREAMING_SNAKE_CASE")]
pub enum ReceiptKind{SourceRead,IndexStarted,IndexProgress,IndexComplete,MemoryConfirmed}
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct KnowledgeReceipt{
 pub event_id:String,pub kind:ReceiptKind,pub occurred_at:String,
 pub source_id:Option<String>,pub document_id:Option<String>,pub revision_id:Option<String>,
 pub memory_id:Option<String>,pub project_id:Option<String>,pub agent_id:Option<String>,pub job_id:Option<String>,
}
impl KnowledgeReceipt{
 pub fn validate(&self)->AppResult<()>{
  for id in [&self.source_id,&self.document_id,&self.revision_id,&self.memory_id,&self.project_id,&self.agent_id,&self.job_id].into_iter().flatten(){super::validation::id(id)?;}
  if (self.kind==ReceiptKind::SourceRead&&(self.source_id.is_none()||self.document_id.is_none()||self.revision_id.is_none()))
   ||(self.kind==ReceiptKind::MemoryConfirmed&&self.memory_id.is_none())
   ||(matches!(self.kind,ReceiptKind::IndexStarted|ReceiptKind::IndexProgress|ReceiptKind::IndexComplete)&&(self.source_id.is_none()||self.job_id.is_none())){return Err(AppError::InvalidInput)}
  Ok(())
 }
}
#[derive(Debug,Clone,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct ActivityQuery{pub after:i64,pub project_id:Option<String>,pub limit:i64}
impl ActivityQuery{pub fn validate(&self)->AppResult<()>{super::validation::optional_id(self.project_id.as_deref())?;if !(0..=9_007_199_254_740_991).contains(&self.after)||!(1..=100).contains(&self.limit){return Err(AppError::InvalidInput)}Ok(())}}
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct ActivityPage{pub items:Vec<KnowledgeReceipt>,pub cursor:i64,pub truncated:bool}
