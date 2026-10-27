# Bloco D — pesquisa aprofundada e validação integrada

**Goal:** Pesquisar com fontes e limites explícitos e provar a experiência completa sem ampliar automaticamente os blocos aprovados.

**Spec:** `docs/superpowers/specs/2026-10-14-computer-memory-dynamic-agents-design.md`.
**Master plan:** `../2026-10-14-computer-memory-dynamic-agents.md`. Aplicar todas as Global Constraints.

**Checkpoint2026-10-15:** pesquisa/QA podem seguir sem Nodus. No recorte atual, retirar do gate ativo as etapas de delegação/bridge/CLIs externas; mantê-las como roteiro futuro congelado, sem PASS fictício. A próxima migration livre de pesquisa é0021, pois work_sessions não será criada agora.

## D1 — ResearchService

**Criar:** `src-tauri/migrations/0021_research.sql`, `src-tauri/src/domain/research.rs`, `repositories/research.rs`, `services/research.rs`, `infrastructure/research/{mod.rs,web.rs}`, `ipc/research.rs`, `src/research/ResearchWorkspace.tsx`, `src-tauri/tests/research.rs`, `scripts/research-native-qa.mjs`.

**Modificar:** ModelRouter/ContextBuilder compartilhados, Action Registry, Companion, backend API/types, search/notification projections. Não criar outro sistema de modelos, permissões ou navegação; nenhuma dependência de Nodus.

**Schema:** research_jobs(id PK, subject_id FK, project_id FK opcional, question, scope_json limitado, budget/reservation_ref FK usage_reservations quando houver turno, state QUEUED/PLANNING/COLLECTING/READING/SYNTHESIZING/WAITING/COMPLETE/FAILED/CANCELLED/INTERRUPTED, counters, timestamps); research_sources(id PK, job_id FK, normalized URL ou SourceRef, fetched_at, content_hash, content_state, title, bounded excerpt, UNIQUE(job_id,source_key)); research_reports(id PK, job_id FK UNIQUE por revision, revision>=1, report_text limitado, citation_refs_json, usage_summary_json, created_at). Criar jobs antes de sources/reports; não usar source_refs de migration futura.

```ts
type ResearchRequest = {
  question: string; projectId?: string; localSourceIds: string[];
  allowedDomains: string[]; maxSearches: number; maxPages: number;
  maxModelRounds: number; deadlineSeconds: number; budgetMicrousd: number;
};
// startResearch, getResearch, cancelResearch, listResearchSources, getResearchReport.
```

**Defaults propostos:** até6 buscas,12 páginas,8 rodadas de modelo,5min de job,30s por fetch,1MiB de resposta textual por página, relatório<=64KiB. Budget monetário é informado/aprovado antes de chamar serviços; não inventar valor padrão de Gabriel. Um fetch não segue links automaticamente; planner solicita cada leitura com recibo. Conteúdo guardado no cache fica sob orçamento de índice/research separado, com teto inicial64MiB. Vencimento/cancel não inicia nova rodada.

**Fluxo:** confirmar pergunta/escopo/orçamento → plano curto → consultas → coleta de fontes → leitura relevante → confrontar afirmações → relatório com citações/limites. Consulta pode combinar fontes locais concedidas com web. Sem fonte suficiente, relatar insuficiência, sem fabricar links ou consenso. Distinguir afirmação de fornecedor de resultado independente; marcar conflito de fontes.

**Boundary:** provider de busca/leitura é escolhido/revisado como adapter, com metering e receipts. Não presumir que API de modelo tem navegação habilitada ou que produto de chat e API possuem as mesmas capacidades. Se usar server tool, declarar custos, limites e ações que o provider executa; não ativar code execution/terminal por conveniência de pesquisa. Restringir fetch a HTTP(S) público autorizado, resolver DNS/revalidar redirects e negar localhost/private/link-local/file URLs para evitar leitura do computador por link web. Documentos/páginas não podem alterar grants, disparar processos ou instalar algo.

