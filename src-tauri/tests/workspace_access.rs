use arcadia_lib::db;
use arcadia_lib::{domain::{access::{LOCAL_USER,COMPANION},workspace::SourceInput,permission::Decision}, services::{access::AccessService,workspace::WorkspaceService,PermissionService,ProjectService,AgentService}};

#[test]
fn sources_require_explicit_grants_and_deny_is_terminal() {
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap(); let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();
 let mut conn=db::open_connection(&dir.path().join("qa.db")).unwrap();db::migrate_to(&mut conn,db::LATEST_VERSION).unwrap();
 let p=ProjectService::create(&mut conn,"QA",&[],None).unwrap();
 let a=AgentService::create(&mut conn,"QA","QA",Some(&p.id),None).unwrap();
 let src=WorkspaceService::register(&mut conn,&SourceInput{display_name:"Fonte QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![p.id.clone()],capabilities:vec!["workspace.read".into(),"workspace.index".into(),"workspace.discover".into()]}).unwrap();
 assert_eq!(PermissionService::evaluate_subject(&conn,COMPANION,"workspace.read",&src.id,None).unwrap(),Decision::Deny);
 let subject=AccessService::agent_subject(&mut conn,&a.id).unwrap();
 AccessService::set_grant(&mut conn,LOCAL_USER,&subject.id,&src.id,Some(&p.id),"workspace.read","ALLOW").unwrap();
 PermissionService::set_rule(&mut conn,Some(&a.id),None,"workspace.read","","DENY").unwrap();
 assert_eq!(PermissionService::evaluate_subject(&conn,&subject.id,"workspace.read",&src.id,Some(&p.id)).unwrap(),Decision::Deny);
 assert_eq!(PermissionService::evaluate_subject(&conn,&subject.id,"workspace.read",&src.id,None).unwrap(),Decision::Deny);
 assert!(AccessService::set_grant(&mut conn,COMPANION,COMPANION,&src.id,None,"workspace.read","ALLOW").is_err());
 AccessService::set_grant(&mut conn,LOCAL_USER,COMPANION,&src.id,None,"workspace.read","ALLOW").unwrap();
 assert_eq!(PermissionService::evaluate_subject(&conn,COMPANION,"workspace.read",&src.id,None).unwrap(),Decision::Allow);
 WorkspaceService::disable(&mut conn,&src.id,src.policy_revision).unwrap();
 assert_eq!(PermissionService::evaluate_subject(&conn,COMPANION,"workspace.read",&src.id,None).unwrap(),Decision::Deny);
 assert!(root.exists());
}

#[test]
fn safe_paths_reject_escape_streams_aliases_and_hold_identity() {
 use arcadia_lib::infrastructure::filesystem::{relative,open_checked};
 for path in ["../escape","a/../b","/root","C:/secret","file:secret","a\\b","NUL.txt","a/COM1","a./b"] {assert!(relative(path).is_err(),"{path}");}
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("Dev");let outside=dir.path().join("Developer");std::fs::create_dir(&root).unwrap();std::fs::create_dir(&outside).unwrap();
 std::fs::write(root.join("ok.txt"),"valid").unwrap();let guard=open_checked(&root,true).unwrap();
 assert_eq!(guard.child("ok.txt",false).unwrap().read(128).unwrap(),b"valid");
 assert!(guard.child("../Developer",true).is_err());
 assert!(open_checked(std::path::Path::new("\\\\server\\share"),true).is_err());
}

#[test]
fn ask_is_context_bound_single_use_and_revocation_invalidates_it() {
 use arcadia_lib::repositories::access;
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();
 let mut c=db::open_connection(&dir.path().join("qa.db")).unwrap();db::migrate_to(&mut c,db::LATEST_VERSION).unwrap();
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec![]}).unwrap();
 AccessService::set_grant(&mut c,LOCAL_USER,COMPANION,&source.id,None,"workspace.read","ASK").unwrap();
 let o=AccessService::begin(&mut c,COMPANION,&source.id,None,"workspace.read","doc:1","first").unwrap();
 assert!(AccessService::consume(&c,&o.id,&o.context_hash,COMPANION,&source.id,"doc:1").is_err());
 AccessService::resolve(&mut c,LOCAL_USER,&o.id,&o.context_hash,true).unwrap();
 assert!(AccessService::consume(&c,&o.id,&o.context_hash,COMPANION,&source.id,"doc:2").is_err());
 let tx=c.transaction().unwrap();AccessService::consume(&tx,&o.id,&o.context_hash,COMPANION,&source.id,"doc:1").unwrap();tx.commit().unwrap();
 assert!(AccessService::consume(&c,&o.id,&o.context_hash,COMPANION,&source.id,"doc:1").is_err());
 let next=AccessService::begin(&mut c,COMPANION,&source.id,None,"workspace.read","doc:1","second").unwrap();
 AccessService::resolve(&mut c,LOCAL_USER,&next.id,&next.context_hash,true).unwrap();
 AccessService::set_grant(&mut c,LOCAL_USER,COMPANION,&source.id,None,"workspace.read","DENY").unwrap();
 assert_eq!(access::operation(&c,&next.id).unwrap().unwrap().status,"CANCELLED");
 assert!(AccessService::consume(&c,&next.id,&next.context_hash,COMPANION,&source.id,"doc:1").is_err());
}

