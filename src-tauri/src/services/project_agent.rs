//! The Agent of a linked repository: one per Project, living in the Project's room. It reads only its own
//! repository (read-only, bounded, secrets and build folders hidden) and can ask for a command from the contract,
//! which still waits for the user's approval of the exact line (see `project_command`).
use crate::domain::{Agent, AppError, AppResult};
use crate::repositories::{agent, history, permission};
use crate::services::project_manifest::ProjectManifest;
use rusqlite::{Connection, OptionalExtension, TransactionBehavior};
use serde_json::{json, Value};
use std::{fs, path::{Component, Path, PathBuf}};
use uuid::Uuid;
use crate::infrastructure::filesystem::{self,SafePath};

/// Default rules of a project Agent: reading its repository is allowed; asking for a command is marked ASK
/// because the command card is the approval. Messages to other Agents flow (all logged); ASK holds each one.
const DEFAULT_RULES: &[(&str, &str)] = &[
    ("project.read", "ALLOW"), ("repo.overview", "ALLOW"), ("repo.list", "ALLOW"), ("repo.read", "ALLOW"),
    ("command.runs", "ALLOW"), ("command.request", "ASK"),
    ("agent.directory", "ALLOW"), ("agent.inbox", "ALLOW"), ("agent.message", "ALLOW"),
    ("capability.links", "ALLOW"), ("capability.calls", "ALLOW"), ("capability.call", "ASK"),
];
const HIDDEN_DIRS: &[&str] = &[".git", "node_modules", "target", ".venv", "venv", "__pycache__", ".next", "dist", "build", ".idea", ".vs", ".gradle"];
const MAX_ENTRIES: usize = 200;
const MAX_FILE_BYTES: u64 = 2 * 1024 * 1024;
const READ_BYTES: usize = 12_000;
pub const MAX_ARG: usize = 200;

fn secret(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    n.starts_with(".env") || n.starts_with("id_rsa") || n.starts_with("id_ed25519") || n.contains("secret") || n.contains("credential")
        || [".pem", ".key", ".pfx", ".p12", ".keystore", ".jks", ".sqlite", ".db"].iter().any(|ext| n.ends_with(ext))
        || n == "token.json" || n == ".npmrc" || n == ".pypirc" || n == ".netrc"
}
fn hidden(name: &str) -> bool { HIDDEN_DIRS.iter().any(|h| h.eq_ignore_ascii_case(name)) || secret(name) }

/// The repository of an ACTIVE project with a contract: (folder, contract).
fn repository(conn: &Connection, project_id: &str) -> AppResult<(PathBuf, ProjectManifest)> {
    let (dir, raw): (String, String) = conn.query_row(
        "SELECT m.dir_path,m.manifest_json FROM project_manifests m JOIN projects p ON p.id=m.project_id WHERE m.project_id=?1 AND p.status='ACTIVE'",
        [project_id], |r| Ok((r.get(0)?, r.get(1)?))).optional()?.ok_or(AppError::Unavailable)?;
    let manifest = serde_json::from_str(&raw).map_err(|_| AppError::InvalidState)?;
    Ok((PathBuf::from(dir), manifest))
}

/// A path the model or the UI gave, relative to the repository root. Refused: absolute paths, `..`, hidden
/// build folders, secret-looking names, and anything that resolves (through links) outside the repository.
pub fn resolve(root: &Path, rel: &str) -> AppResult<PathBuf> {
    let rel = rel.trim();
    if rel.len() > MAX_ARG || rel.chars().any(|c| c.is_control()) || rel.contains(':') || rel.starts_with(['/', '\\']) { return Err(AppError::PermissionDenied); }
    let mut path = root.to_path_buf();
    for part in rel.split(['/', '\\']).filter(|p| !p.is_empty() && *p != ".") {
        if part == ".." || hidden(part) { return Err(AppError::PermissionDenied); }
        path.push(part);
    }
    if Path::new(rel).components().any(|c| matches!(c, Component::Prefix(_) | Component::RootDir | Component::ParentDir)) { return Err(AppError::PermissionDenied); }
    let base = fs::canonicalize(root).map_err(|_| AppError::Unavailable)?;
    let real = fs::canonicalize(&path).map_err(|_| AppError::NotFound)?;
    if !real.starts_with(&base) { return Err(AppError::PermissionDenied); }
    let is_dir=fs::metadata(&real).map_err(|_|AppError::NotFound)?.is_dir();
    let guard=filesystem::open_checked(&path,is_dir)?;
    Ok(guard.path)
}

