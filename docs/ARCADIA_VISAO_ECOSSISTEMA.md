# Arcádia — Visão de Ecossistema (rascunho para revisão)
> Conferência 03/11/2026: este rascunho contém estados históricos. O código atual do Nodus já tem serviço MCP com consultas READ de projetos, canvas e sessões. A ponte de observação Nodus → Arcádia ainda não foi implementada. A direção mais recente prioriza espelhar trabalhadores reais no mapa; agentes residentes auxiliam consulta e compreensão, sem assumir o trabalho dos projetos.



Data: 2026-10-14. Base: leitura de `ARCADIA_CANONICAL_DOCS_v0.1`, `docs/backend-foundation-design.md`, `review/*/REVIEW_STATUS.md`, `src/`, `src-tauri/` e dos READMEs dos projetos irmãos em `C:\Dev`. É uma proposta, não uma decisão.

---

## 1. O que a Arcádia é hoje (o real, sem enfeite)

| Camada | Estado | Evidência |
| --- | --- | --- |
| **Mundo 3D – Nave** | Muito avançado. Pipeline Blender → GLB → R3F, 5 salas finalizadas, Agents com rig, expressões, propulsão, Git Bot, Maintenance Bot, Drone, Almofadas, circulação. | ~245 `.blend` em `assets/blender`, `src/world/**` |
| **Mundo 3D – Campus** | Graybox do Bloco 01 (cilindros, caixas, árvore primitiva + 1 GLB). Oficialmente **congelado** (`BACKLOG.md`). | `World.tsx` ramo `campus` |
| **Backend local (Rust + SQLite)** | Real. Projects, Agents, Rooms, Skills, Permissions ALLOW/ASK/DENY, Approvals, Memory, Events/Activity, Presence, Personal (Tasks, Notes, Files, Calendar), Google Calendar/Drive/Gmail (metadados), GitHub público, Conversation runtime, model router, read tools. | `src-tauri/src` (~11k linhas), 14 migrations |
| **Execução real** | **Não existe ainda.** Núcleo/Missões são simulados em memória. Nodus não tem servidor MCP (auditoria `agent-embodiment-nodus-v1`), então a ponte está bloqueada. | `src/nucleus/engine.ts`, `review/agent-embodiment-nodus-v1/AUDIT.md` |
| **Ligação com outros projetos** | Só conceitual (docs falam de Sentinela ↔ SWA). Nenhum projeto de `C:\Dev` está registrado ou é observado de verdade. | `ARCADIA_PRODUCT_FLOWS.md` §Cross-project |

**Leitura honesta:** a Arcádia hoje é uma *casa linda com encanamento parcial*. O "lugar" está pronto; o "ecossistema" ainda não. O esforço foi muito desigual: ~645 scripts em `scripts/` (a maioria QA/regressão visual) e ~8 GB de evidência em `review/`, contra um backend que ainda não executa nada nem enxerga os outros projetos.

Isso não é problema — é só a hora de virar a chave do visual pro funcional.

---

## 2. O que a Arcádia deveria ser (definição proposta)

> **A Arcádia é o sistema operacional pessoal de projetos e agentes do Gabriel: o lugar onde tudo que existe em `C:\Dev` aparece, é observado, conversa entre si e pede permissão antes de agir.**

Três papéis, e só três:

1. **Lugar** — o mundo (Nave/Campus) e a UI. Mostra estado. Nunca decide.
2. **Registro** — quem existe (Projects, Agents, Capabilities, Connectors), o que aconteceu (Events, Activity, Memory) e o que pode acontecer (Permissions).
3. **Ponte** — adapters que falam com o computador e com os outros projetos. A Arcádia **não executa trabalho pesado**: ela pede (Nodus, CLI, MCP, Git).

O que a Arcádia **não** é: não é IDE, não é terminal, não é workflow engine (isso é o Nodus), não é o produto de cada projeto.

### O mapa do seu ecossistema real

Olhando `C:\Dev`, os projetos já se agrupam sozinhos — e batem com as salas que você já fez:

