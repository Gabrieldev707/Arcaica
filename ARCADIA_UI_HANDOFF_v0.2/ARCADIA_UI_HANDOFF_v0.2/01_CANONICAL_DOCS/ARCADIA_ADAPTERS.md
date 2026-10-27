# ARCADIA — ADAPTERS & CONNECTORS v0.1

## Objetivo
Adapters isolam Arcadia de detalhes específicos de providers. Não espalhar lógica específica de Codex, Claude, GitHub, MCP ou Nodus pelo Core.

## Runtime Adapter
Deve expor health, start, status, cancel e opcionalmente output/usage.

## Connector Adapter
Deve expor connect, disconnect, health e discoverCapabilities.

## MCP Adapter
Conecta, lista capabilities/tools, chama capability, monitora health e retorna output estruturado.

## CLI Adapter
Usado por Codex, Claude Code e local tools. Faz subprocess simples, executionId, capture output, exit detection, cancel e usage básico quando disponível. Não vira PTY completo.

## Nodus Adapter
Arcadia envia objective, context refs, project refs, requested capability e permission boundary. Nodus devolve run id, state, step changes, approvals, results, artifacts e failures.

## Git Adapter
Capabilities: status, diff, commit, push, branch info. Push pode exigir approval. Git Bot representa visualmente esse adapter.

## GitHub Connector
Repository info, branches, commits, PRs, CI state e navegação externa. Não substitui GitHub.

## API Adapter
Auth ref, base URL, capability schema, request/response mapping, timeout e retry policy.

## Conversation Adapters
Providers: ChatGPT, Codex, Claude, Claude Code, Local. Modos: LIVE, IMPORT, LOCAL_HISTORY, MANUAL. Arcadia pode guardar apenas title/provider/external id/summary/links, com conteúdo integral opcional.
