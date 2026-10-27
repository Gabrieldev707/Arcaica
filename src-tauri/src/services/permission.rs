use crate::domain::permission::{ApprovalRequest, Authorization, Decision, IntentContext};
use crate::domain::{AppError, AppResult};
use crate::repositories::{history, permission, project};
use chrono::{Duration, Utc};
use rusqlite::{Connection, TransactionBehavior};
use sha2::{Digest, Sha256};
use uuid::Uuid;

pub struct PermissionService;

fn equal_token(a: &str, b: &str) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.bytes().zip(b.bytes()).fold(0u8, |v, (x, y)| v | (x ^ y)) == 0
}

fn context_digest(
    operation_id: &str,
    agent_id: &str,
    project_id: Option<&str>,
    capability_key: &str,
    scope_key: &str,
    target: &str,
    revision: &str,
    nonce: &str,
) -> AppResult<String> {
    let canonical = serde_json::to_vec(&(
        operation_id,
        agent_id,
        project_id,
        capability_key,
        scope_key,
        target,
        revision,
        nonce,
    ))
    .map_err(|_| AppError::InvalidInput)?;
    Ok(format!("{:x}", Sha256::digest(canonical)))
}

impl PermissionService {
    pub fn evaluate_subject(conn: &Connection, subject: &str, capability: &str, source: &str, project: Option<&str>) -> AppResult<Decision> {
        super::access::AccessService::evaluate(conn, subject, capability, source, project)
    }
    pub fn evaluate(
        conn: &Connection,
        agent_id: &str,
        project_id: Option<&str>,
        capability_key: &str,
        scope_key: &str,
    ) -> AppResult<Decision> {
        crate::domain::validation::id(agent_id)?;
        crate::domain::validation::optional_id(project_id)?;
        if capability_key.len() > 80 || scope_key.len() > 256 {
            return Err(AppError::InvalidInput);
        }
        let Some(subject) = permission::agent_subject(conn, agent_id)? else {
            return Err(AppError::NotFound);
        };
        if subject.status != "ENABLED" || subject.project_id.as_deref() != project_id {
            return Ok(Decision::Deny);
        }
        if let Some(project_id) = project_id {
            let project_status = project::status(conn, project_id)?;
            if project_status.as_deref() != Some("ACTIVE") {
                return Ok(Decision::Deny);
            }
        }
        if !permission::capability_enabled(conn, capability_key)? {
            return Ok(Decision::Deny);
        }
        let agent_rule = permission::agent_decision(conn, agent_id, capability_key, scope_key)?;
        if let Some(rule) = agent_rule {
            return Ok(match rule.as_str() {
                "ALLOW" => Decision::Allow,
                "ASK" => Decision::Ask,
                _ => Decision::Deny,
            });
        }
        if let Some(project_id) = project_id {
            let project_rule =
                permission::project_decision(conn, project_id, capability_key, scope_key)?;
            if let Some(rule) = project_rule {
                return Ok(match rule.as_str() {
                    "ALLOW" => Decision::Allow,
                    "ASK" => Decision::Ask,
                    _ => Decision::Deny,
                });
            }
        }
        Ok(Decision::Deny)
    }

    pub fn set_rule(
        conn: &mut Connection,
        agent_id: Option<&str>,
        project_id: Option<&str>,
        capability_key: &str,
        scope_key: &str,
        decision: &str,
    ) -> AppResult<()> {
        crate::domain::validation::optional_id(agent_id)?;
        crate::domain::validation::optional_id(project_id)?;
        if agent_id.is_some() == project_id.is_some()
            || !["ALLOW", "ASK", "DENY"].contains(&decision)
            || scope_key.len() > 256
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
        let cap = permission::capability_exists(&tx, capability_key)?;
        if !cap {
            return Err(AppError::NotFound);
        }
        let now = Utc::now().to_rfc3339();
        let source = if agent_id.is_some() {
            "USER"
        } else {
            "PROJECT"
        };
        let existing = permission::rule_id(&tx, agent_id, project_id, capability_key, scope_key)?;
        if let Some(id) = existing {
            permission::update_rule(&tx, &id, decision, &now)?;
        } else {
            permission::insert_rule(
                &tx,
                &Uuid::new_v4().to_string(),
                agent_id,
                project_id,
                capability_key,
                scope_key,
                decision,
                source,
                &now,
            )?;
        }
        history::record_change(
            &tx,
            "PERMISSION_RULE_CHANGED",
            project_id,
            agent_id,
            "Regra de permissão alterada",
            &now,
        )?;
        tx.commit()?;
        Ok(())
    }

