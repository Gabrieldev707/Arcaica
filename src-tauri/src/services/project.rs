use crate::domain::{valid_name, AppError, AppResult, Project};
use crate::repositories::{history, project};
use chrono::Utc;
use rusqlite::{Connection, TransactionBehavior};
use uuid::Uuid;

pub struct ProjectService;

impl ProjectService {
    pub fn create(
        conn: &mut Connection,
        name: &str,
        room_ids: &[String],
        default_room_id: Option<&str>,
    ) -> AppResult<Project> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let value=Self::create_in(&tx,name,room_ids,default_room_id)?;
        tx.commit()?;
        Ok(value)
    }
    pub(crate) fn create_in(
        tx:&rusqlite::Transaction<'_>,name:&str,room_ids:&[String],default_room_id:Option<&str>,
    )->AppResult<Project>{
        if room_ids
            .iter()
            .collect::<std::collections::HashSet<_>>()
            .len()
            != room_ids.len()
            || !valid_name(name)
            || room_ids.len() > 5
            || room_ids
                .iter()
                .any(|r| crate::domain::validation::id(r).is_err())
        {
            return Err(AppError::InvalidInput);
        }
        if let Some(default) = default_room_id {
            if !room_ids.iter().any(|r| r == default) {
                return Err(AppError::InvalidInput);
            }
        }
        for room in room_ids {
            if !project::room_exists(&tx, room)? {
                return Err(AppError::InvalidInput);
            }
        }
        let now = Utc::now().to_rfc3339();
        let id = Uuid::new_v4().to_string();
        let slug_base = name
            .trim()
            .to_lowercase()
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
            .collect::<String>();
        let slug_base = slug_base
            .trim_matches('-')
            .chars()
            .take(80)
            .collect::<String>();
        let slug = format!(
            "{}-{}",
            if slug_base.is_empty() {
                "project"
            } else {
                &slug_base
            },
            &id[..8]
        );
        let value = Project {
            id,
            slug,
            name: name.trim().to_string(),
            status: "ACTIVE".into(),
            default_room_id: default_room_id.map(str::to_string),
            created_at: now.clone(),
            updated_at: now.clone(),
        };
        project::insert(&tx, &value, room_ids)?;
        history::record_change(
            &tx,
            "PROJECT_CREATED",
            Some(&value.id),
            None,
            "Project criado",
            &now,
        )?;
        Ok(value)
    }

    pub fn get(conn: &Connection, id: &str) -> AppResult<Project> {
        crate::domain::validation::id(id)?;
        project::get(conn, id)?.ok_or(AppError::NotFound)
    }

    pub fn list(conn: &Connection, include_archived: bool) -> AppResult<Vec<Project>> {
        Ok(project::list(conn, include_archived)?)
    }

    pub fn update(
        conn: &mut Connection,
        id: &str,
        name: &str,
        room_ids: &[String],
        default_room_id: Option<&str>,
    ) -> AppResult<Project> {
        Self::update_checked(conn, id, name, room_ids, default_room_id, None)
    }

    pub fn update_checked(
        conn: &mut Connection,
        id: &str,
        name: &str,
        room_ids: &[String],
        default_room_id: Option<&str>,
        expected_updated_at: Option<&str>,
    ) -> AppResult<Project> {
        crate::domain::validation::id(id)?;
        if !valid_name(name)
            || room_ids.len() > 5
            || room_ids
                .iter()
                .any(|r| crate::domain::validation::id(r).is_err())
            || room_ids
                .iter()
                .collect::<std::collections::HashSet<_>>()
                .len()
                != room_ids.len()
            || default_room_id.is_some_and(|default| !room_ids.iter().any(|r| r == default))
        {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let old = project::get(&tx, id)?.ok_or(AppError::NotFound)?;
        if let Some(expected) = expected_updated_at {
            crate::domain::validation::revision(&old.updated_at, expected)?;
        }
        if old.status == "ARCHIVED" {
            return Err(AppError::Conflict);
        }
        for room_id in room_ids {
            if !project::room_exists(&tx, room_id)? {
                return Err(AppError::InvalidInput);
            }
        }
        let assigned = project::assigned_home_rooms(&tx, id)?;
        if assigned.iter().any(|room| !room_ids.contains(room)) {
            return Err(AppError::Conflict);
        }
        let now = Utc::now().to_rfc3339();
        project::update_details(&tx, id, name.trim(), default_room_id, room_ids, &now)?;
        history::record_change(
            &tx,
            "PROJECT_UPDATED",
            Some(id),
            None,
            "Project atualizado",
            &now,
        )?;
        tx.commit()?;
        Self::get(conn, id)
    }

    pub fn set_status(conn: &mut Connection, id: &str, status: &str) -> AppResult<Project> {
        Self::set_status_checked(conn, id, status, None)
    }

    pub fn set_status_checked(
        conn: &mut Connection,
        id: &str,
        status: &str,
        expected_updated_at: Option<&str>,
    ) -> AppResult<Project> {
        crate::domain::validation::id(id)?;
        if !["ACTIVE", "PAUSED", "ARCHIVED"].contains(&status) {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let current = project::get(&tx, id)?.ok_or(AppError::NotFound)?;
        if let Some(expected) = expected_updated_at {
            crate::domain::validation::revision(&current.updated_at, expected)?;
        }
        if current.status == "ARCHIVED" && status != "ARCHIVED" {
            return Err(AppError::Conflict);
        }
        if current.status == status {
            tx.commit()?;
            return Ok(current);
        }
        let now = Utc::now().to_rfc3339();
        project::set_status(&tx, id, status, &now)?;
        if status != "ACTIVE" {
            tx.execute("UPDATE project_command_runs SET status='CANCELLED',finished_at=?2 WHERE project_id=?1 AND status IN ('PENDING_APPROVAL','APPROVED')",rusqlite::params![id,now])?;
            tx.execute("UPDATE capability_calls SET status='DENIED',finished_at=?2 WHERE (consumer_project_id=?1 OR provider_project_id=?1) AND status IN ('PENDING_APPROVAL','APPROVED')",rusqlite::params![id,now])?;
            crate::repositories::permission::cancel_project_operations(&tx, id, &now)?;
            let active = project::active_agent_ids(&tx, id)?;
            for agent_id in active {
                crate::repositories::agent::set_runtime_presence(
                    &tx,
                    &agent_id,
                    "STOPPED",
                    "OFFLINE",
                    "SYSTEM",
                    Some("Project paused or archived"),
                    &now,
                )?;
                history::record_change(
                    &tx,
                    "RUNTIME_STOPPED_BY_PROJECT",
                    Some(id),
                    Some(&agent_id),
                    "Agent parado pelo Project",
                    &now,
                )?;
            }
        }
        history::record_change(
            &tx,
            "PROJECT_STATUS_CHANGED",
            Some(id),
            None,
            "Estado do Project alterado",
            &now,
        )?;
        super::personal::PersonalService::project_status_notice(
            &tx,
            id,
            &current.name,
            status,
            &now,
        )?;
        tx.commit()?;
        Self::get(conn, id)
    }
}
