use crate::{
    domain::{Agent, AgentEmbodiment, AppError, AppResult},
    repositories::{agent, embodiment, history},
};
use rusqlite::{Connection, Transaction, TransactionBehavior};
pub struct EmbodimentService;
impl EmbodimentService {
    pub(crate) fn ensure_in_tx(tx: &Transaction<'_>, agent_id: &str) -> AppResult<AgentEmbodiment> {
        crate::domain::validation::id(agent_id)?;
        super::validation::editable_agent(tx, agent_id)?;
        if let Some(e) = embodiment::get(tx, agent_id)? {
            return Ok(e);
        }
        let a = agent::get(tx, agent_id)?.ok_or(AppError::NotFound)?;
        let now = chrono::Utc::now().to_rfc3339();
        let e = AgentEmbodiment {
            id: uuid::Uuid::new_v4().to_string(),
            agent_id: agent_id.into(),
            actor_key: format!("agent:{agent_id}"),
            chassis_key: "AGENT_CANONICAL_V1".into(),
            enabled: true,
            created_at: now.clone(),
            updated_at: now.clone(),
        };
        embodiment::insert(tx, &e)?;
        history::record_change(
            tx,
            "AGENT_EMBODIMENT_CREATED",
            a.project_id.as_deref(),
            Some(agent_id),
            "Corpo do Agent vinculado",
            &now,
        )?;
        Ok(e)
    }
    pub fn ensure(conn: &mut Connection, agent_id: &str) -> AppResult<AgentEmbodiment> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let e = Self::ensure_in_tx(&tx, agent_id)?;
        tx.commit()?;
        Ok(e)
    }
    pub fn create_agent(
        conn: &mut Connection,
        name: &str,
        role: &str,
        project_id: Option<&str>,
        home_room_id: Option<&str>,
        with_body: bool,
    ) -> AppResult<Agent> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let a = super::AgentService::create_in_tx(&tx, name, role, project_id, home_room_id)?;
        if with_body {
            Self::ensure_in_tx(&tx, &a.id)?;
        }
        tx.commit()?;
        Ok(a)
    }
    pub fn set_enabled(
        conn: &mut Connection,
        agent_id: &str,
        enabled: bool,
    ) -> AppResult<AgentEmbodiment> {
        crate::domain::validation::id(agent_id)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        super::validation::editable_agent(&tx, agent_id)?;
        let old = embodiment::get(&tx, agent_id)?.ok_or(AppError::NotFound)?;
        if old.enabled != enabled {
            let a = agent::get(&tx, agent_id)?.ok_or(AppError::NotFound)?;
            let now = chrono::Utc::now().to_rfc3339();
            embodiment::set_enabled(&tx, agent_id, enabled, &now)?;
            history::record_change(
                &tx,
                "AGENT_EMBODIMENT_CHANGED",
                a.project_id.as_deref(),
                Some(agent_id),
                "Representação do Agent alterada",
                &now,
            )?;
        }
        let value = embodiment::get(&tx, agent_id)?.ok_or(AppError::NotFound)?;
        tx.commit()?;
        Ok(value)
    }
}
