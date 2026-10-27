# QA — Setor Alpha / acabamento

Escopo: app real em Vite/Chrome instalado, com WebGL/GPU. Não é qualificação Tauri nativa. Nenhum provider ou serviço externo foi conectado.

## Verificações

- build: PASS
- types: PASS
- lint: PASS
- nucleus: PASS
- rooms: PASS
- foundation: PASS
- alpha: PASS
- agent-finish: PASS
- finish-assets: PASS
- assets: PASS

Testes locais: 16 Núcleo + 14 Rooms + 3 fundação + 8 apresentação/contratos + 4 locomoção = 45. Verificação dos assets: manifest inteiro e oito kits estruturais novos, além do shell das Rooms no QA global.

- Fundação: PASS (32 verificações; `review/alpha-finish/foundation/ui-qa.json`).
- Contraste e foco: PASS (3 verificações; `review/alpha-finish/foundation-review.json`).
- Vida e pausa: PASS (7 verificações; `review/alpha-finish/life-qa.json`).
- Perfis gráficos: PASS (3 verificações; `review/alpha-finish/runtime-contract-qa.json`).
- Zoom/navegação: PASS (11 verificações; `review/alpha-finish/navigation-qa.json`).
- Rotinas: PASS (7 verificações; `review/alpha-finish/routine-qa.json`).
- Portas: PASS (5 verificações; `review/alpha-finish/doors-qa.json`).
- Capturas: PASS (10 verificações; `review/alpha-finish/capture.json`).
- Galeria: PASS (4 verificações; `review/alpha-finish/gallery-qa.json`).

Regressões dos Blocos 01–03 (93 verificações: 27 + 29 + 37): PASS. As assertions originais foram mantidas; o harness inclui a confirmação de pausa aprovada.

Arquivos protegidos: 84 hashes anteriores de GLB/Blender/fontes históricas e Core/Núcleo/Rooms permanecem idênticos. Não há novo controller operacional, Room ou entidade.

## Performance

Hardware/backend: ANGLE (AMD, AMD Radeon (TM) Graphics (0x000015E7) Direct3D11 vs_5_0 ps_5_0, D3D11).

| Resolução | Perfil | Vista | FPS médio | p95 ms | Draw calls/frame completo | Triângulos/frame completo | Materiais | Texturas |
|---|---|---|---:|---:|---:|---:|---:|---:|
| 1440×900 | PERFORMANCE | PANORAMA | 60.00 | 16.80 | 353 | 727453 | 281 | 36 |
| 1440×900 | PERFORMANCE | ROOM | 58.25 | 16.80 | 134 | 498219 | 281 | 36 |
| 1440×900 | BALANCED | PANORAMA | 42.26 | 33.40 | 634 | 1414847 | 281 | 36 |
| 1440×900 | BALANCED | ROOM | 40.18 | 33.40 | 506 | 1575764 | 282 | 39 |
| 1440×900 | HIGH | PANORAMA | 30.56 | 50.00 | 1003 | 2506475 | 282 | 39 |
| 1440×900 | HIGH | ROOM | 25.97 | 50.10 | 707 | 2435982 | 283 | 42 |
| 2560×1440 | BALANCED | PANORAMA | 18.18 | 66.70 | 634 | 1414847 | 281 | 36 |
| 2560×1440 | BALANCED | ROOM | 16.38 | 66.80 | 507 | 1580500 | 282 | 39 |
| 2560×1440 | HIGH | PANORAMA | 15.29 | 83.40 | 1003 | 2506475 | 282 | 39 |
| 2560×1440 | HIGH | ROOM | 11.51 | 116.60 | 709 | 2445454 | 283 | 42 |

Geometry attribute bytes + RGBA texture estimates including mipmaps. Not total VRAM; environment/render targets/driver/shadow overhead excluded. Full-frame GL submissions counted separately from Three renderer.info.

Geometria estimada: 21.60 MiB. Texturas RGBA estimadas: 107.92–131.92 MiB. Não é medição total de VRAM.

## Ablação de efeitos

Sequential HIGH 1440×900 Panorama, 180 frames after 35 warm-up frames. Remove one effect at a time; not an additive or GPU-isolated timing. ANIMATION uses reduced-motion and includes all affected visuals; REFLECTIONS hides managed planar reflector meshes but does not remove environment reflections. Glass cost includes changed visibility and transmission-buffer passes. Repeated baseline shows drift.

| Efeito omitido | ms/frame | FPS |
|---|---:|---:|
| FULL | 31.67 | 31.58 |
| GLASS | 22.96 | 43.55 |
| SHADOWS | 30.18 | 33.13 |
| AO | 30.09 | 33.23 |
| BLOOM | 30.46 | 32.83 |
| ENVIRONMENT | 30.93 | 32.34 |
| VEGETATION | 31.85 | 31.40 |
| SHADERS | 36.11 | 27.69 |
| PARTICLES | 39.72 | 25.18 |
| PROPULSION | 35.09 | 28.50 |
| ANIMATION | 33.05 | 30.25 |
| REFLECTIONS | 31.85 | 31.40 |
| FULL_REPEAT | 32.41 | 30.86 |

Há variação relevante entre rodadas no dispositivo em uso. O FPS é observação desta execução, não garantia de taxa estável nem comparação controlada entre versões. As rodadas intermediárias estão preservadas em iterations. Não somar as diferenças: visibilidade, overdraw e passes interagem; a carga do dispositivo também pode variar. Valores negativos são ruído/variação. ANIMATION utiliza movimento reduzido. REFLECTIONS suspende os reflectors planares visíveis; environment continua ativo. HIGH mantém transmissão, sombras e reflexos; não houve downgrade automático.

## Inspeção visual e limites

Capturas reais em 2560×1440 de Panorama, habitat, praça, Núcleo, Command, Agent, vegetação e Focus. Acessos foram capturados em 1920×1080. Vídeos reais do Command e da aproximação ao airlock. Close-ups usam a câmera de inspeção temporária; zoom de produção permanece limitado.

O teste da porta posiciona um Agent existente temporariamente perto do acesso e restaura sua posição; não adiciona uma rota autônoma ao produto. Abertura, permanência e fechamento foram observados sem mudanças no Command state.

Durante a iteração foram encontrados e corrigidos pivôs Blender com sinal invertido. O QA anterior apenas encontrava uma parede; o teste final exige o plano correto do fechamento e o alinhamento dos cinco caminhos. A evidência anterior está preservada em `asset-qa-before-orientation-fix.json`.

O watcher Vite caiu com EBUSY ao observar vídeo em gravação no Windows. Artefatos de review foram excluídos da observação e os checks afetados foram repetidos. A falha de ambiente está preservada em `iterations/qa-server-watch-failure.json`.

Na última iteração, o solo dos canteiros foi separado em 13 mm do plano da borda no Blender e reexportado, eliminando z-fighting; o QA exige essa folga. A atualização óptica dos Agents agora ocorre após a inclinação do corpo e antes do render, com contrainclinação observada no vídeo. Os dois harnesses locais passaram a usar diretórios de compilação distintos, eliminando uma corrida de leitura de arquivo durante testes paralelos. As falhas anteriores permanecem nas iterations.

A referência ainda tem maior densidade de detalhes e vegetação mais fotográfica; os interiores das quatro outras Rooms continuam simplificados. Environment é um rig de Lightformers/PMREM local, não HDRI fotográfico. Vidro usa transmissão somente onde o perfil HIGH a prevê, com Fresnel nos grandes painéis. Borboletas retiradas temporariamente. Sem novos blocos.
