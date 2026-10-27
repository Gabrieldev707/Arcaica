use arcadia_lib::{db, domain::{access::{LOCAL_USER,COMPANION},knowledge_graph::{GraphRequest,GraphKind},workspace::SourceInput},services::{ProjectService,AgentService,access::AccessService,workspace::WorkspaceService,indexer::Indexer,knowledge_graph::KnowledgeGraphService}};
use rusqlite::Connection;

fn fixture() -> (tempfile::TempDir, Connection) {
    let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();
    db::Db::open(&dir.path().join("qa.db")).unwrap();
    let c=db::open_connection(&dir.path().join("qa.db")).unwrap();
    (dir,c)
}
#[test]
fn large_project_keeps_source_landmark_visible_while_documents_page_without_duplicates(){
 let(dir,mut c)=fixture();let p=ProjectService::create(&mut c,"Large graph",&[],None).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();for i in 0..30{std::fs::write(root.join(format!("doc-{i}.md")),format!("landmark evidence {i}")).unwrap();}
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"Project folder".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![p.id.clone()],capabilities:vec!["workspace.index".into(),"workspace.read".into()]}).unwrap();let db=db::Db::open(&dir.path().join("qa.db")).unwrap();let job=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();tokio::runtime::Builder::new_current_thread().build().unwrap().block_on(Indexer::run(db,job.job_id)).unwrap();
 let mut q=GraphRequest{project_id:Some(p.id.clone()),focus_id:None,depth:2,node_limit:7,cursor:None};let mut seen=std::collections::BTreeSet::new();
 for page in 0..20{let graph=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();assert!(graph.nodes.len()<=7);assert!(graph.nodes.iter().any(|n|n.id==format!("source:{}",source.id)),"source landmark missing on page {page}");assert!(graph.edges.iter().any(|e|e.from==format!("project:{}",p.id)&&e.to==format!("source:{}",source.id)));for n in graph.nodes.iter().filter(|n|n.kind==GraphKind::Document){assert!(seen.insert(n.id.clone()),"duplicate document across pages")}if let Some(next)=graph.meta.next_cursor{q.cursor=Some(next)}else{break}}
 assert_eq!(seen.len(),30);AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,Some(&p.id),"workspace.read","DENY").unwrap();q.cursor=None;let graph=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();assert!(!graph.nodes.iter().any(|n|matches!(n.kind,GraphKind::Source|GraphKind::Document)));
}
fn request(project:Option<&str>) -> GraphRequest { GraphRequest{project_id:project.map(str::to_string),focus_id:None,depth:2,node_limit:200,cursor:None} }

#[test]
fn real_relations_are_bounded_read_only_and_reopen_stable() {
    let (dir,mut c)=fixture();
    let p=ProjectService::create(&mut c,"Cortex project",&[],None).unwrap();
    let a=AgentService::create(&mut c,"Real agent","QA",Some(&p.id),None).unwrap();
    let before=arcadia_lib::repositories::history::event_cursor(&c).unwrap();
    let q=request(Some(&p.id));
    let first=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();
    assert!(first.nodes.iter().any(|n|n.id==format!("agent:{}",a.id)));
    assert!(first.edges.iter().any(|e|e.from==format!("project:{}",p.id)&&e.to==format!("agent:{}",a.id)));
    assert_eq!(arcadia_lib::repositories::history::event_cursor(&c).unwrap(),before);
    assert!(KnowledgeGraphService::snapshot(&mut c,COMPANION,&q).is_err());
    drop(c);
    let mut reopened=db::open_connection(&dir.path().join("qa.db")).unwrap();
    let second=KnowledgeGraphService::snapshot(&mut reopened,LOCAL_USER,&q).unwrap();
    assert_eq!(serde_json::to_value(first).unwrap(),serde_json::to_value(second).unwrap());
}