| Sala (Nave / Campus) | Papel | Projetos candidatos |
| --- | --- | --- |
| **Command / Salão do Conselho** | Orquestração, execução, modelos | **Arcádia**, **Nodus** (execução), **M.I.R.A** (gateway de modelos/providers) |
| **Lab / Torre de Pesquisa** | Segurança, avaliação, findings | **Sentinela**, **Argo Engine**, **AegisFuzz**, **S.W.A** (mundos para testar agentes via MCP) |
| **Workshop / Forja** | Produtos e código de cliente | SerraClub, EcoScan, CuidarMais, Saude-Agil, RefugioApp, Estoque, OrcTech… |
| **Academy / Campo de Treino** | Estudo e aprendizado | **Lens**, Faculdade, Direito, Direito Vivo |
| **Studio / Ateliê** | Design, arte, assets | assets da própria Arcádia, Dluz, Linktree |
| **Fora do mundo (dispositivo)** | Controle remoto | **Fawkes-Control** (iPhone ↔ PC via WebSocket) |

Repara: `Finding` já é entidade canônica e Sentinela/Argo/AegisFuzz produzem findings. SWA já fala MCP. Lens já tem Companion e memória. As peças conversam naturalmente — falta o contrato.

### Regra do mundo: não é jogo, é o mapa do seu trabalho (decisão do Gabriel, 2026-10-25)

- **Cada sala é um lugar de projeto.** Você coloca um projeto numa sala (ex.: um projeto no Campo de Treino) e ele mora lá (`Room.projectId`).
- **Cada agente mora na sala do seu projeto** (`Agent.roomId`) e **não passeia** pelo mapa. Ele trabalha no pátio/interior da sala; o movimento é só o "trabalhando" dele ali.
- **Um robô por agente que existe.** O mundo desenha exatamente os agentes do Core (no desktop, os do SQLite com corpo habilitado). Criou 3 agentes no Campo de Treino → 3 robôs lá. Nenhum figurante inventado.
- **Robôs de sistema são outra coisa:** Git Bot, Manutenção, Drone e Almofadas são o "serviço" da Arcádia (saúde, repositório, observação), não agentes de projeto. O BMO é o corpo do Companion.
- **Vida decorativa** (vento, fumaça, animais, céu) é ambiente; nunca representa trabalho que não existe.

**Limite atual a resolver:** o Campus tem um prédio por *tipo* de sala (5 lotes). Se você criar duas salas do mesmo tipo (dois projetos de estudo, por exemplo), elas caem no mesmo lote. Próximo passo de design: lotes por sala (o Reino cresce com novos lotes/casas por projeto).

---

## 3. A peça que falta: o Contrato de Projeto

Hoje não existe um jeito padrão de um projeto "entrar" na Arcádia. Proposta: **cada repo ganha um arquivo `.arcadia/project.json`** (pequeno, versionado no próprio repo). A Arcádia lê; o projeto não depende da Arcádia para funcionar.

```jsonc
{
  "schema": "arcadia.project.v1",
  "id": "sentinela",
  "name": "Sentinela",
  "room": "LAB",
  "kind": "security-research",
  "commands": {               // viram Quick Actions (sempre via Permission)
    "validate": "python -B scripts/validate_repository.py",
    "dev": null
  },
  "health": {                 // como saber se está vivo
    "process": "python",       // ou porta, ou URL
    "port": null
  },
  "capabilities": {           // o que ele oferece pros outros
    "mcp": null,              // ex.: "stdio:python -m sentinela.mcp" quando existir
    "provides": ["finding.discover", "conversation.orchestrate"],
    "needs": ["world.synthetic"]   // SWA fornece isso
  },
  "events": ".arcadia/events.jsonl" // opcional: o projeto escreve fatos aqui
}
```

Com isso:

- **Registro** sabe quem existe e em que sala mora.
- **Capability Registry** sabe quem fornece o quê (`provides`) e quem precisa (`needs`) → é assim que "projeto liga com projeto".
- **Eventos** podem vir de um arquivo `.jsonl` (o mais simples possível, qualquer linguagem escreve) ou de MCP/WebSocket depois.
- **MCP vira o protocolo padrão de capabilities.** SWA já fala MCP; Nodus precisa ganhar um servidor MCP mínimo (é o bloqueio apontado na auditoria).

