use crate::domain::personal::{
    CalendarItem, FileReference, PersonalNote, PersonalNotification, PersonalTask, ProjectOverview,
    TodayProjection,
};
use rusqlite::{params, Connection, OptionalExtension, Transaction};

fn task_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<PersonalTask> {
    Ok(PersonalTask {
        id: r.get(0)?,
        title: r.get(1)?,
        description: r.get(2)?,
        status: r.get(3)?,
        priority: r.get(4)?,
        project_id: r.get(5)?,
        agent_id: r.get(6)?,
        due_at: r.get(7)?,
        scheduled_at: r.get(8)?,
        completed_at: r.get(9)?,
        created_at: r.get(10)?,
        updated_at: r.get(11)?,
    })
}
fn note_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<PersonalNote> {
    Ok(PersonalNote {
        id: r.get(0)?,
        title: r.get(1)?,
        content: r.get(2)?,
        project_id: r.get(3)?,
        agent_id: r.get(4)?,
        pinned: r.get(5)?,
        created_at: r.get(6)?,
        updated_at: r.get(7)?,
        archived_at: r.get(8)?,
    })
}
fn file_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<FileReference> {
    Ok(FileReference {
        id: r.get(0)?,
        title: r.get(1)?,
        locator: r.get(2)?,
        kind: r.get(3)?,
        description: r.get(4)?,
        project_id: r.get(5)?,
        agent_id: r.get(6)?,
        created_at: r.get(7)?,
        updated_at: r.get(8)?,
        archived_at: r.get(9)?,
        mime_type: r.get(10)?,
        size_bytes: r.get(11)?,
        source: r.get(12)?,
        pinned: r.get(13)?,
    })
}
const FILE_LOCAL: &str = "SELECT id,title,locator,kind,description,project_id,agent_id,created_at,updated_at,archived_at,mime_type,size_bytes,source,pinned FROM file_references WHERE archived_at IS NULL";
const FILE_UNION: &str = "SELECT id,title,locator,kind,description,project_id,agent_id,created_at,updated_at,archived_at,mime_type,size_bytes,source,pinned FROM file_references WHERE archived_at IS NULL UNION ALL SELECT id,name AS title,COALESCE(web_view_link,'https://drive.google.com/open?id='||external_id) AS locator,'FUTURE_EXTERNAL' AS kind,'' AS description,project_id,NULL AS agent_id,created_at,updated_at,NULL AS archived_at,mime_type,size_bytes,'GOOGLE_DRIVE' AS source,0 AS pinned FROM external_drive_files WHERE status='ACTIVE'";
fn file_projection(conn:&Connection)->rusqlite::Result<&'static str> {
    let exists:i64=conn.query_row("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='external_drive_files')",[],|row|row.get(0))?;
    Ok(if exists==1 { FILE_UNION } else { FILE_LOCAL })
}
fn calendar_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<CalendarItem> {
    Ok(CalendarItem {
        id: r.get(0)?,
        title: r.get(1)?,
        description: r.get(2)?,
        starts_at: r.get(3)?,
        ends_at: r.get(4)?,
        all_day: r.get(5)?,
        project_id: r.get(6)?,
        agent_id: r.get(7)?,
        created_at: r.get(8)?,
        updated_at: r.get(9)?,
        cancelled_at: r.get(10)?,
        source: r.get(11)?,
        external_id: r.get(12)?,
        status: r.get(13)?,
    })
}
const CALENDAR_UNION: &str = "SELECT id,title,description,starts_at,ends_at,all_day,project_id,agent_id,created_at,updated_at,cancelled_at,source,external_id,status FROM calendar_items WHERE cancelled_at IS NULL UNION ALL SELECT id,title,'' AS description,starts_at,ends_at,all_day,project_id,NULL AS agent_id,created_at,updated_at,NULL AS cancelled_at,'GOOGLE_CALENDAR' AS source,external_id,status FROM external_calendar_events WHERE status='CONFIRMED'";
fn notification_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<PersonalNotification> {
    Ok(PersonalNotification {
        id: r.get(0)?,
        title: r.get(1)?,
        body: r.get(2)?,
        severity: r.get(3)?,
        target_kind: r.get(4)?,
        target_id: r.get(5)?,
        project_id: r.get(6)?,
        agent_id: r.get(7)?,
        created_at: r.get(8)?,
        read_at: r.get(9)?,
        dismissed_at: r.get(10)?,
        kind: r.get(11)?,
        dedup_key: r.get(12)?,
    })
}

