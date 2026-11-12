use arcadia_lib::db;
use arcadia_lib::services::{ProjectManifestService, ProjectService};
use std::{fs, net::TcpListener, path::Path};

fn write(dir: &Path, body: &str) {
    fs::create_dir_all(dir.join(".arcadia")).unwrap();
    fs::write(dir.join(".arcadia").join("project.json"), body).unwrap();
}
fn manifest(id: &str, name: &str, room: &str, health: &str) -> String {
    format!(r#"{{"schema":"arcadia.project.v1","id":"{id}","name":"{name}","room":"{room}","kind":"security-research","commands":{{"validate":"python -B scripts/validate.py"}}{health}}}"#)
}
fn open(dir: &Path) -> rusqlite::Connection {
    let mut conn = db::open_connection(&dir.join("arcadia.db")).unwrap();
    db::migrate_to(&mut conn, db::LATEST_VERSION).unwrap();
    db::seed_rooms(&mut conn).unwrap();
    conn
}
fn room_key(conn: &rusqlite::Connection, project_id: &str) -> String {
    conn.query_row("SELECT r.key FROM projects p JOIN rooms r ON r.id=p.default_room_id WHERE p.id=?1", [project_id], |r| r.get(0)).unwrap()
}

#[test]
fn flow_1_discovers_a_valid_contract_and_imports_it_into_its_room() {
    let root = tempfile::tempdir().unwrap();
    let repo = root.path().join("Sentinela");
    write(&repo, &manifest("sentinela", "Sentinela", "LAB", ""));
    fs::create_dir_all(root.path().join("SemContrato")).unwrap();
    fs::create_dir_all(root.path().join("node_modules")).unwrap();
    let mut conn = open(root.path());

    let found = ProjectManifestService::discover(&conn, root.path().to_str().unwrap()).unwrap();
    assert_eq!(found.len(), 2, "node_modules is skipped, the root without a contract is not listed");
    let ready = found.iter().find(|f| f.folder == "Sentinela").unwrap();
    assert_eq!(ready.status, "READY");
    assert_eq!(found.iter().find(|f| f.folder == "SemContrato").unwrap().status, "NONE");

    let project = ProjectManifestService::import(&mut conn, &ready.dir_path).unwrap();
    assert_eq!(project.name, "Sentinela");
    assert_eq!(room_key(&conn, &project.id), "LAB");
    let again = ProjectManifestService::discover(&conn, root.path().to_str().unwrap()).unwrap();
    assert_eq!(again.iter().find(|f| f.folder == "Sentinela").unwrap().status, "LINKED");
    assert_eq!(conn.query_row("SELECT count(*) FROM pragma_foreign_key_check", [], |r| r.get::<_, i64>(0)).unwrap(), 0);
}

#[test]
fn flow_2_rejects_invalid_contracts_with_a_readable_reason() {
    let root = tempfile::tempdir().unwrap();
    write(&root.path().join("SalaErrada"), &manifest("x", "X", "COZINHA", ""));
    write(&root.path().join("JsonQuebrado"), "{ nope");
    write(&root.path().join("UrlExterna"), &manifest("ext", "Ext", "LAB", r#","health":{"url":"https://evil.example/ping"}"#));
    write(&root.path().join("IdRuim"), &manifest("Id Com Espaço", "Y", "LAB", ""));
    let mut conn = open(root.path());
    let found = ProjectManifestService::discover(&conn, root.path().to_str().unwrap()).unwrap();
    assert_eq!(found.len(), 4);
    for f in &found {
        assert_eq!(f.status, "INVALID", "{} should be invalid", f.folder);
        assert!(f.error.as_ref().is_some_and(|e| !e.is_empty()));
        assert!(ProjectManifestService::import(&mut conn, &f.dir_path).is_err());
    }
    assert_eq!(conn.query_row("SELECT count(*) FROM project_manifests", [], |r| r.get::<_, i64>(0)).unwrap(), 0);
    assert!(ProjectManifestService::discover(&conn, root.path().join("nao-existe").to_str().unwrap()).is_err());
}

#[test]
fn flow_3_reimport_moves_room_and_health_reports_alive_or_offline() {
    let root = tempfile::tempdir().unwrap();
    let repo = root.path().join("Lens");
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = listener.local_addr().unwrap().port();
    write(&repo, &manifest("lens", "Lens", "ACADEMY", &format!(r#","health":{{"port":{port}}}"#)));
    let mut conn = open(root.path());
    let first = ProjectManifestService::import(&mut conn, repo.to_str().unwrap()).unwrap();
    assert_eq!(room_key(&conn, &first.id), "ACADEMY");

    let health = check_health(root.path());
    assert_eq!(health[0].health_status, "ONLINE", "{:?}", health[0].health_detail);
    drop(listener);
    let health = check_health(root.path());
    assert_eq!(health[0].health_status, "OFFLINE");

    // the repository moves to another room and gets renamed: same project, updated
    fs::remove_file(repo.join(".arcadia").join("project.json")).unwrap();
    write(&repo, &manifest("lens", "Lens Estudos", "STUDIO", ""));
    let second = ProjectManifestService::import(&mut conn, repo.to_str().unwrap()).unwrap();
    assert_eq!(second.id, first.id);
    assert_eq!(second.name, "Lens Estudos");
    assert_eq!(room_key(&conn, &second.id), "STUDIO");
    assert_eq!(check_health(root.path())[0].health_status, "UNKNOWN");

    // the folder disappears: MISSING
    fs::remove_dir_all(&repo).unwrap();
    assert_eq!(check_health(root.path())[0].health_status, "MISSING");

    // another folder cannot steal the same manifest id while the first is linked elsewhere
    let clone = root.path().join("LensCopia");
    write(&clone, &manifest("other-id", "Outro", "LAB", ""));
    let other = ProjectManifestService::import(&mut conn, clone.to_str().unwrap()).unwrap();
    assert_ne!(other.id, first.id);
    assert_eq!(ProjectService::get(&conn, &first.id).unwrap().name, "Lens Estudos");
}

#[test]
fn create_manifest_writes_a_starter_contract_and_never_overwrites() {
    let root = tempfile::tempdir().unwrap();
    let repo = root.path().join("Novo");
    fs::create_dir_all(&repo).unwrap();
    let m: arcadia_lib::services::ProjectManifest = serde_json::from_str(&manifest("novo", "Novo", "WORKSHOP", "")).unwrap();
    let written = ProjectManifestService::create_manifest(repo.to_str().unwrap(), &m).unwrap();
    assert!(written.ends_with("project.json"));
    assert!(ProjectManifestService::create_manifest(repo.to_str().unwrap(), &m).is_err());
    let conn = open(root.path());
    let found = ProjectManifestService::discover(&conn, root.path().to_str().unwrap()).unwrap();
    assert_eq!(found[0].status, "READY");
}

#[test]
fn an_archived_project_releases_its_contract_for_a_fresh_import() {
    let root = tempfile::tempdir().unwrap();
    let repo = root.path().join("Sentinela");
    write(&repo, &manifest("sentinela", "Sentinela", "LAB", ""));
    let mut conn = open(root.path());
    let first = ProjectManifestService::import(&mut conn, repo.to_str().unwrap()).unwrap();
    ProjectService::set_status(&mut conn, &first.id, "ARCHIVED").unwrap();
    let second = ProjectManifestService::import(&mut conn, repo.to_str().unwrap()).unwrap();
    assert_ne!(second.id, first.id);
    assert_eq!(ProjectManifestService::list(&conn).unwrap().len(), 1);
}

fn check_health(root:&Path)->Vec<arcadia_lib::services::ProjectSource>{
 let db=arcadia_lib::db::Db::open(&root.join("arcadia.db")).unwrap();
 tokio::runtime::Builder::new_current_thread().enable_all().build().unwrap().block_on(arcadia_lib::services::project_health::ProjectHealthService::default().check(db)).unwrap()
}

#[test]
fn url_health_initializes_tls_without_another_integration() {
    use std::io::{Read, Write};
    let root = tempfile::tempdir().unwrap();
    let repo = root.path().join("HttpHealth");
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    listener.set_nonblocking(true).unwrap();
    let port = listener.local_addr().unwrap().port();
    let server = std::thread::spawn(move || {
        let until = std::time::Instant::now() + std::time::Duration::from_secs(5);
        loop {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    stream.set_read_timeout(Some(std::time::Duration::from_secs(2))).unwrap();
                    let mut buf = [0; 2048];
                    stream.read(&mut buf).unwrap();
                    stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok").unwrap();
                    return;
                }
                Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    assert!(std::time::Instant::now() < until, "HTTP probe never connected");
                    std::thread::sleep(std::time::Duration::from_millis(10));
                }
                Err(e) => panic!("{e}"),
            }
        }
    });
    write(&repo, &manifest("http-health", "HTTP health", "LAB", &format!(r#","health":{{"url":"http://127.0.0.1:{port}/health"}}"#)));
    let mut c = open(root.path());
    ProjectManifestService::import(&mut c, repo.to_str().unwrap()).unwrap();
    assert_eq!(check_health(root.path())[0].health_status, "ONLINE");
    server.join().unwrap();
}