---

### Implementado (2026-10-26)

- **Back-end:** migration `0020_project_manifests.sql` (tabela `project_manifests`) e `src-tauri/src/services/project_manifest.rs`:
  - `discover`: lê a raiz e as subpastas diretas; ignora `node_modules`, `target` e pastas ocultas.
  - `import`: cria o Project na sala do contrato ou relê e atualiza nome e sala.
  - `check_health`: verifica a pasta e a porta ou URL `localhost` declarada, sem rodar nada.
  - `create_manifest`: escreve um contrato inicial; nunca sobrescreve.
- **Comandos (IPC):** `discover_project_manifests`, `import_project_manifest`, `list_project_manifests`, `check_project_health`, `create_project_manifest`.
- **Validação:** `schema` exato; `id` em minúsculas/números/`-`/`_`; `room` entre as 5 salas; `health.url` só localhost; tamanho máximo de 64 KB.
- **Tela:** painel "Projetos do PC" na página Projetos (procurar, importar, criar contrato, ver saúde). Cada etiqueta de sala no mundo mostra o repositório que mora ali e se está vivo (verificação a cada 30 s).
- **Testes:** `src-tauri/tests/project_manifest.rs`, com 4 testes cobrindo os 3 fluxos e a criação de contrato. No app nativo, `src/foundation/manifestFlowRunner.ts` passou nos 3 fluxos.
- Em 2026-10-26, nenhum dos 33 repositórios em `C:\Dev` tinha contrato.

### Implementado (2026-10-26) — comandos do contrato com permissão (passo 1)

- **Back-end:** migration `0021_project_command_runs.sql` e `src-tauri/src/services/project_command.rs`.
  - `request`: cria o pedido como `PENDING_APPROVAL`. Só aceita uma chave que existe em `commands` e só um pedido aberto por comando.
  - `resolve`: aprova ou nega. Na aprovação, relê o contrato e recusa se a linha ou o hash do arquivo mudaram.
  - `ProjectCommandRunner`: confere o contrato de novo antes de rodar e roda na pasta do repositório. Guarda os últimos 64 KB de saída e tem limite de 15 min. **Parar** encerra a árvore de processos inteira.
  - Estados finais: `SUCCEEDED`, `FAILED`, `CANCELLED`, `TIMED_OUT`, `DENIED`. Ao reabrir o app, o que estava rodando vira `INTERRUPTED`.
- **IPC:** `request_project_command`, `resolve_project_command`, `stop_project_command`, `list_project_command_runs`. Cada mudança emite o evento `arcadia://project-command-changed`.
- **Tela:** "Projetos do PC" → **comandos** em cada projeto ligado. A caixa de aprovação mostra o comando exato, a pasta e o limite de tempo. Depois a saída aparece ao vivo, com o botão Parar e o histórico.
- **Testes:** `src-tauri/tests/project_command.rs` (4 testes): aprovado roda e guarda a saída; negado, alterado, desconhecido ou duplicado nunca roda; parar e estouro de tempo; interrompido ao reiniciar. No app nativo, `runCommandFlows` (em `src/foundation/manifestFlowRunner.ts`) passou nos 3 fluxos em 2026-10-26: pedir → aprovar → saída; negar e depois falhar com código 3; comando longo com saída ao vivo, pedido duplicado recusado e Parar.
- **Ponte de bench:** um pedido com `"app": "local.arcadia.desktop"` só é entregue à janela daquele app. Sem isso, outro build aberto no mesmo Vite (o `arcadia-memory-qa`) pegava o pedido.
- Quem pede pode ser você (`requested_by = "USER"`) ou, desde o passo 2, o agente do projeto (o id do agente).

### Implementado (2026-10-26) — agente do projeto (passo 2)

