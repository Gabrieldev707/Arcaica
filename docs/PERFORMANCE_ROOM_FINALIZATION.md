# Performance — Room Finalization Pass

## Método

Leitura feita na aplicação R3F real, Chrome headless com GPU, `ANGLE / AMD Radeon (TM) Graphics / Direct3D11`. A matriz contém 5 Rooms × 2 viewports × 3 perfis = 30 cenários. Cada cenário tem 20 frames de aquecimento e 300 frames medidos, sequencialmente. Baseline e final usam o mesmo harness e adapter. Calls/triangles são interceptados no WebGL e abrangem os passes completos; heap é o valor reportado pelo browser e memória de geometria/textura é estimativa do renderer, não VRAM.

Dados brutos: `review/room-finalization/before/performance/measurements.json` e `review/room-finalization/final/performance/measurements.json`. Resumo por cenário: `review/room-finalization/final/performance/summary.json`.

## Média por viewport e perfil

| Viewport / perfil | FPS baseline | FPS final | Diferença | Draw calls médios final | Maior p95 final |
|---|---:|---:|---:|---:|---:|
| 1440×900 · HIGH | 25,3 | 25,4 | +0,0 | 1.069 | 66,8 ms |
| 1440×900 · BALANCED | 36,1 | 36,3 | +0,2 | 746 | 50,0 ms |
| 1440×900 · PERFORMANCE | 52,4 | 55,2 | +2,8 | 242 | 33,4 ms |
| 2560×1440 · HIGH | 11,0 | 11,7 | +0,7 | 1.092 | 116,8 ms |
| 2560×1440 · BALANCED | 17,7 | 16,7 | −1,0 | 760 | 83,4 ms |
| 2560×1440 · PERFORMANCE | 27,9 | 31,7 | +3,8 | 251 | 50,2 ms |

Diferenças são médias de cinco Rooms e não substituem as linhas individuais dos arquivos brutos.

## Custo observado

- Pico de chamadas de desenho: 1.274 por frame (Academia, HIGH, 2560×1440).
- Pico de triângulos submetidos: 2.167.399 por frame (inclui os passes de sombra e cena; não equivale a triângulos únicos do asset).
- Estimativa renderer de geometria: ~22,6 MiB.
- Estimativa média de texturas: ~100,2 MiB (99,1–107,1 MiB nas medições).
- Heap JavaScript observado: 113,6–158,1 MiB, média ~133,3 MiB.
- Gargalo mais claro: HIGH em 2560×1440, com 11,0–12,6 FPS por sala em média e p95 máximo de 116,8 ms. BALANCED nessa resolução fica em 16,7 FPS médio. PERFORMANCE melhora draw calls e FPS, mas não atinge 60 FPS em 2560×1440.
- Em 1440×900 PERFORMANCE, a média é 55,2 FPS; Academia é o caso mais pesado e fica abaixo dessa média.

## Efeitos e limites de atribuição

Vidro funcional é localizado em instrumentos e a transparência da shell comum pertence à cena já aprovada. As capturas incluem environment, sombras, monitores e microanimação existentes. Este pass não executou ablação de cada feature isolada; portanto, não atribui percentual causal de custo ao vidro, sombras/AO, bloom, ambiente ou vegetação. A matriz registra o custo combinado dos perfis; `drawCalls`, triângulos, geometria e texturas dão os indicadores disponíveis para investigação.

Nenhum perfil foi reduzido automaticamente e HIGH não foi mascarado como opção cotidiana. Recomendações para uma próxima decisão visual — ainda não executadas — são auditar casters de sombra e transparências, materiais repetidos e chamadas em telas/props com batching/instancing, medindo cada alteração contra a mesma matriz antes de aceitar qualquer redução de fidelidade.
