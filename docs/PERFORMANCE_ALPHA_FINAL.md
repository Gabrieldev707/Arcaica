# Performance — Alpha Final

Medições frescas da versão óptica v3, 04/10/2026. Chrome headless/WebGL2, backend **ANGLE (AMD, AMD Radeon (TM) Graphics (0x000015E7) Direct3D11 vs_5_0 ps_5_0, D3D11)**. Aplicação Vite DEV real, não benchmark do executável Tauri ou de build servido em produção. Nenhum teste GPU concorrente; capturas/testes encerrados antes da amostragem. Perfis manuais, sem downgrade automático.

300 frames por vista após aquecimento20 frames + espera de3s; 19 vistas. Animações normais ativas; fase do dia/pose não foram fixadas entre todas as amostras. FPS deriva da média de requestAnimationFrame, P95 usa a distribuição de frame times. Não é medição GPU isolada ou garantia de FPS em outra máquina.

## Panorama e Centro de Comando

| Resolução | Perfil | Vista | FPS médio | P95 ms | Draws / quadro completo | Triângulos / quadro completo |
|---|---|---|---:|---:|---:|---:|
| 1440×900 | PERFORMANCE | PANORAMA | 56.78 | 32.90 | 381 | 589.349 |
| 1440×900 | PERFORMANCE | ROOM | 36.36 | 33.70 | 124 | 323.079 |
| 1440×900 | BALANCED | PANORAMA | 30.72 | 50.00 | 685 | 1.170.951 |
| 1440×900 | BALANCED | ROOM | 22.87 | 50.70 | 550 | 1.131.700 |
| 1440×900 | HIGH | PANORAMA | 26.20 | 50.20 | 1.098 | 1.986.137 |
| 1440×900 | HIGH | ROOM | 17.11 | 83.40 | 776 | 1.692.258 |
| 2560×1440 | BALANCED | PANORAMA | 16.50 | 82.50 | 685 | 1.170.951 |
| 2560×1440 | BALANCED | ROOM | 10.29 | 133.30 | 550 | 1.131.700 |
| 2560×1440 | HIGH | PANORAMA | 11.04 | 133.00 | 1.098 | 1.986.137 |
| 2560×1440 | HIGH | ROOM | 6.40 | 216.50 | 776 | 1.692.258 |

## Academia, Oficina e preview

| Resolução | Perfil | Vista | FPS médio | P95 ms | Draws / quadro completo | Triângulos / quadro completo |
|---|---|---|---:|---:|---:|---:|
| 1440×900 | PERFORMANCE | ACADEMY | 39.22 | 33.40 | 243 | 453.025 |
| 1440×900 | PERFORMANCE | WORKSHOP | 40.91 | 33.50 | 152 | 352.365 |
| 1440×900 | PERFORMANCE | AGENTS | 60.00 | 17.00 | 27 | 26.056 |
| 1440×900 | BALANCED | ACADEMY | 28.80 | 50.00 | 550 | 1.033.391 |
| 1440×900 | BALANCED | WORKSHOP | 26.91 | 50.10 | 470 | 940.367 |
| 1440×900 | BALANCED | AGENTS | 57.88 | 17.20 | 62 | 44.699 |
| 1440×900 | HIGH | ACADEMY | 15.89 | 83.50 | 861 | 1.711.547 |
| 1440×900 | HIGH | WORKSHOP | 16.38 | 83.40 | 712 | 1.528.785 |
| 1440×900 | HIGH | AGENTS | 45.56 | 33.40 | 75 | 49.540 |

AGENTS é o preview com a geometria do habitat mantida em memória, mas invisível. Não comparar seu FPS diretamente com o Panorama como custo isolado dos Agents.

## Materiais, memória e passes

Inventário do scene graph: **303–322 materiais únicos**, 34–37 objetos de textura. Estimativas: geometria **17.01–17.23 MiB**, texturas **94.50–102.50 MiB**. Não equivalem a VRAM total: excluem HDR/environment, render targets, shadow/transmission buffers, driver e outras alocações. JS heap aparece nos JSONs quando Chrome disponibiliza.

Os draws/triângulos da tabela contam chamadas WebGL reais durante o quadro inteiro, incluindo shadows/transmission/reflections. renderer.info registra separadamente o passe principal; múltiplos passes redesenham a mesma geometria. Não tratar triângulos por quadro como número de triângulos únicos do asset.

## Custo dos efeitos

