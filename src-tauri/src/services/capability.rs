//! Capability registry: projects link to each other through what their contracts say they `provide` and `need`.
//!
//! A match (consumer needs X, provider provides X) is PROPOSED until the user decides. Approving binds the link to
//! the provider's contract as imported (a re-imported, changed contract makes it STALE) and, when the provider
//! serves X over MCP, starts its server once to list the tools. Then the consumer's Agent can ask to call one of
//! those tools; each call waits for the user's approval of that exact tool and input, and only then runs.
use crate::db::Db;
use crate::domain::{AppError, AppResult};
use crate::repositories::history;
use crate::services::{mcp_client::McpSession, project_manifest::{read_manifest, ManifestMcp, ProjectManifest}};
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::Serialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{path::Path, sync::Arc, time::Duration};
use uuid::Uuid;

pub const OPEN_TIMEOUT: Duration = Duration::from_secs(25);
pub const CALL_TIMEOUT: Duration = Duration::from_secs(60);
pub const MAX_INPUT: usize = 8000;
const MAX_RESULT: usize = 60_000;
const MAX_OPEN_CALLS: i64 = 3;

/// A linked, active project as the registry sees it.
struct Member { id: String, name: String, room: String, hash: String, manifest: ProjectManifest }
fn members(conn: &Connection) -> AppResult<Vec<Member>> {
    let mut stmt = conn.prepare("SELECT m.project_id,p.name,m.room_key,m.manifest_hash,m.manifest_json FROM project_manifests m JOIN projects p ON p.id=m.project_id WHERE p.status='ACTIVE' ORDER BY p.name")?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, String>(3)?, r.get::<_, String>(4)?)))?;
    let mut out = Vec::new();
    for row in rows {
        let (id, name, room, hash, raw) = row?;
        if let Ok(manifest) = serde_json::from_str::<ProjectManifest>(&raw) { out.push(Member { id, name, room, hash, manifest }); }
    }
    Ok(out)
}
fn provides(m: &ProjectManifest, cap: &str) -> bool { m.capabilities.as_ref().is_some_and(|c| c.provides.iter().any(|k| k == cap)) }
fn needs(m: &ProjectManifest) -> Vec<String> { m.capabilities.as_ref().map(|c| c.needs.clone()).unwrap_or_default() }
fn mcp(m: &ProjectManifest) -> Option<&ManifestMcp> { m.capabilities.as_ref().and_then(|c| c.mcp.as_ref()) }

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkView {
    pub consumer_project_id: String, pub consumer_name: String, pub consumer_room: String,
    pub provider_project_id: String, pub provider_name: String, pub provider_room: String,
    pub capability: String,
    /// PROPOSED (nobody decided yet), APPROVED, REJECTED, or STALE (approved for an older provider contract).
    pub status: String,
    pub mcp_command: Option<String>,
    pub tools: Vec<Value>,
    pub server: Option<Value>,
    pub decided_at: Option<String>,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Unmet { pub project_id: String, pub project_name: String, pub capability: String }
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CallView {
    pub id: String, pub agent_id: String, pub agent_name: String,
    pub consumer_project_id: String, pub consumer_name: String, pub provider_project_id: String, pub provider_name: String,
    pub capability: String, pub tool: String, pub input: Value, pub mcp_command: Option<String>, pub provider_dir: String,
    pub status: String, pub result: Option<Value>, pub error: Option<String>,
    pub created_at: String, pub resolved_at: Option<String>, pub finished_at: Option<String>,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapabilityMap { pub links: Vec<LinkView>, pub unmet: Vec<Unmet>, pub calls: Vec<CallView> }

fn link_view(conn: &Connection, consumer: &Member, provider: &Member, cap: &str) -> AppResult<LinkView> {
    let stored: Option<(String, String, String, Option<String>, String)> = conn.query_row(
        "SELECT status,provider_hash,tools_json,server_json,decided_at FROM capability_links WHERE consumer_project_id=?1 AND provider_project_id=?2 AND capability=?3",
        params![consumer.id, provider.id, cap], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))).optional()?;
    let (status, tools, server, decided_at) = match stored {
        None => ("PROPOSED".to_string(), vec![], None, None),
        Some((s, hash, tools, server, at)) => {
            let status = if s == "APPROVED" && hash != provider.hash { "STALE".to_string() } else { s };
            (status, serde_json::from_str(&tools).unwrap_or_default(), server.and_then(|s| serde_json::from_str(&s).ok()), Some(at))
        }
    };
    Ok(LinkView { consumer_project_id: consumer.id.clone(), consumer_name: consumer.name.clone(), consumer_room: consumer.room.clone(),
        provider_project_id: provider.id.clone(), provider_name: provider.name.clone(), provider_room: provider.room.clone(), capability: cap.into(),
        status, mcp_command: mcp(&provider.manifest).map(|m| m.command.clone()), tools, server, decided_at })
}

