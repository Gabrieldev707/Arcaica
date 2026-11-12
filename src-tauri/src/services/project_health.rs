use crate::{
    db::Db,
    domain::{AppError, AppResult},
    services::{ProjectManifestService, ProjectSource},
};
use crate::{domain::project_health::Observation, repositories::project_health as repo};
use std::sync::{
    atomic::{AtomicBool, AtomicUsize, Ordering},
    Arc, Mutex,
};

#[derive(Clone)]
struct Target {
    source: ProjectSource,
    hash: String,
}
struct Flight(Arc<AtomicBool>);
impl Drop for Flight {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}

#[derive(Clone, Default)]
pub struct ProjectHealthService {
    running: Arc<AtomicBool>,
}
impl ProjectHealthService {
    pub async fn check(&self, db: Db) -> AppResult<Vec<ProjectSource>> {
        self.check_with(db, ProjectManifestService::probe).await
    }

    /// Probe implementation is injectable for deterministic tests; no probe runs under the DB mutex.
    pub async fn check_with<F>(&self, db: Db, probe: F) -> AppResult<Vec<ProjectSource>>
    where
        F: Fn(&ProjectSource) -> (&'static str, String) + Send + Sync + 'static,
    {
        if self
            .running
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .is_err()
        {
            return db.run_service(|c| ProjectManifestService::list(c)).await;
        }
        let flight = Flight(self.running.clone());
        let targets = db
            .run_service(|c| {
                let hashes = repo::hashes(c)?;
                ProjectManifestService::list(c)?
                    .into_iter()
                    .map(|source| {
                        let hash = hashes
                            .get(&source.project_id)
                            .ok_or(AppError::Internal)?
                            .clone();
                        Ok(Target { source, hash })
                    })
                    .collect::<AppResult<Vec<_>>>()
            })
            .await?;
        // The flight guard travels with the worker: cancellation cannot start a second probe batch.
        let (observations, flight) = tokio::task::spawn_blocking(move || {
            let next = AtomicUsize::new(0);
            let result = Mutex::new(Vec::new());
            std::thread::scope(|scope| {
                for _ in 0..targets.len().min(4) {
                    let targets = &targets;
                    let next = &next;
                    let result = &result;
                    let probe = &probe;
                    scope.spawn(move || loop {
                        let i = next.fetch_add(1, Ordering::Relaxed);
                        let Some(target) = targets.get(i) else { break };
                        let (status, detail) = probe(&target.source);
                        result
                            .lock()
                            .expect("health result mutex")
                            .push(Observation {
                                project_id: target.source.project_id.clone(),
                                hash: target.hash.clone(),
                                dir_path: target.source.dir_path.clone(),
                                manifest_key: target.source.manifest_key.clone(),
                                previous: target.source.health_checked_at.clone(),
                                status,
                                detail,
                            });
                    });
                }
            });
            (result.into_inner().expect("health result mutex"), flight)
        })
        .await
        .map_err(|_| AppError::Internal)?;
        db.run_service(move |c| {
            let _flight = flight;
            repo::persist(c, &observations)?;
            ProjectManifestService::list(c)
        })
        .await
    }
}
