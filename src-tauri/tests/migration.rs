use std::path::Path;

use arcadia_lib::db::{migrate_to, open_connection, seed_rooms, Db, LATEST_VERSION};
use rusqlite::{params, Connection};

fn version(conn: &Connection) -> i64 {
    conn.query_row("SELECT max(version) FROM _schema_migrations", [], |r| {
        r.get(0)
    })
    .unwrap()
}

fn foreign_keys_valid(conn: &Connection) {
    let mut stmt = conn.prepare("PRAGMA foreign_key_check").unwrap();
    assert_eq!(stmt.query([]).unwrap().next().unwrap().is_none(), true);
}

#[test]
fn every_migration_is_independently_valid_and_reopens() {
    for target in 1..=LATEST_VERSION {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("arcadia.db");
        let mut conn = open_connection(&path).unwrap();
        migrate_to(&mut conn, target).unwrap();
        assert_eq!(version(&conn), target);
        foreign_keys_valid(&conn);
        drop(conn);
        let mut reopened = open_connection(&path).unwrap();
        migrate_to(&mut reopened, target).unwrap();
        assert_eq!(version(&reopened), target);
        foreign_keys_valid(&reopened);
    }
}

#[test]
fn final_seed_is_idempotent_without_fake_projects_or_agents() {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = open_connection(&dir.path().join("arcadia.db")).unwrap();
    migrate_to(&mut conn, LATEST_VERSION).unwrap();
    seed_rooms(&mut conn).unwrap();
    seed_rooms(&mut conn).unwrap();
    let rooms: i64 = conn
        .query_row("SELECT count(*) FROM rooms", [], |r| r.get(0))
        .unwrap();
    let projects: i64 = conn
        .query_row("SELECT count(*) FROM projects", [], |r| r.get(0))
        .unwrap();
    let agents: i64 = conn
        .query_row("SELECT count(*) FROM agents", [], |r| r.get(0))
        .unwrap();
    assert_eq!((rooms, projects, agents), (5, 0, 0));
    let pragmas: (i64, String, i64) = (
        conn.query_row("PRAGMA foreign_keys", [], |r| r.get(0))
            .unwrap(),
        conn.query_row("PRAGMA journal_mode", [], |r| r.get(0))
            .unwrap(),
        conn.query_row("PRAGMA synchronous", [], |r| r.get(0))
            .unwrap(),
    );
    assert_eq!(pragmas, (1, "wal".into(), 2));
    foreign_keys_valid(&conn);
}

#[test]
fn unknown_version_and_checksum_fail_closed() {
    for tamper in ["version", "checksum"] {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("arcadia.db");
        let mut conn = open_connection(&path).unwrap();
        migrate_to(&mut conn, LATEST_VERSION).unwrap();
        if tamper == "version" {
            conn.execute(
                "UPDATE _schema_migrations SET version=999 WHERE version=3",
                [],
            )
            .unwrap();
        } else {
            conn.execute(
                "UPDATE _schema_migrations SET checksum=?1 WHERE version=1",
                params!["bad"],
            )
            .unwrap();
        }
        drop(conn);
        let mut reopened = open_connection(Path::new(&path)).unwrap();
        assert!(migrate_to(&mut reopened, LATEST_VERSION).is_err());
    }
}

#[test]
fn db_open_and_worker_reopen_preserve_seed() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("local-data/arcadia.db");
    let runtime = tokio::runtime::Builder::new_current_thread()
        .build()
        .unwrap();
    let first = Db::open(&path).unwrap();
    let count =
        runtime
            .block_on(first.run(|conn| {
                conn.query_row("SELECT count(*) FROM rooms", [], |r| r.get::<_, i64>(0))
            }))
            .unwrap();
    assert_eq!(count, 5);
    drop(first);
    let second = Db::open(&path).unwrap();
    let counts = runtime
        .block_on(second.run(|conn| {
            conn.query_row(
                "SELECT (SELECT count(*) FROM projects),(SELECT count(*) FROM agents)",
                [],
                |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)),
            )
        }))
        .unwrap();
    assert_eq!(counts, (0, 0));
}

