# QA — consolidação Alpha / 04-10-2026

Aplicação real Vite + Chrome instalado, WebGL/AMD integrado. Sem providers ou serviços externos reais. Esta entrega é para revisão visual; PASS técnico não constitui aprovação humana da estética ou Tauri nativo.

## Verificações executadas

| Verificação | Resultado / escopo |
|---|---|
| Build | PASS — `tsc -b && vite build`, 2198 módulos; bundle JS 1,58 MB / gzip 470 KB. Warning de chunk grande mantido e registrado |
| Lint | PASS — `eslint .` |
| Núcleo / Rooms locais | PASS — 16 + 14 assertions originais; apenas destino das compilações mudou |
| Fundação | PASS — 3 testes locais de contraste/preferências/tags |
| Apresentação legada | PASS — 8 contratos + 4 de locomoção; cache Python classificado separadamente |
| Novos testes | PASS — 6 de motion/head/propulsão + 4 de aparência/pointer/energia |
| Assets | PASS — 36 GLBs, métricas/Y-up/PNG/anim/batching; 14 fontes operacionais históricas de QA global |
| Interiores / Command | PASS — 18 checks Academia/Oficina + 15 da variante Command |
| Arquitetura | PASS — footprint, materiais, circulação/raios livres/âncora de porta + 27 hashes históricos |
| Fundação no browser | PASS — 32 checks + 3 de contraste/foco/scroll |
| Vida / perfis | PASS — 7 checks + 3 de contratos/resources/cutaway |
| Zoom / seleção | PASS — 11 legados + 4 novos de missed click, tag ROOM e resize do preview |
| Agents / interiores | PASS — 9 checks de GLB, orbit, presets, persistência, Core intacto, localizar e responsividade |
| Rotinas / portas | PASS — 7 + 5 checks reais, vídeos gravados |
| Regressões Blocos 01–03 | PASS — 27 + 29 + 37 = 93 checks; assertions originais mantidas, confirmação de pausa aprovada no harness |
| Galeria / mídia | PASS — 4 checks; 12 vistas, comparador e vídeo de 106,4 s decodificados no browser |

Testes locais totais: 55 (16 + 14 + 3 + 8 + 4 + 6 + 4). QA geométrico e browser são reportados separadamente; não somados como testes de Core.

## Evidências

- `review/alpha-consolidation/comparison.html`: galeria real, antes/depois e vídeos.
- `capture.json`: 14 screenshots 2560×1440; sem edição externa. Panorama/Focus/interiores/preview navegam normalmente; câmeras de inspeção identificadas.
- `browser-qa.json`, `navigation-qa.json`, `pointer-qa.json`, `routine-qa.json`, `doors-qa.json`, `life-qa.json`, `runtime-contract-qa.json`, `foundation/ui-qa.json`, `foundation-review.json`.
- `regression-final/run.json`: execução fresca dos Blocos 01–03 após a última alteração de câmera; `regression/run.json` conserva a primeira execução deste passe. Inclui 9 Presence states, Permission na Room, blocked, budget, pause e background; screenshots em subpastas.
- `checks/core-and-protected.json`: 98 fontes/GLBs/BLENDs históricos preservados; oito caches auditados separadamente. `source-diff.json` lista mudanças da apresentação.
- `performance.json`: 10 vistas × 300 frames; `interior-performance.json`: 9 vistas × 300 frames; `effect-costs.json`: 13 ablações × 180 frames. Medição sem outro QA de GPU concorrente.
- `qa/harness-provenance.json`: hashes dos harnesses anteriores e adaptações explícitas. Threshold de contraste continua 4,5; selectors agora medem os textos reais do preview, não cards removidos.

## Falhas encontradas e corrigidas

1. Preview com câmera fora do limite polar: controles nunca se habilitavam. Câmera recalibrada dentro do limite; orbit, resize e retorno passaram.
2. Cor insuficiente no link do tema claro com vidro mínimo: ajustado para cor primária e sublinhado. Não foi reduzido o threshold.
3. Drag sobre espaço vazio tratado como clique de retorno em Focus; guard distingue movimento, wheel e clique intencional. Room tag repetido conserva interior.
4. Comparação de hash incluía bytecode Python regenerado pelo Blender. Fontes/GLBs/BLENDs são idênticos; cache mudou e foi classificado à parte. Sem PASS retroativo da comparação ampla.
5. Um perfil capturou warning de React HMR enquanto o efeito de câmera era alterado. Execução fresca posterior de perfis passou. Falha conservada em histórico de iterações; não é classificada como execução final.
6. Primeiros harnesses tinham paths relativos incorretos ou selectors dos antigos cards; adaptados somente para o novo destino e UI efetiva, com regras originais mantidas.

Um JSON histórico de QA global foi regenerado acidentalmente por omissão do destino de saída; incidente descrito em `ALPHA_CONSOLIDATION_PASS.md`. Não se afirma preservação integral de todos os arquivos de evidência. Fontes operacionais e assets protegidos permanecem intactos.

## Limites

HIGH não atinge 60 FPS na GPU integrada. Vidro/transmissão é o maior custo observado (~15,58 ms de ganho no harness ao ocultá-lo), seguido de sombras/AO/environment/reflexo; ablação é sequencial e não aditiva. O preview dos Agents ficou ~57 FPS em 1440 nos três perfis. Memória estimada exclui overhead e targets; números completos em `PERFORMANCE_ALPHA_CONSOLIDATION.md`.

Sem regressão perceptível nas interações cobertas, sem novos controllers operacionais ou integrações. Ateliê/laboratório simplificados, continuidade futura do casco e fidelidade de cinema permanecem diferenças conscientes. Aprovação visual humana pendente. Nenhum próximo bloco iniciado.
