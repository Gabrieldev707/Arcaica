# ARCADIA — DATA MODEL v0.1

Este documento fixa o schema conceitual. Tipos exatos podem evoluir na implementação sem alterar o significado canônico.

## Project
id, name, sourceType(local/github/external/empty), path?, repository?, status, defaultGoalId?, roomIds, agentIds, connectorIds, metadata, createdAt, updatedAt.

## Sector
id, name, slotIds, status(ACTIVE/INACTIVE).

## Room
id, name, template(COMMAND/LAB/WORKSHOP/ACADEMY/STUDIO/BASE/CUSTOM), projectId?, sectorId, slotId, agentIds, connectorIds, visualState, customization, archived.

## Agent
id, name, role, type(LEAD/SPECIALIST/WORKER/REVIEWER/OBSERVER), projectId?, roomId?, provider?, presence, capabilityIds, permissionProfileId?, currentMissionId?, currentTaskId?, personality?, appearance.

## Capability
id, name, providerType(agent/project/connector/runtime/nodus), providerId, description?, inputSchema?, outputSchema?, permissionLevel?, health.

## Connector
id, name, type(MCP/API/WEBSOCKET/CLI/LOCAL/NODUS/GITHUB/CUSTOM), target, status, capabilityIds, authRef?, metadata.

## Goal
id, title, description?, projectIds, status(ACTIVE/COMPLETED/ARCHIVED), progressMode(TASKS/MISSIONS/WEIGHTED/MANUAL), progress, deadline?, missionIds.

## Mission
id, title, objective, goalId?, status, projectIds, participantAgentIds, taskIds, contextIds, artifactIds, findingIds, executionProvider?, createdBy, createdAt, completedAt?.

## Task
id, missionId, objective, assigneeAgentId?, capabilityId?, status, priority?, dependencyIds, contextIds, resultRef?, artifactIds.

## Context
id, sourceType(file/conversation/artifact/text/external), sourceRef, scope(PROJECT/MISSION/TASK), permission, version?, metadata.

## Artifact
id, type, producerType(agent/project/connector/runtime), producerId, missionId?, taskId?, location, state(FINAL/PARTIAL), metadata.

## Finding
id, title, projectId?, missionId?, status, severity?, sourceRef?, metadata.

## Notification
id, type(INFO/SUCCESS/WARNING/ERROR/ACTION_REQUIRED), title, message, state(UNREAD/READ/DISMISSED/ARCHIVED), linkedEntityType?, linkedEntityId?, createdAt.

## Usage
id, provider, projectId?, missionId?, agentId?, used?, quota?, cost?, resetAt?, availability(AVAILABLE/PARTIAL/UNAVAILABLE).

## Conversation
id, provider(CHATGPT/CODEX/CLAUDE/CLAUDE_CODE/LOCAL), title, projectId?, missionId?, agentId?, externalSessionId?, startedAt?, updatedAt?, summary?, importMode(LIVE/IMPORT/LOCAL_HISTORY/MANUAL).
