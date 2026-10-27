use rusqlite::{params,Connection,OptionalExtension,Transaction};
use serde::Serialize;

#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct ModelConfig {
    pub id:String,
    pub agent_id:String,
    pub provider_key:String,
    pub model_key:String,
    pub max_output_tokens:i64,
    pub enabled:bool,
    #[serde(skip_serializing)]
    pub credential_ref:String,
}
pub fn get(conn:&Connection,agent_id:&str)->rusqlite::Result<Option<ModelConfig>> {
    conn.query_row("SELECT id,agent_id,provider_key,model_key,max_output_tokens,enabled,credential_ref FROM agent_model_configs WHERE agent_id=?1",[agent_id],|r|Ok(ModelConfig{id:r.get(0)?,agent_id:r.get(1)?,provider_key:r.get(2)?,model_key:r.get(3)?,max_output_tokens:r.get(4)?,enabled:r.get::<_,i64>(5)?==1,credential_ref:r.get(6)?})).optional()
}
pub fn upsert(tx:&Transaction<'_>,value:&ModelConfig,now:&str)->rusqlite::Result<()> {
    tx.execute("INSERT INTO agent_model_configs(id,agent_id,provider_key,model_key,max_output_tokens,enabled,credential_ref,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?8) ON CONFLICT(agent_id) DO UPDATE SET provider_key=excluded.provider_key,model_key=excluded.model_key,max_output_tokens=excluded.max_output_tokens,enabled=excluded.enabled,credential_ref=excluded.credential_ref,updated_at=excluded.updated_at",params![value.id,value.agent_id,value.provider_key,value.model_key,value.max_output_tokens,i64::from(value.enabled),value.credential_ref,now])?;
    Ok(())
}
pub fn disable(tx:&Transaction<'_>,agent_id:&str,now:&str)->rusqlite::Result<usize> {
    tx.execute("UPDATE agent_model_configs SET enabled=0,updated_at=?2 WHERE agent_id=?1",params![agent_id,now])
}
