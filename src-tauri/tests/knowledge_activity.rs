use arcadia_lib::{db,domain::{access::LOCAL_USER,knowledge_activity::{ActivityQuery,ReceiptKind}},repositories::{history,knowledge_activity as repo},services::knowledge_activity::KnowledgeActivityService};
#[test]
fn receipts_are_atomic_bounded_and_legacy_rows_do_not_invent_ids(){
 let dir=tempfile::tempdir().unwrap();let path=dir.path().join("qa.db");let _database=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();
 let start=KnowledgeActivityService::cursor(&c,LOCAL_USER).unwrap();
 {let tx=c.transaction().unwrap();let receipt=repo::record(&tx,LOCAL_USER,ReceiptKind::MemoryConfirmed,None,None,None,None,Some(&uuid::Uuid::new_v4().to_string()),None,None,"QA").unwrap();assert_eq!(receipt.kind,ReceiptKind::MemoryConfirmed);}
 assert_eq!(KnowledgeActivityService::cursor(&c,LOCAL_USER).unwrap(),start);
 let tx=c.transaction().unwrap();history::record_change(&tx,"SOURCE_READ",None,None,"legacy","2026-10-16T00:00:00Z").unwrap();tx.commit().unwrap();
 let q=ActivityQuery{after:start,project_id:None,limit:10};let page=KnowledgeActivityService::activity(&mut c,LOCAL_USER,&q).unwrap();assert!(page.items.is_empty());assert!(page.cursor>start);
 for limit in [0,101]{assert!(KnowledgeActivityService::activity(&mut c,LOCAL_USER,&ActivityQuery{limit,..q.clone()}).is_err())}
 assert!(KnowledgeActivityService::activity(&mut c,LOCAL_USER,&ActivityQuery{after:-1,..q}).is_err());
}

#[test]
fn live_receipts_have_exact_identity_and_revocation_is_rechecked(){
 use arcadia_lib::{domain::workspace::{SourceInput,KnowledgeQuery},services::{workspace::WorkspaceService,indexer::Indexer,knowledge_search::KnowledgeSearch,access::AccessService}};
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();for file in ["one.md","two.md"]{std::fs::write(root.join(file),format!("receipt evidence {file}")).unwrap()}
 let path=dir.path().join("qa.db");let database=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"Receipt QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.read".into(),"workspace.index".into()]}).unwrap();
 let job=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();let rt=tokio::runtime::Builder::new_current_thread().enable_time().build().unwrap();rt.block_on(Indexer::run(database.clone(),job.job_id)).unwrap();
 let hits=KnowledgeSearch::search(&c,LOCAL_USER,&KnowledgeQuery{text:"evidence".into(),source_ids:vec![],project_ids:vec![],limit:10}).unwrap();assert_eq!(hits.len(),2);let baseline=KnowledgeActivityService::cursor(&c,LOCAL_USER).unwrap();
 let (first,second)=rt.block_on(async{tokio::join!(KnowledgeSearch::read(database.clone(),LOCAL_USER.into(),hits[0].source.clone()),KnowledgeSearch::read(database.clone(),LOCAL_USER.into(),hits[1].source.clone()))});
 let receipts=[first.unwrap().receipt.unwrap(),second.unwrap().receipt.unwrap()];assert_ne!(receipts[0].event_id,receipts[1].event_id);assert_ne!(receipts[0].document_id,receipts[1].document_id);
 for receipt in &receipts{
  // The same post-commit boundary used by Tauri: transport failure is best
  // effort; the authorized activity query below must still recover both reads.
  arcadia_lib::ipc::notification::emit(Some((receipt.event_id.clone(),receipt.occurred_at.clone())),"source-read",&[],|_,_|Err::<(),()>(()));
  let payload:String=c.query_row("SELECT payload_json FROM events WHERE id=?1",[&receipt.event_id],|r|r.get(0)).unwrap();assert!(payload.contains(receipt.document_id.as_ref().unwrap()));assert!(!payload.contains("receipt evidence"));assert!(!payload.contains("one.md"));assert!(!payload.contains("two.md"));assert!(!payload.contains("canonicalPath"));
  let count:i64=c.query_row("SELECT count(*) FROM activities WHERE event_id=?1",[&receipt.event_id],|r|r.get(0)).unwrap();assert_eq!(count,1);
 }
 let q=ActivityQuery{after:baseline,project_id:None,limit:100};assert_eq!(KnowledgeActivityService::activity(&mut c,LOCAL_USER,&q).unwrap().items.len(),2);
 AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,None,"workspace.read","ASK").unwrap();assert!(KnowledgeActivityService::activity(&mut c,LOCAL_USER,&q).unwrap().items.is_empty());let before=history::event_cursor(&c).unwrap();assert!(rt.block_on(KnowledgeSearch::read(database.clone(),LOCAL_USER.into(),hits[0].source.clone())).is_err());assert_eq!(before,history::event_cursor(&c).unwrap());
 AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,None,"workspace.read","DENY").unwrap();assert!(KnowledgeActivityService::activity(&mut c,LOCAL_USER,&q).unwrap().items.is_empty());
 AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,None,"workspace.read","ALLOW").unwrap();c.execute("UPDATE document_revisions SET state='STALE'",[]).unwrap();assert!(KnowledgeActivityService::activity(&mut c,LOCAL_USER,&q).unwrap().items.is_empty());
 let no_events=history::event_cursor(&c).unwrap();for _ in 0..3{KnowledgeActivityService::activity(&mut c,LOCAL_USER,&q).unwrap();}assert_eq!(no_events,history::event_cursor(&c).unwrap());
 assert_eq!(c.query_row("PRAGMA integrity_check",[],|r|r.get::<_,String>(0)).unwrap(),"ok");assert!(!c.prepare("PRAGMA foreign_key_check").unwrap().exists([]).unwrap());drop(c);assert!(db::open_connection(&path).is_ok());
}

