# Bloco C — Nodus, trabalhadores dinâmicos e corpo nas salas

**FROZEN_IN_THIS_PASS — checkpoint2026-10-15.** Gabriel desenvolverá o MCP separadamente. Este arquivo é desenho futuro, não trabalho autorizado agora. Nenhuma tabela/migration/CLI/bridge externa deve ser criada para antecipar esse bloco; números propostos aqui serão revalidados quando ele voltar ao escopo.

**Goal:** Delegação confirmada cria trabalhadores reais, com origem/session identity e estado observável no mundo, preservando Arcádia independente.

**Spec:** `docs/superpowers/specs/2026-10-14-computer-memory-dynamic-agents-design.md`.
**Master plan:** `../2026-10-14-computer-memory-dynamic-agents.md`. Aplicar todas as Global Constraints.

## C1 — contrato e bridge Nodus

**Pré-condição de escopo:** este é um bloco novo proposto. Revalidar AGENTS.md, frozen gates e authority do checkout Nodus antes de qualquer alteração. O plano não altera certificações existentes. Ler skills de security architecture/threat modeling do Nodus antes da implementação do bridge.

**Fontes reais a reutilizar no Nodus:**

- `C:/Dev/Nodus/packages/terminal-runtime/src/execution-adapter.ts`
- `C:/Dev/Nodus/packages/terminal-runtime/src/provider-cli-adapter.ts`
- `C:/Dev/Nodus/packages/terminal-runtime/src/codex-adapter.ts`
- `C:/Dev/Nodus/packages/orchestration/src/run-service.ts`
- `C:/Dev/Nodus/packages/orchestration/src/permission-service.ts`
- `C:/Dev/Nodus/packages/events/src/event-map.ts`
- `C:/Dev/Nodus/packages/persistence/src/migrations.ts` e repositories existentes.

**Observação importante da fonte:** RunService publica RUN_STARTED antes de obter DISPATCHED do adapter. Portanto RUN_STARTED sozinho não pode criar robô nem provar que a CLI iniciou. Exigir receipt da identidade de sessão/processo pelo adapter. Exit code 0 também não prova que a tarefa foi cumprida ou arquivos foram alterados.

**Criar na Arcádia:** `src-tauri/src/infrastructure/nodus/{mod.rs,stdio.rs,protocol.rs}`, `src-tauri/src/services/nodus_bridge.rs`, `src-tauri/tests/nodus_bridge.rs`, `src-tauri/src/ipc/work.rs`.

**Propor/criar no Nodus somente no bloco aprovado:**

- `packages/arcadia-bridge/package.json`, `src/{index.ts,contracts.ts,stdio-server.ts,owner-client.ts}`
- `packages/orchestration/src/arcadia-work-service.ts` e teste correspondente
- `packages/persistence/src/arcadia-bridge-repository.ts` e teste correspondente
- `apps/desktop/electron/main/arcadia-bridge.ts` e teste correspondente.

**Modificar no Nodus:** wiring do processo proprietário em `apps/desktop/electron/main/index.ts` (confirmar entrypoint no início); exports/package manifests; `run-service.ts` somente para request identity/dispatch receipt; event-map; migrations adicionando `0011_arcadia_bridge` após o atual `0010_ev12_bundle_references`, sem reescrever versões anteriores. Não transplantar o migrator Arcádia para o Nodus.

**Ownership:** stdio MCP host não cria um segundo core application/DB/runtime. Ele se conecta ao owner Nodus por named pipe restrito ao usuário local e handshake por sessão. Owner controla launch/permissions/transactions. Sem HTTP local, leitura de account tokens ou acesso direto da Arcádia ao SQLite do Nodus. Se Nodus não estiver ativo, retornar NODUS_UNAVAILABLE, mantendo Arcádia normal.

