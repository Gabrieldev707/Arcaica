use arcadia_lib::{
    db,
    repositories::passive::{self, PassiveKind},
    services::ProjectService,
};
use rusqlite::params;

#[test]
fn passive_history_is_scoped_paginated_and_fk_checked() {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = db::open_connection(&dir.path().join("passive.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    let project = ProjectService::create(&mut conn, "Passive QA", &[], None).unwrap();
    let p = &project.id;
    let now = "2026-10-12T00:00:00Z";
    conn.execute("INSERT INTO conversations(id,project_id,provider,created_at,updated_at) VALUES ('c1',?1,'LOCAL',?2,?2)", params![p,now]).unwrap();
    conn.execute("INSERT INTO messages(id,conversation_id,role,content,created_at) VALUES ('m1','c1','USER','test',?1)", [now]).unwrap();
    conn.execute("INSERT INTO artifacts(id,project_id,name,kind,uri,created_at,updated_at) VALUES ('a1',?1,'artifact','LOCAL','local:test',?2,?2)", params![p,now]).unwrap();
    conn.execute("INSERT INTO findings(id,project_id,title,status,created_at,updated_at) VALUES ('f1',?1,'finding','OPEN',?2,?2)", params![p,now]).unwrap();
    conn.execute("INSERT INTO goals(id,project_id,title,status,created_at,updated_at) VALUES ('g1',?1,'goal','ACTIVE',?2,?2)", params![p,now]).unwrap();
    conn.execute("INSERT INTO missions(id,project_id,goal_id,title,status,created_at,updated_at) VALUES ('mi1',?1,'g1','mission','PLANNED',?2,?2)", params![p,now]).unwrap();
    conn.execute("INSERT INTO tasks(id,mission_id,title,status,order_index,created_at,updated_at) VALUES ('t1','mi1','task','PENDING',0,?1,?1)", [now]).unwrap();
    conn.execute(
        "INSERT INTO usage_records(id,provider,project_id,recorded_at) VALUES ('u1','LOCAL',?1,?2)",
        params![p, now],
    )
    .unwrap();
    for kind in [
        PassiveKind::Conversation,
        PassiveKind::Artifact,
        PassiveKind::Finding,
        PassiveKind::Goal,
        PassiveKind::Mission,
        PassiveKind::Usage,
    ] {
        assert_eq!(passive::list(&conn, kind, p, 1, 0).unwrap().len(), 1);
        assert!(passive::list(&conn, kind, p, 1, 1).unwrap().is_empty());
        assert!(passive::list(&conn, kind, "another-project", 1, 0)
            .unwrap()
            .is_empty());
    }
    assert_eq!(
        passive::list(&conn, PassiveKind::Message, "c1", 1, 0).unwrap()[0].id,
        "m1"
    );
    assert_eq!(
        passive::list(&conn, PassiveKind::Task, "mi1", 1, 0).unwrap()[0].id,
        "t1"
    );
    assert!(passive::list(&conn, PassiveKind::Task, "mi1", 101, 0).is_err());
    assert!(conn.execute("INSERT INTO messages(id,conversation_id,role,content,created_at) VALUES ('bad','missing','USER','x',?1)",[now]).is_err());
    let violations: Vec<String> = conn
        .prepare("PRAGMA foreign_key_check")
        .unwrap()
        .query_map([], |r| r.get(0))
        .unwrap()
        .map(Result::unwrap)
        .collect();
    assert!(violations.is_empty());
}
