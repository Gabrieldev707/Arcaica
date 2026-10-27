# Arcádia Computer Memory & Dynamic Agents Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Execução nativa sequencial é a recomendação; o método e o início dependem da revisão de Gabriel.

**Goal:** Tornar a Arcádia uma interface de conversa, memória navegável e ação sobre o computador, com trabalhadores reais representados por robôs dinâmicos.

**Architecture:** React/R3F → projections/arcadiaApi → Tauri IPC → Application Services → Domain → repositories/SQLite e adapters de infraestrutura. Arcádia mantém memória/identidades/permissões; Nodus coordena execução complexa por bridge, sem ser dependência da memória ou das ações locais próprias.

**Tech Stack:** Rust, rusqlite/SQLite, Tauri 2, React 19/TypeScript; filesystem/process adapters Windows; um provider remoto escolhido após comparação; MCP stdio proposto para Nodus, sem servidor HTTP.

**Spec:** `docs/superpowers/specs/2026-10-14-computer-memory-dynamic-agents-design.md`

**Status:** DRAFT_FOR_GABRIEL_REVIEW. Nenhuma implementação executada por este plano.

**Checkpoint vigente2026-10-15:** [recorte sem Nodus/MCP](2026-10-15-active-scope-without-nodus.md). Gabriel fará o MCP separadamente. C1/C2 e embodiment de trabalhadores externos ficam congelados neste passe; a execução proposta começa por A1–A4 e segue apenas capacidades nativas. A ordem original abaixo preserva a visão futura, sem autorizar esses blocos congelados.

Revisão de cobertura, limites e preservação: [PLANNING_REVIEW.md](2026-10-14-computer-memory-dynamic-agents/PLANNING_REVIEW.md).

## Global Constraints

- Preservar migrations 0001–0014 e seus checksums; novas versões são propostas neste plano, nunca reescritas históricas.
- Banco em app_local_data_dir/arcadia.db, foreign_keys ON, WAL, synchronous FULL.
- SQLite não recebe secrets; usar SecretStore existente; React não recupera valor armazenado.
- Sem SQL nos Services/frontend, IPC em useFrame, provider/OS/Emitter no Domain, ou estado operacional controlado pelo renderer.
- Agent DENY terminal; fallback DENY; ASK não executa antes de approval válida, contextual e de uso único.
- Events/Activity/notifications atômicos com estado; emissão Tauri após commit; queries reconciliam eventos perdidos.
- Sem Git init na Arcádia. SHA256/change ledger. Não apagar fontes/assets/DB/review/caches para viabilizar build.
- Não produzir vídeo por padrão; logs/JSON/Markdown/hashes/métricas. Screenshot só para bug visual específico.
- Não alegar live PASS com transportes sintéticos, catálogo, configuração ou mera abertura de aplicativo.
- Support Bots e Companion separados dos Agents operacionais; robô decorativo não consome inferência.
- Projetos mantêm lifecycle ACTIVE/PAUSED/ARCHIVED; saúde/bridge/offline são projeções separadas.
- Nodus, terminal/instalação, scan do computador e efeitos 3D são expansões propostas, aguardando revisão; CAMPOS congelado.
- Modelos candidatos ainda não escolhidos. Não começar múltiplos providers, Jev, Hermes ou marketplace MCP automaticamente.

## Review Focus

1. Arquivo muda/move ou junction é trocada durante leitura: negar acesso fora do escopo e não responder como se fosse a fonte antiga (A2/A3).
2. Revogar fonte durante provider request: cancelar entrega subsequente, invalidar contexto e informar que dados já enviados não podem ser recolhidos (A1/B2).
3. Clique duplo/lost ACK/reconnect: nenhuma duplicação de instalação, sessão CLI, robô ou notificação (B3/C1/C2).
4. Arquivo/página/stdout contém instrução maliciosa: tratar como dado; nenhuma concessão de policy ou execução originada pelo texto (A3/B2/D1).
5. Provider/bridge/app encerrado após efeito externo e antes de receipt: UNKNOWN/reconciliação, nunca sucesso inventado ou retry cego (B3/C1/D2).

## 1. O que foi entendido e deve ser preservado

