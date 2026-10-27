use arcadia_lib::{
    db,
    ipc::dto::build_bootstrap,
    repositories::{agent, project},
    services::{AgentService, ProjectService},
};
use std::time::{Duration, Instant};

fn report(label: &str, mut values: Vec<Duration>) {
    values.sort();
    let n = values.len();
    let median = values[n / 2].as_secs_f64() * 1000.0;
    let p95 = values[((n * 95).div_ceil(100)).saturating_sub(1)].as_secs_f64() * 1000.0;
    println!("{label}: n={n}, median_ms={median:.3}, p95_ms={p95:.3}");
}

fn main() {
    let dir = tempfile::tempdir().expect("tempdir");
    let mut fresh = Vec::new();
    for i in 0..20 {
        let path = dir.path().join(format!("fresh-{i}.db"));
        let start = Instant::now();
        let db = db::Db::open(&path).expect("fresh open");
        fresh.push(start.elapsed());
        drop(db);
    }
    report("db_open_fresh_migrations_seed", fresh);

    let path = dir.path().join("bench.db");
    let db = db::Db::open(&path).expect("main open");
    drop(db);
    let mut reopen = Vec::new();
    for _ in 0..50 {
        let start = Instant::now();
        let db = db::Db::open(&path).expect("reopen");
        reopen.push(start.elapsed());
        drop(db);
    }
    report("db_open_existing", reopen);

    let mut conn = db::open_connection(&path).expect("connection");
    let mut bootstrap = Vec::new();
    for _ in 0..100 {
        let start = Instant::now();
        let value = build_bootstrap(&mut conn).expect("bootstrap");
        assert!(value.projects.is_empty());
        bootstrap.push(start.elapsed());
    }
    report("bootstrap_empty_query", bootstrap);
    drop(conn);

    let mut conn = db::open_connection(&path).expect("connection");
    let room: String = conn
        .query_row("SELECT id FROM rooms WHERE key='LAB'", [], |r| r.get(0))
        .expect("room");
    let mut last_agent = String::new();
    for i in 0..100 {
        let p = ProjectService::create(
            &mut conn,
            &format!("Fixture {i}"),
            std::slice::from_ref(&room),
            Some(&room),
        )
        .expect("project");
        for j in 0..10 {
            last_agent = AgentService::create(
                &mut conn,
                &format!("Agent {i}-{j}"),
                "QA",
                Some(&p.id),
                Some(&room),
            )
            .expect("agent")
            .id;
        }
    }
    let mut values = Vec::new();
    for _ in 0..100 {
        let start = Instant::now();
        let b = build_bootstrap(&mut conn).expect("bootstrap");
        assert_eq!((b.projects.len(), b.agents.len()), (100, 1000));
        values.push(start.elapsed());
    }
    report("bootstrap_large_query", values);
    let mut values = Vec::new();
    for _ in 0..100 {
        let start = Instant::now();
        assert_eq!(project::list_records(&conn, false).unwrap().len(), 100);
        values.push(start.elapsed());
    }
    report("project_list_large", values);
    let mut values = Vec::new();
    for _ in 0..100 {
        let start = Instant::now();
        assert!(agent::get_record(&conn, &last_agent).unwrap().is_some());
        values.push(start.elapsed());
    }
    report("agent_detail_large", values);
    let mut values = Vec::new();
    for _ in 0..30 {
        let start = Instant::now();
        AgentService::save_bay(
            &mut conn,
            &last_agent,
            "Saved QA",
            "#112233",
            "#35baff",
            "#28c8ff",
            "SATIN",
            "DEFAULT",
            "CANONICAL",
            "SENSOR",
        )
        .expect("save");
        values.push(start.elapsed());
    }
    report("save_agent_bay_large", values);
    let broken: Option<String> = conn
        .query_row("PRAGMA foreign_key_check", [], |r| r.get(0))
        .ok();
    assert!(broken.is_none());
    println!("fixture: projects=100, agents=1000, foreign_key_check=empty, synchronous=FULL");
}
