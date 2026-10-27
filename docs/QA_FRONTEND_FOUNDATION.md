# QA — Front-end Foundation + Núcleo UI

Data: 2026-10-03. Versão corrigida após revisão independente. Evidência real do app local em Chrome headless com GPU automática (AMD Radeon integrada / ANGLE Direct3D11). Não é qualificação nativa do Tauri nem aprovação estética do usuário.

## Verificações executadas

| Verificação | Resultado / evidência |
| --- | --- |
| Build TypeScript/Vite | PASS; build.log. JS 1.413,75 kB (401,30 gzip); CSS 59,85 kB (11,55 gzip) |
| Lint | PASS; lint.log |
| Contratos protegidos Núcleo / Rooms | 16 + 14 testes PASS; nucleus-tests.log / rooms-tests.log |
| Política de contraste, preferências, histerese | 3 testes PASS; presentation-tests.log |
| Revisão reproduzida antes do patch | 3 falhas esperadas observadas; review-red.json |
| Casos da revisão depois do patch | 3 testes de navegador PASS; review-qa.json |
| Regressão 01 / 02 / 03 | 27 + 29 + 37 = 93 checks PASS; regression/run.json e relatórios por bloco |
| Novo QA browser | 32 registros incluindo 26 capturas/overflow; asserts de navegação/estado/teclado no script; ui-qa.json |
| Assets | 5 GLBs validados (dimensões, PBR, hierarquia, idle, batching); assets-qa.json |
| Preservação | 14/14 protegidos + 7/7 arquivos públicos de arte iguais ao baseline; final-hashes.json |
| Erros de página / requests externas no QA | 0 / 0; blobs do próprio app são recursos locais |

O warning de bundle >500 kB continua visível no build. Não foi escondido aumentando limite nem foi feita outra etapa de bundling. Não há Git neste workspace; não foram criados commits.

## Exercícios funcionais

- Sidebar Expandida/Compacta/Oculta, dock disponível no modo Oculto, reabertura, persistência em reload, slider mínimo/máximo e contraste limitado explicitamente.
- LIGHT/DARK, Nave/Campus, fluxo Room Focus/Enter/Back, palette Ctrl+K, troca para Ateliê sem alterar a operação protegida.
- Movimento de câmera observado via MutationObserver: tags escondem durante deslocamento, reaparecem estáveis e destacam a seleção. Teste puro também cobre rotação e FOV.
- Intenção → plano → PLAN_READY → revisão → ASK → WAITING_APPROVAL → pausa confirmada → aprovação durante pausa sem executar → retomada explícita → conclusão → SUCCESS.
- Pedido global existente recebido em Projects, aviso dispensado, notificação preservada, revisão no Núcleo, aprovação e confirmação do resultado.
- Review regression: link real de notificação leva à Inbox; evento posterior do engine não puxa scroll; reentrar manualmente na Room não reutiliza alvo anterior. Ctrl/Cmd+K não abre busca atrás da pausa; Tab/Shift+Tab recuperam foco dentro dela; Escape devolve foco e não pausa.
- Cor CSS efetiva do texto interno de entity cards nas três páginas, nos dois temas e em 35%/94%, validada contra composição sobre preto e branco (≥4,5:1).
- Viewports 2560×1440, 1920×1080, 1440×900 e 1000×800, sem overflow do documento. Inspeção visual das capturas de sala, vidro claro, sidebar, Inbox, Campus e layout de 1000 px.

As cópias de harness dos Blocos 01–03 preservam todos os asserts. A única adaptação comportamental do harness do Bloco 02 clica na confirmação nova depois do botão Pausar tudo. Os scripts originais não foram editados; seus hashes estão no run.json. Saídas novas ficam em regression/01, /02, /03, preservando as evidências históricas.

## Performance antes/depois

Mesmo harness/preset/resolução e parâmetros de câmera; seis amostras de 300 frames, com warm-up, idle ativo e sem QA de navegador concorrente. O Canvas agora ocupa o viewport inteiro: o buffer anterior excluía 240–255 px da sidebar conforme o viewport. Isso aumenta pixels renderizados, inclusive atrás do vidro. A coluna Núcleo também está visível no ROOM posterior. A comparação mede a composição inteira; não isola o custo de CSS ou prova uma causa por uma única execução.