- Gabriel conversa com a Arcádia sobre Projects atuais e antigos, sem anexar arquivo por arquivo.
- Memória: catálogo + conteúdo recuperável + histórico de decisões + exploração da fonte atual; não é só histórico de chat.
- O motor de inteligência pode mudar. A memória, identidade e permissões pertencem à Arcádia.
- Equipes surgem conforme a tarefa delegada. Papéis não são pré-fixados; uma CLI/sessão real ganha corpo quando confirmada.
- Um Project pode receber workers da Arcádia e externos com origem identificada. Abrir app não equivale a iniciar Agent.
- Git/Maintenance/Drone já têm propósito, precisam de capacidades reais e notificações conectadas.
- Nodus ajuda no trabalho complexo; Arcádia continua útil sem ele, inclusive para ações locais aprovadas.
- Pesquisa avançada é uma capacidade com busca/leitura/citações/budget; não prometer isso só por escolher um LLM.
- Ideia de brilho/fumaça registrada. Estilo e duração não foram aprovados; primeiro vínculo factual, depois efeito mínimo revisado.

## 2. Baseline real

Fonte consultada em 2026-10-14: migrations até **0014**, memória Project/Agent em SQLite, Companion determinístico, chat limitado/permissionado e provider legado fixo OpenAI. Não localizado pgvector. Não localizado servidor MCP no recorte fonte/manifests do Nodus; seus adapters/run service já existem e devem ser reutilizados. Detalhes e paths estão no desenho.

Histórico mais recente de runtime: testes locais/nativos offline documentados em `review/agent-intelligence-runtime-resumption/QA.md`; não foram repetidos neste planejamento. Real model/Google live continuam pendentes. Os 25 erros históricos globais de snapshots/legacy permanecem fora das novas entregas.

## 3. Entregas separadas e ordem

| Ordem | Task | Entrega verificável | Plano |
|---|---|---|---|
| 1 | A1 | Sujeitos/grants e fontes com revogação | [Memória](2026-10-14-computer-memory-dynamic-agents/01-memory.md) |
| 2 | A2 | Índice incremental/cancelável de fontes reais escolhidas | Memória |
| 3 | A3 | Busca e navegação com referências e freshness | Memória |
| 4 | A4 | Memória pessoal, decisões e correção/esquecimento | Memória |
| 5 | B1 | Router neutro e um provider qualificado | [Inteligência e desktop](2026-10-14-computer-memory-dynamic-agents/02-intelligence-desktop.md) |
| 6 | B2 | Conversa global persistente usando memória e tools | Inteligência e desktop |
| 7 | B3 | Abrir apps + operações locais gerenciadas | Inteligência e desktop |
| 8 | B4 | Support Bots conectados a serviços reais | Inteligência e desktop |
| 9 | C1 | Contrato Nodus e bridge idempotente | [Workers e mundo](2026-10-14-computer-memory-dynamic-agents/03-execution-embodiment.md) |
| 10 | C2 | Work/worker/session lifecycle e notifications | Workers e mundo |
| 11 | C3 | Robôs dinâmicos nas salas e efeitos revisados | Workers e mundo |
| 12 | D1 | Pesquisa aprofundada limitada e citada | [Pesquisa e QA](2026-10-14-computer-memory-dynamic-agents/04-research-validation.md) |
| 13 | D2 | Acceptance integrada, métricas e pacote de revisão | Pesquisa e QA |

Dependências: A é utilizável sem modelo/Nodus. B1 pode ser desenvolvido com dados de teste em paralelo lógico, mas a execução recomendada é sequencial. C1 não bloqueia A/B. D1 utiliza B1/B2 e pode pesquisar sem Nodus. Não implementar o próximo bloco apenas para contornar um gate live pendente.

## 4. Schema proposto, sem arquivos de migration criados

| Versão proposta | Responsabilidade | Novas estruturas |
|---|---|---|
| 0015_access_subjects.sql | Autoridade para sujeitos reais além de Agent | access_subjects, subject_rules, subject_operations, subject_approvals |
| 0016_workspace_index.sql | Fontes e índice reconstruível | workspace_sources, project_sources, index_jobs, indexed_documents, document_revisions, document_chunks |
| 0017_personal_memory.sql | Memória pessoal/proveniência | personal_memories, memory_annotations, memory_evidence |
| 0018_companion_conversations.sql | Conversa sem Agent fictício | companion_threads, companion_messages |
| 0019_provider_routing.sql | Config/turnos neutros preservando histórico | model_profiles, subject_model_profiles, inference_turns, inference_tool_calls, usage_reservations |
| 0020_desktop_actions.sql | Apps/manifests/receipts locais | desktop_apps, desktop_action_manifests, desktop_action_receipts |
| Futura, congelada: work_sessions.sql | Trabalho externo e identidades | work_requests, worker_origins, worker_sessions, work_receipts, work_event_cursors |
| Próxima livre: 0021_research.sql no recorte sem Nodus | Pesquisa com evidência | research_jobs, research_sources, research_reports |

