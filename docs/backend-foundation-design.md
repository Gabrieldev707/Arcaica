> **Documento histórico de 11/10/2026.** O back-end foi implementado depois desta especificação. Para o estado atual e o fluxo de conexão de Projects, consulte [Back-end atual](backend-current.md). As descrições de código ausente abaixo registram aquela data.

# Arcádia — Backend Foundation V1: especificação para revisão

**Estado:** aprovado com ajustes obrigatórios em 11 de outubro de 2026. **Implementação:** não iniciada. Este documento registra a auditoria e o desenho aprovado; nomes de tabelas e comandos abaixo ainda não descrevem código existente.

## 1. Objetivo e fronteira

O primeiro marco é persistir Projects, Agents, perfil/aparência, associação a Rooms, Skills, permissões, Memory, Presence, Events e Activity em SQLite local; expor o domínio por IPC Tauri; e provar que uma edição feita na Baia sobrevive ao fechamento e à reabertura do aplicativo. Agents são identidades duráveis. O mundo e o 3D apenas projetam fatos do backend. Nodus permanece opcional. Nenhum provider, MCP, terminal livre, autonomia em loop, cloud sync ou ação externa entra neste marco.

O prompt recebido impõe esta sequência: **auditoria → especificação → revisão de Gabriel → plano detalhado → revisão do plano → implementação**. Assim, nenhum código, migration, dependência, seed ou banco foi criado neste passo.

## 2. Auditoria do estado real

| Área | Encontrado | Implicação |
| --- | --- | --- |
| Shell desktop | `src-tauri/src/lib.rs` apenas inicia `tauri::Builder`; `main.rs` chama `run()` | Não há `setup`, `manage`, `invoke_handler`, comandos, Runtime ou EventBus em Rust. |
| Dependências | `src-tauri/Cargo.toml` contém somente `tauri`/`tauri-build` v2; `package.json` tem React 19, R3F/Three e CLI Tauri | Não há SQLite, migrations, `@tauri-apps/api`, testes Rust definidos nem servidor local de backend. |
| Segurança Tauri | `src-tauri/capabilities/default.json` permite apenas `core:default`; CSP em `tauri.conf.json` | Nenhuma capacidade de arquivo/SQL foi concedida à webview. Comandos próprios exigirão revisão de superfície IPC, sem liberar SQL ao frontend. |
| Estado central | `src/core/store.ts` inicializa `structuredClone(fixtures)` e usa `useSyncExternalStore`; `projectPresence` projeta alterações | Store atual é a costura mais estreita para leitura/reconciliação do backend. Hoje o core recomeça dos fixtures a cada abertura. |
| Dados de demonstração | `src/core/fixtures.ts`: 5 Projects, 5 Rooms, 8 Agents, IDs `project-0`/`agent-0`, capabilities, missões etc. | Dados sintéticos não devem virar automaticamente banco de produção nem receber UUID silenciosamente. |
| Baia | `src/agents/AgentShowcase.tsx` lista `core.agents`; `src/agents/appearance.ts` guarda nome visual, shell, accent, LED, face, acessório e variante em `localStorage` | “Aplicar aparência” confirma gravação local do navegador, não grava o Agent operacional. Presets “GitHub Bot”/“Drone” são variações visuais, não novos Agents. |
| Simulação operacional | `src/nucleus/engine.ts`, `src/rooms/controller.ts` e adapters locais fazem permissões, Presence, eventos, atividades/notificações e execução simulados em memória | Seus contratos e cenários de QA devem permanecer identificados como simulação até migração; não se pode apresentá-los como decisões reais de PermissionService. |
| Projeção visual | `src/rooms/presence.ts` mapeia Presence em cor/movimento; `App.tsx`, `RoomExperience.tsx` e mundo leem `core` | Preservar o fluxo store → projeção → UI/R3F. Nunca invocar IPC por frame ou escrever SQL a partir de ator visual. |
| Persistência restante | `src/core/store.ts` e `src/foundation/presentation.ts` usam `localStorage` para preferências visuais | Preferências de UI podem continuar locais; Project, Agent, permission e Memory pertencem ao backend. |
| Versionamento | `C:\Dev\Arcaica` não contém `.git` e `git status` falha nesta pasta | O requisito “versionada” depende de estabelecer/identificar o repositório antes da implementação. Não criar commits artificiais nem assumir histórico existente. |