#[test]
fn filtered_gaps_advance_and_inputs_fail_closed(){
 let dir=tempfile::tempdir().unwrap();let path=dir.path().join("qa.db");let _database=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();let start=history::event_cursor(&c).unwrap();let tx=c.transaction().unwrap();for _ in 0..1001{history::record_change(&tx,"SOURCE_READ",None,None,"legacy","2026-10-16T00:00:00Z").unwrap();}tx.commit().unwrap();
 let q=ActivityQuery{after:start,project_id:None,limit:100};let first=KnowledgeActivityService::activity(&mut c,LOCAL_USER,&q).unwrap();assert!(first.items.is_empty());assert!(first.truncated);assert_eq!(first.cursor,start+1000);let last=KnowledgeActivityService::activity(&mut c,LOCAL_USER,&ActivityQuery{after:first.cursor,..q}).unwrap();assert!(!last.truncated);assert!(last.cursor>first.cursor);
 for raw in [r#"{"after":0.5,"limit":10}"#,r#"{"after":0,"limit":10,"subjectId":"x"}"#,r#"{"after":0,"limit":10,"projectId":"x"}"#]{let parsed=serde_json::from_str::<ActivityQuery>(raw);assert!(parsed.is_err()||parsed.unwrap().validate().is_err());}
}

#[test]
fn shared_source_projects_are_authorized_independently(){
 use arcadia_lib::{domain::workspace::SourceInput,services::{ProjectService,workspace::WorkspaceService,access::AccessService}};
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();let path=dir.path().join("qa.db");let _database=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();
 let a=ProjectService::create(&mut c,"A",&[],None).unwrap();let b=ProjectService::create(&mut c,"B",&[],None).unwrap();
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"Shared".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![a.id.clone(),b.id.clone()],capabilities:vec!["workspace.read".into(),"workspace.index".into()]}).unwrap();
 for p in [&a.id,&b.id]{AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,Some(p),"workspace.read","ALLOW").unwrap()}
 let before=history::event_cursor(&c).unwrap();let tx=c.transaction().unwrap();repo::record(&tx,LOCAL_USER,ReceiptKind::IndexStarted,Some(&source.id),None,None,Some(&a.id),None,None,Some(&uuid::Uuid::new_v4().to_string()),"QA").unwrap();tx.commit().unwrap();
 AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,Some(&a.id),"workspace.read","DENY").unwrap();
 let qa=ActivityQuery{after:before,project_id:Some(a.id),limit:100};assert!(KnowledgeActivityService::activity(&mut c,LOCAL_USER,&qa).unwrap().items.is_empty());let page=KnowledgeActivityService::activity(&mut c,LOCAL_USER,&ActivityQuery{project_id:Some(b.id.clone()),..qa}).unwrap();assert_eq!(page.items.len(),1);assert_eq!(page.items[0].project_id,Some(b.id));
}
