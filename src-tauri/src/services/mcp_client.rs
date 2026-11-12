//! A small MCP client over stdio (newline-delimited JSON-RPC 2.0): start a provider's server in its repository,
//! `initialize`, `tools/list`, `tools/call`, then stop it with everything it started. The command and the
//! environment come only from the provider's contract; `{scratch}` becomes a fresh folder removed afterwards.
use crate::infrastructure::process_tree::{OwnedProcess,ProcessInput};
use serde_json::{json, Value};
use std::{collections::BTreeMap, io::{BufRead, BufReader, Read, Write}, path::{Path, PathBuf}, sync::{mpsc, Arc, Mutex}, time::{Duration, Instant}};

pub const PROTOCOL: &str = "2025-06-18";
const MAX_LINE: usize = 1024 * 1024;
const STDERR_TAIL: usize = 4000;

pub struct McpSession {
    child: OwnedProcess,
    stdin: ProcessInput,
    lines: mpsc::Receiver<String>,
    stderr: Arc<Mutex<String>>,
    scratch: PathBuf,
    next: i64,
    overflow: Arc<std::sync::atomic::AtomicBool>,
    pub server: Value,
}

impl McpSession {
    /// Starts the server and completes the MCP handshake within `timeout`.
    pub fn spawn(dir: &Path, command: &str, env: &BTreeMap<String, String>) -> Result<Self, String> {
        let scratch = std::env::temp_dir().join("arcadia-mcp").join(uuid::Uuid::new_v4().to_string());
        std::fs::create_dir_all(&scratch).map_err(|_| "não foi possível criar a pasta temporária".to_string())?;
        let environment=env.iter().map(|(k,v)|(k.clone(),v.replace("{scratch}",&scratch.to_string_lossy()))).collect();
        let mut child = match OwnedProcess::spawn(command,dir,&environment) {Ok(c)=>c,Err(e)=>{let _=std::fs::remove_dir_all(&scratch);return Err(format!("não iniciou: {e}"));}};
        let stdin = child.stdin.take().ok_or("sem stdin")?;
        let stdout = child.stdout.take().ok_or("sem stdout")?;
        let mut err_pipe = child.stderr.take().ok_or("sem stderr")?;
        let (tx, lines) = mpsc::sync_channel(8);
        let overflow=Arc::new(std::sync::atomic::AtomicBool::new(false));
        let exceeded=overflow.clone();
        std::thread::spawn(move || {
            let mut reader = BufReader::new(stdout);
            let mut total=0usize;
            loop {
                let mut line = String::new();
                match reader.by_ref().take(MAX_LINE as u64 + 1).read_line(&mut line) {
                    Ok(0)|Err(_)=>break,
                    Ok(n)=>{total=total.saturating_add(n);if n>MAX_LINE||total>8*MAX_LINE||tx.try_send(line).is_err(){exceeded.store(true,std::sync::atomic::Ordering::Release);break;}}
                }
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
        Ok(Self { child, stdin, lines, stderr, scratch, next: 1, overflow, server: Value::Null })
    }
    pub fn open(dir:&Path,command:&str,env:&BTreeMap<String,String>,timeout:Duration)->Result<Self,String>{
        let mut session=Self::spawn(dir,command,env)?;session.initialize(timeout)?;Ok(session)
    }
    pub fn initialize(&mut self,timeout:Duration)->Result<(),String>{
        let init=self.request("initialize",json!({"protocolVersion":PROTOCOL,"capabilities":{},"clientInfo":{"name":"arcadia","version":env!("CARGO_PKG_VERSION")}}),timeout)?;
        self.server=json!({"name":init["serverInfo"]["name"],"version":init["serverInfo"]["version"],"protocolVersion":init["protocolVersion"]});
        self.notify("notifications/initialized")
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
        let id=self.begin_request(method,params)?;
        self.wait_response(id,timeout,&mut ||Ok(()))
    }
    pub fn begin_request(&mut self,method:&str,params:Value)->Result<i64,String>{
        let id=self.next;self.next+=1;
        self.send(&json!({"jsonrpc":"2.0","id":id,"method":method,"params":params}))?;Ok(id)
    }
    pub fn wait_response(&mut self,id:i64,timeout:Duration,guard:&mut dyn FnMut()->Result<(),String>)->Result<Value,String>{
        let deadline = Instant::now() + timeout;
        loop {
            guard()?;
            if self.overflow.load(std::sync::atomic::Ordering::Acquire){return Err("O servidor excedeu os limites de saída MCP.".into());}
            let left = deadline.saturating_duration_since(Instant::now());
            if left.is_zero() { return Err(format!("o servidor não respondeu a requisição a tempo")); }
            let line = match self.lines.recv_timeout(left.min(Duration::from_millis(50))) {
                Ok(line) => line,
                Err(mpsc::RecvTimeoutError::Timeout) => continue,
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
        self.child.terminate();
        let _ = std::fs::remove_dir_all(&self.scratch);
    }
}
#[cfg(test)]
mod tests {
 use super::*;
 #[test]
 fn oversized_and_flooded_stdout_fail_within_the_deadline(){
  let root=tempfile::tempdir().unwrap();
  for script in ["import sys,time;sys.stdout.write('x'*1048580);sys.stdout.flush();time.sleep(5)","import sys,time;sys.stdout.write(('{}\\n')*10000);sys.stdout.flush();time.sleep(5)"] {
   let start=Instant::now();
   let result=McpSession::open(root.path(),&format!("python -c \"{script}\""),&Default::default(),Duration::from_secs(2));
   assert!(result.is_err());assert!(start.elapsed()<Duration::from_secs(4));
  }
 }
}
