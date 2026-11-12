//! Process ownership, bounded output and lifecycle for approved contract commands.
use super::project_command::{current_command, ProjectCommandService};
use super::CommandRun;
use crate::{
    db::Db,
    domain::{AppError, AppResult},
    infrastructure::process_tree::OwnedProcess,
    repositories::project_command as repo,
};
use chrono::Utc;
use rusqlite::TransactionBehavior;
use std::{
    collections::HashMap,
    io::Read,
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};
const TAIL_BYTES: usize = 65_536;
/// Keeps the last `TAIL_BYTES` of a process' combined output, cut on a char boundary.
#[derive(Default)]
struct Tail(Vec<u8>);
impl Tail {
    fn push(&mut self, bytes: &[u8]) {
        self.0.extend_from_slice(bytes);
        if self.0.len() > TAIL_BYTES {
            let cut = self.0.len() - TAIL_BYTES;
            self.0.drain(..cut);
        }
    }
    fn text(&self) -> String {
        let s = String::from_utf8_lossy(&self.0).to_string();
        let text: String = s
            .chars()
            .filter(|c| *c == '\n' || *c == '\t' || !c.is_control())
            .collect();
        let mut start = text.len().saturating_sub(TAIL_BYTES);
        while !text.is_char_boundary(start) {
            start += 1;
        }
        text[start..].to_owned()
    }
}

/// Runs approved commands on worker threads. One instance per app (managed state); cheap to clone.
#[derive(Clone, Default)]
pub struct ProjectCommandRunner {
    stops: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>,
}

impl ProjectCommandRunner {
    pub fn is_running(&self, id: &str) -> bool {
        self.stops
            .lock()
            .map(|m| m.contains_key(id))
            .unwrap_or(false)
    }

    /// Ask a running command to stop (the whole process tree is killed). Unknown ids are ignored.
    pub fn stop(&self, id: &str) -> bool {
        self.stops
            .lock()
            .ok()
            .and_then(|m| m.get(id).cloned())
            .map(|flag| {
                flag.store(true, Ordering::SeqCst);
                true
            })
            .unwrap_or(false)
    }

