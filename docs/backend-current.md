# Back-end atual do Arcádia

Estado conferido em 29/10/2026. O aplicativo desktop usa Rust/Tauri e SQLite local; a interface web isolada usa demonstrações. O desenho de fundação de 11/10 é histórico.

## Caminho de uma operação

`React → arcadiaApi → comando IPC Tauri → service → repositories/SQLite`

- **Interface:** apresenta DTOs e pede ações explícitas. A cena 3D projeta o estado; não consulta o banco por frame.
- **IPC (`src-tauri/src/ipc`):** valida argumentos e traduz erros para a interface.
- **Services (`src-tauri/src/services`):** aplicam regras, permissões e transações; coordenam indexação e execução.
- **Domain (`src-tauri/src/domain`):** define entidades e contratos de dados.
- **Repositories (`src-tauri/src/repositories`):** concentram consultas e persistência. Há SQL legado em services; a separação deve avançar por fluxo, com testes.
- **Infraestrutura/runtime:** arquivos locais, Credential Manager, HTTP, processos e workers. `Db::run_service` usa `spawn_blocking`; operações de banco não rodam na thread da interface.

## O que significa conectar um Project

| Parte | O que representa | O que não concede automaticamente |
|---|---|---|
| Project | Contexto lógico persistente com Rooms e Agents | Acesso a uma pasta |
| Pasta/fonte (`WorkspaceSource`) | Raiz cadastrada, associável a Projects, com escopo de acesso | Leitura por qualquer Agent ou exportação para IA |
| Índice | Texto derivado das fontes autorizadas, com cobertura e exclusões | Cobertura integral de todos os formatos |
| Contrato (`.arcadia/project.json`) | Comandos e capacidades declarados, registrados no Project | Execução ou aprovação permanente |
| Pedido de comando (`CommandRun`) | Pedido com linha e hash do contrato fixados para aprovação | Terminal livre fornecido pela interface/modelo |

Importar um contrato e conectar arquivos são ações distintas. Em **Projects → selecionar Project → Conectar ou gerenciar pasta**, o caminho do contrato pode vir preenchido; a conexão só é gravada após consentimento explícito. Arquivos conectados alimentam busca e Córtex. Comandos seguem o pedido e a aprovação existentes, com revalidação antes de iniciar.

## Diagnóstico de conexão

`get_project_connection({projectId})` retorna, numa transação de leitura:

- estado do Project, pastas cadastradas e quantas têm leitura autorizada;
- cobertura de indexação disponível ao usuário local;
- contrato não cadastrado, cadastrado ou inválido, comandos declarados e última observação de saúde;
- contagem integral de pedidos aguardando aprovação e comandos aprovados/em execução, sem depender da paginação do histórico.

Implementação: `domain/project_connection.rs`, `repositories/project_connection.rs`, `services/project_connection.rs` e `ipc/project_connection.rs`. A interface consome esse contrato em `ProjectConnectionPanel.tsx`.

O diagnóstico lê fatos salvos. Não visita o repositório, não testa portas, não inicia indexação/comandos e não concede permissões. Saúde tem data da última observação; contrato cadastrado não significa arquivo atual validado nem serviço em execução. Project pausado continua identificável, com execução bloqueada; arquivado não oferece ações de conexão.

## Desvinculação por Project

`monitoring_request` com `detachProjectSource` exige usuário local, Project editável, vínculo existente e versões esperadas da fonte. Uma transação remove somente a associação e as regras/autorizações pendentes daquele escopo. Referências antigas daquele Project deixam de servir; outros Projects mantêm índice, permissões e operações autorizadas.

A fonte continua cadastrada globalmente, mesmo sem vínculos. Arquivos, índice e consentimento global não são apagados. **Revogar fonte** continua sendo uma ação global distinta. Reconectar o Project não restaura permissões específicas de Agents removidas na desvinculação.

## Saúde sem bloquear o banco

