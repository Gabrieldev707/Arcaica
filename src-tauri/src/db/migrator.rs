use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use sha2::{Digest, Sha256};

pub const LATEST_VERSION: i64 = 24;
const MIGRATIONS: [(i64, &str, &str); 24] = [
    (
        1,
        "0001_core.sql",
        include_str!("../../migrations/0001_core.sql"),
    ),
    (
        2,
        "0002_capabilities_permissions.sql",
        include_str!("../../migrations/0002_capabilities_permissions.sql"),
    ),
    (
        3,
        "0003_history_memory.sql",
        include_str!("../../migrations/0003_history_memory.sql"),
    ),
    (
        4,
        "0004_agent_embodiment.sql",
        include_str!("../../migrations/0004_agent_embodiment.sql"),
    ),
    (
        5,
        "0005_personal_ecosystem.sql",
        include_str!("../../migrations/0005_personal_ecosystem.sql"),
    ),
    (
        6,
        "0006_personal_details.sql",
        include_str!("../../migrations/0006_personal_details.sql"),
    ),
    (
        7,
        "0007_connections_calendar.sql",
        include_str!("../../migrations/0007_connections_calendar.sql"),
    ),
    (
        8,
        "0008_drive_metadata.sql",
        include_str!("../../migrations/0008_drive_metadata.sql"),
    ),
    (
        9,
        "0009_gmail_metadata.sql",
        include_str!("../../migrations/0009_gmail_metadata.sql"),
    ),
    (
        10,
        "0010_github_public.sql",
        include_str!("../../migrations/0010_github_public.sql"),
    ),
    (
        11,
        "0011_conversation_runtime.sql",
        include_str!("../../migrations/0011_conversation_runtime.sql"),
    ),
    (
        12,
        "0012_model_config.sql",
        include_str!("../../migrations/0012_model_config.sql"),
    ),
    (
        13,
        "0013_tool_executions.sql",
        include_str!("../../migrations/0013_tool_executions.sql"),
    ),
    (14,"0014_model_turns.sql",include_str!("../../migrations/0014_model_turns.sql")),
    (15,"0015_access_subjects.sql",include_str!("../../migrations/0015_access_subjects.sql")),
    (16,"0016_workspace_index.sql",include_str!("../../migrations/0016_workspace_index.sql")),
    (17,"0017_personal_memory.sql",include_str!("../../migrations/0017_personal_memory.sql")),
    (18,"0018_workspace_monitoring.sql",include_str!("../../migrations/0018_workspace_monitoring.sql")),
    (19,"0019_index_coverage_queries.sql",include_str!("../../migrations/0019_index_coverage_queries.sql")),
    (20,"0020_project_manifests.sql",include_str!("../../migrations/0020_project_manifests.sql")),
    (21,"0021_project_command_runs.sql",include_str!("../../migrations/0021_project_command_runs.sql")),
    (22,"0022_agent_messages.sql",include_str!("../../migrations/0022_agent_messages.sql")),
    (23,"0023_capability_links.sql",include_str!("../../migrations/0023_capability_links.sql")),
    (24,"0024_project_execution_indexes.sql",include_str!("../../migrations/0024_project_execution_indexes.sql")),
];

pub fn migrate_to(conn: &mut Connection, target: i64) -> rusqlite::Result<i64> {
    if !(0..=LATEST_VERSION).contains(&target) {
        return Err(rusqlite::Error::InvalidQuery);
    }
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS _schema_migrations (\
         version INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE,\
         checksum TEXT NOT NULL, applied_at TEXT NOT NULL)",
    )?;
    let mut stmt =
        conn.prepare("SELECT version, name, checksum FROM _schema_migrations ORDER BY version")?;
    let existing = stmt
        .query_map([], |r| {
            Ok((
                r.get::<_, i64>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
            ))
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    drop(stmt);
    if existing.len() as i64 > target {
        return Err(rusqlite::Error::InvalidQuery);
    }
    for (index, (version, name, checksum)) in existing.iter().enumerate() {
        let Some((expected_version, expected_name, sql)) = MIGRATIONS.get(index) else {
            return Err(rusqlite::Error::InvalidQuery);
        };
        if *version != *expected_version
            || name != expected_name
            || checksum != &format!("{:x}", Sha256::digest(sql.as_bytes()))
        {
            return Err(rusqlite::Error::InvalidQuery);
        }
    }
    for (version, name, sql) in MIGRATIONS
        .iter()
        .skip(existing.len())
        .take(target as usize - existing.len())
    {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        tx.execute_batch(sql)?;
        tx.execute(
            "INSERT INTO _schema_migrations(version,name,checksum,applied_at) VALUES (?1,?2,?3,?4)",
            params![
                version,
                name,
                format!("{:x}", Sha256::digest(sql.as_bytes())),
                Utc::now().to_rfc3339()
            ],
        )?;
        let broken: Option<String> = tx
            .query_row("PRAGMA foreign_key_check", [], |r| r.get(0))
            .optional()?;
        if broken.is_some() {
            return Err(rusqlite::Error::InvalidQuery);
        }
        tx.commit()?;
    }
    Ok(target)
}