#[test]
fn foreign_key_constraint_rejects_orphan_without_committing() {
    let dir = tempfile::tempdir().unwrap();
    let mut conn = open_connection(&dir.path().join("arcadia.db")).unwrap();
    migrate_to(&mut conn, LATEST_VERSION).unwrap();
    assert!(conn.execute("INSERT INTO project_rooms(project_id,room_id,created_at) VALUES ('missing','missing','2026')", []).is_err());
    let count: i64 = conn
        .query_row("SELECT count(*) FROM project_rooms", [], |r| r.get(0))
        .unwrap();
    assert_eq!(count, 0);
    foreign_keys_valid(&conn);
}

#[test]
fn database_open_fails_closed_when_path_is_a_directory() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("arcadia.db");
    std::fs::create_dir(&path).unwrap();
    assert!(Db::open(&path).is_err());
}

#[test]
fn migrations_do_not_advance_on_read_only_or_busy_database() {
    use rusqlite::{OpenFlags, TransactionBehavior};
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("arcadia.db");
    let mut writer = open_connection(&path).unwrap();
    migrate_to(&mut writer, 1).unwrap();
    let mut readonly =
        Connection::open_with_flags(&path, OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
    assert!(migrate_to(&mut readonly, 2).is_err());
    assert_eq!(version(&writer), 1);
    drop(readonly);
    let lock = writer
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .unwrap();
    let mut competitor = open_connection(&path).unwrap();
    competitor
        .busy_timeout(std::time::Duration::from_millis(50))
        .unwrap();
    assert!(migrate_to(&mut competitor, 2).is_err());
    drop(lock);
    assert_eq!(version(&writer), 1);
    foreign_keys_valid(&writer);
}

#[test]
fn memory_migrations_roll_back_partial_ddl_and_snapshot_restores() {
 for (version,collision,first) in [(15,"subject_rules","access_subjects"),(16,"project_sources","workspace_sources"),(17,"memory_annotations","personal_memories"),(18,"discovered_projects","workspace_monitors")] {
  let dir=tempfile::tempdir().unwrap();let path=dir.path().join("qa.db");let mut c=open_connection(&path).unwrap();migrate_to(&mut c,version-1).unwrap();
  let snapshot=dir.path().join("snapshot.db");c.execute("VACUUM INTO ?1",[snapshot.to_str().unwrap()]).unwrap();
  c.execute(&format!("CREATE TABLE {collision}(id TEXT)"),[]).unwrap();
  assert!(migrate_to(&mut c,version).is_err());
  assert_eq!(c.query_row("SELECT count(*) FROM sqlite_master WHERE type='table' AND name=?1",[first],|r|r.get::<_,i64>(0)).unwrap(),0);
  assert_eq!(c.query_row("SELECT max(version) FROM _schema_migrations",[],|r|r.get::<_,i64>(0)).unwrap(),version-1);
  let mut restored=open_connection(&snapshot).unwrap();migrate_to(&mut restored,version).unwrap();foreign_keys_valid(&restored);
  assert_eq!(restored.query_row("PRAGMA integrity_check",[],|r|r.get::<_,String>(0)).unwrap(),"ok");
 }
}

#[test]
fn coverage_query_indexes_roll_back_as_a_unit(){
 let dir=tempfile::tempdir().unwrap();let mut c=open_connection(&dir.path().join("qa.db")).unwrap();migrate_to(&mut c,18).unwrap();c.execute_batch("CREATE INDEX indexed_documents_source_state ON indexed_documents(source_id)").unwrap();assert!(migrate_to(&mut c,19).is_err());assert_eq!(version(&c),18);assert_eq!(c.query_row("SELECT count(*) FROM sqlite_master WHERE type='index' AND name='index_jobs_source_latest'",[],|r|r.get::<_,i64>(0)).unwrap(),0);c.execute_batch("DROP INDEX indexed_documents_source_state").unwrap();migrate_to(&mut c,19).unwrap();foreign_keys_valid(&c);
}
