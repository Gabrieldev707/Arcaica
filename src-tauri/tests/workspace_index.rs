use arcadia_lib::{db,domain::{workspace::SourceInput,access::LOCAL_USER},services::{workspace::WorkspaceService,indexer::Indexer}};

#[test]
fn incremental_index_keeps_revisions_and_cancellation_cannot_invent_deletions() {
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();
 std::fs::write(root.join("decision.md"),"Decisão antiga: usar SQLite.").unwrap();
 std::fs::write(root.join(".env"),"QA_SECRET_MUST_NOT_INDEX").unwrap();
 std::fs::write(root.join("binary.bin"),[0,255,0]).unwrap();
 let path=dir.path().join("qa.db");let database=db::Db::open(&path).unwrap();
 let runtime=tokio::runtime::Builder::new_current_thread().enable_time().build().unwrap();
 runtime.block_on(async {
  let source=database.run_service(move|c|WorkspaceService::register(c,&SourceInput{display_name:"QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.index".into(),"workspace.read".into(),"workspace.discover".into()]})).await.unwrap();
  let id=source.id.clone();let first=database.run_service(move|c|Indexer::start(c,LOCAL_USER,&id)).await.unwrap();
  Indexer::run(database.clone(),first.job_id.clone()).await.unwrap();
  let mut c=db::open_connection(&path).unwrap();
  assert_eq!(Indexer::job(&c,&first.job_id).unwrap().state,"COMPLETE");
  assert_eq!(c.query_row("SELECT count(*) FROM document_revisions",[],|r|r.get::<_,i64>(0)).unwrap(),1);
  assert_eq!(c.query_row("SELECT count(*) FROM document_chunks WHERE content LIKE '%QA_SECRET%'",[],|r|r.get::<_,i64>(0)).unwrap(),0);
  std::fs::write(std::path::Path::new(&source.canonical_path).join("decision.md"),"Decisão nova: usar SQLite local.").unwrap();
  let second=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();Indexer::run(database.clone(),second.job_id.clone()).await.unwrap();
  assert_eq!(c.query_row("SELECT count(*) FROM document_revisions",[],|r|r.get::<_,i64>(0)).unwrap(),2);
  let third=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();Indexer::control(&mut c,&third.job_id,"CANCELLED").unwrap();
  Indexer::run(database.clone(),third.job_id.clone()).await.unwrap();
  assert_eq!(c.query_row("SELECT count(*) FROM indexed_documents WHERE state='MISSING'",[],|r|r.get::<_,i64>(0)).unwrap(),0);
 });
}

#[test]
fn resume_reenumerates_deletions_and_does_not_double_count_previous_attempt() {
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();std::fs::write(root.join("gone.md"),"before pause").unwrap();let path=dir.path().join("qa.db");
 let database=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();
 let s=WorkspaceService::register(&mut c,&SourceInput{display_name:"QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.index".into()]}).unwrap();
 let job=Indexer::start(&mut c,LOCAL_USER,&s.id).unwrap();
 let tx=c.transaction().unwrap();arcadia_lib::repositories::workspace_index::state(&tx,&job.job_id,"RUNNING",None,"2026").unwrap();
 let doc=arcadia_lib::infrastructure::text_extract::read(&s,"gone.md").unwrap();arcadia_lib::repositories::workspace_index::publish(&tx,&job,&doc,"2026").unwrap();tx.commit().unwrap();drop(doc);
 Indexer::control(&mut c,&job.job_id,"PAUSED").unwrap();std::fs::remove_file(root.join("gone.md")).unwrap();
 Indexer::control(&mut c,&job.job_id,"QUEUED").unwrap();
 tokio::runtime::Builder::new_current_thread().build().unwrap().block_on(Indexer::run(database,job.job_id.clone())).unwrap();
 assert_eq!(c.query_row("SELECT state FROM indexed_documents",[],|r|r.get::<_,String>(0)).unwrap(),"MISSING");
 assert_eq!(Indexer::job(&c,&job.job_id).unwrap().scanned,0);
}

#[test]
fn interrupted_jobs_recover_and_inventory_honors_stop() {
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();std::fs::write(root.join("qa.md"),"QA").unwrap();let path=dir.path().join("qa.db");
 let database=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.index".into()]}).unwrap();
 let j=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();arcadia_lib::repositories::workspace_index::state(&c,&j.job_id,"RUNNING",None,"2026").unwrap();
 let scan=arcadia_lib::infrastructure::file_inventory::scan_until(&source,||true).unwrap();assert!(scan.partial);assert!(scan.paths.is_empty());drop(c);drop(database);
 let _reopened=db::Db::open(&path).unwrap();let c=db::open_connection(&path).unwrap();assert_eq!(Indexer::job(&c,&j.job_id).unwrap().state,"INTERRUPTED");
}

