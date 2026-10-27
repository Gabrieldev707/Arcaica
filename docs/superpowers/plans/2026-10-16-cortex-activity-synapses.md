# C — Atividade real e sinapses — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar no Córtex sinais finitos de consultas/leituras/indexações comprovadas e integrar a forma de sinapses revisada.

**Architecture:** Recibo na mesma transação de Event/Activity; repository guarda IDs em payload_json existente; serviço filtra por sujeito/acesso. Notificação Tauri apenas acorda consulta autorizada, sem broadcast de IDs sensíveis. Frontend deduplica e anima um recorte já autorizado.

**Tech Stack:** Rust/serde/rusqlite, SQLite, Tauri IPC/event, TS/React/R3F; sem nova dependência ou migration prevista.

**Spec:** ../specs/2026-10-16-nucleo-synapses-campus-design.md

## Global Constraints

Todos os constraints do plano principal se aplicam. Não ligar brilho a timer fake, varredura irrestrita, refresh/refocus, ação negada ou texto genérico de Activity. Preservar fallback para eventos antigos sem metadata: sem destino específico comprovado, nenhum trajeto é inventado.

## Review Focus

Condições 4/5 do plano principal cobertas em C1–C3/C5. Nova forma não implica nova autoridade, edges ou dados; limites 500/1.000/512KiB preservados.

### C1 — Recibo transacional e metadata de operação

**Files:** Create src-tauri/src/domain/knowledge_activity.rs e repositories/knowledge_activity.rs, exportar nos mod.rs correspondentes. Modify services/knowledge_search.rs (SourceReading está neste arquivo), services/indexer.rs, repositories/history.rs, ipc/workspace.rs, src/memory/types.ts. Tests src-tauri/tests/knowledge_activity.rs.

**Interfaces:** KnowledgeReceipt {eventId,kind,occurredAt,sourceId?,documentId?,revisionId?,memoryId?,projectId?,agentId?,jobId?}. Kind permitido: SOURCE_READ, INDEX_STARTED, INDEX_PROGRESS, INDEX_COMPLETE, MEMORY_CONFIRMED. Payload persistido também guarda subjectId no backend; esse campo não é emitido ao frontend. IDs são UUIDs validados e opcionais conforme tipo, sem conteúdo/token/path. SourceReading.receipt:Option<KnowledgeReceipt> é Some apenas para leitura CURRENT bem-sucedida, None para leitura histórica. Tipos Rust snake_case com serde camelCase correspondem aos tipos TS.

- [ ] RED: leitura autorizada retorna receipt.eventId que corresponde exatamente à row Event criada e à Activity; payload contém documento/revisão corretos, não conteúdo, path ou approval token. Leitura falha/revalidada como alterada não produz recibo de sucesso.
- [ ] RED: duas leituras concorrentes em fontes distintas mantêm seus próprios eventIds/documentIds, mesmo intercaladas com outros Events; rollback não deixa Event/Activity órfão; ASK não resolvido/DENY não gera SOURCE_READ de sucesso; approval antiga/escopo trocado é recusada.
- [ ] Implementar repository helper para record_change com payload validado (mantendo assinatura antiga para call sites existentes). Conhecimento grava receipt na mesma transação após validar leitura e consumir approval. Usar o id devolvido pela própria gravação; remover a inferência latest_event_after global somente do ramo Read/ApprovedRead de workspace IPC.
- [ ] Publicar a notificação genérica existente apenas após commit. SourceReading devolve seu receipt para consumidores existentes, que podem ignorar o campo. Nenhum emit direto do Domain/Service, sem retorno de receipt em erro ou history read.
- [ ] Reusar helpers de Event/Activity em Indexer/confirm de memória para metadata tipada, sem um Event por byte/arquivo nem por frame. Progress só em checkpoints de transação já existentes, coalescido por job; cada recibo diz somente o nível realmente conhecido. Payloads antigos '{}' continuam válidos como legados, sem inventar documento.
- [ ] Rodar cargo +stable-x86_64-pc-windows-gnu test --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-gnu --no-default-features --offline --test knowledge_activity -- --test-threads=1 e os testes knowledge_search, workspace_access, workspace_index e permission existentes. Se linker não couber, usar somente strip=debuginfo nos executáveis de teste como na V1 e registrar a qualificação; não apagar cache.

### C2 — Projeção autorizada e cursor

**Files:** Create services/knowledge_activity.rs; exports em services/mod.rs; modify ipc/knowledge.rs, src/backend/arcadiaApi.ts e src/nucleus/graph/types.ts. Repository de C1 concentra SQL.