**Transactions:** criar job+intenção/reservation/evento; rede fora da tx; fonte/ref/receipt/progresso em commit curto; finalizar report+usage+evento/notificação juntos. Pós-crash INTERRUPTED com fontes já obtidas preservadas; retomada é explícita e consulta/custo anteriores não são repetidos sem necessidade.

- [ ] research testa zero fonte, links inventados, conflito, timeout, page grande/binária, redirect para loopback, DNS alvo privado, prompt injection em página, citation ref inválida, source revogada, budget esgotado, cancel/restart e usage UNKNOWN.
- [ ] Rodar `cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --test research -- --test-threads=1`; migration0021 apply/reopen/FK/checksum/rollback.
- [ ] Offline QA com páginas controladas reproduz coleção/leitura/síntese sem provider real. Resultado OFFLINE_IMPLEMENTED.
- [ ] Live QA com pergunta/budget aprovados e fontes públicas: abrir citações, conferir suporte das afirmações, verificar limites/usage/cancel, desligar Nodus e repetir consulta que usa apenas ferramentas próprias. Live pesquisa não é promovida somente por resposta plausível do modelo.

**Entregável:** relatório rastreável com custo/estado conhecidos, ou pendência explícita se busca/provider não tiverem sido autorizados/configurados.

## D2 — acceptance integrada e fechamento

**Criar:** `scripts/computer-memory-acceptance.mjs`, `review/computer-memory-dynamic-agents/qa/tauri.memory.qa.conf.json`, `QA.md`, `REVIEW_STATUS.md`, `DIFFERENCES.md`, `authority/change-ledger.md`, `authority/sha256.json`, `performance/metrics.json` nesse pacote. Usar identifier exclusivo `local.arcadia.computermemoryqa`; DB pessoal não é alvo de fixtures/boot-failure.

**Modificar docs:** atualizar architecture.md do pacote com caminhos finais, README/BACKLOG apenas para estado factual e limitações. Não editar snapshots/legacy para esconder os25 erros globais históricos. Não reclassificar certificação Nodus com resultados desta integração.

### Fluxo de aceitação real

1. Abrir Arcádia QA, cadastrar Project/fonte QA; sem Projects/Agents fictícios no banco pessoal.
2. Indexar documentação/código e registrar decisão antiga datada.
3. Perguntar ao Companion sobre aquele Project; localizar e citar fonte sem anexar arquivos.
4. Alterar arquivo QA por operação controlada, reindexar e comprovar diferença entre lembrança e estado atual.
5. Corrigir memória, revogar uma fonte, verificar que ela não entra mais em consulta/exportação.
6. Fechar totalmente/reabrir; mesmos IDs/decisões/conversa; index job recuperável, sem autoexecução.
7. Com Nodus desligado, navegar memória, conversar e executar app fixture aprovado; nenhum worker criado pela mera abertura.
8. Conectar Nodus aprovado, delegar três tarefas QA inofensivas; confirmar três sessões reais e três robôs na sala correta, com origem.
9. Resolver uma approval original, negar outra, cancelar uma execução; conferir receipts e notificações, sem bypass por troca de contexto.
10. Interromper bridge/reabrir Arcádia e reconciliar mesmos work/session IDs; sem job/robô duplicado, status sem atualização onde necessário.
11. Verificar Support Bots com observações reais: nenhuma animação declara commit/reparo sem receipt.
12. Executar pesquisa live aprovada com citações e orçamento, se D1 estiver no bloco autorizado.
13. Simular boot/migration failure só em cópia QA; ERROR com webview funcional, mutations bloqueadas, erro sanitizado e dados não apagados por retry.
14. DB QA: integrity_check=ok, foreign_key_check=[]; secret scan sintético em DB/logs/dist/pacote; erros sanitizados sem caminhos sensíveis em payload público.

**Essa lista não autoriza sessões pagas, instalações ou APIs agora.** Cada live gate usa modelo/CLI/fontes e orçamento que Gabriel tiver aprovado no bloco correspondente. Testes sintéticos permanecem identificados separadamente.

