use std::sync::{atomic::{AtomicBool,Ordering},Arc};

#[derive(Clone,Default)]
pub struct GoogleAuthCoordinator(Arc<AtomicBool>);

pub struct GoogleAuthPermit(Arc<AtomicBool>);
impl Drop for GoogleAuthPermit {
    fn drop(&mut self) { self.0.store(false,Ordering::Release); }
}

impl GoogleAuthCoordinator {
    pub fn acquire(&self)->Option<GoogleAuthPermit> {
        self.0.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).ok().map(|_|GoogleAuthPermit(self.0.clone()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_one_auth_attempt_is_live() {
        let coordinator=GoogleAuthCoordinator::default();
        let permit=coordinator.acquire().unwrap();
        assert!(coordinator.acquire().is_none());
        drop(permit);
        assert!(coordinator.acquire().is_some());
    }
}
