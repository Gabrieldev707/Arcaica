use arcadia_lib::{db,domain::access::{LOCAL_USER,COMPANION},services::knowledge::KnowledgeService};

#[test]
fn session_summary_requires_original_event_provenance() {
 let dir=tempfile::tempdir().unwrap();let mut c=db::open_connection(&dir.path().join("qa.db")).unwrap();db::migrate_to(&mut c,db::LATEST_VERSION).unwrap();
 assert!(KnowledgeService::propose(&mut c,LOCAL_USER,"SESSION_SUMMARY","Resumo sem origem","USER",&[]).is_err());
}

#[test]
fn proposals_confirmation_correction_and_forgetting_survive_reopen() {
 let dir=tempfile::tempdir().unwrap();let path=dir.path().join("qa.db");let mut c=db::open_connection(&path).unwrap();db::migrate_to(&mut c,db::LATEST_VERSION).unwrap();
 let draft=KnowledgeService::propose(&mut c,COMPANION,"PREFERENCE","Prefiro SQLite local","MODEL",&[]).unwrap();
 assert_eq!(draft.status,"PROPOSED");
 assert!(KnowledgeService::confirm(&mut c,COMPANION,&draft.id,&draft.updated_at).is_err());
 let confirmed=KnowledgeService::confirm(&mut c,LOCAL_USER,&draft.id,&draft.updated_at).unwrap();
 let corrected=KnowledgeService::correct(&mut c,LOCAL_USER,&confirmed.id,&confirmed.updated_at,"Prefiro dados locais e backup").unwrap();
 assert!(KnowledgeService::correct(&mut c,LOCAL_USER,&confirmed.id,&confirmed.updated_at,"segunda correção obsoleta").is_err());
 assert_eq!(corrected.supersedes_id.as_deref(),Some(confirmed.id.as_str()));
 drop(c);let mut c=db::open_connection(&path).unwrap();db::migrate_to(&mut c,db::LATEST_VERSION).unwrap();
 assert_eq!(KnowledgeService::list(&c,LOCAL_USER,"backup",50).unwrap().len(),1);
 assert!(KnowledgeService::list(&c,COMPANION,"backup",50).is_err());
 KnowledgeService::archive(&mut c,LOCAL_USER,&corrected.id,&corrected.updated_at).unwrap();
 assert!(KnowledgeService::list(&c,LOCAL_USER,"backup",50).unwrap().is_empty());
 assert_eq!(c.query_row("SELECT count(*) FROM agents",[],|r|r.get::<_,i64>(0)).unwrap(),0);
 assert!(c.prepare("PRAGMA foreign_key_check").unwrap().query([]).unwrap().next().unwrap().is_none());
}
#[test]
fn summary_keeps_original_session_event_and_rejects_unrelated_event() {
 use arcadia_lib::repositories::history;
 let dir=tempfile::tempdir().unwrap();let mut c=db::open_connection(&dir.path().join("qa.db")).unwrap();db::migrate_to(&mut c,db::LATEST_VERSION).unwrap();
 let tx=c.transaction().unwrap();let now=chrono::Utc::now().to_rfc3339();let event=history::record_change(&tx,"USER_MESSAGE_CREATED",None,None,"Synthetic session",&now).unwrap();let unrelated=history::record_change(&tx,"PROJECT_CREATED",None,None,"Unrelated",&now).unwrap();tx.commit().unwrap();
 assert!(KnowledgeService::propose_with_event(&mut c,LOCAL_USER,"SESSION_SUMMARY","QA","USER",&[],Some(&unrelated)).is_err());
 let m=KnowledgeService::propose_with_event(&mut c,LOCAL_USER,"SESSION_SUMMARY","Resumo explícito","USER",&[],Some(&event)).unwrap();
 assert_eq!(m.status,"PROPOSED");let evidence=KnowledgeService::evidence(&c,LOCAL_USER,&m.id).unwrap();
 assert!(evidence.iter().any(|e|e.event_id.as_ref()==Some(&event)&&e.origin=="SESSION"));
}
