# QA — Runtime Final Art Pass

Sessão 2026-10-03/04. Escopo: Nave/redoma/praça/Núcleo/Agent e apresentação dos Blocos 01–03. Nenhuma integração real, nova Room, controller ou fluxo. Aceitação estética permanece com o usuário; este relatório não declara fidelidade integral ou “100% produção”.

## Verificação executada

- Build TypeScript/Vite e lint concluídos com exit 0. Vite mantém aviso de bundle >500 kB; não é erro de build.
- 36 unitários: Núcleo 16, Rooms 14, fundação 3 e perfis/proteção visual 3.
- Regressões 01–03: 27 + 29 + 37 = **93 verificações**, todos os processos exit 0. A adaptação previamente aprovada do harness continua sendo apenas a confirmação da pausa no Bloco 02. Nenhuma assertion antiga removida.
- Fundação: 32 registros e 3 verificações adicionais de contraste/scroll/foco real.
- QA visual: 7 capturas 2560×1440, sem overflow, erro de página ou request externa.
- QA de render: 3 verificações, sete transições de perfil, matrizes de vegetação preservadas fora do centro, recursos de GPU estáveis e Command imutável. Redoma nominal 36,2 m cobrindo o habitat inteiro, recorte frontal em Focus/Room, Back restaurando cobertura.
- Vida ambiental: 7 verificações; hover/head/energia/borboletas, reduced-motion, ASK em outra tela/Room, WAITING/PAUSED, pausa/retomada/DENY derivados do Core, PERFORMANCE com duas borboletas.
- Captura de Agent e vídeo reais, HIGH, foto 2560×1440 e vídeo 1280×720.
- 10 GLBs parseados; escala/metres/Y-up/PBR/animação aprovados pelo QA local. Os 14 arquivos originais protegidos continuam iguais, assim como **40 arquivos do baseline atual**, incluindo contratos/Core/UI e Final Art.
- Após a última correção de HDR nas reflexões, os quatro harnesses de render/vida/detail foram repetidos com exit 0. Regressões funcionais completas ocorreram antes dessa última correção exclusivamente de cor; contratos operacionais não mudaram. Logs separados preservam essa sequência.

Validation completa: true; render final: true. Evidências: 'validation.json', 'render-validation.json', 'runtime-contract-qa.json', 'life-qa.json', 'all-assets-qa.json', logs de build/lint/testes.

## Performance final real

Chrome headless/Vite dev, GPU ANGLE AMD; ANGLE (AMD, AMD Radeon (TM) Graphics (0x000015E7) Direct3D11 vs_5_0 ps_5_0, D3D11). 300 frames por vista, 20 warm-up frames, idle ativo, GPU sem QA/Blender concorrentes controlados por este passe. AUTO de período em NIGHT durante a medição; fotos em AFTERNOON. Não é qualificação nativa Tauri nem benchmark da versão distribuída. Outros processos do usuário não foram encerrados. A câmera/arquitetura mudou; antes/depois não é um teste isolado de um único efeito.

| Resolução | Perfil | Vista | FPS antes | FPS final | p95 ms | Draws/frame completos | Triângulos/frame completos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1440×900 | PERFORMANCE | PANORAMA | 56.08 | 47.25 | 33.4 | 285 | 650512 |
| 1440×900 | PERFORMANCE | ROOM | 40.09 | 36.44 | 33.7 | 117 | 493820 |
| 1440×900 | BALANCED | PANORAMA | 37.50 | 33.27 | 49.9 | 526 | 1261029 |
| 1440×900 | BALANCED | ROOM | 32.20 | 27.74 | 50.1 | 481 | 1598538 |
| 1440×900 | HIGH | PANORAMA | 39.13 | 22.00 | 66.7 | 1054 | 2533700 |
| 1440×900 | HIGH | ROOM | 30.77 | 18.16 | 67.4 | 704 | 2559117 |
| 2560×1440 | BALANCED | PANORAMA | 23.59 | 17.54 | 66.8 | 526 | 1261029 |
| 2560×1440 | BALANCED | ROOM | 15.90 | 13.89 | 83.5 | 484 | 1599758 |
| 2560×1440 | HIGH | PANORAMA | 20.71 | 12.57 | 100.0 | 1054 | 2533700 |
| 2560×1440 | HIGH | ROOM | 14.27 | 8.84 | 149.7 | 708 | 2561053 |

**60 FPS não foi atingido.** HIGH favorece fidelidade e continua caro nesta GPU, particularmente em Room. Nenhum downgrade automático para atingir meta de FPS.

HIGH 2560 Panorama: 220 materiais únicos na cena, 42 objetos de textura, ~25.5 MiB em atributos de geometria e ~131.9 MiB estimados de texturas RGBA/mipmaps. Room: 221 materiais, 45 texturas e ~139.9 MiB de textura. **Não é VRAM total**: estimativas incluem atributos de meshes ocultos e não incluem todos os render targets/HDR environment/shadow maps/driver. JS heap disponível em 'performance.json'; também não representa VRAM.

Draws/triângulos completos são contados nas chamadas GL, incluindo sombras, transmissão, reflexos e pós-processamento. 'renderer.calls' separado representa a passagem principal e pode incluir sua captura de transmissão. Gargalos: captura de transmissão HIGH, reflexos que re-renderizam o mundo, sombras 4096² e fill-rate dos buffers HDR/AO/bloom/SMAA. O problema não é apenas contagem de polígonos.

