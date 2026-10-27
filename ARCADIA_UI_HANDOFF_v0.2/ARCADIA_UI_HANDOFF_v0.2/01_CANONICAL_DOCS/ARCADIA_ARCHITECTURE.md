# ARCADIA — ARCHITECTURE v0.1

## Definição canônica
Arcadia é um ecossistema espacial de agentes, projetos, capabilities, conexões e missões. Arcadia funciona sozinho; Nodus é uma integração opcional e privilegiada para execução e orquestração profunda.

> Arcadia é onde projetos, agentes e capabilities existem, aparecem, se descobrem e cooperam. Nodus é onde trabalho complexo pode ser estruturado, executado e controlado.

## Stack aprovada
- Desktop: Tauri 2, React 19, TypeScript
- 3D: React Three Fiber, Three.js, Blender, GLB/GLTF
- Core/Runtime: Rust
- Persistência: SQLite
- Integrações: MCP, HTTP APIs, WebSocket, CLI adapters, Git adapter, GitHub connector, Nodus adapter, local adapters

## Camadas
```text
ARCADIA DESKTOP
UI + 3D + interação humana
        │
        ▼
ARCADIA CORE
        │
        ▼
ARCADIA RUNTIME
        │
        ├── MCP
        ├── API
        ├── CLI
        ├── Git
        ├── Local
        └── Nodus
```

O 3D nunca é a fonte da verdade.

```text
Arcadia Core
    ↓
World State
    ↓
R3F / Three.js
    ↓
Blender assets
```

## Arcadia Core
```text
World Manager
Spatial Manager
Project Registry
Agent Registry
Capability Registry
Goal Manager
Mission Manager
Connector Manager
Presence Manager
Permission Service
Notification Service
Usage Service
Conversation Index
Event Bus
Persistence
```

### Responsabilidades
- World Manager: estado global do mundo, tempo visual, setores, salas, entidades ambientais e sincronização backend→3D.
- Spatial Manager: slots, setores, expansão e movimentação de Rooms.
- Registries: Projects, Agents e Capabilities.
- Goal Manager: objetivos de alto nível.
- Mission Manager: colaboração temporária entre projetos/agentes/tasks.
- Connector Manager: MCP, APIs, GitHub, Nodus, CLI e integrações.
- Presence Manager: estados dos agents.
- Permission Service: ALLOW / ASK / DENY.
- Notification Service: alertas e ações associadas.
- Usage Service: consumo de Codex, Claude Code, OpenRouter, APIs etc. quando disponível.
- Conversation Index: índice de ChatGPT, Codex, Claude, Claude Code e local.
- Event Bus: espinha dorsal de eventos internos.
- Persistence: SQLite.

## Arcadia Runtime
Pode:
- chamar MCP/API/WebSocket;
- iniciar subprocess simples;
- abrir CLI por adapter;
- acompanhar status/output;
- cancelar execução básica;
- executar Git básico;
- coletar telemetria/usage quando disponível.

Não deve virar:
- workflow engine profundo;
- PTY avançado;
- session manager complexo;
- dependency graph operacional;
- evidence system;
- Canvas operacional.

Essas responsabilidades pertencem ao Nodus.

## Entidades canônicas
```text
Project
Room
Sector
Agent
NPC
Mascot
Capability
Connector
Goal
Mission
Task
Context
Artifact
Finding
Presence
Notification
Usage
Conversation
```

## Relações principais
```text
Project 1 ── N Rooms
Project 1 ── N Agents
Project 1 ── N Connectors
Room 1 ── N Agents
Agent N ── N Capabilities
Goal 1 ── N Missions
Mission N ── N Projects
Mission N ── N Agents
Mission 1 ── N Tasks
Mission 1 ── N Artifacts
Mission 1 ── N Findings
Task ── Context
Task ── Artifact
```

Room não possui Project; Project não pertence à Room. Existe associação.

## Estados canônicos
Project: ACTIVE, DEGRADED, OFFLINE, ARCHIVED.

Mission: DRAFT, READY, ACTIVE, PAUSED, COMPLETED, FAILED, CANCELLED, ARCHIVED.

Task: PENDING, READY, STARTING, WORKING, WAITING, BLOCKED, DONE, FAILED, CANCELLED, INTERRUPTED.

Connector: DISCONNECTED, CONNECTING, CONNECTED, DEGRADED, OFFLINE, ERROR.

Agent/Presence: OFFLINE, IDLE, THINKING, WORKING, WAITING, BLOCKED, ALERT, SUCCESS, EXHAUSTED.

## Histórico
Nada importante desaparece automaticamente.
```text
Active → Completed → History → Archive opcional
```
Completed Mission não é reaberta para reescrever o passado. Continuação ocorre via Follow-up, Retry ou Duplicate.

## Execução
Arcadia não “faz coding”. Arcadia solicita capability.
```text
Task → Capability → Permission → Provider → Arcadia Runtime / Nodus / Connector
```
Foco visual e execução são independentes.

## Persistência
Persistente: Projects, Rooms, Sectors, Agents, Customization, Connectors, Permissions, Goals, Missions, Tasks, Conversation Index, Settings, World Layout.

Efêmero: posição instantânea de Almofadas, partículas, hover, câmera, animação atual.

## Regra final
> Backend state → Event → World Manager → UI/3D. Nunca o contrário.
