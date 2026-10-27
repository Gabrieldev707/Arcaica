use super::{access::AccessService, knowledge_search::KnowledgeSearch};
use crate::{
    domain::{
        access::{COMPANION, LOCAL_USER},
        knowledge::{MemoryEvidence, PersonalMemory},
        workspace::SourceRef,
        AppError, AppResult,
    },
    repositories::{access, history, knowledge as repo},
};
use rusqlite::{Connection, TransactionBehavior};
pub struct KnowledgeService;
impl KnowledgeService {
    pub fn propose(
        c: &mut Connection,
        actor: &str,
        kind: &str,
        content: &str,
        origin: &str,
        evidence: &[SourceRef],
    ) -> AppResult<PersonalMemory> {
        Self::propose_with_event(c, actor, kind, content, origin, evidence, None)
    }
    pub fn propose_with_event(
        c: &mut Connection,
        actor: &str,
        kind: &str,
        content: &str,
        origin: &str,
        evidence: &[SourceRef],
        session_event: Option<&str>,
    ) -> AppResult<PersonalMemory> {
        if ![
            "PREFERENCE",
            "FACT",
            "DECISION",
            "SESSION_SUMMARY",
            "CONTEXT",
        ]
        .contains(&kind)
            || content.trim().is_empty()
            || content.len() > 16384
            || evidence.len() > 12
        {
            return Err(AppError::InvalidInput);
        }
        if (actor == LOCAL_USER && !["USER", "IMPORT"].contains(&origin))
            || (actor != LOCAL_USER && !(actor == COMPANION && origin == "MODEL"))
        {
            return Err(AppError::PermissionDenied);
        }
        let subject = access::subject(c, actor)?.ok_or(AppError::NotFound)?;
        if !subject.enabled {
            return Err(AppError::PermissionDenied);
        }
        let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if kind == "SESSION_SUMMARY" {
            // Only the local user can select session history in this phase; Companion has no conversation grant yet.
            AccessService::user(&tx, actor)?;
            let event = session_event.ok_or(AppError::InvalidInput)?;
            crate::domain::validation::id(event)?;
            if !repo::session_event(&tx, event)? {
                return Err(AppError::InvalidInput);
            }
        } else if session_event.is_some() {
            return Err(AppError::InvalidInput);
        }
        for r in evidence {
            KnowledgeSearch::validate(&tx, actor, r, false)?;
        }
        let now = chrono::Utc::now().to_rfc3339();
        let m = PersonalMemory {
            id: uuid::Uuid::new_v4().to_string(),
            kind: kind.into(),
            content: content.into(),
            status: "PROPOSED".into(),
            source: origin.into(),
            created_at: now.clone(),
            updated_at: now.clone(),
            supersedes_id: None,
            created_by_subject_id: actor.into(),
        };
        repo::insert(&tx, &m)?;
        let event = history::record_change(
            &tx,
            "PERSONAL_MEMORY_PROPOSED",
            None,
            None,
            "Memória pessoal proposta",
            &now,
        )?;
        repo::add_evidence(&tx, &m.id, Some(&event), None, &now, origin)?;
        if let Some(event) = session_event {
            repo::add_evidence(&tx, &m.id, Some(event), None, &now, "SESSION")?;
        }
        for r in evidence {
            repo::add_evidence(&tx, &m.id, None, Some(r), &now, "WORKSPACE")?;
        }
        tx.commit()?;
        Ok(m)
    }
    pub fn list(
        c: &Connection,
        actor: &str,
        query: &str,
        limit: i64,
    ) -> AppResult<Vec<PersonalMemory>> {
        AccessService::user(c, actor)?;
        if query.chars().count() > 512 || !(1..=100).contains(&limit) {
            return Err(AppError::InvalidInput);
        }
        Ok(repo::list(c, query, limit)?)
    }
    pub fn get(c: &Connection, actor: &str, id: &str) -> AppResult<PersonalMemory> {
        AccessService::user(c, actor)?;
        crate::domain::validation::id(id)?;
        let m = repo::get(c, id)?.ok_or(AppError::NotFound)?;
        if m.status == "ARCHIVED" {
            return Err(AppError::NotFound);
        }
        Ok(m)
    }
    fn expected(c: &Connection, actor: &str, id: &str, updated: &str) -> AppResult<PersonalMemory> {
        let m = Self::get(c, actor, id)?;
        if m.updated_at != updated || !["PROPOSED", "CONFIRMED"].contains(&m.status.as_str()) {
            return Err(AppError::Conflict);
        }
        Ok(m)
    }
    pub fn confirm(
        c: &mut Connection,
        actor: &str,
        id: &str,
        updated: &str,
    ) -> AppResult<PersonalMemory> {
        let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let m = Self::expected(&tx, actor, id, updated)?;
        if m.status != "PROPOSED" {
            return Err(AppError::Conflict);
        }
        let now = chrono::Utc::now().to_rfc3339();
        repo::status(&tx, id, "CONFIRMED", &now)?;
        crate::repositories::knowledge_activity::record(
            &tx,
            actor,crate::domain::knowledge_activity::ReceiptKind::MemoryConfirmed,
            None,None,None,None,Some(id),None,None,
            "Memória pessoal confirmada",
        )?;
        let value = repo::get(&tx, id)?.ok_or(AppError::NotFound)?;
        tx.commit()?;
        Ok(value)
    }
    pub fn correct(
        c: &mut Connection,
        actor: &str,
        id: &str,
        updated: &str,
        content: &str,
    ) -> AppResult<PersonalMemory> {
        if content.trim().is_empty() || content.len() > 16384 {
            return Err(AppError::InvalidInput);
        }
        let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let old = Self::expected(&tx, actor, id, updated)?;
        let now = chrono::Utc::now().to_rfc3339();
        let next = PersonalMemory {
            id: uuid::Uuid::new_v4().to_string(),
            kind: old.kind,
            content: content.into(),
            status: "CONFIRMED".into(),
            source: "USER".into(),
            created_at: now.clone(),
            updated_at: now.clone(),
            supersedes_id: Some(old.id.clone()),
            created_by_subject_id: actor.into(),
        };
        repo::status(&tx, id, "SUPERSEDED", &now)?;
        repo::insert(&tx, &next)?;
        let event = history::record_change(
            &tx,
            "PERSONAL_MEMORY_CORRECTED",
            None,
            None,
            "Memória pessoal corrigida; histórico preservado",
            &now,
        )?;
        repo::add_evidence(&tx, &next.id, Some(&event), None, &now, "USER")?;
        access::invalidate(&tx, None, &now)?;
        tx.commit()?;
        Ok(next)
    }
    pub fn archive(c: &mut Connection, actor: &str, id: &str, updated: &str) -> AppResult<()> {
        let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        Self::expected(&tx, actor, id, updated)?;
        let now = chrono::Utc::now().to_rfc3339();
        repo::status(&tx, id, "ARCHIVED", &now)?;
        access::invalidate(&tx, None, &now)?;
        history::record_change(
            &tx,
            "PERSONAL_MEMORY_ARCHIVED",
            None,
            None,
            "Memória pessoal retirada da busca e do contexto",
            &now,
        )?;
        tx.commit()?;
        Ok(())
    }
    pub fn evidence(c: &Connection, actor: &str, id: &str) -> AppResult<Vec<MemoryEvidence>> {
        Self::get(c, actor, id)?;
        let mut rows = repo::evidence(c, id)?;
        for e in &mut rows {
            if let Some(r) = &e.source_ref {
                if KnowledgeSearch::validate(c, actor, r, false).is_err() {
                    e.available = false;
                    e.source_ref = None;
                }
            }
        }
        Ok(rows)
    }
}
