use rusqlite::{params, Connection};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHit {
    pub id: String,
    pub kind: String,
    pub title: String,
    pub subtitle: Option<String>,
    pub project_id: Option<String>,
    pub agent_id: Option<String>,
    pub room_key: Option<String>,
    pub score: i64,
    #[serde(skip_serializing_if="Option::is_none")]
    pub index_coverage: Option<crate::domain::index_coverage::IndexCoverage>,
}

fn escape_like(value: &str) -> String {
    value
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

pub fn search(conn: &Connection, query: &str, limit: i64) -> rusqlite::Result<Vec<SearchHit>> {
    let pattern = format!("%{}%", escape_like(query));
    let prefix = format!("{}%", escape_like(query));
    let sql = "SELECT id, kind, title, subtitle, project_id, agent_id, room_key FROM (
        SELECT id, 'PROJECT' kind, name title, status subtitle, id project_id, NULL agent_id, NULL room_key
          FROM projects WHERE status!='ARCHIVED' AND name LIKE ?1 ESCAPE '\\'
        UNION ALL
        SELECT id, 'AGENT', name, role, project_id, id, NULL
          FROM agents WHERE status!='ARCHIVED' AND (name LIKE ?1 ESCAPE '\\' OR role LIKE ?1 ESCAPE '\\')
        UNION ALL
        SELECT id, 'ROOM', display_name, key, NULL, NULL, key
          FROM rooms WHERE enabled=1 AND (display_name LIKE ?1 ESCAPE '\\' OR key LIKE ?1 ESCAPE '\\')
        UNION ALL
        SELECT id, 'MEMORY', substr(content,1,160), kind, project_id, agent_id, NULL
          FROM memory_entries WHERE archived_at IS NULL AND content LIKE ?1 ESCAPE '\\'
        UNION ALL
        SELECT id, 'ACTIVITY', title, kind, project_id, agent_id, NULL
          FROM activities WHERE title LIKE ?1 ESCAPE '\\'
        UNION ALL
        SELECT id, 'SKILL', name, key, NULL, NULL, NULL
          FROM skills WHERE enabled=1 AND (name LIKE ?1 ESCAPE '\\' OR key LIKE ?1 ESCAPE '\\')
        UNION ALL
        SELECT id, 'TASK', title, status, project_id, agent_id, NULL
          FROM personal_tasks WHERE status!='CANCELLED' AND (title LIKE ?1 ESCAPE '\\' OR description LIKE ?1 ESCAPE '\\')
        UNION ALL
        SELECT id, 'NOTE', title, substr(content,1,100), project_id, agent_id, NULL
          FROM personal_notes WHERE archived_at IS NULL AND (title LIKE ?1 ESCAPE '\\' OR content LIKE ?1 ESCAPE '\\')
        UNION ALL
        SELECT id, 'FILE', title, kind, project_id, agent_id, NULL
          FROM file_references WHERE archived_at IS NULL AND (title LIKE ?1 ESCAPE '\\' OR description LIKE ?1 ESCAPE '\\')
        UNION ALL
        SELECT id, 'FILE', name, 'GOOGLE_DRIVE', project_id, NULL, NULL
          FROM external_drive_files WHERE status='ACTIVE' AND name LIKE ?1 ESCAPE '\\'
        UNION ALL
        SELECT id, 'CALENDAR', title, starts_at, project_id, agent_id, NULL
          FROM calendar_items WHERE cancelled_at IS NULL AND (title LIKE ?1 ESCAPE '\\' OR description LIKE ?1 ESCAPE '\\')
        UNION ALL
        SELECT id, 'CALENDAR', title, starts_at, project_id, NULL, NULL
          FROM external_calendar_events WHERE status='CONFIRMED' AND title LIKE ?1 ESCAPE '\\'
        UNION ALL
        SELECT i.id, 'GITHUB', i.title, b.owner || '/' || b.repo || ' · ' || i.kind, b.project_id, NULL, NULL
          FROM github_public_items i
          JOIN github_repository_bindings b ON b.id=i.binding_id
          JOIN projects p ON p.id=b.project_id
          WHERE b.status='ACTIVE' AND p.status='ACTIVE'
            AND (i.title LIKE ?1 ESCAPE '\\' OR b.owner || '/' || b.repo LIKE ?1 ESCAPE '\\')
    ) ORDER BY CASE WHEN lower(title)=lower(?3) THEN 0 WHEN title LIKE ?4 ESCAPE '\\' THEN 1 ELSE 2 END, title COLLATE NOCASE, id LIMIT ?2";
    let mut stmt = conn.prepare(sql)?;
    let mut hits = stmt
        .query_map(params![pattern, limit, query, prefix], |row| {
            Ok(SearchHit {
                id: row.get(0)?,
                kind: row.get(1)?,
                title: row.get(2)?,
                subtitle: row.get(3)?,
                project_id: row.get(4)?,
                agent_id: row.get(5)?,
                room_key: row.get(6)?,
                score: 0,
                index_coverage: None,
            })
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    let needle = query.to_lowercase();
    for hit in &mut hits {
        let title = hit.title.to_lowercase();
        hit.score = if title == needle {
            100
        } else if title.starts_with(&needle) {
            70
        } else {
            40
        };
    }
    hits.sort_by(|a, b| b.score.cmp(&a.score).then(a.title.cmp(&b.title)));
    Ok(hits)
}
