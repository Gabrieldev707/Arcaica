# B — Campus: caminhada e contenção — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Movimentar corpos existentes por rotas válidas, com limites, separação e seleção de Agents persistentes por elegibilidade.

**Architecture:** Grade e Walker cinemático locais; Core/backend mantém identidade, Presence e currentRoom operacional. Sem IPC/persistência por frame e sem motor físico novo.

**Tech Stack:** Three/R3F, TypeScript e módulos puros .mjs com declarações .d.mts, Node tests/native QA existentes.

**Spec:** ../specs/2026-10-16-nucleo-synapses-campus-design.md

## Global Constraints

Aplicar o plano principal. Preservar arte/GLBs/rotinas reconhecíveis e gates OFFLINE/WAITING/BLOCKED/emergency/reduced motion. Até 4–5 walkers quando houver atores elegíveis suficientes, sem criar Agent row para preencher cena. home_room_id não é posição de animação.

## Review Focus

Aplicar Review Focus 2/3 a B1–B3. Sem caminho não permite reta; coordenadas externas nunca herdam walkability da borda.

### B1 — Núcleo de rotas fail-closed

**Files:** Modify src/world/campus/reinoNav.ts; create src/world/campus/{navigationGrid.mjs,navigationGrid.d.mts}; test scripts/reino-navigation-tests.mjs.

**Interfaces:** Grid={cell:number,half:number,size:number,blocked:Uint8Array,cost:Float32Array,revision:string}; RouteResult={status:'READY'|'NAV_NOT_READY'|'NO_PATH'|'OUT_OF_BOUNDS',points:[number,number][],revision?:string}. findRoute(grid:Grid|null,from:[number,number],to:[number,number],radius:number):RouteResult; validateSegments(grid,points,radius):boolean. No erro points é vazio.

- [ ] Escrever RED: mapa null -> NAV_NOT_READY/[]; parede separando componentes -> NO_PATH/[]; origem/destino externos -> OUT_OF_BOUNDS/[]; destino bloqueado é ajustado apenas para célula livre alcançável ou falha; diagonais não cortam quina; footprint largo não passa em corredor estreito.
- [ ] Extrair a busca da rasterização Three para navigationGrid. Manter células 0,25 m/limite 46 m inicialmente, mas rejeitar bounds antes de clamp. Grid.blocked representa a rasterização bruta; aplicar inflação de footprint uma única vez, com cache por raio/revision, removendo a expansão fixa anterior para não duplicar margem. Preservar preferência por vias. Ajustar pontos inicial/final para coordenadas realmente validadas; não recolocar o destino bloqueado original após calcular rota.
- [ ] Revalidar cada segmento após suavização Chaikin; se falhar, manter a polyline segura anterior. Teste de curva tangenciando parede deve provar todos os segmentos finais válidos. Custo/A* não pode rodar sem orçamento ou loop ilimitado.
- [ ] Adicionar clear/rebuild por revisão explícita do conjunto de assets/transformações/obstáculos; mapa incompleto fica indisponível. Evitar reconstrução por render/StrictMode; liberar a referência ao abandonar a cena/revisão antiga. Testar revisão trocada e resultado antigo rejeitado.
- [ ] Rodar node --test scripts/reino-navigation-tests.mjs, tsc/ESLint direcionados e registrar GREEN + custo de rasterização atual. Uma medição de browser não é meta nativa inventada.

### B2 — Corpo, chão, separação e drone

**Files:** Modify src/world/campus/ReinoActors.tsx, ReinoBmo.tsx; create src/world/campus/{movementPolicy.mjs,movementPolicy.d.mts}; scripts/reino-movement-tests.mjs. Não alterar modelos/rigs artísticos.

**Interfaces:** Walker.go(to) consome RouteResult de B1 e devolve status. Estado visual MOVING/WAITING/NAV_NOT_READY/NO_PATH é separado de Presence. movementPolicy resolve elegibilidade/velocidade/footprint e prioridade de passagem por actorKey estável. Registro de ocupação local é por mount/unmount, sem DB.

- [ ] RED para: go(NO_PATH) mantém posição válida e velocidade zero; mapa muda durante caminhada -> revalidar/parar; spawn externo/bloqueado -> realocação inicial segura ou espera, nunca atravessar parede; frames grandes têm dt limitado e não saltam obstáculo.
- [ ] Medir footprint dos corpos renderizados por família/escala antes de fixar raio. Usar B1 para planejamento e revalidar deslocamento candidato; manter aceleração/frenagem e virar antes de avançar. Não aumentar velocidade global para mascarar erro de rota; ajuste visual por família documentado após medidas.
- [ ] Implementar separação cinemática bounded: testar encontro frontal, cruzamento e gargalo com prioridade estável por actorKey; pausar/ceder e recalcular com cooldown, sem oscilação/teleporte. Adicionar teste de saída do actor liberando ocupação. Não mudar Presence backend quando o corpo cede passagem.
- [ ] Validar chão/ponte/colina em amostras contra malha atual e ajustar height resolver se necessário. Pontos suspensos ou abaixo do piso não são aceitos silenciosamente. Drone recebe volume aéreo por rota, teto/piso e exclusões de copas/torres; testar caminho amostrado para cada segmento de voo.
- [ ] Rodar testes puros, teste de trajetória real em browser e depois QA nativo. Registrar estado imóvel esperado separado de travamento. Preservar emergency/reduced motion/tempo de apresentação.

### B3 — UUIDs reais, população e QA

**Files:** Create src/world/campus/{populationPolicy.mjs,populationPolicy.d.mts}; modify src/world/World.tsx e ReinoActors.tsx para consumo. Manter circulationPresentation.ts da Nave até existir autorização/teste específico para alterá-la. Test scripts/reino-population-tests.mjs e scripts/campus-locomotion-native-qa.mjs.

**Interfaces:** selectCampusWalkers(agents,existingActors,{max:5}) -> stable actorKey/id[]; só Agents existentes/embodiment válido e estados elegíveis. Resultado não depende de agent-4/IDs de fixture. Zero elegíveis -> []. Support Bots e Companion continuam identidades separadas.

- [ ] RED para UUIDs reais, reordenação do bootstrap, actorKey duplicado, Agent arquivado/disabled/sem corpo, operação em estação, zero/menos/mais de cinco elegíveis. Mudança de elegibilidade não duplica corpo entre pátio/circulação.
- [ ] Integrar seletor somente na composição Campus e manter registry/binding existentes. WAITING/OFFLINE não passam a andar para preencher quota. Nenhuma mutation no backend por deslocamento. Bot de suporte não vira Agent persistente.
- [ ] Harness nativo com identifier local.arcadia.synapsesqa cria registros sintéticos via IPC, Room/Home/embodiment corretos; prova circulação por UUID, aparência e Presence, start/stop, return/restart e ausência de duplicação. Sem fixture injetada em app normal.
- [ ] Executar casos B1/B2 no layout real: castelo/ponte, praça, forja, torre, árvores, gargalo e drone. Medir CPU/FPS visível e custo da grade, não apenas contagem de frames headless.
- [ ] Repetir Nucleus/Rooms/Character Life relevantes e hashes de assets. Bloco B é entregável sem as sinapses de C; escrever guia e pendências honestas.

## Execution checkpoint 2026-10-17

B1/B2/B3 implemented and native validated for trajectories, identity, separation, ground/air bounds and stop/resume. Frame-time target was not achieved in this multi-window environment. See b-native.json and QA.md.
