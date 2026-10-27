# Bloco B — inteligência central e capacidades locais

**Goal:** Conversar com a Arcádia sobre fontes permitidas e executar ações locais explícitas sem depender do Nodus.

**Spec:** `docs/superpowers/specs/2026-10-14-computer-memory-dynamic-agents-design.md`.
**Master plan:** `../2026-10-14-computer-memory-dynamic-agents.md`. Aplicar todas as Global Constraints.

## B1 — ModelRouter neutro e um provider inicial

**Criar:** `src-tauri/migrations/0018_companion_conversations.sql`, `0019_provider_routing.sql`, `src-tauri/src/domain/inference.rs`, `repositories/inference.rs`, `services/inference.rs`, `infrastructure/providers/mod.rs`, `src-tauri/tests/provider_routing.rs`, `src/settings/ModelSettings.tsx`.

**Modificar:** `services/{model_router.rs,provider_round.rs,model_turn.rs,agent_turn.rs,model_turn_runtime.rs}`, `ipc/chat.rs`, `db/migrator.rs`, módulos, `secrets/mod.rs` somente se necessário para handles (sem quebrar formato estável), `src/agents/AgentConversationPanel.tsx` e backend API/types. O adapter concreto escolhido fica em `infrastructure/providers/anthropic.rs`, `openai.rs`, `deepseek.rs` ou `qwen.rs`; criar somente o selecionado, não quatro.

**0018:** `companion_threads` (id PK, subject_id FK access_subjects, project_id opcional FK projects, title, timestamps); `companion_messages` (id PK, thread_id FK, role USER/ASSISTANT, content limitado, status PENDING/STREAMING/COMPLETE/FAILED/CANCELLED, request_id, reply_to_id FK própria, attempt_number 1..10, timestamps). Threads globais podem citar múltiplos Projects por grants, com project_id apenas como contexto ativo, não concessão. O service verifica que subject é COMPANION. Nada cria Agent para Companion.

**0019:**

- `model_profiles`: id PK; provider_key; model_key; credential_ref UNIQUE; max_output_tokens; enabled; timestamps. Provider/model permitidos no registry backend; metadata não declara auth válida. Não copiar valor de secrets para DB.
- `subject_model_profiles`: subject_id FK, purpose INTERACTIVE/RESEARCH, profile_id FK; PK(subject_id,purpose). Na primeira entrega um profile concreto; purpose não obriga dois modelos.
- `inference_turns`: id PK; request_id UNIQUE; subject_id FK; agent_message_id FK messages OU companion_message_id FK companion_messages (XOR); profile_id FK; snapshot de provider/model; state GENERATING/WAITING/COMPLETE/FAILED/CANCELLED/INTERRUPTED; context_hash; selected_sources_json limitado; grant_revision; timestamps. Unique ativo por sujeito. Model/usage históricos não mudam quando profile muda.
- `inference_tool_calls`: id PK; turn_id FK; call_id; legacy_operation_id FK agent_intents OU subject_operation_id FK subject_operations (XOR); tool_name; target/context seal; state; timestamps; UNIQUE(turn_id,call_id). Operação é consumida somente pela autoridade correspondente.
- `usage_reservations`: id PK; turn_id FK; currency USD; price_revision; estimated_max_microusd >=0; actual_microusd nullable; usage_state RESERVED/KNOWN/PARTIAL/UNKNOWN/RELEASED; input/output/reasoning/cache counters nullable; timestamps. Ledger atômico, sem assumir counters ausentes=0.

Não reescrever CHECK OPENAI de 0012/0014. Turnos antigos continuam em model_turns e consultas históricas; novos usam inference_turns. Unificar executor por interface de persistence sink e contexto; sem loop duplicado. Config legada permanece acessível só por vínculo explícito, sem autoativação. Preparar em QA cópia com versões antigas, registros e approvals para provar preservação.

```ts
type ProviderRoundResult = {
  text: string; toolCalls: { id: string; name: string; argumentsJson: string }[];
  usage: { state: 'KNOWN'|'PARTIAL'|'UNKNOWN'; input?: number; output?: number; reasoning?: number };
  finish: 'COMPLETE'|'TOOL_CALLS'|'LIMIT'|'ERROR';
};
// ProviderRuntime.streamRound(profileId, turnEnvelope, cancellation) -> stream + round result.
// Endpoints fixos por adapter, TLS, redirects controlados; nenhum endpoint do prompt.
```

