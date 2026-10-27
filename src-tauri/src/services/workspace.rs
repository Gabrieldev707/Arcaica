use crate::{
    domain::{
        access::{scope, CAPABILITIES, LOCAL_USER},
        valid_name,
        workspace::{SourceInput, WorkspaceSource},
        AppError, AppResult,
    },
    infrastructure::filesystem,
    repositories::{access, history, workspace},
};
use rusqlite::{Connection, TransactionBehavior};
pub struct WorkspaceService;
use crate::domain::workspace::EXCLUSIONS;
impl WorkspaceService {
    // Only called by fixed USER administrative IPC. No tool exposes registration.
    pub fn register(c: &mut Connection, input: &SourceInput) -> AppResult<WorkspaceSource> {
        let (source,_guard)=Self::prepare(input)?;
        let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        Self::insert_prepared(&tx,&source,&input.capabilities)?;
        tx.commit()?;
        Ok(source)
    }
    pub(crate) fn prepare(input:&SourceInput)->AppResult<(WorkspaceSource,filesystem::SafePath)>{
        if !valid_name(&input.display_name)
            || input.project_ids.len() > 32
            || input.capabilities.len() > 4
            || input
                .capabilities
                .iter()
                .any(|v| !CAPABILITIES.contains(&v.as_str()))
        {
            return Err(AppError::InvalidInput);
        }
        for p in &input.project_ids {
            crate::domain::validation::id(p)?;
        }
        let guard = filesystem::open_checked(std::path::Path::new(&input.selected_path), true)?;
        // A sensitive directory selected as root must not evade relative-path exclusions.
        if guard
            .path
            .components()
            .filter_map(|v| match v {
                std::path::Component::Normal(s) => s.to_str(),
                _ => None,
            })
            .any(crate::infrastructure::file_inventory::excluded)
        {
            return Err(AppError::PermissionDenied);
        }
        let now = chrono::Utc::now().to_rfc3339();
        let mut projects = input.project_ids.clone();
        projects.sort();
        projects.dedup();
        let source = WorkspaceSource {
            id: uuid::Uuid::new_v4().to_string(),
            display_name: input.display_name.trim().into(),
            canonical_path: guard.path.to_str().ok_or(AppError::InvalidInput)?.into(),
            platform: std::env::consts::OS.into(),
            volume: guard.volume.clone(),
            file_identity: Some(guard.identity.clone()),
            status: "ENABLED".into(),
            policy_revision: 1,
            exclusions: EXCLUSIONS.iter().map(|s| s.to_string()).collect(),
            project_ids: projects,
            created_at: now.clone(),
            updated_at: now.clone(),
        };
        Ok((source,guard))
    }
    pub(crate) fn insert_prepared(tx:&rusqlite::Transaction<'_>,source:&WorkspaceSource,capabilities:&[String])->AppResult<()>{
        let now=source.created_at.clone();
        if workspace::count(&tx)? >= 200 {
            return Err(AppError::Conflict);
        }
        for p in &source.project_ids {
            super::validation::editable_project(&tx, p)?;
        }
        workspace::insert(&tx, &source)?;
        for cap in capabilities {
            access::set_rule(
                &tx,
                LOCAL_USER,
                cap,
                &scope(&source.id, None),
                "ALLOW",
                &now,
            )?;
            for p in &source.project_ids {
                access::set_rule(
                    &tx,
                    LOCAL_USER,
                    cap,
                    &scope(&source.id, Some(p)),
                    "ALLOW",
                    &now,
                )?;
            }
        }
        history::record_change(
            &tx,
            "WORKSPACE_SOURCE_REGISTERED",
            None,
            None,
            "Fonte local registrada",
            &now,
        )?;
        Ok(())
    }
    pub fn list(c: &Connection) -> AppResult<Vec<WorkspaceSource>> {
        Ok(workspace::list(c)?)
    }
    pub(crate) fn attach_project_in(tx:&rusqlite::Transaction<'_>,source:&WorkspaceSource,project:&str,capabilities:&[String],now:&str)->AppResult<()>{
        super::validation::editable_project(tx,project)?;
        if source.status!="ENABLED"{return Err(AppError::PermissionDenied)}
        workspace::bind_project(tx,&source.id,project,now)?;
        for cap in capabilities{access::set_rule(tx,LOCAL_USER,cap,&scope(&source.id,None),"ALLOW",&now)?;access::set_rule(tx,LOCAL_USER,cap,&scope(&source.id,Some(project)),"ALLOW",&now)?;}
        history::record_change(tx,"WORKSPACE_SOURCE_ASSOCIATED",Some(project),None,"Fonte existente associada ao Project",&now)?;Ok(())
    }
    pub fn disable(c: &mut Connection, id: &str, revision: i64) -> AppResult<()> {
        crate::domain::validation::id(id)?;
        let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let now = chrono::Utc::now().to_rfc3339();
        if !workspace::disable(&tx, id, revision, &now)? {
            return Err(AppError::Conflict);
        }
        access::invalidate(&tx, None, &now)?;
        history::record_change(
            &tx,
            "WORKSPACE_SOURCE_DISABLED",
            None,
            None,
            "Acesso à fonte revogado",
            &now,
        )?;
        tx.commit()?;
        Ok(())
    }
}
