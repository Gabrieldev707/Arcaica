use crate::domain::{valid_name, AppError, AppResult, Skill};
use crate::repositories::{agent, history, skill};
use chrono::Utc;
use rusqlite::{Connection, TransactionBehavior};
use uuid::Uuid;

pub struct SkillService;

impl SkillService {
    pub fn list(conn: &Connection) -> AppResult<Vec<Skill>> {
        Ok(skill::list(conn)?)
    }
    pub fn list_page(conn: &Connection, limit: i64, offset: i64) -> AppResult<Vec<Skill>> {
        crate::domain::validation::page(limit, offset)?;
        Ok(skill::list_page(conn, limit, offset)?)
    }

    pub fn create_custom(
        conn: &mut Connection,
        key: &str,
        name: &str,
        description: &str,
    ) -> AppResult<Skill> {
        if key.is_empty()
            || key.len() > 80
            || !key.bytes().all(|b| {
                b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'.' || b == b'-' || b == b'_'
            })
            || !valid_name(name)
            || description.len() > 4096
        {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let now = Utc::now().to_rfc3339();
        let value = Skill {
            id: Uuid::new_v4().to_string(),
            key: key.into(),
            name: name.trim().into(),
            description: description.into(),
            origin: "CUSTOM".into(),
            enabled: true,
        };
        skill::insert(&tx, &value, &now)?;
        history::record_change(&tx, "SKILL_CREATED", None, None, "Skill criada", &now)?;
        tx.commit()?;
        Ok(value)
    }

    pub fn set_for_agent(
        conn: &mut Connection,
        agent_id: &str,
        skill_id: &str,
        enabled: bool,
        priority: i64,
        config_json: Option<&str>,
    ) -> AppResult<()> {
        crate::domain::validation::id(agent_id)?;
        crate::domain::validation::id(skill_id)?;
        if !(-1000..=1000).contains(&priority)
            || config_json.is_some_and(|v| {
                v.len() > 16384 || serde_json::from_str::<serde_json::Value>(v).is_err()
            })
        {
            return Err(AppError::InvalidInput);
        }
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        super::validation::editable_agent(&tx, agent_id)?;
        let project_id = agent::project_id_if_not_archived(&tx, agent_id)?;
        let Some(project_id) = project_id else {
            return Err(AppError::NotFound);
        };
        let skill_exists = skill::enabled_exists(&tx, skill_id)?;
        if !skill_exists {
            return Err(AppError::NotFound);
        }
        let now = Utc::now().to_rfc3339();
        skill::set_for_agent(
            &tx,
            agent_id,
            skill_id,
            enabled,
            priority,
            config_json,
            &now,
        )?;
        history::record_change(
            &tx,
            "AGENT_SKILL_CHANGED",
            project_id.as_deref(),
            Some(agent_id),
            "Skill do Agent alterada",
            &now,
        )?;
        tx.commit()?;
        Ok(())
    }
}