fn call_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<(CallView, String)> {
    let input: String = r.get(9)?; let result: Option<String> = r.get(11)?;
    Ok((CallView { id: r.get(0)?, agent_id: r.get(1)?, agent_name: r.get(2)?, consumer_project_id: r.get(3)?, consumer_name: r.get(4)?, provider_project_id: r.get(5)?, provider_name: r.get(6)?,
        capability: r.get(7)?, tool: r.get(8)?, input: serde_json::from_str(&input).unwrap_or(Value::Null), mcp_command: None, provider_dir: r.get(15)?,
        status: r.get(10)?, result: result.and_then(|s| serde_json::from_str(&s).ok()), error: r.get(12)?, created_at: r.get(13)?, resolved_at: r.get(14)?, finished_at: r.get(16)? }, r.get(17)?))
}
const CALLS: &str = "SELECT c.id,c.agent_id,a.name,c.consumer_project_id,cp.name,c.provider_project_id,pp.name,c.capability,c.tool,c.input_json,c.status,c.result_json,c.error,c.created_at,c.resolved_at,m.dir_path,c.finished_at,m.manifest_json
  FROM capability_calls c JOIN agents a ON a.id=c.agent_id JOIN projects cp ON cp.id=c.consumer_project_id JOIN projects pp ON pp.id=c.provider_project_id JOIN project_manifests m ON m.project_id=c.provider_project_id";
fn calls(conn: &Connection, filter: &str, args: &[&dyn rusqlite::ToSql], limit: i64) -> AppResult<Vec<CallView>> {
    let mut stmt = conn.prepare(&format!("{CALLS} {filter} ORDER BY c.created_at DESC LIMIT {}", limit.clamp(1, 100)))?;
    let rows = stmt.query_map(args, call_row)?.collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(rows.into_iter().map(|(mut v, raw)| { v.mcp_command = serde_json::from_str::<ProjectManifest>(&raw).ok().and_then(|m| mcp(&m).map(|m| m.command.clone())); v }).collect())
}

pub struct CapabilityService;
impl CapabilityService {
    /// Every match between needs and provides among the linked projects, the needs nobody provides, recent calls.
    pub fn map(conn: &Connection) -> AppResult<CapabilityMap> {
        let all = members(conn)?;
        let (mut links, mut unmet) = (Vec::new(), Vec::new());
        for consumer in &all {
            for cap in needs(&consumer.manifest) {
                let providers: Vec<&Member> = all.iter().filter(|p| p.id != consumer.id && provides(&p.manifest, &cap)).collect();
                if providers.is_empty() { unmet.push(Unmet { project_id: consumer.id.clone(), project_name: consumer.name.clone(), capability: cap.clone() }); }
                for provider in providers { links.push(link_view(conn, consumer, provider, &cap)?); }
            }
        }
        Ok(CapabilityMap { links, unmet, calls: calls(conn, "WHERE cp.status<>'ARCHIVED' AND pp.status<>'ARCHIVED'", &[], 40)? })
    }
    pub fn link(conn: &Connection, consumer: &str, provider: &str, cap: &str) -> AppResult<LinkView> {
        let all = members(conn)?;
        let c = all.iter().find(|m| m.id == consumer).ok_or(AppError::NotFound)?;
        let p = all.iter().find(|m| m.id == provider).ok_or(AppError::NotFound)?;
        if !needs(&c.manifest).iter().any(|k| k == cap) || !provides(&p.manifest, cap) || c.id == p.id { return Err(AppError::NotFound); }
        link_view(conn, c, p, cap)
    }