#[test]
fn permissions_filter_shared_source_before_graph_labels_and_edges() {
    let (dir,mut c)=fixture();let p=ProjectService::create(&mut c,"Allowed",&[],None).unwrap();let other=ProjectService::create(&mut c,"Denied scope",&[],None).unwrap();
    let root=dir.path().join("source");std::fs::create_dir(&root).unwrap();std::fs::write(root.join("private-decision.md"),"Allowed synthetic content").unwrap();
    let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"Shared".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![p.id.clone(),other.id.clone()],capabilities:vec!["workspace.index".into(),"workspace.read".into()]}).unwrap();
    let database=db::Db::open(&dir.path().join("qa.db")).unwrap();let job=Indexer::start(&mut c,LOCAL_USER,&source.id).unwrap();
    tokio::runtime::Builder::new_current_thread().build().unwrap().block_on(Indexer::run(database,job.job_id)).unwrap();
    AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,Some(&other.id),"workspace.read","DENY").unwrap();
    let mut q=request(Some(&p.id));
    let allowed=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();
    let doc=allowed.nodes.iter().find(|n|n.kind==GraphKind::Document).unwrap();
    assert_eq!(doc.title,"private-decision.md");assert_eq!(doc.project_ids,vec![p.id.clone()]);
    assert_eq!(doc.source_ref.as_ref().unwrap().project_id,Some(p.id.clone()));
    assert!(!serde_json::to_string(&allowed).unwrap().contains("Allowed synthetic content"));
    for decision in ["ASK","DENY"] {
        AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,Some(&p.id),"workspace.read",decision).unwrap();
        let hidden=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();
        assert!(!hidden.nodes.iter().any(|n|n.kind==GraphKind::Document||n.kind==GraphKind::Source));
        assert!(!serde_json::to_string(&hidden).unwrap().contains("private-decision"));
    }
    AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&source.id,Some(&p.id),"workspace.read","ALLOW").unwrap();
    q.project_id=Some(other.id.clone());
    assert!(!KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap().nodes.iter().any(|n|n.kind==GraphKind::Document));
    c.execute("UPDATE projects SET status='ARCHIVED' WHERE id=?1",[&p.id]).unwrap();q.project_id=Some(p.id);
    assert!(KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).is_err());
    assert_eq!(c.query_row("PRAGMA integrity_check",[],|r|r.get::<_,String>(0)).unwrap(),"ok");
    assert!(!c.prepare("PRAGMA foreign_key_check").unwrap().exists([]).unwrap());
}

#[test]
fn pagination_cannot_cross_scope_or_reuse_stale_revision() {
    let (_dir,mut c)=fixture();let p=ProjectService::create(&mut c,"Page",&[],None).unwrap();
    for i in 0..23{AgentService::create(&mut c,&format!("Agent {i}"),"QA",Some(&p.id),None).unwrap();}
    let mut q=request(Some(&p.id));q.node_limit=7;
    let first=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();assert!(first.nodes.len()<=7);assert!(first.meta.truncated);
    let cursor=first.meta.next_cursor.clone().unwrap();q.cursor=Some(cursor.clone());
    let second=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();
    let leaf_ids:Vec<_>=first.nodes.iter().filter(|n|n.kind==GraphKind::Agent).map(|n|&n.id).collect();
    assert!(!second.nodes.iter().any(|n|leaf_ids.contains(&&n.id)));
    q.project_id=None;assert!(KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).is_err());
    q.project_id=Some(p.id.clone());AgentService::create(&mut c,"New","QA",Some(&p.id),None).unwrap();
    assert!(KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).is_err());
}

#[test]
fn forgetting_memory_and_old_evidence_are_respected() {
    use arcadia_lib::services::knowledge::KnowledgeService;
    let (_dir,mut c)=fixture();let m=KnowledgeService::propose(&mut c,LOCAL_USER,"DECISION","Synthetic confirmed decision","USER",&[]).unwrap();
    let q=GraphRequest{focus_id:Some("personal:local".into()),..request(None)};
    assert!(KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap().nodes.iter().any(|n|n.id==format!("personal-memory:{}",m.id)));
    KnowledgeService::archive(&mut c,LOCAL_USER,&m.id,&m.updated_at).unwrap();
    assert!(!KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap().nodes.iter().any(|n|n.kind==GraphKind::PersonalMemory));
}

