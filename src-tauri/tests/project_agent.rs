use arcadia_lib::db::Db;
use arcadia_lib::services::{agent_turn::{drive, RoundFuture, RoundSource, TurnIdentity}, model_turn::{ModelToolCall, ModelTurn, ProviderRound}, model_turn_runtime::ModelTurnService};
use arcadia_lib::services::{ConversationService, PermissionService, ProjectAgentService, ProjectCommandRunner, ProjectCommandService, ProjectManifestService, RuntimeService, ToolRuntime};
use serde_json::{json, Value};
use std::{fs, path::Path, sync::{atomic::{AtomicBool, AtomicUsize, Ordering}, Arc, Mutex}, time::{Duration, Instant}};

fn repo(root: &Path) -> String {
    let dir = root.join("Demo");
    fs::create_dir_all(dir.join(".arcadia")).unwrap();
    fs::write(dir.join(".arcadia").join("project.json"), r#"{"schema":"arcadia.project.v1","id":"demo","name":"Demo","room":"WORKSHOP","description":"Um repo de teste","commands":{"hello":"echo ola-do-agente","dev":null}}"#).unwrap();
    fs::write(dir.join("README.md"), "# Demo\nLEIA-ME do projeto").unwrap();
    fs::create_dir_all(dir.join("src")).unwrap();
    fs::write(dir.join("src").join("main.rs"), "fn main() { println!(\"oi\"); }").unwrap();
    fs::write(dir.join(".env"), "SEGREDO=nao-pode").unwrap();
    fs::create_dir_all(dir.join("node_modules")).unwrap();
    fs::write(dir.join("node_modules").join("x.js"), "dependencia").unwrap();
    fs::write(dir.join("logo.bin"), [0u8, 1, 2, 3]).unwrap();
    fs::write(root.join("fora.txt"), "FORA_DO_REPO").unwrap();
    dir.to_string_lossy().to_string()
}
/// A linked project with its Agent, started (READY).
fn setup() -> (tempfile::TempDir, Db, String, String) {
    let root = tempfile::tempdir().unwrap();
    let dir = repo(root.path());
    let db = Db::open(&root.path().join("arcadia.db")).unwrap();
    let project = db.with_conn(|c| ProjectManifestService::import(c, &dir)).unwrap();
    let (agent, created) = db.with_conn(|c| ProjectAgentService::ensure(c, &project.id)).unwrap();
    assert!(created);
    db.with_conn(|c| RuntimeService::start(c, &agent.id).map(|_| ())).unwrap();
    (root, db, project.id, agent.id)
}
fn tool(db: &Db, agent: &str, key: &str, arg: Option<&str>) -> (String, Vec<Value>) {
    let r = db.with_conn(|c| ToolRuntime::execute_with(c, agent, key, arg)).unwrap();
    (r.status.to_string(), r.items)
}
fn text(items: &[Value]) -> String { serde_json::to_string(items).unwrap() }

#[test]
fn a_linked_project_gets_one_agent_in_its_room_with_a_robot() {
    let (_root, db, project, agent) = setup();
    let (again, created) = db.with_conn(|c| ProjectAgentService::ensure(c, &project)).unwrap();
    assert!(!created);
    assert_eq!(again.id, agent);
    assert_eq!(again.project_id.as_deref(), Some(project.as_str()));
    let (room, bodies): (String, i64) = db.with_conn(|c| Ok(c.query_row(
        "SELECT r.key,(SELECT count(*) FROM agent_embodiments e WHERE e.agent_id=a.id) FROM agents a JOIN rooms r ON r.id=a.home_room_id WHERE a.id=?1", [&agent], |r| Ok((r.get(0)?, r.get(1)?)))?)).unwrap();
    assert_eq!((room.as_str(), bodies), ("WORKSHOP", 1));
    let plain = db.with_conn(|c| arcadia_lib::services::ProjectService::create(c, "Sem contrato", &[], None)).unwrap();
    assert!(db.with_conn(|c| ProjectAgentService::ensure(c, &plain.id)).is_err(), "only repositories with a contract");
}

#[test]
fn the_agent_reads_only_its_own_repository() {
    let (_root, db, _project, agent) = setup();
    let (status, items) = tool(&db, &agent, "repo.overview", None);
    assert_eq!(status, "READ");
    let all = text(&items);
    assert!(all.contains("LEIA-ME do projeto") && all.contains("echo ola-do-agente") && !all.contains("main.rs"), "top folder only");
    assert!(all.contains("\"src\"") && !all.contains(".env") && !all.contains("node_modules"), "{all}");

    let (_, items) = tool(&db, &agent, "repo.read", Some("src/main.rs"));
    assert!(text(&items).contains("println"));
    let (_, items) = tool(&db, &agent, "repo.list", Some("src"));
    assert!(text(&items).contains("main.rs"));
    for blocked in [".env", "../fora.txt", "src/../../fora.txt", "node_modules/x.js", "C:\\Windows\\win.ini", "\\Windows\\win.ini", ".arcadia/../.env"] {
        let (status, items) = tool(&db, &agent, "repo.read", Some(blocked));
        assert_eq!(status, "READ");
        assert_eq!(items[0]["kind"], "REFUSED", "{blocked}: {items:?}");
        assert!(!text(&items).contains("FORA_DO_REPO") && !text(&items).contains("nao-pode"));
    }
    assert_eq!(tool(&db, &agent, "repo.read", Some("logo.bin")).1[0]["kind"], "REFUSED", "binary");
    assert_eq!(tool(&db, &agent, "repo.read", Some("nao-existe.txt")).1[0]["kind"], "REFUSED");
    assert!(db.with_conn(|c| ToolRuntime::execute_with(c, &agent, "repo.read", None)).is_err(), "a path is required");
    assert!(db.with_conn(|c| ToolRuntime::execute_with(c, &agent, "repo.overview", Some("x"))).is_err(), "no argument here");
}

#[test]
fn a_deny_rule_closes_the_repository() {
    let (_root, db, _project, agent) = setup();
    db.with_conn(|c| PermissionService::set_rule(c, Some(&agent), None, "repo.read", "", "DENY")).unwrap();
    let (status, items) = tool(&db, &agent, "repo.read", Some("README.md"));
    assert_eq!(status, "DENIED");
    assert!(items.is_empty());
}

#[test]
fn the_agent_asks_and_only_the_user_runs() {
    let (_root, db, project, agent) = setup();
    let (status, items) = tool(&db, &agent, "command.request", Some("hello"));
    assert_eq!(status, "READ");
    assert_eq!((items[0]["kind"].as_str(), items[0]["status"].as_str()), (Some("COMMAND_REQUEST"), Some("PENDING_APPROVAL")));
    let id = items[0]["id"].as_str().unwrap().to_string();
    let run = db.with_conn(|c| ProjectCommandService::get(c, &id)).unwrap();
    assert_eq!((run.requested_by.as_str(), run.command_line.as_str(), run.started_at.is_none()), (agent.as_str(), "echo ola-do-agente", true));
    assert_eq!(tool(&db, &agent, "command.request", Some("hello")).1[0]["kind"], "REFUSED", "one open request per command");
    assert_eq!(tool(&db, &agent, "command.request", Some("rm-tudo")).1[0]["kind"], "REFUSED", "only contract keys");
    assert_eq!(tool(&db, &agent, "command.request", Some("dev")).1[0]["kind"], "REFUSED", "a null command is not declared");

    // the user approves; then the Agent can read the result
    db.with_conn(|c| ProjectCommandService::resolve(c, &id, true)).unwrap();
    ProjectCommandRunner::default().start(&db, &id, Arc::new(|_| {})).unwrap();
    let start = Instant::now();
    loop {
        let r = db.with_conn(|c| ProjectCommandService::get(c, &id)).unwrap();
        if r.status == "SUCCEEDED" { break; }
        assert!(start.elapsed() < Duration::from_secs(20), "{r:?}");
        std::thread::sleep(Duration::from_millis(100));
    }
    let (_, items) = tool(&db, &agent, "command.runs", None);
    assert_eq!((items[0]["status"].as_str(), items[0]["requestedBy"].as_str()), (Some("SUCCEEDED"), Some(agent.as_str())));
    assert!(items[0]["outputTail"].as_str().unwrap().contains("ola-do-agente"));

    db.with_conn(|c| PermissionService::set_rule(c, Some(&agent), None, "command.request", "", "DENY")).unwrap();
    assert_eq!(tool(&db, &agent, "command.request", Some("hello")).0, "DENIED");
    assert_eq!(db.with_conn(|c| ProjectCommandService::list(c, &project, 20)).unwrap().len(), 1, "a denied ask creates nothing");
}

#[test]
fn model_tool_calls_carry_exactly_one_checked_argument() {
    assert!(ModelToolCall::validate("c1", "repo_read", "{}").is_err());
    assert!(ModelToolCall::validate("c1", "repo_read", r#"{"path":"a","extra":"b"}"#).is_err());
    assert!(ModelToolCall::validate("c1", "repo_read", r#"{"path":7}"#).is_err());
    assert!(ModelToolCall::validate("c1", "project_read", r#"{"path":"a"}"#).is_err());
    assert!(ModelToolCall::validate("c1", "command_request", &json!({"key": "x".repeat(201)}).to_string()).is_err());
    let call = ModelToolCall::validate("c1", "repo_read", r#"{"path":" src/main.rs "}"#).unwrap();
    assert_eq!((call.key.as_str(), call.args.get("path").map(String::as_str)), ("repo.read", Some("src/main.rs")));
    let tools = ModelTurn::new("policy", "oi").unwrap().payload("m", 100).unwrap()["tools"].clone();
    let read = tools.as_array().unwrap().iter().find(|t| t["name"] == "repo_read").unwrap();
    assert_eq!(read["parameters"]["required"], json!(["path"]));
    assert!(tools.as_array().unwrap().iter().any(|t| t["name"] == "command_request"));
}

struct Script { calls: AtomicUsize, inputs: Mutex<Vec<Value>> }
impl RoundSource for Script {
    fn round<'a>(&'a self, payload: Value, _: &'a AtomicBool, _: &'a mut (dyn FnMut(&str) + Send)) -> RoundFuture<'a> {
        Box::pin(async move {
            let index = self.calls.fetch_add(1, Ordering::SeqCst);
            self.inputs.lock().unwrap().push(payload);
            let call = |name: &str, args: Value| ProviderRound::parse(&json!({"status":"completed","output":[{"type":"function_call","call_id":format!("call_{index}"),"name":name,"arguments":args.to_string()}],"usage":{"input_tokens":1,"output_tokens":1}}));
            match index {
                0 => call("repo_read", json!({"path": "README.md"})),
                1 => call("command_request", json!({"key": "hello"})),
                _ => ProviderRound::parse(&json!({"status":"completed","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"Pedi para rodar hello."}]}],"usage":{"input_tokens":1,"output_tokens":1}})),
            }
        })
    }
}

#[tokio::test(flavor = "current_thread")]
async fn in_a_conversation_the_agent_reads_its_repo_and_asks_for_a_command() {
    let (_root, db, project, agent) = setup();
    let owner = agent.clone();
    let identity = db.run_service(move |conn| {
        let conversation = ConversationService::create(conn, &owner, "Repo")?;
        let message = ConversationService::begin_turn(conn, &owner, &conversation.id, "veja o README e rode hello")?;
        let request_id = uuid::Uuid::new_v4().to_string();
        ModelTurnService::register(conn, &owner, &message.id, &request_id, "configured-model", "context", &[], 5)?;
        Ok(TurnIdentity { agent_id: owner, conversation_id: conversation.id, message_id: message.id, request_id, model: "configured-model".into(), max_output: 512 })
    }).await.unwrap();
    let source = Script { calls: AtomicUsize::new(0), inputs: Mutex::new(vec![]) };
    let answer = drive(db.clone(), identity, ModelTurn::new("policy", "veja").unwrap(), &source, Arc::new(AtomicBool::new(false)), &mut |_| {}).await.unwrap();
    assert_eq!(answer.status, "COMPLETE");
    let inputs = source.inputs.lock().unwrap();
    let returned = |round: usize| -> Value { serde_json::from_str(inputs[round]["input"].as_array().unwrap().last().unwrap()["output"].as_str().unwrap()).unwrap() };
    assert!(returned(1)["items"].to_string().contains("LEIA-ME do projeto"));
    assert_eq!(returned(2)["items"][0]["status"], "PENDING_APPROVAL");
    let runs = db.with_conn(|c| ProjectCommandService::list(c, &project, 5)).unwrap();
    assert_eq!((runs.len(), runs[0].status.as_str(), runs[0].requested_by.as_str()), (1, "PENDING_APPROVAL", agent.as_str()));
}
#[cfg(windows)]
#[test]
fn repo_read_rejects_hardlinked_secret_and_junction() {
    let (root,db,_project,agent)=setup();
    let dir=root.path().join("Demo");
    fs::hard_link(dir.join(".env"),dir.join("alias.txt")).unwrap();

    let result=tool(&db,&agent,"repo.read",Some("alias.txt"));
    assert_eq!(result.1[0]["kind"],"REFUSED");
}
#[test]
fn oversized_escaped_file_result_is_explicitly_truncated_not_empty() {
    let (root,db,_project,agent)=setup();
    fs::write(root.path().join("Demo/large.txt"),"\"".repeat(11000)).unwrap();
    let result=tool(&db,&agent,"repo.read",Some("large.txt"));
    assert_eq!(result.0,"READ");assert_eq!(result.1.len(),1);assert_eq!(result.1[0]["kind"],"FILE");assert_eq!(result.1[0]["truncated"],true);assert!(result.1[0]["content"].as_str().unwrap().len()>0);
    assert!(serde_json::to_vec(&result.1).unwrap().len()<arcadia_lib::services::model_turn::MAX_TOOL_BYTES-512);
}