```ts
type BridgeIdentity = { protocolVersion: 1; instanceId: string; capabilities: string[] };
type SubmitWork = {
  clientRequestId: string; idempotencyKey: string; contextHash: string;
  projectBindingId: string; sourceRevision: number;
  instruction: string; contextText: string;
  executorId: string; maxWorkers: number; expiresAt: string;
};
type WorkReceipt = {
  instanceId: string; clientRequestId: string; workId: string;
  workerId?: string; sessionId?: string; sequence: number;
  type: 'ACCEPTED'|'SESSION_CONFIRMED'|'PROGRESS'|'WAITING_APPROVAL'|
        'SUCCEEDED'|'FAILED'|'CANCEL_CONFIRMED'|'ARTIFACT'|'FINDING';
  occurredAt: string; metadata: Record<string, unknown>;
};
// MCP tools propostos: capabilities, submit_work, get_work,
// list_work_events(workId, afterSequence, limit<=100), cancel_work(workId, requestId).
```

**Limites:** contextText <=32 KiB; instruction <=16 KiB; frame <=256 KiB; lote <=100 eventos; timeout de handshake 5s; requests 30s; máximo três workers e nenhuma delegação recursiva inicial. Observar trabalho longo por cursor, não manter HTTP/request sem limite. Logs técnicos não contêm prompt/contexto ou raw stdout por padrão.

**Persistência Nodus proposta:** `arcadia_bridge_requests` com instance/clientRequest/idempotencyKey/contextHash/projectId/workId/status UNIQUE(client identity,idempotencyKey); `arcadia_bridge_receipts` com sequência por work e payload sanitizado limitado. Vínculo request→run precisa compartilhar a transação de criação da Run; o RunService atual cria ID internamente, então adaptar com request identity explícita/atomic repository operation. Registro apenas em Map não satisfaz restart/idempotência. Em crash na janela de dispatch, marcar UNKNOWN e reconciliar, sem relançar automaticamente.

**Permissões:** autenticar peer/projeto/instância; Nodus valida source/cwd/config/expiry. O grant de delegação da Arcádia não permite ignorar sandbox ou permission mode do executor. Availability contém capacidades factuais; um CLI instalado sem auth acessível não é live PASS. Não contornar restrições de plano/CLI nem copiar credenciais de outro app.

- [ ] Primeiro contratos offline em nodus_bridge e arcadia-work-service.test: versão desconhecida, frames gigantes, spoofed peer, Project errado, token/context trocado, expirado, submit duplicado, mesmo key com payload diferente, out-of-order e reconnect por cursor.
- [ ] Implementar owner/broker e persistência idempotente antes de executar CLI real. Testar duas conexões concorrentes ao mesmo owner sem duplicar runtime/Run.
- [ ] Arcádia: `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test nodus_bridge -- --test-threads=1`.
- [ ] Nodus: `pnpm exec vitest run packages/orchestration/src/arcadia-work-service.test.ts packages/persistence/src/arcadia-bridge-repository.test.ts apps/desktop/electron/main/arcadia-bridge.test.ts --maxWorkers=2`; schema apply/reopen/FK e regressões de RunService/permission pertinentes.
- [ ] Live QA somente com CLI/plano/budget aprovados e Project QA: confirmar uma sessão real, cancelar pela autoridade Nodus, reconectar e localizar mesmo workId. CLI indisponível vira gate pendente, não fallback para terminal irrestrito.

**Entregável:** bridge autentica/reconcilia trabalho real. Contrato/transport fake é OFFLINE_IMPLEMENTED, não NODUS_LIVE_PASS.

## C2 — WorkService, worker identities e notificações

**Criar:** `src-tauri/migrations/0021_work_sessions.sql`, `src-tauri/src/domain/work.rs`, `repositories/work.rs`, `services/work.rs`, `services/work_notifications.rs`, `src/work/WorkInspector.tsx`, `src-tauri/tests/{work_lifecycle.rs,work_recovery.rs}`, `scripts/work-events-tests.mjs`.

**Modificar:** IPC work, backend API/types/projections, source Project binding, services/agent.rs e embodiment.rs com helpers transacionais, personal notifications repository. Não invocar services que fazem commit próprio dentro de uma tx de criação do worker.

**Schema em ordem:**