    pub fn begin(
        conn: &mut Connection,
        agent_id: &str,
        project_id: Option<&str>,
        capability_key: &str,
        scope_key: &str,
        target: &str,
        revision: &str,
    ) -> AppResult<IntentContext> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let value = Self::begin_in_tx(
            &tx,
            agent_id,
            project_id,
            capability_key,
            scope_key,
            target,
            revision,
        )?;
        tx.commit()?;
        Ok(value)
    }

    pub(crate) fn begin_in_tx(
        tx: &rusqlite::Transaction<'_>,
        agent_id: &str,
        project_id: Option<&str>,
        capability_key: &str,
        scope_key: &str,
        target: &str,
        revision: &str,
    ) -> AppResult<IntentContext> {
        crate::domain::validation::id(agent_id)?;
        crate::domain::validation::optional_id(project_id)?;
        if capability_key.len() > 80 || scope_key.len() > 256 {
            return Err(AppError::InvalidInput);
        }
        if target.len() > 256 || revision.len() > 128 || scope_key.len() > 256 {
            return Err(AppError::InvalidInput);
        }
        let _ = Self::evaluate(&tx, agent_id, project_id, capability_key, scope_key)?;
        let operation_id = Uuid::new_v4().to_string();
        let nonce = Uuid::new_v4().to_string();
        let digest = context_digest(
            &operation_id,
            agent_id,
            project_id,
            capability_key,
            scope_key,
            target,
            revision,
            &nonce,
        )?;
        let context_token = format!("{nonce}:{digest}");
        let now = Utc::now().to_rfc3339();
        permission::insert_intent(
            &tx,
            &operation_id,
            agent_id,
            project_id,
            capability_key,
            scope_key,
            &context_token,
            &now,
        )?;
        Ok(IntentContext {
            operation_id,
            context_token,
            agent_id: agent_id.into(),
            project_id: project_id.map(str::to_string),
            capability_key: capability_key.into(),
            scope_key: scope_key.into(),
            target: target.into(),
            revision: revision.into(),
        })
    }

    pub fn request(
        conn: &mut Connection,
        context: &IntentContext,
        _safe_summary: &str,
    ) -> AppResult<ApprovalRequest> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let value = Self::request_in_tx(&tx, context, _safe_summary)?;
        tx.commit()?;
        Ok(value)
    }

    pub(crate) fn request_in_tx(
        tx: &rusqlite::Transaction<'_>,
        context: &IntentContext,
        _safe_summary: &str,
    ) -> AppResult<ApprovalRequest> {
        if Self::evaluate(
            &tx,
            &context.agent_id,
            context.project_id.as_deref(),
            &context.capability_key,
            &context.scope_key,
        )? != Decision::Ask
        {
            return Err(AppError::Conflict);
        }
        if !Self::intent_matches(&tx, context)? {
            return Err(AppError::Conflict);
        }
        let now = Utc::now().to_rfc3339();
        let expires_at = (Utc::now() + Duration::minutes(10)).to_rfc3339();
        let id = Uuid::new_v4().to_string();
        permission::insert_approval(
            &tx,
            &id,
            &context.agent_id,
            context.project_id.as_deref(),
            &context.capability_key,
            &context.scope_key,
            &context.operation_id,
            &context.context_token,
            &now,
            &expires_at,
        )?;
        permission::set_intent_waiting(&tx, &context.operation_id, &now)?;
        history::record_change(
            &tx,
            "APPROVAL_REQUESTED",
            context.project_id.as_deref(),
            Some(&context.agent_id),
            "Aprovação solicitada",
            &now,
        )?;
        super::personal::PersonalService::approval_notice(
            tx,
            &id,
            context.project_id.as_deref(),
            &context.agent_id,
            &now,
        )?;
        Ok(ApprovalRequest {
            id,
            operation_id: context.operation_id.clone(),
            context_token: context.context_token.clone(),
            status: "PENDING".into(),
            expires_at,
        })
    }

    pub fn resolve(
        conn: &mut Connection,
        request_id: &str,
        operation_id: &str,
        context_token: &str,
        approve: bool,
    ) -> AppResult<()> {
        crate::domain::validation::id(request_id)?;
        crate::domain::validation::id(operation_id)?;
        if context_token.len() > 256 {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let Some(row) = permission::approval_for_resolve(&tx, request_id)? else {
            return Err(AppError::NotFound);
        };
        if row.operation_id != operation_id
            || !equal_token(&row.context_token, context_token)
            || row.status != "PENDING"
            || row.expires_at <= Utc::now().to_rfc3339()
        {
            return Err(AppError::Conflict);
        }
        if Self::evaluate(
            &tx,
            &row.agent_id,
            row.project_id.as_deref(),
            &row.capability,
            &row.scope,
        )? != Decision::Ask
        {
            return Err(AppError::Conflict);
        }
        let now = Utc::now().to_rfc3339();
        if permission::resolve_approval(&tx, request_id, approve, &now)? != 1 {
            return Err(AppError::Conflict);
        }
        crate::repositories::personal::dismiss_approval_notification(&tx, request_id, &now)?;
        if !approve && (row.capability == "memory.read" || super::ToolRuntime::registry().iter().any(|tool|tool.key==row.capability)) {
            crate::repositories::permission::finish_intent(
                &tx,
                &row.operation_id,
                "CANCELLED",
                &now,
            )?;
            crate::repositories::tool_execution::finish(&tx,&row.operation_id,"CANCELLED",0,0,&now)?;
            crate::repositories::agent::set_runtime_presence(
                &tx,
                &row.agent_id,
                "READY",
                "BLOCKED",
                "PERMISSION",
                Some("Approval denied"),
                &now,
            )?;
        }
        history::record_change(
            &tx,
            "APPROVAL_RESOLVED",
            row.project_id.as_deref(),
            Some(&row.agent_id),
            "Aprovação resolvida",
            &now,
        )?;
        tx.commit()?;
        Ok(())
    }

    pub fn authorize(conn: &mut Connection, context: &IntentContext) -> AppResult<Authorization> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let result = Self::authorize_in_tx(&tx, context)?;
        tx.commit()?;
        Ok(result)
    }

    pub(crate) fn authorize_in_tx(
        conn: &Connection,
        context: &IntentContext,
    ) -> AppResult<Authorization> {
        if !Self::intent_matches(conn, context)? {
            return Err(AppError::Conflict);
        }
        let status = permission::intent_status(conn, &context.operation_id)?;
        if !["RECEIVED", "WAITING_PERMISSION"].contains(&status.as_str()) {
            return Ok(Authorization::Denied);
        }
        let decision = Self::evaluate(
            conn,
            &context.agent_id,
            context.project_id.as_deref(),
            &context.capability_key,
            &context.scope_key,
        )?;
        let result = match decision {
            Decision::Deny => Authorization::Denied,
            // An operation that entered ASK keeps that requirement. A later
            // rule change only applies to a fresh operation.
            Decision::Allow if status == "WAITING_PERMISSION" => Authorization::Denied,
            Decision::Allow => Authorization::Allow,
            Decision::Ask => {
                let approval = permission::approved_unconsumed(
                    conn,
                    &context.operation_id,
                    &context.context_token,
                    &Utc::now().to_rfc3339(),
                )?;
                if let Some(id) = approval {
                    if permission::consume_approval(conn, &id, &Utc::now().to_rfc3339())? == 1 {
                        Authorization::Allow
                    } else {
                        Authorization::Pending
                    }
                } else {
                    Authorization::Pending
                }
            }
        };
        Ok(result)
    }

    fn intent_matches(conn: &Connection, context: &IntentContext) -> AppResult<bool> {
        let Some(row) = permission::intent_identity(conn, &context.operation_id)? else {
            return Ok(false);
        };
        if row.agent_id != context.agent_id
            || row.project_id != context.project_id
            || row.capability != context.capability_key
            || row.scope != context.scope_key
            || !equal_token(&row.token, &context.context_token)
        {
            return Ok(false);
        }
        let Some((nonce, digest)) = row.token.split_once(':') else {
            return Ok(false);
        };
        if Uuid::parse_str(nonce).is_err() {
            return Ok(false);
        }
        let expected = context_digest(
            &context.operation_id,
            &context.agent_id,
            context.project_id.as_deref(),
            &context.capability_key,
            &context.scope_key,
            &context.target,
            &context.revision,
            nonce,
        )?;
        Ok(equal_token(digest, &expected))
    }
}