- **Um agente por repositório ligado:** é criado só quando você clica em "dar um agente" na linha do projeto em "Projetos do PC". Ele mora na sala do projeto e ganha um robô. Feito em `ProjectAgentService::ensure`, no arquivo `src-tauri/src/services/project_agent.rs`; o comando IPC é `ensure_project_agent`. Clicar de novo devolve o mesmo agente.
- **Ferramentas novas do agente** (em `ToolRuntime`, passando pelo `PermissionService` e registradas em `tool_executions`):
  - `repo.overview`: contrato, comandos, começo do README, branch do git e a pasta raiz.
  - `repo.list <pasta>` e `repo.read <arquivo>`: só texto, até 12 KB por leitura, arquivos de até 2 MB.
  - `command.runs`: os últimos pedidos e o fim da saída de cada um.
  - `command.request <chave>`: cria o pedido `PENDING_APPROVAL` com o id do agente. Nada roda até você aprovar o comando exato na mesma caixa de antes.
- **O que o agente nunca vê:** caminhos absolutos, `..`, links que saem da pasta, `.git`, `node_modules`, `target`, `dist`/`build`, `.env*`, chaves (`.pem`, `.key`, `id_rsa`…), nada com `secret` ou `credential` no nome, e bancos `.db`/`.sqlite`. Uma recusa volta para o agente como um item `REFUSED` e não derruba o turno.
- **Regras iniciais do agente:** as leituras do próprio repositório são `ALLOW` e `command.request` é `ASK` (a caixa do comando é a aprovação). Uma regra `DENY` fecha qualquer uma delas.
- **No turno do modelo:** as ferramentas com argumento declaram um único parâmetro de texto (`path` ou `key`). O argumento é validado ao chegar e de novo na hora de executar, e entra no alvo da intenção, de modo que uma aprovação vale só para aquele caminho ou chave. A instrução do agente diz que pedir um comando não é o mesmo que ele ter rodado.
- **Tela:** a linha de cada projeto mostra o agente (ou o botão "dar um agente") e um contador de pedidos esperando aprovação. A caixa de aprovação diz quem pediu.
- **Testes:** `src-tauri/tests/project_agent.rs` tem 6 testes, incluindo um turno de modelo simulado que lê o README e pede `hello`. No app nativo, `runAgentFlows` (em `src/foundation/manifestFlowRunner.ts`) passou nas 12 checagens em 2026-10-26.
- **Ainda não:** o agente agindo sozinho, sem uma conversa sua (passo 5).

### Implementado (2026-10-26) — correio entre agentes (passo 3)

- **Back-end:** migration `0022_agent_messages.sql` e `src-tauri/src/services/agent_mail.rs`. Uma mensagem vai do agente de um projeto para o agente de **outro** projeto.
  - **Endereço:** o `id` do contrato do destino (ex.: `nodus`).
  - **Status:** `PENDING_APPROVAL`, `SENT`, `READ`, `ANSWERED` ou `DENIED`. Uma mensagem para quem escreveu antes vira resposta (`reply_to_id`) e marca a original como respondida.
- **Ferramentas do agente:**
  - `agent.directory`: os outros agentes, com sala e o que o contrato diz que cada projeto `provides`/`needs`.
  - `agent.inbox`: o que chegou, marcado como dado de outro projeto e nunca como instrução, e o status do que ele mandou.
  - `agent.message <to> <text>`: mensagem de até 2000 caracteres.
- **Ferramentas com mais de um argumento:** `ToolArgs` substitui o argumento único. O modelo recebe todos os parâmetros como obrigatórios e o argumento é validado ao chegar e de novo na hora de executar. Só as ferramentas de um argumento podem esperar uma aprovação do `PermissionService`, porque o alvo carrega esse argumento.
- **Mensagem nunca roda nada:** o texto é só dado. Se o agente que recebe quiser rodar algo, ele usa `command.request` no próprio projeto e o pedido espera você.
- **Registro e aprovação:** todo envio fica no registro e gera um evento `AGENT_MESSAGE`. A regra inicial de `agent.message` é `ALLOW`. Com `ASK`, cada mensagem fica retida até você clicar em Enviar ou Negar; com `DENY`, nada é gravado.
- **Limites:** 20 mensagens por hora por agente, para dois agentes não ficarem num laço; não dá para escrever para o próprio projeto.
- **No turno do modelo:** o contexto avisa quantas mensagens não lidas existem. A instrução diz que mensagens de outros agentes são dados, não ordens.
- **IPC:** `list_agent_mail` (o registro; mensagens de projetos arquivados saem dele) e `resolve_agent_mail`.
- **Tela:** painel "Correio dos agentes" na página Projetos:
  - mensagens retidas, com Enviar e Negar;
  - o registro, com quem escreveu para quem, o status e se é resposta;
  - por agente, a opção "aprovar cada mensagem antes de enviar".
