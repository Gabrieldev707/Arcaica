//! Contract commands: run a command declared in a project's `.arcadia/project.json` ("commands") inside that
//! repository, only after an explicit approval of the exact command line.
//!
//! Flow: request (status PENDING_APPROVAL, the command line and the manifest hash are frozen) → approve or deny
//! (the contract is re-read; if it changed, the request is refused) → the runner re-reads it once more right before
//! spawning, runs it in the repository folder with a timeout, keeps the last 64 KB of output, and can be stopped.
//! The command never comes from the UI or a model: only from the contract file, as the user approved it.
use crate::domain::{AppError, AppResult};
use crate::repositories::{history, project_command as repo};
use crate::services::project_manifest::read_manifest;
use chrono::Utc;
use rusqlite::{Connection, TransactionBehavior};
use sha2::{Digest, Sha256};
use std::path::Path;
use uuid::Uuid;

pub const DEFAULT_TIMEOUT_SECS: i64 = 15 * 60;

pub use super::project_command_runner::ProjectCommandRunner;
pub use crate::domain::project_execution::CommandRun;

/// The command as the contract declares it right now, with the hash of the contract file.
pub(super) fn current_command(dir: &str, key: &str) -> AppResult<(String, String)> {
    let (manifest, raw) = read_manifest(Path::new(dir)).map_err(|_| AppError::InvalidState)?;
    let line = manifest
        .commands
        .get(key)
        .cloned()
        .flatten()
        .map(|c| c.trim().to_string())
        .filter(|c| !c.is_empty())
        .ok_or(AppError::NotFound)?;
    Ok((line, format!("{:x}", Sha256::digest(raw.as_bytes()))))
}

pub struct ProjectCommandService;

impl ProjectCommandService {
    pub fn get(conn: &Connection, id: &str) -> AppResult<CommandRun> {
        crate::domain::validation::id(id)?;
        repo::get(conn, id)?.ok_or(AppError::NotFound)
    }
    pub fn list(conn: &Connection, project_id: &str, limit: i64) -> AppResult<Vec<CommandRun>> {
        crate::domain::validation::id(project_id)?;
        Ok(repo::list(conn, project_id, limit.clamp(1, 100))?)
    }

    /// Ask to run `key` from the project's contract. Nothing runs until `resolve(.., true)`.
    pub fn request(
        conn: &mut Connection,
        project_id: &str,
        key: &str,
        requested_by: &str,
        timeout_secs: Option<i64>,
    ) -> AppResult<CommandRun> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let run = Self::request_in_tx(&tx, project_id, key, requested_by, None, timeout_secs)?;
        tx.commit()?;
        Ok(run)
    }
    /// `agent_id` is set when an Agent asks (then `requested_by` is that Agent's id); the user still approves.
    pub(crate) fn request_in_tx(
        tx: &rusqlite::Transaction<'_>,
        project_id: &str,
        key: &str,
        requested_by: &str,
        agent_id: Option<&str>,
        timeout_secs: Option<i64>,
    ) -> AppResult<CommandRun> {
        crate::domain::validation::id(project_id)?;
        if key.is_empty() || key.len() > 40 || requested_by.is_empty() || requested_by.len() > 64 {
            return Err(AppError::InvalidInput);
        }
        let timeout = timeout_secs.unwrap_or(DEFAULT_TIMEOUT_SECS);
        if !(5..=86_400).contains(&timeout) {
            return Err(AppError::InvalidInput);
        }
        let dir = repo::active_dir(tx, project_id)?.ok_or(AppError::NotFound)?;
        let (line, hash) = current_command(&dir, key)?;
        // One open request per command at a time.
        let busy = repo::open_count(tx, project_id, key)?;
        if busy > 0 {
            return Err(AppError::Conflict);
        }
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        repo::insert_request(
            tx,
            &id,
            project_id,
            key,
            &line,
            &dir,
            &hash,
            requested_by,
            timeout,
            &now,
        )?;
        history::record_change(
            tx,
            "PROJECT_UPDATED",
            Some(project_id),
            agent_id,
            &format!("Comando \"{key}\" aguardando aprovação"),
            &now,
        )?;
        Self::get(tx, &id)
    }

    /// Approve or deny a pending request. Approval is refused if the contract changed since the request.
    pub fn resolve(conn: &mut Connection, id: &str, approve: bool) -> AppResult<CommandRun> {
        let run = Self::get(conn, id)?;
        if run.status != "PENDING_APPROVAL" {
            return Err(AppError::Conflict);
        }
        let hash = repo::hash(conn, id)?;
        let now = Utc::now().to_rfc3339();
        let status = if !approve {
            "DENIED"
        } else {
            Self::check_active(conn, &run)?;
            match current_command(&run.dir_path, &run.command_key) {
                Ok((line, current)) if line == run.command_line && current == hash => "APPROVED",
                _ => return Err(AppError::SourceChanged),
            }
        };
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if !repo::resolve(&tx, id, status, &now)? {
            return Err(AppError::Conflict);
        }
        history::record_change(
            &tx,
            "PROJECT_UPDATED",
            Some(&run.project_id),
            None,
            &format!(
                "Comando \"{}\" {}",
                run.command_key,
                if approve { "aprovado" } else { "negado" }
            ),
            &now,
        )?;
        tx.commit()?;
        Self::get(conn, id)
    }

    pub(super) fn check_active(conn: &Connection, run: &CommandRun) -> AppResult<()> {
        let active = repo::is_active(conn, &run.project_id, &run.dir_path)?;
        if !active {
            return Err(AppError::InvalidState);
        }
        if run.requested_by != "USER" {
            let actor = crate::repositories::agent::get(conn, &run.requested_by)?
                .ok_or(AppError::PermissionDenied)?;
            if actor.status != "ENABLED"
                || !["READY", "RUNNING", "WAITING"].contains(&actor.runtime_state.as_str())
                || actor.project_id.as_deref() != Some(run.project_id.as_str())
                || super::PermissionService::evaluate(
                    conn,
                    &actor.id,
                    Some(&run.project_id),
                    "command.request",
                    "",
                )? == crate::domain::permission::Decision::Deny
            {
                return Err(AppError::PermissionDenied);
            }
        }
        Ok(())
    }

    pub(super) fn finish(
        conn: &mut Connection,
        id: &str,
        status: &str,
        exit: Option<i64>,
        tail: &str,
    ) -> AppResult<()> {
        let now = Utc::now().to_rfc3339();
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        repo::finish(&tx, id, status, exit, tail, &now)?;
        let run = repo::get(&tx, id)?.ok_or(AppError::NotFound)?;
        let (project, key) = (run.project_id, run.command_key);
        let word = match status {
            "SUCCEEDED" => "concluído",
            "CANCELLED" => "parado",
            "TIMED_OUT" => "estourou o tempo",
            _ => "falhou",
        };
        history::record_change(
            &tx,
            "PROJECT_UPDATED",
            Some(&project),
            None,
            &format!("Comando \"{key}\" {word}"),
            &now,
        )?;
        tx.commit()?;
        Ok(())
    }
}
