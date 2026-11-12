use arcadia_lib::db::Db;
use arcadia_lib::domain::AppError;
use arcadia_lib::services::{ProjectCommandRunner, ProjectCommandService, ProjectManifestService};
use std::{fs, path::Path, sync::Arc, time::{Duration, Instant}};

fn contract(dir: &Path, commands: &str) {
    fs::create_dir_all(dir.join(".arcadia")).unwrap();
    fs::write(dir.join(".arcadia").join("project.json"), format!(r#"{{"schema":"arcadia.project.v1","id":"demo","name":"Demo","room":"WORKSHOP","commands":{{{commands}}}}}"#)).unwrap();
}
fn setup(commands: &str) -> (tempfile::TempDir, Db, String, String) {
    let root = tempfile::tempdir().unwrap();
    let repo = root.path().join("Demo");
    contract(&repo, commands);
    let db = Db::open(&root.path().join("arcadia.db")).unwrap();
    let project = db.with_conn(|c| ProjectManifestService::import(c, repo.to_str().unwrap())).unwrap();
    (root, db, project.id, repo.to_string_lossy().to_string())
}
fn wait_done(db: &Db, id: &str) -> arcadia_lib::services::CommandRun {
    let start = Instant::now();
    loop {
        let run = db.with_conn(|c| ProjectCommandService::get(c, id)).unwrap();
        if !["RUNNING", "APPROVED"].contains(&run.status.as_str()) { return run; }
        assert!(start.elapsed() < Duration::from_secs(40), "run never finished: {run:?}");
        std::thread::sleep(Duration::from_millis(100));
    }
}
fn quiet() -> Arc<dyn Fn(&str) + Send + Sync> { Arc::new(|_| {}) }

#[test]
fn approved_command_runs_in_the_repo_and_keeps_its_output() {
    let (_root, db, project, repo) = setup(r#""hello":"echo ola-arcadia && cd","fail":"exit 3""#);
    let run = db.with_conn(|c| ProjectCommandService::request(c, &project, "hello", "USER", None)).unwrap();
    assert_eq!(run.status, "PENDING_APPROVAL");
    assert_eq!(run.command_line, "echo ola-arcadia && cd");
    let runner = ProjectCommandRunner::default();
    assert!(runner.start(&db, &run.id, quiet()).is_err(), "nothing runs before approval");
    db.with_conn(|c| ProjectCommandService::resolve(c, &run.id, true)).unwrap();
    runner.start(&db, &run.id, quiet()).unwrap();
    let done = wait_done(&db, &run.id);
    assert_eq!(done.status, "SUCCEEDED", "{done:?}");
    assert_eq!(done.exit_code, Some(0));
    assert!(done.output_tail.contains("ola-arcadia"));
    assert!(done.output_tail.to_lowercase().contains(&repo.to_lowercase().replace('/', "\\")) || done.output_tail.contains("Demo"), "runs inside the repository: {}", done.output_tail);

    let failing = db.with_conn(|c| ProjectCommandService::request(c, &project, "fail", "USER", None)).unwrap();
    db.with_conn(|c| ProjectCommandService::resolve(c, &failing.id, true)).unwrap();
    runner.start(&db, &failing.id, quiet()).unwrap();
    let done = wait_done(&db, &failing.id);
    assert_eq!((done.status.as_str(), done.exit_code), ("FAILED", Some(3)));
}

#[test]
fn denied_changed_unknown_and_duplicate_requests_never_run() {
    let (root, db, project, _) = setup(r#""hello":"echo oi""#);
    let runner = ProjectCommandRunner::default();
    assert!(matches!(db.with_conn(|c| ProjectCommandService::request(c, &project, "nao-existe", "USER", None)), Err(AppError::NotFound)));

    let denied = db.with_conn(|c| ProjectCommandService::request(c, &project, "hello", "USER", None)).unwrap();
    assert!(matches!(db.with_conn(|c| ProjectCommandService::request(c, &project, "hello", "USER", None)), Err(AppError::Conflict)), "one open request per command");
    assert_eq!(db.with_conn(|c| ProjectCommandService::resolve(c, &denied.id, false)).unwrap().status, "DENIED");
    assert!(runner.start(&db, &denied.id, quiet()).is_err());

    // the contract changes between the request and the approval: the approval is refused
    let changed = db.with_conn(|c| ProjectCommandService::request(c, &project, "hello", "USER", None)).unwrap();
    contract(&root.path().join("Demo"), r#""hello":"del /q *""#);
    assert!(matches!(db.with_conn(|c| ProjectCommandService::resolve(c, &changed.id, true)), Err(AppError::SourceChanged)));
    assert_eq!(db.with_conn(|c| ProjectCommandService::get(c, &changed.id)).unwrap().status, "PENDING_APPROVAL");
}

#[test]
fn a_running_command_can_be_stopped_and_long_ones_time_out() {
    let (_root, db, project, _) = setup(r#""long":"python -c \"import time;print('ready',flush=True);time.sleep(30)\"","slow":"python -c \"import time;print('ready',flush=True);time.sleep(30)\"""#);
    let runner = ProjectCommandRunner::default();
    let long = db.with_conn(|c| ProjectCommandService::request(c, &project, "long", "USER", None)).unwrap();
    db.with_conn(|c| ProjectCommandService::resolve(c, &long.id, true)).unwrap();
    runner.start(&db, &long.id, quiet()).unwrap();
    std::thread::sleep(Duration::from_millis(1500));
    assert!(runner.is_running(&long.id));
    let t = Instant::now();
    assert!(runner.stop(&long.id));
    let done = wait_done(&db, &long.id);
    assert_eq!(done.status, "CANCELLED");
    assert!(t.elapsed() < Duration::from_secs(8));
    assert!(!done.output_tail.is_empty(), "partial output kept");

    let slow = db.with_conn(|c| ProjectCommandService::request(c, &project, "slow", "USER", Some(5))).unwrap();
    db.with_conn(|c| ProjectCommandService::resolve(c, &slow.id, true)).unwrap();
    runner.start(&db, &slow.id, quiet()).unwrap();
    assert_eq!(wait_done(&db, &slow.id).status, "TIMED_OUT");
}

#[test]
fn runs_left_running_are_marked_interrupted_on_restart() {
    let root = tempfile::tempdir().unwrap();
    let repo = root.path().join("Demo");
    contract(&repo, r#""long":"python -c \"import time;print('ready',flush=True);time.sleep(30)\"""#);
    let path = root.path().join("arcadia.db");
    let id = {
        let db = Db::open(&path).unwrap();
        let project = db.with_conn(|c| ProjectManifestService::import(c, repo.to_str().unwrap())).unwrap();
        let run = db.with_conn(|c| ProjectCommandService::request(c, &project.id, "long", "USER", None)).unwrap();
        db.with_conn(|c| ProjectCommandService::resolve(c, &run.id, true)).unwrap();
        db.with_conn(|c| Ok(c.execute("UPDATE project_command_runs SET status='RUNNING' WHERE id=?1", [&run.id])?)).unwrap();
        run.id
    };
    let db = Db::open(&path).unwrap();
    assert_eq!(db.with_conn(|c| ProjectCommandService::get(c, &id)).unwrap().status, "INTERRUPTED");
}
#[test]
fn pause_cancels_pending_approval_and_running_commands() {
    let (_root,db,project,_)=setup(r#""hello":"echo regression","long":"python -c \"import time;print('ready',flush=True);time.sleep(30)\"""#);
    let pending=db.with_conn(|c|ProjectCommandService::request(c,&project,"hello","USER",None)).unwrap();
    let long=db.with_conn(|c|ProjectCommandService::request(c,&project,"long","USER",None)).unwrap();
    db.with_conn(|c|ProjectCommandService::resolve(c,&long.id,true)).unwrap();
    let runner=ProjectCommandRunner::default();runner.start(&db,&long.id,quiet()).unwrap();
    db.with_conn(|c|arcadia_lib::services::ProjectService::set_status(c,&project,"PAUSED")).unwrap();
    assert!(db.with_conn(|c|ProjectCommandService::resolve(c,&pending.id,true)).is_err());
    assert_eq!(db.with_conn(|c|ProjectCommandService::get(c,&pending.id)).unwrap().status,"CANCELLED");
    assert_eq!(wait_done(&db,&long.id).status,"CANCELLED");
}
#[test]
fn concurrent_starts_reserve_only_one_process() {
    let (_root,db,project,_)=setup(r#""hello":"python -c \"import time;print('ready',flush=True);time.sleep(2)\"""#);
    let run=db.with_conn(|c|ProjectCommandService::request(c,&project,"hello","USER",None)).unwrap();
    db.with_conn(|c|ProjectCommandService::resolve(c,&run.id,true)).unwrap();
    let barrier=Arc::new(std::sync::Barrier::new(3));let runner=ProjectCommandRunner::default();
    let workers:Vec<_>=(0..2).map(|_|{let(db,runner,id,b)=(db.clone(),runner.clone(),run.id.clone(),barrier.clone());std::thread::spawn(move||{b.wait();runner.start(&db,&id,quiet()).is_ok()})}).collect();
    barrier.wait();assert_eq!(workers.into_iter().filter_map(|w|w.join().ok()).filter(|v|*v).count(),1);
    runner.stop(&run.id);assert_eq!(wait_done(&db,&run.id).status,"CANCELLED");
}
#[test]
fn stopping_agent_cancels_its_pending_contract_command() {
    let (_root,db,project,_)=setup(r#""hello":"echo regression""#);
    let (agent,_)=db.with_conn(|c|arcadia_lib::services::ProjectAgentService::ensure(c,&project)).unwrap();
    db.with_conn(|c|arcadia_lib::services::RuntimeService::start(c,&agent.id)).unwrap();
    let run=db.with_conn(|c|ProjectCommandService::request(c,&project,"hello",&agent.id,None)).unwrap();
    db.with_conn(|c|ProjectCommandService::resolve(c,&run.id,true)).unwrap();
    db.with_conn(|c|arcadia_lib::services::RuntimeService::stop(c,&agent.id)).unwrap();
    assert_eq!(db.with_conn(|c|ProjectCommandService::get(c,&run.id)).unwrap().status,"CANCELLED");
    assert!(ProjectCommandRunner::default().start(&db,&run.id,quiet()).is_err());
}