fn entries(dir: &SafePath) -> AppResult<Vec<Value>> {
    let mut out: Vec<(bool, String, u64)> = fs::read_dir(&dir.path).map_err(|_| AppError::NotFound)?.filter_map(Result::ok).filter_map(|e| {
        let name = e.file_name().to_string_lossy().to_string();
        if hidden(&name) { return None; }
        let meta = e.metadata().ok()?;
        let _guard=dir.child(&name,meta.is_dir()).ok()?;
        Some((meta.is_dir(), name, if meta.is_dir() { 0 } else { meta.len() }))
    }).collect();
    out.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.to_lowercase().cmp(&b.1.to_lowercase())));
    Ok(out.into_iter().take(MAX_ENTRIES).map(|(is_dir, name, bytes)| if is_dir { json!({"kind": "DIR", "name": name}) } else { json!({"kind": "FILE", "name": name, "bytes": bytes}) }).collect())
}

fn text_head(root:&Path,relative:&str,limit:usize)->AppResult<(String,bool)> {
    // Validate policy and hold every ancestor through the read; never reopen the resolved path.
    resolve(root,relative)?;
    let root=filesystem::open_checked(root,true)?;
    let normalized=relative.replace('\\',"/");
    let mut file=root.child(&normalized,false)?;
    if file.size()?>MAX_FILE_BYTES{return Err(AppError::InvalidInput);}
    let mut buf=file.read_prefix(limit+1)?;
    if buf.contains(&0){return Err(AppError::InvalidInput);}
    let truncated=buf.len()>limit;buf.truncate(limit);
    let mut text=String::from_utf8_lossy(&buf).to_string();
    if truncated {while text.ends_with('\u{FFFD}') {text.pop();}}
    Ok((text,truncated))
}

pub struct ProjectAgentService;
impl ProjectAgentService {
    /// The project's Agent, if it has one.
    pub fn for_project(conn: &Connection, project_id: &str) -> AppResult<Option<Agent>> {
        crate::domain::validation::id(project_id)?;
        let id: Option<String> = conn.query_row("SELECT id FROM agents WHERE project_id=?1 AND status<>'ARCHIVED' ORDER BY created_at LIMIT 1", [project_id], |r| r.get(0)).optional()?;
        Ok(match id { Some(id) => agent::get(conn, &id)?, None => None })
    }

    /// Gives a linked repository its Agent (explicit user action). Returns the existing one when there is one.
    pub fn ensure(conn: &mut Connection, project_id: &str) -> AppResult<(Agent, bool)> {
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if let Some(found) = Self::for_project(&tx, project_id)? { return Ok((found, false)); }
        let (_, manifest) = repository(&tx, project_id)?;
        let room: String = tx.query_row("SELECT default_room_id FROM projects WHERE id=?1", [project_id], |r| r.get(0)).map_err(|_| AppError::NotFound)?;
        let name: String = manifest.name.trim().chars().take(120).collect();
        let role: String = match manifest.description.as_deref().map(str::trim).filter(|d| !d.is_empty()) {
            Some(d) => format!("Agente do projeto: {}", d.chars().take(100).collect::<String>()),
            None => "Agente do projeto".into(),
        };
        let created = super::AgentService::create_in_tx(&tx, &name, &role, Some(project_id), Some(&room))?;
        super::EmbodimentService::ensure_in_tx(&tx, &created.id)?;   // its one robot in the room
        let now = chrono::Utc::now().to_rfc3339();
        for (key, decision) in DEFAULT_RULES {
            permission::insert_rule(&tx, &Uuid::new_v4().to_string(), Some(&created.id), None, key, "", decision, "USER", &now)?;
        }
        history::record_change(&tx, "AGENT_UPDATED", Some(project_id), Some(&created.id), "Agente ligado ao repositório do projeto", &now)?;
        tx.commit()?;
        Ok((created, true))
    }

