# QA — Centro de Comando e habitat da Nave

Data: 03/10/2026. Escopo: modelagem/apresentação visual e integração com Blocos 01–03. Expansão funcional permanece interrompida. Evidências em `review/room-finish`.

## Resultado executado

| Verificação | Resultado / evidência |
|---|---|
| Build final | PASS — `build.txt`; warning de bundle >500 kB permanece |
| Lint final | PASS — `lint.txt` |
| Controllers de Room | 14 testes PASS — `rooms-tests.txt` |
| Engine do Núcleo | 16 testes PASS — `nucleus-tests.txt` |
| GLBs / dimensões / materiais / UV / animação | 5 assets PASS — `assets-qa.json`; cada arquivo <4 MB, nenhum decoder externo |
| Contratos/adapters/Core protegidos | 14 hashes idênticos ao passe anterior |
| Regressão Bloco 01 | 27 registros, zero erros |
| Regressão Bloco 02 | 29 registros, zero erros/requests externos |
| Regressão Bloco 03 | 37 registros, zero erros/requests externos, nove estados de presença |
| QA especializado da sala final | 15 registros, incluindo 12 screenshots; zero erros/requests externos — `browser-qa.json` |
| QA de integração/hover/câmera | 20 registros PASS — `integration-qa.json` |

As regressões foram executadas primeiro em SwiftShader e novamente com `--gpu-auto` depois do ajuste final de bezels/raycast. Reports: `regression-run.json` e `regression-gpu-run.json`, ambos com exitCode 0 para os três scripts. O argumento adicionado muda somente o backend do harness e preserva todos os checks anteriores. O QA especializado também foi repetido após esse ajuste. A inspeção técnica de imagens no Node lê dimensões PNG; o navegador carrega/decodifica as texturas reais embutidas.

## QA funcional e visual

- Panorama → Focus → Enter Room → Back continua funcionando; selecionar Room não interrompe execução de outra Room.
- Clique no GLB do Atlas seleciona o mesmo agente operacional no Centro de Comando acabado. Arraste Orbit não vira clique/navegação. Vidro deixa selecionar elementos visíveis atrás dele.
- Meshes de Presence mantêm todos os nove grupos e clip Hover. Emissive/face/pose refletem snapshots do Presence Manager, sem escrita do renderer no Core. Regressão cobre ciclo, BLOCKED, mudanças em Panorama e continuidade entre salas.
- Uma Permission Request da sala Ateliê fica WAITING e continua visível no aviso global depois de Focus/Enter no Centro de Comando. Não há serviço real conectado; decisões usam o mesmo Inbox/Núcleo aprovado.
- Capturas em 1440×900, 1920×1080 e 1000×800 sem overflow da página. Sala/câmera e panel podem ser vistos na comparação. O layout mais largo oferece a melhor leitura do ambiente completo.
- Manhã, tarde e noite exercitadas na UI existente. Preset Performance remove a reflexão planar. Câmera e seleção continuam operacionais depois da troca de preset.
- Revisão visual local das capturas: painel curvo com UV na orientação correta, mesa/estações/cadeiras completas, agentes visíveis, piso paginado/reflexo suave, vegetação por folhas, glass/metal/shell distintos. O card de operação na base deixa a circulação visível; drawer mantém Project/Goal/Mission/Agents/Permissions.

## Escala, materiais e volume

| Asset | Triângulos | Meshes | Bytes |
|---|---:|---:|---:|
| Agent | 17.132 | 20 | 446.660 |
| Centro de Comando | 73.359 | 17 | 3.883.516 |
| Núcleo / praça | 59.801 | 14 | 2.529.836 |
| Árvore Campus | 22.680 | 4 | 672.048 |
| Habitat Nave | 51.039 | 11 | 1.802.984 |

GLB em metros/Y-up, sem Draco. Sala Ø6,40 m, piso 0,327 m, pé-direito declarado 2,80 m e envelope ~3,192 m incluindo base/beam; mesa Ø2,20 m e altura ~0,75 m acima do piso. Habitat Ø24 m; núcleo 8 m na fonte. Fatores de apresentação continuam explícitos: Agent 3× antes do scale de Room 0,85; núcleo 0,46×. Não é escala arquitetônica global 1:1.

Room contém todos os tipos de material da ficha e quatro texturas locais (porcelana, painel, mesa, mapa). Vidro é transparente e não projeta sombra opaca. Geometria estática agrupada por material e simplificada; pivôs/expressões do Agent preservados. Texturas e fontes Blender permanecem reproduzíveis, sem downloads/runtime externos.

## Performance medida

Chrome headless, ANGLE / AMD Radeon Graphics / Direct3D11, 1440×900, Balanced, reduced motion. Amostra final de 120 frames por cenário, depois de warm-up; dados completos em `performance-gpu.json`.

| Cenário | Mediana | P95 | Draw calls | Triângulos visíveis |
|---|---:|---:|---:|---:|
| Graybox Panorama | 16,7 ms | 16,8 ms | 220 | 100.190 |
| Graybox Room | 16,7 ms | 16,8 ms | 51 | 24.774 |
| Nave integrada Panorama | 16,7 ms | 16,8 ms | 242 | 335.071 |
| Centro de Comando integrado | 16,8 ms | 33,4 ms | 74 | 216.107 |

Mediana próxima de 60 FPS; a sala tem oscilações no P95 e custo adicional de reflexão. Isto é medição curta do navegador com backend GPU observado, não stress prolongado ou certificação Tauri/dispositivo. Performance conserva o fallback sem reflexão. SwiftShader rodou as regressões funcionais, mas não representa fluidez de produção.

## Limites e revisão humana

O kit completo desta entrega é Centro de Comando + habitat/praça da Nave. Outras quatro salas e o Campus mantêm seus proxies aprovados. Frente/teto são apresentados em corte para navegação isométrica. Telas são arte simulada da ficha; os dados reais de operação continuam na UI/Core. A prancha é referência de produção ilustrada, sem CAD/texturas originais: detalhes foram modelados localmente e não constituem equivalência pixel a pixel certificada.

Comparação da sala/Nave e referência em `review/room-finish/comparison.html`. Aprovação visual final pertence ao usuário, incluindo a outra referência de Nave que ele mencionou. Não foi iniciado Missions/Goals, controller novo ou integração externa. Tauri nativo não foi validado neste passe.
