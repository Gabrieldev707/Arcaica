use arcadia_lib::{db,ipc::notification,repositories::history,services::ProjectService};

#[test]
fn failing_post_commit_transport_does_not_erase_state_and_query_reconciles(){
 let dir=tempfile::tempdir().unwrap();let path=dir.path().join("qa.db");let _db=db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();
 let project=ProjectService::create(&mut c,"Committed before emission",&[],None).unwrap();
 let event=history::latest_event_after(&c,0,Some(&project.id),None).unwrap();assert!(event.is_some());let mut delivered=Vec::new();
 notification::emit(event,&project.id,&["arcadia://project-changed"],|channel,notice|{delivered.push((channel.to_string(),notice.entity_id.clone()));Err::<(),_>("synthetic transport unavailable")});
 assert_eq!(delivered.len(),2);assert!(delivered.iter().all(|(_,entity)|entity==&project.id));
 drop(c);let reopened=db::open_connection(&path).unwrap();
 assert_eq!(reopened.query_row("SELECT name FROM projects WHERE id=?1",[&project.id],|r|r.get::<_,String>(0)).unwrap(),"Committed before emission");
 assert_eq!(reopened.query_row("SELECT count(*) FROM activities a JOIN events e ON e.id=a.event_id WHERE e.project_id=?1",[&project.id],|r|r.get::<_,i64>(0)).unwrap(),1);
 assert!(!reopened.prepare("PRAGMA foreign_key_check").unwrap().exists([]).unwrap());
 let mut calls=0;notification::emit(None,"empty",&[],|_,_|{calls+=1;Ok::<_,()>(())});assert_eq!(calls,0);
}
