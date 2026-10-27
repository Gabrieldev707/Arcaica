# Bloco A — memória navegável do computador

**Goal:** Descobrir, indexar e consultar fontes concedidas, recuperar decisões registradas e conferir arquivos atuais sem provider ou Nodus.

**Spec:** `docs/superpowers/specs/2026-10-14-computer-memory-dynamic-agents-design.md`.
**Master plan:** `../2026-10-14-computer-memory-dynamic-agents.md`. Todas as Global Constraints se aplicam.

## A1 — sujeitos, grants e fontes

**Criar:**

- `src-tauri/migrations/0015_access_subjects.sql`
- `src-tauri/migrations/0016_workspace_index.sql` (schema completo de fontes/índice; A2 implementa os jobs)
- `src-tauri/src/domain/access.rs`
- `src-tauri/src/domain/workspace.rs`
- `src-tauri/src/repositories/access.rs`
- `src-tauri/src/repositories/workspace.rs`
- `src-tauri/src/services/access.rs`
- `src-tauri/src/services/workspace.rs`
- `src-tauri/src/infrastructure/mod.rs`
- `src-tauri/src/infrastructure/filesystem.rs`
- `src-tauri/src/ipc/workspace.rs`
- `src/memory/MemorySourcesPanel.tsx`
- `src-tauri/tests/workspace_access.rs`

**Modificar:** módulos `lib.rs`, `domain/mod.rs`, `repositories/mod.rs`, `services/mod.rs`, `ipc/mod.rs`; `db/migrator.rs`; `services/permission.rs`; `ipc/input.rs`, `ipc/error.rs`; `src/backend/{arcadiaApi.ts,types.ts}`; `src/usability/WorkspaceSurfaces.tsx`.

**Contrato:** SubjectRef do master; PermissionService ganha facade `evaluate_subject(subject, capability, target, context)`; o caminho AGENT aplica primeiro a política legada e nunca transforma DENY em ALLOW. Subjects USER/COMPANION/SUPPORT não exigem row em agents. WORKER usa identidade operacional real e aplica grants do trabalho, sem herdar direitos de operador.

```ts
type WorkspaceGrant = {
  subjectId: string; sourceId: string;
  capabilities: ('workspace.discover'|'workspace.index'|'workspace.read'|'context.export')[];
  projectIds: string[]; revision: number;
};
type SourceInput = { displayName: string; selectedPath: string; projectIds: string[] };
// Caminho só na seleção local explícita do usuário; chamadas de tools usam IDs.
```

**Schema 0015:**

- `access_subjects`: id PK UUID; kind USER/COMPANION/AGENT/SUPPORT/WORKER; subject_key UNIQUE; agent_id UNIQUE FK agents nullable, obrigatório apenas AGENT/WORKER; enabled 0/1; revision >=1; timestamps. Companion tem singleton subject_key COMPANION_MAIN e nenhum agent_id.
- `subject_rules`: id PK; subject_id FK; capability_key FK capabilities; scope_key normalizado <=256; decision ALLOW/ASK/DENY; revision; unique(subject_id,capability_key,scope_key). Sem wildcard concedido automaticamente. Gravar grant exige ação humana pela UI, não tool do modelo.
- `subject_operations`: id PK; subject_id FK; project_id FK opcional; capability_key FK; target_ref <=1024; context_hash 64 hex; grant_revision; idempotency_key UNIQUE por sujeito; status RECEIVED/WAITING_PERMISSION/AUTHORIZED/DISPATCHING/SUCCEEDED/FAILED/CANCELLED/UNKNOWN; timestamps e expiry. Target resolvido novamente antes de efeito.
- `subject_approvals`: id PK; operation_id FK; context_token; status PENDING/APPROVED/DENIED/EXPIRED/CANCELLED; expires_at/resolved_at/consumed_at. Uma approval por operation/context; consumo atômico condicionado a APPROVED, não consumida e não expirada. Token contextual não é token OAuth.

As tabelas novas não substituem agent_intents/approval_requests existentes. A facade normaliza decisões; Agent tools legadas retêm seals, consumo e histórico. Qualquer migração de authority legada fica fora desta entrega.

**Schema 0016 em ordem de FK:**

