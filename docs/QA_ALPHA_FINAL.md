# QA — Alpha Final

Escopo: consolidação visual do habitat/Alpha, acessos, praça/piso, Núcleo, Command, Academia/Oficina e apresentação dos Agents existentes. Sem Bloco04, novos Core/controllers/Rooms/integrações ou LLMs reais. A aplicação exercitada é o front-end Vite/R3F real em Chrome/WebGL, não mock de screenshots e não certificação nativa Tauri.

## Validação automatizada

| Verificação | Resultado | Evidência |
|---|---|---|
| Vite build, TypeScript build/typecheck e ESLint | PASS | `review/alpha-final/checks/validation.json` e logs individuais |
| 57 testes locais: Núcleo16, Rooms14, Foundation3, Agent6, presentation4, finishAgent4, novos contratos de Agent10 | PASS | logs de sete suites em `checks` |
| 51 registros de assets: GLB, escala, bounds, batching, PBR, referências locais | PASS | `assets-qa.json`; 14 hashes originais do Bloco01 preservados |
| Geometria v3: cinco anchors11.15m, caminhos, 105 samples tread/LED, 45 folgas de circulação, portas/galeria | PASS | `iterations/04/architecture-qa.json` |
| Piso/acesso/casco v3 mantêm triângulos e batches da v2 | PASS | `scripts/alpha-final-optical-checks.mjs` |
| Academia/Oficina:27 verificações GLB/layout/material/footprints | PASS | `operational-rooms-qa.json` |
| 118 arquivos protegidos do baseline: Core, Núcleo, Rooms e assets/fontes históricos | PASS, byte idênticos | `checks/validation.json`, `baseline.json`, `source-diff.json` |

57 é contagem de testes locais, não testes de browser nem prova de fidelidade visual. O baseline tinha152 arquivos; a comparação de fontes registra13 modificados,139 preservados e41 novos no inventário de src/assets. O manifest é registro mutável e recebeu versões novas; não integra o freeze de bytes.

## Navegação, UI e continuidade

Regressão dos Blocos01–03: **93 checks (27/29/37), PASS**, mantendo assertions legadas. A única adaptação do harness02 é clicar a confirmação de Emergency Pause já aprovada na fundação. Não se relaxaram asserts. Saídas em `regression/run.json` e `regression/01–03/ui-qa-results.json`.

Verificações adicionais no app:

- Navegação/zoom11checks: tags das cinco salas em1000/1440/1920, zoom limitado, scroll durante flight, cliques repetidos, clique real em props, drag/orbit, mudança rápida de Focus, Campus e background. `navigation-qa.json`.
- Pointer4checks: drag não vira Back, tag selecionada não reinicia Room, clique vazio intencional sai de Focus, resize mantém offset/range do preview. `pointer-qa.json`.
- Agents/interiores9checks: Focus→Enter→Back em Academia/Oficina, previewdrag, Drone/GitHub reutilizando GLB, cosmética fora do Core, persistência/reload, Presence real e Locate. `browser-qa.json`.
- Life7checks: relógio de energia/hover, reduced motion, ASK em background visto no interior, estadoWAITING projetado no Panorama, decisão, Emergency Pause. `life-qa.json`.
- Doors5checks: aproximação/saída abre/fecha cinco batches sincronizados; Core não muda. `doors-qa.json`.
- Routine7checks: movimento/olhar/ações, head compensation, ciclos/pausa/contexto Command. `routine-qa.json` e vídeo.
- Room motion5checks: clocks de Academia/Oficina independentes no Panorama/Focus, BLOCKED congelando Oficina, IDLE→THINKING→WORKING→SUCCESS pelo adapter existente, reduced motion. `room-motion-qa.json`.
- Profiles3checks: sete trocasHIGH/BALANCED/PERFORMANCE, disposal sem crescimento acumulado, instancing/materials, transmissão física efetiva apenasHIGH, cutaway e execução intacta. `runtime-contract-qa.json` e `profile-resources.json`.
- Fundação32checks e revisão3checks: vidro/contraste nos limites, Expandido/Compacto/Oculto, dock, paleta, modal/keyboard/focus, scroll da permissão e Núcleo completo. `checks/browser-suite.json`; revisão copiada em `foundation-review.json`.

