use arcadia_lib::{
    db,
    services::{AgentService, ProjectService, SearchService},
};
use std::time::Instant;

fn main() {
    let dir = tempfile::tempdir().expect("isolated QA directory");
    let mut conn = db::open_connection(&dir.path().join("search.db")).expect("open");
    db::migrate_to(&mut conn, db::LATEST_VERSION).expect("migrate");
    db::seed_rooms(&mut conn).expect("rooms");
    for i in 0..50 {
        let project =
            ProjectService::create(&mut conn, &format!("Search project {i:03}"), &[], None)
                .expect("project");
        for j in 0..4 {
            AgentService::create(
                &mut conn,
                &format!("Atlas {i:03}-{j}"),
                "QA",
                Some(&project.id),
                None,
            )
            .expect("agent");
        }
    }
    let mut durations = Vec::new();
    for _ in 0..250 {
        let start = Instant::now();
        let hits = SearchService::run(&conn, "Atlas 04", 30).expect("search");
        assert!(!hits.is_empty());
        durations.push(start.elapsed().as_secs_f64() * 1000.0);
    }
    durations.sort_by(|a, b| a.total_cmp(b));
    let p50 = durations[durations.len() / 2];
    let p95 = durations[(durations.len() * 95).div_ceil(100) - 1];
    println!("{{\"dataset\":{{\"projects\":50,\"agents\":200}},\"samples\":250,\"p50Ms\":{p50:.4},\"p95Ms\":{p95:.4}}}");
}
