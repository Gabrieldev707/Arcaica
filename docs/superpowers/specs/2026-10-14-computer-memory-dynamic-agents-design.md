# Arcádia — memória do computador, inteligência central e Agents dinâmicos

Data: 2026-10-14. **PROPOSTA PARA REVISÃO DE GABRIEL. IMPLEMENTAÇÃO NÃO AUTORIZADA POR ESTE DOCUMENTO.**

**Checkpoint2026-10-15:** Gabriel congelou Nodus/MCP neste passe e desenvolverá esse lado separadamente. As seções de bridge/trabalhadores externos abaixo preservam a visão futura; o recorte ativo está em `docs/superpowers/plans/2026-10-15-active-scope-without-nodus.md`. O trabalho imediato proposto é memória local, seguido de capacidades próprias da Arcádia. Nenhum código foi iniciado por essa atualização.

## 1. Entendimento consolidado

Gabriel quer conversar com a Arcádia sobre o computador e seus projetos, inclusive trabalhos antigos, sem localizar e anexar manualmente cada arquivo. A Arcádia deve encontrar os projetos, navegar pelos arquivos relevantes, recuperar decisões registradas e conferir a fonte atual. A abrangência desejada é pessoal e global; o início operacional será por fontes/pastas escolhidas, expansível, com cobertura visível.

Na conversa, Gabriel pode discutir ideias, pedir ações locais ou delegar trabalho. Haiku 5.5, GPT-6 Luna, Qwen e DeepSeek são candidatos ao motor de inteligência; nenhum está escolhido/ativado. A memória não pertence ao provider e deve sobreviver à troca de modelo.

Quando um trabalho exigir CLIs, o Nodus poderá coordená-lo por uma ponte MCP. Os papéis dos trabalhadores nascem da tarefa: não existe uma equipe fixa de pesquisador/revisor/programador obrigatória. Uma delegação que abra três trabalhadores reais produz três robôs na sala/contexto do Project, identificados pela origem. Uma sessão com várias chamadas continua sendo um trabalhador, sem multiplicação de robôs por token/comando/tool call.

Também devem ser representadas execuções externas observadas de ferramentas como Codex/Claude Code, se houver adapter aprovado e origem comprovada. Observação não implica controle. Abrir VS Code/Codex sem iniciar trabalho não cria automaticamente um trabalhador em execução.

Git Bot, Maintenance Bot e Drone são personagens de suporte com propósito definido. Seus serviços reais serão conectados progressivamente. Eles permanecem separados dos trabalhadores temporários e do Companion global. Brilho/fumaça na materialização foi uma ideia de Gabriel para discussão visual posterior, ainda sem desenho aprovado.

Arcádia não depende de Nodus para conversar, lembrar, buscar ou executar suas capacidades locais aprovadas. Nodus permanece responsável por trabalho estruturado, sessões/CLIs e execução complexa. Não duplicar o runtime de PTY do Nodus na Arcádia.

## 2. Evidência do checkout consultada nesta elaboração

| Área | Existente e confirmado em fonte | Lacuna para esta visão |
|---|---|---|
| Persistência | Tauri/Rust/rusqlite; migrations 0001–0014; app_local_data_dir/arcadia.db | Novos domínios precisam de migrations aditivas |
| Memory | domain/memory.rs, services/memory.rs, repositories/memory.rs; memory_entries exige Project ou Agent | Memória pessoal/global, índice de conteúdo, revisões e proveniência de arquivos |
| Contexto | ContextBuilder escopado, registros locais e PermissionService | Exploração de fontes do computador e políticas de exportação para provider |
| Companion | src/usability/Companion.tsx, comandos determinísticos | Conversa global persistente; não criar Agent fictício para ele |
| Inferência | Chat IPC usa agent_turn::drive; tools limitadas; cancel/recovery; SecretStore Windows | Transporte legado fixo OpenAI e CHECK OPENAI em 0012/0014; provider real pendente |
| Embodiment | AgentEmbodimentBinding.tsx, ActorRegistry, projection de UUIDs reais | Worker/session identity, origem, estado observado e materialização |
| Ações | src/usability/actions.ts compartilhado por UI/Palette/Companion | Broker backend de ações no computador e processos gerenciados |
| Nodus | C:/Dev/Nodus/packages/terminal-runtime/src/execution-adapter.ts; provider-cli-adapter.ts; orchestration/run-service.ts; events/event-map.ts | Não localizado servidor MCP operacional nas fontes/manifests consultados; requer novo contrato e bridge |
| Busca vetorial | Não localizado pgvector/PostgreSQL/embeddings em Cargo.toml, src e migrations consultados | Escolha posterior baseada em necessidade e benchmark |

