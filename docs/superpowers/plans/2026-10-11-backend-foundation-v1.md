# Arcádia Backend Foundation V1 Implementation Plan

> **Aprovado para execução por Gabriel em 11/10/2026**, após correção da ordem das migrations, de `agent_intents` e de `permission_rules.source`. Executar as tarefas em ordem, com testes antes de código e revisão por gate.

**Goal:** tornar Project, Agent, aparência, Skill, Permission, Memory, Presence e histórico persistentes no desktop Tauri, com prova real de fechar e reabrir.

**Architecture:** React/R3F observa DTOs reconciliados no store; `arcadiaApi` é a única ponte IPC; commands chamam application services; services coordenam domínio, repositories SQLite e RuntimeManager. `home_room_id` é persistente, `currentRoom` é efêmero. Events/Activity são gravados junto ao estado e emitidos após commit.

**Tech Stack:** Tauri 2, Rust 2021, `rusqlite` (SQLite embutido), React 19, TypeScript 5.9, SQLite em `app_local_data_dir()/arcadia.db`.

**Spec:** `C:\Dev\Arcaica\docs\backend-foundation-design.md`, aprovado com ajustes em 11/10/2026.

## Restrições globais

- `BACKEND IMPLEMENTATION: AUTHORIZED` pela revisão de 11/10/2026; parar após Task 10 para revisão de Gabriel.
- DB real começa sem Projects/Agents fictícios. Seed somente das Rooms `COMMAND`, `LAB`, `WORKSHOP`, `ACADEMY`, `STUDIO` e definições nativas comprovadas.
- `PRAGMA foreign_keys=ON` por conexão, `journal_mode=WAL`, `synchronous=FULL`; `NORMAL` somente após benchmark e revisão humana.
- Nenhum `set_agent_presence` genérico na IPC de produção. Presence vem de RuntimeService/Permission/System; override somente DEV/QA isolado.
- Permission: Agent DENY explícito é terminal; ASK não executa sem approval válida para a mesma `operationId/contextToken`.
- Sem SQL no frontend, IPC em `useFrame`, HTTP local, provider externo, MCP, terminal irrestrito, autonomia em loop ou Nodus obrigatório.
- Não importar automaticamente `arcadia.agent-appearance.v1`. Support Bots, NPCs e variantes visuais não entram como Agents operacionais.
- Preservar Command, Character Life, Lab e assets aprovados. Não fazer redesign.
- Procurar checkout Git real antes de implementar; não inicializar Git se ausente. Usar SHA256 + change ledger até decisão humana sobre versionamento.
- Testes locais/offline, nunca DB pessoal nem chamadas pagas.

## Situação do checkout e baseline