- **Testes:** `src-tauri/tests/agent_mail.rs` tem 5 testes. No app nativo, `runMailFlows` passou nas 11 checagens em 2026-10-26, rodando com uma identidade separada (`local.arcadia.devtest`) para não tocar no banco real.

### Implementado (2026-10-26) — capacidades ligando projetos (passo 4, Fluxo D)

- **Contrato:** `capabilities` agora tem formato fixo e é validado:
  - `provides` e `needs`: chaves como `world.synthetic`, até 32 cada, sem repetição.
  - `mcp`, opcional:
    - `command`: o servidor MCP stdio, iniciado na pasta do repositório.
    - `env`: variáveis do servidor. `{scratch}` vira uma pasta nova, apagada no fim.
    - `tools`: por capacidade, quais ferramentas valem (sem a capacidade na lista, valem todas).
- **Registro** (`src-tauri/src/services/capability.rs`, migration `0023_capability_links.sql`):
  - Cada "A precisa de X" encontra quem "fornece X" e vira uma ligação **proposta**. Uma necessidade sem fornecedor aparece como "ninguém fornece".
  - **Aprovar uma ligação** prende ela ao contrato do fornecedor (pelo hash). Se o fornecedor serve por MCP, a Arcádia inicia o servidor uma vez para listar as ferramentas, sem chamar nenhuma. Se o servidor não sobe, nada é gravado.
  - Se o contrato do fornecedor mudar e for relido, a ligação fica **desatualizada** até nova aprovação.
- **Cliente MCP** (`src-tauri/src/services/mcp_client.rs`): fala JSON-RPC por linha (`initialize`, `tools/list`, `tools/call`). Linhas que não são JSON-RPC são ignoradas. Ao terminar, encerra a árvore de processos e apaga a pasta temporária. Os limites de tempo são 25 s para subir o servidor e 60 s por chamada.
- **Ferramentas do agente:**
  - `capability.links`: o que o projeto precisa e fornece, o status de cada ligação e as ferramentas MCP.
  - `capability.call <capability> <tool> <input>`: pede uma chamada. `input` é um objeto JSON. A chamada fica `PENDING_APPROVAL`.
  - `capability.calls`: as últimas chamadas, com o resultado.
- **Cada chamada espera você.** A caixa mostra a ferramenta exata, a entrada e o comando que vai subir na pasta do fornecedor. Aprovada, a Arcádia confere que o contrato no disco ainda é o aprovado, sobe o servidor, chama só aquela ferramenta e encerra. Cada agente tem no máximo 3 chamadas abertas, e uma regra `DENY` bloqueia o agente.
- **Contratos reais:**
  - **S.W.A** fornece `world.synthetic` pelo servidor `swa-mail`. O comando gera o mundo Vale Verde numa pasta temporária e inicia `swa.mail_server`; o código do S.W.A não mudou.
  - **Sentinela** precisa de `world.synthetic` e fornece `finding.discover` e `conversation.orchestrate` (o exemplo desta doc).
- **Tela:** o painel "Ligações entre projetos", na página Projetos, mostra:
  - as ligações, com Aprovar, Recusar e Desfazer;
  - as ferramentas de cada ligação;
  - as chamadas aguardando você;
  - as chamadas recentes, com o resultado.
