use arcadia_lib::db::Db;
use arcadia_lib::domain::AppError;
use arcadia_lib::services::{model_turn::ModelToolCall, CapabilityService, PermissionService, ProjectAgentService, ProjectManifestService, RuntimeService, ToolArgs, ToolRuntime};
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}, sync::Arc};

fn fixture() -> String { Path::new(env!("CARGO_MANIFEST_DIR")).join("tests").join("fixtures").join("mcp_echo.py").to_string_lossy().to_string() }
fn write(dir: &Path, contract: Value) {
    fs::create_dir_all(dir.join(".arcadia")).unwrap();
    fs::write(dir.join(".arcadia").join("project.json"), contract.to_string()).unwrap();
}
fn provider_contract(marks: &Path, command: &str, tools: Option<Value>) -> Value {
    let mut mcp = json!({"command": command, "env": {"MCP_MARK": marks.to_string_lossy(), "SCRATCH_DIR": "{scratch}"}});
    if let Some(t) = tools { mcp["tools"] = t; }
    json!({"schema": "arcadia.project.v1", "id": "mundo", "name": "Mundo", "room": "LAB", "capabilities": {"provides": ["world.synthetic"], "mcp": mcp}})
}
struct W { _root: tempfile::TempDir, db: Db, consumer: String, provider: String, agent: String, marks: PathBuf, provider_dir: PathBuf }
fn starts(w: &W) -> usize { fs::read_to_string(&w.marks).map(|s| s.lines().count()).unwrap_or(0) }
fn world(command: Option<&str>, tools: Option<Value>) -> W {
    let root = tempfile::tempdir().unwrap();
    let marks = root.path().join("marks.txt");
    let db = Db::open(&root.path().join("arcadia.db")).unwrap();
    let consumer_dir = root.path().join("Pesquisa");
    write(&consumer_dir, json!({"schema": "arcadia.project.v1", "id": "pesquisa", "name": "Pesquisa", "room": "LAB", "capabilities": {"needs": ["world.synthetic", "model.gateway"]}}));
    let provider_dir = root.path().join("Mundo");
    let command = command.map(str::to_string).unwrap_or_else(|| format!("python \"{}\"", fixture()));
    write(&provider_dir, provider_contract(&marks, &command, tools));
    let consumer = db.with_conn(|c| ProjectManifestService::import(c, consumer_dir.to_str().unwrap())).unwrap().id;
    let provider = db.with_conn(|c| ProjectManifestService::import(c, provider_dir.to_str().unwrap())).unwrap().id;
    let (agent, _) = db.with_conn(|c| ProjectAgentService::ensure(c, &consumer)).unwrap();
    db.with_conn(|c| RuntimeService::start(c, &agent.id).map(|_| ())).unwrap();
    W { _root: root, db, consumer, provider, agent: agent.id, marks, provider_dir }
}
fn call(w: &W, capability: &str, tool: &str, input: &str) -> (String, Value) {
    let args: ToolArgs = [("capability", capability), ("tool", tool), ("input", input)].into_iter().map(|(k, v)| (k.to_string(), v.to_string())).collect();
    let r = w.db.with_conn(|c| ToolRuntime::execute_args(c, &w.agent, "capability.call", &args)).unwrap();
    (r.status.to_string(), r.items.first().cloned().unwrap_or(Value::Null))
}
fn approve_link(w: &W) -> arcadia_lib::services::LinkView {
    CapabilityService::decide(&w.db, &w.consumer, &w.provider, "world.synthetic", true).unwrap().unwrap()
}