| Viewport | Preset | Vista | FPS médio antes → depois | p95 ms antes → depois | Buffer antes → depois |
| --- | --- | --- | --- | --- | --- |
| 1440×900 | BALANCED | PANORAMA | 43.4 → 38.0 | 33.4 → 33.7 | 1200×900 → 1440×900 |
| 1440×900 | BALANCED | ROOM | 31.6 → 33.2 | 50.0 → 33.9 | 1200×900 → 1440×900 |
| 2560×1440 | BALANCED | PANORAMA | 27.7 → 28.6 | 50.1 → 50.0 | 2305×1440 → 2560×1440 |
| 2560×1440 | BALANCED | ROOM | 16.9 → 15.8 | 83.4 → 83.4 | 2305×1440 → 2560×1440 |
| 2560×1440 | HIGH | PANORAMA | 33.3 → 29.3 | 33.5 → 50.0 | 2305×1440 → 2560×1440 |
| 2560×1440 | HIGH | ROOM | 20.9 → 17.3 | 50.6 → 66.8 | 2305×1440 → 2560×1440 |

| Vista / preset | renderer.info calls / tris | GL frame inteiro calls / tris (mediana) | materiais / texturas únicas / texturas renderer | geometria / texturas / heap JS MiB |
| --- | --- | --- | --- | --- |
| 1440 / BALANCED / PANORAMA | 259 / 520,377 | 486 / 1,026,096 | 197 / 27 / 35 | 19.4 / 84.2 / 87.7 |
| 1440 / BALANCED / ROOM | 84 / 375,969 | 398 / 1,249,276 | 198 / 30 / 40 | 19.4 / 92.2 / 104.9 |
| 2560 / BALANCED / PANORAMA | 259 / 520,377 | 486 / 1,026,096 | 197 / 27 / 35 | 19.4 / 84.2 / 84.9 |
| 2560 / BALANCED / ROOM | 85 / 376,685 | 399 / 1,249,992 | 198 / 30 / 40 | 19.4 / 92.2 / 119.7 |
| 2560 / HIGH / PANORAMA | 259 / 520,377 | 486 / 1,026,096 | 197 / 27 / 35 | 19.4 / 84.2 / 94.4 |
| 2560 / HIGH / ROOM | 85 / 376,685 | 399 / 1,249,992 | 198 / 30 / 40 | 19.4 / 92.2 / 118.7 |

renderer.info descreve o passe observado pelo renderer; o harness conta também submissões reais de sombras/reflexo planar. As estimativas de geometria/textura incluem attributes e mipmaps; excluem render targets, ambiente, driver, sombras e overhead. Heap JS não é VRAM. Dados completos/GPU/buffers em performance.json; baseline fresco em before/performance.json.

O custo de preencher mais pixels, o passe de sombras, o reflexo planar na Room, transparências e blur são os principais candidatos a gargalo. Não foi executado profiler GPU para atribuir causalidade. O host integrado não sustenta 60 FPS nesses cenários; a entrega não declara essa meta atingida. Não foram reduzidos resolução, qualidade, assets ou reflexos silenciosamente para obter um número melhor. Uma única amostra tem variação de agendamento/carga, particularmente visível entre presets; comparar tendência exige séries controladas, fora deste escopo.

## Evidência visual e limites

Galeria comparativa: [comparison.html](../review/frontend-foundation/comparison.html). Antes: três screenshots reais de 1920×1080 da composição anterior (Panorama, Room, Núcleo). Depois: 26 capturas reais, incluindo 2560×1440. Capturas de execução possuem estados distintos intencionalmente; comparação avalia apresentação, sem alegar igualdade de Tasks em todas as imagens.

