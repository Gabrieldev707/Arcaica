# Núcleo Córtex Native Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Proposed execution: native, in this session; do not delegate or start implementation before plan review.

**Goal:** Integrar o visual e a animação aprovados ao Núcleo, explorando relações persistidas e autorizadas da Arcádia com navegação em níveis.

**Architecture:** Uma projeção de leitura no backend reúne identidades e relações existentes. Repositories possuem SQL; Application Service aplica autorização e limites dentro de um snapshot SQLite. React/R3F apresenta o recorte e reutiliza navegação, inspectors e leitura de fontes existentes. O renderer não infere relações nem concede leitura.

**Tech Stack:** Tauri 2, Rust/rusqlite/SQLite, React 19/TypeScript, Three.js/R3F e Node test runner já instalados. Nenhuma dependência nova planejada.

**Spec:** `docs/superpowers/specs/2026-10-15-memory-graph-3d-design.md`; fronteira futura: `docs/superpowers/specs/2026-10-15-graphify-memory-integration-proposal.md`.

**Approval recorded:** Gabriel aprovou a silhueta contínua e, em seguida, a animação em cadeia da prévia `nucleo-cortex-ativacao.html`. Este plano é a próxima etapa para revisão técnica; não presume aprovação de migration, processamento em massa ou contratos futuros Graphify.

## Global Constraints

- Carregamento inicial até 200 nós; teto proposto de 500 nós e 1.000 arestas por resposta.
- Nenhum SQL no renderer. Nenhum IPC por frame.
- Revogação/forgetting invalida resultados, labels, contagens e seleções. ASK não concede exposição de um documento no mapa nem aprova leitura automaticamente.
- Memória pessoal continua USER-only no recorte atual. O novo IPC fixa `LOCAL_USER`; não aceita `subjectId` vindo do renderer.
- Um canvas 3D ativo por vez; aparência/Rooms/assets/rotas de circulação preservados.
- Renderização sob demanda; sequência operacional finita. Por pedido posterior de Gabriel, respiração ambiente contínua e suave de luz/volume enquanto visível, pausável e sem indicar execução; respeitar movimento reduzido/background/fora de tela. Evitar redesenho completo da rede em idle quando composição CSS puder representar a respiração.
- Sem migration, banco de grafos ou embeddings nesta entrega. O grafo é reconstruído a partir das tabelas atuais.
- Provider/model, Nodus/MCP, execução externa, autonomia, terminal, varredura automática e extração Graphify ficam fora desta entrega.
- Checkout atual sem `.git`, confirmado em 2026-10-15. SHA256 + change ledger; não inicializar Git ou fazer cleanup.
- QA em banco/fontes sintéticos isolados. Sem vídeo ou screenshots em massa.

## Review Focus

1. Fonte compartilhada: um documento visível pelo Project A não deve revelar relação negada com Project B — Task 2.
2. Revogação durante resposta assíncrona: limpar imediatamente e rejeitar resposta antiga — Task 3.
3. Memória com evidência antiga: manter indicação histórica e revalidar ao abrir — Tasks 2/4.
4. Projeto com mais resultados que o limite: mostrar cobertura/truncamento, permitir paginação e acesso direto via busca — Tasks 1/3.
5. Pausa longa do mundo: retornar à Room com seleção/câmera coerentes e sem salto por delta acumulado — Tasks 5/6.

## Decomposição e arquivos

| Arquivo | Responsabilidade |
|---|---|
| Novo `src-tauri/src/domain/knowledge_graph.rs` | DTOs, tipos de nós/relações, validação do recorte e limites |
| Novo `src-tauri/src/repositories/knowledge_graph.rs` | Queries paginadas, deduplicação e referências/contagens somente de escopos autorizados |
| Novo `src-tauri/src/services/knowledge_graph.rs` | Snapshot, autorização, composição, validação de referências e orçamento de resposta |
| Alterar os três `mod.rs` correspondentes | Exportar módulos novos |
| Alterar `src-tauri/src/ipc/knowledge.rs` | Adicionar `Graph` ao comando existente sem emissão falsa de mudança |
| Novo `src/nucleus/graph/types.ts` | Contrato frontend da projeção |
| Novo `src/nucleus/graph/useKnowledgeGraph.ts` | Request generations, cancelamento lógico, subscriptions e estados de consulta |
| Novo `src/nucleus/graph/layout.mjs` + `layout.d.mts` | Layout determinístico, LOD/agregados de apresentação, geometria contínua |
| Novo `src/nucleus/graph/activation.mjs` + `activation.d.mts` | Timeline finita orientada a resultados/eventos reais |
| Novo `src/nucleus/graph/CortexScene.tsx` | Pontos instanciados, linhas, foco e renderização sob demanda |
| Novo `src/nucleus/graph/GraphInspector.tsx` | Seleção acessível, proveniência, ação de abrir registro existente |
| Novo `src/nucleus/graph/NucleusWorkspace.tsx` + `cortex.css` | Shell aprovado, busca/contexto, aba Operação e estados reais |
| Alterar `src/backend/arcadiaApi.ts` | `knowledge.graph(request)` usando IPC existente |
| Alterar `src/App.tsx` | Núcleo SQLite → novo workspace; manter caminho MOCK_DEV separado |
| Alterar `src/world/World.tsx` | Prop mínima de pausa do render, somente composição do Canvas; nenhum asset/layout |
| Alterar `src/usability/actions.ts` | Acesso reutilizável ao Córtex e ao contexto selecionado |
| Novos testes Rust/Node/native descritos abaixo | Autoridade, escala, interação, preservação e restart |

