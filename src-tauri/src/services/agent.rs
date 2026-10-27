use crate::domain::{valid_name, Agent, AppError, AppResult};
use crate::repositories::{agent, history, project};
use chrono::Utc;
use rusqlite::{Connection, TransactionBehavior};
use uuid::Uuid;

pub struct AgentService;

impl AgentService {
    pub fn set_status(
        conn: &mut Connection,
        id: &str,
        status: &str,
        expected: &str,
    ) -> AppResult<Agent> {
        crate::domain::validation::id(id)?;
        if !["ENABLED", "DISABLED"].contains(&status) {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        super::validation::editable_agent(&tx, id)?;
        let old = agent::get(&tx, id)?.ok_or(AppError::NotFound)?;
        crate::domain::validation::revision(&old.updated_at, expected)?;
        if old.status == status {
            tx.commit()?;
            return Ok(old);
        }
        let now = Utc::now().to_rfc3339();
        agent::set_status(&tx, id, status, &now)?;
        if status == "DISABLED" {
            agent::set_runtime_presence(
                &tx,
                id,
                "STOPPED",
                "OFFLINE",
                "SYSTEM",
                Some("Agent disabled"),
                &now,
            )?;
            crate::repositories::permission::cancel_agent_operations(&tx, id, &now)?;
        }
        history::record_change(
            &tx,
            "AGENT_STATUS_CHANGED",
            old.project_id.as_deref(),
            Some(id),
            "Estado do Agent alterado",
            &now,
        )?;
        tx.commit()?;
        Self::get(conn, id)
    }
    pub fn create(
        conn: &mut Connection,
        name: &str,
        role: &str,
        project_id: Option<&str>,
        home_room_id: Option<&str>,
    ) -> AppResult<Agent> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let a = Self::create_in_tx(&tx, name, role, project_id, home_room_id)?;
        tx.commit()?;
        Ok(a)
    }

    pub(crate) fn create_in_tx(
        tx: &rusqlite::Transaction<'_>,
        name: &str,
        role: &str,
        project_id: Option<&str>,
        home_room_id: Option<&str>,
    ) -> AppResult<Agent> {
        crate::domain::validation::optional_id(project_id)?;
        crate::domain::validation::optional_id(home_room_id)?;
        if !valid_name(name) || role.chars().count() > 120 || role.len() > 480 {
            return Err(AppError::InvalidInput);
        }
        if let Some(project_id) = project_id {
            let status = project::status(&tx, project_id)?;
            if status.as_deref() != Some("ACTIVE") {
                return Err(AppError::InvalidInput);
            }
        }
        if let Some(room_id) = home_room_id {
            if !project::room_exists(&tx, room_id)? {
                return Err(AppError::InvalidInput);
            }
            if let Some(project_id) = project_id {
                if !project::room_in_project(&tx, project_id, room_id)? {
                    return Err(AppError::InvalidInput);
                }
            }
        }
        let now = Utc::now().to_rfc3339();
        let value = Agent {
            id: Uuid::new_v4().to_string(),
            name: name.trim().into(),
            role: role.trim().into(),
            project_id: project_id.map(str::to_string),
            home_room_id: home_room_id.map(str::to_string),
            status: "ENABLED".into(),
            runtime_state: "STOPPED".into(),
            created_at: now.clone(),
            updated_at: now.clone(),
        };
        agent::insert(&tx, &value)?;
        history::record_change(
            &tx,
            "AGENT_CREATED",
            project_id,
            Some(&value.id),
            "Agent criado",
            &now,
        )?;
        Ok(value)
    }

    pub fn get(conn: &Connection, id: &str) -> AppResult<Agent> {
        crate::domain::validation::id(id)?;
        agent::get(conn, id)?.ok_or(AppError::NotFound)
    }

    pub fn list(conn: &Connection, include_archived: bool) -> AppResult<Vec<Agent>> {
        Ok(agent::list(conn, include_archived)?)
    }

    pub fn update(
        conn: &mut Connection,
        id: &str,
        name: &str,
        role: &str,
        project_id: Option<&str>,
        home_room_id: Option<&str>,
    ) -> AppResult<Agent> {
        Self::update_checked(conn, id, name, role, project_id, home_room_id, None)
    }

