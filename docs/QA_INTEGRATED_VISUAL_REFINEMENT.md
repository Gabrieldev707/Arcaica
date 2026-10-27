# QA — Refinamento integrado de Arcádia

Data: 2026-10-03. Aplicação real local, Chrome/GPU AMD Radeon integrada, ANGLE Direct3D11. Escopo: Blender/R3F/UI do habitat existente. Não é qualificação nativa Tauri nem aprovação estética do usuário. Nenhum novo bloco funcional foi iniciado.

## Entrega e inspeção

Galeria `review/integrated-refinement/comparison.html`: sete pares antes/depois reais em 2560×1440, HIGH/AFTERNOON, mesma câmera: Panorama, redoma, praça, Núcleo, piso, vegetação e Centro de Comando. Antes provém do passe anterior, confirmado byte-idêntico pelo baseline; não é concept art nem render Blender. Capturas finais novas inspecionadas, inclusive close-up do Agent. QA de Presence e permissões também produz imagens BALANCED. Close-up final do Agent e borboletas ativas são HIGH. Vídeo local registra a aplicação em movimento, sem composição artificial.

Blender: dois assets autorizados refinados e publicados com `.blend` correspondente; praça com diâmetro exatamente +12%, sem alterar altura ou posições lógicas. Texturas PBR locais, encaixes, iluminação arquitetônica, vegetação e acabamentos. R3F: energia derivada de Core, hover/LED/microanimação, quatro borboletas instanciadas, bloom/SMAA HIGH, reflexos e iluminação. Front-end: vidro/tipos/spacing/alinhamento das superfícies existentes; sidebar/dock/opacidade/contraste preservados.

## Verificações executadas

| Verificação | Resultado / evidência |
| --- | --- |
| Build TypeScript/Vite | PASS, saída 0; `build.log` |
| Lint | PASS, saída 0, sem warnings; `lint.log` |
| Testes locais Núcleo / Rooms / apresentação | 16 + 14 + 3 = **33 PASS**, zero falhas; `tests-*.log` |
| Regressão dos Blocos 01–03 | 27 + 29 + 37 = **93 checks PASS**; `regression/run.json` |
| Fundação visual | **32 registros PASS**, incluindo capturas/overflow; `foundation/ui-qa.json` |
| Revisão da fundação | **3 casos PASS**: scroll contextual, foco/atalhos da confirmação de pausa, contraste real de ações 4,5:1 nos limites de vidro/temas; `foundation-review-qa.json` |
| Vida ambiental e projeção operacional | **7 checks PASS**; `life-qa.json` |
| Capturas finais | Seis vistas sem overflow, Command/Back validado, zero erros de página e requests externas; `screenshots/qa.json` |
| Close-up / movimento real | HIGH 2560×1440, Agent localizado pelos bounds reais, vídeo 1280×720, zero erros; `detail-qa.json` |
| Galeria antes/depois | PASS: 14 PNGs 2560×1440, slider, seis linhas de métricas, vídeo e todos os recursos locais com HTTP 200; `gallery-qa.json` |
| Assets / escala / PBR / transparência / AO / batching | PASS staging/publicação; `staging-qa.json`, `assets-qa.json` |
| Validador original dos cinco assets | PASS, incluindo os 14 arquivos protegidos; `all-assets-qa.json` |
| Preservação adicional | **28 arquivos byte-idênticos ao baseline**, incluindo Core, App/prefs/NucleusSurface, Agent/Command/Campus/Terra e Final Art Pass; `assets-qa.json` |
| Registro final | 28 de 34 arquivos baseline preservados; seis alterações visuais autorizadas listadas, hashes antes/depois; `final-hashes.json` |
| Funções preservadas literalmente | **6**: `useAsset`, `CanonicalHabitat`, `SpaceVista`, `CameraRig`, `LabelProjection`, `Nucleus`; `assets-qa.json` |

Regressão conserva asserts dos harnesses anteriores e redireciona apenas outputs. A adaptação já aprovada da confirmação de Emergency Pause continua no Bloco 02. Cobertura funcional inclui intenção→plano→ASK→aprovação→execução→eventos→conclusão, ALLOW/ASK/DENY, Presence canônica, troca de Rooms/background, permissão dentro da Room e em outra tela, Focus/Room/Back. Nenhum mock/entidade/controller novo foi criado.

O teste ambiental amostra transforms/uniforms do renderer instalado e o snapshot de Command: energia, asas, head/flippers/hover mudam sem alteração operacional. Reduced motion congela a animação adicional e idle. ASK pendente aparece no Inbox existente do Centro de Comando e deriva WAITING no Panorama. Emergency Pause deriva PAUSED/âmbar com energia estacionária; somente a retomada explícita existente restaura movimento. PERFORMANCE mostra duas borboletas; demais presets quatro. Não há probe controlador no produto.

Primeiro ensaio MSAA/HDR rejeitado após blocos pretos com reflexos no AMD; versão final usa SMAA e foi recapturada. Erros iniciais do novo harness de seletores foram corrigidos sem alterar lógica operacional. Diagnósticos `life-failure.*` são históricos deste ensaio e não representam o resultado final. A captura inicial de close-up estava obstruída; captura final usa bounds reais dentro da Room.

Build: JS 1.501,54 kB / 446,88 kB gzip; CSS 63,13 / 12,04 kB gzip. Warning de chunk >500 kB permanece visível. Workspace sem Git; nenhum reset/clean/commit ou processo do usuário interrompido.

## Performance real antes/depois

300 frames ativos por caso, mesma resolução/preset, sem Blender ou QA concorrente na GPU. Baseline de performance foi coletado nesta rodada antes das alterações, distinto do histórico anterior. Todas as métricas são amostras temporais desta máquina. Full-frame contabiliza submits GL de sombras, reflexão e pós-processamento; a contagem da vista principal exclui esses passes.