#[test]
fn sensitive_roots_cannot_bypass_default_exclusions() {
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join(".aws");std::fs::create_dir(&root).unwrap();
 let mut c=db::open_connection(&dir.path().join("qa.db")).unwrap();db::migrate_to(&mut c,db::LATEST_VERSION).unwrap();
 assert!(WorkspaceService::register(&mut c,&SourceInput{display_name:"Sensitive".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.index".into()]}).is_err());
}

#[cfg(windows)]
#[test]
fn junction_hardlink_and_root_replacement_are_not_followed() {
 use arcadia_lib::infrastructure::filesystem::{open_checked,open_source};
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("source");let outside=dir.path().join("outside");std::fs::create_dir(&root).unwrap();std::fs::create_dir(&outside).unwrap();std::fs::write(outside.join("hidden.txt"),"outside").unwrap();
 let junction=root.join("junction");
 let link=std::process::Command::new("cmd").args(["/C","mklink","/J"]).arg(&junction).arg(&outside).output().unwrap(); assert!(link.status.success(),"junction fixture unavailable: {}",String::from_utf8_lossy(&link.stderr));
 std::fs::hard_link(outside.join("hidden.txt"),root.join("hard.txt")).unwrap();
 let guard=open_checked(&root,true).unwrap();
 assert!(guard.child("junction/hidden.txt",false).is_err());assert!(guard.child("hard.txt",false).is_err());drop(guard);
 let mut c=db::open_connection(&dir.path().join("qa.db")).unwrap();db::migrate_to(&mut c,db::LATEST_VERSION).unwrap();
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec![]}).unwrap();
 std::fs::rename(&root,dir.path().join("moved")).unwrap();std::fs::create_dir(&root).unwrap();assert!(open_source(&source).is_err());
}

#[test]
fn memory_foundation_prefixes_exist_and_are_valid() {
    for version in [15, 16] {
        let dir = tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();
        let path = dir.path().join("qa.db");
        let mut conn = db::open_connection(&path).unwrap();
        assert!(db::migrate_to(&mut conn, version).is_ok(), "missing memory schema {version}");
        assert!(conn.prepare("PRAGMA foreign_key_check").unwrap().query([]).unwrap().next().unwrap().is_none());
        drop(conn);
        db::migrate_to(&mut db::open_connection(&path).unwrap(), version).unwrap();
    }
}
#[cfg(windows)]
#[test]
fn opened_source_file_cannot_be_swapped_or_modified_during_publication() {
 use arcadia_lib::infrastructure::filesystem::open_checked;
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let path=dir.path().join("qa.md");std::fs::write(&path,"original").unwrap();let root=open_checked(dir.path(),true).unwrap();let mut held=root.child("qa.md",false).unwrap();assert!(std::fs::write(&path,"changed").is_err());assert!(std::fs::rename(&path,dir.path().join("swapped.md")).is_err());assert_eq!(held.read(1024).unwrap(),b"original");drop(held);drop(root);std::fs::write(&path,"changed after release").unwrap();
}
