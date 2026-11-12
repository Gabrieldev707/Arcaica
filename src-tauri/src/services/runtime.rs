use super::PermissionService;
use crate::domain::permission::{Authorization, Decision, IntentContext};
use crate::domain::{Agent, AppError, AppResult};
use crate::repositories::{agent, history, memory, permission, project};
use crate::runtime::MemoryReadOutcome;
use chrono::Utc;
use rusqlite::{Connection, TransactionBehavior};

pub struct RuntimeService;

impl RuntimeService {
    pub fn start(conn: &mut Connection, agent_id: &str) -> AppResult<Agent> {
        crate::domain::validation::id(agent_id)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let old = agent::get(&tx, agent_id)?.ok_or(AppError::NotFound)?;
        if old.status != "ENABLED" || old.runtime_state != "STOPPED" {
            return Err(AppError::Conflict);
        }
        if let Some(project_id) = old.project_id.as_deref() {
            let status = project::status(&tx, project_id)?;
            if status.as_deref() != Some("ACTIVE") {
                return Err(AppError::Conflict);
            }
        }
        let now = Utc::now().to_rfc3339();
        agent::set_runtime_presence(&tx, agent_id, "READY", "IDLE", "RUNTIME", None, &now)?;
        history::record_change(
            &tx,
            "RUNTIME_STARTED",
            old.project_id.as_deref(),
            Some(agent_id),
            "Agent iniciado",
            &now,
        )?;
        tx.commit()?;
        agent::get(conn, agent_id)?.ok_or(AppError::NotFound)
    }

    pub fn stop(conn: &mut Connection, agent_id: &str) -> AppResult<Agent> {
        crate::domain::validation::id(agent_id)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let old = agent::get(&tx, agent_id)?.ok_or(AppError::NotFound)?;
        if old.runtime_state == "STOPPED" {
            tx.commit()?;
            return Ok(old);
        }
        let now = Utc::now().to_rfc3339();
        permission::cancel_agent_operations(&tx, agent_id, &now)?;
        tx.execute("UPDATE project_command_runs SET status='CANCELLED',finished_at=?2 WHERE requested_by=?1 AND status IN ('PENDING_APPROVAL','APPROVED')",rusqlite::params![agent_id,now])?;
        tx.execute("UPDATE capability_calls SET status='DENIED',finished_at=?2 WHERE agent_id=?1 AND status IN ('PENDING_APPROVAL','APPROVED')",rusqlite::params![agent_id,now])?;
        agent::set_runtime_presence(&tx, agent_id, "STOPPED", "OFFLINE", "RUNTIME", None, &now)?;
        history::record_change(
            &tx,
            "RUNTIME_STOPPED",
            old.project_id.as_deref(),
            Some(agent_id),
            "Agent parado",
            &now,
        )?;
        tx.commit()?;
        agent::get(conn, agent_id)?.ok_or(AppError::NotFound)
    }

    pub fn run_memory_read(
        conn: &mut Connection,
        agent_id: &str,
        project_scope: bool,
    ) -> AppResult<MemoryReadOutcome> {
        crate::domain::validation::id(agent_id)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let agent = agent::get(&tx, agent_id)?.ok_or(AppError::NotFound)?;
        if agent.status != "ENABLED" || agent.runtime_state != "READY" {
            return Err(AppError::Conflict);
        }
        let target = if project_scope {
            format!(
                "project:{}",
                agent.project_id.as_deref().ok_or(AppError::InvalidInput)?
            )
        } else {
            format!("agent:{agent_id}")
        };
        let context = PermissionService::begin_in_tx(
            &tx,
            agent_id,
            agent.project_id.as_deref(),
            "memory.read",
            "",
            &target,
            "v1",
        )?;
        let result = match PermissionService::evaluate(
            &tx,
            agent_id,
            agent.project_id.as_deref(),
            "memory.read",
            "",
        )? {
            Decision::Deny => {
                let now = Utc::now().to_rfc3339();
                permission::finish_intent(&tx, &context.operation_id, "FAILED", &now)?;
                agent::set_runtime_presence(
                    &tx,
                    agent_id,
                    "READY",
                    "BLOCKED",
                    "PERMISSION",
                    Some("Memory read denied"),
                    &now,
                )?;
                history::record_change(
                    &tx,
                    "MEMORY_READ_DENIED",
                    agent.project_id.as_deref(),
                    Some(agent_id),
                    "Leitura de memória negada",
                    &now,
                )?;
                Ok(MemoryReadOutcome::Denied)
            }
            Decision::Ask => {
                let request = PermissionService::request_in_tx(&tx, &context, "Read local memory")?;
                let now = Utc::now().to_rfc3339();
                agent::set_runtime_presence(
                    &tx,
                    agent_id,
                    "WAITING",
                    "BLOCKED",
                    "PERMISSION",
                    Some("Approval required"),
                    &now,
                )?;
                history::record_change(
                    &tx,
                    "RUNTIME_WAITING_PERMISSION",
                    agent.project_id.as_deref(),
                    Some(agent_id),
                    "Agent aguarda aprovação",
                    &now,
                )?;
                Ok(MemoryReadOutcome::Pending { context, request })
            }
            Decision::Allow => Self::resume_memory_read_in_tx(&tx, &context),
        }?;
        tx.commit()?;
        Ok(result)
    }