## Custo individual observado

HIGH 1440×900 Panorama, 180 frames por remoção e 35 de warm-up. Baselines completos: 51.30 / 42.59 ms/frame; deriva 8.70 ms. Intervalo abaixo subtrai cada remoção dos dois baselines: **é sensibilidade observada, não tempo GPU isolado ou custo aditivo**. Valores próximos da deriva, incluindo environment/vegetação/shaders, não permitem um número exato confiável.

| Efeito removido | Frame ms | FPS | Delta observado ms/frame |
| --- | --- | --- | --- |
| GLASS | 29.72 | 33.65 | 12.87 … 21.57 |
| SHADOWS | 38.42 | 26.03 | 4.17 … 12.87 |
| AO | 40.55 | 24.66 | 2.04 … 10.74 |
| BLOOM | 40.55 | 24.66 | 2.04 … 10.74 |
| ENVIRONMENT | 45.37 | 22.04 | -2.78 … 5.93 |
| VEGETATION | 41.94 | 23.84 | 0.65 … 9.35 |
| SHADERS | 42.13 | 23.74 | 0.46 … 9.17 |

Vidro: retirada de cinco meshes/passes de glazing, incluindo mudança de overdraw/refração; não mede transmissão sozinha. Vegetação: folhas/stems e conjunto botânico instanciado, incluindo vasos desse conjunto. Shaders: energia, propulsão/contato e borboletas; sua atualização CPU continua, removemos a contribuição visual/GPU. Environment: PMREM mantido em memória e iluminação retirada; não é seu custo de geração no startup. Todos os snapshots de Command permaneceram idênticos.

## Pipeline e assets

| Asset | Meshes | Triângulos fonte | MB GLB | Materiais |
| --- | --- | --- | --- | --- |
| room-command | 22 | 141095 | 10.57 | 22 |
| agent-canonical | 21 | 18218 | 0.44 | 6 |
| vessel-habitat | 14 | 174863 | 11.90 | 14 |
| nucleus-vessel | 15 | 81445 | 6.03 | 15 |
| nucleus-campus | 4 | 22680 | 0.67 | 4 |
| vessel-hull | 7 | 45232 | 2.41 | 7 |
| vessel-access-kit | 6 | 2256 | 0.12 | 6 |
| vessel-pressure-shell | 5 | 18052 | 0.63 | 5 |
| vessel-dome-front | 4 | 13886 | 0.50 | 4 |
| vessel-botanical-kit | 6 | 2652 | 0.11 | 6 |

As instâncias multiplicam os triângulos apresentados, mas reutilizam buffers/material e reduzem draws. Cinco assets novos somam ~3,8 MB; geometria moderada de arquitetura, sem expansão funcional. Agent/Command/blends originais preservados.

Meshopt offline, atributos reais e roundtrip exato:

| Asset | Atributos avaliados | Economia dos buffers avaliados | Decode CPU Node |
| --- | --- | --- | --- |
| vessel-hull | 21 | 46.9% | 8.53 ms |
| vessel-access-kit | 18 | 42.0% | 0.17 ms |
| vessel-pressure-shell | 13 | 40.2% | 0.57 ms |
| vessel-dome-front | 10 | 41.0% | 0.38 ms |
| vessel-botanical-kit | 17 | 29.4% | 0.08 ms |

Não ativado no runtime; não representa GLB comprimido, browser decode ou ganho de FPS. Draco/KTX2 permanecem desativados conforme justificativa em 'RUNTIME_FINAL_ART.md'.

## Problemas encontrados e resolvidos

1. Primeira exportação de casco usava helper incorreto; corrigida, Blender terminou exit 0.
2. Juntas largas demais no piso; afinadas após capturas de iteração 01.
3. Transmissão na cobertura leitosa; cobertura Fresnel declarada, transmissão HIGH limitada aos guarda-corpos.
4. Matrizes do kit botânico resetavam na recriação de material; reaplicadas em layout commit e verificadas em sete trocas.
5. Recursos de reflexão cresciam por remount; adapter MIT com descarte e pool de câmeras corrigiu.
6. Nova câmera ficava além do antigo culling das borboletas; limite ajustado de 36 para 44 m e teste de movimento repetido.
7. Espera fixa de startup podia observar cena ainda suspensa; harness aguarda assets reais/telemetria, sem relaxar assertions.
8. Refração também nas câmeras secundárias duplicava trabalho; somente guarda-corpos refrativos omitidos desses reflexos, mantendo câmera principal. HDR linear também nas capturas secundárias.

Histórico de falhas/iterações não é aprovação retroativa. Medição anterior à otimização secundária preservada em 'pre-secondary-optimization/'. Diferenças estéticas e simplificações finais em 'RUNTIME_FINAL_ART.md'; quatro interiores ainda simplificados, piso/vegetação/reflexos abaixo da riqueza do target.

Galeria: 'review/runtime-final-art/comparison.html'; PNGs reais, estados, perfis e vídeo. Nenhum próximo bloco iniciado.

Galeria verificada no navegador: 24 imagens carregadas (23 capturas 2560×1440 + referência), sete sliders antes/depois, dez linhas de performance, vídeo com metadados/duração válidos e nenhum overflow horizontal/erro de página. Evidência: `gallery-qa.json`.