O documento canônico `ARCADIA_CANONICAL_DOCS_v0.1/ARCADIA_ARCHITECTURE.md` já separa Core, Runtime e apresentação e define Nodus como opcional. `ARCADIA_DATA_MODEL.md` contém entidades conceituais, mas os tipos TypeScript atuais incorporam relações e estados da demonstração. O prompt atual detalha a fundação backend e refina esses contratos; divergências são explicitadas abaixo.

## 3. Arquitetura proposta

```text
React / R3F (somente apresentação)
    ↓
Arcadia store + projeções / arcadiaApi (DTO tipado)
    ↓ invoke / eventos observáveis
Tauri commands (validação de entrada, AppErrorDto)
    ↓
Application services (transação e invariantes)
    ↓
Domínio puro (Project, Agent, Presence, Permission, Event)
    ↓
Repositories / SQLite       RuntimeManager local
    ↓
app_local_data_dir/arcadia.db
```

Escolha proposta: **`rusqlite`** com SQLite embutido e conexão usada fora da thread de UI. Ela mantém SQL explícito, transações curtas e poucas camadas para um único processo desktop. Um executor de DB dedicado ou `spawn_blocking` com acesso serializado mantém comandos responsivos; `Connection` não deve ser compartilhada como `Sync`. A versão exata será fixada no plano/lockfile após revisão. Não adicionar servidor HTTP ou plugin SQL acessível ao JavaScript.

O banco ficará em `app.path().app_local_data_dir()/arcadia.db` (identificador `local.arcadia.desktop`), fora da árvore fonte. O caminho efetivo será registrado apenas em diagnóstico local seguro e testado no Windows. `foreign_keys=ON` em **cada** conexão, `journal_mode=WAL`, `busy_timeout` limitado e **`synchronous=FULL` inicialmente**. Uma eventual troca para `NORMAL` exige benchmark real e nova revisão. O bootstrap falha visivelmente se diretório, DB, checksum ou migration falhar; produção não recua silenciosamente aos fixtures.

## 4. Modelo relacional V1 proposto

IDs públicos são UUID como `TEXT`; datas são UTC ISO 8601; `CHECK` cobre enums estáveis; `created_at` e `updated_at` ficam em tabelas mutáveis. Chaves estrangeiras reais, índices por FK/filtros frequentes e `ON DELETE RESTRICT` protegem histórico. JSON fica limitado a configuração flexível e payloads sanitizados. Nenhum segredo entra no DB.

