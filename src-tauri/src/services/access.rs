use crate::{
    domain::{
        access::{scope, SourceOperation, Subject, CAPABILITIES, LOCAL_USER},
        permission::Decision,
        AppError, AppResult,
    },
    repositories::{access, history, permission, project, workspace},
};
use rusqlite::{Connection, TransactionBehavior};
use sha2::{Digest, Sha256};
pub struct AccessService;
impl AccessService {
    pub fn user(c: &Connection, actor: &str) -> AppResult<()> {
        let subject = access::subject(c, actor)?.ok_or(AppError::PermissionDenied)?;
        if actor != LOCAL_USER || subject.kind != "USER" || !subject.enabled {
            return Err(AppError::PermissionDenied);
        }
        Ok(())
    }
    pub fn agent_subject(c: &mut Connection, agent: &str) -> AppResult<Subject> {
        crate::domain::validation::id(agent)?;
        super::validation::editable_agent(c, agent)?;
        let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let id = match access::for_agent(&tx, agent)? {
            Some(id) => id,
            None => {
                let id = uuid::Uuid::new_v4().to_string();
                access::insert_agent(&tx, &id, agent, &chrono::Utc::now().to_rfc3339())?;
                id
            }
        };
        let s = access::subject(&tx, &id)?.ok_or(AppError::NotFound)?;
        tx.commit()?;
        Ok(s)
    }
    pub fn set_grant(
        c: &mut Connection,
        actor: &str,
        subject: &str,
        source: &str,
        project: Option<&str>,
        cap: &str,
        decision: &str,
    ) -> AppResult<()> {
        Self::user(c, actor)?;
        crate::domain::validation::id(subject)?;
        crate::domain::validation::id(source)?;
        crate::domain::validation::optional_id(project)?;
        if !CAPABILITIES.contains(&cap) || !["ALLOW", "ASK", "DENY"].contains(&decision) {
            return Err(AppError::InvalidInput);
        }
        let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let s = access::subject(&tx, subject)?.ok_or(AppError::NotFound)?;
        let src = workspace::get(&tx, source)?.ok_or(AppError::NotFound)?;
        if src.status != "ENABLED" {
            return Err(AppError::InvalidState);
        }
        if let Some(p) = project {
            if !src.project_ids.iter().any(|id| id == p) {
                return Err(AppError::PermissionDenied);
            }
            super::validation::editable_project(&tx, p)?;
        }
        if let Some(agent) = s.agent_id {
            let a = permission::agent_subject(&tx, &agent)?.ok_or(AppError::NotFound)?;
            if project.is_none() || a.project_id.as_deref() != project {
                return Err(AppError::PermissionDenied);
            }
        }
        let now = chrono::Utc::now().to_rfc3339();
        access::set_rule(&tx, subject, cap, &scope(source, project), decision, &now)?;
        history::record_change(
            &tx,
            "WORKSPACE_GRANT_CHANGED",
            project,
            None,
            "Permissão da fonte alterada",
            &now,
        )?;
        tx.commit()?;
        Ok(())
    }
    pub fn evaluate(
        c: &Connection,
        subject: &str,
        cap: &str,
        source: &str,
        project: Option<&str>,
    ) -> AppResult<Decision> {
        crate::domain::validation::id(subject)?;
        crate::domain::validation::id(source)?;
        crate::domain::validation::optional_id(project)?;
        if !CAPABILITIES.contains(&cap) {
            return Err(AppError::InvalidInput);
        }
        let s = access::subject(c, subject)?.ok_or(AppError::NotFound)?;
        let src = workspace::get(c, source)?.ok_or(AppError::NotFound)?;
        if !s.enabled || src.status != "ENABLED" || !permission::capability_enabled(c, cap)? {
            return Ok(Decision::Deny);
        }
        if let Some(p) = project {
            if !src.project_ids.iter().any(|id| id == p)
                || project::status(c, p)?.as_deref() != Some("ACTIVE")
            {
                return Ok(Decision::Deny);
            }
        }
        let mut legacy = Decision::Allow;
        if let Some(agent) = s.agent_id {
            if project.is_none() {
                return Ok(Decision::Deny);
            }
            legacy = super::PermissionService::evaluate(c, &agent, project, cap, "")?;
            if legacy == Decision::Deny {
                return Ok(Decision::Deny);
            }
        }
        let rule = access::decision(c, subject, cap, &scope(source, project))?;
        Ok(match rule.as_deref() {
            Some("ALLOW") if legacy == Decision::Allow => Decision::Allow,
            Some("ALLOW" | "ASK") => Decision::Ask,
            _ => Decision::Deny,
        })
    }
    pub fn require(
        c: &Connection,
        subject: &str,
        cap: &str,
        source: &str,
        project: Option<&str>,
    ) -> AppResult<()> {
        if Self::evaluate(c, subject, cap, source, project)? != Decision::Allow {
            return Err(AppError::PermissionDenied);
        }
        Ok(())
    }
    pub fn begin(
        c: &mut Connection,
        subject: &str,
        source: &str,
        project: Option<&str>,
        cap: &str,
        target: &str,
        key: &str,
    ) -> AppResult<SourceOperation> {
        if key.is_empty() || key.len() > 128 || target.len() > 512 {
            return Err(AppError::InvalidInput);
        }
        let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let decision = Self::evaluate(&tx, subject, cap, source, project)?;
        if decision == Decision::Deny {
            return Err(AppError::PermissionDenied);
        }
        let s = access::subject(&tx, subject)?.ok_or(AppError::NotFound)?;
        let src = workspace::get(&tx, source)?.ok_or(AppError::NotFound)?;
        let now = chrono::Utc::now();
        let id = uuid::Uuid::new_v4().to_string();
        let target_ref = serde_json::to_string(&(source, src.policy_revision, target))
            .map_err(|_| AppError::InvalidInput)?;
        let token = format!(
            "{:x}",
            Sha256::digest(format!(
                "{id}:{subject}:{target_ref}:{}",
                uuid::Uuid::new_v4()
            ))
        );
        let o = SourceOperation {
            id,
            subject_id: subject.into(),
            project_id: project.map(str::to_string),
            capability: cap.into(),
            target_ref,
            context_hash: token,
            grant_revision: s.revision,
            status: if decision == Decision::Ask {
                "WAITING_PERMISSION"
            } else {
                "AUTHORIZED"
            }
            .into(),
            expires_at: (now + chrono::Duration::minutes(10)).to_rfc3339(),
        };
        access::insert_operation(&tx, &o, key, &now.to_rfc3339())?;
        if decision == Decision::Ask {
            access::insert_approval(&tx, &o)?;
        }
        history::record_change(
            &tx,
            "SOURCE_OPERATION_REQUESTED",
            project,
            None,
            "Acesso local solicitado",
            &now.to_rfc3339(),
        )?;
        tx.commit()?;
        Ok(o)
    }
    pub fn resolve(
        c: &mut Connection,
        actor: &str,
        operation: &str,
        token: &str,
        allow: bool,
    ) -> AppResult<()> {
        Self::user(c, actor)?;
        crate::domain::validation::id(operation)?;
        let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let now = chrono::Utc::now().to_rfc3339();
        let op = access::operation(&tx, operation)?.ok_or(AppError::NotFound)?;
        if op.status != "WAITING_PERMISSION"
            || !access::resolve(&tx, operation, token, allow, &now)?
        {
            return Err(AppError::Conflict);
        }
        if !allow {
            access::operation_state(&tx, operation, "CANCELLED", &now)?;
        }
        history::record_change(
            &tx,
            "SOURCE_APPROVAL_RESOLVED",
            op.project_id.as_deref(),
            None,
            "Decisão de acesso registrada",
            &now,
        )?;
        tx.commit()?;
        Ok(())
    }
    // Called in the same short transaction that publishes the read/effect receipt.
    pub fn consume(
        c: &Connection,
        operation: &str,
        token: &str,
        subject: &str,
        source: &str,
        target: &str,
    ) -> AppResult<()> {
        Self::check_operation(c, operation, token, subject, source, target)?;
        let op = access::operation(c, operation)?.ok_or(AppError::NotFound)?;
        let now = chrono::Utc::now().to_rfc3339();
        let s = access::subject(c, subject)?.ok_or(AppError::NotFound)?;
        let src = workspace::get(c, source)?.ok_or(AppError::NotFound)?;
        let expected = serde_json::to_string(&(source, src.policy_revision, target))
            .map_err(|_| AppError::InvalidInput)?;
        if op.subject_id != subject
            || op.context_hash != token
            || op.target_ref != expected
            || op.grant_revision != s.revision
            || op.expires_at <= now
            || !["AUTHORIZED", "WAITING_PERMISSION"].contains(&op.status.as_str())
        {
            return Err(AppError::PermissionDenied);
        }
        let d = Self::evaluate(c, subject, &op.capability, source, op.project_id.as_deref())?;
        if d == Decision::Deny
            || (op.status == "WAITING_PERMISSION" && !access::consume(c, operation, token, &now)?)
            || (d == Decision::Ask && op.status != "WAITING_PERMISSION")
        {
            return Err(AppError::PermissionDenied);
        }
        access::operation_state(c, operation, "SUCCEEDED", &now)?;
        Ok(())
    }
    pub fn check_operation(
        c: &Connection,
        operation: &str,
        token: &str,
        subject: &str,
        source: &str,
        target: &str,
    ) -> AppResult<SourceOperation> {
        let op = access::operation(c, operation)?.ok_or(AppError::NotFound)?;
        let now = chrono::Utc::now().to_rfc3339();
        let s = access::subject(c, subject)?.ok_or(AppError::NotFound)?;
        let src = workspace::get(c, source)?.ok_or(AppError::NotFound)?;
        let expected = serde_json::to_string(&(source, src.policy_revision, target))
            .map_err(|_| AppError::InvalidInput)?;
        if op.subject_id != subject
            || op.context_hash != token
            || op.target_ref != expected
            || op.grant_revision != s.revision
            || op.expires_at <= now
            || !["AUTHORIZED", "WAITING_PERMISSION"].contains(&op.status.as_str())
        {
            return Err(AppError::PermissionDenied);
        }
        let decision =
            Self::evaluate(c, subject, &op.capability, source, op.project_id.as_deref())?;
        if decision == Decision::Deny
            || (op.status == "WAITING_PERMISSION" && !access::approved(c, operation, token, &now)?)
            || (decision == Decision::Ask && op.status != "WAITING_PERMISSION")
        {
            return Err(AppError::PermissionDenied);
        }
        Ok(op)
    }
}
