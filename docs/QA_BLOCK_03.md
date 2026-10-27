# Arcádia — QA do Bloco 03

Validação local em 03/10/2026, no checkout `C:/Dev/Arcaica`. Escopo: Room Focus, contexto operacional e presença integrada ao Núcleo aprovado. Browser em `http://127.0.0.1:1420/`, Chrome headless via Playwright, WebGL/SwiftShader e reduced motion para capturas estáveis. Nenhum serviço real foi conectado.

## Resultados executados

| Verificação | Resultado |
|---|---|
| `npm run build` | PASS — TypeScript e bundle Vite |
| `npm run lint` | PASS — zero erros |
| `npm run test:rooms` | PASS — 14 testes, zero falhas |
| `npm run test:nucleus` | PASS — 16 testes, zero falhas |
| `npm run qa:rooms` | PASS — 12 verificações funcionais + 25 screenshots |
| `npm run qa` — regressão Bloco 01 | PASS — 27 registros; zero erros de browser |
| `npm run qa:nucleus` — regressão Bloco 02 | PASS — 29 registros; zero erros e requests externos |
| `node scripts/rooms-preservation.mjs` | PASS — 15 arquivos protegidos idênticos e 8 funções de geometria/composição preservadas |

O build mantém o aviso de chunk acima de 500 kB do stack 3D existente. Não impede compilação; divisão/otimização do bundle não foi incluída neste bloco.

Evidências estruturadas: [Room QA](../review/block-03/ui-qa-results.json), [testes Room](../review/block-03/engine-tests.txt), [preservação](../review/block-03/preservation.json), [baseline](../review/block-03/baseline-hashes.json), [regressão 01](../review/qa-results.json), [regressão 02](../review/block-02/ui-qa-results.json). O QA de Room registrou `errors: []` e `externalRequests: []`; as capturas de página não apresentaram overflow horizontal/vertical do documento.

## Cenários e contratos

1. **IDLE → THINKING → WORKING → SUCCESS:** Miro/Ateliê inicia livre; preparar produz preview inerte; aprovar executa no CommandEngine compartilhado. Conclusão atualiza Core, eventos, proxy e seletores.
2. **BLOCKED:** plano destrutivo DENY bloqueia Agent/Task/Mission, sem arquivar projeto nem executar o efeito. Cancelamento conserva histórico e remove o bloqueio operacional obsoleto do contexto.
3. **Mission no Focus:** Sala de Comando mostra Mission existente do Sentinela, Goal, Tasks e Finding; entrar preserva a execução ativa.
4. **Permission dentro da Room:** cenário EXTERNAL/ASK gera o pedido sem navegação. Drawer, notificação, agente WAITING e Task referem a mesma execução. Aprovar e confirmar conclusão preservam o Artifact no histórico do Núcleo.
5. **Atualização em Panorama:** trabalho termina após sair da Room; reabrir mostra o estado atual, sem reiniciar controller.
6. **Troca de Focus:** visitar outra sala durante WORKING conserva o trabalho em background.

Os nove estados OFFLINE / IDLE / THINKING / WORKING / WAITING / BLOCKED / ALERT / SUCCESS / EXHAUSTED foram percorridos pelo adapter de observação e conferidos no roster, interior e proxy do mundo. A revisão visual das capturas verifica face/LED/pose, incluindo X em BLOCKED, assimetria em THINKING e sorriso em SUCCESS. Observação fictícia de presença é distinta da execução de Tasks.

Os testes cobrem projeção sem mutação, eventos após commit, associação de contexto, reserva de agentes, ASK/DENY, artefatos PARTIAL/FINAL, Emergency Pause, descarte de preview, adapter inválido/falho e respostas atrasadas. A ordem Core → Event → Presence/World Manager → UI/3D é exercitada; o renderer não escreve estado operacional.

## Screenshots

Todas as 25 imagens estão em [review/block-03/screenshots](../review/block-03/screenshots/).

| Superfície / cenário | Evidência |
|---|---|
| Panorama | [1440](../review/block-03/screenshots/panorama-1440.png) |
| Room Focus | [Sala de Comando](../review/block-03/screenshots/focus-command-1440.png) |
| Drawer contextual | [Detalhe](../review/block-03/screenshots/drawer-command-1440.png) |
| Interior / trabalho existente | [Sala de Comando](../review/block-03/screenshots/room-command-1440.png) |
| Preview THINKING | [Ateliê](../review/block-03/screenshots/room-thinking-preview-1440.png) |
| Execução e resultado | [WORKING](../review/block-03/screenshots/room-working-1440.png), [SUCCESS](../review/block-03/screenshots/room-success-1440.png) |
| Resultado ocorrido no Panorama | [Background](../review/block-03/screenshots/panorama-background-success-1440.png) |
| Permission dentro da Room | [ASK](../review/block-03/screenshots/room-permission-1440.png) |
| Bloqueio de política | [DENY](../review/block-03/screenshots/room-blocked-policy-1440.png) |
| Nave / Campus / interface clara | [Nave 1920](../review/block-03/screenshots/room-studio-1920.png), [Campus](../review/block-03/screenshots/room-campus-1920.png), [Campus claro](../review/block-03/screenshots/room-campus-light-1920.png) |
| Focus Campus / desktop compacto | [Focus claro](../review/block-03/screenshots/focus-campus-light-1920.png), [1000 × 800](../review/block-03/screenshots/room-compact-1000.png) |

As nove capturas específicas são `presence-offline-1440.png`, `presence-idle-1440.png`, `presence-thinking-1440.png`, `presence-working-1440.png`, `presence-waiting-1440.png`, `presence-blocked-1440.png`, `presence-alert-1440.png`, `presence-success-1440.png` e `presence-exhausted-1440.png`. Os controles locais ficam recolhidos nessas imagens para manter a face 3D visível.

## Preservação e limites

SHA-256 confirma que estilos globais, fixtures originais, seis módulos do Núcleo, três scripts anteriores e quatro documentos anteriores permanecem idênticos ao início do bloco. Extração AST confirma o código original de Box, Ring, Cylinder, Plant, Screen, RoomProxy, Nucleus e Scene. App, store e World recebem as integrações descritas em [UI_FIRST_BLOCK_03.md](UI_FIRST_BLOCK_03.md); não se afirma identidade pixel a pixel de cenas animadas.

As regressões anteriores foram executadas contra a implementação atual, sem alterar seus scripts. Panorama, Nave, Campus e Núcleo conservaram seus fluxos; o seletor de mundo recebe ajuste de posição apenas em Focus/Room para deixar de ser coberto pelo drawer. Back foi validado em duas etapas, incluindo Esc. Troca de skin não muda a sala lógica.

QA comprova UI web e runtime simulado local. Não qualifica Tauri nativo, GPU física, rigs Blender finais, animação em vídeo, persistência operacional entre recargas nem conectores reais. Os parâmetros de movimento são testados como contrato; reduced motion desativa a oscilação nas capturas. Estado, grants e outputs operacionais permanecem na sessão. ALLOW/ASK/DENY e Emergency Pause continuam nos contratos aprovados; permissão simulada não autoriza integrações reais.
