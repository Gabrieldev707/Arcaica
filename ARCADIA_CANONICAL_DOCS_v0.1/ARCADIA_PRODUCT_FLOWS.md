# ARCADIA — PRODUCT FLOWS v0.1

## Regra global
```text
INTENT → VALIDATE → PERMISSION → ACTION → EVENT → STATE UPDATE → VISUAL UPDATE → RESULT / ERROR
```

## Boot
```text
Launch → Tauri → Arcadia Core → SQLite → Registries → World Layout → Connector Health → Execution Reconciliation → Presence → Usage → World State → Home
```
Falha de MCP/API não impede o aplicativo de abrir.

## Onboarding
```text
Welcome → Nome → Visual → Qualidade → primeiro Project opcional → GitHub opcional → Nodus opcional → primeiro Agent opcional → primeira Room → Finish
```
Onboarding incompleto é retomado.

## Home
Contém Panorama 3D, Rooms, Agents, NPCs, Núcleo, Agents Online, Notifications, Goals e Active Missions.

Room: click→Focus→camera aproxima→drawer; Enter Room→Room Mode; ESC/Back→Panorama.

## Project
### Criar
```text
Projects → + Project → Name → Local/GitHub/External/Empty → Validate → Detect Git → Detect Connectors → Discover Capabilities → Room? → Agents? → Review → Create
```
Sucesso: PROJECT_CREATED→Registry→Persistence→UI.
Path inválido: corrigir/retry.
GitHub offline: Project continua com connector offline.

### Abrir
Project Detail: Overview, Goals, Missions, Agents, Rooms, Capabilities, Connections, Git, Usage, Activity, Settings.

### Editar
Name, icon, metadata, default Goal, Rooms, Agents, Connectors. Repository/path exige validação, dependency check e confirmação.

### Arquivar
Check active work. Se houver execução: Pause / Finish first / Cancel. Se livre: ARCHIVED, escondido do mundo ativo, histórico preservado. Restore retorna ACTIVE.

### Delete
Remove apenas a referência da Arcadia. Não apaga repo/files/serviço externo.

## Room
### Criar
```text
Rooms → + Room → Template → Name → Project optional → Agents optional → Customization → Spatial Manager → Slot → Preview → Create
```
Se setor cheio: ativa/cria próximo Sector.

### Mover
Room Settings→Move→valid slots→preview→confirm→ROOM_MOVED.

### Remover
Verifica Agents/Missions/Project. Agents são movidos ou ficam Unassigned. Project permanece.

## Agent
### Criar
```text
Agents → + Agent → Identity → Project → Role → Type → Provider/Runtime → Capabilities → Permissions → Room → Appearance → Create
```
AGENT_CREATED→Registry→Room population→robot appears.

### Customizar
Identity, Appearance, Behavior, Capabilities, Permissions. Preview 3D ao vivo.

### Presence
OFFLINE→IDLE→THINKING→WORKING→WAITING→SUCCESS→IDLE. Desvios: BLOCKED, ALERT, EXHAUSTED.

## Goal
Criar no Núcleo ou Project: Title, Description, Projects, Deadline optional, Progress strategy.
Progress: By Tasks, By Missions, Weighted, Manual.
Completed Goal permanece no histórico.

## Mission
### Criar manualmente
```text
Missions/Project → New Mission → Objective → Goal optional → Projects → Agents → Capabilities → Context → Tasks → Execution Provider → Permissions → Review → Create
```
Estado inicial: DRAFT.

### Criar pelo Núcleo
Core Chat→Intent→Projects→Capabilities→Agents→Context→Mission Plan→Preview→Start/Edit/Cancel. Nada inicia escondido.

### Editar
DRAFT: tudo.
READY: quase tudo, plano recalculado.
ACTIVE: pode adicionar future Task, Agent, Context, priority, note, Goal link. Mudança estrutural exige Pause and edit / Apply later / Cancel.

### Pause/Resume
ACTIVE→PAUSE_REQUEST→executor response→PAUSED. Resume revalida connectors/agents/permissions/context. Falha vira RESUME_BLOCKED.

### Complete
Required Tasks done→READY_TO_COMPLETE→summary→confirm→COMPLETED. Vai para History.

Completed pode View/Search/Tag/Add note/Archive/Follow-up/Retry/Duplicate. Não reescreve resultados.

