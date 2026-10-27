# Memory Search, Cortex Coverage and Recovery — implementation plan

> Execute inline with superpowers:executing-plans, TDD and one fresh final source review.

**Goal:** Complete Gabriel's items 4 (real Search/Cortex records and index coverage) and 5 (durable index and authorized interrupted-job recovery).
**Spec:** Gabriel's explicit clarification on 2026-10-25; existing computer-memory-watch-v1 architecture and docs/superpowers/specs/2026-10-14-computer-memory-dynamic-agents-design.md §§4.1–4.3.
**Architecture:** SQLite remains authoritative. An authorized metadata-only IndexCoverage service projects source/job/monitor state into Project search hits, indexed-file hits and graph nodes. Index coverage is independent of Project lifecycle and SourceRef current-read freshness. Monitor enqueue/resume + job ownership commits atomically; hints follow commit; no new model/runtime subsystem.
**Stack:** Existing Rust/rusqlite/Tauri, React/TypeScript/R3F, Node test runner. No new dependencies.

## Constraints

- Do not edit Campus/world/support files. No personal DB/root scan, providers, Graphify extraction, MCP/Nodus, terminal or autonomy. No videos.
- No Git initialization. New baseline and append-only ledger under review/memory-search-cortex-recovery-v1/. Preserve previous review packages and migrations.
- At most 200 registered sources, 50 global results, 20 workspace results, 500 graph nodes; existing index quotas and single worker retained. Authorization before counts/status; ASK/DENY do not expose source coverage.
- Optional DTO field indexCoverage: state, sourceCount, indexedDocuments, unsupportedDocuments, partialSources, monitoredSources, checkedAt. States NOT_INDEXED, QUEUED, INDEXING, UPDATED, PARTIAL, PAUSED, INTERRUPTED, UNAVAILABLE. No secret/path/content in status metadata.
- Migration0019 is index-only, for bounded latest-job/source-state projections: CREATE INDEX index_jobs_source_latest ON index_jobs(source_id,created_at DESC,id DESC); CREATE INDEX indexed_documents_source_state ON indexed_documents(source_id,state). Versions1–18 bytes immutable; per-version apply/reopen/FK/checksum/rollback gates.
- Automatic recovery only for an enabled INDEX monitor's owned interrupted job and valid source/index grants. Manual, user-paused/cancelled and revoked jobs never silently run. No recovery inference from equal names.

## Review focus

1. Source read DENY/ASK and cross-Project rules: no counts/labels/status leak.
2. Partial/unavailable old index: never show full UPDATED just because some chunks exist.
3. Crash between job creation and monitor binding: no committed orphan or duplicate index job.
4. Late refresh after revocation/context switch: old graph/results cannot reappear.
5. Restart during real work: same job/source/Project/document identities, explicit versus automatic resume, FK/integrity preserved.

## Tasks

### 1 — Authorized coverage projection
Files: new domain/index_coverage.rs, repositories/index_coverage.rs, services/index_coverage.rs + module exports; migration0019/migrator; graph/workspace/search DTOs and corresponding repository mappers/services. Tests: new tests/index_coverage.rs + migration.rs.
- [x] RED: real Project/source/document search and graph coverage matches QUEUED/RUNNING/PARTIAL/COMPLETE/INTERRUPTED; unreadable source metadata excluded; lifecycle and SourceRef freshness unchanged; status affects graph cursor revision.
- [x] GREEN: metadata-only shared projection, zero SQL in Services; Project aggregation over authorized sources; indexed docs display recorded status, never claim a current filesystem read. Apply/reopen/FK/rollback/checksum migration19.
- [x] Measure projection/search P50/P95 with realistic synthetic history and inspect query plans/index usage.

### 2 — Atomic scheduling and recovery
Files: services/indexer.rs, services/monitoring.rs, runtime/workspace_monitor.rs, ipc/monitoring.rs. Tests: tests/workspace_monitoring.rs.
- [x] RED: trigger rejects monitor job binding → index job and Event creation rollback; same for resume; current grant rechecked; hint not called on rollback.
- [x] GREEN: transaction-composable Indexer enqueue/resume helpers; monitor ownership recorded in same transaction. A callback supplied by IPC/runtime emits an IDs-only index-status hint after commit, before long work, without Tauri in Domain/Services. Existing manual index IPC preserved.
- [x] Preserve paused/manual/revoked recovery tests and no duplicate worker/job after reopen.

### 3 — Search / Cortex UI
Files: memory/indexCoverage.tsx + pure formatter module, memory/types.ts; backend/types.ts; usability/search.ts/SearchPalette.tsx; KnowledgeWorkspace.tsx; graph/types.ts/GraphInspector.tsx/NucleusWorkspace.tsx/useKnowledgeGraph.ts/query.mjs/query.d.mts; scoped CSS.
- [x] RED: Portuguese labels, priority/partial count copy; quiet same-context refresh retains canvas while request is pending, but invalidation/context change/failure clears old authorized data and late responses cannot restore it.
- [x] GREEN: shared badges and bounded counts in search results, Project/source/document inspectors and accessible record list. Existing 3D form/animation untouched. Subscribe to postcommit index-status hints; poll only while an index is active, on a timer outside animation frames. Correct outdated folder/recovery help text.

### 4 — Current native validation / closure
- [x] Isolated GNU current build with identifier guard and same real IPC. Native synthetic root/Project, search and Cortex statuses; partial versus updated; permission revoke; source read still revalidates.
- [x] Terminate only own QA process during observed running monitor-owned indexing; reopen, observe same owned job finish and same IDs/current contents, no duplicates. Verify paused/manual job does not auto-run and can explicitly resume. No external SQL mutation of QA database.
- [x] Fresh Rust full suite, library tests, focused Node suite, eslint src, frontend build, FK/integrity, protected/source SHA checks, metrics and one independent review. Retain failures/limits honestly; stop for Gabriel review.

No new approval between routine tasks: user already authorized items4/5 and asked to complete them. Index-only migration and implementation choices above are recorded engineering decisions; no provider/desktop-expansion gate is crossed.

## Gabriel feedback addendum (2026-10-25)
User reports small/square map and recurring refresh. Preserve the approved living web; enlarge the actual stage and Project clusters, quiet routine monitor hints, preserve unchanged snapshot/topology identity. Actual access/unknown events still clear data immediately. Depth2 overview samples at most8 real Project subgraphs with at most12 children each inside the existing node/payload bounds. Shared registered sources connect Projects; no inferred knowledge edges. Group paging advances Project IDs; full Project drill-down retains leaf paging. No schema or Campus change. Validate stable canvas during genuine monitor hints and current native overview; retain the earlier interrupted-job/recovery proof.


## Closure
Executed all scoped tasks and feedback addendum. See review/memory-search-cortex-recovery-v1/QA.md for qualified global-lint/native-console and parallel-source limits; checkboxes indicate completion of the named verification work, not an unqualified all-application PASS. STOP for Gabriel review.

