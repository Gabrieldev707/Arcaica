# Performance — consolidação Alpha

04/10/2026. Chrome instalado/headless com GPU AMD Radeon integrada via ANGLE/D3D11. Vite local; não é qualificação Tauri nativa. 300 frames após aquecimento em cada vista. Perfis manuais; não houve downgrade automático.

| Resolução | Perfil | Vista | FPS médio | P95 ms | Draws quadro completo | Triângulos quadro completo | Materiais residentes | Texturas GL |
|---|---|---|---:|---:|---:|---:|---:|---:|
| 1440×900 | PERFORMANCE | PANORAMA | 56.88 | 18.20 | 388 | 704327 | 312 | 48 |
| 1440×900 | PERFORMANCE | ROOM | 56.76 | 18.20 | 138 | 438139 | 312 | 48 |
| 1440×900 | BALANCED | PANORAMA | 39.26 | 36.30 | 694 | 1396503 | 312 | 67 |
| 1440×900 | BALANCED | ROOM | 32.96 | 36.30 | 581 | 1513312 | 313 | 72 |
| 1440×900 | HIGH | PANORAMA | 28.95 | 53.60 | 1120 | 2456321 | 313 | 83 |
| 1440×900 | HIGH | ROOM | 23.35 | 70.90 | 830 | 2318860 | 314 | 88 |
| 2560×1440 | BALANCED | PANORAMA | 19.68 | 70.60 | 694 | 1396503 | 312 | 71 |
| 2560×1440 | BALANCED | ROOM | 15.36 | 89.40 | 582 | 1518048 | 313 | 76 |
| 2560×1440 | HIGH | PANORAMA | 12.08 | 145.20 | 1120 | 2456321 | 313 | 83 |
| 2560×1440 | HIGH | ROOM | 10.91 | 177.70 | 834 | 2330060 | 314 | 88 |

Draws/triângulos completos contam submissions GL, incluindo sombras, transmissão, reflexos e pós-processamento. O contador renderer.info isolado é menor e não representa custo total. A cena possui ~22,21 MiB de atributos geométricos e ~145,42–169,42 MiB de texturas RGBA estimadas, incluindo mipmaps dos mapas residentes. Heap observado ~124–147 MiB. Não é VRAM total: targets HDR, profundidade, shadow maps, driver e environment não estão incluídos nessa estimativa. Contagem de materiais cobre objetos residentes, inclusive habitat montado mas oculto no preview.

## Interiores e preview — 1440×900

| Perfil | Vista | FPS médio | P95 ms | Draws completos | Triângulos completos |
|---|---|---:|---:|---:|---:|
| PERFORMANCE | ACADEMY | 53.57 | 35.00 | 258 | 589083 |
| PERFORMANCE | WORKSHOP | 53.35 | 35.00 | 163 | 446163 |
| PERFORMANCE | AGENTS | 56.66 | 18.20 | 27 | 26056 |
| BALANCED | ACADEMY | 37.94 | 36.10 | 573 | 1288015 |
| BALANCED | WORKSHOP | 42.45 | 36.10 | 487 | 1152631 |
| BALANCED | AGENTS | 56.53 | 18.20 | 62 | 44699 |
| HIGH | ACADEMY | 22.46 | 70.60 | 908 | 2238815 |
| HIGH | WORKSHOP | 27.30 | 70.40 | 753 | 1972553 |
| HIGH | AGENTS | 56.54 | 18.30 | 75 | 49540 |

## Ablação dos efeitos — HIGH 1440×900 Panorama

Cada linha remove um efeito temporariamente no harness, depois restaura. 180 frames após 35 de aquecimento. Sem writes no Core. Valores não são aditivos nem tempos GPU isolados; diferença negativa indica quadro mais rápido.

| Efeito retirado | Quadro médio ms | FPS | Diferença para FULL ms | Objetos ocultos |
|---|---:|---:|---:|---:|
| FULL | 36.10 | 27.70 | 0.00 | 0 |
| GLASS | 20.52 | 48.74 | -15.58 | 21 |
| SHADOWS | 31.84 | 31.41 | -4.26 | 0 |
| AO | 29.84 | 33.51 | -6.26 | 0 |
| BLOOM | 35.24 | 28.38 | -0.86 | 0 |
| ENVIRONMENT | 30.37 | 32.93 | -5.73 | 0 |
| VEGETATION | 33.13 | 30.18 | -2.96 | 14 |
| SHADERS | 31.89 | 31.36 | -4.21 | 17 |
| PARTICLES | 37.41 | 26.73 | 1.31 | 1 |
| PROPULSION | 39.19 | 25.52 | 3.09 | 8 |
| ANIMATION | 32.98 | 30.32 | -3.12 | 0 |
| REFLECTIONS | 32.07 | 31.18 | -4.02 | 1 |
| FULL_REPEAT | 37.42 | 26.72 | 1.33 | 0 |

Vidro/transmissão é o principal custo, seguido de resolução/targets, sombras e AO. FULL_REPEAT evidencia deriva: o custo aparente negativo de partículas/propulsão não significa aceleração causada por esses efeitos. ANIMATION usa reduced-motion e congela todos os visuais afetados; não isola apenas o robô. SHADERS oculta energia/propulsão/contatos, não desliga todos os shaders do app. Environment é PMREM local; não houve download de HDRI.

## Otimização e diferenças

- Assets utilitários: instancing por material; dois docks, dois totens e quatro junções sem entidades novas. Estrelas em um draw; removeu-se o campo antigo duplicado.
- Vegetação: três grupos compostos, seis plantas HIGH/BALANCED e três PERFORMANCE. Kits/glass e texturas são compartilhados. Frustum culling do Three preservado.
- Command: menos duas cadeiras, −8.928 triângulos; parâmetros espaciais aprovados idênticos. Academia/Oficina em 7/9 batches.
- HIGH mantém vidro com transmissão, AO e reflexos; BALANCED conserva AO mais leve e vidro Fresnel; PERFORMANCE remove pós-processamento/sombras. Não foi reduzida fidelidade silenciosamente.
- Meshopt/Draco/KTX2/atlas adicionais não foram aplicados: profiling aponta fill-rate/transmissão e efeitos como gargalos, compressão de download não resolve frame time. Mapas locais PBR atuais e loader intactos. Uma otimização futura de texturas precisa preservar qualidade/decodificação nos três perfis, sem instalar decoder apenas por checklist.
- Comparação antiga é observacional: BALANCED Panorama anterior ~42,26 FPS; atual 39.26. HIGH 2560 permanece abaixo de 60 e exige GPU mais forte ou escolha consciente de perfil.

Dados brutos: review/alpha-consolidation/performance.json, interior-performance.json, effect-costs.json.