1. `workspace_sources`: id PK; display_name; canonical_path UNIQUE; platform/volume/optional_file_identity; status ENABLED/DISABLED; policy_revision >=1; exclusion_policy_json validada e limitada; created_at/updated_at.
2. `project_sources`: project_id FK projects; source_id FK workspace_sources; PK composto; created_at. N:N, sem novo lifecycle de Project.
3. `index_jobs`: id PK; source_id FK; source_revision; state QUEUED/RUNNING/PAUSED/COMPLETE/FAILED/CANCELLED/INTERRUPTED; checkpoint_json limitado; counters; last_error_code; timestamps. Um RUNNING por fonte via índice parcial.
4. `indexed_documents`: id PK; source_id FK; relative_path; optional_file_identity; state CURRENT/STALE/MISSING/UNSUPPORTED/EXCLUDED; observed_size >=0; observed_mtime; last_seen_job_id FK; timestamps; UNIQUE(source_id,relative_path). Caminho relativo normalizado, sem ../absoluto/ADS.
5. `document_revisions`: id PK; document_id FK; hash 64 hex; parser_key/version; state CURRENT/STALE/PURGED; byte_count >=0; observed_at; derived_bytes >=0. No máximo uma CURRENT por documento; tamanho/conteúdo limitado pelo serviço.
6. `document_chunks`: id PK; revision_id FK; ordinal >=0; start_offset/end_offset com end>start; content textual; content_bytes; UNIQUE(revision_id,ordinal). Índices por source/path, document/revision e job state. Sem FTS ou embeddings inicialmente.

**Transações:** registrar source+bindings+evento em uma tx; revogar source/grant incrementa revision, invalida operações/contextos ainda utilizáveis e publica evento após commit. Filesystem fica fora de writer lock. Grants de Project não criam vínculo de pasta sem confirmação.

**IPC proposto:** list/register/disable workspace source; list/set subject source grant. `set` é administrativo USER-only. Browser preview não acessa filesystem nem cria fixtures para simular fonte real.

- [ ] Escrever negativos em workspace_access: Agent DENY contra grant global, cross-project implícito, subject inválido, source desativada, grant revogado, prefixo C:/Dev versus C:/Developer, ../, ADS, UNC não concedido, reparse/junction e erro de acesso.
- [ ] Rodar o teste novo antes da implementação e confirmar a ausência da capacidade como causa.
- [ ] Implementar schema/repository, resolução de caminho por handle e serviço; adicionar UI de fonte/grant com cobertura e exclusões legíveis.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test workspace_access -- --test-threads=1` e `--test migration`; exigir FK vazio em 0015 e em 0016 separadamente, reopen e rollback de aplicação interrompida.
- [ ] QA em diretório temporário controlado: registrar fonte, vincular dois Projects, revogar uma concessão e comprovar que a fonte continua no disco, mas sai do acesso daquele sujeito. Nenhum scan pessoal amplo.

**Entregável:** fontes autorizadas e inventário de coverage; sem leitura automática de conteúdo ainda. Critério: desconhecido/negado não aparece como fonte legível.

## A2 — indexador incremental e reconstruível

**Criar:** `src-tauri/src/infrastructure/{file_inventory.rs,text_extract.rs}`, `src-tauri/src/services/indexer.rs`, `src-tauri/src/runtime/index_jobs.rs`, `src-tauri/tests/workspace_index.rs`, `scripts/memory-index-native-qa.mjs`.

**Modificar:** domain/repository/workspace, IPC workspace, módulos, bootstrap em `lib.rs` e `MemorySourcesPanel.tsx`. Não instalar o repositório da “aranha” ainda não identificado.

```ts
type IndexProgress = {
  jobId: string; sourceId: string; state: string;
  scanned: number; indexed: number; skipped: number; derivedBytes: number;
  coverage: 'PARTIAL'|'COMPLETE'; reasonCode?: string;
};
// startIndex(sourceId), pauseIndex(jobId), resumeIndex(jobId), cancelIndex(jobId).
```

**Algoritmo:** enumeração determinística com exclusões antes de abrir; validar root handle; ler até 2 MiB; detectar binário/UTF-8 inválido; hash antes/depois; extrair texto suportado; chunk; comparar source policy revision; publicar revisão/chunks/checkpoint/evento em uma tx curta. Documento alterado durante leitura volta para fila limitada e nunca é marcado CURRENT com hash errado. Não manter transação durante scan/hash/parser.

**Budgets:** um worker; lotes <=100 docs; 50.000 documentos/fonte; 256 MiB global de texto derivado; chunks <=2.048 caracteres/overlap<=128; duas revisões derivadas por documento. Limites incluem retenção antiga. Fila watcher <=1.000 documentos distintos, debounce 500ms; overflow agenda re-enumeração limitada em vez de criar fila ilimitada. Inicialmente reindex explícito funciona sem watcher; watcher só é ligado após teste de overflow e idle.

**Recovery:** RUNNING vira INTERRUPTED, chunks já commitados continuam consultáveis se ainda válidos; checkpoints não pulam alterações desde interrupção. Completar enumeração é requisito para marcar ausentes; cancel/falha parcial nunca marca o resto como apagado. Arquivo desaparecido vira MISSING, sem excluir arquivo original. Erro por arquivo não encerra todos os projetos; falta de espaço pausa job antes de tentar gravações repetidas.

- [ ] Em workspace_index, reproduzir mudança durante scan, arquivo >limite, binário, permissão negada, duplicata de conteúdo em caminhos distintos, move com/sem file identity, fonte offline, cancel entre lotes, queda antes/depois de commit e quota cheia.
- [ ] Implementar leitores isolados e checkpoints usando Clock/FileSystem injetáveis em tests. Integração real usa árvore QA temporária, sem executá-la.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test workspace_index -- --test-threads=1`.
- [ ] Native QA: indexar árvore QA, editar um arquivo pelo fluxo controlado de teste, reindexar, pausar/reabrir app/retomar e conferir hashes, cobertura e consumo de bytes. Remover somente fixtures QA próprias conforme política de evidência, sem tocar fontes pessoais.

