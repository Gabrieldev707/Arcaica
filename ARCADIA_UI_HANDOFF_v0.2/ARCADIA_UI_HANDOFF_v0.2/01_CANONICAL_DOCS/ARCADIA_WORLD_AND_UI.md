# ARCADIA — WORLD & UI v0.1

## Direção visual
Arcadia combina macOS, iOS, linguagem de console PlayStation e glassmorphism controlado em um ambiente 3D futurista limpo.

> Arcadia deve parecer um lugar antes de parecer um dashboard.

## Estrutura principal
Home: 3D Panorama, Rooms, Agents, NPCs, Núcleo, Agents Online, Notifications, Quick Navigation.
Sidebar = estrutura completa. Dock = acesso rápido.

## Navegação espacial
Panorama = visão geral.
Focus = click Room, câmera aproxima e drawer abre.
Room = Enter Room, câmera entra.
Back: Room→Focus→Panorama.

## Núcleo
Command surface central com Core Chat, Goals, Missions, System Health, Usage e Alerts. Visual: data core, circuit traces e pulsos de estado.

## Core Chat
Não é chat full-screen. Usa cards, previews, chips de contexto e ações.
Exemplo: System Stable + input + Mission/Goal/Agents/Usage.
Context chips podem mostrar SWA / Laboratory / Mission #14.

## Rooms
Templates: Command, Lab, Workshop, Academy, Studio, Base. Futuro: Observatory/Custom.
Drawer mostra Project, status, Goal, Mission, Agents, Connectors. Ações: Enter Room, Open Project, Agents, Missions, Configure.

## Setores
Core→Sector Alpha/Beta/Gamma. Cada Sector possui Slots. Spatial Manager expande quando necessário.

## Agents
Base aprovada: corpo branco, face escura, olhos expressivos, flutuação, sem pernas humanas, wing/flipper arms, luzes de status.
States visuais: IDLE, THINKING, WORKING, WAITING, BLOCKED, ALERT, SUCCESS, EXHAUSTED, OFFLINE.

## Personalização
Tela tipo character customization. Modelo 3D grande + poucos controles. Abas: Identity, Appearance, Behavior, Capabilities, Permissions. Appearance: Shell, Accent, Face, Wing style, Accessory, Badge.

## Service Bots
Git Bot: Git status/diff/commit/push.
Maintenance Bot: health de connectors/runtime.
Drone: observabilidade ambiental/telemetria.
Nenhum precisa ser LLM.

## Mascot
Almofadas. Estados: WALK, IDLE, WATCH, FOLLOW, SLEEP, PLAY. Sem tasks/capabilities/missions/LLM.

## Agents Online
Componente estilo console: contador + avatares. Hover mostra status/Room/Mission. Click foca Agent.

## Notifications
Card aprovado: quadrado/retangular com bordas arredondadas, glass, robot/avatar, mensagem curta, timestamp e CTA opcional. Notification Center no topo com drawer.

## Goals
Card com title, progress bar, Missions, Tasks, Findings, Blocked. Progress: Tasks, Missions, Weighted ou Manual.

## Missions
Card/detail com progress, Tasks, Agents, Findings, Blocked e Usage. Completed continua no History.

## Usage
HUD compacto por provider. Se quota desconhecida: “Usage unavailable”.

## Runtime Detail
Não é terminal avançado. Mostra provider, status, duration, output, usage, cancel/retry.

## Project Detail
Tabs: Overview, Goals, Missions, Agents, Rooms, Capabilities, Connections, Git, Usage, Activity, Settings.

## Missions Page
Filtros: Active, Planned, Completed, Failed, Archived.

## Library
Conversations, Artifacts, Contexts, Files, Templates. Providers de conversa: ChatGPT, Codex, Claude, Claude Code, Local.

## Search / ⌘K
Busca Project, Room, Agent, Mission, Goal, Conversation, Artifact, Finding, Connector, Capability. Ações: Open, Focus, Use as Context, Create Mission, Navigate.

## Dia/tarde/noite
Modes: Auto, Morning, Afternoon, Night. Auto usa horário local. Muda sky, sun, interior lights, windows e ambient intensity. Não duplica mapa.

## Settings
General, Appearance, World, Agents, Notifications, Runtime, Providers, Usage, Permissions, Connections, Storage, Privacy, Backup, Updates, Advanced.

## Performance
Presets Auto, Performance, Balanced, High controlam LOD, shadows, particles, reflections, animation distance.

## 3D implementation
Blender→GLB/GLTF, modular kit, shared materials, reusable rigs, LOD, instancing. Primeiro graybox; depois assets finais.

## Regra final
> Visual comunica estado real, mas nunca define estado real.