**Interfaces:** knowledge_request actions activityCursor e activity. activityCursor -> {cursor:number}; activity query {after:number,projectId?:string,limit:number} -> {items:KnowledgeReceipt[],cursor:number,truncated:boolean}. after inteiro seguro não negativo, limit 1..100. LOCAL_USER fixado no IPC; argumentos desconhecidos/subject override rejeitados. cursor é posição de varredura de Events, nunca autorização. Repository lê no máximo 1.000 Events por requisição e avança cursor pela última row varrida, incluindo as filtradas.

- [ ] RED: fonte negada/desativada, Project arquivado, memória esquecida ou revision/doc stale não aparece em items; Project específico não recebe receipt de outro Project. Testar grant específico compartilhado/Agent DENY conforme AccessService atual e ASK sem autorizar conteúdo.
- [ ] Implementar validação por kind, sujeito e autoridade atual de leitura do recurso antes de entregar IDs. Eventos de fonte compartilhada expandem somente vínculos Project autorizados; não usar somente Event.project_id como prova de acesso. Buracos por filtro não bloqueiam avanço de cursor. Histórico malformado/sem IDs é ignorado para sinapse específica, sem quebrar a consulta inteira.
- [ ] Testar after negativo/fracionário/oversized, limit 0/101, subject override, UUID inválido, >1.000 Events negados e evento permitido posterior. LIMIT/ceiling garantidos sem carregar todo histórico. Provar consulta read-only sem Events adicionais.
- [ ] Assinar notificações genéricas sem incluir receipt/source/document IDs em broadcast. activityCursor é obtido no início do watch; depois instalar listeners e reconciliar activity(after:cursor) para cobrir a janela de assinatura. Não apresentar Events anteriores ao cursor de início como operações atuais. Cursor/race não compartilha estado com seleção/refresh do grafo.
- [ ] Rodar novo suite knowledge_activity + knowledge_graph/contract e registrar FK/integridade/reopen do DB sintético com 17 migrations existentes. Nenhuma migration nova é criada por adicionar payload/DTO.

### C3 — Fila de sinais e hook

**Files:** Create src/nucleus/graph/{activitySignals.mjs,activitySignals.d.mts,useKnowledgeActivity.ts}; modify activation.mjs/.d.mts, useKnowledgeGraph.ts somente se necessário coordenar invalidation, NucleusWorkspace.tsx, CortexScene.tsx. Tests scripts/knowledge-activity-signals-tests.mjs.

**Interfaces:** createActivitySignals({maxPending:32,maxSeen:1024,ttlMs:30000,durationMs:1800}) -> {accept(receipt,snapshot,now),sample(now),invalidate(),dispose()}. accept checa tipo/tempo/IDs pertencentes ao snapshot atual e revision/scope. Hook useKnowledgeActivity(request,snapshot) coordena baseline cursor, assinatura, reconciliação e fila; entrega somente sinais autorizados/atuais ao renderer.

- [ ] RED: receipt válida destaca apenas IDs/arestas existentes; replay duplicado não reinicia efeito; evento >30 s ou timestamp futuro inválido, burst de 10.000, revision trocada, evento fora do recorte e ID desconhecido não criam nós/arestas nem fila ilimitada. No máximo 32 pendentes, seen<=1024; descarte/coalescência documentados.
- [ ] RED: revogar/disable/forget/trocar Project enquanto fetch de atividade está em voo limpa fila e invalida resposta antiga; unmount durante assinatura solta listener; erro de assinatura/fetch limpa projeção operacional e permite retry seguro. Reconcile/refocus é leitura de estado, sem QUERY_COMPLETED como falsa execução.
- [ ] Separar QUERY_EXPLICIT do refresh de dados: somente submit do usuário/consulta selecionada gera realce de resultado, com label Consulta. Initial/refocus/background refresh não geram trajeto de arquivo lido. Respiração continua CSS, desligável e rotulada.
- [ ] Implementar subscribe/reconcile com generation/cursor guard, debounce e único fetch em voo; timeout/backoff limitado para falha, nenhum polling/per-frame IPC. Startup reseta fila e usa novo cursor. Retomada só aceita recibos posteriores ao início do watch e ainda dentro de TTL.
- [ ] Mostrar texto discreto do evento atual com horário e tipo, sem path/conteúdo; índice job real só acende fonte/Project comprovados. Reduced motion: destaque estático até expiry e uma invalidação para apagá-lo. Minimize/offscreen não mantém frames.
- [ ] Rodar node --test scripts/knowledge-activity-signals-tests.mjs e os testes existentes knowledge-graph-activation/query/layout/inspector, tsc e ESLint. Registrar RED/GREEN e limites de memória.

### C4 — Protótipo e forma de sinapses

**Files:** Prototype isolado em review/nucleo-synapses-campus-v2/prototype/ ou diretório de visualização autorizado; após revisão visual, modify apenas src/nucleus/graph/layout.mjs, CortexScene.tsx e cortex.css para integrar; manter shapes decorativos separados das posições/IDs de registros.

