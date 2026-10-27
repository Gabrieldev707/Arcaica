use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use tokio::sync::{Semaphore, SemaphorePermit};
static WORKER: Semaphore = Semaphore::const_new(1);
static CURRENT: Mutex<Option<(String, Arc<AtomicBool>)>> = Mutex::new(None);
pub struct IndexLease {
    _permit: SemaphorePermit<'static>,
    stopped: Arc<AtomicBool>,
}
impl IndexLease {
    pub async fn acquire(id: &str) -> Self {
        // A resumed job waits for its previous scan to release file handles.
        let permit = WORKER
            .acquire()
            .await
            .expect("index semaphore is never closed");
        let stopped = Arc::new(AtomicBool::new(false));
        *CURRENT.lock().unwrap_or_else(|e| e.into_inner()) = Some((id.into(), stopped.clone()));
        Self {
            _permit: permit,
            stopped,
        }
    }
    pub fn stop(id: &str) {
        if let Some((current, stopped)) = CURRENT.lock().unwrap_or_else(|e| e.into_inner()).as_ref()
        {
            if current == id {
                stopped.store(true, Ordering::Release);
            }
        }
    }
    pub fn cancellation(&self) -> Arc<AtomicBool> {
        self.stopped.clone()
    }
}
impl Drop for IndexLease {
    fn drop(&mut self) {
        *CURRENT.lock().unwrap_or_else(|e| e.into_inner()) = None;
    }
}