`LocalRuntimeWorkspace.tsx`, `SourceInspector.tsx` e a UI de memória existentes são reutilizados. Não copiar seus fluxos ou criar um segundo sistema de navegação. A mudança de composição em `World.tsx` fica explicitamente incluída nesta revisão; não autoriza retoques no mundo.

## Contrato definido para esta entrega

```ts
type GraphKind = 'PROJECT' | 'PERSONAL' | 'AGENT' | 'SOURCE' |
  'DOCUMENT' | 'PERSONAL_MEMORY' | 'MEMORY' | 'NOTE';
type GraphRelation = 'BELONGS_TO' | 'CONTAINS' | 'EVIDENCED_BY';
interface GraphRequest {
  projectId?: string;
  focusId?: string;       // namespace + UUID; PERSONAL usa personal:local
  depth: 1 | 2;
  nodeLimit: number;      // default UI 200, backend aceita 1..500
  cursor?: string;
}
interface GraphNode {
  id: string;
  kind: GraphKind;
  title: string;          // até 120 caracteres; sem conteúdo completo
  projectIds: string[];   // somente relações autorizadas
  state: string;
  sourceRef?: import('../../memory/types').SourceRef;
}
interface GraphEdge {
  id: string;
  from: string;
  to: string;
  relation: GraphRelation;
  originId: string;      // FK/ID de registro persistido; sem path absoluto
}
interface GraphSnapshot {
  revision: string;       // versão do snapshot; não é autorização
  nodes: GraphNode[];
  edges: GraphEdge[];
  meta: {
    truncated: boolean;
    nextCursor?: string;
    coverage: 'REGISTERED_LOCAL_DATA';
    nodeLimit: number;
    edgeLimit: 1000;
  };
}
```

Rust espelha o contrato com `serde(rename_all="camelCase", deny_unknown_fields)` e enums fechados. `KnowledgeGraphService::snapshot(c: &mut Connection, subject: &str, request: &GraphRequest) -> AppResult<GraphSnapshot>` é o ponto de entrada. `LOCAL_USER` é o único sujeito admitido nesta entrega. Tipos de estado vêm das entidades atuais; o mapa não altera esses estados.

Overview apresenta Projects não arquivados e Pessoal. Expansão usa FK real para mostrar fontes, Agents, notas, memórias e documentos. Sem comunidades semânticas criadas por palavras semelhantes. Áreas por pasta/fonte são agrupamentos de apresentação explícitos; comunidades Graphify entram somente no bloco de importação posterior.

Pontos selecionáveis sempre correspondem a registros reais. Densidade/filamentos da forma podem ser geometria decorativa não selecionável, identificada como tal na legenda; não entram em contagens ou relações. Banco vazio tem estado vazio, sem população fictícia.

---

### Task 1 — Contrato, validação e paginação determinística

**Files:** criar domain/knowledge_graph.rs e `src-tauri/tests/knowledge_graph.rs`; exportar domain module; criar types.ts.

**Consumes:** validação UUID em `domain/validation.rs`; SourceRef atual.
**Produces:** GraphRequest/GraphSnapshot acima; `GraphRequest::validate() -> AppResult<()>`.

- [ ] Escrever testes de limites, depth, IDs, cursor e campos desconhecidos.