- [ ] Em provider_routing, reproduzir provider inválido, ausência de secret, modelo indisponível, rate limit, stream fragmentado, tool malformed/extra field, múltiplos finais, cancel tardio, timeout, usage ausente e erro após efeito anterior.
- [ ] Implementar protocolo neutro e compatibilidade do histórico. Reusar limites atuais de transcript/resultados; quatro tool calls por turno interativo, uma por rodada inicialmente. Request excessivo falha antes de rede.
- [ ] Testar reservations concorrentes, limite esgotado e partial usage; nenhum fallback automático pago ou troca de modelo invisível.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test provider_routing --test model_turn_view --test agent_turn_flow -- --test-threads=1` e apply/reopen/FK de 0018 e 0019 separadamente.
- [ ] Gate humano de escolha/budget: comparar candidatos com mesmas tarefas e registrar provider/model/version/preço/data. Sem chamadas pagas até Gabriel definir modelo/budget e inserir chave no campo seguro. Não usar secrets existentes de outro projeto.
- [ ] Live QA isolada: resposta em português, stream, uma tool de leitura ALLOW, ASK aguardando, DENY respeitado, cancel e retry novo attempt; leak scan e usage. Se não houver credencial/budget, marcar LIVE_PENDING, sem READY do bloco.

**Entregável:** um motor concreto funciona com o runtime e as permissões atuais; nome/cor/identidade dos Agents não dependem do provider.

## B2 — conversa global e exploração da memória

**Criar:** `src-tauri/src/services/companion.rs`, `repositories/companion.rs`, `ipc/companion.rs`, `src/usability/CompanionConversation.tsx`, `src-tauri/tests/companion_memory.rs`, `scripts/companion-memory-tests.mjs`.

**Modificar:** Companion.tsx, actions.ts, services/context_builder.rs, tool_runtime.rs, knowledge services e API/types. Preservar comandos determinísticos; o mesmo action ID deve funcionar por Palette/UI/Companion.

```ts
type CompanionContext = { threadId: string; projectId?: string; roomId?: string; selectedAgentId?: string };
// sendCompanionMessage, cancelCompanionTurn, retryCompanionMessage, getCompanionTurn.
// Tools: workspace.search, workspace.read, knowledge.search, memory.propose,
// action.propose; action grant/admin nunca é tool do modelo.
```

**Autoridade:** ContextBuilder recupera fontes permitidas e gera contextHash/sourceRefs; memória global não exporta todos os Projects automaticamente. Ler conteúdo e exportar para provider são gates independentes. Grants são capturados e revalidados antes de cada rodada. Revogação durante stream cancela continuação/novos acessos; a UI informa que conteúdo já enviado não pode ser retirado do provedor. Não persistir raciocínio privado do modelo como memória.

**Operação:** criar user message+attempt+context seal+reservation/evento numa tx; não aguardar rede sob mutex/tx. Em tools, gravar intenção/approval antes de efeito e consumo antes da execução conforme contrato. Delta é efêmero; salvar finais e metadata, sem write por token. Navegar entre Projects preserva thread e identifica de quais fontes cada resposta veio; mudar contexto não muda o escopo de uma approval antiga.

- [ ] companion_memory cobre ausência de Agent row, conversa global com dois Projects permitidos, Project negado, export negado apesar de índice local permitido, mudança de seleção durante ASK, source revogada no meio da rodada, instrução maliciosa em arquivo, correção de memória e restart.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test companion_memory --test permission -- --test-threads=1` e `node --test scripts/companion-memory-tests.mjs`.
- [ ] Native QA: “lembra daquele projeto antigo?” encontra Project QA, navega fontes e apresenta evidências; fechar/reabrir mantém conversa/decisões. Nodus desligado durante esse fluxo.

**Entregável:** conversa global real usando memória local, sem transformar Companion em Project Agent ou confundir histórico com fonte atual.

## B3 — apps e ações locais gerenciadas

**Criar:** `src-tauri/migrations/0020_desktop_actions.sql`, `src-tauri/src/domain/desktop_action.rs`, `repositories/desktop_action.rs`, `services/desktop_action.rs`, `infrastructure/apps.rs`, `infrastructure/process.rs`, `runtime/local_processes.rs`, `ipc/desktop.rs`, `src/desktop/ActionInspector.tsx`, `src-tauri/tests/desktop_actions.rs`, `scripts/desktop-actions-native-qa.mjs`.

**Modificar:** access/PermissionService facade, Action Registry, Companion tools, notification projection, modules/API/types. Não introduzir HTTP ou terminal irrestrito.

**Schema:** desktop_apps (id, key UNIQUE, executable identity/path, allowed launch profile, enabled, timestamps); desktop_action_manifests (id, capability, application_id FK, operation_kind, argument_schema_json, version/hash, timeout, max_output_bytes, requires_elevation, enabled); desktop_action_receipts (id, subject_operation_id UNIQUE FK, manifest_id FK, fingerprint, process identity, state, sanitized result code, timestamps). Sem strings de comando livre como source of truth.

