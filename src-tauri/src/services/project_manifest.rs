//! Project contract: `.arcadia/project.json` inside a repository.
//!
//! Arcádia reads the manifest; the repository never depends on Arcádia. Discovery walks the direct children of a
//! root folder (e.g. `C:\Dev`), importing links one manifest to one Project in the manifest's room, and health
//! answers "is it alive?" from what the manifest declares (a local port or a localhost URL), without ever
//! running anything from the repository.
use crate::domain::{valid_name, AppError, AppResult, Project};
use crate::repositories::{history, project};
use crate::services::ProjectService;
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{collections::BTreeMap, net::{SocketAddr, TcpStream}, path::{Path, PathBuf}, time::Duration};

pub const SCHEMA: &str = "arcadia.project.v1";
const MAX_MANIFEST_BYTES: u64 = 65_536;
const MAX_CHILDREN: usize = 600;
const ROOMS: [&str; 5] = ["COMMAND", "LAB", "WORKSHOP", "ACADEMY", "STUDIO"];
const SKIP: [&str; 6] = ["node_modules", "target", ".git", "$recycle.bin", "system volume information", "dist"];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ManifestHealth {
    #[serde(default)] pub port: Option<u16>,
    #[serde(default)] pub url: Option<String>,
    /// Informative only (shown to the user); process inspection is not performed.
    #[serde(default)] pub process: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProjectManifest {
    pub schema: String,
    pub id: String,
    pub name: String,
    pub room: String,
    #[serde(default)] pub kind: Option<String>,
    #[serde(default)] pub description: Option<String>,
    /// Shown as quick actions later; never executed by discovery, import or health.
    #[serde(default)] pub commands: BTreeMap<String, Option<String>>,
    #[serde(default)] pub health: Option<ManifestHealth>,
    #[serde(default)] pub capabilities: Option<ManifestCapabilities>,
    #[serde(default)] pub events: Option<String>,
}

