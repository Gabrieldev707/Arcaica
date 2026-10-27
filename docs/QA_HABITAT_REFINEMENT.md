# QA — Nave / Redoma / Praça / Núcleo

Data: 2026-10-03. Passe visual delimitado. Capturas reais da aplicação local em Chrome com GPU automática AMD Radeon integrada / ANGLE Direct3D11. Não é qualificação nativa Tauri nem aprovação estética do usuário. Nenhum novo bloco funcional foi iniciado.

## Entrega visual

Galeria: `review/habitat-refinement/comparison.html`. Sete capturas finais 2560×1440, com as mesmas sete vistas do baseline, HIGH/AFTERNOON: Panorama, redoma, piso, praça, Núcleo, vegetação e Centro de Comando preservado. As seis vistas do habitat foram inspecionadas no app/capturas; as capturas não são renders Blender ou concept art. Primeira iteração mantida em `iteration-01/`.

- Nave/redoma: nervuras portantes chanfradas, encaixes e painéis alinhados, vidro/metal com respostas distintas e iluminação arquitetônica discreta. Terra existente calibrada; Stars existente mantido.
- Chão: módulos com juntas reais, diferenciação entre galeria/praça/acessos, anéis/inlays, guias descontínuas e rampa de transição para o desnível existente.
- Praça: bancos de madeira, apoios, luz quente de cortesia, jardineiras e circulação livre entre os cinco acessos existentes.
- Núcleo: base e montagem em camadas, collar/sleeve/canais de luz; escala/anchor e navegação preservados.
- Vegetação: folhas curvas/nervuras/variação determinística, palmas e folhagem ampla; solo/vasos e material opaco compartilhado. Proxies das quatro Rooms da Nave substituídos visualmente nos mesmos anchors.
- Luz/materialidade: PBR local mineral/madeira/folhas, maior diferença entre acabamento acetinado, metal revestido, polímero e vidro. Iluminação de Command e Campus preservada.

## Verificações executadas

| Verificação | Resultado / evidência |
| --- | --- |
| Build TypeScript/Vite | PASS; `build.log`, saída 0 |
| Lint final | PASS; `lint.log`, saída 0 |
| Contratos Núcleo / Rooms | 16 + 14 testes PASS; `nucleus-tests.log` / `rooms-tests.log` |
| Preferências / contraste / histerese de tags | 3 testes PASS; `presentation-tests.log` |
| Regressão 01 / 02 / 03 | 27 + 29 + 37 = 93 checks PASS; `regression/run.json`, relatórios por bloco |
| Fundação visual browser | 32 registros de QA incluindo 26 capturas/overflow; `foundation/ui-qa.json` |
| Revisão da fundação | 3 casos PASS; scroll contextual, foco/atalhos da pausa e contraste real, `foundation-review-qa.json` |
| QA de captura do habitat | Seis vistas sem overflow, Command/Back confirmado, zero erros de página e zero requests externas; `screenshots/qa.json` |
| Galeria antes/depois | PASS; 14 PNGs reais 2560×1440 e 27 recursos com HTTP 200; `gallery-qa.json` |
| Novo GLB / PBR / escala / batching / AO | PASS; staging + assets publicados, `staging-qa.json` / `assets-qa.json` |
| Validador original dos cinco assets | PASS; `all-assets-qa.json`; 14 arquivos protegidos intactos |
| Preservação adicional | 21 hashes iguais ao baseline: Core14 + App/vidro/NucleusSurface + Agent/Command/Campus/Terra; `final-hashes.json` |
| Funções preservadas literalmente | 10: loaders, Agent/Room/Nucleus/Habitat, câmera, labels, reflexão, telemetria; `assets-qa.json` |

A regressão usa o mesmo harness da fundação aprovada, redirecionando somente outputs. A adaptação já aprovada da confirmação de Emergency Pause continua no Bloco 02; asserts originais preservados. Os testes/capturas cobrem navegação Panorama → Focus → Room → Back, Presence, execução em background, Permission dentro da Room/em outra tela, cancelamento/pausa/aprovação e conclusão. Não foram criados mocks, missões, tarefas ou contratos extras.

Build: JS 1.413,79 kB (401,31 gzip), CSS 59,85 kB (11,55 gzip). Warning de chunk >500 kB continua visível; nenhum limite foi alterado para ocultá-lo. Workspace sem Git, confirmado antes das alterações; nenhum commit/reset/cleanup.

## Performance real antes/depois

300 frames por vista, idle ativo, mesmos viewports e presets. Baseline novo deste passe, sem reutilizar métricas de uma etapa anterior. Blender e QA de navegador não rodavam simultaneamente às medições. FPS é amostra temporal da máquina, não garantia de desempenho. Não houve mudança silenciosa de resolução, sombras ou preset para obter números melhores.

| Viewport | Preset / vista | FPS antes → depois | p95 ms antes → depois |
| --- | --- | ---: | ---: |
| 1440×900 | BALANCED / PANORAMA | 34.22 → 37.98 | 49.9 → 33.5 |
| 1440×900 | BALANCED / ROOM | 22.59 → 33.15 | 66.8 → 33.5 |
| 2560×1440 | BALANCED / PANORAMA | 22.39 → 24.42 | 66.6 → 50.4 |
| 2560×1440 | BALANCED / ROOM | 15.78 → 15.96 | 83.4 → 83.4 |
| 2560×1440 | HIGH / PANORAMA | 26.20 → 22.44 | 50.2 → 66.6 |
| 2560×1440 | HIGH / ROOM | 16.09 → 17.63 | 83.3 → 67.1 |

