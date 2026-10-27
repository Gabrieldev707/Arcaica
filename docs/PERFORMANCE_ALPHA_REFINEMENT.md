# Performance — Alpha refinement

Medição sequencial, sem navegadores de QA concorrentes. 300 frames por configuração após aquecimento. Não houve fallback automático de qualidade. HIGH mantém a fidelidade; BALANCED e PERFORMANCE são escolhas explícitas do usuário.

ANGLE (AMD, AMD Radeon (TM) Graphics (0x000015E7) Direct3D11 vs_5_0 ps_5_0, D3D11)

| Resolução | Perfil | Vista | FPS médio | p95 ms | Draw calls / frame GL | Triângulos / frame GL | Materiais Three | Texturas MiB estimadas |
|---|---|---|---:|---:|---:|---:|---:|---:|
| 1440×900 | PERFORMANCE | PANORAMA | 44.2 | 33.4 | 557 | 773799 | 370 | 94.5 |
| 1440×900 | PERFORMANCE | ROOM | 36.6 | 33.5 | 172 | 380425 | 370 | 94.5 |
| 1440×900 | BALANCED | PANORAMA | 33.8 | 34.0 | 1006 | 1512831 | 370 | 94.5 |
| 1440×900 | BALANCED | ROOM | 28.8 | 50.0 | 766 | 1392110 | 371 | 102.5 |
| 1440×900 | HIGH | PANORAMA | 23.0 | 66.7 | 1586 | 2533657 | 371 | 94.5 |
| 1440×900 | HIGH | ROOM | 18.8 | 83.1 | 1037 | 2031800 | 364 | 102.5 |
| 2560×1440 | BALANCED | PANORAMA | 18.9 | 66.7 | 1004 | 1512831 | 370 | 94.5 |
| 2560×1440 | BALANCED | ROOM | 10.7 | 133.5 | 760 | 1393754 | 373 | 102.5 |
| 2560×1440 | HIGH | PANORAMA | 10.7 | 149.8 | 1586 | 2528853 | 363 | 94.5 |
| 2560×1440 | HIGH | ROOM | 7.1 | 200.2 | 1024 | 2021712 | 364 | 102.5 |
| 1440×900 | PERFORMANCE | ACADEMY | 31.7 | 50.0 | 343 | 565917 | 370 | 94.5 |
| 1440×900 | PERFORMANCE | WORKSHOP | 32.0 | 49.9 | 242 | 455473 | 362 | 94.5 |
| 1440×900 | PERFORMANCE | AGENTS | 59.0 | 16.9 | 41 | 50980 | 389 | 94.5 |
| 1440×900 | BALANCED | ACADEMY | 24.9 | 50.3 | 798 | 1306169 | 370 | 94.5 |
| 1440×900 | BALANCED | WORKSHOP | 29.6 | 50.0 | 724 | 1223995 | 362 | 94.5 |
| 1440×900 | BALANCED | AGENTS | 39.8 | 33.5 | 91 | 94643 | 399 | 94.5 |
| 1440×900 | HIGH | ACADEMY | 17.2 | 83.3 | 1207 | 2119291 | 371 | 94.5 |
| 1440×900 | HIGH | WORKSHOP | 18.3 | 83.2 | 1046 | 1938885 | 373 | 94.5 |
| 1440×900 | HIGH | AGENTS | 27.8 | 50.2 | 110 | 116260 | 398 | 94.5 |

## Custo por efeito

Remoção de um efeito por vez em HIGH / 1440×900, 180 frames após aquecimento. Resultados não aditivos: transparência altera passes; sombras, reflexos e ambiente se influenciam. Baseline repetido revela deriva.

| Efeito retirado | FPS médio | p95 ms | Objetos ocultos |
|---|---:|---:|---:|
| FULL | 23.0 | 50.6 | 0 |
| GLASS | 33.8 | 33.6 | 28 |
| SHADOWS | 24.2 | 50.5 | 0 |
| AO | 21.1 | 66.7 | 0 |
| BLOOM | 25.1 | 50.1 | 0 |
| ENVIRONMENT | 24.4 | 50.2 | 0 |
| VEGETATION | 24.9 | 50.2 | 15 |
| SHADERS | 25.1 | 50.1 | 21 |
| PARTICLES | 24.7 | 50.2 | 1 |
| PROPULSION | 24.5 | 50.1 | 8 |
| ANIMATION | 24.5 | 50.1 | 0 |
| DOORS | 24.5 | 50.1 | 5 |
| STARS | 24.9 | 50.1 | 1 |
| REFLECTIONS | 24.3 | 50.2 | 1 |
| SUPPORT_BOTS | 26.0 | 50.1 | 1 |
| FULL_REPEAT | 25.2 | 50.1 | 0 |

Memória de texturas = estimativa RGBA + mipmaps; geometria = atributos/índices. Não representa VRAM total. Render targets, environment, shadows e driver ficam fora dessa aproximação. Heap JS, buffer e informações completas estão nos JSON. Draw calls GL incluem passes de sombra/reflexo; renderer.info é contabilizado separadamente. Nenhuma meta de 60 FPS foi presumida como atingida. Os materiais contabilizados incluem assets carregados e faces inativas; não são todos desenhados simultaneamente. Vidro/transparência e passes de sombra são os principais custos observados. As ablações incluem variação temporal; remover bots e obter FPS menor não prova custo negativo. Esses números não devem ser somados como custos independentes.

## Preview do Drone auxiliar

300 frames a 1440×900: 38.6 FPS na baia técnica, com perfil gráfico selecionado pelo usuário no app. O ajuste afetou somente câmera/enquadramento; o QA verificou também resize, zoom extremo e arraste.

Vidro envolve transparência e passes; sombras e reflexos elevam submissões, AO aumenta custo de tela e a cena mantém muitas texturas carregadas. Ablações individuais variam no tempo e não são aditivas. Contagens de materiais/texturas do renderer incluem assets carregados e peças ocultas; não equivalem a draw calls efetivos ou VRAM. Heap e driver não são medida completa de memória gráfica.