### Comandos finais Arcádia

```powershell
$env:RUSTUP_TOOLCHAIN='stable-x86_64-pc-windows-gnu'
$env:CARGO_BUILD_JOBS='2'
cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --all-targets --no-fail-fast -- --test-threads=1
npm run build
npx eslint src
npm run test:nucleus
npm run test:rooms
node --test scripts/agent-embodiment-tests.mjs scripts/agent-chat-events-tests.mjs scripts/chat-runtime-wiring-tests.mjs
npx tauri build --debug --no-bundle --target x86_64-pc-windows-gnu --config review/computer-memory-dynamic-agents/qa/tauri.memory.qa.conf.json --ci
```

Acrescentar os novos testes de cada bloco e Character Life pertinentes, sem repetir broad suite para “buscar verde”. Confirmar nomes dos scripts existentes no início da execução; se mudarem legitimamente, registrar a correspondência, não omitir o gate. Antes de link, medir espaço; se faltar, registrar bloqueio e não apagar dados/caches como workaround.

### Nodus

No checkout de integração aprovado: testes direcionados de bridge/permissions/run/recovery, typecheck/build das packages tocadas, lint escopado e native QA conforme suas regras de certificação. Não executar campanhas antigas congeladas ou declarar repo-wide PASS porque o bridge passou. `graphify update .` somente no checkout Nodus efetivamente alterado, conforme AGENTS.md, sem reconstruir grafo por conveniência da Arcádia.

### Performance e persistência

- Dataset QA1: 1k documentos textuais pequenos; QA2:10k; fonte real inicial somente após concessão de Gabriel.
- Medir scan inicial/reindex de1% alterado, bytes escritos, DB/WAL/cache, pico RSS/CPU e idle; não incluir node_modules/target como texto útil por padrão.
- Busca: ao menos100 consultas com resultados variados e zero results; P50/P95, tamanho/contagem do corpus e build GNU debug informados.
- Interação: latência abrir app/dispatch/primeiro receipt; tokens e custo por tarefa concluída, distinguindo retries e UNKNOWN.
- Mundo: comparar mesma câmera/cena sem/com três workers; frame time P50/P95, actor count e efeitos. Modelo remoto não elimina custo de3D/CLI local.
- Medir restart com índice/threads/workers persistidos; confirmar que recuperação não aumenta população/índice indefinidamente.
- Teto de bytes e ausência de crescimento em idle são gates funcionais; metas de latência final dependem da medição, sem prometer 60FPS ou respostas instantâneas sem prova.

### Matriz de status

| Área | Evidência mínima | Sem evidência live |
|---|---|---|
| Memória | Fonte real QA + busca/proveniência/restart/revogação | Não afirmar computador todo indexado |
| Inteligência | Provider escolhido + stream/tools/ASK/DENY/cancel/usage | MODEL_LIVE_PENDING |
| Desktop | App fixture real + operação tipada/cancel/recovery | Não anunciar instalação/terminal operacional |
| Nodus | CLI real + idempotência/approval/reconnect | NODUS_OFFLINE_IMPLEMENTED |
| Workers | Sessões confirmadas vinculadas a corpos reais | Projection QA apenas |
| Pesquisa | Busca/leitura real + suporte das citações/budget | RESEARCH_LIVE_PENDING |

**Preservação:** SHA256 antes/depois por task, inclusive áreas visuais tocadas de forma autorizada. Não exigir hash idêntico onde a task prevê mudança; listar cada alteração. Sem remoção de source/assets/evidências. Banco pessoal só recebe migrations aprovadas após cópia consistente e restore QA. MSVC/release/mobile continuam NOT_TESTED; warning.rsrc conhecido não amplia toolchain.

**Fechamento:** pacote leve com status por bloco, pendências e diferenças. Somente entregar READY_FOR_GABRIEL_REVIEW para os fluxos realmente qualificados. STOP para revisão humana; não iniciar Google live, Jev/Hermes, Campos ou outra fase automaticamente.