```rust
#[test]
fn graph_request_rejects_unbounded_input() {
    use arcadia_lib::domain::knowledge_graph::GraphRequest;
    for input in [
        r#"{"depth":0,"nodeLimit":200}"#,
        r#"{"depth":2,"nodeLimit":501}"#,
        r#"{"depth":1,"nodeLimit":0}"#,
        r#"{"depth":1,"nodeLimit":20,"projectId":"../private"}"#,
        r#"{"depth":1,"nodeLimit":20,"subjectId":"other"}"#,
    ] {
        let result = serde_json::from_str::<GraphRequest>(input);
        assert!(result.is_err() || result.unwrap().validate().is_err());
    }
}
```

- [ ] Rodar `cargo +stable-x86_64-pc-windows-gnu test --manifest-path src-tauri/Cargo.toml --no-default-features --jobs 2 --test knowledge_graph`; confirmar falha pela ausência do contrato.
- [ ] Implementar DTOs e validação: UUIDs, namespace allowlist, depth, limites; cursor máximo 2 KiB e resposta serializada máxima de 512 KiB.
- [ ] Cursor contém versão, escopo/foco, revision e última chave `(kind,id)`. Revalidar tudo em cada página; cursor malformado/mismatched/stale rejeita com erro seguro e reinício da consulta. Cursor nunca concede acesso.
- [ ] Testar mesma consulta com ordenação e IDs estáveis, página sem duplicatas, projeto com 501+ itens, cursor adulterado, scope diferente e resposta acima do limite de bytes. `nextCursor` permite substituir a página atual, não acumular todos os nós no renderer.
- [ ] Repetir teste e registrar SHA256/ledger do incremento.

### Task 2 — Projeção SQLite autorizada e consistente

**Files:** criar repositories/knowledge_graph.rs e services/knowledge_graph.rs; exportar módulos; ampliar knowledge_graph.rs tests.

**Consumes:** GraphRequest, AccessService::user/evaluate, KnowledgeSearch::validate, tables atuais.
**Produces:** `KnowledgeGraphService::snapshot` e resposta GraphSnapshot.

- [ ] Preparar fixture com `Db::open`, `db::open_connection`, `ProjectService::create`, `AgentService::create`, `WorkspaceService::register`, Indexer e grants atuais; todos os arquivos em `tempfile::tempdir_in(CARGO_MANIFEST_DIR)`.
- [ ] Escrever primeiro um teste que prova que grants ASK/DENY não revelam documento, título, grau, contagem ou ligação. Modelo de fixture segue `src-tauri/tests/knowledge_search.rs::scoped_provenance_export_and_archived_project_recheck`.

```rust
// Dentro da fixture: request e granted_source são do mesmo Project.
let before = KnowledgeGraphService::snapshot(&mut c, LOCAL_USER, &request).unwrap();
AccessService::set_grant(&mut c, LOCAL_USER, LOCAL_USER,
    &granted_source.id, request.project_id.as_deref(), "workspace.read", "DENY").unwrap();
let after = KnowledgeGraphService::snapshot(&mut c, LOCAL_USER, &request).unwrap();
assert!(before.nodes.iter().any(|n| n.kind == GraphKind::Document));
assert!(!after.nodes.iter().any(|n| n.kind == GraphKind::Document));
assert!(after.edges.iter().all(|e| after.nodes.iter().any(|n| n.id == e.from)
    && after.nodes.iter().any(|n| n.id == e.to)));
```

- [ ] Rodar o teste para falhar antes da implementação.
- [ ] Implementar snapshot em transação de leitura deferred: validar usuário/escopo, resolver fontes ALLOW, executar queries com IDs autorizados, compor/deduplicar, aplicar orçamento e concluir transação. Não ler arquivo/disco sob o lock SQLite.
- [ ] Todo SQL permanece no repository. Documentos: `indexed_documents` + revisão atual; evidência: `memory_evidence`; Project/source: `project_sources`; notas: `personal_notes`; Agents/legacy memory usam seus FKs. Não consultar `document_chunks` para preencher títulos do grafo.
- [ ] Para memória pessoal, usar regra USER-only e lifecycle vigente. Evidência não disponível omite aresta/destino restrito; memória permitida pode permanecer. Referência histórica tem `freshness=STALE` e abre pelo inspector existente.
- [ ] Filtrar e contar somente depois da autorização, antes do LIMIT. IDs de documento únicos mesmo para fonte compartilhada; mostrar somente projectIds permitidos. Projetos PAUSED mantêm metadata, mas fontes seguem AccessService; ARCHIVED não expande.
- [ ] Acrescentar regressões: fonte compartilhada A/B com B negado; Agent como subject rejeitado; Project arquivado; referência antiga; memória esquecida; source desativada; query vazia; FK inexistente; falha de query não produz snapshot parcial; zero SQL de escrita/Activity para uma consulta.
- [ ] Rodar testes repository/service e atualizar ledger. Não alterar migrations/seeds/recovery.

