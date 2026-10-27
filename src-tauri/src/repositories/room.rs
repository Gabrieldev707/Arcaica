use rusqlite::Connection;
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RoomRecord {
    pub id: String,
    pub key: String,
    pub display_name: String,
    pub enabled: bool,
}

pub fn list(conn: &Connection) -> rusqlite::Result<Vec<RoomRecord>> {
    let mut stmt=conn.prepare("SELECT id,key,display_name,enabled FROM rooms ORDER BY CASE key WHEN 'COMMAND' THEN 0 WHEN 'LAB' THEN 1 WHEN 'WORKSHOP' THEN 2 WHEN 'ACADEMY' THEN 3 ELSE 4 END")?;
    let rows = stmt
        .query_map([], |r| {
            Ok(RoomRecord {
                id: r.get(0)?,
                key: r.get(1)?,
                display_name: r.get(2)?,
                enabled: r.get::<_, i64>(3)? == 1,
            })
        })?
        .collect();
    rows
}
