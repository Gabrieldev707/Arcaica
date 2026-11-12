# Arcádia

Protótipo UI-first com mocks tipados e mundo 3D interativo. Fontes de verdade preservadas em `ARCADIA_CANONICAL_DOCS_v0.1`, `ARCADIA_UI_HANDOFF_v0.2` e `MASTER_PROMPT_UI_FIRST.md`.

```powershell
npm ci
npm run dev
```

Abra http://127.0.0.1:1420. Clique em uma sala para focar, entre nela pelo drawer e use Esc para retornar em duas etapas. Ctrl+K/⌘K abre busca. Nave/Campus e tema da interface são independentes. As preferências são salvas localmente. Dados operacionais são exemplos; não há execução real.

```powershell
npm run build
npm run lint
npm run qa
```

QA usa Chrome/Edge instalado, com screenshots em 1440×900 e 1920×1080. Rode o servidor antes do QA. Detalhes de escopo, decisões e próximos blocos em `docs/UI_FIRST_BLOCK_01.md`.

Para executar o shell desktop, após disponibilizar os pré-requisitos Tauri 2/Rust no ambiente:

```powershell
npm run tauri dev
```

O shell nativo está preparado e ainda não foi compilado. SQLite e runtime real pertencem às fases posteriores.

O Bloco 02 acrescenta o **Núcleo / Command Center**. Prepare uma intenção, revise o plano, inicie, decida as permissões e confirme a conclusão da missão. O botão **Simular pedido em outra tela** leva a Projetos e entrega um pedido em segundo plano. A pausa de emergência fecha o gate e exige retomada explícita. Toda operação e orçamento são simulados em memória; recarregar reinicia a sessão.

```powershell
npm run test:nucleus
npm run qa:nucleus
```

Contratos, escopo e evidências do Núcleo: `docs/UI_FIRST_BLOCK_02.md` e `docs/QA_BLOCK_02.md`. Screenshots em `review/block-02/screenshots/`. Panorama, Nave e Campus permanecem como no Bloco 01.

O Bloco 03 integra **Room Focus + Agent Presence**: selecione uma sala, entre e observe seu contexto operacional. O drawer e os agentes no mundo refletem o mesmo Core do Núcleo. No Ateliê, Miro pode demonstrar o ciclo de trabalho, ASK e DENY via planos revisáveis; o trabalho continua ao visitar outra sala ou o Panorama. O seletor de presença demonstra os nove estados canônicos em agentes sem execução reservada.

```powershell
npm run test:rooms
npm run qa:rooms
```

Decisões/escopo: `docs/UI_FIRST_BLOCK_03.md`. QA: `docs/QA_BLOCK_03.md`. Capturas: `review/block-03/screenshots/`. Os dados operacionais continuam simulados em memória.

Visual Integration Pass: pipeline Blender → GLB → R3F, primeiro Agent canônico, Centro de Comando e dois elementos centrais. Expansão funcional interrompida após o Bloco 03, aguardando aprovação visual. Escopo: `docs/VISUAL_INTEGRATION_PASS.md`. Evidências: `docs/QA_VISUAL_INTEGRATION_PASS.md`; comparação em `review/visual-pass/comparison.html`.
# Sala de referência e habitat da Nave

O acabamento do Centro de Comando e da Nave está documentado em [ROOM_AND_VESSEL_FINISH](docs/ROOM_AND_VESSEL_FINISH.md), com [QA](docs/QA_ROOM_AND_VESSEL_FINISH.md) e [comparação antes/depois](review/room-finish/comparison.html). Assets locais Blender/GLB/texturas; contratos dos Blocos 01–03 preservados. A expansão funcional continua condicionada à revisão visual.

Checkpoint final de viabilidade visual: [decisões e diferenças](docs/VISUAL_VIABILITY_CHECKPOINT.md), [QA e performance](docs/QA_VISUAL_VIABILITY_CHECKPOINT.md), [capturas 2560×1440 e antes/depois](review/checkpoint-visual/comparison.html). Centro de Comando, Agent e habitat/praça refinados na aplicação real. Nenhum Bloco 04 iniciado; continuidade depende da revisão do usuário.
