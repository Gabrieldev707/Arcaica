use arcadia_lib::{db,domain::{access::LOCAL_USER,workspace::{SourceInput,KnowledgeQuery}},services::{workspace::WorkspaceService,indexer::Indexer,knowledge_search::KnowledgeSearch}};
use std::time::Instant;

#[test]
#[ignore = "explicit local 1k/10k benchmark"]
fn bounded_local_index_and_search_benchmark() {
 let dir=tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();let root=dir.path().join("files");std::fs::create_dir(&root).unwrap();let path=dir.path().join("qa.db");
 let database=db::Db::open(&path).unwrap();let rt=tokio::runtime::Builder::new_current_thread().enable_time().build().unwrap();
 let mut reports=Vec::new();
 rt.block_on(async {
  let selected=root.to_str().unwrap().to_owned();let source=database.run_service(move|c|WorkspaceService::register(c,&SourceInput{display_name:"Benchmark sintético".into(),selected_path:selected,project_ids:vec![],capabilities:vec!["workspace.index".into(),"workspace.read".into()]})).await.unwrap();
  let mut created=0;
  for size in [1000,10000] {
   for i in created..size {std::fs::write(root.join(format!("document-{i:05}.md")),format!("# Projeto {i}\nDecisão registrada: SQLite local. Termo-grupo-{}\nReferência sintética para medir busca sem executar conteúdo.\n",i%100)).unwrap();}created=size;
   let s=source.id.clone();let job=database.run_service(move|c|Indexer::start(c,LOCAL_USER,&s)).await.unwrap();let started=Instant::now();Indexer::run(database.clone(),job.job_id.clone()).await.unwrap();let index_ms=started.elapsed().as_secs_f64()*1000.0;
   let c=db::open_connection(&path).unwrap();assert_eq!(Indexer::job(&c,&job.job_id).unwrap().state,"COMPLETE");
   let mut samples=Vec::new();for i in 0..60 {let now=Instant::now();let hits=KnowledgeSearch::search(&c,LOCAL_USER,&KnowledgeQuery{text:format!("Termo-grupo-{}",i%100),source_ids:vec![],project_ids:vec![],limit:20}).unwrap();assert!(!hits.is_empty());samples.push(now.elapsed().as_secs_f64()*1000.0);}
   samples.sort_by(f64::total_cmp);let bytes:i64=c.query_row("SELECT sum(derived_bytes) FROM document_revisions",[],|r|r.get(0)).unwrap();let sql=format!("EXPLAIN QUERY PLAN {}",arcadia_lib::repositories::knowledge_search::SEARCH_SQL);let mut plan_stmt=c.prepare(&sql).unwrap();let allowed=serde_json::json!([[source.id,null]]).to_string();let plan:Vec<String>=plan_stmt.query_map(rusqlite::params!["Termo-grupo-50",allowed,20],|r|r.get(3)).unwrap().collect::<Result<_,_>>().unwrap();
   reports.push(serde_json::json!({"documents":size,"indexMs":index_ms,"searchP50Ms":samples[30],"searchP95Ms":samples[57],"derivedBytes":bytes,"databaseBytes":std::fs::metadata(&path).unwrap().len(),"queryPlan":plan,"samples":60,"dataset":"synthetic UTF-8 text","foreignKeyCheckEmpty":c.prepare("PRAGMA foreign_key_check").unwrap().query([]).unwrap().next().unwrap().is_none()}));
  }
 });
 println!("MEMORY_PERFORMANCE={}",serde_json::to_string(&reports).unwrap());
}