1. `nodus_project_bindings`: id PK; arcadia_project_id FK projects; source_id FK workspace_sources; nodus_instance_id; nodus_project_id; status ENABLED/DISABLED; revision; timestamps; uniqueness de mapeamento ativo. IDs dos Projects não são assumidos iguais entre apps.
2. `work_requests`: id PK; requester_subject_id FK; project_id FK; source_id FK; binding_id FK opcional para Nodus; host ARCADIA/NODUS/EXTERNAL_OBSERVER; idempotency_key UNIQUE por requester; context_hash; source_revision; instruction/context reference limitada; requested_executor; requested_worker_count 1..3; status REQUESTED/WAITING_PERMISSION/AUTHORIZED/SUBMITTING/ACCEPTED/RUNNING/WAITING/SUCCEEDED/FAILED/CANCEL_REQUESTED/CANCELLED/INTERRUPTED/UNKNOWN; timestamps.
3. `worker_origins`: agent_id PK/FK agents; work_request_id FK; origin_kind ARCADIA/CODEX/CLAUDE_CODE/EXTERNAL; adapter_instance_id; external_worker_id; capabilities_json limitado; timestamps; UNIQUE(adapter_instance_id,external_worker_id). Modelo só é exibido se reportado; não inferir pela CLI.
4. `worker_sessions`: id PK; agent_id FK worker_origins; work_request_id FK; external_session_id; room_id nullable FK rooms; last_sequence >=0; observed_state; observation_health FRESH/STALE/UNREACHABLE; last_seen_at; ended_at; UNIQUE(adapter_instance_id,external_session_id), com adapter_instance_id também presente e validado contra origin. Um worker ativo por session binding; sem sobrescrever home_room_id por movimento visual.
5. `work_receipts`: id PK; work_request_id FK; worker_session_id FK opcional; external_event_key UNIQUE; sequence; type; sanitized payload <=16 KiB; occurred_at/received_at. As referências a artifacts/findings existentes são validadas antes de vínculo, sem importar caminhos arbitrários como executáveis.
6. `work_event_cursors`: adapter_instance_id/work_request_id PK; last_sequence; updated_at. Eventos/cursor/estado/notificação compartilham commit.

**Transições e truth:** REQUESTED pode aparecer como item de trabalho, sem ator operacional. SESSION_CONFIRMED autenticado cria Agent/profile/appearance/embodiment/origin/session/event numa tx idempotente. Usar identidade dinâmica da tarefa; nenhuma população fictícia em seed. Se setup só criou Run mas falhou spawn, registrar FAILED e não criar worker operacional.

Native Agents existentes podem vincular execução própria a uma session identity ARCADIA sem duplicar Agent; Companion não recebe corpo de Project Agent. Observers externos só vinculam worker com sessão informada pelo adapter confiável, não inferida pelo PID/título da janela. Dados observados não concedem capacidade de controle. Control/observe capabilities ficam separados na UI.

**Recovery:** dedup por external_event_key e sequence; ignorar eventos antigos para projeção sem apagar histórico. Evento terminal é absorvente, salvo uma nova session identity. Heartbeat até 5s quando bridge permite, FRESH até15s sem atualização; depois STALE (não FAILED). Nodus indisponível mantém histórico e mostra observação sem atualização. Ao reabrir: consultar instance/work/session/cursor; sem auto-retry de tarefa. UNKNOWN de submit exige lookup por idempotencyKey antes de nova decisão.

**Approval relay:** manter origin approvalId/contextToken/expiry/target/authority no envelope; UI resolve via comando bridge autorizado e Nodus confirma/consome. Nenhum ACCEPT de delegação aprova alterações subsequentes de CLI. Se adapter não reporta approvals, rotular como não observável e direcionar à ferramenta externa, sem fabricar controles.

**Notifications:** mesma event identity alimenta Activity/notificação, uma por pedido de intervenção/falha/conclusão. Updates de progresso não enchem inbox. Action abre WorkInspector com Project/worker/operação original. Conclusão do processo e conclusão validada da tarefa são campos distintos; receipt de exit não valida automaticamente diff/findings.