    /// The user's decision on a link. Approving a link served over MCP starts the provider's server once to list
    /// its tools (no tool is called); if that fails nothing is stored.
    pub fn decide(db: &Db, consumer: &str, provider: &str, cap: &str, approve: bool) -> AppResult<Result<LinkView, String>> {
        let (dir, hash, server_cmd) = db.with_conn(|c| {
            let view = Self::link(c, consumer, provider, cap)?;
            let (dir, hash, raw): (String, String, String) = c.query_row("SELECT dir_path,manifest_hash,manifest_json FROM project_manifests WHERE project_id=?1", [provider], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?;
            let manifest: ProjectManifest = serde_json::from_str(&raw).map_err(|_| AppError::InvalidState)?;
            if view.status == "APPROVED" && approve { return Err(AppError::Conflict); }
            Ok((dir, hash, mcp(&manifest).cloned()))
        })?;
        let (mut tools, mut server) = (Vec::<Value>::new(), None::<Value>);
        if approve {
            if let Some(m) = &server_cmd {
                // The file on disk must still be the contract the link is bound to.
                match read_manifest(Path::new(&dir)) { Ok((_, raw)) if format!("{:x}", Sha256::digest(raw.as_bytes())) == hash => {}, _ => return Ok(Err("O contrato do fornecedor mudou no disco. Releia o contrato e aprove de novo.".into())) }
                let listed = McpSession::open(Path::new(&dir), &m.command, &m.env, OPEN_TIMEOUT).and_then(|mut s| { let t = s.list_tools(OPEN_TIMEOUT)?; Ok((t, s.server.clone())) });
                match listed {
                    Ok((all, info)) => {
                        let allowed = m.tools.get(cap);
                        tools = all.into_iter().filter(|t| allowed.is_none_or(|names| t["name"].as_str().is_some_and(|n| names.iter().any(|a| a == n)))).collect();
                        server = Some(info);
                    }
                    Err(e) => return Ok(Err(format!("Não consegui listar as ferramentas MCP do fornecedor: {e}"))),
                }
            }
        }
        db.with_conn(|c| {
            let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let current: String = tx.query_row("SELECT manifest_hash FROM project_manifests WHERE project_id=?1", [provider], |r| r.get(0))?;
            if current != hash { return Err(AppError::SourceChanged); }
            let now = Utc::now().to_rfc3339();
            let mut tools_json = serde_json::to_string(&tools).map_err(|_| AppError::Internal)?;
            while tools_json.len() > 65_536 && !tools.is_empty() { tools.pop(); tools_json = serde_json::to_string(&tools).map_err(|_| AppError::Internal)?; }
            tx.execute("INSERT INTO capability_links(id,consumer_project_id,provider_project_id,capability,status,provider_hash,tools_json,server_json,decided_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)
                ON CONFLICT(consumer_project_id,provider_project_id,capability) DO UPDATE SET status=excluded.status,provider_hash=excluded.provider_hash,tools_json=excluded.tools_json,server_json=excluded.server_json,decided_at=excluded.decided_at",
                params![Uuid::new_v4().to_string(), consumer, provider, cap, if approve { "APPROVED" } else { "REJECTED" }, hash, tools_json, server.as_ref().map(|s| s.to_string()), now])?;
            if !approve {tx.execute("UPDATE capability_calls SET status='DENIED',finished_at=?4 WHERE consumer_project_id=?1 AND provider_project_id=?2 AND capability=?3 AND status IN ('PENDING_APPROVAL','APPROVED')",params![consumer,provider,cap,now])?;}
            history::record_change(&tx, "PROJECT_UPDATED", Some(consumer), None, &format!("Ligação \"{cap}\" {}", if approve { "aprovada" } else { "recusada" }), &now)?;
            tx.commit()?;
            Ok(Ok(Self::link(c, consumer, provider, cap)?))
        })
    }

    /// For the Agent: its project's needs (with providers, link status and tools) and what it provides to whom.
    pub fn links_for_agent(conn: &Connection, project_id: &str) -> AppResult<Vec<Value>> {
        let map = Self::map(conn)?;
        let mut items: Vec<Value> = map.links.iter().filter(|l| l.consumer_project_id == project_id).map(|l| json!({
            "kind": "NEED", "capability": l.capability, "provider": l.provider_name, "status": l.status,
            "tools": l.tools.iter().map(|t| json!({"name": t["name"], "description": t["description"], "inputSchema": t["inputSchema"]})).collect::<Vec<_>>(),
            "note": match l.status.as_str() { "APPROVED" if !l.tools.is_empty() => "Use capability_call with one of these tools; the user approves each call.", "APPROVED" => "Approved without MCP tools: talk to the provider's Agent with agent_message.", "PROPOSED" => "The user has not approved this link yet.", _ => "Not usable." },
        })).collect();
        items.extend(map.unmet.iter().filter(|u| u.project_id == project_id).map(|u| json!({"kind": "NEED", "capability": u.capability, "status": "NO_PROVIDER"})));
        items.extend(map.links.iter().filter(|l| l.provider_project_id == project_id).map(|l| json!({"kind": "PROVIDE", "capability": l.capability, "consumer": l.consumer_name, "status": l.status})));
        Ok(items)
    }
    pub fn calls_for_project(conn: &Connection, project_id: &str) -> AppResult<Vec<Value>> {
        Ok(calls(conn, "WHERE c.consumer_project_id=?1", &[&project_id], 6)?.into_iter().map(|c| {
            let result = c.result.map(|r| { let s = r.to_string(); if s.chars().count() > 3000 { json!(s.chars().take(3000).collect::<String>() + "…") } else { r } });
            json!({"kind": "CAPABILITY_CALL", "id": c.id, "capability": c.capability, "provider": c.provider_name, "tool": c.tool, "status": c.status, "result": result, "error": c.error, "createdAt": c.created_at})
        }).collect())
    }

    /// The consumer Agent asks to call `tool` of the provider of `cap`. Inner `Err`: a refusal to tell the Agent.
    pub fn request_call_in_tx(tx: &Transaction<'_>, agent_id: &str, project_id: &str, cap: &str, tool: &str, input: &str) -> AppResult<Result<CallView, &'static str>> {
        let input: Value = match serde_json::from_str(input.trim()) { Ok(v @ Value::Object(_)) => v, _ => return Ok(Err("input must be a JSON object with the tool's arguments.")) };
        let map = Self::map(tx)?;
        let Some(link) = map.links.iter().find(|l| l.consumer_project_id == project_id && l.capability == cap && l.status == "APPROVED") else { return Ok(Err("No approved link for this capability; see capability_links.")) };
        if !link.tools.iter().any(|t| t["name"] == tool) { return Ok(Err("This tool is not offered for this capability; see capability_links.")); }
        let open: i64 = tx.query_row("SELECT count(*) FROM capability_calls WHERE agent_id=?1 AND status IN ('PENDING_APPROVAL','APPROVED','RUNNING')", [agent_id], |r| r.get(0))?;
        if open >= MAX_OPEN_CALLS { return Ok(Err("You already have 3 calls waiting or running.")); }
        let (link_id, hash): (String, String) = tx.query_row("SELECT id,provider_hash FROM capability_links WHERE consumer_project_id=?1 AND provider_project_id=?2 AND capability=?3",
            params![project_id, link.provider_project_id, cap], |r| Ok((r.get(0)?, r.get(1)?)))?;
        let id = Uuid::new_v4().to_string(); let now = Utc::now().to_rfc3339();
        tx.execute("INSERT INTO capability_calls(id,link_id,agent_id,consumer_project_id,provider_project_id,capability,tool,input_json,provider_hash,status,created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,'PENDING_APPROVAL',?10)",
            params![id, link_id, agent_id, project_id, link.provider_project_id, cap, tool, input.to_string(), hash, now])?;
        history::record_change(tx, "PROJECT_UPDATED", Some(project_id), Some(agent_id), &format!("Chamada \"{tool}\" de \"{cap}\" aguardando aprovação"), &now)?;
        Ok(Ok(Self::call(tx, &id)?))
    }
    pub fn call(conn: &Connection, id: &str) -> AppResult<CallView> {
        crate::domain::validation::id(id)?;
        calls(conn, "WHERE c.id=?1", &[&id], 1)?.into_iter().next().ok_or(AppError::NotFound)
    }
    /// The user's decision on a call. Approval is refused when the link is no longer approved for this contract.
    pub fn resolve_call(conn: &mut Connection, id: &str, approve: bool) -> AppResult<CallView> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let call = Self::call(&tx, id)?;
        if call.status != "PENDING_APPROVAL" { return Err(AppError::Conflict); }
        if approve {Self::authorize_call(&tx,id,"PENDING_APPROVAL")?;}
        if approve && Self::link(&tx, &call.consumer_project_id, &call.provider_project_id, &call.capability)?.status != "APPROVED" { return Err(AppError::SourceChanged); }
        let now = Utc::now().to_rfc3339();
        tx.execute("UPDATE capability_calls SET status=?2,resolved_at=?3 WHERE id=?1 AND status='PENDING_APPROVAL'", params![id, if approve { "APPROVED" } else { "DENIED" }, now])?;
        history::record_change(&tx, "PROJECT_UPDATED", Some(&call.consumer_project_id), Some(&call.agent_id), &format!("Chamada \"{}\" {}", call.tool, if approve { "aprovada" } else { "negada" }), &now)?;
        tx.commit()?;
        Self::call(conn, id)
    }
    fn authorize_call(conn:&Connection,id:&str,status:&str)->AppResult<()> {
        let row:Option<(String,String,String,String,String)>=conn.query_row(
            "SELECT c.agent_id,c.consumer_project_id,c.capability,c.tool,l.tools_json FROM capability_calls c
             JOIN capability_links l ON l.id=c.link_id JOIN projects cp ON cp.id=c.consumer_project_id
             JOIN projects pp ON pp.id=c.provider_project_id JOIN agents a ON a.id=c.agent_id
             JOIN project_manifests m ON m.project_id=c.provider_project_id
             WHERE c.id=?1 AND c.status=?2 AND l.status='APPROVED' AND l.provider_hash=c.provider_hash
             AND m.manifest_hash=c.provider_hash AND cp.status='ACTIVE' AND pp.status='ACTIVE'
             AND a.status='ENABLED' AND a.runtime_state IN ('READY','RUNNING','WAITING') AND a.project_id=c.consumer_project_id",
            params![id,status],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?,r.get(4)?))).optional()?;
        let (agent,project,cap,tool,tools)=row.ok_or(AppError::PermissionDenied)?;
        let link=Self::link(conn,&project,&Self::call(conn,id)?.provider_project_id,&cap)?;
        let tools:Vec<Value>=serde_json::from_str(&tools).map_err(|_|AppError::InvalidState)?;
        if link.status!="APPROVED" || !tools.iter().any(|t|t["name"]==tool)
            || super::PermissionService::evaluate(conn,&agent,Some(&project),"capability.call","")?==crate::domain::permission::Decision::Deny {return Err(AppError::PermissionDenied);}
        Ok(())
    }
    /// Runs an approved call: the provider's contract on disk must still be the one approved; then start its MCP
    /// server, call the tool once, keep the result, stop the server. Blocking; run it on a worker thread.
    pub fn run_call(db: &Db, id: &str, on_change: Arc<dyn Fn(&str) + Send + Sync>) -> AppResult<CallView> {
        let preparation = db.with_conn(|c| {
            let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let row: (String, String, String, String, String) = tx.query_row("SELECT c.status,m.dir_path,c.provider_hash,c.tool,c.input_json FROM capability_calls c JOIN project_manifests m ON m.project_id=c.provider_project_id WHERE c.id=?1",
                [id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))).optional()?.ok_or(AppError::NotFound)?;
            if row.0 != "APPROVED" { return Err(AppError::InvalidState); }
            if let Err(error)=Self::authorize_call(&tx,id,"APPROVED") {
                let now=Utc::now().to_rfc3339();
                tx.execute("UPDATE capability_calls SET status='DENIED',finished_at=?2 WHERE id=?1",params![id,now])?;
                tx.commit()?;return Err(error);
            }
            tx.execute("UPDATE capability_calls SET status='RUNNING' WHERE id=?1", [id])?;
            tx.commit()?;
            Ok((row.1, row.2, row.3, row.4))
        });
        on_change(id);
        let (dir,hash,tool,input)=preparation?;
        let outcome: Result<Value, String> = (|| {
            let (manifest, raw) = read_manifest(Path::new(&dir)).map_err(|e| format!("contrato do fornecedor: {e}"))?;
            if format!("{:x}", Sha256::digest(raw.as_bytes())) != hash { return Err("O contrato do fornecedor mudou depois da aprovação.".into()); }
            let m = mcp(&manifest).ok_or("O fornecedor não declara servidor MCP.")?;
            let mut session=db.with_conn(|c|{
                Self::authorize_call(c,id,"RUNNING")?;
                McpSession::spawn(Path::new(&dir),&m.command,&m.env).map_err(|_|AppError::Unavailable)
            }).map_err(|_|"A chamada não está mais autorizada.".to_string())?;
            session.initialize(OPEN_TIMEOUT)?;
            let args: Value = serde_json::from_str(&input).map_err(|_| "entrada inválida".to_string())?;
            let request=db.with_conn(|c|{
                Self::authorize_call(c,id,"RUNNING")?;
                session.begin_request("tools/call",json!({"name":tool,"arguments":args})).map_err(|_|AppError::Unavailable)
            }).map_err(|_|"A chamada não está mais autorizada.".to_string())?;
            session.wait_response(request,CALL_TIMEOUT,&mut ||db.with_conn(|c|Self::authorize_call(c,id,"RUNNING")).map_err(|_|"Chamada cancelada: autorização revogada ou projeto pausado.".into()))
        })();
        let (status, result, error) = match outcome {
            Ok(r) if r["isError"].as_bool() == Some(true) => ("FAILED", Some(r), Some("A ferramenta respondeu com erro.".to_string())),
            Ok(r) => ("SUCCEEDED", Some(r), None),
            Err(e) => ("FAILED", None, Some(e.chars().take(1900).collect())),
        };
        let mut result_json = result.map(|r| r.to_string());
        if result_json.as_ref().is_some_and(|s| s.len() > MAX_RESULT) { result_json = Some(json!({"truncated": true, "text": result_json.unwrap().chars().take(MAX_RESULT / 2).collect::<String>()}).to_string()); }
        let view = db.with_conn(|c| {
            let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let now = Utc::now().to_rfc3339();
            tx.execute("UPDATE capability_calls SET status=?2,result_json=?3,error=?4,finished_at=?5 WHERE id=?1 AND status='RUNNING'", params![id, status, result_json, error, now])?;
            let call = Self::call(&tx, id)?;
            history::record_change(&tx, "PROJECT_UPDATED", Some(&call.consumer_project_id), Some(&call.agent_id), &format!("Chamada \"{}\" {}", call.tool, if status == "SUCCEEDED" { "concluída" } else { "falhou" }), &now)?;
            tx.commit()?;
            Ok(call)
        })?;
        on_change(id);
        Ok(view)
    }
}