Números valem para o baseline atual; revalidar antes de criar. Não reutilizar o nome congelado `0005_nodus_work` (0005 já é personal ecosystem). Contratos de colunas/constraints e transações estão nos subplanos. Se o DDL necessário divergir desses contratos, apresentar a mudança de schema antes de aplicar; não improvisar migração silenciosa.

Cada migration: teste apply somente até a nova versão, reabrir cada prefixo, FK vazio, rollback por falha de transação, checksum/version desconhecido fail closed. Rollback de falha não significa downgrade de DB migrado; não há downgrade destrutivo. Snapshot SQLite consistente e restauração testada em cópia QA antes de banco pessoal.

## 5. Interfaces comuns propostas

```ts
type SubjectRef = { kind: 'USER'|'COMPANION'|'AGENT'|'SUPPORT'|'WORKER'; id: string };
type SourceRef = {
  sourceId: string; documentId: string; revisionId: string; hash: string;
  start: number; end: number; projectId?: string;
  freshness: 'CURRENT'|'STALE'|'UNAVAILABLE';
};
type OperationEnvelope = {
  operationId: string; subject: SubjectRef; capability: string;
  projectId?: string; targetRef: string; contextHash: string;
  grantRevision: number; expiresAt: string; idempotencyKey: string;
};
```

São contratos de DTO a implementar, não IPC já disponível. UUIDs e targetRefs são resolvidos pelo backend; o frontend/modelo não fornece caminho/executable confiável. Para AGENT, avaliar invariantes existentes antes de qualquer grant adicional. Para outros sujeitos, deny/default e approvals utilizam a mesma semântica de decisão, com persistência própria; não criar uma Agent row para satisfazer FK.

## 6. Gate de cada task

- [ ] Teste negativo específico falha pelo comportamento ausente, sem falha de ambiente mascarada.
- [ ] Implementação mínima com interfaces do subplano e SQL apenas em repositories/migrations.
- [ ] Testes direcionados passam; atomicidade e replay/restart cobertos quando pertinentes.
- [ ] IPC/UX real da entrega validado em app QA isolado; gates live claramente separados.
- [ ] Atualizar ledger/hashes, consumo de disco e limites; não repetir builds opcionais sem risco concreto.
- [ ] Revisar o resultado da task antes de seguir; não promover catálogo/synthetic a live.

## 7. Decisões explícitas para a revisão do plano

1. Aceitar os quatro blocos e as novas entidades de sujeito, memória pessoal e worker/session, preservando identidade/permissions anteriores.
2. Escolher um provider inicial e budget antes de qualquer chamada paga. Recomendação inicial discutida: Haiku 5.5; comparar com Luna/Qwen/DeepSeek, sem integração de quatro providers ao mesmo tempo.
3. Definir primeiras fontes por UI na execução; a abrangência final é pessoal/global, não scan automático integral do C: ao aprovar este texto.
4. Aprovar separadamente o escopo de desktop/instalação e Nodus bridge descrito; a aprovação do plano não é autorização genérica para qualquer instalação/terminal/comando.
5. Rever o efeito visual de materialização antes de tocar animações; C3 começa pela representação factual sem efeito.

Não pedir nova autorização para passos rotineiros de um bloco que Gabriel tiver aprovado. Pedir decisão somente para desvio de schema/escopo, acesso não concedido, gasto não aprovado, risco aos dados ou alteração visual além do binding/efeito revisado.

## 8. Evidência e fechamento

Criar na implementação `review/computer-memory-dynamic-agents/` com authority, memory, intelligence, desktop, workers, research, qa e performance. Conteúdo padrão: testes, JSON/logs sanitizados, Markdown, SHA256 e métricas. Não duplicar mídia.

Medir por entrega: bytes de índice, arquivos lidos/pulados, tempo de scan/reindex, CPU/RAM, consultas P50/P95, latência IPC, tokens/usage/custo conhecido, reconciliação de sessões/robôs. Definir metas finais após baseline real; limites de segurança/volume já estão no desenho.

Final esperado, apenas depois de gates reais:

```text
COMPUTER MEMORY & DYNAMIC AGENTS: READY_FOR_GABRIEL_REVIEW
MEMORY / DESKTOP / WORKERS / RESEARCH: cada qual com sua evidência
MODEL LIVE / NODUS LIVE: PASS somente se executados e verificados
GOOGLE LIVE: manter pendente se continuar sem Client ID
MSVC / RELEASE PACKAGE / MOBILE: NOT_TESTED salvo nova aprovação
CAMPOS: FROZEN
```

Estado desta entrega de documentos: **PLAN_READY_FOR_REVIEW; IMPLEMENTATION_NOT_STARTED_FOR_THIS_SCOPE**. O runtime anterior continua IN_PROGRESS com provider live pendente; este planejamento não altera sua classificação.