- **Testes:** `src-tauri/tests/capabilities.rs` tem 6 testes, com um servidor MCP de teste (`tests/fixtures/mcp_echo.py`) que anota cada vez que é iniciado. No app nativo, `runCapabilityFlows` passou nas 12 checagens em 2026-10-26 com os repositórios reais: o agente do Sentinela chamou `list_inbox` no MCP do S.W.A e recebeu a caixa de e-mail do Vale Verde. Nenhum processo nem pasta temporária ficou para trás.
- **Ainda não:** o agente "andando" do Lab até a sala do fornecedor no mundo (o visual do Fluxo D) e o Nodus com servidor MCP (Fluxo E).

## 4. Fluxos completos propostos (os que faltam)

Todos seguem a regra canônica `INTENT → VALIDATE → PERMISSION → ACTION → EVENT → STATE → VISUAL`.

### Fluxo A — Descoberta de projetos (a Arcádia "enxerga" o PC)

```mermaid
flowchart LR
  A[Scan C:\\Dev] --> B{tem .arcadia/project.json?}
  B -- sim --> C[Registra / atualiza Project]
  B -- não --> D[Detecta git / package.json / Cargo / pyproject]
  D --> E[Sugestão: 'Registrar SerraClub na Forja?']
  E -- usuário aceita --> F[Gera manifest mínimo] --> C
  C --> G[PROJECT_CREATED → sala recebe placa / agente]
```

Nada é registrado sem confirmação. Remover da Arcádia nunca apaga o repo (já é canônico).

### Fluxo B — Saúde viva (Drone + Maintenance Bot de verdade)

A cada N segundos (barato, sem IA): processo/porta do `health` + `git status` de cada Project.

- Processo rodando → Project ACTIVE, luz da sala acesa.
- Repo sujo → `GIT_DIRTY` → **Git Bot visita a sala** (o bot já existe visualmente; falta o evento real) → View Diff / Commit / Commit+Push (Push = ASK).
- Falhou o `validate` → `RUNTIME_ERROR` → Maintenance Bot + Notification.

É o fluxo que mais rápido dá "vida real" ao 3D que você já construiu.

### Fluxo C — Ativação de projeto ("hoje vamos usar o Sentinela")

Já está nos docs canônicos. Com o manifest fica concreto:

Companion/Núcleo → acha Project → mostra status, últimos commits, último trabalho, findings abertos, conversas do Claude Code daquele repo → ações: **Abrir no VS Code**, **Rodar validate**, **Nova Missão**, **Retomar**.

### Fluxo D — Cross-project (Sentinela precisa do SWA)

```mermaid
sequenceDiagram
  participant S as Sentinela (Lab)
  participant A as Arcádia Core
  participant P as Permission
  participant W as SWA (MCP)
  S->>A: Task precisa de "world.synthetic"
  A->>A: Capability Registry → SWA fornece
  A->>P: check(agent, world.synthetic, scope)
  P-->>A: ASK → Approval Card (PC ou iPhone)
  A->>W: MCP call com context package
  W-->>A: resultado + artifacts
  A-->>S: Result / Findings
  A->>A: EVENT → agente anda do Lab até a sala do SWA e volta (visual)
```

O agente "andando" entre salas é a tradução visual de uma chamada entre projetos. Esse é o momento mágico da Arcádia.

### Fluxo E — Handoff pro Nodus (execução pesada)

Arcádia envia `objective + context refs + project ref + capability + permission boundary` → Nodus devolve `run id, state, steps, approvals, artifacts`. A Arcádia só acompanha e projeta Presence.

**Pré-requisito:** Nodus expor um servidor MCP (ou WebSocket local) mínimo com 4 ferramentas: `work.start`, `work.status`, `work.cancel`, `work.result`. Isso é trabalho **no Nodus**, não na Arcádia. Como o Nodus é gigante, o contrato precisa ser fino e versionado — nunca importar código do Nodus.

### Fluxo F — Manhã (o lado "pessoal")

Ao abrir (ou às 8h): Calendar de hoje + e-mails importantes + Tasks + saúde dos projetos + findings novos + uso do Claude/Codex → **um card no Núcleo**. Tudo isso já tem backend parcial (Personal V2 + Google). É juntar.

### Fluxo G — Conversas do Claude Code por projeto