| Tabela(s) | Chaves e relações principais | Semântica V1 |
| --- | --- | --- |
| `projects` | `id`, `slug UNIQUE`, `name`, `description`, `status`, `default_room_id?`, datas | `ACTIVE/PAUSED/ARCHIVED`; nome pode repetir; archive por `archived_at`. `default_room_id` precisa pertencer a `project_rooms`. |
| `rooms`, `project_rooms` | `rooms.key UNIQUE`; associação `(project_id, room_id)` | Seed idempotente apenas das 5 Rooms canônicas. Room é lugar funcional, Project é contexto; relação explícita permite Rooms compartilhadas. Topologia não editável neste marco. |
| `agents` | `id`, `project_id?`, `home_room_id?`, `name`, `role?`, `description?`, `status`, `runtime_state`, datas | Um Project opcional no V1, Room persistente atribuída opcional. Ao atribuir home Room e Project, exigir associação em `project_rooms` ou criá-la na mesma transação por comando explícito. `currentRoom` é efêmero do Runtime/Projection e movimento visual não grava Room. `ENABLED/DISABLED/ARCHIVED`; runtime `STOPPED/READY/RUNNING/WAITING/ERROR`. |
| `agent_profiles`, `agent_appearances`, `accessories`, `agent_accessories` | `agent_id` 1:1 para perfil e aparência; catálogo e N:N para acessórios | Perfil guarda instruções/estilo, aparência guarda shell/accent/LED/finish/face/variante; acessórios são referências de catálogo. Não derivar papel operacional de variante visual. |
| `skills`, `agent_skills`, `skill_packages`, `skill_package_items` | `skills.key UNIQUE`; relação `(agent_id,skill_id)` com enabled/priority/config limitada | Seed só de Skills nativas reais, se houver; catálogo vazio é válido. Pacotes são metadados opcionais, sem marketplace. |
| `capabilities`, `connectors`, `connector_capabilities`, `agent_connectors` | `capabilities.key UNIQUE`, risco, provider, permissão necessária; connector possui `secret_ref?` | Registry de operações declaradas. Connector pode permanecer `DISCONNECTED`; nenhuma conexão externa será ativada por seed. `secret_ref` não contém valor secreto. |
| `permission_rules`, `approval_requests` | Regra por subject `AGENT/PROJECT`, capability e escopo canônico; request por Agent + capability + contexto | `ALLOW/ASK/DENY`, com unicidade de regra por sujeito/capability/escopo. Aprovação sanitizada e com status/expiração; nunca persistir payload bruto de ferramenta. |
| `agent_presence` | `agent_id` PK, state, reason?, source, updated_at | Projeção persistida separada do estado operacional. Agent criado parado = `OFFLINE`. |
| `memory_entries` | `project_id?`, `agent_id?`, kind, content, source, created_by?, source_event_id?, confidence?, archived_at | Pelo menos um escopo (Project ou Agent); proveniência obrigatória; create/list/filter/archive, sem busca vetorial ou injeção automática em prompt. |
| `conversations`, `messages` | Conversation com Project/Agent opcionais, archive; Message com `conversation_id`, role, content | Conteúdo conversacional; sem trace grande de tools em Message. |
| `artifacts`, `findings` | Project/Agent/Conversation ou missão conforme origem; path/URI e metadata limitada | Proveniência explícita; paths validados quando forem usados, sem acesso irrestrito a arquivo. |
| `goals`, `missions`, `tasks` | Goal → Mission → Task, FK para Project e Agent opcional | Estrutura e status persistentes; nenhum DAG ou orquestrador profundo. Alinhar status canônicos antes do SQL final. |
| `events`, `activities`, `usage_records` | IDs, Project/Agent opcionais, timestamps; eventos com type/payload sanitizado; activity com severidade/read_at | State tables são fonte da verdade; Event não é Activity nem log de debug. Usage só aceita dado realmente medido, nunca custo inventado. |
| `_schema_migrations` | version PK, name, checksum, applied_at | Falha fechada em checksum divergente ou versão desconhecida. |

Project arquivado continua referenciado por Agents, memória e histórico. Archive de Agent/Project não apaga filhos nem eventos; listagens padrão omitem arquivados e filtros podem recuperá-los. Antes de arquivar Project, RuntimeService exige que seus Agents não estejam executando. Ao reiniciar após encerramento inesperado, `RUNNING/WAITING/READY` não são retomados cegamente: normalizar para `STOPPED`, Presence `OFFLINE` e registrar uma Activity de interrupção por sessão afetada.

**Divergência a revisar:** docs canônicos antigos têm Project `DEGRADED/OFFLINE` e Mission/Task com estados mais amplos; o novo prompt propõe Project `ACTIVE/PAUSED/ARCHIVED`. A proposta usa status do novo prompt no domínio persistente e reserva `DEGRADED/OFFLINE` para saúde de connector/runtime/projeção. Os fixtures não serão importados automaticamente. `room.projectId` da UI vira uma projeção de contexto, não coluna dona do Project.

