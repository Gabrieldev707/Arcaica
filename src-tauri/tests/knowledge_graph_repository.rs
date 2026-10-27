use arcadia_lib::{db,domain::workspace::SourceInput,repositories::knowledge_graph,services::{ProjectService,workspace::WorkspaceService}};
#[test]
fn graph_source_candidates_are_scoped_metadata_and_not_full_workspace_rows(){
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let path=dir.path().join("qa.db");db::Db::open(&path).unwrap();let mut c=db::open_connection(&path).unwrap();
 let a=ProjectService::create(&mut c,"A",&[],None).unwrap();let b=ProjectService::create(&mut c,"B",&[],None).unwrap();
 let mut sources=Vec::new();
 for (i,ids) in [vec![a.id.clone()],vec![b.id.clone()],vec![a.id.clone(),b.id.clone()]].into_iter().enumerate(){let root=dir.path().join(format!("source-{i}"));std::fs::create_dir(&root).unwrap();sources.push(WorkspaceService::register(&mut c,&SourceInput{display_name:format!("Source {i}"),selected_path:root.to_str().unwrap().into(),project_ids:ids,capabilities:vec!["workspace.read".into()]}).unwrap());}
 let rows=knowledge_graph::source_candidates(&c,Some(&a.id),None).unwrap();assert_eq!(rows.len(),2);assert!(rows.iter().all(|s|s.project_ids.contains(&a.id)));
 let direct=knowledge_graph::source_candidates(&c,None,Some(&sources[1].id)).unwrap();assert_eq!(direct.len(),1);assert_eq!(direct[0].id,sources[1].id);
 assert!(knowledge_graph::source_candidates(&c,Some(&a.id),Some(&sources[1].id)).unwrap().is_empty());
 WorkspaceService::disable(&mut c,&sources[0].id,sources[0].policy_revision).unwrap();assert_eq!(knowledge_graph::source_candidates(&c,Some(&a.id),None).unwrap().len(),1);
 let serialized=serde_json::to_string(&knowledge_graph::source_candidates(&c,None,None).unwrap()).unwrap();assert!(!serialized.contains("canonicalPath"));assert!(!serialized.contains("source-1"));
 assert!(!c.prepare("PRAGMA foreign_key_check").unwrap().exists([]).unwrap());
}
