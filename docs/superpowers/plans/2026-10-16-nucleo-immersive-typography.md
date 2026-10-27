# A — Núcleo imersivo e tipografia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entrar no Córtex em tela inteira da janela, com retorno contextual e texto legível.

**Architecture:** Superfície de navegação, sem modal; pausa/apresentação World existente preservada. Action Registry continua única entrada de ações.

**Tech Stack:** React 19, TS, R3F, CSS existente; sem nova dependência.

**Spec:** ../specs/2026-10-16-nucleo-synapses-campus-design.md

## Global Constraints

Todos os constraints e baseline de 2026-10-16-nucleo-synapses-campus.md se aplicam. Este bloco mantém a geometria e o contrato backend V1. Nenhum build/alteração foi executado pelo plano.

## Review Focus

Aplicar Review Focus 1 e 5 do plano principal aos testes A2; nenhuma condição adicional independente sem cobertura identificada.

### A1 — Workspace e entrada

**Files:** Modify src/App.tsx, src/nucleus/graph/{NucleusWorkspace.tsx,cortex.css}, src/world/World.tsx somente se a sequência de pausa exigir; create src/nucleus/graph/{immersiveTransition.mjs,immersiveTransition.d.mts,useNucleusTransition.ts}. Reusar src/usability/actions.ts, dismissal.ts, presentationClock.mjs; não criar segundo sistema de navegação.

**Interfaces:** useNucleusTransition(open:boolean,reduced:boolean) -> {phase:'WORLD'|'EXITING_WORLD'|'CORTEX',worldRenderEnabled:boolean,cortexRenderEnabled:boolean}. Modelo puro transition(state,event,now) e tick(state,now) produzem esses mesmos campos. Duração padrão 400 ms; cancelamento/reentrada não deixa timers antigos vencerem a entrada nova.

- [ ] Criar scripts/nucleus-immersive-transition-tests.mjs: em t=0 após OPEN World pode encerrar apresentação; antes de montar Córtex garantir worldRenderEnabled=false; em t>=400 CORTEX=true/World=false; nunca ambos true. Reduced motion é imediato. CLOSE/reopen antes de expirar não publica fase antiga. Rodar node --test scripts/nucleus-immersive-transition-tests.mjs e registrar RED por módulo ausente.
- [ ] Implementar modelo/hook e classe de superfície imersiva em App. Sidebar/dock/context strip deixam a área do mapa livre nessa superfície; cabeçalho próprio oferece Voltar, busca, Operação e pausa. CSS ocupa viewport da app, sem depender de .content-panel com width de 840 px. No máximo um renderer ativo, sem snapshot permanente do World.
- [ ] Implementar fade/aproximação leve com 400 ms sem penetrar na árvore/GLB e sem reconfigurar câmera após cada retorno. Se aproximação não for segura na composição atual, usar fade existente; escolha visual delegada ao implementador, mantendo gates de contexto/render.
- [ ] Harmonizar estilos de leitura do Córtex e shell ativo: corpo 14, controles 13–14, metadados >=12, título 24–32, pesos 400/600. Criar tokens em src/foundation/typography.css importados após CSS base; aplicar por função/seletores precisos. Remover ambiguidade legada de Nunito somente no stack de UI, preservando estilos/placas artísticas. Corrigir especificidade de h1 do Córtex. Não fazer substituição global de todo 10px em src.
- [ ] Registrar GREEN do modelo, npx tsc -b, npx eslint src, npm run build. CSS não exige testes que espelhem cada declaração; dimensões/leitura serão verificadas funcionalmente em A2. Registrar SHA/ledger; sem git init/commit.

### A2 — Navegação, acessibilidade e regressão real

**Files:** Create scripts/nucleus-immersive-native-qa.mjs; modify apenas gates necessários em src/usability/dismissal.ts ou NucleusWorkspace se houver regressão demonstrada; evidence review/nucleo-synapses-campus-v2/immersive/.

**Interfaces:** Usa contexto/action registry existentes, native app identifier local.arcadia.synapsesqa e data-testid nucleus-workspace/cortex-scene. Harness rejeita identifier pessoal antes de qualquer mutation.

- [ ] Criar teste nativo que começa numa Room com Agent selecionado, abre via árvore/menu e via Command Palette/Companion, preserva contexto, fecha inspector com Esc uma vez, fecha palette sem navegar e Voltar retorna à mesma seleção/câmera. Registrar falhas reais, sem enfraquecer asserts para acomodar efeito.
- [ ] Medir bounding box do workspace: ocupa a área inteira da app exceto os próprios controles; checar 1440×900 e desktop mínimo 960×740, zoom de texto 125/150%, Tab/foco/Enter/Esc/outside-click sem modal stacking. Medir fontes computadas, não apenas strings CSS.
- [ ] Observar 30 s: World zero frames durante Córtex; retorno sem salto de 30 s em posição/clock; Runtime backend continua. Contar canvas ativos também durante transição; testar offscreen/minimize/reduced motion e navegação rápida ida/volta.
- [ ] Reusar scripts/world-presentation-clock-tests.mjs, character-life-clock-tests.mjs, character-life-registry-tests.mjs, dismissal-tests.mjs e testes Nucleus/Rooms existentes. Rodar somente regressões pertinentes, uma vez após correção final.
- [ ] Compilar/abrir GNU debug isolado com orçamento de disco registrado; após gates, build normal com assets embutidos. Registrar limitações .rsrc/MSVC/release/mobile e hashes de assets/migrations preservados. Bloco A pode ser entregue com forma e atividade V1 existentes.

## Execution checkpoint 2026-10-17

A1 implemented. A2 native context/renderer/font gates PASS; final embedded normal build remains part of C5. See QA.md for executed cases; unchecked compound steps are not silently promoted.