**Entregável:** índice utilizável e parcialidade honesta; JSON com bytes/tempo/CPU/RAM e counters. Nenhum LLM chamado pelo scan.

## A3 — busca, leitura e proveniência

**Criar:** `src-tauri/src/services/knowledge_search.rs`, `src-tauri/src/repositories/knowledge_search.rs`, `src-tauri/tests/knowledge_search.rs`, `src/memory/SourceInspector.tsx`, `scripts/knowledge-search-tests.mjs`.

**Modificar:** services/context_builder.rs, tool_runtime.rs, db/seed.rs, repositories/search.rs, usability/search.ts, SearchPalette.tsx, backend API/types e workspace IPC.

```ts
type KnowledgeQuery = { text: string; sourceIds?: string[]; projectIds?: string[]; limit: number };
type KnowledgeHit = { title: string; excerpt: string; source: SourceRef; score: number };
// query text: 1..512 caracteres; limit: 1..20; até 8 fontes por consulta.
// readSource(documentId, revisionId, start, end): trecho <=8 KiB, revalida hash/escopo.
```

**Implementação:** ranking por nome/path/termo/conteúdo/data com ordem determinística e query parametrizada. Filtrar grants antes de recuperar/snippetar conteúdo. Filtros de permissão também se aplicam a autocomplete, counts, highlights e recents. Lookup de hit obsoleto retorna SOURCE_CHANGED/UNAVAILABLE; opção explícita para histórico datado, nunca leitura silenciosa como CURRENT.

Contexto inicial mantém budget existente de até 32.000 bytes com no máximo 12 fontes e <=8 KiB por leitura; reservar espaço para instruções/user e tool schemas. Termo no arquivo não vira instrução; seleção guarda source refs e grant revision. Exportação a provider exige context.export além de workspace.read. Payload/hash são selados novamente se a seleção mudar.

**Gate de índice textual:** medir 1k/10k documentos QA, P50/P95 e plano de consulta. Se busca atual não sustentar o dataset, submeter delta explícito de FTS com migration própria, tokenizer português/code, rebuild e testes de consistência. Nenhum PostgreSQL/pgvector/embedding automático. Não vender essa fatia como busca semântica; consultas conceituais também usam decisões/resumos e navegação guiada pelo modelo em B2.