- [ ] work_lifecycle: abrir app não cria Agent; ACCEPTED sem SESSION_CONFIRMED não cria; três confirmações únicas criam três corpos; replay cria zero adicionais; papéis são derivados da tarefa, sem roster fixo; mesmo worker em outra rodada mantém identidade.
- [ ] work_recovery: cancel solicitado/confirmado, lost ACK, event sequence regressiva, Nodus novo instanceId, approval vencida, reinstância após restart, Project archived/source revogada, observer sem controle e fonte offline.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test work_lifecycle --test work_recovery --test permission -- --test-threads=1` e migration0021 apply/reopen/FK.
- [ ] Native QA: uma delegação QA aprovada de três tarefas inofensivas, três sessões reais identificadas; progresso/approval/erro/conclusão factuais. Reabrir Arcádia durante trabalho sem reenviar request; desligar bridge e validar STALE/UNKNOWN; restaurar e reconciliar.

**Entregável:** equipe dinâmica real, com origem e receipts. Se as três sessões reais não forem verificadas, contar apenas OFFLINE/session-projection QA e manter acceptance live pendente.

## C3 — embodiment dinâmico e materialização revisada

**Criar:** `src/work/workerProjection.ts`, `src/world/WorkerEmbodimentBinding.tsx`, `scripts/worker-embodiment-tests.mjs`. Após revisão visual, criar `src/world/characterLife/WorkerArrival.tsx` e teste de lifecycle do efeito.

**Modificar:** `src/world/embodimentProjection.mjs`/declarações, `AgentEmbodimentBinding.tsx` somente para contrato de ownership compartilhado, consumidores do roster/backend no store, inspector/seleção e `src/world/characterLife/bindings.ts`. Não alterar assets, geometria das salas, população ambiental ou rotas como parte dessa entrega.

```ts
type WorkerActorProjection = {
  agentId: string; actorKey: string; sessionId: string; projectId: string;
  roomId: string; origin: string; state: string; health: string;
  arrivalKey: string; // estável por primeira confirmação, não por React mount
};
```

**Fatia 1:** aparecer sem efeito, apenas após session confirmada. Registry de actorKey único; mesma sessão não gera dois atores se inspeção/Room/Canvas remontarem. Mostrar nome/função/origem em detalhe e estado legível; sem dashboard de provider no corpo do robô.

Usar Rooms existentes e project_rooms N:N. Resolver Room válida do contexto/sessão ou atribuição configurada; se ausente, exibir trabalho no inspector como “sem sala atribuída”, sem ator no limbo. Execução não depende de câmera/canvas/Room carregados. QA de três corpos começa com Room válida atribuída. Não construir uma sala nova para cada Project neste bloco.

**Fatia 2:** Gabriel revisa uma proposta visual pequena antes de efeitos. Sugestão concreta para avaliar: halo cyan/white no piso + brilho curto + fumaça pequena em área válida, duração alvo <=1s, um efeito instanciado/pooled por chegada e alternativa de fade em reduced motion. Nenhuma decisão estética tomada no código antes dessa revisão. Sessão reidratada em bootstrap não repete chegada; terminal antes de animar cancela entrada sem aparentar trabalho atual.

**Final de sessão:** preservar histórico/identidade. Projeção pode manter concluído para inspeção e oferecer recolher; não sumir sem acesso a resultado. Limitar atores em tela por paginação/projeção de sala e disponibilizar overflow; não esconder worker ativo sem indicar quantidade/estado. Room vem de contexto autorizado Project/session; deslocamento não persiste home_room_id por frame.

- [ ] worker-embodiment-tests cobre confirmação ausente, três workers, key duplicada, remount, troca de Room, reconexão, bootstrap, evento terminal atrasado, actor fora de volume e reduced motion.
- [ ] Rodar `node --test scripts/worker-embodiment-tests.mjs scripts/agent-embodiment-tests.mjs` e regressões Nucleus/Rooms/Character Life relacionadas.
- [ ] Native QA observa três atores vinculados a três session IDs reais no Project QA, seleção abre trabalho correspondente, nenhuma duplicação após restart e nenhum efeito contínuo por frame. Screenshot somente se necessário para avaliar o efeito/bug visual; sem vídeo.

**Saída do bloco C:** WORKERS_RUNTIME_READY_FOR_REVIEW e WORLD_BINDING_READY_FOR_REVIEW somente com receipts e QA reais. O efeito pode ficar pendente sem falsificar o funcionamento dos workers.