    /// Start an APPROVED run. Returns once the process is spawned (or the run is marked FAILED). `on_change` is
    /// called after every status / output update (the desktop shell emits an event to refresh the UI).
    pub fn start(
        &self,
        db: &Db,
        id: &str,
        on_change: Arc<dyn Fn(&str) + Send + Sync>,
    ) -> AppResult<CommandRun> {
        // The writer gate serializes pause/revocation with the last authorization and process creation.
        let started = db.with_conn(|c| {
            let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let run = ProjectCommandService::get(&tx, id)?;
            if run.status != "APPROVED" {
                return Err(AppError::Conflict);
            }
            ProjectCommandService::check_active(&tx, &run)?;
            let hash = repo::hash(&tx, id)?;
            let (line, current) = current_command(&run.dir_path, &run.command_key)?;
            if line != run.command_line || current != hash {
                return Err(AppError::SourceChanged);
            }
            let mut child = OwnedProcess::spawn(
                &run.command_line,
                Path::new(&run.dir_path),
                &Default::default(),
            )
            .map_err(|_| AppError::Unavailable)?;
            drop(child.stdin.take()); // Contract commands have no interactive stdin.
            let now = Utc::now().to_rfc3339();
            if !repo::mark_running(&tx, id, &now)? {
                return Err(AppError::Conflict);
            }
            tx.commit()?;
            Ok((run, child))
        });
        let (run, mut child) = match started {
            Ok(value) => value,
            Err(error) => {
                let _ = db.with_conn(|c| {
                    if ProjectCommandService::get(c, id)?.status == "APPROVED" {
                        ProjectCommandService::finish(
                            c,
                            id,
                            "FAILED",
                            None,
                            "Execução bloqueada: autorização, contrato ou processo indisponível.",
                        )?;
                    }
                    Ok(())
                });
                on_change(id);
                return Err(error);
            }
        };
        let stop = Arc::new(AtomicBool::new(false));
        self.stops
            .lock()
            .map_err(|_| AppError::Internal)?
            .insert(id.to_string(), stop.clone());
        let tail = Arc::new(Mutex::new(Tail::default()));
        let pipes: Vec<Box<dyn Read + Send>> = [
            child
                .stdout
                .take()
                .map(|p| Box::new(p) as Box<dyn Read + Send>),
            child
                .stderr
                .take()
                .map(|p| Box::new(p) as Box<dyn Read + Send>),
        ]
        .into_iter()
        .flatten()
        .collect();
        let readers: Vec<_> = pipes
            .into_iter()
            .map(|mut pipe| {
                let tail = tail.clone();
                std::thread::spawn(move || {
                    let mut buf = [0u8; 8192];
                    while let Ok(n) = pipe.read(&mut buf) {
                        if n == 0 {
                            break;
                        }
                        if let Ok(mut t) = tail.lock() {
                            t.push(&buf[..n]);
                        }
                    }
                })
            })
            .collect();
        let (db2, id2, stops, timeout) = (
            db.clone(),
            id.to_string(),
            self.stops.clone(),
            Duration::from_secs(run.timeout_secs as u64),
        );
        on_change(id);
        std::thread::spawn(move || {
            let begun = Instant::now();
            let mut last_flush = Instant::now();
            let outcome = loop {
                match child.try_wait() {
                    Ok(Some(status)) => {
                        break (
                            if status.success() {
                                "SUCCEEDED"
                            } else {
                                "FAILED"
                            },
                            status.code().map(i64::from),
                        )
                    }
                    Ok(None) => {}
                    Err(_) => break ("FAILED", None),
                }
                if stop.load(Ordering::SeqCst) {
                    child.terminate();
                    break ("CANCELLED", None);
                }
                if begun.elapsed() > timeout {
                    child.terminate();
                    break ("TIMED_OUT", None);
                }
                if last_flush.elapsed() > Duration::from_millis(900) {
                    last_flush = Instant::now();
                    let authorized = db2
                        .with_conn(|c| ProjectCommandService::check_active(c, &run))
                        .is_ok();
                    if !authorized {
                        child.terminate();
                        break ("CANCELLED", None);
                    }
                    let text = tail.lock().map(|t| t.text()).unwrap_or_default();
                    let _ = db2.with_conn(|c| {
                        repo::write_output(c, &id2, &text)?;
                        Ok(())
                    });
                    on_change(&id2);
                }
                std::thread::sleep(Duration::from_millis(150));
            };
            // Descendants must release inherited pipes even if the shell itself exited first.
            child.terminate();
            let drain_until = Instant::now() + Duration::from_secs(2);
            while readers.iter().any(|r| !r.is_finished()) && Instant::now() < drain_until {
                std::thread::sleep(Duration::from_millis(10));
            }
            for r in readers {
                if r.is_finished() {
                    let _ = r.join();
                }
            }

            let text = tail.lock().map(|t| t.text()).unwrap_or_default();
            let _ = db2
                .with_conn(|c| ProjectCommandService::finish(c, &id2, outcome.0, outcome.1, &text));
            if let Ok(mut m) = stops.lock() {
                m.remove(&id2);
            }
            on_change(&id2);
        });
        db.with_conn(|c| ProjectCommandService::get(c, id))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_utf8_and_multibyte_output_stays_within_the_storage_byte_limit() {
        for bytes in [
            vec![255; TAIL_BYTES + 8192],
            "🛰".repeat(TAIL_BYTES).into_bytes(),
        ] {
            let mut tail = Tail::default();
            for chunk in bytes.chunks(8192) {
                tail.push(chunk);
            }
            let output = tail.text();
            assert!(!output.is_empty());
            assert!(output.len() <= TAIL_BYTES);
        }
    }
}