    pub fn update_checked(
        conn: &mut Connection,
        id: &str,
        name: &str,
        role: &str,
        project_id: Option<&str>,
        home_room_id: Option<&str>,
        expected_updated_at: Option<&str>,
    ) -> AppResult<Agent> {
        crate::domain::validation::optional_id(project_id)?;
        crate::domain::validation::optional_id(home_room_id)?;
        crate::domain::validation::id(id)?;
        if !valid_name(name) || role.chars().count() > 120 || role.len() > 480 {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let old = agent::get(&tx, id)?.ok_or(AppError::NotFound)?;
        if let Some(expected) = expected_updated_at {
            crate::domain::validation::revision(&old.updated_at, expected)?;
        }
        super::validation::editable_agent(&tx, id)?;
        if old.status == "ARCHIVED" || old.runtime_state != "STOPPED" {
            return Err(AppError::Conflict);
        }
        if let Some(project_id) = project_id {
            let status = project::status(&tx, project_id)?;
            if status.as_deref() != Some("ACTIVE") {
                return Err(AppError::InvalidInput);
            }
        }
        if let Some(room_id) = home_room_id {
            if !project::room_exists(&tx, room_id)? {
                return Err(AppError::InvalidInput);
            }
            if let Some(project_id) = project_id {
                if !project::room_in_project(&tx, project_id, room_id)? {
                    return Err(AppError::InvalidInput);
                }
            }
        }
        let now = Utc::now().to_rfc3339();
        agent::update_identity(
            &tx,
            id,
            name.trim(),
            role.trim(),
            project_id,
            home_room_id,
            &now,
        )?;
        history::record_change(
            &tx,
            "AGENT_UPDATED",
            project_id,
            Some(id),
            "Agent atualizado",
            &now,
        )?;
        tx.commit()?;
        Self::get(conn, id)
    }

    pub fn set_home_room(
        conn: &mut Connection,
        id: &str,
        home_room_id: Option<&str>,
    ) -> AppResult<Agent> {
        Self::set_home_room_checked(conn, id, home_room_id, None)
    }

    pub fn set_home_room_checked(
        conn: &mut Connection,
        id: &str,
        home_room_id: Option<&str>,
        expected_updated_at: Option<&str>,
    ) -> AppResult<Agent> {
        crate::domain::validation::optional_id(home_room_id)?;
        crate::domain::validation::id(id)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let old = agent::get(&tx, id)?.ok_or(AppError::NotFound)?;
        if let Some(expected) = expected_updated_at {
            crate::domain::validation::revision(&old.updated_at, expected)?;
        }
        super::validation::editable_agent(&tx, id)?;
        if old.status == "ARCHIVED" || old.runtime_state != "STOPPED" {
            return Err(AppError::Conflict);
        }
        if let Some(room_id) = home_room_id {
            if !project::room_exists(&tx, room_id)? {
                return Err(AppError::InvalidInput);
            }
            if let Some(project_id) = old.project_id.as_deref() {
                if !project::room_in_project(&tx, project_id, room_id)? {
                    return Err(AppError::InvalidInput);
                }
            }
        }
        let now = Utc::now().to_rfc3339();
        agent::set_home_room(&tx, id, home_room_id, &now)?;
        history::record_change(
            &tx,
            "AGENT_HOME_ROOM_CHANGED",
            old.project_id.as_deref(),
            Some(id),
            "Room home do Agent alterada",
            &now,
        )?;
        tx.commit()?;
        Self::get(conn, id)
    }

    pub fn archive(conn: &mut Connection, id: &str) -> AppResult<Agent> {
        Self::archive_checked(conn, id, None)
    }

    pub fn archive_checked(
        conn: &mut Connection,
        id: &str,
        expected_updated_at: Option<&str>,
    ) -> AppResult<Agent> {
        crate::domain::validation::id(id)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let old = agent::get(&tx, id)?.ok_or(AppError::NotFound)?;
        if let Some(expected) = expected_updated_at {
            crate::domain::validation::revision(&old.updated_at, expected)?;
        }
        if old.status == "ARCHIVED" {
            return Err(AppError::Conflict);
        }
        let now = Utc::now().to_rfc3339();
        agent::archive(&tx, id, &now)?;
        crate::repositories::permission::cancel_agent_operations(&tx, id, &now)?;
        history::record_change(
            &tx,
            "AGENT_ARCHIVED",
            old.project_id.as_deref(),
            Some(id),
            "Agent arquivado",
            &now,
        )?;
        tx.commit()?;
        Self::get(conn, id)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn save_bay(
        conn: &mut Connection,
        id: &str,
        name: &str,
        shell: &str,
        accent: &str,
        led: &str,
        finish: &str,
        face: &str,
        variant: &str,
        accessory: &str,
    ) -> AppResult<Agent> {
        Self::save_bay_checked(
            conn, id, name, shell, accent, led, finish, face, variant, accessory, None,
        )
    }

    pub fn save_bay_checked(
        conn: &mut Connection,
        id: &str,
        name: &str,
        shell: &str,
        accent: &str,
        led: &str,
        finish: &str,
        face: &str,
        variant: &str,
        accessory: &str,
        expected_updated_at: Option<&str>,
    ) -> AppResult<Agent> {
        crate::domain::validation::id(id)?;
        let color_valid = |s: &str| {
            s.len() == 7 && s.starts_with('#') && s[1..].bytes().all(|b| b.is_ascii_hexdigit())
        };
        if !valid_name(name)
            || ![shell, accent, led].iter().all(|s| color_valid(s))
            || !["MATTE", "SATIN", "GLOSSY", "METALLIC"].contains(&finish)
            || !["DEFAULT", "HAPPY", "FOCUSED"].contains(&face)
            || !["CANONICAL", "GITHUB", "DRONE"].contains(&variant)
            || !["NONE", "SENSOR", "BADGE"].contains(&accessory)
        {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let old = agent::get(&tx, id)?.ok_or(AppError::NotFound)?;
        if let Some(expected) = expected_updated_at {
            crate::domain::validation::revision(&old.updated_at, expected)?;
        }
        super::validation::editable_agent(&tx, id)?;
        if old.status == "ARCHIVED" {
            return Err(AppError::Conflict);
        }
        let now = Utc::now().to_rfc3339();
        agent::save_bay(
            &tx,
            id,
            name.trim(),
            shell,
            accent,
            led,
            finish,
            face,
            variant,
            accessory,
            &now,
        )
        .map_err(|error| {
            if matches!(error, rusqlite::Error::QueryReturnedNoRows) {
                AppError::InvalidInput
            } else {
                error.into()
            }
        })?;
        history::record_change(
            &tx,
            "AGENT_BAY_SAVED",
            old.project_id.as_deref(),
            Some(id),
            "Baia do Agent salva",
            &now,
        )?;
        tx.commit()?;
        Self::get(conn, id)
    }
}
