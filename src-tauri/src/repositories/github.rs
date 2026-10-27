use rusqlite::{params,Connection,OptionalExtension,Transaction};
use serde::Serialize;

#[derive(Debug,Clone,Serialize)]
#[serde(rename_all="camelCase")]
pub struct GithubBinding {
    pub id:String,
    pub project_id:String,
    pub owner:String,
    pub repo:String,
    pub status:String,
}

pub struct GithubCachedItem {
    pub owner:String,
    pub repo:String,
    pub item:crate::services::GithubItem,
}

pub fn list_active_cached_items_for_project(conn:&Connection,project_id:&str,limit:i64)->rusqlite::Result<Vec<GithubCachedItem>> {
    let mut stmt=conn.prepare("SELECT b.owner,b.repo,i.external_id,i.kind,i.number,i.title,i.state,i.html_url,i.external_updated_at FROM github_repository_bindings b JOIN github_public_items i ON i.binding_id=b.id WHERE b.project_id=?1 AND b.status='ACTIVE' ORDER BY i.external_updated_at DESC,i.id DESC LIMIT ?2")?;
    let rows=stmt.query_map(params![project_id,limit],|r|Ok(GithubCachedItem{
        owner:r.get(0)?,repo:r.get(1)?,
        item:crate::services::GithubItem{external_id:r.get(2)?,kind:r.get(3)?,number:r.get(4)?,title:r.get(5)?,state:r.get(6)?,html_url:r.get(7)?,updated_at:r.get(8)?},
    }))?.collect();
    rows
}

fn read_binding(row:&rusqlite::Row<'_>)->rusqlite::Result<GithubBinding> {
    Ok(GithubBinding{id:row.get(0)?,project_id:row.get(1)?,owner:row.get(2)?,repo:row.get(3)?,status:row.get(4)?})
}

pub fn get(conn:&Connection,id:&str)->rusqlite::Result<Option<GithubBinding>> {
    conn.query_row("SELECT id,project_id,owner,repo,status FROM github_repository_bindings WHERE id=?1",[id],read_binding).optional()
}
pub fn get_by_repo(conn:&Connection,project_id:&str,owner:&str,repo:&str)->rusqlite::Result<Option<GithubBinding>> {
    conn.query_row("SELECT id,project_id,owner,repo,status FROM github_repository_bindings WHERE project_id=?1 AND owner=?2 AND repo=?3",params![project_id,owner,repo],read_binding).optional()
}
pub fn set_status(tx:&Transaction<'_>,id:&str,status:&str,now:&str)->rusqlite::Result<usize> {
    tx.execute("UPDATE github_repository_bindings SET status=?2,updated_at=?3 WHERE id=?1 AND status!=?2",params![id,status,now])
}

pub fn list(conn:&Connection,project_id:&str)->rusqlite::Result<Vec<GithubBinding>> {
    let mut stmt=conn.prepare("SELECT id,project_id,owner,repo,status FROM github_repository_bindings WHERE project_id=?1 ORDER BY created_at,id LIMIT 100")?;
    let rows=stmt.query_map([project_id],read_binding)?.collect();
    rows
}

pub fn insert(tx:&Transaction<'_>,binding:&GithubBinding,now:&str)->rusqlite::Result<()> {
    tx.execute("INSERT INTO github_repository_bindings(id,project_id,owner,repo,status,created_at,updated_at) VALUES (?1,?2,?3,?4,'ACTIVE',?5,?5)",params![binding.id,binding.project_id,binding.owner,binding.repo,now])?;
    Ok(())
}

pub fn upsert_items(tx:&Transaction<'_>,binding_id:&str,items:&[crate::services::GithubItem],now:&str)->rusqlite::Result<()> {
    for item in items {
        tx.execute("INSERT INTO github_public_items(id,binding_id,external_id,kind,number,title,state,html_url,external_updated_at,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?10) ON CONFLICT(binding_id,kind,external_id) DO UPDATE SET number=excluded.number,title=excluded.title,state=excluded.state,html_url=excluded.html_url,external_updated_at=excluded.external_updated_at,updated_at=excluded.updated_at",params![uuid::Uuid::new_v4().to_string(),binding_id,item.external_id,item.kind,item.number,item.title,item.state,item.html_url,item.updated_at,now])?;
    }
    Ok(())
}
pub fn list_items(conn:&Connection,binding_id:&str)->rusqlite::Result<Vec<crate::services::GithubItem>> {
    let mut stmt=conn.prepare("SELECT external_id,kind,number,title,state,html_url,external_updated_at FROM github_public_items WHERE binding_id=?1 ORDER BY external_updated_at DESC,id DESC LIMIT 90")?;
    let rows=stmt.query_map([binding_id],|r|Ok(crate::services::GithubItem{external_id:r.get(0)?,kind:r.get(1)?,number:r.get(2)?,title:r.get(3)?,state:r.get(4)?,html_url:r.get(5)?,updated_at:r.get(6)?}))?.collect();
    rows
}
