# ARCADIA — IMPLEMENTATION PLAN v0.1

## Princípio
Não começar pelo Blender final. Primeiro validar arquitetura e interação com graybox.

## Block A — Desktop Shell
Tauri 2, React 19, TypeScript, app shell, routing, settings base, SQLite init.
Done: app abre, persiste settings, navegação principal funciona.

## Block B — Core Foundation
Event Bus, Project Registry, Agent Registry, Capability Registry, Persistence, state store.
Done: criar Project/Agent/Capability, persistir e reabrir sem perder estado.

## Block C — World Graybox
R3F, camera, Núcleo, sectors, slots, graybox Rooms, simple Agent proxies.
Done: criar/mover Room, criar sexto Room em novo Sector, focus/enter/back.

## Block D — World & Spatial Managers
World Manager, Spatial Manager, day/afternoon/night, World State, backend→3D events.
Done: estado operacional altera mundo sem lógica dentro do renderer.

## Block E — Goals / Missions / Tasks
Goal Manager, Mission Manager, Task lifecycle, progress, history/archive.
Done: Mission criada, editada, pausada, concluída e preservada.

## Block F — Connectors & Runtime
Connector Manager, MCP Adapter, CLI Adapter, API Adapter, health, cancellation, reconciliation.
Done: Task chama provider, status real aparece, erro e retry funcionam.

## Block G — Nodus Adapter
Integration contract, run events, approval bridge, result/artifact return.
Done: Arcadia inicia trabalho no Nodus e acompanha sem depender dele.

## Block H — Core Chat
ASK, CREATE, ACT, NAVIGATE, MONITOR, OPEN, context chips, preview before action.
Done: usuário cria Mission pelo Núcleo e navega por linguagem natural.

## Block I — Notifications / Usage / Approvals
Notification Center, approved notification card, usage providers, permissions, approvals.
Done: task concluída gera notification; usage warning aparece; ASK bloqueia até decisão.

## Block J — Git
Git Adapter, Git Bot, diff, commit, push approval.
Done: GIT_DIRTY gera bot e usuário consegue commit/push conforme política.

## Block K — Conversation Library
Conversation Index, adapters/import, attach, search, use as context.
Done: conversa antiga pode ser encontrada e usada numa Mission.

## Block L — Final 3D Assets
Blender: Agent base, Maintenance Bot, Drone, Git Bot, Almofadas, Core, Room templates, modular props. Export GLB/GLTF, shared materials, reusable rigs, LOD.

## Block M — Polish
macOS/iOS/PlayStation motion, glass, transitions, accessibility, graphics presets, performance profiling, onboarding, backup/update flows.

## MVP v0.1
Inclui Projects, Rooms, Agents, Capabilities, Connectors, Goals, Missions, Tasks, Presence, Notifications, Usage, Core Chat, Conversation Library, MCP/API/CLI basic runtime, Git basic, Nodus optional adapter, sectors/rooms, bots, Almofadas e day/afternoon/night.

Fica para depois: Observatory avançado, catálogo grande de Rooms, editor visual complexo, voice full, automações avançadas e qualquer workflow equivalente ao Nodus.