O Claude Code guarda sessões em `~/.claude/projects/<caminho-do-repo>/*.jsonl` (ex.: `C--Dev-Arcaica`). O nome da pasta já é o caminho do repo → dá pra **indexar automaticamente as conversas por Project** (Conversation Index, modo `LOCAL_HISTORY`), sem API nenhuma. Idem para uso/tokens: medido de verdade, nunca inventado (regra canônica de Usage).

### Fluxo H — Aprovações no celular

Fawkes-Control já faz iPhone ↔ PC por WebSocket com pareamento por PIN. Um card ASK da Arcádia pode aparecer no telefone: **Allow once / Deny**. Isso transforma a Arcádia num sistema que você supervisiona de longe.

---

## 5. Funções "com o computador" (ideias, ordenadas por custo/benefício)

| # | Função | Custo | Por quê |
| --- | --- | --- | --- |
| 1 | Scanner de `C:\Dev` + manifest | baixo | Destrava todo o resto |
| 2 | Git status de todos os repos → Git Bot | baixo | Adapter já está no plano (Bloco J); bot já existe |
| 3 | Quick Actions: abrir no VS Code, abrir terminal na pasta, abrir no Explorer | baixo | Utilidade diária imediata |
| 4 | Conversas do Claude Code por projeto + uso real | médio | Dado local, zero API |
| 5 | Saúde de processo/porta | médio | Salas "acendem" quando o projeto está rodando |
| 6 | Bandeja do Windows + atalho global pro Companion | médio | Arcádia sempre à mão sem abrir o 3D |
| 7 | Notificações com app fechado | médio | Já está no backlog V3 |
| 8 | Drone = telemetria da máquina (CPU/GPU/RAM/disco) | baixo | Dá função ao Drone |
| 9 | MCP client genérico (SWA primeiro) | médio | Primeiro cross-project real |
| 10 | Nodus MCP mínimo | alto (no Nodus) | Execução real |

---

## 6. Parte 2 — Campus: 3D ou 2D?

### Situação

- Nave: dezenas de passes, centenas de versões Blender, QA pesado. É o carro-chefe e já está bonita.
- Campus: graybox congelado. As fichas de produção (`05_CAMPUS_PRODUCTION`) são **ilustrações isométricas** — Salão do Conselho, Torre de Pesquisa, Forja, Campo de Treino, Ateliê, Árvore do Núcleo.
- Regra canônica: Nave e Campus são **a mesma verdade com representações diferentes**.

### As três opções

| | A. Campus 3D completo | B. Campus 2.5D isométrico (recomendado) | C. Campus 3D low-poly estilizado |
| --- | --- | --- | --- |
| Visual | Igual às fichas, em tempo real | Igual às fichas (elas já são isométricas) | Diferente das fichas, mais "jogo" |
| Custo | Refazer todo o pipeline da Nave para 6 prédios + árvore + vegetação. Mesma escala de esforço da Nave. | Imagens de fundo pré-renderizadas (Blender com câmera ortográfica, ou ilustração) + agentes como sprites + áreas clicáveis. | Médio: kit modular simples, toon shading |
| GPU | Pesado como a Nave | Quase zero | Leve |
| Manutenção | Toda sala nova = 2× trabalho 3D | Sala nova = 1 render | 1,5× |
| Novidade | Mais do mesmo | Identidade clara e diferente | Média |

### Recomendação: **Campus 2.5D isométrico**, com um propósito próprio

1. **Dá sentido ao Campus.** Hoje Campus é só uma "skin". Proposta: **Nave = modo imersivo** (foco, trabalho, noite, PC potente); **Campus = modo leve / sempre ligado** (segundo monitor, notebook na bateria, e até o celular via Fawkes-Control). Mesma verdade, outro uso.
2. **Prova a arquitetura.** A regra "o 3D nunca é fonte da verdade" só é provada de verdade quando existe um **segundo renderizador** lendo o mesmo World State. Um Campus 2D feito sem tocar no Core é o melhor teste disso.
3. **Reaproveita o que existe.** O Agent canônico em GLB pode ser renderizado no Blender em sprites (8 direções × 9 estados de Presence). Mesmo personagem, zero modelagem nova.
4. **Custa uma fração.** E não compete com o tempo do funcional.