`ProjectHealthService` captura contratos sob acesso breve ao SQLite, executa sondagens de pasta/porta/HTTP fora do mutex e salva resultados por comparação de versão. Até quatro workers fazem sondagens simultâneas. Reimportação, arquivamento ou uma observação mais recente impedem gravação obsoleta.

Uma única rodada fica em andamento por aplicativo; pedidos simultâneos podem receber a última observação salva. Consulte a data apresentada. O controle permanece ativo mesmo se o chamador cancelar durante a sondagem ou persistência. O cliente HTTP inicializa o provedor TLS antes de construir o cliente.

## Execução no Project selecionado

`get_project_execution` retorna contrato, fila aberta e histórico fechado paginado de 20 itens por cursor estável. Listas não carregam saída nem linha de comando. `get_project_command_run` entrega detalhes somente quando a execução pertence ao Project solicitado.

A tela reúne pedido → revisão da linha/cwd → aprovação ou recusa → execução → saída/resultado. Há parada explícita, identificação de quem pediu, horários e código de saída. Contrato alterado exige negar o pedido antigo e pedir novamente; Project pausado bloqueia novas execuções. Após reinício, execuções interrompidas não reiniciam automaticamente e pedidos pendentes continuam exigindo aprovação. A saída exibida mantém o limite existente de 64 KiB.

A troca de Project remove os painéis anteriores e invalida leituras atrasadas. Fila aberta e histórico são separados; paginação não oculta aprovações pendentes.

## Validação em três vertentes

- Funcionalidade: pasta compartilhada A/B, índice/busca, aprovação/recusa, resultado, saída e paginação.
- Permissões e isolamento: desvinculação local, versão obsoleta, referências antigas, aprovação cancelada, detalhe de outro Project e pausa.
- Falhas e recuperação: sondagem lenta sem bloquear IPC, cancelamento, rollback, pânico, contrato alterado, parada e reinício sem execução automática.

Testes Rust: `project_detach`, `project_health`, `project_execution`, `project_manifest` e `project_command`. O ciclo nativo `python scripts/run-project-loop-qa.py` usa banco, perfil WebView e fixtures exclusivos e reabre o aplicativo. Veja as instruções no README.

## Próximos passos de back-end

1. Medir e consolidar eventos de progresso/erro para reduzir polling.
2. Ampliar testes prolongados e com grande volume de índice, Projects e Agents.
3. Continuar extraindo SQL/validação dos módulos maiores por fluxo, sem reescrever o runtime inteiro.
4. Validar tarefas completas com contas reais, incluindo expiração/revogação e armazenamento de credenciais do sistema.

## Rodada 4/5: organização e integração (29/10)

O fluxo de comandos agora tem DTOs em `domain/project_execution`, SQL em `repositories/project_command`, regras/transações em `services/project_command`, processos/saída em `services/project_command_runner` e IPC em `ipc/project_commands`. Os nomes de comandos e os DTOs usados pela interface foram preservados. O IPC de conexões/OAuth saiu de `ipc/commands` para `ipc/connections`. A persistência de saúde fica em `repositories/project_health`; a orquestração continua no service.

A migração 24 adiciona índices parciais distintos para fila aberta e histórico. O cursor usa comparação de `(created_at,id)` para acessar páginas profundas por índice. Contagens filtram estados abertos antes de agregar. Eventos de comandos incluem `projectId`; os painéis ignoram eventos de outros Projects. A captura de saúde lê os hashes em lote.

A saída continua limitada a 65.536 bytes mesmo após substituir bytes UTF-8 inválidos. A sondagem HTTP local desativa proxies e redirecionamentos. Não há alteração nos parâmetros gráficos do Campus/Nave.

### Parâmetros revisados

