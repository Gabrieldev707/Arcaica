use crate::domain::{AppError, AppResult, MemoryEntry};
use crate::repositories::{agent, history, memory, project};
use chrono::Utc;
use rusqlite::{Connection, TransactionBehavior};
use uuid::Uuid;

pub struct MemoryService;

impl MemoryService {
    pub fn create(
        conn: &mut Connection,
        project_id: Option<&str>,
        agent_id: Option<&str>,
        kind: &str,
        content: &str,
        source: &str,
        source_event_id: Option<&str>,
    ) -> AppResult<MemoryEntry> {
        Self::create_with_confidence(
            conn,
            project_id,
            agent_id,
            kind,
            content,
            source,
            source_event_id,
            None,
        )
    }

    #[allow(clippy::too_many_arguments)]
    pub fn create_with_confidence(
        conn: &mut Connection,
        project_id: Option<&str>,
        agent_id: Option<&str>,
        kind: &str,
        content: &str,
        source: &str,
        source_event_id: Option<&str>,
        confidence: Option<f64>,
    ) -> AppResult<MemoryEntry> {
        if confidence.is_some_and(|value| !value.is_finite() || !(0.0..=1.0).contains(&value)) {
            return Err(AppError::InvalidInput);
        }
        crate::domain::validation::optional_id(source_event_id)?;
        crate::domain::validation::optional_id(project_id)?;
        crate::domain::validation::optional_id(agent_id)?;
        if project_id.is_none() && agent_id.is_none()
            || content.trim().is_empty()
            || content.len() > 16384
            || ![
                "NOTE",
                "FACT",
                "DECISION",
                "INSIGHT",
                "SESSION_SUMMARY",
                "PREFERENCE",
                "CONTEXT",
            ]
            .contains(&kind)
            || !["USER", "AGENT", "SYSTEM", "IMPORT"].contains(&source)
        {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if let Some(id) = agent_id {
            super::validation::editable_agent(&tx, id)?;
        }
        if let Some(id) = project_id {
            super::validation::editable_project(&tx, id)?;
        }
        if let Some(event) = source_event_id {
            if !history::event_matches_scope(&tx, event, project_id, agent_id)? {
                return Err(AppError::InvalidInput);
            }
        }
        if let Some(agent_id) = agent_id {
            let agent_project = agent::project_id_if_not_archived(&tx, agent_id)?;
            let Some(agent_project) = agent_project else {
                return Err(AppError::NotFound);
            };
            if project_id.is_some() && agent_project.as_deref() != project_id {
                return Err(AppError::InvalidInput);
            }
        }
        if let Some(project_id) = project_id {
            let exists = project::exists_not_archived(&tx, project_id)?;
            if !exists {
                return Err(AppError::NotFound);
            }
        }
        let now = Utc::now().to_rfc3339();
        let value = MemoryEntry {
            id: Uuid::new_v4().to_string(),
            project_id: project_id.map(str::to_string),
            agent_id: agent_id.map(str::to_string),
            kind: kind.into(),
            content: content.into(),
            source: source.into(),
            source_event_id: source_event_id.map(str::to_string),
            confidence,
            created_at: now.clone(),
            updated_at: now.clone(),
            archived_at: None,
        };
        memory::insert(&tx, &value)?;
        history::record_change(
            &tx,
            "MEMORY_CREATED",
            project_id,
            agent_id,
            "Memória criada",
            &now,
        )?;
        tx.commit()?;
        Ok(value)
    }

    pub fn list(
        conn: &Connection,
        project_id: Option<&str>,
        agent_id: Option<&str>,
        include_archived: bool,
        limit: i64,
        offset: i64,
    ) -> AppResult<Vec<MemoryEntry>> {
        crate::domain::validation::page(limit, offset)?;
        crate::domain::validation::optional_id(project_id)?;
        crate::domain::validation::optional_id(agent_id)?;
        if project_id.is_none() && agent_id.is_none() || !(1..=100).contains(&limit) || offset < 0 {
            return Err(AppError::InvalidInput);
        }
        Ok(memory::list(
            conn,
            project_id,
            agent_id,
            include_archived,
            limit,
            offset,
        )?)
    }

    pub fn archive(conn: &mut Connection, id: &str) -> AppResult<()> {
        crate::domain::validation::id(id)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let old = memory::get(&tx, id)?.ok_or(AppError::NotFound)?;
        if old.archived_at.is_some() {
            return Err(AppError::Conflict);
        }
        let now = Utc::now().to_rfc3339();
        memory::archive(&tx, id, &now)?;
        history::record_change(
            &tx,
            "MEMORY_ARCHIVED",
            old.project_id.as_deref(),
            old.agent_id.as_deref(),
            "Memória arquivada",
            &now,
        )?;
        tx.commit()?;
        Ok(())
    }
}