## 5. Migrations e bootstrap propostos

Diretório `src-tauri/migrations/`, com scripts `0001_core.sql` (Rooms antes de Projects, associação, Agents, perfil, aparência, Presence), `0002_capabilities_permissions.sql` (Skills, catálogo, connectors, regras, AgentIntents antes de approvals) e `0003_history_memory.sql` (Events, Activity, Memory, Conversations, Messages, Artifacts, Findings, Goals/Missions/Tasks, Usage). Cada versão deixa todas as FKs resolvidas e é verificável isoladamente. Não há migrations criadas ainda.

O migrator embute o conteúdo SQL no binário, confere checksum antes de avançar, aplica cada versão em transação e registra versão/checksum junto à mudança. Seed de Rooms é idempotente e não altera dados do usuário. Ordem do boot: resolver app data → abrir DB → configurar/verificar PRAGMAs → migrations → seed → recovery → construir services/event bus → expor `READY` e snapshot inicial. Backup antes de futura migration arriscada; nunca editar DB manualmente para “corrigir” uma migration. Testes usam DBs temporários independentes; nenhum teste toca DB pessoal.

## 6. Repositories, services e transações

Repositories propostos: `ProjectRepository`, `RoomRepository`, `AgentRepository`, `SkillRepository`, `PermissionRepository`, `MemoryRepository`, `ConversationRepository`, `ActivityRepository`, com consultas de Event/Usage conforme necessidade. SQL fica só na infraestrutura. Services: `ProjectService`, `AgentService`, `PermissionService`, `MemoryService`, `RuntimeService`, `ActivityService`. Comandos recebem services via estado Tauri; não fazem SQL.

`create_agent` insere Agent, profile, appearance e Presence e grava Event + Activity **na mesma transação**. `save_agent` atualiza perfil/aparência/acessórios de modo atômico e devolve revisão/`updated_at`. Tauri event sai **depois do commit**, com ID do Event persistido; se a entrega em memória falhar, novo bootstrap/refresh reconcilia pelo DB. O bus in-process distribui apenas eventos relevantes; sem event sourcing completo nem outbox nesta fase.

Permissões: avaliação central `check_permission(agent, capability, scope)` usa regra explícita do Agent → regra do Project → política padrão interna do PermissionService, inicialmente `DENY`. Rows de Agent têm `source=USER`; rows de Project têm `source=PROJECT`; não há row `DEFAULT` sem sujeito global. **Agent DENY explícito encerra a decisão**; Project/default nunca o convertem em ALLOW. A primeira regra aplicável define ALLOW/ASK/DENY. `ASK` cria `approval_request` sanitizado, vinculado a `operation_id` e `context_token`, além de Agent, capability, escopo e expiração. Sem aprovação válida, a operação não executa; aprovação antiga não autoriza operação/contexto diferente. No V1 sem executor externo, a aprovação não dispara efeito externo. Mudança de regra e decisão geram audit Event + Activity adequados. A UI não pode atualizar regra por mutação otimista sem confirmação.

RuntimeManager mantém runtimes efêmeros por Agent ID. `start_agent` valida Agent habilitado e Project ativo, marca `READY/IDLE`; `stop_agent` cancela trabalho local antes de `STOPPED/OFFLINE`. `execute_basic_intent` será contrato com resultado local limitado ou `NOT_AVAILABLE`, sujeito a PermissionService; não habilita LLM, terminal, Git write ou connector. Erros/cancelamento tornam estado e Presence consistentes. `ModelProvider`, `WorkExecutor` e `SecretStore` podem ser interfaces pequenas apenas quando um caso real as consumir; nenhum provider ou cofre falso será cadastrado. Quando secrets forem necessários, implementação usará storage protegido do SO, SQLite guardará apenas referência opaca, e testes verificarão redaction.

