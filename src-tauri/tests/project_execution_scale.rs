//! Reproducible SQL scale check, using the real repository read paths and production migrations.
use arcadia_lib::{
    db,
    domain::access::LOCAL_USER,
    repositories::{project_connection, project_execution as repo},
    services::{project_execution::ProjectExecutionService as Service, ProjectService},
};
use rusqlite::{params, Connection};
use std::time::Instant;
fn measure(c: &Connection, project: &str) -> Vec<f64> {
    (0..30)
        .map(|_| {
            let start = Instant::now();
            let page = Service::snapshot(c, LOCAL_USER, project, None).unwrap();
            assert_eq!(page.open_runs.len(), 1);
            assert_eq!(page.history.len(), 20);
            assert_eq!(
                project_connection::command_counts(c, project).unwrap(),
                (1, 0)
            );
            start.elapsed().as_secs_f64() * 1000.
        })
        .collect()
}
fn p95(mut values: Vec<f64>) -> f64 {
    values.sort_by(f64::total_cmp);
    values[(values.len() * 95 / 100).min(values.len() - 1)]
}
#[test]
fn fifty_thousand_results_keep_queue_and_deep_history_indexed() {
    let dir = tempfile::tempdir().unwrap();
    let mut c = db::open_connection(&dir.path().join("scale.db")).unwrap();
    db::migrate_to(&mut c, 23).unwrap();
    db::seed_rooms(&mut c).unwrap();
    let p = ProjectService::create(&mut c, "Scale QA", &[], None).unwrap();
    let tx = c.transaction().unwrap();
    {
        let mut stmt=tx.prepare("INSERT INTO project_command_runs(id,project_id,command_key,command_line,dir_path,manifest_hash,requested_by,status,timeout_secs,created_at) VALUES(?1,?2,'check','echo qa','fixture','hash','USER',?3,60,?4)").unwrap();
        for n in 0..50000 {
            stmt.execute(params![
                format!("00000000-0000-4000-8000-{n:012x}"),
                p.id,
                if n == 0 {
                    "PENDING_APPROVAL"
                } else {
                    "SUCCEEDED"
                },
                format!("2026-01-01T00:00:00.{n:06}Z")
            ])
            .unwrap();
        }
    }
    tx.commit().unwrap();
    let before = p95(measure(&c, &p.id));
    db::migrate_to(&mut c, db::LATEST_VERSION).unwrap();
    let after = p95(measure(&c, &p.id));
    let cursor = arcadia_lib::domain::project_execution::RunCursor {
        created_at: "2026-01-01T00:00:00.000100Z".into(),
        id: "00000000-0000-4000-8000-000000000064".into(),
    };
    let start = Instant::now();
    let page = Service::snapshot(&c, LOCAL_USER, &p.id, Some(&cursor)).unwrap();
    let deep_ms = start.elapsed().as_secs_f64() * 1000.;
    assert_eq!(page.history.len(), 20);
    assert_eq!(page.open_runs.len(), 1);
    let mut stmt = c
        .prepare(&format!("EXPLAIN QUERY PLAN {}", repo::HISTORY_NEXT_SQL))
        .unwrap();
    let plan: Vec<String> = stmt
        .query_map(params![p.id, cursor.created_at, cursor.id], |r| r.get(3))
        .unwrap()
        .map(Result::unwrap)
        .collect();
    assert!(
        plan.iter()
            .any(|line| line.contains("idx_project_runs_history")),
        "{plan:?}"
    );
    assert!(
        !plan.iter().any(|line| line.contains("TEMP B-TREE")),
        "{plan:?}"
    );
    let report = serde_json::json!({"rows":50000,"samples":30,"beforeP95Ms":before,"afterP95Ms":after,"deepPageMs":deep_ms,"queryPlan":plan,"queueVisible":true,"foreignKeyErrors":c.query_row("SELECT count(*) FROM pragma_foreign_key_check",[],|r|r.get::<_,i64>(0)).unwrap()});
    println!("SCALE_RESULT {report}");
    if let Some(path) = std::env::var_os("ARCADIA_SCALE_REPORT") {
        std::fs::write(path, serde_json::to_vec_pretty(&report).unwrap()).unwrap();
    }
}
