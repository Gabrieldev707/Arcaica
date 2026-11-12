# Pendências atuais — 03/11/2026

## Foco atual: back-end e conexão de Projects

Entregue: separação de SQL/regras/processos/IPC no fluxo de comandos, IPC próprio de conexões, índices para fila/histórico, proteção contra refresh OAuth obsoleto, banco SQLite local inicializado e diagnóstico agregado, conexão e desvinculação de pasta por Project, checagem de saúde fora do mutex SQLite e acompanhamento de pedido/aprovação/execução/saída/resultado no Project selecionado. A desvinculação preserva a fonte e o consentimento global, isolando permissões e pedidos do Project removido. Arquitetura vigente: docs/backend-current.md.

Rodada 02/11: matriz reproduzível de QA em 11 vertentes, com gateways explícitos e evidências por sessão. O painel de conexão agrupa rajadas de eventos em leituras serializadas, mantém uma atualização pendente e acompanha eventos de indexação. Conexão e execução filtram os formatos `projectId` e `entityId` dos eventos de Project; mudanças globais continuam atualizando os painéis. Regressões assíncronas e ciclo nativo cobrem isolamento, falha, desmontagem e atualização do índice. As evidências da sessão ficam em `review/flow-matrix/2026-11-02-session` e `review/project-loop`.

Rodada visual 02/11: vegetação secundária revisada com 16 protótipos do pacote Ultimate Stylized Nature, incluindo variantes simplificadas. Árvores em cone e arbustos antigos foram substituídos, com ajustes de paleta, raízes e colisões. Árvore do Núcleo preservada por hash; Nave mantém seus recipientes. Procedência, reprodução e QA estão em `docs/ultimate-nature.md`. Não homologa FPS, instalador ou contas reais.

Rodada 03/11: salas resolvem associações persistidas e exigem seleção explícita quando há vários projetos. Corrigido isolamento de permissões sem projeto e contexto cruzado de agentes/tarefas/execuções/presença. Aba Fluxos usa as capacidades reais existentes, com pedido por ferramenta, aprovação e histórico nas duas pontas. Dois projetos locais de demonstração e QA nativo em dez gateways estão em `docs/room-project-flows.md`. Núcleo de missões, expansão espacial, contas reais e release continuam com seus limites próprios.

Conferência 03/11 — agentes/memória: cadastro de identidade e corpo visual é independente de configurar modelo/API. Correio recebido não dispara turno automático; o runtime atual exige turno explícito do usuário. Indexação, grants e exportação existem, mas `workspace_selection` ainda não está conectado ao chat e as tools de pesquisa/leitura de fontes não estão na allowlist do modelo. Próximo bloco funcional: seleção de referências autorizadas → contexto do agente → mensagem A/B → turno autorizado do destinatário → resposta correlacionada/retomada. A consulta de correio foi corrigida para confirmar apenas mensagens efetivamente publicadas, com prioridade de não lidas e payload Unicode limitado sem truncar mensagens já confirmadas. Acabamento de pedras e grama permanece pendente na rodada visual.

Direção de produto esclarecida em 03/11: a prioridade é observar os trabalhadores reais do Nodus no Arcádia. Agentes residentes consultam memória, resumem e explicam; a criação e execução dos trabalhadores dos projetos continuam no runtime de origem. O Nodus atual já possui MCP READ (`nodus_list_projects`, `nodus_get_canvas`, `nodus_list_agents`); falta a ponte de observação e a correspondência bloco/sessão/corpo. Integrar cinco identidades sem duplicar, atualizar estado e indicar desconexão deve preceder novos fluxos de execução interna ou expansão de provedores. Especificação desta conferência: Arcadia-Nodus-Observacao-Escopo.md nos outputs da conversa.

Pendências de back-end, em ordem:

1. Ampliar a consolidação de eventos de progresso/erro. Eventos de comandos já carregam Project e evitam atualizar outro Project.
2. Testar volume maior de índice, Projects e Agents e rodadas prolongadas. A leitura de comandos já foi medida com 50 mil resultados.
3. Continuar a separação dos módulos restantes por fluxo. Comandos, processos, saúde e IPC de conexões foram organizados nesta rodada.
4. Conectar contas Google/IA e validar sucesso, renovação e revogação reais. GitHub público real, rejeição de token Google e falhas/revogação isoladas já têm testes; não há contas reais configuradas no banco novo.

As pendências gerais abaixo continuam válidas, incluindo a comparação de FPS ainda não homologada.


Os oito achados da auditoria foram tratados. A validação anterior passou em 236 testes Rust; a rodada de FPS passou em 41 suítes frontend, lint, build e QA nativo. Isso não equivale a validar instalador release ou execução remota da CI.

## Próximos passos

1. **FPS e fluidez da Nave.** Reduzir P95/P99, comparar a atualização de personagens antes/depois e medir panorama Full HD. Usar a mesma resolução, perfil, quantidade de agentes, movimento de câmera e carga externa. Descartar amostras que mudem de cenário ou percam foco. O teste concorrente com ROTTR não fecha ganho causal de FPS.
2. **Estabilidade e escala.** Rodada longa de navegação e reinício; ampliar a quantidade de agentes/fixtures e o volume do índice de busca. Registrar memória, recursos gráficos e latência de busca.
3. **Release desktop.** Gerar instalador e validar instalação, abertura, persistência, reinício e atualização em ambiente isolado. Até aqui foram validados frontend de produção e host QA debug.
4. **CI remota.** Publicar as alterações quando autorizado e validar a execução do workflow Windows. O workflow existe; a execução remota ainda não foi comprovada.
5. **Fluxos reais do ecossistema.** Validar tarefas completas com provedores e contas reais, incluindo OAuth, expiração/revogação e aprovações. Adaptadores Google/GitHub, runtime de modelos e MCP já existem; faltam evidências completas de uso real para cada integração, não a criação de todos esses módulos do zero.
6. **Produto pessoal V3.** Contatos, recorrência da agenda, cenários de fuso/horário de verão, origem mais rica de arquivos e notificações com o aplicativo fechado. Priorizar um fluxo de produto por vez após estabilizar a entrega desktop.

## Mantido fora do foco imediato

Mobile e telas abaixo de 960 px; favoritos e ações fixadas; mudanças amplas no Campus. Não implementar FTS5 antes de medir o índice atual em bases maiores. O perfil gráfico otimizado do Campus deve permanecer preservado.

## Rodada de otimização em andamento

Reuso de buffers de poses prontos para GPU e acesso direto ao rosto dos personagens, sem nova redução de resolução ou dos efeitos. Testes verificam ordem das matrizes, normais com escala não uniforme, isolamento entre personagens e reutilização dos buffers. A comparação de FPS precisa distinguir cenário e carga concorrente; resultados funcionais e métricas devem ser registrados separadamente.