## 7. IPC e contrato frontend propostos

Um módulo `src/backend/arcadiaApi.ts` centralizará `invoke` e assinaturas de eventos; requests/responses usam camelCase e timestamps UTC. Erro serializado `{code, message, requestId?}` com códigos estáveis (`NOT_FOUND`, `VALIDATION`, `CONFLICT`, `PERMISSION_DENIED`, `DATABASE`, `RUNTIME`, `INTERNAL`), sem SQL/segredos no texto exibido. Payloads têm limites de tamanho e validação Rust.

| Grupo | Comandos previstos para V1 |
| --- | --- |
| Boot/leitura | `backend_health`, `get_bootstrap`, `list_projects`, `get_project`, `list_rooms`, `list_agents`, `get_agent` |
| Project/Agent | `create_project`, `update_project`, `archive_project`, `create_agent`, `update_agent`, `archive_agent`, `set_agent_home_room`, `save_agent_profile`, `save_agent_appearance`, `save_agent` |
| Skills/permissions | `list_skills`, `list_agent_skills`, `set_agent_skill`, `get_permission_rules`, `set_permission_rule`, `check_permission`, `list_approval_requests`, `resolve_approval_request` |
| Memory/history | `list_memory`, `create_memory`, `archive_memory`, `list_activities`, `list_events` |
| Runtime/Presence | `start_agent`, `stop_agent`, `get_runtime_state`; **sem** `set_agent_presence` genérico na IPC de produção |

`get_bootstrap` devolve Projects, Rooms, Agent summaries e Activity resumida em uma chamada; detalhe, Memory e histórico são consultas sob demanda com paginação. Eventos Tauri pequenos: `arcadia://project-changed`, `arcadia://agent-changed`, `arcadia://presence-changed`, `arcadia://activity-created`, cada um com IDs/revision; após evento, store busca ou reconcilia dados canônicos. Presence só muda por RuntimeService, Permission/System state ou outra autoridade operacional de backend; override manual só pode existir isolado em DEV/QA. O frontend tem `BOOTING/READY/ERROR`, sem world operacional falso em erro de DB. `arcadiaApi` distingue build web de desenvolvimento, com mock **explicitamente identificado**; em produção Tauri, falha do backend é erro visível, nunca substituição silenciosa por fixture.

## 8. Migração dos mocks e Baia

| Fonte atual | Destino proposto | Transição |
| --- | --- | --- |
| `src/core/fixtures.ts` Projects/Agents/Rooms | `get_bootstrap` + repositories | Fixtures ficam apenas em QA/dev explícito. Dados reais iniciam vazios, exceto Rooms canônicas. |
| `src/core/store.ts` e `src/rooms/presence.ts` | Snapshot reconciliado de DTOs + projeção visual existente | Manter `useSyncExternalStore` e mapa de Presence; evento backend ou sucesso de comando atualiza store sem sair/entrar da Room. |
| `src/agents/appearance.ts` | Draft local + `save_agent_profile`/`save_agent_appearance` | Editar cores/LED/face/accessory é preview. “Aplicar” aguarda commit, mostra erro ou sucesso real e recarrega o detalhe persistido. |
| `src/agents/AgentShowcase.tsx` | `list_agents`, `get_agent`, Skills, permissões e Memory | A lista inclui todo Agent real; seleção troca draft de forma determinística. Support Bots continuam em roster separado. |
| `src/nucleus/engine.ts` e `src/rooms/controller.ts` | `PermissionService`/`RuntimeService` quando o fluxo for migrado | Manter cenários simulados rotulados; não deixar o simulador autorizar uma capability real. |
| `src/core/store.ts` e `src/foundation/presentation.ts` settings | Preferências de apresentação locais | Tema, câmera e opções visuais podem continuar em `localStorage`; dados de domínio não. |

