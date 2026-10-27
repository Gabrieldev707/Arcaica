# Mapa 3D da memória — proposta para revisão

Data: 2026-10-15. **Visual e animação aprovados por Gabriel:** Córtex como nuvem neural única, horizontal e irregular, com a ativação em cadeia da prévia `nucleo-cortex-ativacao.html`. A divisão lógica continua por Project/contexto. Esta aprovação visual não confirma automaticamente contratos futuros de backend ou importação Graphify. Plano de integração preparado em [nucleo-cortex-native](../plans/2026-10-15-nucleo-cortex-native.md), ainda sem execução. Não é um cérebro anatômico nem uma mudança no armazenamento de memória.

## Resultado para Gabriel

Ao entrar no **Núcleo**, a proposta abre a rede de Projects, Agents, fontes, arquivos e registros de memória. O painel real atual, **Runtime local**, continua acessível em uma aba operacional: lista Agents, presença/runtime e atividade recente, com ação para abrir cada Agent. A superfície Memória mantém cadastro de fontes e revisão de registros, com navegação para o mapa.

A visão geral mostra os grupos; selecionar um Project expande sua vizinhança. Selecionar um ponto mostra um inspector com título, tipo, estado, origem e ação para abrir o registro/arquivo existente. Busca, filtros e Voltar reutilizam o shell atual.

Prévia separada solicitada por Gabriel: duas direções, **Grupos por Project** e **Rede central**, com dados e pulsos explicitamente ilustrativos. A prévia não consulta fontes nem altera a aplicação.

Revisão visual posterior: Gabriel considerou a primeira prévia infantil e pediu presença mais sofisticada, citando Ultron. Nova exploração separada: **Córtex** (estrutura neural densa, profundidade e ciano contido) e **Entidade** (face facetada de grafite, luz vermelha e rede ao redor). São alternativas para revisão, sem escolha definitiva ou integração no produto. A geometria decorativa da prévia não representa contagem de dados reais nem altera os limites de nós propostos para produção.

Feedback seguinte: **Entidade rejeitada**. Gabriel gostou da linguagem do Córtex, mas rejeitou sua silhueta de dois volumes verticais. Nova prévia `nucleo-cortex-rede.html`: uma única nuvem neural horizontal e irregular, com filamentos internos, sem divisão bilateral ou prolongamento inferior. Seleção de contexto e pulsos mantidos. Continua sendo proposta ilustrativa, aguardando avaliação visual.

Decisão atual: Gabriel aprovou essa nova silhueta e linguagem visual. Exploração da animação em `nucleo-cortex-ativacao.html`: propagação por caminhos da rede, sinais em trânsito, reação em cadeia, convergência de retorno e dissipação ao repouso. Mesma forma em idle; sequência finita, movimento reduzido e simulação explícita. Importação Graphify e significado/escala dos pontos: [proposta complementar](2026-10-15-graphify-memory-integration-proposal.md).

Pedido posterior explícito: manter o Córtex pulsando suavemente, como algo vivo. A respiração ambiente de luz/volume pode ser contínua enquanto visível, com pausa manual e pausa automática em background/fora de tela/movimento reduzido. Ela é apresentação, não atividade de Agent. As animações operacionais continuam finitas e vinculadas a eventos reais. Prévia `nucleo-cortex-vivo.html` usa composição CSS para essa respiração, sem redesenhar a rede por frame JavaScript.

A referência de interação é o grafo do Obsidian: nós, relações, grupos, filtro e vizinhança local. A espacialização 3D e os grupos por Project são a direção própria da Arcádia. Fonte: https://obsidian.md/pt-BR/help/plugins/graph

## Dados que já possuem relações verificáveis

| Ligação | Origem existente | Significado |
|---|---|---|
| Agent → Project | agents.project_id | Pertence ao Project; não prova execução |
| Project → fonte | project_sources | Fonte explicitamente vinculada |
| Fonte → arquivo | indexed_documents.source_id | Documento observado no índice |
| Memória → arquivo/revisão | memory_evidence | Evidência identificada por revisão/hash/intervalo |
| Memória Project/Agent → dono | memory_entries.project_id/agent_id | Escopo do registro legado |
| Memória corrigida → versão anterior | personal_memories.supersedes_id | Histórico explícito, somente com filtro de versões |
| Memória → conversa/evento | memory_evidence.event_id | Proveniência registrada, sem inventar conversa |

Memórias pessoais sem Project ficam em um grupo Pessoal. Um arquivo compartilhado tem um ID único e pode ligar-se a mais de um Project. O grafo não afirma que um Agent leu um arquivo apenas porque ambos pertencem ao mesmo Project.