/// What a project offers the others (`provides`) and what it looks for (`needs`), as capability keys such as
/// `world.synthetic`. `mcp` is how a provider serves them: a stdio MCP server started in the repository (only after
/// the user approves the link, and again for each call). `{scratch}` in `env` is a fresh folder per session.
#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct ManifestCapabilities {
    #[serde(default)] pub provides: Vec<String>,
    #[serde(default)] pub needs: Vec<String>,
    #[serde(default)] pub mcp: Option<ManifestMcp>,
}
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct ManifestMcp {
    pub command: String,
    #[serde(default)] pub env: BTreeMap<String, String>,
    /// Per capability, the MCP tools it covers. A capability left out covers every tool of the server.
    #[serde(default)] pub tools: BTreeMap<String, Vec<String>>,
}
pub fn valid_capability(key: &str) -> bool {
    (1..=64).contains(&key.len()) && key.split(['.', '-', '_']).all(|part| !part.is_empty() && part.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()))
}
fn validate_capabilities(c: &ManifestCapabilities) -> Result<(), String> {
    for (name, list) in [("provides", &c.provides), ("needs", &c.needs)] {
        if list.len() > 32 { return Err(format!("capabilities.{name}: até 32")); }
        if let Some(bad) = list.iter().find(|k| !valid_capability(k)) { return Err(format!("capabilities.{name}: \"{bad}\" inválida (ex.: world.synthetic)")); }
        if list.iter().collect::<std::collections::BTreeSet<_>>().len() != list.len() { return Err(format!("capabilities.{name}: repetida")); }
    }
    if let Some(m) = &c.mcp {
        if m.command.trim().is_empty() || m.command.len() > 600 || m.command.chars().any(|ch| ch.is_control()) { return Err("capabilities.mcp.command inválido (até 600 caracteres)".into()); }
        if m.env.len() > 16 || m.env.iter().any(|(k, v)| k.is_empty() || k.len() > 64 || !k.bytes().all(|b| b.is_ascii_uppercase() || b.is_ascii_digit() || b == b'_') || v.len() > 300 || v.chars().any(|ch| ch.is_control())) {
            return Err("capabilities.mcp.env inválido (nomes A-Z0-9_, valores até 300)".into());
        }
        if m.tools.keys().any(|k| !c.provides.contains(k)) { return Err("capabilities.mcp.tools só para capacidades em provides".into()); }
        if m.tools.values().any(|t| t.is_empty() || t.len() > 32 || t.iter().any(|n| n.is_empty() || n.len() > 64)) { return Err("capabilities.mcp.tools inválido".into()); }
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredProject {
    pub dir_path: String,
    pub folder: String,
    /// READY (valid, not linked), LINKED (already a Project), INVALID (manifest present but rejected),
    /// NONE (a folder without a contract: the UI may offer to create one).
    pub status: &'static str,
    pub manifest: Option<ProjectManifest>,
    pub error: Option<String>,
    pub project_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectSource {
    pub project_id: String,
    pub manifest_key: String,
    pub dir_path: String,
    pub room_key: String,
    pub health_status: String,
    pub health_detail: Option<String>,
    pub health_checked_at: Option<String>,
    pub manifest: ProjectManifest,
    /// Contract commands waiting for the user's approval (asked by the user or by the project's Agent).
    pub pending_commands: i64,
}

fn valid_key(id: &str) -> bool {
    (1..=64).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-' || b == b'_')
        && !id.starts_with('-')
}

/// Only loopback HTTP(S) URLs: health never reaches the network.
fn local_url(url: &str) -> bool {
    let Ok(u) = url::Url::parse(url) else { return false };
    matches!(u.scheme(), "http" | "https") && matches!(u.host_str(), Some("localhost") | Some("127.0.0.1") | Some("[::1]"))
        && u.username().is_empty() && u.password().is_none()
}

pub fn validate(m: &ProjectManifest) -> Result<(), String> {
    if m.schema != SCHEMA { return Err(format!("schema deve ser \"{SCHEMA}\"")); }
    if !valid_key(&m.id) { return Err("id deve ter só letras minúsculas, números, - ou _ (até 64)".into()); }
    if !valid_name(&m.name) { return Err("name inválido (1 a 120 caracteres)".into()); }
    if !ROOMS.contains(&m.room.as_str()) { return Err(format!("room deve ser um de {}", ROOMS.join(", "))); }
    if m.kind.as_ref().is_some_and(|k| k.len() > 60) || m.description.as_ref().is_some_and(|d| d.chars().count() > 600) {
        return Err("kind/description longos demais".into());
    }
    if m.commands.len() > 20 || m.commands.iter().any(|(k, v)| k.is_empty() || k.len() > 40 || v.as_ref().is_some_and(|c| c.len() > 400)) {
        return Err("commands inválidos (até 20, nomes até 40 caracteres)".into());
    }
    if let Some(h) = &m.health {
        if h.port == Some(0) { return Err("health.port inválida".into()); }
        if h.url.as_ref().is_some_and(|u| !local_url(u)) { return Err("health.url precisa ser http(s)://localhost".into()); }
        if h.process.as_ref().is_some_and(|p| p.is_empty() || p.len() > 80) { return Err("health.process inválido".into()); }
    }
    if m.events.as_ref().is_some_and(|e| e.len() > 200 || e.contains("..")) { return Err("events inválido".into()); }
    if let Some(c) = &m.capabilities { validate_capabilities(c)?; }
    Ok(())
}

fn manifest_path(dir: &Path) -> PathBuf { dir.join(".arcadia").join("project.json") }

/// Read + parse + validate one manifest. Err carries a message for the user.
pub fn read_manifest(dir: &Path) -> Result<(ProjectManifest, String), String> {
    let path = manifest_path(dir);
    let meta = std::fs::metadata(&path).map_err(|_| "sem .arcadia/project.json".to_string())?;
    if !meta.is_file() || meta.len() > MAX_MANIFEST_BYTES { return Err("project.json grande demais ou inválido".into()); }
    let raw = std::fs::read_to_string(&path).map_err(|_| "não foi possível ler project.json".to_string())?;
    let manifest: ProjectManifest = serde_json::from_str(raw.trim_start_matches('\u{feff}')).map_err(|e| format!("JSON inválido: {e}"))?;
    validate(&manifest)?;
    Ok((manifest, raw))
}

fn canonical_dir(dir: &str) -> AppResult<PathBuf> {
    if dir.trim().is_empty() || dir.len() > 1024 { return Err(AppError::InvalidInput); }
    let path = std::fs::canonicalize(dir).map_err(|_| AppError::InvalidInput)?;
    if !path.is_dir() { return Err(AppError::InvalidInput); }
    Ok(path)
}
fn display(path: &Path) -> String {
    let s = path.to_string_lossy().to_string();
    s.strip_prefix(r"\\?\").map(str::to_string).unwrap_or(s)
}

fn source_by_dir(conn: &Connection, dir: &str) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT project_id FROM project_manifests WHERE dir_path=?1", [dir], |r| r.get(0)).optional()
}

pub struct ProjectManifestService;

impl ProjectManifestService {
    /// The root itself and each direct child folder. Never recurses deeper, never follows into tool folders.
    pub fn discover(conn: &Connection, root: &str) -> AppResult<Vec<DiscoveredProject>> {
        let root = canonical_dir(root)?;
        let mut dirs = vec![root.clone()];
        let entries = std::fs::read_dir(&root).map_err(|_| AppError::InvalidInput)?;
        for entry in entries.flatten().take(MAX_CHILDREN) {
            let Ok(kind) = entry.file_type() else { continue };
            if !kind.is_dir() || kind.is_symlink() { continue; }
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if name.starts_with('.') || SKIP.contains(&name.as_str()) { continue; }
            dirs.push(entry.path());
        }
        let mut out = Vec::new();
        for dir in dirs {
            let shown = display(&dir);
            let folder = dir.file_name().map(|f| f.to_string_lossy().to_string()).unwrap_or_else(|| shown.clone());
            let linked = source_by_dir(conn, &shown)?;
            let has_file = manifest_path(&dir).exists();
            let item = match read_manifest(&dir) {
                Ok((manifest, _)) => DiscoveredProject { status: if linked.is_some() { "LINKED" } else { "READY" }, manifest: Some(manifest), error: None, project_id: linked, dir_path: shown, folder },
                Err(error) if has_file => DiscoveredProject { status: "INVALID", manifest: None, error: Some(error), project_id: linked, dir_path: shown, folder },
                Err(_) => {
                    if dir == root { continue; }                     // the root without a contract is not a project
                    DiscoveredProject { status: "NONE", manifest: None, error: None, project_id: linked, dir_path: shown, folder }
                }
            };
            out.push(item);
        }
        out.sort_by(|a, b| (a.status == "NONE").cmp(&(b.status == "NONE")).then(a.folder.to_lowercase().cmp(&b.folder.to_lowercase())));
        Ok(out)
    }

    /// Link a repository: creates the Project in the manifest's room, or refreshes the linked one (name, room).
    pub fn import(conn: &mut Connection, dir: &str) -> AppResult<Project> {
        let path = canonical_dir(dir)?;
        let shown = display(&path);
        let (manifest, raw) = read_manifest(&path).map_err(|_| AppError::InvalidInput)?;
        let hash = format!("{:x}", Sha256::digest(raw.as_bytes()));
        let canonical_json = serde_json::to_string(&manifest).map_err(|_| AppError::InvalidInput)?;
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let room_id: String = tx.query_row("SELECT id FROM rooms WHERE key=?1", [&manifest.room], |r| r.get(0)).map_err(|_| AppError::InvalidInput)?;
        // An archived project lets go of its contract: the id and the folder can be imported again as a new project.
        tx.execute("DELETE FROM project_manifests WHERE project_id IN (SELECT id FROM projects WHERE status='ARCHIVED') AND (manifest_key=?1 OR dir_path=?2)", params![manifest.id, shown])?;
        let by_key: Option<(String, String)> = tx.query_row("SELECT project_id,dir_path FROM project_manifests WHERE manifest_key=?1", [&manifest.id], |r| Ok((r.get(0)?, r.get(1)?))).optional()?;
        let by_dir: Option<String> = tx.query_row("SELECT project_id FROM project_manifests WHERE dir_path=?1", [&shown], |r| r.get(0)).optional()?;
        // One manifest id = one project; a folder cannot be claimed by two manifest ids.
        if let (Some((key_project, _)), Some(dir_project)) = (&by_key, &by_dir) { if key_project != dir_project { return Err(AppError::Conflict); } }
        if by_key.is_none() && by_dir.is_some() { return Err(AppError::Conflict); }
        let now = Utc::now().to_rfc3339();
        let project_id = match &by_key {
            Some((project_id, _)) => {
                let current = project::get(&tx, project_id)?.ok_or(AppError::NotFound)?;
                if current.status == "ARCHIVED" { return Err(AppError::Conflict); }
                let assigned = project::assigned_home_rooms(&tx, project_id)?;
                let mut rooms = vec![room_id.clone()];
                for r in assigned { if !rooms.contains(&r) { rooms.push(r); } }   // agents' home rooms stay attached
                if rooms.len() > 5 { return Err(AppError::Conflict); }
                project::update_details(&tx, project_id, manifest.name.trim(), Some(&room_id), &rooms, &now)?;
                tx.execute("UPDATE project_manifests SET dir_path=?2,room_key=?3,manifest_hash=?4,manifest_json=?5,updated_at=?6 WHERE project_id=?1",
                    params![project_id, shown, manifest.room, hash, canonical_json, now])?;
                history::record_change(&tx, "PROJECT_UPDATED", Some(project_id), None, "Contrato do projeto relido", &now)?;
                project_id.clone()
            }
            None => {
                let created = ProjectService::create_in(&tx, &manifest.name, &[room_id.clone()], Some(&room_id))?;
                tx.execute("INSERT INTO project_manifests(project_id,manifest_key,dir_path,room_key,manifest_hash,manifest_json,imported_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?7)",
                    params![created.id, manifest.id, shown, manifest.room, hash, canonical_json, now])?;
                history::record_change(&tx, "PROJECT_UPDATED", Some(&created.id), None, "Projeto importado do contrato .arcadia/project.json", &now)?;
                created.id
            }
        };
        tx.commit()?;
        ProjectService::get(conn, &project_id)
    }

    pub fn list(conn: &Connection) -> AppResult<Vec<ProjectSource>> {
        let mut stmt = conn.prepare("SELECT s.project_id,s.manifest_key,s.dir_path,s.room_key,s.health_status,s.health_detail,s.health_checked_at,s.manifest_json,(SELECT count(*) FROM project_command_runs c WHERE c.project_id=s.project_id AND c.status='PENDING_APPROVAL') FROM project_manifests s JOIN projects p ON p.id=s.project_id WHERE p.status!='ARCHIVED' ORDER BY s.dir_path")?;
        let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, String>(3)?, r.get::<_, String>(4)?, r.get::<_, Option<String>>(5)?, r.get::<_, Option<String>>(6)?, r.get::<_, String>(7)?, r.get::<_, i64>(8)?)))?;
        let mut out = Vec::new();
        for row in rows {
            let (project_id, manifest_key, dir_path, room_key, health_status, health_detail, health_checked_at, json, pending_commands) = row?;
            let Ok(manifest) = serde_json::from_str::<ProjectManifest>(&json) else { continue };
            out.push(ProjectSource { project_id, manifest_key, dir_path, room_key, health_status, health_detail, health_checked_at, manifest, pending_commands });
        }
        Ok(out)
    }

    /// One observation per linked repository: folder present? declared port/URL answering on this machine?
    /// Pure observation (connect / HEAD-like GET with short timeouts); nothing is started or killed.
    pub fn probe(source: &ProjectSource) -> (&'static str, String) {
        if !Path::new(&source.dir_path).join(".arcadia").join("project.json").exists() {
            return ("MISSING", "Pasta ou contrato não encontrado".into());
        }
        let Some(h) = &source.manifest.health else { return ("UNKNOWN", "O contrato não declara como verificar".into()) };
        if let Some(port) = h.port {
            let ok = ["127.0.0.1", "[::1]"].iter().any(|host| format!("{host}:{port}").parse::<SocketAddr>().is_ok_and(|a| TcpStream::connect_timeout(&a, Duration::from_millis(350)).is_ok()));
            if ok { return ("ONLINE", format!("Porta {port} respondendo")); }
            if h.url.is_none() { return ("OFFLINE", format!("Nada escutando na porta {port}")); }
        }
        if let Some(url) = &h.url {
            let client = reqwest::blocking::Client::builder().timeout(Duration::from_millis(1500)).redirect(reqwest::redirect::Policy::none()).build();
            return match client.ok().and_then(|c| c.get(url).send().ok()) {
                Some(r) if !r.status().is_server_error() => ("ONLINE", format!("{url} → {}", r.status().as_u16())),
                Some(r) => ("OFFLINE", format!("{url} → {}", r.status().as_u16())),
                None => ("OFFLINE", format!("{url} não respondeu")),
            };
        }
        ("UNKNOWN", h.process.as_ref().map(|p| format!("Processo declarado: {p} (não verificado)")).unwrap_or_else(|| "Sem porta ou URL declarada".into()))
    }

    /// Probe every linked repository and store the result; returns the fresh list.
    pub fn check_health(conn: &mut Connection) -> AppResult<Vec<ProjectSource>> {
        let sources = Self::list(conn)?;
        let now = Utc::now().to_rfc3339();
        let results: Vec<_> = sources.iter().map(|s| (s.project_id.clone(), Self::probe(s))).collect();
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        for (id, (status, detail)) in &results {
            tx.execute("UPDATE project_manifests SET health_status=?2,health_detail=?3,health_checked_at=?4 WHERE project_id=?1", params![id, status, detail, now])?;
        }
        tx.commit()?;
        Self::list(conn)
    }

    /// Write a starter contract into a repository that has none (explicit user action only). Never overwrites.
    pub fn create_manifest(dir: &str, manifest: &ProjectManifest) -> AppResult<String> {
        validate(manifest).map_err(|_| AppError::InvalidInput)?;
        let path = canonical_dir(dir)?;
        let file = manifest_path(&path);
        if file.exists() { return Err(AppError::Conflict); }
        std::fs::create_dir_all(file.parent().ok_or(AppError::InvalidInput)?).map_err(|_| AppError::InvalidInput)?;
        let body = serde_json::to_string_pretty(manifest).map_err(|_| AppError::InvalidInput)?;
        let mut options = std::fs::OpenOptions::new(); options.write(true).create_new(true);
        use std::io::Write;
        let mut handle = options.open(&file).map_err(|_| AppError::Conflict)?;
        handle.write_all(body.as_bytes()).and_then(|_| handle.write_all(b"\n")).map_err(|_| AppError::InvalidInput)?;
        Ok(display(&file))
    }
}