Importação de `arcadia.agent-appearance.v1` exige decisão explícita: a chave atual usa IDs de fixture (`agent-0` etc.), que não correspondem aos UUIDs reais. Proposta: **não importar automaticamente**; apresentar edição inicial com defaults canônicos e preservar a chave antiga até haver mapeamento aprovado. Isso evita aplicar aparência de um Agent fictício a outro real. Presets GitHub Bot/Drone continuam apenas preview, sem promover Support Characters a Agents operacionais.

## 9. Riscos, testes e evidências exigidos na implementação posterior

| Risco | Prova/gate planejado |
| --- | --- |
| DB errado, migration parcial, FK inativa | DB temporário vazio → migration/seed → reabertura; checksum inválido falha; `PRAGMA foreign_keys` e FK negativa; rollback de transação composta. |
| Save cosmético, stale list ou perda no restart | Tauri real: criar Project/Agent, editar Baia, Skill, Permission, Memory, fechar/reabrir; mesmos UUIDs/valores e Agent visível sem navegação de ida e volta. |
| Permissão decorativa ou aprovação velha | Casos Agent > Project > default; DENY, ASK, expiry e escopo alterado; nenhuma capability sensível chega ao executor antes de ALLOW válido. |
| Runtime ressuscitado ou Activity duplicada | Restart de RUNNING/WAITING normaliza; cancelamento e shutdown; uma Activity por fato útil; Event após commit, com ordem verificável. |
| Segredos em payload/log | Teste de redaction antes de ativar qualquer SecretStore/connector; inspecionar Event/Activity/error DTO. |
| Regressão visual/performance | Hash/diff pré/pós das áreas protegidas (`src/world/characterLife`, Command e Lab), testes frontend existentes, medidas de boot/DB/list/detail/save e fluxo visual. Não modificar esses subsistemas sem falha de integração causada por este backend. |
| Ausência de versionamento | Procurar checkout Git real e reutilizá-lo sem alterar trabalho existente. Se não existir, não inicializar Git: SHA256 + change ledger serão baseline até decisão humana. |

Evidências futuras em `review/backend-foundation-v1/`: arquitetura, schema, migrations, permissions, events, ipc, QA, diferenças, performance, logs sanitizados, screenshots e vídeo contínuo de fechar/reabrir. Esses artefatos **não existem ainda**. A suíte será offline/local; não fará chamada paga. Testes de Rust, repository, migration, IPC/frontend e restart serão relatados separadamente, sem alegar PASS com base só em contagem total.

## 10. Revisão aprovada e próximo gate

Gabriel aprovou `project_rooms` N:N, Project `ACTIVE/PAUSED/ARCHIVED`, banco vazio de Projects/Agents, seed apenas de definições canônicas, ausência de importação automática da chave antiga de aparência, `rusqlite` e `app_local_data_dir()/arcadia.db` com `foreign_keys=ON`, WAL e `synchronous=FULL`. Também exigiu `home_room_id` distinto de `currentRoom` efêmero, autoridade de Presence somente no backend, invariantes de PermissionService testados e baseline SHA256/change ledger se não houver Git.

O próximo artefato é o plano detalhado de implementação, incluindo SQL, arquivos, comandos e gates por bloco. A implementação só começa após revisão e aprovação desse plano.

### Referências técnicas para as escolhas propostas

- [Tauri 2: commands e estado gerenciado](https://v2.tauri.app/develop/calling-rust/)
- [Tauri PathResolver: `app_local_data_dir`](https://docs.rs/tauri/latest/tauri/path/struct.PathResolver.html)
- [rusqlite: flags e uso de conexão](https://docs.rs/rusqlite/latest/rusqlite/struct.OpenFlags.html)
- [SQLite: foreign keys por conexão](https://www.sqlite.org/foreignkeys.html)
- [SQLite: WAL e `synchronous`](https://www.sqlite.org/pragma.html)
