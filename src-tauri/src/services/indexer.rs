use super::access::AccessService;
use crate::{
    db::Db,
    domain::{
        access::LOCAL_USER,
        workspace::{IndexProgress, WorkspaceSource},
        AppError, AppResult,
    },
    infrastructure::{file_inventory, text_extract},
    repositories::{history, workspace, workspace_index as repo},
    runtime::index_jobs::IndexLease,
};
use rusqlite::{Connection, TransactionBehavior};
pub struct Indexer;
impl Indexer {
    pub fn start(c:&mut Connection,actor:&str,source:&str)->AppResult<IndexProgress>{
        let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let job=Self::start_in(&tx,actor,source)?;tx.commit()?;Ok(job)
    }
    pub(crate) fn start_in(tx:&rusqlite::Transaction<'_>,actor:&str,source:&str)->AppResult<IndexProgress>{
        AccessService::user(tx,actor)?;AccessService::require(tx,actor,"workspace.index",source,None)?;
        if repo::active(tx)?{return Err(AppError::Conflict)}
        let source=workspace::get(tx,source)?.ok_or(AppError::NotFound)?;
        let id=uuid::Uuid::new_v4().to_string();let now=chrono::Utc::now().to_rfc3339();
        repo::insert(tx,&id,&source.id,source.policy_revision,&now)?;
        history::record_change(tx,"INDEX_REQUESTED",None,None,"Indexação local solicitada",&now)?;
        repo::get(tx,&id)?.ok_or(AppError::NotFound)
    }
    pub fn job(c: &Connection, id: &str) -> AppResult<IndexProgress> {
        crate::domain::validation::id(id)?;
        repo::get(c, id)?.ok_or(AppError::NotFound)
    }
    pub fn control(c:&mut Connection,id:&str,state:&str)->AppResult<IndexProgress>{
        if !["PAUSED","CANCELLED","QUEUED"].contains(&state){return Err(AppError::InvalidInput)}
        let tx=c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let result=if state=="QUEUED"{Self::resume_in(&tx,id)?}else{
            let job=Self::job(&tx,id)?;if ["COMPLETE","CANCELLED","FAILED"].contains(&job.state.as_str()){return Err(AppError::Conflict)}
            Self::control_in(&tx,&job,state)?
        };
        tx.commit()?;if state!="QUEUED"{IndexLease::stop(id)}Ok(result)
    }
    pub(crate) fn resume_in(tx:&rusqlite::Transaction<'_>,id:&str)->AppResult<IndexProgress>{
        let job=Self::job(tx,id)?;
        if !["PAUSED","INTERRUPTED"].contains(&job.state.as_str())||repo::active(tx)?{return Err(AppError::Conflict)}
        Self::source(tx,&job)?;repo::restart_scan(tx,id)?;Self::control_in(tx,&job,"QUEUED")
    }
    fn control_in(tx:&rusqlite::Transaction<'_>,job:&IndexProgress,state:&str)->AppResult<IndexProgress>{
        let now=chrono::Utc::now().to_rfc3339();repo::state(tx,&job.job_id,state,None,&now)?;
        if state!="QUEUED"&&crate::repositories::monitoring::get(tx,&job.source_id)?.is_some(){crate::repositories::monitoring::enable(tx,&job.source_id,false,&now)?}
        history::record_change(tx,"INDEX_CONTROLLED",None,None,"Estado da indexação alterado",&now)?;
        Self::job(tx,&job.job_id)
    }
    fn source(c: &Connection, job: &IndexProgress) -> AppResult<WorkspaceSource> {
        AccessService::require(c, LOCAL_USER, "workspace.index", &job.source_id, None)?;
        let src = workspace::get(c, &job.source_id)?.ok_or(AppError::NotFound)?;
        if src.policy_revision != job.source_revision {
            return Err(AppError::Conflict);
        }
        Ok(src)
    }
    pub async fn run(db: Db, id: String) -> AppResult<()> {
        let lease = IndexLease::acquire(&id).await;
        let result = Self::drive(db.clone(), id.clone(), lease.cancellation()).await;
        if result.is_err() {
            db.run_service(move |c| {
                let j = Self::job(c, &id)?;
                if ["QUEUED", "RUNNING"].contains(&j.state.as_str()) {
                    let tx = c.transaction()?;
                    let now = chrono::Utc::now().to_rfc3339();
                    repo::state(
                        &tx,
                        &id,
                        "PAUSED",
                        Some("SOURCE_UNAVAILABLE_OR_LIMIT"),
                        &now,
                    )?;
                    history::record_change(
                        &tx,
                        "INDEX_PAUSED",
                        None,
                        None,
                        "Indexação pausada; verifique a fonte e os limites",
                        &now,
                    )?;
                    tx.commit()?;
                }
                Ok(())
            })
            .await?;
        }
        result
    }
    async fn drive(
        db: Db,
        id: String,
        stopped: std::sync::Arc<std::sync::atomic::AtomicBool>,
    ) -> AppResult<()> {
        let key = id.clone();
        let source = db
            .run_service(move |c| {
                let tx = c.transaction()?;
                let j = Self::job(&tx, &key)?;
                if j.state != "QUEUED" {
                    return Ok(None);
                }
                let src = Self::source(&tx, &j)?;
                let now = chrono::Utc::now().to_rfc3339();
                repo::state(&tx, &key, "RUNNING", None, &now)?;
                crate::repositories::knowledge_activity::record(
                    &tx,
                    LOCAL_USER,crate::domain::knowledge_activity::ReceiptKind::IndexStarted,
                    Some(&j.source_id),None,None,None,None,None,Some(&key),
                    "Indexação local iniciada",
                )?;
                tx.commit()?;
                Ok(Some(src))
            })
            .await?;
        let Some(source) = source else { return Ok(()) };
        let src = source.clone();
        let inventory = tokio::task::spawn_blocking(move || {
            file_inventory::scan_until(&src, || stopped.load(std::sync::atomic::Ordering::Acquire))
        })
        .await
        .map_err(|_| AppError::Internal)??;
        let mut partial = inventory.partial;
        for path in inventory.paths {
            let key = id.clone();
            let live = db
                .run_service(move |c| {
                    let j = Self::job(c, &key)?;
                    if j.state != "RUNNING" {
                        return Ok(false);
                    }
                    Self::source(c, &j)?;
                    Ok(true)
                })
                .await?;
            if !live {
                return Ok(());
            }
            let src=source.clone();let relative=path.clone();
            let probe=tokio::task::spawn_blocking(move||{let root=crate::infrastructure::filesystem::open_source(&src)?;root.child(&relative,false)}).await.map_err(|_|AppError::Internal)?;
            if let Ok(probe)=probe{
                let key=id.clone();let relative=path.clone();
                let unchanged=db.run_service(move|c|{let tx=c.transaction()?;let j=Self::job(&tx,&key)?;if j.state!="RUNNING"{return Ok(false)}Self::source(&tx,&j)?;let unchanged=repo::touch_unchanged(&tx,&j,&relative,&probe.identity,probe.size()?,&probe.modified()?)?;tx.commit()?;drop(probe);Ok(unchanged)}).await?;
                if unchanged{continue}
            }
            let src = source.clone();
            let relative = path.clone();
            let extracted =
                tokio::task::spawn_blocking(move || text_extract::read(&src, &relative))
                    .await
                    .map_err(|_| AppError::Internal)?;
            let doc = match extracted {
                Ok(v) => v,
                Err(_) => {
                    partial = true;
                    let s = source.id.clone();
                    let key=id.clone();
                    db.run_service(move |c| {
                        let tx=c.transaction()?;let job=Self::job(&tx,&key)?;
                        if job.state!="RUNNING"{return Ok(())}Self::source(&tx,&job)?;
                        repo::failure(&tx, &s, &path)?;
                        tx.commit()?;
                        Ok(())
                    })
                    .await?;
                    continue;
                }
            };
            let key = id.clone();
            let published = db
                .run_service(move |c| {
                    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
                    let j = Self::job(&tx, &key)?;
                    if j.state != "RUNNING" {
                        return Ok(false);
                    }
                    Self::source(&tx, &j)?;
                    // doc holds read/ancestry handles until this commit; no file IO inside the writer lock.
                    let now = chrono::Utc::now().to_rfc3339();
                    repo::publish(&tx, &j, &doc, &now)?;
                    history::record_change(
                        &tx,
                        "INDEX_DOCUMENT_UPDATED",
                        None,
                        None,
                        "Documento local indexado",
                        &now,
                    )?;
                    tx.commit()?;
                    Ok(true)
                })
                .await?;
            if !published {
                return Ok(());
            }
        }
        db.run_service(move |c| {
            let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let j = Self::job(&tx, &id)?;
            if j.state != "RUNNING" {
                return Ok(());
            }
            Self::source(&tx, &j)?;
            let now = chrono::Utc::now().to_rfc3339();
            if partial {
                repo::state(&tx, &id, "PAUSED", Some("PARTIAL_COVERAGE"), &now)?;
            } else {
                repo::complete(&tx, &j, inventory.skipped, &now)?;
            }
            crate::repositories::knowledge_activity::record(
                &tx,
                LOCAL_USER,if partial{crate::domain::knowledge_activity::ReceiptKind::IndexProgress}else{crate::domain::knowledge_activity::ReceiptKind::IndexComplete},
                Some(&j.source_id),None,None,None,None,None,Some(&id),
                if partial {
                    "Índice parcial; retomada disponível"
                } else {
                    "Indexação local concluída"
                },
            )?;
            tx.commit()?;
            Ok(())
        })
        .await
    }
}