    /// Contract, top-level folder, README head and git branch of the Agent's own repository.
    pub fn overview(conn: &Connection, project_id: &str) -> AppResult<Vec<Value>> {
        let (root, m) = repository(conn, project_id)?;
        if !root.is_dir() { return Err(AppError::Unavailable); }
        let branch = filesystem::open_checked(&root,true).ok().and_then(|g|g.child(".git/HEAD",false).ok()).and_then(|mut f|f.read_prefix(256).ok()).and_then(|b|String::from_utf8(b).ok()).and_then(|h| h.trim().strip_prefix("ref: refs/heads/").map(str::to_string));
        let commands: serde_json::Map<String, Value> = m.commands.iter().filter_map(|(k, v)| v.as_ref().map(|line| (k.clone(), json!(line)))).collect();
        let mut items = vec![json!({"kind": "CONTRACT", "name": m.name, "room": m.room, "projectKind": m.kind, "description": m.description, "commands": commands, "gitBranch": branch})];
        if let Some(readme) = ["README.md", "readme.md", "README.MD", "README", "README.txt"].iter().map(|n| root.join(n)).find(|p| p.is_file()) {
            if let Ok((text, truncated)) = text_head(&root,readme.file_name().and_then(|n|n.to_str()).unwrap_or("README.md"),3000) { items.push(json!({"kind": "README", "content": text, "truncated": truncated})); }
        }
        items.push(json!({"kind": "FOLDER", "path": "", "entries": entries(&filesystem::open_checked(&root,true)?)?}));
        Ok(items)
    }
    pub fn list(conn: &Connection, project_id: &str, rel: &str) -> AppResult<Vec<Value>> {
        let (root, _) = repository(conn, project_id)?;
        let dir = if rel.trim().is_empty() || rel.trim() == "." { fs::canonicalize(&root).map_err(|_| AppError::Unavailable)? } else { resolve(&root, rel)? };
        if !dir.is_dir() { return Err(AppError::InvalidInput); }
        Ok(vec![json!({"kind": "FOLDER", "path": rel.trim(), "entries": entries(&filesystem::open_checked(&dir,true)?)?})])
    }
    pub fn read(conn: &Connection, project_id: &str, rel: &str) -> AppResult<Vec<Value>> {
        let (root, _) = repository(conn, project_id)?;
        if rel.trim().is_empty() { return Err(AppError::InvalidInput); }
        let path = resolve(&root, rel)?;
        let bytes = fs::metadata(&path).map_err(|_| AppError::NotFound)?.len();
        let (content, truncated) = text_head(&root,rel,READ_BYTES)?;
        Ok(vec![json!({"kind": "FILE", "path": rel.trim(), "bytes": bytes, "truncated": truncated, "content": content})])
    }
    /// The project's latest contract command runs, newest first, with the end of their output.
    pub fn runs(conn: &Connection, project_id: &str) -> AppResult<Vec<Value>> {
        Ok(super::ProjectCommandService::list(conn, project_id, 6)?.into_iter().map(|r| {
            let tail: String = { let chars: Vec<char> = r.output_tail.chars().collect(); chars[chars.len().saturating_sub(1500)..].iter().collect() };
            json!({"kind": "COMMAND_RUN", "id": r.id, "command": r.command_key, "status": r.status, "exitCode": r.exit_code, "requestedBy": r.requested_by, "createdAt": r.created_at, "outputTail": tail})
        }).collect())
    }
}
