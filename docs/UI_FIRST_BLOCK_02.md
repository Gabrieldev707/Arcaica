# Arcádia — Bloco 02: Núcleo

## Autoridade e preservação

Continuação do Bloco 01 aprovado. A leitura integral dos materiais foi feita antes da implementação inicial: os sete documentos canônicos v0.1, todo o handoff v0.2 (incluindo as 21 imagens) e o master prompt da raiz. Precedência mantida: documentação canônica > handoff visual > master prompt > interpretação. A solicitação atual autoriza o Núcleo como Command Center operacional e a demonstração de uma permissão chegando em outra tela.

Nenhum redesenho de Panorama, Nave, Campus, robôs ou salas. `World.tsx`, estilos originais, fixtures originais, documentos do Bloco 01 e seu script de QA permanecem idênticos ao baseline registrado antes deste bloco. A integração em `App.tsx` limita-se à rota Núcleo, aviso operacional e destinos de notificações; o store ganha o controller local e o contrato de notificação aceita permission/execution. O restante do shell e da navegação permanece existente.

## Experiência implementada

- **Intent / Cortex:** intenção, projeto/contexto, tipo e capacidade explícitos; exemplos, preparação inerte do plano e edição para replanejar. O compositor se recolhe ao preparar para dar espaço à revisão.
- **Plan Preview:** etapas, efeitos, destinos, ALLOW/ASK/DENY e estimativa de tokens fictícios. Descartar não executa. Revisar e iniciar não concede implicitamente as permissões de cada etapa. ACT com múltiplas etapas pede confirmação explícita da conversão em missão.
- **Missões ativas:** tarefas, progresso, outputs, pausa/retomada, cancelamento confirmado e revisão do resultado. Todas as tarefas DONE levam a READY_TO_COMPLETE na execução; somente confirmar a conclusão torna a missão COMPLETED. Histórico e artifacts parciais são preservados.
- **Permission Inbox:** permitir uma vez, sempre permitir o escopo na simulação ou negar. Exibe projeto, efeito, destino, adapter e revisão. Decisões antigas ficam consultáveis; pedidos cancelados ou incompatíveis expiram.
- **Runtime Activity:** eventos ordenados e outputs com filtro por execução. Eventos têm identidade, timestamp, origem, entidade e payload para correlação com plano/ação/permissão. Estados e consumo são publicados pelo mesmo controller que atualiza o Core.
- **Connections / Budget / Models:** transporte local online/offline, limite editável, saldo fictício e adapters futuros explicitamente não configurados. Uso, custo e quotas de providers reais permanecem indisponíveis.
- **Emergency Pause:** gate global fecha imediatamente, confirmação visual depende do recibo do adapter. Aprovar uma permissão durante a pausa não executa. Retomar sistema é explícito e cada execução revalida conexão, orçamento e permissões. Cabeçalho e atalhos de seção permanecem acessíveis na rolagem.
- **Permissão em outra tela:** o cenário iniciado pelo botão leva a Projetos; após atraso local, chega uma solicitação EXTERNAL/ASK pelo aviso global e notificações. O pedido não muda a tela nem libera a ação. A CTA abre sua Permission Inbox. Cada demonstração tem destino próprio para produzir um novo pedido mesmo após uma regra de escopo anterior.

ASK, MONITOR, NAVIGATE e OPEN são ações rápidas no mock, sem criar missões artificiais. NAVIGATE/OPEN concluem no destino de projeto interno. CREATE e ACT com etapas produzem missões.

## Contratos e limites de responsabilidade

`src/nucleus/contracts.ts` define IntentEnvelope, PlanPreview, PlannedAction, PermissionRequest, ExecutionRun, ArcadiaEvent, LocalArtifact, CortexAdapter, RuntimeAdapter e CommandHost. `engine.ts` aplica o ciclo operacional; JSX e R3F não executam políticas. `adapters.ts` contém o Cortex determinístico e o simulador substituíveis por interfaces. `fixtures.ts` inicializa o estado de demonstração. `Nucleus.tsx` e `nucleus.css` apresentam esse estado usando o shell aprovado.

O mock Cortex usa tipo/capacidade/projeto selecionados para preparar etapas fixas. O texto nomeia a intenção, não é interpretado por LLM nem transformado em código/comandos. O mock runtime não contém fetch, subprocesso, cliente de provider ou gravação em disco. Outputs/artifacts existem apenas em memória e declaram proveniência SIMULATED.

Luna, OpenRouter, Nodus, VS Code, GitHub e Browser têm identificadores e descritores de destino. Nenhum está conectado, qualificado ou autorizado para execução real. Nodus permanece opcional. Esses contratos locais são pontos de substituição, não uma implementação dos protocolos/SDKs de cada integração.

Política da demonstração: leitura ALLOW, gravação local ASK, ação externa ASK, arquivamento destrutivo DENY. DENY não pode ser elevado por grants. “Uma vez” se vincula à ação e revisão; “sempre” inclui modo SIMULATED, adapter, projeto, capability, efeito e destino, somente nesta sessão. Essas permissões não migram para um runtime LIVE. Cada adapter real deverá aplicar a política e confirmação antes de produzir o efeito externo; os testes atuais qualificam apenas o simulador.

Pausa/cancelamento invalidam a geração da execução e seus timers; respostas tardias não podem completar tarefas. Recibos de outra execução ou estados inesperados são rejeitados. Se a pausa falha, o gate permanece fechado e a UI não afirma confirmação. Cancelamento sem recibo fica INTERRUPTED, sem fabricar CANCELLED. Não há recuperação automática de conexão nem retomada por mudança de tela.

O snapshot Sentinela do Bloco 01 continua visível, sem timer automático ao abrir o Núcleo. Só controles explícitos iniciam seu avanço simulado. A missão SWA pausada permanece snapshot de conector degradado. As preferências locais do Bloco 01 continuam persistidas; planos, permissões, eventos, artifacts e execuções deste bloco reiniciam ao recarregar.

## Reprodução e QA

```powershell
npm run dev
npm run test:nucleus
npm run qa:nucleus
npm run qa
npm run build
npm run lint
```

Os scripts de navegador precisam do servidor em `127.0.0.1:1420` e Chrome/Edge instalado. Evidência do bloco em `review/block-02/`; escopo e resultados em `QA_BLOCK_02.md`. O shell Tauri não foi alterado nem validado nativamente neste bloco. Backend, SQLite, provider calls, serviços externos e assets 3D finais continuam fora desta entrega UI-first.