Não ocorreram page errors ou requests externos nas suites que monitoram essas condições. As regressões usam adapters locais. Permissões não autorizam integrações reais. Door QA reposiciona temporariamente o objeto renderizado de um Agent existente próximo ao acesso, depois restaura: comprova proximidade, não viagem autônoma ou missão nova.

Zoom e seleção de salas já tinham correções no baseline aprovado. Este passe mantém essas correções e amplia o enquadramento/limites para a planta revisada; não atribui novamente a si a autoria de todas as correções anteriores.

## Evidência visual e performance

16 capturas atuais2560×1440 e3vídeos WebM reais em `screenshots`, `video`, `capture.json`. Câmera real de Panorama e navegação Room estão identificadas; topo/oblique/close-inspection usam câmeraDEV, explicitamente marcada. Sem geração de concept art, edição de imagem ou substituição do app por mock. Comparações usam somente imagens anteriores preservadas; câmera/pose/estado podem variar.

As quatro inspeções mantêm diagnóstico e iterações: acessos pesados/piso rígido, v2 com plantas/juntas/vidro, shader de energia corrigido e reflexão local, v3 com canais luminosos legíveis sem aumento de geometria. A hipótese de LOD que surgiu na revisão final foi descartada: o componente legado com esse limite não está montado em Alpha. Nenhum downgrade de vegetação foi introduzido para corrigi-la.

19 amostras de performance e15 ablações em Chrome/GPU real; ver `PERFORMANCE_ALPHA_FINAL.md` para FPS, draw calls/triângulos completos, materiais/texturas/memória aproximada, deriva e custo delimitado de efeitos. HIGH não garante60FPS e é pesado nesta GPU, principalmente em2560×1440. Não reduzir automaticamente materiais/perfil para esconder o custo.

## Incidente de evidências antigas

Dois harnesses copiados inicialmente conservaram destinos legados e sobrescreveram **28 saídas em `review/frontend-foundation`**. Não foi encontrada cópia exata dos bytes anteriores; não há alegação de recuperação ou preservação integral dessas28 evidências. O erro foi informado ao usuário e os destinos frescos foram corrigidos. Registro/cópias dos arquivos afetados: `legacy-output-incident.json` e `legacy-output-incident/`.

Core, contratos e Final Art histórico permanecem idênticos nos118 hashes. A pasta do pacote anterior `Arcadia-Alpha-Analise-2026-10-04` passou conferência dos327 arquivos inventariados contra o próprio manifesto. O ZIP anterior não foi refeito; tamanho/hash atual registrados em `source-diff.json`. Isso não equivale a inventar um hash pre-pass inexistente.

Falhas transitórias deste passe (`life-failure.json`, `pointer-failure.json`, primeira tentativa de checks/imports e capturas de diagnóstico) permanecem como histórico. Os vereditos atuais estão nos respectivos `*-qa.json`, `checks/validation.json` e rodada final. Não renomear falhas antigas como PASS.

## Limites de aceite

Os principais itens foram implementados e exercitados no app, mas o resultado é uma versão para revisão humana. Ainda existe distância estética para a prancha: densidade menor, iluminação raster, vidro parcialmente aproximado e composição mais sóbria/industrial. Laboratório/Ateliê continuam simplificados conforme escopo. Borboletas rejeitadas foram retiradas; não há alegação de borboletas finalizadas. Não há ray tracing, navegação física autônoma entre salas ou serviços reais.

PASS técnico não é aprovação estética ou autorização de continuidade. Nenhum próximo bloco foi iniciado.

## Galeria para revisão

`gallery-qa.json`: cinco verificações passaram. Todas as16capturas decodificam em2560×1440, seleção/slider funcionam, vistas sem antes equivalente desativam comparação, os3vídeos decodificam e reproduzem, layout cabe em780px. Sem script errors ou requests externos. Durações verificadas: percurso124,76s, Command74,72s, proximidade22,52s. Vídeos de rotinas/porta foram produzidos antes do último ajuste óptico v3; seus contratos e demonstrações permanecem válidos, mas não são captura posterior dessa calibração de fitas/shader. O percurso visual foi recapturado na versão final.

O pacote portátil usa as mesmas mídias originais e uma galeria localfile://. Manifesto SHA256 permite auditoria independente; a verificação final do bundle/ZIP é entregue separadamente, evitando incorporar ao pacote um veredito sobre ele mesmo antes da cópia existir.
