# Arcádia — Bloco 03: Room Focus + Agent Presence

## Autoridade e preservação

Este bloco continua os Blocos 01 e 02 aprovados. Mantém a precedência documentação canônica > handoff visual > master prompt > interpretação. A leitura integral original permanece registrada no Bloco 01; nesta continuação foram revisados Architecture, World/UI, Product Flows, Data Model, Events, delta visual v0.2 e as folhas aprovadas de expressões/poses e Room Focus.

Sem novas salas, personagens, dependências ou assets. Rooms, associações, posições, templates, árvores, mobiliário, passarelas e shell dos robôs permanecem existentes. Os estilos globais e fixtures originais, todos os módulos do Núcleo, documentos anteriores e scripts de regressão são preservados por SHA-256. `World.tsx`, `App.tsx` e store recebem apenas a integração de presença, operação da Room e contexto. O corpo branco, face escura, escala, flippers e flutuação permanecem; o display facial, LEDs e pose comunicam os estados canônicos.

O seletor Nave/Campus é reposicionado somente em Focus/Room para ficar acessível: na implementação anterior era coberto pelo drawer. Panorama e Núcleo mantêm composição e navegação existentes. A câmera depende das coordenadas/modo, não da identidade do objeto Room clonado, evitando que eventos operacionais reiniciem a câmera/orbita do usuário.

## Fluxo e hierarquia

Panorama → selecionar Room → Focus + drawer → Entrar na sala → observar/operar localmente → Back para Focus → Back para Panorama. Esc conserva as duas etapas. Um seletor de foco permite visitar as cinco salas existentes sem alterar execução. Agentes podem ser selecionados pelo roster, seletor ou clique no proxy 3D; nomes/status são ancorados aos agentes no interior.

O drawer conserva sua posição e suas ações e acrescenta contexto derivado: Project, Goal atual, Missions READY/ACTIVE/PAUSED, Tasks relevantes, agentes e Presence, conexões/bloqueios, Permission Requests e Findings/Artifacts recentes. A aba Agentes favorece observação sem exigir outro browser. Histórico cancelado/concluído não é tratado como bloqueio ativo.

O interior conserva o graybox aprovado como superfície principal. Uma faixa compacta acompanha o agente observado, seu trabalho e resultado; operações de demonstração ficam recolhidas. Não foi criada uma grade de dashboards. A Room abre a execução no Núcleo, pausa/retoma pelo controller existente, decide ASK uma vez/nega e confirma conclusão quando o resultado está pronto. “Sempre permitir” e revisão completa de escopo continuam na Permission Inbox do Núcleo.

## Core → Event → Presence/World Manager → UI/3D

`Presence` já existia no Core; `src/rooms/contracts.ts` fixa os nove estados, eventos, visual projection, context e interface PresenceAdapter. `projectPresence` recebe commits do Core, emite AGENT_STATUS_CHANGED/AGENT_MOVED e WORLD_STATE_UPDATED e publica um snapshot visual. `store.ts` faz essa ponte tanto para o CommandEngine quanto para observações locais.

UI, portraits, etiquetas e `AgentPresence3D` consomem a mesma projeção. O renderer altera somente posição instantânea/expressão/material/pose; nunca escreve Presence, Mission, Task ou permissão. Relógio de animação não conclui trabalho. A escolha de câmera/agente é estado de navegação, independente da execução.

| Presence | Expressão / sinal | Movimento |
|---|---|---|
| OFFLINE | Display apagado/cinza, brilho reduzido | Sem oscilação |
| IDLE | Olhos neutros, accent existente | Flutuação suave |
| THINKING | Olhos assimétricos, inclinação contemplativa | Flutuação lenta, flippers aproximados |
| WORKING | Olhos estreitos/focados, emissivo ativo | Pose de operação, flutuação contida |
| WAITING | Olhos em espera, LED âmbar | Flutuação lenta |
| BLOCKED | Olhos em X, LED vermelho/rosado | Pose contida |
| ALERT | Olhos abertos, LED laranja intenso | Pose de atenção |
| SUCCESS | Olhos em arco/sorriso, LED verde | Pose de confirmação |
| EXHAUSTED | Olhos semicerrados, emissivo reduzido | Flutuação mínima |

São proxies de expressão/pose coerentes com as folhas canônicas, não rigs/meshes finais Blender. Reduced motion elimina a oscilação mantendo os sinais estáticos. Os estados têm rótulos e formas além de cor.

## Operações e mocks substituíveis

`RoomCortexAdapter` estende o Cortex mock existente e delega todas as intenções normais do Núcleo sem mudança. Planos locais usam contextRefs de projeto, sala, agente e cenário. `RoomController` valida associação, disponibilidade e gate; `MockPresenceAdapter` recebe observações simuladas. Ambos podem ser substituídos por seus contratos locais, sem introduzir clientes de rede ou processos.

As demonstrações são explícitas e revisáveis:

1. **Preparar observação:** IDLE → THINKING ao preparar. Preview inerte com READ/ALLOW. Aprovar → WORKING → SUCCESS pelo mesmo CommandEngine do Núcleo. É ação rápida, sem missão artificial.
2. **Simular permissão:** plano de missão READ/ALLOW → EXTERNAL/ASK. O pedido chega enquanto o usuário permanece na Room. Agente/Task WAITING; a decisão é a mesma PermissionRequest do Núcleo. Aprovar avança só se os demais gates permitirem; o resultado PARTIAL exige confirmação para FINAL/COMPLETED.
3. **Simular bloqueio:** READ/ALLOW → DESTRUCTIVE/DENY. A referência do projeto não é arquivada; Task/Agent ficam BLOCKED e a missão pausada. A Room mostra o motivo. Não há elevação de DENY por navegação/retomada.
4. **Observação de presença:** seletor dos nove estados para inspecionar os sinais visuais via adapter/Core. É observação fictícia, não execução. Rejeita agentes reservados por planos/execuções e recibos inválidos/atrasados. Não pode liberar uma Task bloqueada.

Miro/Ateliê é o agente livre padrão usado no QA de ciclo, pois Atlas e Íris participam do snapshot ativo do Sentinela. Essa escolha não cria personagem/sala nem altera associações. O Sentinela é observado no Focus/interior para provar que sua Mission/Goal existentes continuam ativos. A Room usa referências atuais do Core; ao trocar foco ou voltar ao Panorama, timers e resultados continuam no controller.

Nenhuma ação começa por selecionar/entrar na sala. Planos descartados liberam a reserva THINKING sem consumo/execução. Cancelamento/conclusão/histórico, budget, conexão e Emergency Pause permanecem no CommandEngine aprovado. Grants continuam vinculados a ação/revisão ou escopo SIMULATED nesta sessão. Não autorizam integrações reais.

## Reprodução

```powershell
npm run dev
npm run test:rooms
npm run qa:rooms
npm run test:nucleus
npm run qa:nucleus
npm run qa
npm run build
npm run lint
```

No Ateliê: entrar → Ações locais → preparar observação → aprovar. Para ASK/DENY, use os outros cenários após o agente ficar disponível. Na Room, decisões aparecem no drawer; o Núcleo mantém o mesmo estado e controles. Para os nove visuais, use o seletor de observação sem trabalho reservado.

Estado operacional, eventos, grants e outputs continuam em memória e reiniciam ao recarregar. Preferências do Bloco 01 continuam locais. Sem LLM, serviço externo real, credenciais, escrita Git, SQLite ou novo processo. Tauri nativo e meshes finais continuam sem validação/implementação nesta fase. Evidências e limites em `QA_BLOCK_03.md`.
