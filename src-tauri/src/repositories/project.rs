use crate::domain::Project;
use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRecord {
    #[serde(flatten)]
    pub project: Project,
    pub room_ids: Vec<String>,
}

pub fn room_exists(tx: &Transaction<'_>, room_id: &str) -> rusqlite::Result<bool> {
    tx.query_row(
        "SELECT 1 FROM rooms WHERE id=?1 AND enabled=1",
        [room_id],
        |_| Ok(()),
    )
    .optional()
    .map(|v| v.is_some())
}

pub fn room_in_project(
    tx: &Transaction<'_>,
    project_id: &str,
    room_id: &str,
) -> rusqlite::Result<bool> {
    tx.query_row(
        "SELECT 1 FROM project_rooms WHERE project_id=?1 AND room_id=?2",
        params![project_id, room_id],
        |_| Ok(()),
    )
    .optional()
    .map(|v| v.is_some())
}

pub fn insert(
    tx: &Transaction<'_>,
    project: &Project,
    room_ids: &[String],
) -> rusqlite::Result<()> {
    tx.execute("INSERT INTO projects(id,slug,name,status,default_room_id,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7)",
        params![project.id, project.slug, project.name, project.status, project.default_room_id, project.created_at, project.updated_at])?;
    for room in room_ids {
        tx.execute(
            "INSERT INTO project_rooms(project_id,room_id,created_at) VALUES (?1,?2,?3)",
            params![project.id, room, project.created_at],
        )?;
    }
    Ok(())
}

pub fn get(conn: &Connection, id: &str) -> rusqlite::Result<Option<Project>> {
    conn.query_row("SELECT id,slug,name,status,default_room_id,created_at,updated_at FROM projects WHERE id=?1", [id], |r| Ok(Project {
        id:r.get(0)?,slug:r.get(1)?,name:r.get(2)?,status:r.get(3)?,default_room_id:r.get(4)?,created_at:r.get(5)?,updated_at:r.get(6)?,
    })).optional()
}

pub fn status(conn: &Connection, id: &str) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT status FROM projects WHERE id=?1", [id], |r| {
        r.get(0)
    })
    .optional()
}

pub fn exists_not_archived(conn: &Connection, id: &str) -> rusqlite::Result<bool> {
    conn.query_row(
        "SELECT 1 FROM projects WHERE id=?1 AND status!='ARCHIVED'",
        [id],
        |_| Ok(()),
    )
    .optional()
    .map(|found| found.is_some())
}

pub fn assigned_home_rooms(conn: &Connection, id: &str) -> rusqlite::Result<Vec<String>> {
    let mut stmt = conn.prepare("SELECT home_room_id FROM agents WHERE project_id=?1 AND home_room_id IS NOT NULL AND status!='ARCHIVED'")?;
    let rows = stmt
        .query_map([id], |r| r.get(0))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(rows)
}

pub fn update_details(
    tx: &Transaction<'_>,
    id: &str,
    name: &str,
    default_room_id: Option<&str>,
    room_ids: &[String],
    now: &str,
) -> rusqlite::Result<()> {
    tx.execute(
        "UPDATE projects SET name=?1,default_room_id=?2,updated_at=?3 WHERE id=?4",
        params![name, default_room_id, now, id],
    )?;
    tx.execute("DELETE FROM project_rooms WHERE project_id=?1", [id])?;
    for room_id in room_ids {
        tx.execute(
            "INSERT INTO project_rooms(project_id,room_id,created_at) VALUES (?1,?2,?3)",
            params![id, room_id, now],
        )?;
    }
    Ok(())
}

pub fn set_status(tx: &Transaction<'_>, id: &str, status: &str, now: &str) -> rusqlite::Result<()> {
    tx.execute("UPDATE projects SET status=?1,updated_at=?2,archived_at=CASE WHEN ?1='ARCHIVED' THEN ?2 ELSE archived_at END WHERE id=?3",params![status,now,id])?;
    Ok(())
}

pub fn active_agent_ids(conn: &Connection, id: &str) -> rusqlite::Result<Vec<String>> {
    let mut stmt =
        conn.prepare("SELECT id FROM agents WHERE project_id=?1 AND runtime_state!='STOPPED'")?;
    let rows = stmt
        .query_map([id], |r| r.get(0))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(rows)
}

pub fn list(conn: &Connection, include_archived: bool) -> rusqlite::Result<Vec<Project>> {
    list_page(conn, include_archived, 100, 0)
}
pub fn list_page(
    conn: &Connection,
    include_archived: bool,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<Project>> {
    let mut stmt = conn.prepare("SELECT id,slug,name,status,default_room_id,created_at,updated_at FROM projects WHERE (?1=1 OR status!='ARCHIVED') ORDER BY created_at DESC,id DESC LIMIT ?2 OFFSET ?3")?;
    let rows = stmt
        .query_map(params![include_archived, limit, offset], |r| {
            Ok(Project {
                id: r.get(0)?,
                slug: r.get(1)?,
                name: r.get(2)?,
                status: r.get(3)?,
                default_room_id: r.get(4)?,
                created_at: r.get(5)?,
                updated_at: r.get(6)?,
            })
        })?
        .collect();
    rows
}

pub fn list_records(
    conn: &Connection,
    include_archived: bool,
) -> rusqlite::Result<Vec<ProjectRecord>> {
    list_record_page(conn, include_archived, 100, 0)
}
pub fn list_record_page(
    conn: &Connection,
    include_archived: bool,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<ProjectRecord>> {
    list_page(conn, include_archived, limit, offset)?
        .into_iter()
        .map(|project| {
            let mut stmt = conn.prepare(
                "SELECT room_id FROM project_rooms WHERE project_id=?1 ORDER BY room_id",
            )?;
            let room_ids = stmt
                .query_map([&project.id], |r| r.get(0))?
                .collect::<rusqlite::Result<Vec<String>>>()?;
            Ok(ProjectRecord { project, room_ids })
        })
        .collect()
}

pub fn get_record(conn: &Connection, id: &str) -> rusqlite::Result<Option<ProjectRecord>> {
    let Some(project) = get(conn, id)? else {
        return Ok(None);
    };
    let mut stmt =
        conn.prepare("SELECT room_id FROM project_rooms WHERE project_id=?1 ORDER BY room_id")?;
    let room_ids = stmt
        .query_map([id], |r| r.get(0))?
        .collect::<rusqlite::Result<Vec<String>>>()?;
    Ok(Some(ProjectRecord { project, room_ids }))
}