### Task 3 — IPC e ciclo de vida da consulta

**Files:** knowledge IPC e arcadiaApi; criar useKnowledgeGraph.ts; `scripts/knowledge-graph-query-tests.mjs`.

**Consumes:** GraphRequest/Snapshot; canais de mudanças atuais; geração local do componente.
**Produces:** `arcadiaApi.knowledge.graph(request): Promise<GraphSnapshot>`; hook com snapshot, loading, error, refresh e invalidate.

- [ ] Testar com promises controladas: request A iniciada, invalidate por revogação, resposta A entregue depois, snapshot continua vazio. Não usar timeout fake como prova de integração real.

```js
test('an invalidated request cannot republish old labels', async () => {
  const first = deferred();
  const model = createGraphQuery(() => first.promise);
  const pending = model.load({depth: 1, nodeLimit: 200});
  model.invalidate();
  first.resolve({revision:'old', nodes:[{id:'document:old',title:'Old'}], edges:[],meta:{}});
  await pending;
  assert.equal(model.snapshot, undefined);
});
```

- [ ] Criar o pequeno modelo puro usado pelo hook em `src/nucleus/graph/query.mjs` + `.d.mts`: `createGraphQuery(fetcher)` com load/invalidate/dispose/snapshot. `deferred()` no teste retorna `{promise,resolve,reject}` usando Promise constructor. Executar primeiro para falhar.
- [ ] Adicionar variante Graph no `knowledge_request`, fixando sujeito no backend. Caminho Graph retorna diretamente uma leitura por `run_service`; não passa pelo `emit_change` das mutations existentes. Contrato de mutations permanece intacto.
- [ ] Assinar mudanças de workspace, knowledge, Project, Agent e evento persistido geral; invalidar visível antes de refetch, debounce limitado, cancelar callbacks ao desmontar. Retorno à janela/refocus reconcilia por consulta.
- [ ] Testar indisponibilidade de backend, resposta fora de ordem, troca rápida de Project, cursor stale e dispose. Erros em português sem SQL, path absoluto ou conteúdo restrito.
- [ ] Rodar Rust e testes Node, registrar contrato IPC negativo para campo desconhecido/subject adulterado. Atualizar ledger.

### Task 4 — Córtex, inspector e animação orientada a atividade

**Files:** layout/activation, CortexScene/GraphInspector/NucleusWorkspace/cortex.css; `scripts/knowledge-graph-layout-tests.mjs`, `scripts/knowledge-graph-activation-tests.mjs`.

**Consumes:** GraphSnapshot; SourceRef; `openSource`, ações de memória/Agent/Project existentes.
**Produces:** workspace do Núcleo e cena com seleção, foco, expansão, busca e tab Operação reutilizando LocalRuntimeWorkspace.

- [ ] Escrever testes puros de layout e timeline antes da implementação:

```js
test('empty data produces no selectable invented nodes', () => {
  assert.deepEqual(layoutGraph({nodes:[],edges:[]}).selectableIds, []);
});
test('activation requires observed data and ends', () => {
  const timeline = createActivation();
  assert.equal(timeline.sample(0).active, false);
  timeline.observe({kind:'QUERY_COMPLETED',ids:['document:a'],at:100});
  assert.deepEqual(timeline.sample(100).ids, ['document:a']);
  assert.equal(timeline.sample(9000).active, false);
});
```

