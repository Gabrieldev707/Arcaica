use arcadia_lib::{
    db::Db,
    services::{project_health::ProjectHealthService, ProjectManifestService},
};
use std::sync::{
    atomic::{AtomicUsize, Ordering},
    mpsc, Arc, Mutex,
};
fn setup(count: usize) -> (tempfile::TempDir, Db) {
    let dir = tempfile::tempdir_in(env!("CARGO_MANIFEST_DIR")).unwrap();
    let db = Db::open(&dir.path().join("qa.db")).unwrap();
    for n in 0..count {
        let repo = dir.path().join(format!("repo{n}"));
        std::fs::create_dir_all(repo.join(".arcadia")).unwrap();
        std::fs::write(repo.join(".arcadia/project.json"),format!(r#"{{"schema":"arcadia.project.v1","id":"health-{n}","name":"Health {n}","room":"WORKSHOP"}}"#)).unwrap();
        db.with_conn(|c| ProjectManifestService::import(c, repo.to_str().unwrap()))
            .unwrap();
    }
    (dir, db)
}
fn runtime() -> tokio::runtime::Runtime {
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .unwrap()
}
#[test]
fn slow_probe_does_not_hold_db_and_cancellation_keeps_single_flight() {
    let (_dir, db) = setup(1);
    runtime().block_on(async {
        let service = ProjectHealthService::default();
        let (start_tx, start_rx) = mpsc::channel();
        let (release_tx, release_rx) = mpsc::channel();
        let release = Arc::new(Mutex::new(release_rx));
        let task = {
            let (service, db) = (service.clone(), db.clone());
            tokio::spawn(async move {
                service
                    .check_with(db, move |_| {
                        start_tx.send(()).unwrap();
                        release.lock().unwrap().recv().unwrap();
                        ("ONLINE", "fixture".into())
                    })
                    .await
            })
        };
        tokio::task::spawn_blocking(move || {
            start_rx
                .recv_timeout(std::time::Duration::from_secs(5))
                .unwrap()
        })
        .await
        .unwrap();
        tokio::time::timeout(
            std::time::Duration::from_secs(2),
            db.run_service(|c| ProjectManifestService::list(c)),
        )
        .await
        .expect("database was held during probe")
        .unwrap();
        task.abort();
        let duplicate = service
            .check_with(db.clone(), |_| panic!("duplicate probe"))
            .await
            .unwrap();
        assert!(duplicate[0].health_checked_at.is_none());
        release_tx.send(()).unwrap();
        let calls = Arc::new(AtomicUsize::new(0));
        let mut completed = false;
        for _ in 0..200 {
            let calls = calls.clone();
            let rows = service
                .check_with(db.clone(), move |_| {
                    calls.fetch_add(1, Ordering::SeqCst);
                    ("ONLINE", "fresh".into())
                })
                .await
                .unwrap();
            if rows[0].health_checked_at.is_some() {
                completed = true;
                break;
            }
            tokio::time::sleep(std::time::Duration::from_millis(25)).await;
        }
        assert!(completed);
        assert_eq!(calls.load(Ordering::SeqCst), 1);
    });
}
#[test]
fn reimport_during_probe_prevents_stale_result_from_overwriting_contract() {
    let (dir, db) = setup(1);
    runtime().block_on(async{
 let service=ProjectHealthService::default();let(start_tx,start_rx)=mpsc::channel();let(tx,rx)=mpsc::channel();let rx=Arc::new(Mutex::new(rx));let task={let db=db.clone();tokio::spawn(async move{service.check_with(db,move|_|{start_tx.send(()).unwrap();rx.lock().unwrap().recv().unwrap();("ONLINE","old".into())}).await})};
 tokio::task::spawn_blocking(move||start_rx.recv_timeout(std::time::Duration::from_secs(5)).unwrap()).await.unwrap();let repo=dir.path().join("repo0");std::fs::write(repo.join(".arcadia/project.json"),r#"{"schema":"arcadia.project.v1","id":"health-0","name":"Updated health","room":"LAB"}"#).unwrap();
 db.run_service(move|c|ProjectManifestService::import(c,repo.to_str().unwrap())).await.unwrap();tx.send(()).unwrap();let rows=task.await.unwrap().unwrap();assert_eq!(rows[0].manifest.name,"Updated health");assert_eq!(rows[0].health_status,"UNKNOWN");assert!(rows[0].health_checked_at.is_none());
});
}
#[test]
fn worker_pool_is_bounded_and_all_observations_are_saved() {
    let (_d, db) = setup(7);
    runtime().block_on(async {
        let gate = Arc::new((Mutex::new(false), std::sync::Condvar::new()));
        let (tx, rx) = mpsc::channel();
        let calls = Arc::new(AtomicUsize::new(0));
        let task = {
            let (gate, calls) = (gate.clone(), calls.clone());
            tokio::spawn(async move {
                ProjectHealthService::default()
                    .check_with(db, move |_| {
                        calls.fetch_add(1, Ordering::SeqCst);
                        tx.send(()).unwrap();
                        let (lock, wake) = &*gate;
                        let mut ready = lock.lock().unwrap();
                        while !*ready {
                            ready = wake.wait(ready).unwrap();
                        }
                        ("ONLINE", "bounded".into())
                    })
                    .await
            })
        };
        let _rx = tokio::task::spawn_blocking(move || {
            for _ in 0..4 {
                rx.recv_timeout(std::time::Duration::from_secs(5)).unwrap();
            }
            rx
        })
        .await
        .unwrap();
        assert_eq!(calls.load(Ordering::SeqCst), 4);
        *gate.0.lock().unwrap() = true;
        gate.1.notify_all();
        let rows = task.await.unwrap().unwrap();
        assert_eq!(rows.len(), 7);
        assert!(rows
            .iter()
            .all(|r| r.health_status == "ONLINE" && r.health_checked_at.is_some()));
    });
}
#[test]
fn failed_probe_releases_the_flight_for_a_retry() {
    let (_d, db) = setup(1);
    runtime().block_on(async {
        let s = ProjectHealthService::default();
        assert!(s
            .check_with(db.clone(), |_| panic!("probe failure fixture"))
            .await
            .is_err());
        assert_eq!(
            s.check_with(db, |_| ("ONLINE", "retry".into()))
                .await
                .unwrap()[0]
                .health_status,
            "ONLINE"
        );
    });
}

#[test]
fn persistence_failure_releases_flight_and_preserves_previous_observation() {
    let (_d, db) = setup(1);
    runtime().block_on(async{let service=ProjectHealthService::default();db.run_service(|c|{c.execute_batch("CREATE TRIGGER reject_health BEFORE UPDATE ON project_manifests WHEN NEW.health_checked_at IS NOT NULL BEGIN SELECT RAISE(ABORT,'fixture'); END")?;Ok(())}).await.unwrap();assert!(service.check_with(db.clone(),|_|("ONLINE","failed write".into())).await.is_err());db.run_service(|c|{assert!(ProjectManifestService::list(c)?[0].health_checked_at.is_none());c.execute_batch("DROP TRIGGER reject_health")?;Ok(())}).await.unwrap();assert_eq!(service.check_with(db,|_|("ONLINE","retry write".into())).await.unwrap()[0].health_status,"ONLINE");});
}