- [campus-command-surface.png](../review/frontend-foundation/screenshots/campus-command-surface.png)
- [campus-preserved.png](../review/frontend-foundation/screenshots/campus-preserved.png)
- [command-room-nucleus.png](../review/frontend-foundation/screenshots/command-room-nucleus.png)
- [emergency-paused.png](../review/frontend-foundation/screenshots/emergency-paused.png)
- [focus-tags.png](../review/frontend-foundation/screenshots/focus-tags.png)
- [glass-opacity-maximum-light.png](../review/frontend-foundation/screenshots/glass-opacity-maximum-light.png)
- [glass-opacity-minimum-dark.png](../review/frontend-foundation/screenshots/glass-opacity-minimum-dark.png)
- [glass-opacity-minimum-light.png](../review/frontend-foundation/screenshots/glass-opacity-minimum-light.png)
- [mission-success.png](../review/frontend-foundation/screenshots/mission-success.png)
- [notifications-persistent.png](../review/frontend-foundation/screenshots/notifications-persistent.png)
- [nucleus-1000.png](../review/frontend-foundation/screenshots/nucleus-1000.png)
- [nucleus-1440.png](../review/frontend-foundation/screenshots/nucleus-1440.png)
- [nucleus-1920.png](../review/frontend-foundation/screenshots/nucleus-1920.png)
- [nucleus-2560.png](../review/frontend-foundation/screenshots/nucleus-2560.png)
- [panorama-1000.png](../review/frontend-foundation/screenshots/panorama-1000.png)
- [panorama-1440.png](../review/frontend-foundation/screenshots/panorama-1440.png)
- [panorama-1920.png](../review/frontend-foundation/screenshots/panorama-1920.png)
- [panorama-2560.png](../review/frontend-foundation/screenshots/panorama-2560.png)
- [panorama.png](../review/frontend-foundation/screenshots/panorama.png)
- [permission-global-projects.png](../review/frontend-foundation/screenshots/permission-global-projects.png)
- [permission-inbox.png](../review/frontend-foundation/screenshots/permission-inbox.png)
- [plan-preview.png](../review/frontend-foundation/screenshots/plan-preview.png)
- [sidebar-compact.png](../review/frontend-foundation/screenshots/sidebar-compact.png)
- [sidebar-expanded.png](../review/frontend-foundation/screenshots/sidebar-expanded.png)
- [sidebar-hidden.png](../review/frontend-foundation/screenshots/sidebar-hidden.png)
- [studio-room-preserved.png](../review/frontend-foundation/screenshots/studio-room-preserved.png)

failed.png e ui-qa-failure.json são diagnósticos conservados de uma execução anterior: o coletor inicial tratava blob local do GLB como request externa. O coletor foi corrigido para excluir somente blobs da origem local; a execução final passou com zero requests externas. Esses arquivos não integram a galeria nem o resultado final. before/ui-qa.json conserva o coletor inicial e não é classificado como PASS de requests; o baseline usado é de imagens/performance, não aceitação funcional retroativa.

Diferenças/pendências: busca herdada ainda não contém/restaura foco como um modal completo; item menor anterior registrado pela revisão. Art final e Rooms simplificadas mantêm as diferenças documentadas no Final Art Pass anterior, sem reclassificação de qualidade ou aprovação. Texto compacto herdado do Núcleo permanece em alguns metadados. Não há benchmark nativo, certificação integral de acessibilidade, provider real, novo mock ou Bloco 04.

## Reprodução

App local disponível em http://127.0.0.1:1420. Executar a partir de C:/Dev/Arcaica:

~~~powershell
npm run build
npm run lint
node scripts/foundation-tests.mjs
npm run test:nucleus
npm run test:rooms
node scripts/foundation-review-qa.mjs
node scripts/foundation-qa.mjs
node scripts/foundation-regression.mjs
node review/frontend-foundation/assets-qa.mjs
$env:ARCADIA_REVIEW_OUT='review/frontend-foundation'
node scripts/checkpoint-performance.mjs
node scripts/foundation-report.mjs
~~~

Não executar os harnesses GPU simultaneamente. --baseline/--red são modos históricos de captura/reprodução, e não devem ser usados para substituir a evidência anterior pelo código final.