#[test]
fn ecosystem_depth_two_shows_real_project_networks_without_inventing_cross_project_edges(){
 let (dir,mut c)=fixture();let p=ProjectService::create(&mut c,"First network",&[],None).unwrap();let q=ProjectService::create(&mut c,"Second network",&[],None).unwrap();let a=AgentService::create(&mut c,"First agent","QA",Some(&p.id),None).unwrap();let b=AgentService::create(&mut c,"Second agent","QA",Some(&q.id),None).unwrap();
 let root=dir.path().join("network");std::fs::create_dir(&root).unwrap();std::fs::write(root.join("real.md"),"network indexed reference").unwrap();let src=WorkspaceService::register(&mut c,&SourceInput{display_name:"Shared network source".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![p.id.clone(),q.id.clone()],capabilities:vec!["workspace.read".into(),"workspace.index".into()]}).unwrap();let database=db::Db::open(&dir.path().join("qa.db")).unwrap();let job=Indexer::start(&mut c,LOCAL_USER,&src.id).unwrap();tokio::runtime::Builder::new_current_thread().build().unwrap().block_on(Indexer::run(database,job.job_id)).unwrap();
 let graph=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&request(None)).unwrap();for id in [format!("agent:{}",a.id),format!("agent:{}",b.id),format!("source:{}",src.id)]{assert!(graph.nodes.iter().any(|n|n.id==id),"Missing real network node {id}");}assert!(graph.nodes.iter().any(|n|n.kind==GraphKind::Document));
 assert!(graph.edges.iter().any(|e|e.from==format!("project:{}",p.id)&&e.to==format!("source:{}",src.id)));assert!(graph.edges.iter().any(|e|e.from==format!("project:{}",q.id)&&e.to==format!("source:{}",src.id)));assert!(!graph.edges.iter().any(|e|e.from==format!("project:{}",p.id)&&e.to==format!("project:{}",q.id)));
 AccessService::set_grant(&mut c,LOCAL_USER,LOCAL_USER,&src.id,Some(&q.id),"workspace.read","DENY").unwrap();let graph=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&request(None)).unwrap();let source=graph.nodes.iter().find(|n|n.id==format!("source:{}",src.id)).unwrap();assert_eq!(source.project_ids,vec![p.id.clone()]);assert!(!graph.edges.iter().any(|e|e.from==format!("project:{}",q.id)&&e.to==source.id));
}

#[test]
fn overview_pages_bounded_project_groups_and_small_budgets_stay_valid(){
 let (_dir,mut c)=fixture();for i in 0..11{let p=ProjectService::create(&mut c,&format!("Network {i}"),&[],None).unwrap();AgentService::create(&mut c,"Member","QA",Some(&p.id),None).unwrap();}
 let first=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&request(None)).unwrap();assert!(first.meta.truncated);let first_ids:Vec<_>=first.nodes.iter().filter(|n|n.kind==GraphKind::Project).map(|n|n.id.clone()).collect();assert_eq!(first_ids.len(),8);let second=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&GraphRequest{cursor:first.meta.next_cursor.clone(),..request(None)}).unwrap();let second_ids:Vec<_>=second.nodes.iter().filter(|n|n.kind==GraphKind::Project).map(|n|n.id.clone()).collect();assert_eq!(second_ids.len(),3);assert!(!second_ids.iter().any(|id|first_ids.contains(id)));assert!(second.meta.next_cursor.is_none());
 for node_limit in [1,2,3,4,7,15,30]{let graph=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&GraphRequest{node_limit,..request(None)}).unwrap();assert!(graph.nodes.len()<=node_limit as usize);assert!(graph.edges.iter().all(|e|graph.nodes.iter().any(|n|n.id==e.from)&&graph.nodes.iter().any(|n|n.id==e.to)));}
}