## Task
Criar: Objective, Assignee, Capability, Context, Priority, Dependencies.
Start: READY→permission→provider→STARTING→WORKING.
Complete: executor result→validate output/artifact→DONE.
Fail: FAILED→notification→Agent ALERT/BLOCKED. Ações: Retry, Change executor, Edit, Cancel.

## Quick Action
```text
Intent → Project → Input → Capability → Permission → Execute → Result
```
Ação simples não vira Mission. Se virar multi-step, Arcadia sugere Convert to Mission.

## Project Activation
“Hoje vamos usar o Sentinela”→Find Project→Check status/Room/Agents/Connectors/Goal→Show recent work→Resume/New Mission/Quick Action/Open Project.

## Master Spec bootstrap
Attach MASTER_SPEC→Context object→choose scope Project/Mission→permissions→attach.

## Capability Discovery
Task needs capability→search Agent→Project→Ecosystem. Se encontrada: provider→permission→request. Se não: CAPABILITY_NOT_FOUND→Task BLOCKED→suggest connector/project.

## Cross-project
Sentinela→needs SWA capability→Registry→Permission→Context package→SWA Task→Result→Sentinela.
Cancel: Mission Manager envia CANCEL_REQUEST para participantes; artifacts parciais ficam PARTIAL.

## Runtime
Task→Arcadia Runtime→MCP/API/CLI/Local. Estados: STARTING, RUNNING, WAITING, COMPLETED, FAILED, CANCELLED.

## Nodus
Quando houver workflow complexo, PTY, sessions, deep handoffs, process graph ou advanced permissions: Arcadia→Nodus Adapter→Nodus. Arcadia recebe eventos e atualiza UI/Presence.

## Crash/recovery
No boot, ACTIVE Missions/WORKING Tasks são reconciliadas. Processo existente→reconnect. Ausente→INTERRUPTED→Resume/Retry/Cancel.

## Connector
Add→type→Config→Auth→Test→Discover capabilities→Save.
Falha: CONNECTED→DEGRADED→retry→OFFLINE. Impacto: Agents WAITING, Tasks BLOCKED, Room warning, Maintenance Bot, Notification. Recovery: CONNECTED→optional resume.

## Approval
ALLOW executa. ASK gera Approval Card com Allow once / Always allow / Deny. DENY bloqueia.

## Notifications
INFO, SUCCESS, WARNING, ERROR, ACTION_REQUIRED. UNREAD→READ→DISMISSED/ARCHIVED. Click abre entidade relacionada.

## Usage
Sources: Codex, Claude Code, OpenRouter, OpenAI etc. Guarda usage/quota/reset/cost se disponível. Se não, UNAVAILABLE. Nunca inventa porcentagem.

## Finding
DISCOVERED→INVESTIGATING→REPRODUCED→VALIDATED→MITIGATED→RETESTING→CLOSED; desvio REJECTED.

## Git Bot
GIT_DIRTY→bot visita Room→View Diff/Commit/Commit+Push/Ignore. Commit/Push passam por permission. Push pode exigir approval.

## Maintenance Bot
Escuta CONNECTOR_DOWN, SERVICE_DEGRADED, RUNTIME_ERROR. Ações: Retry, Details, Ignore.

## Conversation History
Library→ChatGPT/Codex/Claude/Claude Code/Local. Adapter disponível→Sync/Import; senão Manual/JSON/Paste. Pode associar a Project/Goal/Mission/Agent e usar como Context.

## Núcleo / Core Chat
Aceita ASK, CREATE, ACT, NAVIGATE, MONITOR, OPEN. É interface inteligente da Arcadia, não superexecutor.

## Troca de foco
Sentinela running→user opens LENS→visual focus changes→Sentinela continues. Foco visual não altera execução.

## Settings
General, Appearance, World, Agents, Notifications, Runtime, Providers, Usage, Permissions, Connections, Storage, Privacy, Backup, Updates, Advanced.

## Backup
Exporta Project refs, Rooms, Agents, Goals, Missions, Settings, Layout. Não inclui por padrão repos/tokens/secrets. Import valida schema e resolve missing paths/connectors.

## Update
Update available→Notification→backup DB→install→migrate schema→restart→validate. Falha→rollback→restore backup.

## Shutdown
Sem Tasks: save→shutdown. Com Tasks: Keep running if supported / Stop and close / Cancel. Nunca mata silenciosamente.

## Regra final
Completed não some. Archived não é Deleted. Visual focus não é execution state. Errors nunca são escondidos. Nodus continua opcional.