**Interfaces:** ambientNetwork() mantém retorno {positions:Float32Array,segments:Float32Array}; layoutGraph(snapshot) continua determinístico por Project/ID e não fabrica edges. Sinais de C3 são a única entrada de atividade operacional.

- [ ] Criar protótipo leve de cérebro reconhecível feito de fibras/pontos com dobras/interior, sem duas massas ovais, rosto, órgão rosa ou nova identidade do Campus. Exibir limites/semântica e identificar animação simulada de demonstração. Não conectar o protótipo a dados pessoais.
- [ ] Mostrar a forma para Gabriel antes de substituir a geometria V1. Esta é a revisão visual prevista no design, não nova autorização para tarefas rotineiras A/B/C1–C3. Se houver feedback, ajustar somente a proposta de forma, preservando backend/arte aceitos.
- [ ] Integrar somente a forma revisada com branco/cyan contido, viewport imersivo A e sinais C3. Profundidade visual não altera a autoridade dos dados; relação sem edge comprovada recebe halo no nó, não linha fictícia. Lista/inspector continuam acessíveis por teclado.
- [ ] Rodar limites/layout existentes e native smoke com grafo vazio, recorte pequeno, 500 nós e 1.000 arestas em datasets separados. Comparar recursos GPU/draw calls e frame time com V1; não sacrificar câmera/teclado para uma forma mais densa.

### C5 — QA nativa e entrega

**Files:** Create scripts/cortex-activity-native-qa.mjs; QA config review/nucleo-synapses-campus-v2/tauri.qa.conf.json com identifier local.arcadia.synapsesqa; relatórios novos, sem sobrescrever review/nucleo-cortex-v1.

**Interfaces:** Harness rejeita identifier pessoal antes de mutations; usa somente IPC normal com Projects/Agents/fontes/arquivos sintéticos dentro do workspace QA. Definir namespace de paths QA e verificar absoluto antes de qualquer cleanup; nenhuma limpeza destrutiva faz parte do plano.

- [ ] Exercer fonte permitida, ASK sem approval, approval válido, DENY, arquivo modificado entre índice/leitura, fonte compartilhada entre Projects, revogação/forget e duas leituras concorrentes. Correlacionar receipt/eventId/Activity/realce por JSON, sem conteúdo sensível.
- [ ] Forçar falha de emissão no transporte de teste: estado/recibo persistem e query reconcilia. Duplicar notice, entregar resposta atrasada e burst; map não exibe arquivo negado nem mantém glow após revogação.
- [ ] Fechar totalmente a QA e reabrir: mesmos UUIDs/config/Memory, Runtime recovery coerente, fila efêmera vazia e nenhum histórico fingindo operação atual. FK=[], integrity=ok. Medir limites, query P50/P95, payload, FPS de janela nativa visível e idle/minimize/recursos; distinguir browser/protótipo/dev-native/custom-protocol.
- [ ] Executar Rust completo corrente uma vez no gate final, incluindo novos testes/permissions/access/recovery; Node direcionados A/B/C, tsc, npx eslint src, npm run build, Rooms/Nucleus/Character Life relevantes. Reutilizar estratégia test-only strip debug se necessário, com runner/outputs neste pacote novo. Não reescrever evidência congelada V1 nem legacy/snapshots para obter verde.
- [ ] Antes de build checar disco e processos. Fechar graciosamente somente app próprio quando precisar atualizar exe bloqueado; QA executa cópia isolada, sem duplicar toda árvore target. Build GNU debug QA/custom-protocol, depois app normal com config padrão e frontend final embutido. Manter MSVC/release/mobile NOT_TESTED e .rsrc warning KNOWN.
- [ ] Abrir Arcádia normal no Núcleo e comprovar entrada/transição/forma/Operação/retorno; verificar se o executável inclui as fontes atuais do bloco e registrar SHA256 do bundle/exe. Preservar e discriminar mudanças paralelas posteriores. Entregar guia curto e status de cada gate; STOP sem próximo sistema.

## Execution checkpoint 2026-10-17

C1/C2/C3 implemented and validated. C4 solid prototype rejected by Gabriel, shape revision required; V1 geometry retained. C5 remains pending, including forced-emitter and native capacity/custom-protocol cases.

## User amendment — C4, 2026-10-17

Gabriel rejected the anatomical shell/folds. Replace that visual target with a network of points and synapses: demonstrative traversal toward a Project, followed by camera approach and expansion of the Project context. A standalone interaction prototype is authorized by this ongoing visual review. Keep real node/edge authority, receipts, bounded queries, privacy, renderer lifecycle and native gates unchanged. The prototype must label example data and must not ship its illustrative graph as real knowledge. Show the revised interaction before integrating it into the existing product.