Busca de planejamento em 11/10/2026: `C:\Dev\Arcaica`, `C:\Dev` e `C:\` não possuem `.git` ancestral; nenhuma pasta `.git` apareceu até profundidade 3 dentro de Arcádia; não surgiu worktree Arcádia sob `C:\Users\gabriel\.codex\worktrees`. `git status` em Arcádia falha. Isto **não prova** que inexista outro checkout em todo o disco; a Task 1 repete busca orientada em projetos configurados e caminhos conhecidos antes de escrever código.

Se não houver Git, criar `review/backend-foundation-v1/authority/baseline.sha256.json` e `change-ledger.md` a partir dos arquivos fonte, docs canônicos, configuração e assets protegidos. O ledger registra caminho, hash antes/depois, motivo e tarefa. Não copiar nem versionar `node_modules`, `dist`, `target`, banco pessoal, logs com segredo ou mídia de entrega inteira. Ao final, comparação dos hashes prova preservação dos caminhos não autorizados.

## Mapa de arquivos previsto

| Criar ou modificar | Responsabilidade |
| --- | --- |
| `src-tauri/Cargo.toml`, `package.json`, `package-lock.json` | `rusqlite`, serde, UUID, hash, tempo e cliente `@tauri-apps/api`; versões fixadas/lockfile. |
| `src-tauri/migrations/0001_core.sql`, `0002_capabilities_permissions.sql`, `0003_history_memory.sql` | SQL integral do Apêndice A, sem `IF NOT EXISTS` como substituto de migrations. |
| `src-tauri/src/db/{mod,migrator,seed}.rs` | Abrir DB, PRAGMAs, checksum/versão, seed, recovery; connection off UI. |
| `src-tauri/src/domain/{mod,project,agent,permission,presence,event,memory}.rs` | Tipos e invariantes sem Tauri/SQL/React. |
| `src-tauri/src/repositories/{mod,project,room,agent,skill,permission,memory,history,conversation}.rs` | SQL por agregado e consultas paginadas; nenhum SQL em command/service. |
| `src-tauri/src/services/{mod,project,agent,permission,memory,runtime,activity,event_bus}.rs` | Validação, autorização, transações compostas e EventBus in-process após commit. |
| `src-tauri/src/runtime/{mod,manager,intent}.rs` | Map de runtimes efêmeros, start/stop/cancel, intent local restrito e `currentRoom` em memória. |
| `src-tauri/src/ipc/{mod,commands,dto,error}.rs`, `src-tauri/src/lib.rs` | Commands Tauri, DTOs camelCase, bootstrap/health e estado gerenciado. |
| `src/backend/{arcadiaApi,types,mappers}.ts`, `src/core/{store,types}.ts` | Ponte tipada, reconciliação do store e projeção compatível com mundo existente. |
| `src/agents/appearance.ts`, `src/agents/AgentShowcase.tsx` | Draft, save/load e feedback da Baia. Nenhum IPC em `AgentStudioScene`/render loop. |
| `src/App.tsx`, `src/rooms/presence.ts` | Estado BOOTING/READY/ERROR e projeção de Presence; mudanças mínimas. |
| `src-tauri/tests/{migration,repository,permission,restart,ipc}.rs`, `scripts/backend-*.mjs` | Testes offline de DB, domínio, IPC e frontend; nomes finais alinhados ao harness disponível. |
| `review/backend-foundation-v1/` | Baseline, schema, QA, diferenças, logs sanitizados, performance, screenshots e vídeo final. |

`src/nucleus/engine.ts`, `src/rooms/controller.ts`, `src/world/characterLife/**` e arte do Lab/Command ficam fora da primeira edição. Se um teste de integração demonstrar necessidade de tocá-los, registrar causa, hash prévio e diff estrito antes da mudança.

## Contratos estáveis entre tarefas

```text
ProjectId, AgentId, RoomId, SkillId = UUID textual validado no Rust.
Agent.homeRoomId?: RoomId  // atribuição persistente
AgentView.currentRoomId?: RoomId  // apenas RuntimeManager/projeção, nunca DB
AgentPresence = {agentId, state, source, reason?, updatedAt}
PermissionDecision = ALLOW | ASK | DENY
PermissionContext = {agentId, projectId?, capabilityKey, scopeKey, operationId, contextToken}
AppErrorDto = {code, message, requestId?}
DomainEvent = {id, type, occurredAt, projectId?, agentId?, payload, correlationId?}
```

`contextToken` é uma vinculação opaca produzida a partir de operação, Agent, capability, escopo, alvo canônico, revisão e nonce, sem segredo nem payload bruto. Resolver approval exige igualdade constante do token e o mesmo `operationId`, request pendente/não expirado, política atual ainda válida e operação ainda aguardando. `check_permission` por si só não executa nada. Se Agent, Project ou target mudar, token muda e a approval antiga não serve.

## Review focus: entradas que devem ter teste específico

1. `homeRoomId` fora de `project_rooms`: rejeitar sem criar Agent parcial; coberto na Task 3.
2. Project arquivado/pausado com Agent runtime: bloquear start e normalizar recovery sem ressuscitar execução; Tasks 3 e 8.
3. Agent DENY, ASK pendente e approval reutilizada em outro `operationId/contextToken`: bloquear; Task 5.
4. DB de versão desconhecida/checksum alterado ou FK desligada: falhar startup sem fallback para mock; Tasks 2 e 7.
5. Save da Baia com falha de DB/reload: não mostrar “salvo”, preservar draft/erro e recuperar valores confirmados após restart; Tasks 7 e 9.

## Ordem de execução e gates

### Task 1 — Autoridade, preservação e toolchain

**Arquivos:** criar `review/backend-foundation-v1/authority/baseline.sha256.json`, `change-ledger.md`; nenhum código de produto.

**Interfaces:** produz inventário e hashes para todas as tarefas.

- [ ] Buscar checkout Git real com `git -C C:\Dev\Arcaica rev-parse --show-toplevel`, projetos configurados e candidatos em `C:\Dev`; registrar resultado. Se houver, verificar branch/status e preservar alterações. Se não houver, **não** rodar `git init`.
- [ ] Registrar versões `rustc --version`, `cargo --version`, `node --version`, `npm --version` e requisitos Windows/Tauri; verificar que toolchain Rust compila um crate trivial antes de alterar Cargo.
- [ ] Gerar inventário SHA256 de `src/**`, `src-tauri/**`, `public/assets/**`, docs canônicos e `package*.json`, excluindo artefatos gerados e segredos; guardar contagem, tamanho, hash e timestamp UTC no JSON.
- [ ] Rodar baseline existente: `npm run build`, `npm run lint`, `npm run test:nucleus`, `npm run test:rooms` e os testes específicos de Character Life já usados no checkout; registrar comandos, exit codes e falhas preexistentes em `QA.md`. Não converter falha anterior em PASS.
- [ ] Gate: inventário reproduzível, diferenças preexistentes classificadas e caminho de versionamento registrado; sem implementação se origem do checkout estiver ambígua.

### Task 2 — SQLite, migrations, seed e recovery básico

**Arquivos:** `src-tauri/Cargo.toml`, `src-tauri/migrations/*.sql`, `src-tauri/src/db/{mod,migrator,seed}.rs`, `src-tauri/tests/migration.rs`.

**Interfaces:** `Db::open(path) -> Result<Db, AppError>`; `migrate(&mut Connection) -> Result<SchemaVersion, AppError>`; `seed_rooms(&mut Connection)`; `recover_interrupted(&mut Connection)`; `Db::run(F) -> Future<Result<T,AppError>>` executa fora da thread de UI.

- [ ] Escrever testes que aplicam **somente 0001**, **0001+0002** e **0001+0002+0003** em DBs temporários independentes; em cada versão, `PRAGMA foreign_key_check` retorna vazio e o DB reabre na versão reconhecida. Verificar todas as tabelas/índices/constraints do Apêndice A, PRAGMAs efetivos, seed exatamente cinco Rooms, segunda abertura idempotente e zero Projects/Agents.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --test migration`; confirmar RED pela ausência da API/schema.
- [ ] Implementar `rusqlite` bundled, UUID, serde, SHA256 e tempo; criar executor serializado via `Arc<Mutex<Connection>>` usado apenas em `tauri::async_runtime::spawn_blocking`; `busy_timeout` 5 s; nenhuma `.await` com lock retido. Aplicar `foreign_keys=ON`, WAL, FULL e ler de volta.
- [ ] Criar migrator: `_schema_migrations` do Apêndice A, `include_str!` dos três scripts, hash SHA256 do texto SQL, rejeição de versão desconhecida/checksum divergente, transação `IMMEDIATE` por migration e registro da versão na mesma transação. Aplicar seed com `ON CONFLICT(key) DO NOTHING` sem sobrescrever customização.
- [ ] Testar FK negativa, SQL malformado com rollback, DB read-only, lock/busy, versão desconhecida, checksum divergente e reabertura de cada versão reconhecida; falha continua fail-closed e nunca toca DB real ou fixtures.
- [ ] Rodar teste focado, `cargo test --manifest-path src-tauri/Cargo.toml` e `cargo fmt --manifest-path src-tauri/Cargo.toml --check`; registrar resultados e schema dump em `review/backend-foundation-v1/schema/`.

### Task 3 — Project/Agent/Room e transações de identidade

**Arquivos:** `domain/{project,agent,event}.rs`, `repositories/{project,room,agent,history}.rs`, `services/{project,agent,activity,event_bus}.rs`, `src-tauri/tests/repository.rs`.

**Interfaces:** `ProjectService::{create,update,archive,list,get}`; `AgentService::{create,update,archive,set_home_room,save_profile,save_appearance,list,get}`. Todos retornam DTO de domínio ou `AppError`, nunca string SQL.

- [ ] Escrever RED para nome vazio/longo, slug estável, UUID distinto, Project `ACTIVE/PAUSED/ARCHIVED`, Room N:N, Agent com Project opcional, `homeRoomId` válido/invalidado por associação, criação completa e rollback por falha na aparência.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --test repository`; confirmar falha esperada.
- [ ] Implementar validação Rust e repositories com parâmetros SQL; operações compostas usam `transaction_with_behavior(Immediate)`. Criar aqui os métodos mínimos `EventSink::record(tx,event)` e `ActivityRepository::record(tx,entry)` para que `create_agent` grave Agent, profile, appearance, Presence OFFLINE, Event e uma Activity no mesmo commit. Task 6 amplia consultas e tipos de histórico. `save_profile` e `save_appearance` preservam `updated_at`; save conjunto no Agent Bay usa comando/transação atômicos quando nome e aparência mudam juntos.
- [ ] Testar archive sem hard delete: Project/Agent desaparecem de listas padrão, reaparecem em consulta com `includeArchived`, FKs/histórico permanecem; start em Project PAUSED/ARCHIVED é negado.
- [ ] Rodar testes focados e suíte Rust. Registrar IDs/linhas afetadas e hashes no ledger.

### Task 4 — Skills, capabilities, connectors como dados passivos

**Arquivos:** `domain/skill.rs`, `repositories/skill.rs`, `services/agent.rs`, `src-tauri/tests/skills.rs`.

**Interfaces:** `SkillRepository::{create,list,list_for_agent,set_for_agent}`; `CapabilityRegistry::get(key)` para chaves registradas. Nenhum `execute` nesta Task.

- [ ] Escrever RED para Skill catálogo vazio válido, criação de Skill `CUSTOM` pelo usuário, chave única, vínculo N:N idempotente, priority, desabilitar sem apagar, config JSON com tamanho máximo e FK de Agent/Skill inválidos.
- [ ] Rodar teste focado para RED; implementar repository e service com transação de mudança, Event/Activity sanitizados e somente definições nativas comprovadas no seed. Uma Skill `CUSTOM` pode ser criada sem ativar capability externa.
- [ ] Testar que connectors permanecem inertes e `secret_ref` nunca é secret plaintext; nenhuma chamada de rede. Rodar suíte Rust.

### Task 5 — PermissionService e approvals ligadas ao contexto

**Arquivos:** `domain/permission.rs`, `repositories/permission.rs`, `services/permission.rs`, `src-tauri/tests/permission.rs`.

**Interfaces:** `evaluate(PermissionContext) -> PermissionDecision`; `request(PermissionContext, safe_summary) -> ApprovalRequest`; `resolve(request_id, operation_id, context_token, decision) -> Result`; `authorize(PermissionContext) -> Allow | Pending | Denied`.

- [ ] Escrever RED separado para Agent DENY > Project ALLOW/default ALLOW; Agent ASK > Project ALLOW; Project DENY quando não há regra Agent; default DENY para capability sensível sem regra; regra de escopo exato sem wildcard.
- [ ] Escrever RED para ASK não chamar executor, request com `operationId/contextToken`, expiração, reuso em outra operação/target/revisão, consumo único mesmo após APPROVED, dupla resolução concorrente e payload contendo chave/token/password redigido no armazenamento e no Event.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --test permission` e observar falhas esperadas.
- [ ] Implementar avaliação central e token opaco (hash de campos canônicos + nonce; não aceitar token vindo da UI como autoridade isolada). `resolve` verifica request pendente, contexto e tempo dentro de transação `IMMEDIATE`; `consumed_at` torna a aprovação de uso único e `ALLOW_ONCE` não cria regra permanente. Reavaliar política antes de qualquer execução.
- [ ] Rodar testes focados e suíte Rust. Registrar matriz DENY/ASK/ALLOW com evidência de zero efeitos antes da aprovação.

### Task 6 — Events, Activity, Memory e dados de histórico

**Arquivos:** ampliar `domain/event.rs`, `repositories/history.rs`, `services/{activity,event_bus}.rs`; criar `domain/memory.rs`, `repositories/{memory,conversation}.rs`, `services/memory.rs`, `src-tauri/tests/history.rs`.

**Interfaces:** `EventSink::record(tx, event)` e `ActivityRepository::record(tx, entry)`; `MemoryService::{create,list,archive}`; consultas de Event/Activity paginadas.

- [ ] Escrever RED para state + Event + Activity atômicos, ordem por `occurred_at,id`, uma Activity por criação, payload sanitizado, Memory com escopo/proveniência e archive preservando registro.
- [ ] Rodar teste focado; ampliar os registros mínimos da Task 3 e criar EventBus in-process. Publicar evento in-process/Tauri só após commit; falha de envio não reverte commit e bootstrap reconcilia. `source_event_id` de Memory referencia Event existente.
- [ ] Implementar schema/repository básico de Conversation/Message/Artifact/Finding/Goal/Mission/Task/Usage sem ativar orquestração; teste de FK, paginação e não inventar usage/cost.
- [ ] Rodar suíte Rust e registrar catálogo de eventos reais; marcar eventos ainda não produzidos como `PLANNED`.

### Task 7 — Bootstrap Tauri, IPC tipada e erro visível

**Arquivos:** `src-tauri/src/lib.rs`, `ipc/{mod,commands,dto,error}.rs`, `src/backend/{arcadiaApi,types,mappers}.ts`, `src/core/{store,types}.ts`, `src/App.tsx`, testes Rust IPC/TS.

**Interfaces:** commands da tabela IPC abaixo; `arcadiaApi.bootstrap(): Promise<BootstrapDto>`; store `{backendStatus:'BOOTING'|'READY'|'ERROR', dataSource:'SQLITE'|'MOCK_DEV'}`.

- [ ] Escrever RED para command validando DTO, erro `{code,message,requestId}` sem SQL, `backend_health` em READY/ERROR, `get_bootstrap` com Rooms e arrays vazios de Project/Agent no DB novo.
- [ ] Implementar `setup` Tauri que cria estado `Ready(Services)` ou `Error(safe_boot_error)`; erro de DB não encerra webview nem cai em fixture de produção. Commands async passam trabalho de DB a worker; `invoke_handler` registra somente comandos previstos.
- [ ] Adicionar `@tauri-apps/api` e `arcadiaApi` tipada; verificar `isTauri()` e permitir MockDataSource **apenas** no dev web com indicador visível. Em Tauri, falha mostra ERROR e retry somente após reparo externo/novo boot; nenhuma mutação operacional durante ERROR. Não instanciar o CommandEngine simulado com fixtures como autoridade de produção; controles de simulação existentes ficam indisponíveis/rotulados até migração posterior.
- [ ] Testar que `useFrame` e componentes R3F não importam `@tauri-apps/api` nem `arcadiaApi`; chamadas de mutação saem de ações de UI, nunca do render loop.
- [ ] Rodar `cargo test`, `npm run build`, `npm run lint`, testes frontend focados; verificar erros de IPC e boot com DB inacessível em app real.

### Task 8 — RuntimeManager, Presence authority e recovery

**Arquivos:** `runtime/{mod,manager}.rs`, `domain/presence.rs`, `services/runtime.rs`, `src-tauri/src/db/mod.rs`, `src-tauri/tests/restart.rs`.

**Interfaces:** `RuntimeService::{start,stop,state,run_memory_read,resume_memory_read}`; `PresenceAuthority` interna aceita somente `RUNTIME|PERMISSION|SYSTEM`; `RuntimeManager.current_room(agent_id)` é efêmero e inicializa em `home_room_id`.

- [ ] Escrever RED para start `STOPPED/OFFLINE → READY/IDLE`, stop `READY/IDLE → STOPPED/OFFLINE`, start negado em Agent disabled/archived ou Project paused/archived, e ausência de command `set_agent_presence` em produção.
- [ ] Escrever RED para capability local `memory.read`: Agent DENY não lê Memory; ASK cria approval e não lê; após approval válida o mesmo intent lê apenas Memory do Agent/Project autorizado; token/operationId diferente ou approval consumida não lê. Seed idempotente somente da definição `memory.read` quando esse executor local existir.
- [ ] Escrever RED para DB com `RUNNING/WAITING/READY` após crash: reabrir normaliza STOPPED/OFFLINE, registra Event/Activity uma vez; segunda reabertura não duplica; `currentRoom` visual não altera `home_room_id`.
- [ ] Implementar manager local com cancelamento seguro, sem loop autônomo, provider ou ferramenta. O intent `memory.read` usa exclusivamente repository local e PermissionService, registra status em `agent_intents`, consome aprovação na mesma transação da leitura autorizada e não concatena Memory em prompt. Presence e runtime state são atualizados em uma transação. Override só em build/test DEV isolado, não registrado no `invoke_handler` de release.
- [ ] Rodar `cargo test --test restart`, suíte Rust e teste de shutdown sem travamento; medir tempo de recovery.

### Task 9 — Agent Bay e projeção frontend

**Arquivos:** `src/agents/{appearance.ts,AgentShowcase.tsx}`, `src/core/{store,types}.ts`, `src/rooms/presence.ts`, `src/App.tsx`, testes de integração frontend.

**Interfaces:** `arcadiaApi.agents.list/get/save`, `arcadiaApi.skills.listForAgent/set`, `arcadiaApi.permissions.get/set`, `arcadiaApi.memory.list/create`; evento `agent-changed` invalida detail/list.

- [ ] Escrever RED para lista real inicialmente vazia sem crash (hoje `AgentShowcase` assume `core.agents[0]`), listar todos Agents inclusive novo, seleção/draft determinísticos, save atômico de nome/cor/LED/finish/accessory, erro de save sem mensagem falsa, refresh sem sair da sala e reload com valores do DB.
- [ ] Conectar a Baia com `get_agent`; `appearanceActions` fica apenas draft/preview. Save aguarda IPC, reconcilia resposta canônica e atualiza store. Não ler/importar `arcadia.agent-appearance.v1` para UUID real; não apagar a chave antiga.
- [ ] Expor Skills, regras de Permission e Memory persistentes na Baia com UX mínima existente; Support Bots permanecem separados. Lista de Project usa dados de backend. O mapper de Room deriva contexto do Project explicitamente selecionado em `project_rooms` (ou nenhum), jamais da primeira associação arbitrária; `projectPresence` recebe DTO de backend e continua apenas projeção visual.
- [ ] Rodar testes TS/React relevantes, `npm run build`, `npm run lint`; executar em Tauri real criar/salvar/recarregar e observar UI/world sincronizados.

### Task 10 — QA de persistência, performance e pacote de revisão

**Arquivos:** `review/backend-foundation-v1/{architecture,schema,permissions,events,ipc,QA,PERFORMANCE,DIFFERENCES,REVIEW_STATUS}.md`, evidências em subpastas; ledger final.

**Interfaces:** entrega evidências, sem novo comportamento.

- [ ] Rodar suíte Rust inteira, build/lint, suites de frontend, integração IPC, FK, permission, recovery e erros. Registrar comando, exit code, contagem e limites de cada classe. Não resumir apenas “N testes passaram”.
- [ ] Em Tauri real, gravar sequência contínua: boot → Project → Agent → home Room → aparência → Skill → Permission → Memory → fechar → reabrir → mesmos dados → Presence e UI sincronizadas. Sem fixture injetada/reload truque. Capturar DB path sanitizado e UUIDs de evidência.
- [ ] Medir mediana e p95, com amostra/host declarados: app bootstrap, DB open, migration, bootstrap query, Project list, Agent detail e save appearance. Usar DB novo e DB com fixture grande local; `EXPLAIN QUERY PLAN` nas consultas principais. Não mudar FULL para NORMAL sem revisão.
- [ ] Comparar SHA256 e change ledger com baseline; quaisquer mudanças em Command, Character Life, Lab ou assets exigem justificativa e diff. Preservar logs sem segredos e gerar `DIFFERENCES.md` honesto.
- [ ] Gate final: `REVIEW_STATUS.md` distingue testes automatizados, integração Tauri, browser/UI, restart local, vídeo humano e pendências. Depois de V1, **STOP** antes de provider/MCP/Nodus/terminal/autonomia.

## Catálogo IPC previsto

| Command | Entrada → saída | Service e regra |
| --- | --- | --- |
| `backend_health` | vazio → status/schemaVersion/dbConnected | BootState, sem expor path/erro SQL |
| `get_bootstrap` | vazio → Projects/Rooms/AgentSummary/ActivitySummary | Queries agrupadas, leitura consistente |
| `list_projects`, `get_project` | filtro/id → summary/detail | ProjectRepository, paginação |
| `create_project`, `update_project`, `archive_project` | DTO validado → Project | ProjectService, transação + Event/Activity |
| `list_rooms` | filtro → Room[] | RoomRepository |
| `list_agents`, `get_agent` | filtro/id → summary/detail | AgentRepository; `homeRoomId` persistente |
| `create_agent`, `update_agent`, `archive_agent` | DTO → Agent | AgentService; operação composta |
| `set_agent_home_room` | agentId/homeRoomId? → Agent | AgentService; validar `project_rooms` |
| `save_agent_profile`, `save_agent_appearance`, `save_agent` | agentId + draft/revision → AgentDetail | AgentService; `save_agent` reúne campos da Baia em uma transação |
| `create_skill`, `list_skills`, `list_agent_skills`, `set_agent_skill` | DTO/filtros/vínculo → Skill/Skill[]/AgentSkill | SkillRepository + AgentService; criação só `CUSTOM` |
| `get_permission_rules`, `set_permission_rule` | subject/capability/scope → rule(s) | PermissionService; auditoria |
| `check_permission`, `list_approval_requests`, `resolve_approval_request` | contexto/requestId/token → decisão/request | PermissionService; `check` não executa |
| `list_memory`, `create_memory`, `archive_memory` | filtro/DTO/id → entries | MemoryService; provenance |
| `list_activities`, `list_events` | filtros paginados → itens | HistoryRepository |
| `start_agent`, `stop_agent`, `get_runtime_state` | agentId → state | RuntimeService; Presence backend only |
| `run_agent_memory_read`, `resume_agent_memory_read` | agentId, scope, operationId → resultado ou approval pendente | RuntimeService + PermissionService; única capability executável V1 |

`set_agent_presence` não aparece no catálogo de produção. `currentRoomId` não é aceito em create/update Agent. As strings de evento Tauri são `arcadia://project-changed`, `arcadia://agent-changed`, `arcadia://presence-changed` e `arcadia://activity-created`, com `{eventId, entityId, occurredAt}`; payload completo vem de query pós-commit.

## Fronteiras transacionais e resultado

| Operação | Uma transação `IMMEDIATE` contém | Emissão posterior |
| --- | --- | --- |
| Create Project | project, associações explícitas, Event, uma Activity | `project-changed`, `activity-created` |
| Create Agent | agent, profile, appearance, Presence OFFLINE, Event, uma Activity | `agent-changed`, `presence-changed`, `activity-created` |
| Save Agent Bay | profile, appearance, acessórios, `updated_at`, Event, Activity se relevante | `agent-changed` |
| Set Skill/Permission | vínculo/regra, Event e Activity de mudança material | `agent-changed` ou `activity-created` |
| ASK/resolve | approval request/status, Event, Activity apropriada | `activity-created` |
| Runtime start/stop/recovery | runtime_state, Presence, Event, Activity útil | `presence-changed`, `agent-changed` |
| Create/archive Memory | entry/tombstone, Event, Activity útil | `activity-created` |

Se o commit falhar, nenhum Event Tauri é emitido. Se emissão após commit falhar, estado persiste e `get_bootstrap`/query posterior recupera. App não reconstrói tabelas por replay de Events.

## Apêndice A — SQL completo proposto para revisão

Os scripts abaixo são o conteúdo pretendido dos três arquivos em `src-tauri/migrations/`. Timestamps e UUIDs são fornecidos pelos services Rust. O migrator cria `_schema_migrations` antes de aplicar o primeiro script; PRAGMAs rodam **fora** de transação, antes da migration. Nenhum SQL deste apêndice foi executado no banco do usuário.

### Bootstrap do migrator, fora das migrations versionadas

```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = FULL;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS _schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  checksum TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
```

O `IF NOT EXISTS` acima vale somente para a tabela de controle do migrator. As migrations versionadas abaixo não usam esse mecanismo como substituto de controle de versão.

O seed idempotente roda **após** as três migrations, com parâmetros ligados e UUID gerado apenas para chave ainda ausente:

```sql
INSERT INTO rooms (id, key, display_name, kind, enabled, created_at, updated_at)
VALUES (?1, ?2, ?3, ?4, 1, ?5, ?5)
ON CONFLICT(key) DO NOTHING;
```

Executar uma vez por `COMMAND`, `LAB`, `WORKSHOP`, `ACADEMY`, `STUDIO`; `kind=key`. Não inserir Project/Agent. Quando a Task 8 habilitar o executor local `memory.read`, seu seed usa:

```sql
INSERT INTO capabilities (key, description, risk, provider, required_permission, enabled, created_at, updated_at)
VALUES ('memory.read', 'Ler memória local do Agent ou Project autorizado', 'LOW', 'LOCAL_CORE', 'memory.read', 1, ?1, ?1)
ON CONFLICT(key) DO NOTHING;
```

Nenhuma outra capability é marcada executável por conveniência.

### `0001_core.sql`

```sql
CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE CHECK (key IN ('COMMAND','LAB','WORKSHOP','ACADEMY','STUDIO')),
  display_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('COMMAND','LAB','WORKSHOP','ACADEMY','STUDIO')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  description TEXT,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','PAUSED','ARCHIVED')),
  default_room_id TEXT REFERENCES rooms(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);

CREATE TABLE project_rooms (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (project_id, room_id)
);
CREATE INDEX idx_project_rooms_room ON project_rooms(room_id, project_id);

CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  role TEXT,
  description TEXT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  home_room_id TEXT REFERENCES rooms(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('ENABLED','DISABLED','ARCHIVED')),
  runtime_state TEXT NOT NULL CHECK (runtime_state IN ('STOPPED','READY','RUNNING','WAITING','ERROR')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX idx_agents_project_status ON agents(project_id, status, created_at);
CREATE INDEX idx_agents_home_room ON agents(home_room_id);

CREATE TABLE agent_profiles (
  agent_id TEXT PRIMARY KEY REFERENCES agents(id) ON DELETE RESTRICT,
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 120),
  role TEXT,
  instructions TEXT NOT NULL DEFAULT '',
  personality TEXT NOT NULL DEFAULT '',
  response_style TEXT NOT NULL DEFAULT '',
  model_preference TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE agent_appearances (
  agent_id TEXT PRIMARY KEY REFERENCES agents(id) ON DELETE RESTRICT,
  shell_color TEXT NOT NULL CHECK (length(shell_color) = 7),
  accent_color TEXT NOT NULL CHECK (length(accent_color) = 7),
  led_color TEXT NOT NULL CHECK (length(led_color) = 7),
  finish TEXT NOT NULL CHECK (finish IN ('MATTE','SATIN','GLOSSY','METALLIC')),
  expression_preset TEXT NOT NULL CHECK (expression_preset IN ('DEFAULT','HAPPY','FOCUSED')),
  variant TEXT NOT NULL CHECK (variant IN ('CANONICAL','GITHUB','DRONE')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE accessories (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('HEADSET','CAP','BADGE','PIN','VISOR','HEAD','BODY','SENSOR')),
  asset_path TEXT,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE agent_accessories (
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  accessory_id TEXT NOT NULL REFERENCES accessories(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (agent_id, accessory_id)
);

CREATE TABLE agent_presence (
  agent_id TEXT PRIMARY KEY REFERENCES agents(id) ON DELETE RESTRICT,
  state TEXT NOT NULL CHECK (state IN ('OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED')),
  reason TEXT,
  source TEXT NOT NULL CHECK (source IN ('RUNTIME','PERMISSION','SYSTEM','MISSION','ERROR')),
  updated_at TEXT NOT NULL
);
```

`projects.default_room_id` e `agents.home_room_id` precisam de verificação de pertinência a `project_rooms` em ProjectService/AgentService; FK simples assegura que a Room existe. `currentRoomId` não é coluna. Variante `GITHUB/DRONE` é somente aparência, nunca criação automática de Support Bot ou papel operacional.

### `0002_capabilities_permissions.sql`

```sql
CREATE TABLE skills (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL CHECK (origin IN ('NATIVE','PLUGIN','MCP','CUSTOM')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE skill_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE skill_package_skills (
  package_id TEXT NOT NULL REFERENCES skill_packages(id) ON DELETE RESTRICT,
  skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  PRIMARY KEY (package_id, skill_id)
);

CREATE TABLE agent_skills (
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  enabled INTEGER NOT NULL CHECK (enabled IN (0,1)),
  priority INTEGER NOT NULL DEFAULT 0,
  config_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (agent_id, skill_id)
);

CREATE TABLE capabilities (
  key TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  risk TEXT NOT NULL CHECK (risk IN ('LOW','MEDIUM','HIGH')),
  provider TEXT NOT NULL,
  required_permission TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE connectors (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('MCP','API','WEBSOCKET','CLI','LOCAL','NODUS','GITHUB','CUSTOM')),
  status TEXT NOT NULL CHECK (status IN ('DISCONNECTED','CONNECTING','CONNECTED','DEGRADED','OFFLINE','ERROR')),
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  secret_ref TEXT,
  config_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_connectors_project ON connectors(project_id, status);

CREATE TABLE connector_capabilities (
  connector_id TEXT NOT NULL REFERENCES connectors(id) ON DELETE RESTRICT,
  capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
  PRIMARY KEY (connector_id, capability_key)
);

CREATE TABLE agent_connectors (
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  connector_id TEXT NOT NULL REFERENCES connectors(id) ON DELETE RESTRICT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL,
  PRIMARY KEY (agent_id, connector_id)
);

CREATE TABLE permission_rules (
  id TEXT PRIMARY KEY,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
  scope_key TEXT NOT NULL DEFAULT '',
  decision TEXT NOT NULL CHECK (decision IN ('ALLOW','ASK','DENY')),
  source TEXT NOT NULL CHECK (source IN ('USER','PROJECT')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((agent_id IS NOT NULL) != (project_id IS NOT NULL))
);
CREATE UNIQUE INDEX idx_permission_agent_scope ON permission_rules(agent_id, capability_key, scope_key) WHERE agent_id IS NOT NULL;
CREATE UNIQUE INDEX idx_permission_project_scope ON permission_rules(project_id, capability_key, scope_key) WHERE project_id IS NOT NULL;

CREATE TABLE agent_intents (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
  scope_key TEXT NOT NULL DEFAULT '',
  context_token TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('RECEIVED','PROCESSING','WAITING_PERMISSION','COMPLETED','FAILED','CANCELLED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX idx_agent_intents_agent_time ON agent_intents(agent_id, created_at DESC);

CREATE TABLE approval_requests (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  capability_key TEXT NOT NULL REFERENCES capabilities(key) ON DELETE RESTRICT,
  scope_key TEXT NOT NULL DEFAULT '',
  operation_id TEXT NOT NULL REFERENCES agent_intents(id) ON DELETE RESTRICT,
  context_token TEXT NOT NULL,
  description TEXT NOT NULL,
  payload_summary TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING','APPROVED','DENIED','EXPIRED','CANCELLED')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  resolved_at TEXT,
  consumed_at TEXT
);
CREATE INDEX idx_approvals_pending_agent ON approval_requests(agent_id, status, expires_at);
CREATE UNIQUE INDEX idx_approvals_operation_pending ON approval_requests(operation_id, context_token) WHERE status = 'PENDING';
```

`connectors` é inventário passivo neste marco; não há seed de instâncias nem execução. `required_permission` é uma chave de política documentada; catálogo e policy validator exigem chave não vazia/registrada antes de habilitar capability. `scope_key` é escopo exato, sem wildcard. `payload_summary` recebe apenas texto gerado por sanitizador de allowlist, nunca payload original.

### `0003_history_memory.sql`

```sql
CREATE TABLE events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  correlation_id TEXT,
  payload_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX idx_events_project_time ON events(project_id, occurred_at DESC, id DESC);
CREATE INDEX idx_events_agent_time ON events(agent_id, occurred_at DESC, id DESC);

CREATE TABLE activities (
  id TEXT PRIMARY KEY,
  event_id TEXT UNIQUE REFERENCES events(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL CHECK (severity IN ('INFO','SUCCESS','WARNING','ERROR')),
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX idx_activities_time ON activities(created_at DESC, id DESC);
CREATE INDEX idx_activities_project_time ON activities(project_id, created_at DESC);

CREATE TABLE memory_entries (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK (kind IN ('NOTE','FACT','DECISION','INSIGHT','SESSION_SUMMARY','PREFERENCE','CONTEXT')),
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 16384),
  source TEXT NOT NULL CHECK (source IN ('USER','AGENT','SYSTEM','IMPORT')),
  created_by TEXT,
  source_event_id TEXT REFERENCES events(id) ON DELETE RESTRICT,
  confidence REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT,
  CHECK (project_id IS NOT NULL OR agent_id IS NOT NULL)
);
CREATE INDEX idx_memory_project_time ON memory_entries(project_id, archived_at, created_at DESC);
CREATE INDEX idx_memory_agent_time ON memory_entries(agent_id, archived_at, created_at DESC);

CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  title TEXT,
  provider TEXT NOT NULL CHECK (provider IN ('LOCAL','CHATGPT','CODEX','CLAUDE','CLAUDE_CODE')),
  external_session_id TEXT,
  summary TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);
CREATE INDEX idx_conversations_project_time ON conversations(project_id, archived_at, updated_at DESC);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE RESTRICT,
  role TEXT NOT NULL CHECK (role IN ('USER','ASSISTANT','SYSTEM','TOOL')),
  content TEXT NOT NULL CHECK (length(content) <= 65536),
  created_at TEXT NOT NULL
);
CREATE INDEX idx_messages_conversation_time ON messages(conversation_id, created_at, id);

CREATE TABLE artifacts (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  path TEXT,
  uri TEXT,
  metadata_json TEXT,
  source_event_id TEXT REFERENCES events(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (path IS NOT NULL OR uri IS NOT NULL)
);
CREATE INDEX idx_artifacts_project_time ON artifacts(project_id, created_at DESC);

CREATE TABLE findings (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  severity TEXT,
  confidence REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  status TEXT NOT NULL CHECK (status IN ('OPEN','CONFIRMED','REJECTED','RESOLVED')),
  source_event_id TEXT REFERENCES events(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_findings_project_status ON findings(project_id, status, updated_at DESC);

CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE','COMPLETED','CANCELLED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_goals_project_status ON goals(project_id, status);

CREATE TABLE missions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  goal_id TEXT REFERENCES goals(id) ON DELETE RESTRICT,
  assigned_agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PLANNED','WAITING_APPROVAL','RUNNING','PAUSED','BLOCKED','COMPLETED','FAILED','CANCELLED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_missions_project_status ON missions(project_id, status, updated_at DESC);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  mission_id TEXT NOT NULL REFERENCES missions(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING','READY','WORKING','WAITING','BLOCKED','DONE','FAILED','CANCELLED','INTERRUPTED')),
  order_index INTEGER NOT NULL CHECK (order_index >= 0),
  assigned_agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (mission_id, order_index)
);
CREATE INDEX idx_tasks_mission_status ON tasks(mission_id, status, order_index);

CREATE TABLE usage_records (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
  mission_id TEXT REFERENCES missions(id) ON DELETE RESTRICT,
  input_tokens INTEGER CHECK (input_tokens IS NULL OR input_tokens >= 0),
  output_tokens INTEGER CHECK (output_tokens IS NULL OR output_tokens >= 0),
  cost_minor INTEGER CHECK (cost_minor IS NULL OR cost_minor >= 0),
  currency TEXT,
  source_event_id TEXT REFERENCES events(id) ON DELETE RESTRICT,
  recorded_at TEXT NOT NULL,
  CHECK ((cost_minor IS NULL AND currency IS NULL) OR (cost_minor IS NOT NULL AND currency IS NOT NULL))
);
CREATE INDEX idx_usage_project_time ON usage_records(project_id, recorded_at DESC);
```

## Revisão final deste plano

Antes da execução, Gabriel revisa especialmente: `home_room_id`/`currentRoom`, SQL das três migrations, política de Project/Room e defaults de permissão, boot/error sem fixtures, baseline sem Git e o nível de integração da Baia. Mudança de schema após primeira DB real requer nova migration; não editar migration aplicada. A aprovação deste plano autoriza começar pela Task 1 e cumprir gates em ordem; nenhum provider ou executor externo está incluído.