```ts
type DesktopRequest =
  | { kind: 'OPEN_PROJECT'; applicationId: string; projectId: string; sourceId: string }
  | { kind: 'OPEN_TERMINAL'; profileId: string; sourceId: string }
  | { kind: 'RUN_MANIFEST'; manifestId: string; arguments: Record<string,string> };
// preflightDesktopAction -> proposta exata + decisão; executeDesktopAction -> receipt.
```

**Etapas internas:**

1. Abrir VS Code/Codex por registro confiável, argv separado e cwd validado. SPAWNED não equivale a READY ou worker ativo. Abrir janela é ação explícita do usuário, pode ser visível.
2. Terminal interativo aberto para Gabriel usa perfil registrado e não recebe comando gerado pelo modelo automaticamente. Rotular como USER_TERMINAL e não representar como Agent CLI.
3. RUN_MANIFEST permite ação definida, com orçamento, timeout/cancel de árvore de processos e output limitado. Primeiro smoke usa executável fixture inofensivo; nenhuma instalação pessoal na QA.
4. Instalação, quando selecionada para o bloco aprovado, é um manifest específico de package manager disponível, packageId/origem/versão/destino/elevação apresentados. ASK por operação; nunca interpretar “instale isso” como aceite de qualquer URL/script. Elevação pendente exige interação do usuário; sem fallback que enfraqueça as permissões.

**Efeito externo:** persistir DISPATCHING+consumo+fingerprint antes de spawn; executar fora da tx; gravar receipt+evento depois. Crash entre spawn e receipt vira UNKNOWN; reconciliar por identidade de processo/manifest quando possível. Não replay automático de instalação. Abrir app já aberto pode focar instância se o adapter comprovar identidade, sem matar sessões incertas.

- [ ] desktop_actions cobre metacharacters em argumento, traversal de cwd, executável trocado, app ausente, source revogada, grant context swap, expiração, clique duplo, spawn falha, saída gigante, secret marker, cancel árvore e restart entre efeito/receipt.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test desktop_actions -- --test-threads=1` e migration 0020 apply/reopen/FK.
- [ ] Native QA em app fixture: abrir Projeto QA; nenhuma row de worker criada. RUN_MANIFEST fixture produz receipt factual, cancel confirmado e notificações deduplicadas. Testar app perdido/fechado sem declarar êxito.

**Entregável:** capacidades úteis da Arcádia com Nodus indisponível. Autonomia é concessão por capacidade; comandos arbitrários e elevação automática não fazem parte da primeira entrega.

## B4 — propósito operacional dos Support Bots

**Criar:** `src-tauri/src/services/support.rs`, `infrastructure/git_observer.rs`, `src/support/supportProjection.ts`, `src-tauri/tests/support_operations.rs`, `scripts/support-operations-tests.mjs`.

**Modificar:** registry/capabilities, history+personal notification repositories, backend projections; bindings em `src/world/characterLife/bindings.ts`, `SupportLifeRenderer.tsx` e `src/world/completion/maintenancePresentation.ts` só para consumo de estados reais. Não redesenhar assets/movimento neste task.

```ts
type SupportOperation = {
  supportKey: 'GIT_BOT'|'MAINTENANCE_BOT'|'DRONE'; operationId: string;
  projectId?: string; state: 'IDLE'|'OBSERVING'|'WAITING'|'SUCCESS'|'FAILED';
  receiptId?: string;
};
```

**Primeiras funções:** Git Bot observa status/diff no repo explicitamente vinculado; Maintenance verifica health de serviços registrados e relata falha; Drone apresenta observações/estado monitorado. Observers não alteram repos nem apagam caches. “Reparar”, commit/push e qualquer mutação são ações separadas por manifest/permission; só aparecem habilitadas quando houver implementação e autorização, sem controles falsos.

Criar principal SUPPORT, não Agent fictício. Serviço pode operar sem LLM para eventos determinísticos; bot não tem inferência contínua obrigatória. Alertas e conclusões exigem receipt/evento; saída visual é projeção. Monitoramento começa por demanda; recorrência precisa de política explícita própria, sem ativação automática neste plano.

- [ ] support_operations testa status real versus animação, observação indisponível, read-only de repo, permission denial, falha de health e dedup de notificação por operation/event.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test support_operations -- --test-threads=1`, `node --test scripts/support-operations-tests.mjs` e regressões Character Life pertinentes.
- [ ] Native QA dispara observer QA, confirma mesmo bot refletindo evento, sem commit/push/reparo inventado e sem consumir provider.

**Saída do bloco B:** inteligência central qualificada com um provider e capacidades locais escolhidas; declarar separadamente quais ações reais foram aceitas e quais continuam indisponíveis.