| Fluxo | Limite/garantia | Verificação |
|---|---|---|
| Desvincular | UUIDs, versão esperada e transação por associação | A/B, rollback, referências e aprovações antigas |
| Saúde | 4 workers, 1 rodada, HTTP 1.500 ms, TCP 350 ms por tentativa | Banco livre com I/O retido; cancelamento, reimportação e falhas |
| Execução | 20 comandos por contrato; histórico de 20; fila de até 100 explícita | Paginação profunda, isolamento, pausa e contrato alterado |
| Processo | Timeout de 5 a 86.400 s; padrão 900 s; saída 65.536 bytes | Parada/timeout, árvore de processos e bytes inválidos |
| SQL | Fila/histórico em índices separados | 50 mil resultados, 30 amostras e EXPLAIN QUERY PLAN |

São limites de configuração/implementação; o teste de escala não garante ausência de gargalos sob toda carga. Os acessos de arquivo usados para revalidar comandos ainda são serializados com a autorização final para evitar corrida com pausa/revogação. Discos/pastas lentos exigem medição específica.

### Credenciais e revogação

O refresh Google e o OAuth capturam a versão da conexão antes de sair para HTTP. Antes de gravar token, estado ou cache, verificam essa versão. Desconectar ou reconectar invalida respostas antigas. Atualizações/autenticação simultâneas usam o mesmo coordenador no IPC. Erros atrasados também não reativam uma conexão desconectada.

A camada HTTP classifica 400/401 como autenticação necessária, 429 como limitação e 5xx como indisponibilidade; limita e valida a resposta. Testes locais de transporte exercitam expiração/revogação, corpo inválido/excessivo e redirecionamento. Um teste de refresh retido confirma que desconectar impede restaurar credenciais/cache.

Validação real disponível sem contas: GitHub público → cliente Rust/IPC → cache SQLite → reabertura → desativação local; APIs Google rejeitam token sintético inválido. Isso não comprova um login OAuth bem-sucedido nem uso de uma conta Google/IA. Essas contas ainda não foram conectadas.

### Banco local

O perfil normal usa `%LOCALAPPDATA%/local.arcadia.desktop/arcadia.db`, criado pelo mesmo `Db::open` do aplicativo. SQLite usa WAL, chaves estrangeiras e migrações verificadas por checksum. Os seeds são estruturas básicas: não criam Projects, Agents ou contas fictícias. Credenciais ficam no Credential Manager, sem fallback em SQLite.

`examples/init_local_db` permite inicializar um arquivo novo e recusa sobrescrever um existente. Uma versão antiga do executável pode rejeitar o schema 24; use o executável compilado com as migrações atuais. O QA continua em bancos exclusivos.

## Atualizações por eventos e QA por fluxos (02/11)

`ProjectConnectionPanel` escuta mudanças de workspace, progresso do índice, Project, comando e saúde. A fila `projectRefresh.mjs` agrupa notificações simultâneas, permite uma leitura IPC por vez e mantém uma atualização após a leitura em curso. Desmontagem descarta trabalho pendente e impede aplicar respostas ao painel antigo. Erros não bloqueiam tentativas futuras.

Os dois painéis reconhecem `projectId` nos avisos de comandos e `entityId` nos avisos `project-changed`. Avisos do marcador compartilhado `workspace-monitor` continuam globais. A filtragem controla atualização da interface; a autorização permanece no back-end. Polling visível e atualização manual seguem disponíveis como recuperação.

`npm run qa:flows` executa a matriz descrita em `docs/qa-flow-agent.md`, com gateways por fluxo e contagens distintas para testes Rust e suítes JS. O teste nativo adicional verifica eventos estrangeiros, atualização por progresso do índice e aviso do Project selecionado, além de percorrer UI → IPC → SQLite/arquivos → UI e reabertura. QA local não comprova login em contas reais, FPS ou instalador.

O editor do Project utiliza a largura disponível do painel; formulários de criação mantêm sua largura própria. O ciclo nativo mede a largura real do editor, evitando a regressão de 420 px que fragmentava caminhos e comandos.
