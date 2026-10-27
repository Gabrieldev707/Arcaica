# Núcleo, sinapses e Campus — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar entrada imersiva no Núcleo, tipografia legível, robôs contidos e sinapses que representam operações comprovadas.

**Architecture:** Reusar React/R3F e contexto/action registry; SQLite/Rust continuam autoridade. Locomoção é projeção cinemática local. Atividade chega por consulta autorizada a recibos persistidos e notificações após commit; renderer não consulta DB/IPC por frame.

**Tech Stack:** Tauri 2, Rust/rusqlite, SQLite existente, React 19, TypeScript, Three/R3F, Node tests e Playwright/native QA existentes. Sem nova dependência planejada.

**Spec:** ../specs/2026-10-16-nucleo-synapses-campus-design.md

## Global Constraints

- No máximo um canvas 3D renderizando; preservar World montado, câmera, clock, Room e Agent.
- Tela inteira da janela do app; não alterar fullscreen do Windows. Transição 350–450 ms.
- Tipografia: corpo 14 px, controles 13–14 px, metadados >=12 px, títulos 24–32 px; Segoe UI/system-ui, pesos 400/600, line-height 1.4–1.5. Arte pixelada do personagem preservada.
- Grafo: 500 nós, 1.000 relações, 512 KiB; recortes/limites honestos.
- Sinapses somente para consulta explícita ou operações comprovadas/autorizadas; repouso é respiração desligável.
- NÃO alterar hero assets/GLBs/materiais/Campus artístico. Alterações previstas em World/ReinoActors/reinoNav são composição/locomoção, isoladas por hash e teste.
- Nenhuma mutation de Presence pela UI, persistência de homeRoom por passo, SQL em Services, IPC per-frame, novo Agent fictício ou tarefa externa.
- Sem migration prevista. Usar payload_json já existente; se exigir novo schema, parar e apresentar SQL e gates antes.
- Sem provider, terminal, instalação, Nodus/MCP, Graphify/extraction, autonomia, cloud, mobile, release ou MSVC.
- QA: banco/identifier isolado, secrets sintéticos quando necessários, evidência textual/JSON/SHA256; sem vídeo/mídia em massa.
- Checkout atual sem .git; não inicializar Git. Usar baseline/hash/change-ledger e preservar mudanças concorrentes.
- Manter conhecido .rsrc warning; não expandir toolchain. Checar espaço antes de linkar e não apagar dados/caches para contornar aprovação automática.

## Review Focus

1. Room/Agent → Núcleo → inspector/Esc/Voltar retorna exatamente à origem, sem salto de tempo/câmera — A2.
2. Rota inexistente, limites, destino bloqueado e curva arredondada não levam um corpo através de cenário — B1/B2.
3. UUIDs SQLite e estados imóveis não viram fixtures/Presence inventada para atingir população — B3.
4. Leitura concorrente/ASK/revogação não mistura eventId/arquivo nem entrega IDs/labels de fonte negada — C1/C2/C3.
5. Burst, retomada, restart e falha de emissão não transformam histórico/reconciliação em atividade atual nem deixam filas crescer — C2/C3/C5.

## Entregas independentes e ordem

Cada bloco termina utilizável/testável sem exigir o seguinte. A execução proposta é sequencial aqui nesta sessão; não criar outra task ou worktree automaticamente.

1. [A — Núcleo imersivo e fontes](2026-10-16-nucleo-immersive-typography.md): layout, entrada/saída e legibilidade. Mantém geometria V1 e backend atuais.
2. [B — Caminhada e contenção](2026-10-16-campus-locomotion.md): corrige limites/rotas/corpos e seleção por UUID; independente de modelo ou nova visualização.
3. [C — Recibos reais e sinapses](2026-10-16-cortex-activity-synapses.md): autorização/projeção primeiro, protótipo e integração visual depois.

## Baseline antes de execução

- [x] Verificar cwd, .git/branch se existir e AGENTS locais. Capturar SHA256 de src/, backend, migrations e public/ em review/nucleo-synapses-campus-v2/baseline-sha256.json; nunca sobrescrever evidência V1.
- [x] Inventariar processos Arcádia/Vite próprios e versão embutida vs fonte. Registrar as alterações paralelas do Campus/Companion/App/World; não resetar nem copiar versões antigas por cima.
- [x] Registrar espaço livre, native app/QA identifier e revisão do plano. Baseline registrado antes da implementação; resultados correntes em review/nucleo-synapses-campus-v2/.

## Fechamento

- [ ] Cada bloco tem resultados/logs próprios e hashes de arquivos realmente alterados. Atualizar review/nucleo-synapses-campus-v2/{QA.md,architecture.md,REVIEW_STATUS.md,change-ledger.md,results.json,sha256.json} e guia de uso.
- [ ] Último build nativo normal corresponde ao frontend validado; abrir no Núcleo e verificar a janela real. Não qualificar alterações simultâneas posteriores com resultados do build anterior.
- [ ] Declarar somente gates executados; protótipo, browser MOCK_DEV, native SQLite e release são qualificações diferentes. Parar na entrega/revisão, sem iniciar outros sistemas.

## Self-review

Cobertura: entrada/contexto/fontes=A; contenção/população=B; recibos/autorização/atividade/forma=C; build/QA/SHA=todos. Review Focus mapeado nos testes nomeados. Sem novo schema/dependência e sem duplicar Runtime/Action Registry. O protótipo visual de C4 continua uma revisão de forma antes de substituir a forma V1.

**IMPLEMENTATION_IN_PROGRESS — A/B/C1–C3 VALIDATED_WITH_DOCUMENTED_LIMITS; C4 VISUAL_REVISION_REQUIRED; C5 PENDING**
