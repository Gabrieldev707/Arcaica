use crate::domain::permission::{ApprovalRequest, IntentContext};
pub mod index_jobs;
use crate::domain::MemoryEntry;
use serde::Serialize;
use std::collections::HashMap;
use std::sync::{Arc,Mutex,atomic::{AtomicBool,Ordering}};

#[derive(Debug, Serialize)]
#[serde(tag = "status", content = "data", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum MemoryReadOutcome {
    Denied,
    Pending {
        context: IntentContext,
        request: ApprovalRequest,
    },
    Read(Vec<MemoryEntry>),
}

#[derive(Default)]
pub struct RuntimeManager {
    current_rooms: Mutex<HashMap<String, Option<String>>>,
}

impl RuntimeManager {
    pub fn current_room(&self, agent_id: &str, home_room_id: Option<&str>) -> Option<String> {
        self.current_rooms
            .lock()
            .ok()
            .and_then(|rooms| rooms.get(agent_id).cloned())
            .unwrap_or_else(|| home_room_id.map(str::to_string))
    }
    pub fn move_visual(&self, agent_id: &str, room_id: Option<String>) {
        if let Ok(mut rooms) = self.current_rooms.lock() {
            rooms.insert(agent_id.into(), room_id);
        }
    }
    pub fn clear(&self, agent_id: &str) {
        if let Ok(mut rooms) = self.current_rooms.lock() {
            rooms.remove(agent_id);
        }
    }
}

/// One active model request per Agent. A lease removes only its own request.
#[derive(Clone,Default)]
pub struct ChatGenerationManager(Arc<Mutex<HashMap<String,(String,Arc<AtomicBool>)>>>);
pub struct GenerationLease {
    manager:ChatGenerationManager,
    agent_id:String,
    request_id:String,
    cancel:Arc<AtomicBool>,
}
impl ChatGenerationManager {
    pub fn claim(&self,agent_id:&str,request_id:&str)->Option<GenerationLease> {
        let mut active=self.0.lock().ok()?;
        if active.contains_key(agent_id) { return None; }
        let cancel=Arc::new(AtomicBool::new(false));
        active.insert(agent_id.into(),(request_id.into(),cancel.clone()));
        Some(GenerationLease{manager:self.clone(),agent_id:agent_id.into(),request_id:request_id.into(),cancel})
    }
    pub fn cancel(&self,agent_id:&str,request_id:&str)->bool {
        let Ok(active)=self.0.lock() else { return false; };
        let Some((current,flag))=active.get(agent_id) else { return false; };
        if current!=request_id { return false; }
        flag.store(true,Ordering::Release);
        true
    }
    pub fn cancel_agent(&self,agent_id:&str)->bool {
        let Ok(active)=self.0.lock() else { return false; };
        let Some((_,flag))=active.get(agent_id) else { return false; };
        flag.store(true,Ordering::Release);
        true
    }
}
impl GenerationLease {
    pub fn cancelled(&self)->&AtomicBool { &self.cancel }
    pub fn cancel_flag(&self)->Arc<AtomicBool> {self.cancel.clone()}
}
impl Drop for GenerationLease {
    fn drop(&mut self) {
        if let Ok(mut active)=self.manager.0.lock() {
            if active.get(&self.agent_id).is_some_and(|(id,_)|id==&self.request_id) { active.remove(&self.agent_id); }
        }
    }
}
pub mod workspace_monitor;