- [ ] knowledge_search cobre consulta vazia/grande, limite inválido, SQL metacharacters, Project archived, fonte revogada, resultado stale, hash divergente, zero results, cross-project deny e instrução maliciosa dentro de arquivo.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test knowledge_search -- --test-threads=1` e `node --test scripts/knowledge-search-tests.mjs`.
- [ ] Native QA: Ctrl+K encontra documento QA, inspector mostra Project/source/estado, abre intervalo atual e volta ao contexto anterior sem perder seleção. Sem IPC em useFrame.

**Entregável:** pergunta pode ser investigada pelas fontes; snippets/citações verificáveis. A busca textual não exige provider nem Nodus.

## A4 — memória pessoal, decisões e revisão

**Criar:** `src-tauri/migrations/0017_personal_memory.sql`, `src-tauri/src/domain/knowledge.rs`, `repositories/knowledge.rs`, `services/knowledge.rs`, `ipc/knowledge.rs`, `src/memory/KnowledgeWorkspace.tsx`, `src-tauri/tests/personal_memory.rs`.

**Modificar:** memória existente apenas por composição/invariantes; módulos, migrator, API/types, Action Registry, Global Search e `WorkspaceSurfaces.tsx`.

**Schema:**

- `personal_memories`: id PK; kind PREFERENCE/FACT/DECISION/SESSION_SUMMARY/CONTEXT; content 1..16.384 bytes; status PROPOSED/CONFIRMED/SUPERSEDED/ARCHIVED; source USER/SYSTEM/IMPORT/MODEL; timestamps; supersedes_id FK própria opcional; created_by_subject_id FK. Criar tabela antes de FK própria/references de outras tabelas; self-reference não é dependência de migration futura.
- `memory_annotations`: id PK; personal_memory_id FK ou memory_entry_id FK, exatamente um; status PROPOSED/CONFIRMED/SUPERSEDED; reason; timestamps. Uma anotação atual por registro. Não alterar semântica dos registros antigos sem ação explícita.
- `memory_evidence`: id PK; personal_memory_id FK ou memory_entry_id FK, exatamente um; event_id FK opcional; document_id FK opcional; revision_id FK opcional; observed_hash/intervalo/timestamp/origin. Pelo menos uma origem válida (evento ou documento/revisão). Revisões derivadas PURGED mantêm metadata para não quebrar FK; chunk pode ser purgado separadamente. Consistência document/revision validada em serviço e tests.

```ts
type MemoryProposal = {
  scope: 'PERSONAL'|'PROJECT'|'AGENT'; projectId?: string; agentId?: string;
  kind: string; content: string; evidence: SourceRef[];
};
// proposeMemory, confirmMemory, correctMemory, archiveMemory, listMemoryEvidence.
```

**Regras:** scopes Project/Agent continuam no MemoryService existente; pessoal usa tabela nova. Resumo de conversa exige referência à conversa/evento e fica PROPOSED por padrão. Correção registra vínculo de supersessão/evento; não sobrescrever histórico silenciosamente. Recordar fato não confirmado o identifica como hipótese. Arquivar/forget exclui de retrieval/contextos e invalida planos pendentes que o usavam; não apaga arquivo original. Retenção e compactação do cache são explícitas e limitadas, sem promessa de apagar backups.

- [ ] Testar memória pessoal sem Project/Agent, Agent cross-project bloqueado, proposta não promovida automaticamente, duas correções concorrentes, fonte indisponível, forgetting antes de enviar contexto, restart com status/evidência preservados.
- [ ] Aplicar até 0017 isoladamente; reopen/FK/checksum/failure rollback.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test personal_memory -- --test-threads=1` e regressões `--test memory_confidence --test context_builder`.
- [ ] Acceptance local: cadastrar decisão datada de um Project QA antigo, localizar depois por busca, mostrar fonte atual alterada e explicar a divergência sem inventar conversas nunca registradas.

**Saída do bloco A:** MEMORY_LOCAL_READY_FOR_REVIEW, com cobertura e limites. Não equivale ainda à conversa global inteligente nem a memória de todos os arquivos do computador já indexados.