Como montar (técnico, curto):

- Uma camada por prédio (PNG/WebP com transparência) + chão + árvore, renderizados de uma câmera isométrica fixa. Dia/tarde/noite = 3 renders ou overlay de cor.
- Agentes = sprites posicionados por coordenadas isométricas, andando em caminhos pré-definidos entre prédios (o mesmo `circulation` da Nave, projetado em 2D).
- Clique = polígonos de hit por prédio → mesmo `actions.focusRoom(room.id)` de hoje.
- Tecnologia: DOM/CSS ou um `<canvas>` simples (PixiJS só se precisar de muitas partículas). Sem R3F.

### Se você quiser muito o 3D

Vá na opção C (low-poly estilizado), **não** na A. Mas só depois dos Fluxos A–C da seção 4 estarem rodando. Não repita no Campus o ciclo de polimento infinito da Nave.

### Atualização (2026-10-14): variante "Stardew Valley" — recomendada

O Gabriel sugeriu fazer o Campus em 2D no estilo Stardew Valley. É a variante 2D mais forte e passa a ser a recomendação:

- **Contraste real com a Nave.** Nave = futurista, noite, imersiva, 3D. Campus = vila aconchegante, dia, pixel art. Duas personalidades, uma verdade só.
- **Não dobra os bugs de 3D.** Iluminação, sombra, reflexo e z-fighting continuam existindo só na Nave.
- **Cresce em tiles.** Cada Project vira uma casa/prédio num lote do mapa; os slots do Spatial Manager viram lotes. Projeto novo = construir no lote livre.
- **As mecânicas de Stardew têm tradução direta** (sempre só como projeção de estado, nunca fonte da verdade):
  - Caixa de correio → Notifications. Carteiro → Git Bot entregando "cartas" (diffs).
  - Plantação crescendo → progresso de Goals/Missions. Planta murcha → Task BLOCKED.
  - Quadro de avisos da praça → Calendar / Tasks do dia.
  - Estações e dia/tarde/noite → `WORLD_TIME_PHASE_CHANGED`.
  - Robôs-agentes em pixel com os 9 estados de Presence (andar, pensar, trabalhar, dormir = OFFLINE…).
- **Vista 3/4 top-down** em tiles de 16×16, paleta limitada fixa, sprites de 4 direções.

Tecnologia sugerida: **PixiJS** só como renderizador (o mapa lê o mesmo store/World State). Evitar engine de jogo com loop e estado próprios (ex.: Phaser), para não puxar lógica pro renderizador.

Maior risco: **produção e consistência da pixel art.** Por isso, antes de decidir de vez, um protótipo de 1–2 dias: uma tela com a Árvore do Núcleo, 2 prédios, caminhos e 1 robô com 3 estados (IDLE, WORKING, BLOCKED) andando entre eles.

---

## 7. Ordem sugerida

1. **Versionar a Arcádia com Git.** Hoje `C:\Dev\Arcaica` não tem `.git`; os docs dizem que isso depende de decisão sua. Recomendação forte: decidir já. É o maior risco do projeto hoje.
2. **Nave: lista fechada de correções** (ex.: sombra/iluminação piscando), em vez de passes de polimento abertos. Cada item com começo e fim.
3. **Bloco "Ecossistema 1":** manifest + scanner + git status + Git Bot real + Quick Actions (Fluxos A, B, C).
4. **Bloco "Ponte 1":** MCP client + SWA como primeiro cross-project (Fluxo D).
5. **No Nodus:** servidor MCP mínimo (Fluxo E).
6. **Campus estilo Stardew (2D pixel art)** em paralelo, começando pelo protótipo de 1–2 dias.
7. Manhã, conversas do Claude Code, celular (Fluxos F, G, H).

### Uma nota sobre processo

Cada passe hoje gera auditoria, baseline SHA256, ledger, regressões e gates de revisão. Isso faz sentido para coisas perigosas (permissões, migrations, execução). Para visual e UI de um app pessoal, dá pra ser bem mais leve — o ganho de velocidade vai para os fluxos.