#[test]
fn file_limits_retention_and_quota_rollback_preserve_previous_revision() {
 use arcadia_lib::{infrastructure::text_extract,repositories::workspace_index as repo,domain::workspace::MAX_FILE_BYTES};
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();let path=dir.path().join("qa.db");let database=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.index".into()]}).unwrap();
 std::fs::write(root.join("binary.txt"),[0,255,0]).unwrap();std::fs::write(root.join("large.txt"),vec![b'x';MAX_FILE_BYTES+1]).unwrap();
 assert_eq!(text_extract::read(&source,"binary.txt").unwrap().state,"UNSUPPORTED");assert_eq!(text_extract::read(&source,"large.txt").unwrap().state,"UNSUPPORTED");
 let rt=tokio::runtime::Builder::new_current_thread().build().unwrap();
 for n in 0..4 {std::fs::write(root.join("qa.md"),format!("Revision {n}")).unwrap();let job=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();rt.block_on(Indexer::run(database.clone(),job.job_id)).unwrap();}
 assert_eq!(c.query_row("SELECT count(DISTINCT revision_id) FROM document_chunks",[],|r|r.get::<_,i64>(0)).unwrap(),2);
 assert_eq!(c.query_row("SELECT count(*) FROM document_revisions WHERE state='PURGED'",[],|r|r.get::<_,i64>(0)).unwrap(),2);
 let old:String=c.query_row("SELECT hash FROM document_revisions WHERE state='CURRENT'",[],|r|r.get(0)).unwrap();
 // Synthetic quota counter avoids allocating 256 MiB in a negative test.
 c.execute("UPDATE document_revisions SET derived_bytes=268435456 WHERE state='CURRENT'",[]).unwrap();
 std::fs::write(root.join("qa.md"),"new beyond quota").unwrap();let doc=text_extract::read(&source,"qa.md").unwrap();let job=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();let tx=c.transaction().unwrap();assert!(repo::publish(&tx,&job,&doc,"2099").is_err());drop(tx);drop(doc);
 assert_eq!(c.query_row("SELECT hash FROM document_revisions WHERE state='CURRENT'",[],|r|r.get::<_,String>(0)).unwrap(),old);
}
#[test]
fn document_event_failure_rolls_back_revision_chunks_and_checkpoint() {
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();std::fs::write(root.join("qa.md"),"must roll back").unwrap();let path=dir.path().join("qa.db");let database=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.index".into()]}).unwrap();let job=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();
 c.execute_batch("CREATE TRIGGER reject_doc_event BEFORE INSERT ON events WHEN NEW.type='INDEX_DOCUMENT_UPDATED' BEGIN SELECT RAISE(ABORT,'QA event failure'); END;").unwrap();
 let rt=tokio::runtime::Builder::new_current_thread().build().unwrap();assert!(rt.block_on(Indexer::run(database,job.job_id.clone())).is_err());
 for table in ["indexed_documents","document_revisions","document_chunks"]{assert_eq!(c.query_row(&format!("SELECT count(*) FROM {table}"),[],|r|r.get::<_,i64>(0)).unwrap(),0);}
 let j=Indexer::job(&c,&job.job_id).unwrap();assert_eq!(j.state,"PAUSED");assert_eq!(j.scanned,0);
}
#[test]
fn identical_content_rename_and_revoked_index_grant_keep_honest_coverage() {
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();for name in ["a.md","b.md"]{std::fs::write(root.join(name),"same content").unwrap();}let path=dir.path().join("qa.db");let database=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.index".into()]}).unwrap();let rt=tokio::runtime::Builder::new_current_thread().build().unwrap();
 let j=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();rt.block_on(Indexer::run(database.clone(),j.job_id)).unwrap();assert_eq!(c.query_row("SELECT count(DISTINCT document_id) FROM document_revisions",[],|r|r.get::<_,i64>(0)).unwrap(),2);
 std::fs::rename(root.join("a.md"),root.join("renamed.md")).unwrap();let j=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();rt.block_on(Indexer::run(database.clone(),j.job_id)).unwrap();assert_eq!(c.query_row("SELECT state FROM indexed_documents WHERE relative_path='a.md'",[],|r|r.get::<_,String>(0)).unwrap(),"MISSING");assert_eq!(c.query_row("SELECT count(*) FROM indexed_documents WHERE state='CURRENT'",[],|r|r.get::<_,i64>(0)).unwrap(),2);
 let j=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();arcadia_lib::services::access::AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,None,"workspace.index","DENY").unwrap();assert!(rt.block_on(Indexer::run(database,j.job_id.clone())).is_err());assert_eq!(Indexer::job(&c,&j.job_id).unwrap().state,"PAUSED");assert_eq!(c.query_row("SELECT count(*) FROM indexed_documents WHERE state='CURRENT'",[],|r|r.get::<_,i64>(0)).unwrap(),2);
}