#[test]
fn contracts_declare_capabilities_with_checked_keys() {
    let root = tempfile::tempdir().unwrap();
    let db = Db::open(&root.path().join("a.db")).unwrap();
    for bad in [json!({"provides": ["World Synthetic"]}), json!({"needs": ["a..b"]}), json!({"provides": ["x.y"], "mcp": {"command": "srv", "tools": {"outra.coisa": ["t"]}}}), json!({"provides": ["x.y"], "mcp": {"command": "srv", "env": {"lower": "v"}}}), json!({"provides": ["x.y"], "extra": 1})] {
        let dir = root.path().join("Bad");
        write(&dir, json!({"schema": "arcadia.project.v1", "id": "bad", "name": "Bad", "room": "LAB", "capabilities": bad}));
        assert!(db.with_conn(|c| ProjectManifestService::import(c, dir.to_str().unwrap())).is_err(), "{bad}");
    }
}

#[test]
fn matches_are_proposed_and_nothing_starts_until_the_user_approves() {
    let w = world(None, None);
    let map = w.db.with_conn(|c| CapabilityService::map(c)).unwrap();
    assert_eq!(map.links.len(), 1);
    assert_eq!((map.links[0].status.as_str(), map.links[0].provider_name.as_str()), ("PROPOSED", "Mundo"));
    assert_eq!((map.unmet.len(), map.unmet[0].capability.as_str()), (1, "model.gateway"));
    assert_eq!(starts(&w), 0, "seeing the map starts nothing");
    assert_eq!(call(&w, "world.synthetic", "echo", "{}").1["kind"], "REFUSED", "no call before the link is approved");

    let link = approve_link(&w);
    assert_eq!(link.status, "APPROVED");
    assert_eq!(link.tools.iter().map(|t| t["name"].as_str().unwrap()).collect::<Vec<_>>(), ["echo", "boom"]);
    assert_eq!(link.server.as_ref().unwrap()["name"], "echo-test");
    assert_eq!(starts(&w), 1, "approving lists the tools once");
    let items = w.db.with_conn(|c| ToolRuntime::execute(c, &w.agent, "capability.links")).unwrap().items;
    assert!(items.iter().any(|i| i["kind"] == "NEED" && i["status"] == "APPROVED" && i["tools"][0]["name"] == "echo"));
    assert!(items.iter().any(|i| i["capability"] == "model.gateway" && i["status"] == "NO_PROVIDER"));
}