A média HIGH Panorama 2560×1440 caiu de 26,20 para 22,44 FPS; esse custo permanece declarado. Não foi atingido 60 FPS. O resultado Room 1440 mudou bastante apesar da arte da sala preservada: o habitat/Núcleo continua carregado e participa de passes da cena, e carga/temperatura também variam. Não atribuir toda a diferença ao refinamento.

| Custo Panorama | Antes | Depois |
| --- | ---: | ---: |
| Draw calls da vista principal (Three info) | 259 | 219 |
| Triângulos da vista principal | 520.377 | 598.425 |
| Submissions no frame completo (GL, mediana) | 486 | 416 |
| Triângulos no frame completo | 1.026.096 | 1.180.268 |
| Materiais únicos carregados | 197 | 158 |
| Memória estimada de atributos geométricos | 19,36 MiB | 22,26 MiB |
| Memória estimada de texturas com mipmaps | 84,17 MiB | 111,67 MiB |

Room: 84–85 calls na vista principal, 369–370 no frame completo; 461.921–462.637 triângulos na vista e 1.505.594–1.506.310 no frame completo. 159 materiais, estimativas 22,27 MiB geometria / 119,67 MiB texturas. Heap JS observado nas seis vistas finais: 108,7–134,4 MiB. Essas estimativas não são VRAM total: excluem render targets, environment, sombras, driver e outras alocações. Dados completos em `performance.json` / `before/performance.json`.

## Custo de vegetação, vidro, iluminação e mapas

Ablações temporárias no renderer instalado, sem modificar Core/estado/controllers: 1440×900 BALANCED/AFTERNOON, 70 frames de aquecimento + 240 medidos por caso. Todos os objetos/luzes/maps e métodos de GL restaurados no finally. Apenas instrumento de QA; a versão entregue mantém tudo.

| Caso | Elementos afetados | FPS observado | p95 ms | Calls do frame | Triângulos do frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| Completo inicial | 0 | 26.52 | 51.2 | 416 | 1180268 |
| Sem folhas/caules novos | 4 | 50.35 | 33.4 | 408 | 995016 |
| Sem vidro habitat/Núcleo | 2 | 43.24 | 33.4 | 412 | 1172208 |
| Sem três luzes pontuais | 3 | 45.72 | 33.4 | 416 | 1180268 |
| Sem normal/roughness de cinco materiais | 5 | 45.00 | 33.4 | 416 | 1180268 |
| Completo restaurado | 0 | 40.68 | 33.4 | 416 | 1180268 |

Os controles completos variaram de 26,52 para 40,68 FPS. Isso impede atribuir percentuais precisos de FPS a cada componente ou tratar as ablações como benchmark causal. O primeiro ensaio apenas zerava intensidade de luzes e mantinha seu custo no shader; foi preservado como diagnóstico em `iteration-01/ablation-zero-light.json`, e o ensaio final remove sua visibilidade da coleta de luzes do renderer.

Custos determinados geometricamente: quatro meshes de folhas/caules acrescentam oito submissions e 185.252 triângulos por frame completo; dois meshes transparentes de habitat/Núcleo acrescentam quatro submissions e 8.060 triângulos. Transparência também pode ter custo de overdraw que esses contadores não medem. As três luzes pontuais e os mapas PBR mantêm a mesma geometria/submissions, mas alteram o trabalho de shading. A Room já usa reflexão planar e sombras; os passes explicam a diferença entre a contagem da vista e a de frame completo. HIGH preserva shadow map 4096², BALANCED 2048². Nenhum perfil de tempo GPU isolado foi coletado; gargalos de fill/shader permanecem inferências, não medição direta.

### Otimizações realizadas

- Agrupamento de objetos por material: 13 meshes habitat + 14 praça; folhas não geram um draw call por folha/planta.
- Reuso de materiais/texturas dentro de cada asset, geometria opaca de dupla face em vez de alpha cards para vegetação.
- AO mantido como cor por vértice POINT; remove splits artificiais de cantos sem descartar contato/sombreamento. Faixas planas nos pequenos segmentos de LED substituem tubos desnecessários.
- Não foi introduzida uma nova camada de refração/espelho global. Instancing de folhas não foi usado neste passe: variação de forma e AO estão baked em batches; a opção evita objetos/render calls por planta, embora mantenha custo geométrico visível. Há mapas duplicados entre GLBs, custo declarado.

Habitat final 11.468.968 bytes / 176.084 triângulos / 13 materiais; praça/Núcleo 6.639.440 bytes / 103.246 triângulos / 14 materiais. Teto de QA do habitat ampliado explicitamente de 10 para 12 MB para acomodar acabamento; não é uma aprovação retroativa do limite anterior.

## Escala, câmera e diferenças restantes

Habitat 24 m de diâmetro e 9,455 m de altura no GLB. Praça fonte 14,4 m de diâmetro / 8 m de altura, escala existente 0,46 intacta. Câmeras funcionais, anchors, seleção/hit targets, controlador de Presence e expressão/animação do Agent preservados. Os ângulos adicionais de captura usam o hook visual dev já existente, sem nova lógica de navegação.

A redoma permanece corte de apresentação aberto na frente/topo. Vidro PBR transparente, sem refração/caustics. Vegetação estilizada e estática. Piso acetinado com grain/roughness, sem novo espelho planar da Nave. Quatro Rooms continuam simplificadas; não foram remodeladas para aparentar conclusão de um escopo não autorizado. O habitat ganhou acabamento, mas ainda não reproduz integralmente a iluminação/materialidade fotográfica da referência.

Pipeline, diagnóstico antes da edição, decisões e diferenças detalhadas em `HABITAT_REFINEMENT.md`. Logs de tentativas intermediárias Blender não são evidência de PASS; os exports finais foram validados em staging/public e carregados no app. Nenhum próximo bloco foi iniciado. Aprovação visual final permanece com o usuário.