pub fn list_tasks(
    conn: &Connection,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<PersonalTask>> {
    let mut stmt=conn.prepare("SELECT id,title,description,status,priority,project_id,agent_id,due_at,scheduled_at,completed_at,created_at,updated_at FROM personal_tasks ORDER BY CASE WHEN status IN ('DONE','CANCELLED') THEN 1 ELSE 0 END, CASE WHEN due_at IS NULL THEN 1 ELSE 0 END,due_at,updated_at DESC,id LIMIT ?1 OFFSET ?2")?;
    let rows = stmt.query_map(params![limit, offset], task_row)?.collect();
    rows
}

pub fn today(
    conn: &Connection,
    since: &str,
    until: &str,
    now: &str,
) -> rusqlite::Result<TodayProjection> {
    fn tasks(
        conn: &Connection,
        condition: &str,
        since: &str,
        until: &str,
        limit: i64,
    ) -> rusqlite::Result<Vec<PersonalTask>> {
        let sql=format!("SELECT id,title,description,status,priority,project_id,agent_id,due_at,scheduled_at,completed_at,created_at,updated_at FROM personal_tasks WHERE status NOT IN ('DONE','CANCELLED') AND due_at IS NOT NULL AND {condition} ORDER BY due_at,id LIMIT ?3");
        conn.prepare(&sql)?
            .query_map(params![since, until, limit], task_row)?
            .collect()
    }
    let overdue_count=conn.query_row("SELECT count(*) FROM personal_tasks WHERE status NOT IN ('DONE','CANCELLED') AND due_at<?1",[since],|row|row.get(0))?;
    let due_count=conn.query_row("SELECT count(*) FROM personal_tasks WHERE status NOT IN ('DONE','CANCELLED') AND due_at>=?1 AND due_at<?2",params![since,until],|row|row.get(0))?;
    let calendar_count=conn.query_row(&format!("SELECT count(*) FROM ({CALENDAR_UNION}) WHERE starts_at<?2 AND ends_at>?1"),params![since,until],|row|row.get(0))?;
    let overdue_tasks = tasks(conn, "due_at<?1", since, until, 12)?;
    let due_tasks = tasks(conn, "due_at>=?1 AND due_at<?2", since, until, 12)?;
    let upcoming_tasks = tasks(conn, "due_at>=?2", since, until, 5)?;
    let mut stmt=conn.prepare(&format!("SELECT * FROM ({CALENDAR_UNION}) WHERE starts_at<?2 AND ends_at>?1 ORDER BY starts_at,id LIMIT 12"))?;
    let calendar_today: Vec<CalendarItem> = stmt
        .query_map(params![since, until], calendar_row)?
        .collect::<rusqlite::Result<_>>()?;
    let next_event=conn.query_row(&format!("SELECT * FROM ({CALENDAR_UNION}) WHERE starts_at>=?1 ORDER BY starts_at,id LIMIT 1"),[now],calendar_row).optional()?;
    let mut stmt=conn.prepare("SELECT id,title,body,severity,target_kind,target_id,project_id,agent_id,created_at,read_at,dismissed_at,kind,dedup_key FROM personal_notifications WHERE dismissed_at IS NULL AND read_at IS NULL ORDER BY created_at DESC,id DESC LIMIT 4")?;
    let unread_notifications: Vec<PersonalNotification> = stmt
        .query_map([], notification_row)?
        .collect::<rusqlite::Result<_>>()?;
    let mut stmt=conn.prepare("SELECT id,title,content,project_id,agent_id,pinned,created_at,updated_at,archived_at FROM personal_notes WHERE archived_at IS NULL ORDER BY pinned DESC,updated_at DESC,id DESC LIMIT 4")?;
    let recent_notes: Vec<PersonalNote> = stmt
        .query_map([], note_row)?
        .collect::<rusqlite::Result<_>>()?;
    Ok(TodayProjection {
        overdue_count,
        due_count,
        calendar_count,
        overdue_tasks,
        due_tasks,
        upcoming_tasks,
        calendar_today,
        next_event,
        unread_notifications,
        recent_notes,
    })
}
pub fn due_tasks(
    conn: &Connection,
    today_start: &str,
    tomorrow_start: &str,
) -> rusqlite::Result<Vec<PersonalTask>> {
    let mut stmt=conn.prepare("SELECT t.id,t.title,t.description,t.status,t.priority,t.project_id,t.agent_id,t.due_at,t.scheduled_at,t.completed_at,t.created_at,t.updated_at FROM personal_tasks t WHERE t.status NOT IN ('DONE','CANCELLED') AND t.due_at IS NOT NULL AND t.due_at<?2 AND NOT EXISTS (SELECT 1 FROM personal_notifications n WHERE n.dedup_key=CASE WHEN t.due_at<?1 THEN 'TASK_OVERDUE:'||t.id ELSE 'TASK_DUE:'||t.id END) ORDER BY t.due_at,t.id LIMIT 250")?;
    let rows = stmt
        .query_map(params![today_start, tomorrow_start], task_row)?
        .collect();
    rows
}
pub fn error_agents(conn: &Connection) -> rusqlite::Result<Vec<(String, String, Option<String>)>> {
    let mut stmt=conn.prepare("SELECT a.id,a.name,a.project_id FROM agents a WHERE a.runtime_state='ERROR' AND a.status!='ARCHIVED' AND NOT EXISTS (SELECT 1 FROM personal_notifications n WHERE n.dedup_key='AGENT_ERROR:'||a.id) ORDER BY a.id LIMIT 250")?;
    let rows = stmt
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
        .collect();
    rows
}
pub fn dismiss_recovered_agent_notices(tx: &Transaction<'_>, now: &str) -> rusqlite::Result<usize> {
    tx.execute("UPDATE personal_notifications SET dismissed_at=?1,read_at=COALESCE(read_at,?1),dedup_key=NULL WHERE kind='AGENT_ERROR' AND dismissed_at IS NULL AND NOT EXISTS (SELECT 1 FROM agents a WHERE a.id=personal_notifications.target_id AND a.runtime_state='ERROR' AND a.status!='ARCHIVED')",[now])
}
pub fn get_task(conn: &Connection, id: &str) -> rusqlite::Result<Option<PersonalTask>> {
    conn.query_row("SELECT id,title,description,status,priority,project_id,agent_id,due_at,scheduled_at,completed_at,created_at,updated_at FROM personal_tasks WHERE id=?1",[id],task_row).optional()
}
pub fn save_task(tx: &Transaction<'_>, v: &PersonalTask) -> rusqlite::Result<()> {
    tx.execute("INSERT INTO personal_tasks(id,title,description,status,priority,project_id,agent_id,due_at,scheduled_at,completed_at,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,status=excluded.status,priority=excluded.priority,project_id=excluded.project_id,agent_id=excluded.agent_id,due_at=excluded.due_at,scheduled_at=excluded.scheduled_at,completed_at=excluded.completed_at,updated_at=excluded.updated_at",params![v.id,v.title,v.description,v.status,v.priority,v.project_id,v.agent_id,v.due_at,v.scheduled_at,v.completed_at,v.created_at,v.updated_at])?;
    Ok(())
}

pub fn list_notes(
    conn: &Connection,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<PersonalNote>> {
    let mut stmt=conn.prepare("SELECT id,title,content,project_id,agent_id,pinned,created_at,updated_at,archived_at FROM personal_notes WHERE archived_at IS NULL ORDER BY pinned DESC,updated_at DESC,id DESC LIMIT ?1 OFFSET ?2")?;
    let rows = stmt.query_map(params![limit, offset], note_row)?.collect();
    rows
}
pub fn get_note(conn: &Connection, id: &str) -> rusqlite::Result<Option<PersonalNote>> {
    conn.query_row("SELECT id,title,content,project_id,agent_id,pinned,created_at,updated_at,archived_at FROM personal_notes WHERE id=?1",[id],note_row).optional()
}
pub fn save_note(tx: &Transaction<'_>, v: &PersonalNote) -> rusqlite::Result<()> {
    tx.execute("INSERT INTO personal_notes(id,title,content,project_id,agent_id,pinned,created_at,updated_at,archived_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9) ON CONFLICT(id) DO UPDATE SET title=excluded.title,content=excluded.content,project_id=excluded.project_id,agent_id=excluded.agent_id,pinned=excluded.pinned,updated_at=excluded.updated_at,archived_at=excluded.archived_at",params![v.id,v.title,v.content,v.project_id,v.agent_id,v.pinned,v.created_at,v.updated_at,v.archived_at])?;
    Ok(())
}

pub fn list_files(
    conn: &Connection,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<FileReference>> {
    let mut stmt=conn.prepare(&format!("SELECT * FROM ({}) ORDER BY pinned DESC,updated_at DESC,id DESC LIMIT ?1 OFFSET ?2",file_projection(conn)?))?;
    let rows = stmt.query_map(params![limit, offset], file_row)?.collect();
    rows
}
pub fn get_file(conn: &Connection, id: &str) -> rusqlite::Result<Option<FileReference>> {
    conn.query_row(&format!("SELECT * FROM ({}) WHERE id=?1",file_projection(conn)?),[id],file_row).optional()
}
pub fn get_local_file(conn:&Connection,id:&str)->rusqlite::Result<Option<FileReference>> {
    conn.query_row("SELECT id,title,locator,kind,description,project_id,agent_id,created_at,updated_at,archived_at,mime_type,size_bytes,source,pinned FROM file_references WHERE id=?1",[id],file_row).optional()
}
pub fn save_file(tx: &Transaction<'_>, v: &FileReference) -> rusqlite::Result<()> {
    tx.execute("INSERT INTO file_references(id,title,locator,kind,description,project_id,agent_id,created_at,updated_at,archived_at,mime_type,size_bytes,source,pinned) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14) ON CONFLICT(id) DO UPDATE SET title=excluded.title,locator=excluded.locator,kind=excluded.kind,description=excluded.description,project_id=excluded.project_id,agent_id=excluded.agent_id,updated_at=excluded.updated_at,archived_at=excluded.archived_at,mime_type=excluded.mime_type,size_bytes=excluded.size_bytes,source=excluded.source,pinned=excluded.pinned",params![v.id,v.title,v.locator,v.kind,v.description,v.project_id,v.agent_id,v.created_at,v.updated_at,v.archived_at,v.mime_type,v.size_bytes,v.source,v.pinned])?;
    Ok(())
}

pub fn list_calendar(
    conn: &Connection,
    from: &str,
    to: &str,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<CalendarItem>> {
    let mut stmt=conn.prepare(&format!("SELECT * FROM ({CALENDAR_UNION}) WHERE starts_at<?2 AND ends_at>?1 ORDER BY starts_at,id LIMIT ?3 OFFSET ?4"))?;
    let rows = stmt
        .query_map(params![from, to, limit, offset], calendar_row)?
        .collect();
    rows
}
pub fn list_calendar_tasks(conn:&Connection,from:&str,to:&str,limit:i64,offset:i64)->rusqlite::Result<Vec<PersonalTask>> {
    let mut stmt=conn.prepare("SELECT id,title,description,status,priority,project_id,agent_id,due_at,scheduled_at,completed_at,created_at,updated_at FROM personal_tasks WHERE status NOT IN ('DONE','CANCELLED') AND coalesce(scheduled_at,due_at)>=?1 AND coalesce(scheduled_at,due_at)<?2 ORDER BY coalesce(scheduled_at,due_at),id LIMIT ?3 OFFSET ?4")?;
    let rows=stmt.query_map(params![from,to,limit,offset],task_row)?.collect();rows
}
pub fn calendar_reminder_candidates(conn:&Connection,now:&str,soon:&str)->rusqlite::Result<Vec<CalendarItem>> {
    let mut stmt=conn.prepare(&format!("SELECT e.* FROM ({CALENDAR_UNION}) e WHERE e.starts_at<=?2 AND e.ends_at>?1 AND NOT EXISTS(SELECT 1 FROM personal_notifications n WHERE n.dedup_key='CALENDAR_REMINDER:'||e.id||':'||e.starts_at) ORDER BY e.starts_at,e.id LIMIT 100"))?;
    let rows=stmt.query_map(params![now,soon],calendar_row)?.collect();rows
}
pub fn dismiss_obsolete_calendar_reminders(conn:&Connection,now:&str)->rusqlite::Result<usize> {
    conn.execute(&format!("UPDATE personal_notifications SET dismissed_at=?1,read_at=coalesce(read_at,?1) WHERE target_kind='CALENDAR' AND substr(dedup_key,1,18)='CALENDAR_REMINDER:' AND dismissed_at IS NULL AND NOT EXISTS(SELECT 1 FROM ({CALENDAR_UNION}) e WHERE e.id=personal_notifications.target_id AND e.ends_at>?1 AND personal_notifications.dedup_key='CALENDAR_REMINDER:'||e.id||':'||e.starts_at)"),[now])
}
pub fn get_calendar(conn: &Connection, id: &str) -> rusqlite::Result<Option<CalendarItem>> {
    conn.query_row(&format!("SELECT * FROM ({CALENDAR_UNION}) WHERE id=?1"),[id],calendar_row).optional()
}
pub fn get_local_calendar(conn: &Connection, id: &str) -> rusqlite::Result<Option<CalendarItem>> {
    conn.query_row("SELECT id,title,description,starts_at,ends_at,all_day,project_id,agent_id,created_at,updated_at,cancelled_at,source,external_id,status FROM calendar_items WHERE id=?1",[id],calendar_row).optional()
}
pub fn save_calendar(tx: &Transaction<'_>, v: &CalendarItem) -> rusqlite::Result<()> {
    tx.execute("INSERT INTO calendar_items(id,title,description,starts_at,ends_at,all_day,project_id,agent_id,created_at,updated_at,cancelled_at,source,external_id,status) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,starts_at=excluded.starts_at,ends_at=excluded.ends_at,all_day=excluded.all_day,project_id=excluded.project_id,agent_id=excluded.agent_id,updated_at=excluded.updated_at,cancelled_at=excluded.cancelled_at,source=excluded.source,external_id=excluded.external_id,status=excluded.status",params![v.id,v.title,v.description,v.starts_at,v.ends_at,v.all_day,v.project_id,v.agent_id,v.created_at,v.updated_at,v.cancelled_at,v.source,v.external_id,v.status])?;
    Ok(())
}

pub fn list_notifications(
    conn: &Connection,
    limit: i64,
    offset: i64,
) -> rusqlite::Result<Vec<PersonalNotification>> {
    let mut stmt=conn.prepare("SELECT id,title,body,severity,target_kind,target_id,project_id,agent_id,created_at,read_at,dismissed_at,kind,dedup_key FROM personal_notifications WHERE dismissed_at IS NULL ORDER BY created_at DESC,id DESC LIMIT ?1 OFFSET ?2")?;
    let rows = stmt
        .query_map(params![limit, offset], notification_row)?
        .collect();
    rows
}
pub fn get_notification(
    conn: &Connection,
    id: &str,
) -> rusqlite::Result<Option<PersonalNotification>> {
    conn.query_row("SELECT id,title,body,severity,target_kind,target_id,project_id,agent_id,created_at,read_at,dismissed_at,kind,dedup_key FROM personal_notifications WHERE id=?1",[id],notification_row).optional()
}
pub fn insert_notification(
    tx: &Transaction<'_>,
    v: &PersonalNotification,
) -> rusqlite::Result<usize> {
    tx.execute("INSERT INTO personal_notifications(id,title,body,severity,target_kind,target_id,project_id,agent_id,created_at,read_at,dismissed_at,kind,dedup_key) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13) ON CONFLICT(dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING",params![v.id,v.title,v.body,v.severity,v.target_kind,v.target_id,v.project_id,v.agent_id,v.created_at,v.read_at,v.dismissed_at,v.kind,v.dedup_key])
}
pub fn mark_notification(
    tx: &Transaction<'_>,
    id: &str,
    now: &str,
    dismiss: bool,
    read: bool,
) -> rusqlite::Result<()> {
    if dismiss {
        tx.execute("UPDATE personal_notifications SET dismissed_at=?2,read_at=COALESCE(read_at,?2) WHERE id=?1",params![id,now])?;
    } else {
        tx.execute(
            "UPDATE personal_notifications SET read_at=?2 WHERE id=?1",
            params![id, if read { Some(now) } else { None }],
        )?;
    }
    Ok(())
}
pub fn mark_all_notifications(tx: &Transaction<'_>, now: &str) -> rusqlite::Result<usize> {
    tx.execute("UPDATE personal_notifications SET read_at=?1 WHERE read_at IS NULL AND dismissed_at IS NULL",[now])
}
pub fn dismiss_task_notifications(
    tx: &Transaction<'_>,
    task_id: &str,
    now: &str,
) -> rusqlite::Result<usize> {
    tx.execute("UPDATE personal_notifications SET dismissed_at=?2,read_at=COALESCE(read_at,?2) WHERE target_kind='TASK' AND target_id=?1 AND dismissed_at IS NULL",params![task_id,now])
}
pub fn reset_task_notice_dedup(tx: &Transaction<'_>, task_id: &str) -> rusqlite::Result<usize> {
    tx.execute("UPDATE personal_notifications SET dedup_key=NULL WHERE target_kind='TASK' AND target_id=?1 AND dismissed_at IS NOT NULL",[task_id])
}
pub fn dismiss_approval_notification(
    tx: &Transaction<'_>,
    request_id: &str,
    now: &str,
) -> rusqlite::Result<usize> {
    tx.execute("UPDATE personal_notifications SET dismissed_at=?2,read_at=COALESCE(read_at,?2) WHERE dedup_key=?1 AND dismissed_at IS NULL",params![format!("APPROVAL_PENDING:{}",request_id),now])
}

pub fn project_overview(
    conn: &Connection,
    project_id: &str,
    now: &str,
) -> rusqlite::Result<ProjectOverview> {
    let agent_count = conn.query_row(
        "SELECT count(*) FROM agents WHERE project_id=?1 AND status!='ARCHIVED'",
        [project_id],
        |r| r.get(0),
    )?;
    let open_task_count=conn.query_row("SELECT count(*) FROM personal_tasks WHERE project_id=?1 AND status NOT IN ('DONE','CANCELLED')",[project_id],|r|r.get(0))?;
    let next=conn.query_row("SELECT title,starts_at FROM calendar_items WHERE project_id=?1 AND cancelled_at IS NULL AND starts_at>=?2 ORDER BY starts_at,id LIMIT 1",params![project_id,now],|r|Ok((r.get::<_,String>(0)?,r.get::<_,String>(1)?))).optional()?;
    fn titles(conn: &Connection, sql: &str, id: &str) -> rusqlite::Result<Vec<String>> {
        let mut stmt = conn.prepare(sql)?;
        let rows = stmt.query_map([id], |r| r.get(0))?.collect();
        rows
    }
    Ok(ProjectOverview{agent_count,open_task_count,next_event_title:next.as_ref().map(|v|v.0.clone()),next_event_at:next.map(|v|v.1),
      recent_notes:titles(conn,"SELECT title FROM personal_notes WHERE project_id=?1 AND archived_at IS NULL ORDER BY pinned DESC,updated_at DESC LIMIT 3",project_id)?,
      recent_files:titles(conn,&format!("SELECT title FROM ({}) WHERE project_id=?1 ORDER BY pinned DESC,updated_at DESC LIMIT 3",file_projection(conn)?),project_id)?,
      recent_activity:titles(conn,"SELECT title FROM activities WHERE project_id=?1 ORDER BY created_at DESC LIMIT 3",project_id)?})
}