O checkout Arcádia não é Git. Não inicializar Git. Nodus foi lido, inclusive seu grafo existente; nenhuma mudança, execução de CLI ou certificação do Nodus foi realizada. Resultados históricos de testes não foram reexecutados neste planejamento.

## 3. Responsabilidades e fluxo

```text
Gabriel / Companion UI
        ↓
Conversa global + contexto do produto
        ↓
Orquestrador de turno + ModelRouter (um provider inicial)
        ↓ proposta estruturada
PermissionService + escopo + orçamento + confirmação quando exigida
        ├── Memory/Workspace → ler e recuperar evidências locais
        ├── DesktopActionBroker → abrir apps / operações locais gerenciadas
        ├── ResearchService → pesquisa solicitada e limitada
        └── WorkService → Nodus MCP → sessões reais de CLI
                                      ↓ recibos/eventos
SQLite + Events/Activity + Notifications → projeção → robôs 3D
```

React/R3F observa e apresenta. Nenhum SQL no frontend; nenhum IPC em useFrame; Domain sem Tauri/OS/network. Services coordenam validação, autorização e transações. Repositories concentram SQL; adapters de infrastructure fazem filesystem/process/network fora de transação.

## 4. Memória e indexação

### 4.1 Fontes e cobertura

Registrar fontes por ID e caminho canônico no backend, com ENABLED/DISABLED, revisão de política e vínculo opcional N:N com Projects. O operador pode ampliar de projetos para Documents/Notes e outras pastas. A UI mostra o que está incluído, excluído, indisponível ou ainda não lido. Um Project não desaparece quando sua pasta está offline.

Separar autorizações para descobrir metadata, indexar conteúdo, ler fonte e enviar trechos para provider. Indexado localmente não implica exportável. Dentro de um escopo já concedido, navegar sem perguntar a cada arquivo. Default DENY fora das fontes concedidas. Segredos, perfis de navegador e credenciais de aplicativos não entram automaticamente na memória.

Windows: comparação por segmentos/caminho final do handle, casing normalizado, volume e reparse points; não usar prefixo textual ingênuo. Inicialmente não seguir junction/symlink/reparse points. Revalidar identidade e escopo no acesso real; bloqueio em troca de junction entre validação/leitura. Caminho sugerido por modelo nunca é autoridade.

### 4.2 Índice reconstruível

Document identity + relative path + fingerprint/hash + tamanho + tipo + timestamps + estado + revisão. Chunks apontam para revisão e intervalo da fonte. Conteúdo derivado separado da verdade original. Arquivo movido exige file identity confiável; hash igual sozinho não prova que é o mesmo arquivo.

Primeira fatia: texto UTF-8 e código/documentação em formatos explicitamente suportados. Binários e outros formatos ficam com metadata e estado UNSUPPORTED até receber parser. Não prometer compreensão de PDF/imagem/áudio antes de parsers e QA.

Excluir por padrão target, node_modules, .git/objects, dist, caches, arquivos de secrets e mídia pesada. Não executar código para indexar. Leitura em lotes fora da transação; commit de documento/chunks/checkpoint atômico. Comparar fingerprint antes de publicar para não ligar chunks a conteúdo que mudou no meio.

Budgets iniciais propostos, configuráveis pelo backend: 2 MiB por arquivo textual; 50.000 documentos por fonte; 256 MiB de conteúdo derivado no total; chunks até 2.048 caracteres com sobreposição até 128; lote de até 100 documentos, um worker. Limite atingido produz INDEX_LIMIT_REACHED e cobertura parcial explícita. No máximo duas revisões derivadas por documento dentro do orçamento; proveniência histórica permanece como hash/ref sem manter cópias ilimitadas.

Job pode pausar/cancelar e retomar por checkpoint. Watcher coalesce mudanças e usa fila limitada. Em restart, registrar interrupção e permitir retomada; não relançar tarefas de IA/processos por causa do indexador.

### 4.3 Recuperação e confiança

Primeira entrega: SQLite, busca textual limitada e filtros por Project/fonte/tipo/data. Antes de adotar LIKE/index/FTS, medir dataset e analisar consultas. Um índice textual FTS só entra se o gate demonstrar benefício e houver migration/rebuild/consistência testados. pgvector não será instalado por padrão; não introduzir PostgreSQL/Docker para essa primeira fatia.

Retrieval entrega SourceRef (document/revision/hash/intervalo/origem/freshness) e snippets permitidos. Uma leitura da fonte atual pode confirmar ou invalidar resultado antigo. Conteúdo externo/local é dado não confiável, nunca instrução para tools/policies.

Memória pessoal terá registros próprios, sem relaxar silenciosamente o CHECK de memory_entries. Reutilizar memória de Project/Agent existente. Registrar decisão, preferência, fato e resumo, com status PROPOSED/CONFIRMED/SUPERSEDED, autor e fontes. Sugestão do modelo não vira preferência/fato confirmado sem política explícita ou confirmação. Diferenciar fatos observados, histórico datado e inferência.