#[test]
fn historical_evidence_disabled_source_and_failed_query_do_not_leak() {
 use arcadia_lib::services::knowledge::KnowledgeService;
 let (dir,mut c)=fixture();let root=dir.path().join("history");std::fs::create_dir(&root).unwrap();
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"Evidence source".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.read".into()]}).unwrap();
 let doc=uuid::Uuid::new_v4().to_string();let old=uuid::Uuid::new_v4().to_string();let current=uuid::Uuid::new_v4().to_string();let now=chrono::Utc::now().to_rfc3339();
 c.execute("INSERT INTO indexed_documents(id,source_id,relative_path,state,observed_size,created_at,updated_at) VALUES(?1,?2,'decision.md','CURRENT',1,?3,?3)",rusqlite::params![doc,source.id,now]).unwrap();
 for (id,state) in [(&old,"STALE"),(&current,"CURRENT")] {c.execute("INSERT INTO document_revisions(id,document_id,hash,parser_key,parser_version,state,byte_count,observed_at,derived_bytes) VALUES(?1,?2,?3,'text',1,?4,1,?5,1)",rusqlite::params![id,doc,"a".repeat(64),state,now]).unwrap();}
 let m=KnowledgeService::propose(&mut c,LOCAL_USER,"DECISION","Historical fact","USER",&[]).unwrap();
 c.execute("INSERT INTO memory_evidence(id,personal_memory_id,document_id,revision_id,observed_hash,start_offset,end_offset,observed_at,origin) VALUES(?1,?2,?3,?4,?5,0,1,?6,'USER')",rusqlite::params![uuid::Uuid::new_v4().to_string(),m.id,doc,old,"a".repeat(64),now]).unwrap();
 let q=GraphRequest{focus_id:Some("personal:local".into()),..request(None)};
 let graph=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();assert!(graph.edges.iter().any(|e|e.state=="HISTORICAL"));
 WorkspaceService::disable(&mut c,&source.id,source.policy_revision).unwrap();let graph=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();assert!(!graph.nodes.iter().any(|n|matches!(n.kind,GraphKind::Source|GraphKind::Document)));assert!(!graph.edges.iter().any(|e|e.state=="HISTORICAL"));
 c.execute("DROP TABLE personal_notes",[]).unwrap();assert!(KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).is_err());
}

#[test]
fn scale_1000_and_10000_documents_has_bounded_payload_and_valid_fk() {
 let (dir,mut c)=fixture();let root=dir.path().join("scale");std::fs::create_dir(&root).unwrap();
 let source=WorkspaceService::register(&mut c,&SourceInput{display_name:"Scale QA".into(),selected_path:root.to_str().unwrap().into(),project_ids:vec![],capabilities:vec!["workspace.read".into()]}).unwrap();
 let now=chrono::Utc::now().to_rfc3339();let mut results=Vec::new();
 for (start,total) in [(0,1000),(1000,10000)] {
  let tx=c.transaction().unwrap();
  for i in start..total {let doc=uuid::Uuid::new_v4().to_string();let rev=uuid::Uuid::new_v4().to_string();tx.execute("INSERT INTO indexed_documents(id,source_id,relative_path,state,observed_size,created_at,updated_at) VALUES(?1,?2,?3,'CURRENT',1,?4,?4)",rusqlite::params![doc,source.id,format!("file-{i}.md"),now]).unwrap();tx.execute("INSERT INTO document_revisions(id,document_id,hash,parser_key,parser_version,state,byte_count,observed_at,derived_bytes) VALUES(?1,?2,?3,'text',1,'CURRENT',1,?4,1)",rusqlite::params![rev,doc,"a".repeat(64),now]).unwrap();}
  tx.commit().unwrap();let q=GraphRequest{focus_id:Some(format!("source:{}",source.id)),node_limit:500,..request(None)};
  let mut samples=Vec::new();let mut bytes=0;for _ in 0..20{let started=std::time::Instant::now();let g=KnowledgeGraphService::snapshot(&mut c,LOCAL_USER,&q).unwrap();samples.push(started.elapsed().as_secs_f64()*1000.);assert_eq!(g.nodes.len(),500);assert!(g.edges.len()<=1000);assert!(g.meta.truncated);bytes=serde_json::to_vec(&g).unwrap().len();assert!(bytes<512*1024);}
  samples.sort_by(f64::total_cmp);results.push(serde_json::json!({"documents":total,"p50Ms":samples[10],"p95Ms":samples[18],"bytes":bytes,"nodeLimit":500,"edgeLimit":1000}));
 }
 assert_eq!(c.query_row("PRAGMA integrity_check",[],|r|r.get::<_,String>(0)).unwrap(),"ok");assert!(!c.prepare("PRAGMA foreign_key_check").unwrap().exists([]).unwrap());
 let report_dir=std::env::var_os("ARCADIA_QA_OUTPUT").map(std::path::PathBuf::from).unwrap_or_else(||dir.path().to_path_buf());
 std::fs::write(report_dir.join("graph-backend-performance.json"),serde_json::to_vec_pretty(&results).unwrap()).unwrap();
}