- [ ] Definir `layoutGraph(snapshot)` → positions/map/selectableIds com seed por IDs e separação lógica por Project. Definir `createActivation()` → observe/sample/clear; timeline máxima 8.4s, intensidade e propagação derivadas dos IDs observados. Rótulos só no foco/seleção.
- [ ] Portar aparência aprovada: nuvem neural única, horizontal/irregular, filamentos interiores, grafite/ciano, entrada discreta e operações acessíveis. InstancedMesh + BufferGeometry simples, sem adicionar pós-processamento pesado.
- [ ] Dados reais vazios mostram orientação para cadastrar fonte/memória. Não preencher grafo com Projects/Agents fictícios. Geometria decorativa é não selecionável e separada de nós reais, com legenda explícita.
- [ ] Busca: vazio atualiza o mapa; texto reutiliza busca local de memórias/fontes e navegação global existentes. Botão de produção descreve a ação real (`Atualizar mapa` / `Pesquisar contexto`). Não simular LLM, leitura de arquivo ou execução de Agent.
- [ ] Animação preserva ativação → propagação → convergência → repouso. Consulta concluída só destaca nós retornados; leitura bem-sucedida de fonte destaca sua referência; falha/cancel/revogação limpa a timeline. Movimento reduzido usa destaque estático.
- [ ] Inspector mostra tipo, origem, estado/revisão e ação explícita. Documento reutiliza SourceInspector/ASK; memória reutiliza KnowledgeWorkspace; Agent abre sua identidade. Lista acessível oferece as mesmas ações sem depender do canvas.
- [ ] Testar layout estável por ID, limite máximo, sem arestas penduradas, timeline cancelada/reduzida, mouse, zoom, foco, teclado, Esc e busca stale. Render sob demanda e pausa em document.hidden.
- [ ] Atualizar ledger e registrar comparação visual necessária no Tauri (sem vídeo).

### Task 5 — Shell, pausa do mundo e contexto

**Files:** App.tsx, World.tsx, usability/actions.ts; novo `scripts/nucleus-cortex-navigation-tests.mjs`.

**Consumes:** NucleusWorkspace, navegação/history atuais; estado de contexto atual.
**Produces:** Núcleo SQLite integrado sem um segundo render loop de mundo ativo.

- [ ] Escrever teste de contrato de composição: SQLite + page nucleus monta o workspace novo, mantém Runtime local na aba Operação e desabilita render do mundo; MOCK_DEV mantém seu fluxo atual.
- [ ] Em World, introduzir somente prop `renderEnabled=true`: Canvas `frameloop={renderEnabled ? 'always' : 'never'}`, events/labels ocultos enquanto pausado; restaurar estado anterior ao sair. Novo componente interno de lifecycle limita o primeiro delta/clock de retorno para não avançar simulações por todo o período suspenso; cobrir com teste de navegação e actor sampling. Nenhum asset, circulação ou Room refeito.
- [ ] App define renderEnabled=false somente quando o canvas do Córtex estiver ativo. Aba Operação pode desmontar/pausar Córtex; não iniciar dois render loops. Não pausar backend Runtime, indexação explícita ou subscriptions.
- [ ] Inserir ação única de abrir Córtex na registry, reutilizada por Palette/Companion/botões. Ação de drilldown leva Project atual e usa history real. Não registrar atalho conflitante.
- [ ] Testar Room → Núcleo → Project/fonte → Back → Núcleo → Back → mesma Room, Agent selecionado e câmera coerentes; Esc fecha inspector sem caminhar várias entradas; Enter de input não dispara atalho global.
- [ ] Testar pausa por 30s: mundo sem frames, Córtex idle sem redesenho JavaScript contínuo da rede (respiração visual em composição separada), runtime segue coerente; ao voltar, sem teleporte/salto de circulação. Testar pausa manual, background, fora de tela e movimento reduzido. Se o lifecycle existente exigir mudanças fora da composição declarada, parar e apresentar o diff de escopo antes de tocar área protegida.
- [ ] Rodar navegação e atualizar ledger.

### Task 6 — QA nativa, restart, desempenho e entrega

**Files:** `scripts/nucleus-cortex-native-qa.mjs`; `review/nucleo-cortex-v1/{QA.md,REVIEW_STATUS.md,architecture.md,change-ledger.md,results.json,performance.json,sha256.json}`.

