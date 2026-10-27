# Computer memory discovery, association and incremental updates

> For agentic workers: use superpowers:executing-plans inline, with one independent review at the end.

**Goal:** Implement user-authorized items 1–3: discover Projects under a chosen folder, associate candidates atomically, and maintain a bounded local file index.

**Architecture:** Existing SQLite/AccessService/WorkspaceService/Indexer remain authoritative. A persistent monitor uses bounded periodic reconciliation (one due source per 5-second tick, minimum 30 seconds between checks), not model autonomy. Discovery examines immediate child folders only; index monitors recurse using existing exclusions/limits and compare metadata fingerprints, extracting changed files only. No new dependency/provider/Graphify/Nodus or visual world edits.

**Spec:** User approval 2026-10-25 plus docs/superpowers/specs/2026-10-14-computer-memory-dynamic-agents-design.md sections 4.1–4.3. The new approval authorizes the required persistence delta for items 1–3; other phases remain frozen.

## Constraints and rulings

- No Git exists. Baseline SHA256 in review/computer-memory-watch-v1/baseline.json, append-only change ledger; no Git init or deletion.
- New migration 0018_workspace_monitoring.sql only; previous migration bytes stay unchanged. Tables: workspace_monitors (source FK, DISCOVERY/INDEX, enabled/revision, fingerprint, last check, status, optional job FK); discovered_projects (root source FK, relative path, folder identity, marker, state, optional Project/source FKs). Checks and each-version FK/reopen/checksum gates apply.
- No automatic C: or C:\Dev registration. USER selects a discovery root, grants discover only, then explicitly associates a candidate and grants index/read for its child source. Project may be new or existing; no duplicate name-based merge. Source/Project/grants/association/monitor/Event/Activity commit together.
- Empty folders are not Projects. Markers: .git (metadata only), package.json, Cargo.toml, pyproject.toml, go.mod, pom.xml. Never execute manifests. Direct children only, maximum 2,000 inspected entries / 500 candidates per root, 16 active monitors. Partial/unavailable scans never infer deletion.
- Index limits remain 2 MiB textual file / 50,000 entries / 256 MiB derived content, one worker. Metadata+identity+mtime/size fingerprint is change detection; source reads still revalidate content hashes. No claim of detecting adversarial edits preserving all metadata, or preserving identity after rename. Rename is honestly old MISSING + new record in V1.
- Persisted monitor opt-in resumes checks on app startup. User pause/cancel disables automatic indexing for that source; revoked grants fail closed. Interrupted monitor-owned jobs may resume only with a still-enabled monitor and current grant; manual jobs are not auto-resumed.
- Notifications only after commit, IDs/status only; bootstrap/query reconciles. Frontend has no SQL/per-frame IPC. No fixture imports into personal DB.

## Review focus

1. Root revoked/paused during filesystem scan: reject late publication.
2. Candidate folder replaced/junction swapped: file identity and held ancestry handles must match.
3. Partial enumeration: never mark unseen Projects/documents missing.
4. Event failure: association and index writes roll back together.
5. Paused/interrupted jobs and saturated queue: no duplicate workers or automatic override of user pause.

## Tasks

### 1. Persisted discovery and atomic association

Files: migration 0018; domain/monitoring.rs; infrastructure/project_discovery.rs; repositories/monitoring.rs; services/monitoring.rs; refactor ProjectService/WorkspaceService to transaction-composable helpers without SQL in Services. Tests workspace_monitoring.rs and migration.rs.

- [x] RED: new folder marker discovered; blank/excluded/junction not discovered; association to new/existing Project idempotent and atomic; stale identity/revocation/archived Project rejected.
- [x] GREEN: register_root / list candidates / scan / associate / ignore. Discovery never grants content read by itself. Apply/reopen/FK/rollback/checksum all migration versions.

### 2. Incremental index and bounded monitor runtime

Files: filesystem/text_extract/file_inventory, workspace_index repository, Indexer, runtime/workspace_monitor.rs, desktop bootstrap.

- [x] RED: unchanged files keep revisions/events; changed/create/delete converge; partial scan does not invent deletions; pause/revoke/restart and index queue serialization.
- [x] GREEN: safe metadata stamps and skip unchanged extraction; monitoring fingerprint published only after successful job completion; changes during indexing cause another later pass. Monitor job failure exposes state without tight retries. Source/index quotas preserved.

### 3. IPC and contextual controls

Files: ipc/monitoring.rs + lib registration, arcadiaApi/types, memory/DiscoveryPanel.tsx and MemorySourcesPanel.tsx.

- [x] Admin-only tagged IPC: list/registerRoot/scan/associate/ignore/setEnabled. Strict inputs, safe errors; emitted workspace/project/activity hints after commit.
- [x] UI root registration, direct-child coverage/status, candidate new/existing Project association, ignore, check now, monitor pause/resume. Existing search/Cortex consume the normal Project/source/index projections.

### 4. Validation loop and review

- [x] Targeted Rust RED/GREEN, all Rust suites, frontend tsc/eslint/build, relevant Node regressions.
- [x] Isolated current Tauri QA: create root via IPC/UI; create folder+marker in QA fixture; automatic discover; associate; index; find text; edit/create/delete; pause; restart; revalidate same IDs/grants/index. Only synthetic local data, no personal DB edits, no videos.
- [x] Measure check/index timings and byte counts, FK/integrity, old migration/public asset preservation, source hashes/ledger; independent source review. Report native/automated/resource limitations honestly and stop for Gabriel review.