    pub fn resume_memory_read(
        conn: &mut Connection,
        context: &IntentContext,
    ) -> AppResult<MemoryReadOutcome> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let value = Self::resume_memory_read_in_tx(&tx, context)?;
        tx.commit()?;
        Ok(value)
    }

    fn resume_memory_read_in_tx(
        tx: &rusqlite::Transaction<'_>,
        context: &IntentContext,
    ) -> AppResult<MemoryReadOutcome> {
        if context.capability_key != "memory.read" || context.scope_key != "" {
            return Err(AppError::InvalidInput);
        }
        let current = agent::get(&tx, &context.agent_id)?.ok_or(AppError::NotFound)?;
        if !["READY", "WAITING"].contains(&current.runtime_state.as_str())
            || current.project_id != context.project_id
        {
            return Ok(MemoryReadOutcome::Denied);
        }
        let (project_id, agent_id) = if context.target == format!("agent:{}", context.agent_id) {
            (None, Some(context.agent_id.as_str()))
        } else if context
            .project_id
            .as_ref()
            .is_some_and(|id| context.target == format!("project:{id}"))
        {
            (context.project_id.as_deref(), None)
        } else {
            return Err(AppError::InvalidInput);
        };
        match PermissionService::authorize_in_tx(&tx, context)? {
            Authorization::Denied => {
                if current.runtime_state == "WAITING" {
                    Self::cancel_memory_wait_in_tx(tx, &current, context)?;
                }
                Ok(MemoryReadOutcome::Denied)
            }
            Authorization::Pending => {
                let request = permission::approval_for_operation(&tx, &context.operation_id)?
                    .ok_or(AppError::Conflict)?;
                if request.status != "PENDING" || request.expires_at <= Utc::now().to_rfc3339() {
                    Self::cancel_memory_wait_in_tx(tx, &current, context)?;
                    Ok(MemoryReadOutcome::Denied)
                } else {
                    Ok(MemoryReadOutcome::Pending {
                        context: context.clone(),
                        request,
                    })
                }
            }
            Authorization::Allow => {
                let entries = memory::list(&tx, project_id, agent_id, false, 100, 0)?;
                let now = Utc::now().to_rfc3339();
                permission::finish_intent(&tx, &context.operation_id, "COMPLETED", &now)?;
                agent::set_runtime_presence(
                    &tx,
                    &current.id,
                    "READY",
                    "SUCCESS",
                    "RUNTIME",
                    None,
                    &now,
                )?;
                history::record_change(
                    &tx,
                    "MEMORY_READ",
                    current.project_id.as_deref(),
                    Some(&current.id),
                    "Memória local lida",
                    &now,
                )?;
                Ok(MemoryReadOutcome::Read(entries))
            }
        }
    }

    fn cancel_memory_wait_in_tx(
        tx: &rusqlite::Transaction<'_>,
        current: &Agent,
        context: &IntentContext,
    ) -> AppResult<()> {
        let now = Utc::now().to_rfc3339();
        if let Some(request) = permission::approval_for_operation(tx, &context.operation_id)? {
            if request.status == "PENDING" {
                permission::resolve_approval(tx, &request.id, false, &now)?;
                crate::repositories::personal::dismiss_approval_notification(tx, &request.id, &now)?;
            }
        }
        permission::finish_intent(tx, &context.operation_id, "CANCELLED", &now)?;
        agent::set_runtime_presence(
            tx, &current.id, "READY", "BLOCKED", "PERMISSION",
            Some("Memory read no longer authorized"), &now,
        )?;
        history::record_change(
            tx, "MEMORY_READ_DENIED", current.project_id.as_deref(), Some(&current.id),
            "Leitura de memória não autorizada", &now,
        )?;
        Ok(())
    }
}