Nesta primeira versão, sem relações semânticas presumidas por palavras semelhantes. Uma fase futura pode propor ligações inferidas com origem, confiança e distinção visual próprias. O Graphify serve de referência para essa distinção; não é dependência obrigatória nem executa uma nova varredura nesta proposta.

## Contrato de backend proposto

Adicionar uma projeção limitada, compondo as tabelas atuais:

`knowledge_request { action: 'graph', projectId?, depth: 1|2, nodeLimit }`

Serviço `KnowledgeGraphService` → repository/query helper → SQLite. Nenhum SQL no renderer. Sem migration, banco de grafos ou embeddings na primeira versão.

- IDs com namespace de tipo: project, agent, source, document, personal-memory e legacy-memory.
- Nós contêm título curto, tipo, Project/escopo e estado; não contêm texto completo de arquivos.
- Arestas contêm tipo de relação e referência de origem. Graus e contagens são calculados somente após autorização.
- Meta informa limite, cobertura e truncamento; a tela não sugere que todo o computador já foi indexado.
- Validar UUIDs, depth e limites no backend; ordenação e deduplicação determinísticas.
- Carregamento inicial até 200 nós; teto proposto de 500 nós e 1.000 arestas por resposta. Expansão substitui/refina o recorte em vez de acumular conteúdo sem limite.

## Permissões e estado

Reutilizar PermissionService/AccessService e as mesmas regras de leitura. Exibir metadados administrativos de uma fonte não concede leitura de arquivos. Nós de arquivo/evidência, rótulos, contagens e arestas não podem revelar conteúdo sem workspace.read. Memória pessoal continua USER-only no recorte atual.

Revogação, desativação, arquivamento ou forgetting invalidam a projeção visível. Abrir arquivo revalida a SourceRef e usa o inspector atual; ASK continua exigindo aprovação. Um ponto no grafo não concede context.export. Evidência antiga tem indicação de revisão/histórico; não vira arquivo atual silenciosamente.

## Interação e aparência

- Rede espacial, grupos separados por Project e um grupo Pessoal.
- Rotação/zoom/foco, busca e filtro por tipo/Project; opção de recentralizar.
- Nomes no foco/seleção e inspector, evitando centenas de rótulos sobrepostos.
- Tipos reconhecíveis por forma/ícone e legenda, além de cor; estética dark/glass/cyan existente.
- Vizinhaça selecionada destacada; restantes discretos. Clique abre inspector; ação explícita abre o item.
- Esc fecha o inspector primeiro; Voltar recupera o contexto anterior. Lista acessível oferece as mesmas ações por teclado.
- Estado vazio verdadeiro: orientar a cadastrar fonte ou memória, sem nós fictícios em produção.
- Pulsos operacionais em produção representam eventos verificáveis: consulta iniciada, fonte autorizada consultada, evidência selecionada e conclusão/falha. Não afirmam observar pensamentos internos de um modelo. A respiração visual ambiente solicitada por Gabriel é separada, pausável, sem significado operacional; respeitar movimento reduzido.

## Custo no computador

Reutilizar Three.js/R3F já instalados. Pontos instanciados e linhas simples; evitar modelos de robô e efeitos volumétricos nesta superfície. Layout estável por IDs, com cálculo limitado ao carregamento/alteração de dados. Renderização sob demanda e pausa quando a aba estiver oculta.

A integração no shell deve garantir **um canvas 3D ativo por vez**, para não manter o mundo 3D e o grafo renderizando simultaneamente. Isso é uma mudança de composição a revisar antes da implementação; não exige redesenhar assets ou Rooms.

Nenhum IPC, consulta SQL ou simulação física ilimitada por frame. Medir tempo de consulta/layout, tamanho do payload, RAM, frame time e idle antes de fixar metas. Não prometer 60 FPS sem medir no computador alvo.

## Validação proposta

1. Cada aresta corresponde ao FK/evento/evidência declarado; identidades compartilhadas não duplicam nós.
2. Grant negado/revogado e Project arquivado não vazam nós, rótulos, graus ou contagens.
3. Hash/revisão antiga permanece explicitamente histórica; abrir revalida autorização e fonte.
4. Dados vazios, limites, truncamento, referências obsoletas e falha de consulta têm estados honestos.
5. Navegação por Project, seleção, busca, inspector, Esc, teclado e Voltar funcionam no Tauri.
6. Comparar um recorte pequeno e o teto de 500 nós; conferir consumo em idle e o canvas do mundo pausado.
7. Restart mantém entidades/links; a projeção é reconstruída das tabelas existentes.

## Revisão necessária antes de código

Aprovar este contrato e o comportamento; então elaborar o plano de implementação. Nodus/MCP, modelos, varredura automática do computador, ligações semânticas e um novo banco permanecem fora desta proposta.