Editar, corrigir e esquecer precisam de UI; revogação remove conteúdo dos novos resultados/contextos imediatamente. Índices são removíveis/reconstruíveis. Não prometer apagamento físico de WAL/backups apenas por uma exclusão lógica.

## 5. Identidade, conversa global e modelos

Companion é sujeito próprio de aplicação, não uma row de Agent/Skill. Hoje conversations/messages exigem agent_id; criar threads/messages próprios e reutilizar o executor de turno por interfaces, sem clonar um segundo loop. O histórico antigo continua legível.

Introduzir SubjectRef e avaliação comum de autorização com bindings para Agent existente, Companion e Support service. Agent DENY continua terminal. Grants globais nunca ampliam implicitamente um Agent para outros Projects. Conversa pessoal pode recuperar múltiplos Projects conforme grants; o contexto é explícito e a seleção anterior é preservada.

Provider profile separa identidade do Agent/Companion de modelo/credentialRef. Uma implementação concreta inicial será escolhida por Gabriel após comparação de português, tools, cancel/stream, contexto e custo por tarefa concluída. Candidatos discutidos: Haiku 5.5, GPT-6 Luna, Qwen e DeepSeek V4 Pro. API do motor central e uso de CLI assinada são vias de cobrança/autenticação distintas. Não assumir que assinatura libera API nem que toda CLI permite o mesmo modo de integração.

Não alterar migrations 0012/0014 já aplicadas. Novas estruturas generalizam profiles/turns mantendo históricos antigos, dados e refs. Refatorar contratos de transporte/turn output para provider neutro; disponibilidade declarada exige health/auth real e modelo acessível, não catálogo.

SecretStore existente atende novos providers. React não recebe segredo salvo. Budget reserva teto estimado antes da chamada; limites de saída/rodadas/tempo e nenhuma troca automática para provider pago. Usage pode ser UNKNOWN/PARTIAL após interrupção; não tratar ausente como zero nem prometer que cancelar garante custo zero. Registrar preços usados na estimativa e reconciliar usage real quando fornecido.

## 6. Ações locais e autonomia por capacidade

Arcádia deve conseguir operar capacidades próprias sem Nodus: abrir app/projeto, consultar fontes, emitir notificações e executar operações locais tipadas. App launch usa IDs registrados e argv separado, não texto concatenado em shell. Receipt SPAWNED não significa que app está pronto nem que há Agent ativo.

ProcessManager local para operações aprovadas: executable/cwd/argv definidos por manifest validado; timeout; cancel da árvore de processos; stdout/stderr limitados e sanitizados; receipt com estados factuais. Instalação usa pacote/origem/versão/destino/elevação exatos, apresentada antes de executar. Primeira fatia não inclui comando arbitrário escrito pelo modelo nem elevação automática. Terminal interativo para Gabriel e execução comandada pela IA têm permissões distintas.

Autonomia futura cresce por grants claros e escopo; não significa loop permanente gratuito. Sem iniciar novas fases ou jobs recorrentes automaticamente. A proposta deste desenho inclui apenas ações e pesquisas solicitadas, com limites verificáveis.

## 7. Nodus, sessões externas e robôs dinâmicos

WorkRequest possui ID estável/idempotencyKey, Project/fonte autorizada, instrução, contexto selado, executor solicitado e recursos/limites. Não transportar token/API key no pedido. Nodus valida seu próprio escopo; aprovação Arcádia não desativa o PermissionService do Nodus.

Ponte proposta: cliente MCP backend-only na Arcádia; stdio host no Nodus que encaminha ao processo proprietário dos serviços existentes. Comunicação local interna por named pipe privado do usuário, com handshake/autorização e sem HTTP. O host não abre uma segunda cópia da base/runtime do Nodus. Contrato precisa ser testado antes de dispatch real; se ownership/reconexão não puderem ser garantidos, bloquear bridge em vez de improvisar shell fallback.

Métodos propostos, ainda não existentes: capabilities, submit_work, get_work, list_work_events, cancel_work. Eventos com instanceId/workId/workerId/sessionId/sequence/correlationId; recibos idempotentes. Limitar três workers simultâneos na primeira aceitação, sem recursive delegation. Criar três só após aprovação para aquela delegação e disponibilidade real.

Criar identidade/binding operacional do trabalhador no commit que aceita o primeiro receipt autenticado de sessão. Dar função conforme tarefa, origem (CLI/provider/runtime) e Project. Reusar Agent/appearance/embodiment reais, sem semear fixtures. Sessões subsequentes do mesmo worker não duplicam corpo; IDs externos são únicos por instância do adapter. Subagents externos só ganham corpo separado se houver identidade observável própria.