| Viewport / preset | Vista | FPS antes → depois | p95 depois (ms) | Draw calls completos | Triângulos completos |
| --- | --- | ---: | ---: | ---: | ---: |
| 1440×900 BALANCED | Panorama | 43,69 → 36,37 | 49,9 | 442 | 1.138.048 |
| 1440×900 BALANCED | Centro de Comando | 31,64 → 30,82 | 50,0 | 386 | 1.437.876 |
| 2560×1440 BALANCED | Panorama | 28,80 → 26,63 | 50,2 | 442 | 1.138.048 |
| 2560×1440 BALANCED | Centro de Comando | 17,65 → 17,01 | 66,9 | 389 | 1.439.096 |
| 2560×1440 HIGH | Panorama | 32,09 → 19,27 | 66,7 | 709 | 1.717.581 |
| 2560×1440 HIGH | Centro de Comando | 19,48 → 12,09 | 116,7 | 505 | 1.878.977 |

**A meta ilustrativa de 60 FPS não foi atingida.** Qualidade HIGH foi mantida; o custo de HDR/bloom/SMAA/reflexo adicional é explícito. BALANCED mantém os novos assets/energia/hover/borboletas, com os efeitos documentados em menor quantidade. Não houve mudança silenciosa de DPR, sombra ou resolução para alcançar números melhores. A amostra anterior de HIGH pode superar BALANCED por variação de execução; não é garantia de que HIGH seja mais barato.

Vista principal: Panorama 244 calls / 579.415 tris BALANCED, 245 / 579.511 HIGH; Centro de Comando 92–95 / 439.667–440.887 BALANCED, 96 / 440.983 HIGH. Cena: 182–184 materiais únicos e 35–41 objetos de textura. Geometria aproximada 22,20–22,21 MiB; texturas da cena 111,67–135,67 MiB; JS heap amostrado 106–132 MiB.

Memória não é VRAM total: inclui estimativa de attributes/indices e RGBA de texturas/mipmaps; texturas clonadas podem compartilhar dados. Exclui ambiente/render targets/sombras/driver. Em HIGH 2560×1440, apenas os dois buffers HDR do composer e dois de SMAA somam nominalmente ~112,5 MiB de cor; mip buffers/bright do bloom somam ~25,8 MiB. Depth/shadows/reflexos ficam além disso. Alocação nominal, não leitura de VRAM do sistema. Dados completos: `performance.json` e `before/performance.json`.

## Custos isolados e gargalos

Ablação visual de QA, Panorama 1440×900 BALANCED/AFTERNOON: 70 frames warmup + 240 amostrados por caso; objetos/luzes/maps e métodos GL restaurados ao final, sem alterar Core ou versão entregue.

| Caso | Afetados | FPS | p95 ms | Draw calls completos | Triângulos completos |
| --- | ---: | ---: | ---: | ---: | ---: |
| Completo inicial | 0 | 32,14 | 49,6 | 442 | 1.138.048 |
| Sem folhas/caules do habitat/praça | 6 | 31,72 | 50,0 | 430 | 1.013.916 |
| Sem vidro habitat/sleeve | 2 | 41,50 | 33,4 | 438 | 1.129.988 |
| Sem luzes pontuais | 3 | 38,81 | 33,6 | 442 | 1.138.048 |
| Sem normal/roughness de superfícies | 5 | 35,30 | 50,0 | 442 | 1.138.048 |
| Completo restaurado | 0 | 31,86 | 50,0 | 442 | 1.138.048 |

Vegetação nova custa 12 submits / 124.132 tris por frame nesta vista; vidro 4 submits / 8.060 tris, além de overdraw não quantificado. Luzes/maps alteram trabalho de shading sem mudar geometria. A ablação indica custo perceptível de transparência/luz/PBR e os presets medem o custo combinado de HIGH. Não houve profiling de tempos GPU por pass, e a ordem/carga impede atribuir percentuais causais precisos.

Otimizações: material batching (14 meshes habitat / 15 praça), AO POINT preservado, fronds contínuas com menos triângulos que as pinnae anteriores, folhas opacas de dupla face, borboletas em dois draws, glows analíticos leves, bloom apenas HIGH, reflexo da praça 256². Não se aplicou fallback automático novo. Folhas/Agents ainda repetem alguns materiais e há mapas duplicados entre GLBs, oportunidades futuras documentadas.

## Assets finais e diferenças restantes

| Asset | Fonte (m) | Bytes GLB | Triângulos | Materiais / texturas / imagens |
| --- | --- | ---: | ---: | --- |
| Habitat | 24 × 9,455 × 24 | 11.899.364 | 174.863 | 14 / 15 / 10 |
| Praça/Núcleo | 16,128 × 8 × 16,128 | 6.034.140 | 81.445 | 15 / 12 / 9 |

Não se afirma equivalência à prancha: quatro Rooms permanecem simplificadas; vidro sem refração/caustics; iluminação rasterizada; folhagem estilizada estática; borboletas ambientais; Núcleo sem volumetria de fluido. Agent conserva a ampliação de leitura espacial existente, source de ~28 cm e escala visual de ~71 cm na Room. Corte da redoma e câmera aprovados mantidos.

Paleta/helpers/pipeline, presenter de Presence/hover e sistema glass estão reutilizáveis. Decisões detalhadas em `INTEGRATED_VISUAL_REFINEMENT.md`. O escopo visual solicitado foi implementado e verificado; a decisão de continuidade e aprovação estética pertence ao usuário. Nenhum próximo bloco iniciado.