HIGH1440×900 Panorama, 180 frames após35 frames de aquecimento para cada ablação, sequência única. Δ positivo representa quadro mais curto ao remover o efeito; Δ negativo representa quadro mais lento naquela amostra. Baseline inicial **50.56ms**, repetido **43.15ms** (diferença **-7.41ms**). Essa deriva limita inferências de diferenças pequenas. Custos não são aditivos e não isolam GPU de CPU/driver.

| Ablação | Quadro médio ms | FPS | Δ ms vs FULL | Escopo / limite |
|---|---:|---:|---:|---|
| FULL | 50.56 | 19.78 | 0.00 | Baseline com todos os efeitos |
| GLASS | 36.85 | 27.14 | 13.70 | Todos os meshes Glass, incluindo visores; muda overdraw/passe de transmissão |
| SHADOWS | 40.65 | 24.60 | 9.91 | Shadow map desabilitado; manteve demais efeitos |
| AO | 37.13 | 26.93 | 13.43 | GTAO desabilitado |
| BLOOM | 39.27 | 25.47 | 11.29 | Bloom desabilitado |
| ENVIRONMENT | 38.24 | 26.15 | 12.31 | PMREM environment removido; rig direto permanece |
| VEGETATION | 38.70 | 25.84 | 11.85 | Meshes Leaf/Botanical/Stem ocultados |
| SHADERS | 39.54 | 25.29 | 11.02 | Energy / HoverWake / contato ocultados; não é custo de todo GLSL/PBR |
| PARTICLES | 45.28 | 22.09 | 5.28 | Oculta EnergyInnerPulse; não há sistema de partículas separado |
| PROPULSION | 45.83 | 21.82 | 4.72 | HoverWake ocultado |
| ANIMATION | 41.02 | 24.38 | 9.54 | prefers-reduced-motion; congela todos os visuais afetados |
| DOORS | 41.57 | 24.05 | 8.98 | Folhas ocultadas; atualização CPU/proximidade continua |
| STARS | 46.85 | 21.34 | 3.70 | Campo de estrelas ocultado; Terra/Lua/meteoro permanecem |
| REFLECTIONS | 53.33 | 18.75 | -2.78 | Meshes ManagedReflection ocultados; environment permanece |
| FULL_REPEAT | 43.15 | 23.18 | 7.41 | Baseline com todos os efeitos |

GLASS inclui materiais transparentes além da redoma, e muda o passe global de transmissão. DOORS mede ocultação gráfica das folhas, não custo total do controller visual. ANIMATION afeta também energia/atmosfera. PARTICLES foi mantido como nome histórico do harness, mas nesta versão é a faixa shader interna de energia: não afirmar partículas que não existem.

## Perfis e escolhas conscientes

- HIGH: shadow4096, GTAO20samples/meia resolução, Bloom.085, SMAA/AgX, transmissão física nos acessos, reflexão planar local256px/raio5.1m.
- BALANCED: shadow2048, GTAO10samples/35%, Bloom.04, SMAA/AgX, Fresnel e PBR; sem reflexão planar da praça.
- PERFORMANCE: sem pós-passes GTAO/Bloom/shadow, Fresnel/environment reduzido, menos pares de vegetação. Sem redução automática baseada em FPS.

Vidro físico irrestrito no guarda-corpo distorceu o piso durante a inspeção. Redoma/guarda-corpo permanecem Fresnel fino em todos os perfis por composição; transmissãoHIGH é comprovada nos acessos. Cadência de hover/pausa não muda material ou perfil. Instancing de portas/acessos/plantas, lotes por material, compartilhamento/dispose de materiais e frustum culling permanecem. O v3 alargou canais sem adicionar triângulos ou batches.

O limite atual é a soma de passes e preenchimento de pixels/transparência/post-processamento, especialmente em2560×1440 e interiores com reflexão. HIGH está abaixo de30FPS em várias vistas; não é um perfil de60FPS nesta máquina. BALANCED também não garante60FPS. O inventário de materiais e geometrias em memória ainda é elevado. Não se declara otimização final de engine.

Draco/Meshopt/KTX2 foram avaliados e não aplicados neste passe. Compressão pode reduzir transferência/memória, mas não elimina passes ou transparência. Não adicionamos decoders remotos nem simplificamos silenciosamente a cena para uma meta arbitrária. LOD histórico e culling não provam custo zero; ablações delimitam apenas os efeitos medidos.

Dados completos: review/alpha-final/performance.json, interior-performance.json, effect-costs.json e checks/final-measurement-run.json.