#[test]
fn each_call_waits_for_the_user_then_runs_the_exact_tool() {
    let w = world(None, None);
    approve_link(&w);
    let (status, asked) = call(&w, "world.synthetic", "echo", r#"{"text":"oi mundo"}"#);
    assert_eq!((status.as_str(), asked["status"].as_str()), ("READ", Some("PENDING_APPROVAL")));
    assert_eq!(starts(&w), 1, "asking starts nothing");
    assert_eq!(call(&w, "world.synthetic", "rm_all", "{}").1["kind"], "REFUSED", "only listed tools");
    assert_eq!(call(&w, "world.synthetic", "echo", "nao e json").1["kind"], "REFUSED");
    assert_eq!(call(&w, "outra.coisa", "echo", "{}").1["kind"], "REFUSED");

    let id = asked["id"].as_str().unwrap().to_string();
    assert!(CapabilityService::run_call(&w.db, &id, Arc::new(|_| {})).is_err(), "not before approval");
    w.db.with_conn(|c| CapabilityService::resolve_call(c, &id, true)).unwrap();
    let done = CapabilityService::run_call(&w.db, &id, Arc::new(|_| {})).unwrap();
    assert_eq!(done.status, "SUCCEEDED", "{:?}", done.error);
    assert_eq!(done.result.as_ref().unwrap()["content"][0]["text"], "eco: oi mundo");
    assert_eq!(starts(&w), 2);
    let calls = w.db.with_conn(|c| ToolRuntime::execute(c, &w.agent, "capability.calls")).unwrap().items;
    assert!(calls[0]["result"].to_string().contains("eco: oi mundo"));

    let (_, failing) = call(&w, "world.synthetic", "boom", "{}");
    let failing = failing["id"].as_str().unwrap().to_string();
    w.db.with_conn(|c| CapabilityService::resolve_call(c, &failing, true)).unwrap();
    assert_eq!(CapabilityService::run_call(&w.db, &failing, Arc::new(|_| {})).unwrap().status, "FAILED");

    let (_, denied) = call(&w, "world.synthetic", "echo", r#"{"text":"nao"}"#);
    let denied = denied["id"].as_str().unwrap().to_string();
    assert_eq!(w.db.with_conn(|c| CapabilityService::resolve_call(c, &denied, false)).unwrap().status, "DENIED");
    assert!(CapabilityService::run_call(&w.db, &denied, Arc::new(|_| {})).is_err());
    assert_eq!(starts(&w), 3, "the denied call never started the server");
}

#[test]
fn a_changed_provider_contract_needs_a_new_approval() {
    let w = world(None, None);
    approve_link(&w);
    let (_, asked) = call(&w, "world.synthetic", "echo", r#"{"text":"x"}"#);
    let id = asked["id"].as_str().unwrap().to_string();
    w.db.with_conn(|c| CapabilityService::resolve_call(c, &id, true)).unwrap();
    // changed on disk after the approval, not re-imported: the run refuses
    write(&w.provider_dir, provider_contract(&w.marks, "python -c \"print(1)\"", None));
    let run = CapabilityService::run_call(&w.db, &id, Arc::new(|_| {})).unwrap();
    assert_eq!(run.status, "FAILED");
    assert!(run.error.unwrap().contains("mudou"));
    // re-imported: the link is stale and no new call is accepted
    w.db.with_conn(|c| ProjectManifestService::import(c, w.provider_dir.to_str().unwrap())).unwrap();
    let link = w.db.with_conn(|c| CapabilityService::link(c, &w.consumer, &w.provider, "world.synthetic")).unwrap();
    assert_eq!(link.status, "STALE");
    assert_eq!(call(&w, "world.synthetic", "echo", "{}").1["kind"], "REFUSED");
}

#[test]
fn a_tool_filter_rejection_and_a_server_that_fails() {
    let w = world(None, Some(json!({"world.synthetic": ["echo"]})));
    assert_eq!(approve_link(&w).tools.len(), 1, "the contract limits the capability to echo");
    assert_eq!(call(&w, "world.synthetic", "boom", "{}").1["kind"], "REFUSED");
    let rejected = CapabilityService::decide(&w.db, &w.consumer, &w.provider, "world.synthetic", false).unwrap().unwrap();
    assert_eq!(rejected.status, "REJECTED");
    assert_eq!(call(&w, "world.synthetic", "echo", "{}").1["kind"], "REFUSED");

    let broken = world(Some("python -c \"import sys; sys.exit(3)\""), None);
    let outcome = CapabilityService::decide(&broken.db, &broken.consumer, &broken.provider, "world.synthetic", true).unwrap();
    assert!(outcome.is_err(), "a server that does not start leaves the link undecided");
    assert_eq!(broken.db.with_conn(|c| CapabilityService::link(c, &broken.consumer, &broken.provider, "world.synthetic")).unwrap().status, "PROPOSED");
}

#[test]
fn a_deny_rule_and_model_arguments() {
    let w = world(None, None);
    approve_link(&w);
    w.db.with_conn(|c| PermissionService::set_rule(c, Some(&w.agent), None, "capability.call", "", "DENY")).unwrap();
    assert_eq!(call(&w, "world.synthetic", "echo", "{}").0, "DENIED");
    assert!(ModelToolCall::validate("c1", "capability_call", r#"{"capability":"world.synthetic","tool":"echo","input":"{\"text\":\"a\"}"}"#).is_ok());
    assert!(ModelToolCall::validate("c1", "capability_call", r#"{"capability":"world.synthetic","tool":"echo"}"#).is_err());
    assert!(matches!(w.db.with_conn(|c| CapabilityService::link(c, &w.consumer, &w.consumer, "world.synthetic")), Err(AppError::NotFound)));
}
#[test]
fn revoked_link_blocks_a_preapproved_call() {
    let w=world(None,None);approve_link(&w);
    let (_,asked)=call(&w,"world.synthetic","echo",r#"{"text":"regression"}"#);
    let id=asked["id"].as_str().unwrap();
    w.db.with_conn(|c|CapabilityService::resolve_call(c,id,true)).unwrap();
    CapabilityService::decide(&w.db,&w.consumer,&w.provider,"world.synthetic",false).unwrap().unwrap();
    let before=starts(&w);
    assert!(CapabilityService::run_call(&w.db,id,Arc::new(|_|{})).is_err());
    assert_eq!(starts(&w),before,"revoked link must not start a server");
}
#[test]
fn paused_provider_and_revoked_agent_rule_block_approved_calls() {
    let w=world(None,None);approve_link(&w);
    let (_,asked)=call(&w,"world.synthetic","echo","{}");let id=asked["id"].as_str().unwrap();
    w.db.with_conn(|c|CapabilityService::resolve_call(c,id,true)).unwrap();
    w.db.with_conn(|c|PermissionService::set_rule(c,Some(&w.agent),None,"capability.call","","DENY")).unwrap();
    assert!(CapabilityService::run_call(&w.db,id,Arc::new(|_|{})).is_err());
    w.db.with_conn(|c|PermissionService::set_rule(c,Some(&w.agent),None,"capability.call","","ASK")).unwrap();
    let (_,asked)=call(&w,"world.synthetic","echo","{}");let id=asked["id"].as_str().unwrap();
    w.db.with_conn(|c|CapabilityService::resolve_call(c,id,true)).unwrap();
    w.db.with_conn(|c|arcadia_lib::services::ProjectService::set_status(c,&w.provider,"PAUSED")).unwrap();
    assert!(CapabilityService::run_call(&w.db,id,Arc::new(|_|{})).is_err());
}
#[test]
fn stopping_agent_cancels_its_approved_external_call() {
    let w=world(None,None);approve_link(&w);
    let (_,asked)=call(&w,"world.synthetic","echo","{}");let id=asked["id"].as_str().unwrap();
    w.db.with_conn(|c|CapabilityService::resolve_call(c,id,true)).unwrap();
    w.db.with_conn(|c|RuntimeService::stop(c,&w.agent)).unwrap();
    assert_eq!(w.db.with_conn(|c|CapabilityService::call(c,id)).unwrap().status,"DENIED");
    assert!(CapabilityService::run_call(&w.db,id,Arc::new(|_|{})).is_err());
}
#[test]
fn revoking_a_running_call_interrupts_the_response_wait_and_server() {
    use std::time::{Duration,Instant};
    let w=world(None,None);approve_link(&w);
    let (_,asked)=call(&w,"world.synthetic","echo",r#"{"text":"test-only","delaySeconds":3}"#);let id=asked["id"].as_str().unwrap().to_string();
    w.db.with_conn(|c|CapabilityService::resolve_call(c,&id,true)).unwrap();
    let (db,key)=(w.db.clone(),id.clone());let worker=std::thread::spawn(move||CapabilityService::run_call(&db,&key,Arc::new(|_|{})));
    let mark=std::path::PathBuf::from(format!("{}.called",w.marks.display()));let deadline=Instant::now()+Duration::from_secs(5);
    while !mark.exists()&&Instant::now()<deadline{std::thread::sleep(Duration::from_millis(20));}
    assert!(mark.exists(),"tool must have started before revocation");let stopped=Instant::now();
    CapabilityService::decide(&w.db,&w.consumer,&w.provider,"world.synthetic",false).unwrap().unwrap();
    let result=worker.join().unwrap().unwrap();assert_eq!(result.status,"FAILED");assert!(stopped.elapsed()<Duration::from_secs(2));assert!(result.error.unwrap().contains("revogada"));
}
