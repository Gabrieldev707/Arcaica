//! A small MCP client over stdio (newline-delimited JSON-RPC 2.0): start a provider's server in its repository,
//! `initialize`, `tools/list`, `tools/call`, then stop it with everything it started. The command and the
//! environment come only from the provider's contract; `{scratch}` becomes a fresh folder removed afterwards.
use super::project_command::{kill_tree, shell};
use serde_json::{json, Value};
use std::{collections::BTreeMap, io::{BufRead, BufReader, Read, Write}, path::{Path, PathBuf}, process::{Child, ChildStdin, Stdio}, sync::{mpsc, Arc, Mutex}, time::{Duration, Instant}};

pub const PROTOCOL: &str = "2025-06-18";
const MAX_LINE: usize = 1024 * 1024;
const STDERR_TAIL: usize = 4000;

pub struct McpSession {
    child: Child,
    stdin: ChildStdin,
    lines: mpsc::Receiver<String>,
    stderr: Arc<Mutex<String>>,
    scratch: PathBuf,
    next: i64,
    pub server: Value,
}

impl McpSession {
    /// Starts the server and completes the MCP handshake within `timeout`.
    pub fn open(dir: &Path, command: &str, env: &BTreeMap<String, String>, timeout: Duration) -> Result<Self, String> {
        let scratch = std::env::temp_dir().join("arcadia-mcp").join(uuid::Uuid::new_v4().to_string());
        std::fs::create_dir_all(&scratch).map_err(|_| "não foi possível criar a pasta temporária".to_string())?;
        let mut cmd = shell(command);
        cmd.current_dir(dir).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
        for (k, v) in env { cmd.env(k, v.replace("{scratch}", &scratch.to_string_lossy())); }
        let mut child = match cmd.spawn() { Ok(c) => c, Err(e) => { let _ = std::fs::remove_dir_all(&scratch); return Err(format!("não iniciou: {e}")); } };
        let stdin = child.stdin.take().ok_or("sem stdin")?;
        let stdout = child.stdout.take().ok_or("sem stdout")?;
        let mut err_pipe = child.stderr.take().ok_or("sem stderr")?;
        let (tx, lines) = mpsc::channel();
        std::thread::spawn(move || {
            let mut reader = BufReader::new(stdout);
            loop {
                let mut line = String::new();
                match reader.by_ref().take(MAX_LINE as u64).read_line(&mut line) { Ok(0) | Err(_) => break, Ok(_) => { if tx.send(line).is_err() { break; } } }
            }
        });
        let stderr = Arc::new(Mutex::new(String::new()));
        let sink = stderr.clone();
        std::thread::spawn(move || {
            let mut buf = [0u8; 4096];
            while let Ok(n) = err_pipe.read(&mut buf) {
                if n == 0 { break; }
                let mut s = sink.lock().unwrap();
                s.push_str(&String::from_utf8_lossy(&buf[..n]));
                if s.len() > STDERR_TAIL { let cut = s.len() - STDERR_TAIL; let cut = (cut..s.len()).find(|i| s.is_char_boundary(*i)).unwrap_or(s.len()); s.drain(..cut); }
            }
        });
        let mut session = Self { child, stdin, lines, stderr, scratch, next: 1, server: Value::Null };
        let init = session.request("initialize", json!({"protocolVersion": PROTOCOL, "capabilities": {}, "clientInfo": {"name": "arcadia", "version": env!("CARGO_PKG_VERSION")}}), timeout)?;
        session.server = json!({"name": init["serverInfo"]["name"], "version": init["serverInfo"]["version"], "protocolVersion": init["protocolVersion"]});
        session.notify("notifications/initialized")?;
        Ok(session)
    }

    fn send(&mut self, message: &Value) -> Result<(), String> {
        let mut line = message.to_string(); line.push('\n');
        self.stdin.write_all(line.as_bytes()).and_then(|_| self.stdin.flush()).map_err(|_| self.died("o servidor fechou a entrada"))
    }
    fn notify(&mut self, method: &str) -> Result<(), String> { self.send(&json!({"jsonrpc": "2.0", "method": method})) }
    fn died(&self, what: &str) -> String {
        let tail = self.stderr.lock().map(|s| s.trim().to_string()).unwrap_or_default();
        if tail.is_empty() { what.to_string() } else { format!("{what}: {}", tail.chars().rev().take(600).collect::<String>().chars().rev().collect::<String>()) }
    }
    /// One request; the answer with the same id (notifications and other messages are skipped).
    pub fn request(&mut self, method: &str, params: Value, timeout: Duration) -> Result<Value, String> {
        let id = self.next; self.next += 1;
        self.send(&json!({"jsonrpc": "2.0", "id": id, "method": method, "params": params}))?;
        let deadline = Instant::now() + timeout;
        loop {
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() { return Err(format!("o servidor não respondeu a {method} a tempo")); }
            let line = match self.lines.recv_timeout(left) {
                Ok(line) => line,
                Err(mpsc::RecvTimeoutError::Timeout) => return Err(format!("o servidor não respondeu a {method} a tempo")),
                Err(mpsc::RecvTimeoutError::Disconnected) => return Err(self.died("o servidor encerrou")),
            };
            let Ok(message) = serde_json::from_str::<Value>(line.trim()) else { continue };   // a stray log line on stdout
            if message["id"] != json!(id) { continue; }
            if let Some(error) = message.get("error") { return Err(format!("erro MCP: {}", error["message"].as_str().unwrap_or("desconhecido"))); }
            return Ok(message["result"].clone());
        }
    }
    pub fn list_tools(&mut self, timeout: Duration) -> Result<Vec<Value>, String> {
        let result = self.request("tools/list", json!({}), timeout)?;
        Ok(result["tools"].as_array().cloned().unwrap_or_default().into_iter().take(64)
            .map(|t| json!({"name": t["name"], "description": t["description"].as_str().map(|d| d.chars().take(300).collect::<String>()), "inputSchema": t["inputSchema"]})).collect())
    }
    pub fn call_tool(&mut self, name: &str, arguments: &Value, timeout: Duration) -> Result<Value, String> {
        self.request("tools/call", json!({"name": name, "arguments": arguments}), timeout)
    }
}
impl Drop for McpSession {
    fn drop(&mut self) {
        kill_tree(&mut self.child);
        let _ = std::fs::remove_dir_all(&self.scratch);
    }
}