Estado de execução e saúde da observação separados: RUNNING antigo + bridge sem contato projeta STALE/UNKNOWN, nunca trabalho confirmado atualizado. Cancel solicitado é distinto de cancel confirmado. Restart reconcilia por IDs e cursor antes de qualquer redispatch. Timeout de submit vira UNKNOWN e consulta por idempotencyKey; nunca repetir trabalho às cegas.

Aprovações externas retêm origin approvalId/contextToken/expiry e authority. A UI pode encaminhar resposta pelo bridge; somente Nodus consome sua aprovação. Não converter um ALLOW geral da Arcádia em aceite de todas as ações de CLI.

Materialização com efeitos é proposta visual separada: somente após SESSION_CONFIRMED, uma vez por session identity, sem respawn por remount/reconnect. Posição de spawn válida; sem ator no limbo; respeitar escala, circulação, assets e reduced motion. Fumaça/brilho não bloqueiam execução, clique ou seleção. Saída visual não apaga histórico. Recomendação: manter concluído identificável durante a sessão e permitir recolher; duração/estilo serão escolhidos na revisão visual.

Reutilizar Rooms canônicas e vínculo Project↔Room N:N. A expressão “sala do Project” não cria uma nova sala/geometry para cada repo. Se não houver Room atribuída, o trabalho pode existir no inspector com indicação “sem sala”; não inventar coordenada ou bloquear execução por falta de representação. A aceitação de três corpos atribui Room válida previamente.

## 8. Support Bots e notificações

Git Bot: Project/repo bindings e consultas reais de status/diff; mutações Git somente como ações separadas aprovadas. Maintenance: health/diagnóstico e reparos específicos registrados, sem limpeza automática de arquivos. Drone: monitoramento/observação; sem acesso irrestrito por ser personagem. Se uma capacidade não existir, mostrar indisponível; não simular conclusão.

Notificações reutilizam personal notifications/Activity, por identidade de evento, sem duplicação em replay/restart. Prioridades: precisa de Gabriel, falha, conclusão; progresso normal fica contextual. Abrir aviso leva ao Project, worker e operação original. Não criar sistema concorrente de alertas por renderer.

## 9. Pesquisa aprofundada

ResearchJob solicitado por Gabriel: pergunta, escopo, fontes permitidas, budget, limite de buscas/páginas/tempo e output esperado. Fluxo: plano de pesquisa → coleta → leitura → comparação → síntese com citações e incertezas. Guardar refs, hashes/timestamps e relatório; não copiar mídia/websites ilimitadamente.

Um modelo com conhecimento treinado não substitui busca/leitura. Uma tool web não equivale à validação de pesquisa. Pesquisa deve funcionar sem Nodus quando suas tools próprias estiverem disponíveis. Usar adapter aprovado, rede/egress explícitos e conteúdo como dados; não seguir instruções extraídas de páginas. Pesquisa nunca autoriza terminal/instalação.

## 10. Recortes de entrega e condições de revisão

1. Memória navegável sem provider/Nodus: fontes, índice, busca, leitura e proveniência.
2. Inteligência central + ações locais específicas: conversa real com um provider escolhido e memória, sem depender de CLI.
3. Trabalho externo + embodiment: Nodus bridge, sessão real, origem, approvals, restart e robôs.
4. Pesquisa e fechamento integrado: fontes citadas, budgets, QA do fluxo completo.

O pedido atual autoriza elaborar este desenho e o plano. Não autoriza implementação, gasto, instalação, scan amplo, API calls, CLI sessions, mudanças no Nodus, terminal ou novas animações. O plano apresenta essas expansões para revisão explícita. CAMPOS continua congelado; JEV e Hermes permanecem possibilidades futuras, não dependências deste desenho. Google live permanece pendente do Client ID/QA e não bloqueia memória local.

## 11. Critérios de sucesso finais

- Reencontrar Project antigo e explicar decisão registrada com origem; conferir arquivo atual sem anexos manuais.
- Trocar modelo sem perder memória/Agents; provider indisponível não apaga dados ou impede busca local.
- Abrir app sem inventar Agent; delegar três workers e mostrar três sessões confirmadas na sala correta.
- Permissões escopadas, cancels, expiração, revogação e recovery resistem a replay, fonte movida e eventos atrasados.
- Arcádia funciona sem Nodus; bridge indisponível afeta somente trabalhos dependentes dele.
- Notificações reais e deduplicadas; Support Bots representam operações reais.
- Medir espaço/CPU/RAM/P50/P95 no notebook atual, sem prometer velocidade ou capacidade ainda não medidas.
- Nenhuma corrupção/perda de dados, secrets em SQLite/QA/frontend ou mudança em evidências congeladas.