- [ ] Rodar Rust completo: `cargo +stable-x86_64-pc-windows-gnu test --manifest-path src-tauri/Cargo.toml --no-default-features --jobs 2 --no-fail-fast -- --test-threads=1`.
- [ ] Rodar testes Node novos e regressões de memory navigation, pending reads, dismissal, Nucleus, Rooms e Character Life relevantes.
- [ ] Rodar `npx tsc -b`, `npx eslint src`, frontend build. Separar erros históricos/concomitantes por arquivo e captura; não alterar snapshots/legacy para gerar verde. Revalidar situação atual de ReinoWorld em vez de presumir que a falha antiga permanece.
- [ ] Build/launch GNU debug com identifier/app-data QA isolados, seguindo harness de memory já existente. Confirmar espaço livre antes de linkar; não apagar cache/evidência/DB para fabricar espaço.
- [ ] Fixture de 2 Projects, fonte compartilhada, Agent, notas, memória/evidência e arquivo revisado. Exercer mapa/expansão/inspector/busca/ASK/revogação/forgetting/Project arquivado dentro da aplicação.
- [ ] Fechar somente o processo QA, reabrir: mesmos UUIDs, relações reconstruídas, nenhum estado visual antigo publicado e recovery Runtime preservado. `PRAGMA foreign_key_check=[]`, `integrity_check=ok`; SQLite sem alterações de schema/seeds desta entrega.
- [ ] Medir consulta P50/P95, payload, layout, CPU/RAM, frames em idle e tempo por frame ativo para recorte pequeno e teto 500/1000. Dataset sintético maior (1k/10k documentos) comprova que a resposta continua limitada. Não equiparar FPS headless a desempenho Tauri visível.
- [ ] Comparar SHA256 de migrations e assets/Rooms; documentar alterações concorrentes separadamente. Salvar evidência textual e somente screenshot necessário para divergência visual.
- [ ] Declarar somente gates executados. Limitações de MSVC/release/mobile/Graphify continuam explícitas. Entregar `NUCLEO_CORTEX_V1: READY_FOR_GABRIEL_REVIEW` somente se os gates desta entrega passarem; parar antes do importador Graphify.

## Bloco independente seguinte — Graphify pilot

Não instalar cópias por Project nem rodar extração em todos agora. Primeiro inventariar somente raízes escolhidas e examinar um grafo existente real (versão/formato/tamanho/proveniência). Depois detalhar em plano próprio o adaptador da versão encontrada, persistência derivada/atômica, atualização, retenção, permissões, testes de importação e custo. Se isso pedir migration, fornecer SQL completo e gates apply/reopen/rollback/checksum/FK no plano desse bloco. Nenhum novo schema fica implícito nesta aprovação visual.

## Self-review e handoff

- [x] Shape e animação aprovados preservados; UI de operação existente reutilizada.
- [x] Contrato/backend/repos/IPC/renderer possuem arquivos e responsabilidades explícitos.
- [x] Cinco riscos de Review Focus associados a testes concretos.
- [x] Leitura não emite mudança falsa; mutations/recovery/permissões existentes preservados.
- [x] Composição de World declarada para revisão; sem alterações em assets ou Rooms.
- [x] Graphify separado para não introduzir schema/custo/varredura por consequência.
- [x] Nenhum código de produto alterado por este plano; testes acima são passos futuros, não resultados PASS.

**Execution status: NOT_STARTED.** Revisar este plano antes de implementar. Execução nativa proposta; aprovação anterior de visual/animação não é apresentada como validação de código ou integração real.

## Execution checkpoint — 2026-10-15

Gabriel explicitly authorized implementation. Tasks 1–5 are implemented in source; automated frontend/pure/repository gates are recorded in `review/nucleo-cortex-v1/`. Task 6 remains incomplete because disk space fell below the amount needed to link the updated native app. Earlier NOT_STARTED text above records the plan-review checkpoint, not current execution.

**Current status: IMPLEMENTED_IN_SOURCE / NATIVE_QA_PENDING_DISK_SPACE.** No READY/native acceptance or Graphify phase promotion. See `review/nucleo-cortex-v1/REVIEW_STATUS.md` for exact executed and pending gates.

## Execution closure — 2026-10-16

Tasks 1–6 complete for Núcleo Córtex V1. Current-source Rust, frontend gates, real isolated native IPC/UI, restart/recovery, authorization/revocation, World pause/resume, demand-idle/minimize/offscreen/reduced-motion and visible rendering performance passed. Normal embedded GNU debug application compiled and left open at Núcleo. See review/nucleo-cortex-v1/{REVIEW_STATUS.md,QA.md,results.json}.

Preservation: no Córtex-authored protected asset/Room/migration changes. Three separate Campus files were modified concurrently after the validated frontend/native build; exact hashes/times retained in concurrent-changes.json and raw baseline differences retained. No claim those subsequent edits are validated by this pass.

**Current execution status: NUCLEO_CORTEX_V1: READY_FOR_GABRIEL_REVIEW. STOP.** Graphify pilot, provider and Nodus remain separate/deferred. Earlier NOT_STARTED/disk-blocked checkpoints are historical.

Closure qualification: final manifest records 11 parallel post-build writes (4 protected baseline Campus differences), including later changes to App/World/Companion. Exact hashes in concurrent-changes.json; no edits/reverts made. Córtex READY applies to validated-artifact.json, not the later live working tree. This supersedes the earlier count of 3 concurrent files.
