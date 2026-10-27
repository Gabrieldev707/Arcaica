# Arcádia — QA Visual Integration Pass

Execução local em 03/10/2026. Expansão funcional interrompida após o Bloco 03. Este relatório cobre integração visual e evidências técnicas; aprovação visual humana continua pendente.

## Pipeline executado

Blender 5.2.2 LTS executou `assets/blender/build_arcadia_assets.py`, salvou quatro cenas editáveis `.blend` e exportou quatro arquivos GLB glTF 2.0. React Three Fiber importou os arquivos locais por `useGLTF`, sem decoders, HDRs, texturas ou serviços externos. Os quatro carregamentos retornaram HTTP 200 no QA de navegador.

| Asset | Envelope da fonte em metros (X / Y-up / Z) | GLB | Meshes |
|---|---|---|---|
| Agent canônico | 0,208 / 0,280 / 0,178 | 446.660 bytes | 20 |
| Centro de Comando | 5,600 / 2,540 / 5,600 | 1.328.116 bytes | 10 |
| Núcleo Nave | 9,600 / 8,000 / 9,600 | 699.428 bytes | 7 |
| Árvore do Núcleo | 7,200 / 6,156 / 7,200 | 672.040 bytes | 4 |

A base do Núcleo inclui a praça. Os fatores de apresentação e limites de escala estão em [VISUAL_INTEGRATION_PASS.md](VISUAL_INTEGRATION_PASS.md): Agent ampliado para legibilidade; Núcleo/árvore encaixados no slot anterior. Não se afirma escala arquitetônica global 1:1. A mesa conserva Ø 2,20 m e altura de 0,75 m acima do piso. Quatro Rooms da Nave e todas as Rooms do Campus permanecem graybox; a primeira Room substituída é o Centro de Comando da Nave.

`visual-assets-qa.mjs` analisou o GLB com o loader real do Three.js: assinatura/versão, buffers embutidos, eixo Y-up, bounds, metadados da mesa, nomes de pivôs/displays, parâmetros PBR, contagem de meshes/triângulos e animação. `AnimationMixer` moveu o AgentRoot pelo clip exportado. PASS para os quatro assets. Evidência: [assets-qa.json](../review/visual-pass/assets-qa.json), [manifest](../public/assets/arcadia/manifest.json), [export Blender](../review/visual-pass/blender-export.txt).

## Navegador, câmera e hierarquia

QA final em Chrome headless com backend automático de GPU: **20 registros = 17 screenshots + 3 verificações específicas**, zero erros de browser e zero requests externos. [browser-qa.json](../review/visual-pass/browser-qa.json).

- Quatro estágios controlados: graybox, Agent, Room, integrado; Panorama, Focus e Room em cada estágio.
- Mudança Nave/Campus e árvore importada; interiores em 1440×900, 1000×800 e 1920×1080.
- Flutuação importada observada com movimento habilitado; reduced motion respeitado. Agent OFFLINE não oscila. Display correspondente à Presence visível no mesh.
- Clique na face do mesh importado selecionou Miro após selecionar Lume pelo controle existente, mantendo o mesmo Agent operacional.
- Arrasto de Orbit permaneceu dentro da Room. Após aguardar o amortecimento da câmera, um evento Core de Presence não reiniciou seu enquadramento.
- Permission Request dentro da Room permaneceu ASK, com ação suspensa e decisão no drawer. Faixa compacta de aviso e controles preservam handlers; dock recolhe temporariamente quando há aviso, liberando o espaço.

O teste de Orbit encontrou arrasto interpretado como clique de sala; foi corrigido apenas na superfície 3D com distinção por distância do gesto. A câmera do Centro de Comando importado foi ajustada para o novo ambiente: target Y 0,35 m, eye relativo 1,8 / 3,5 / 6,2. Os agentes ficam no corredor frontal, fora das cadeiras. Panorama e Focus conservam seus enquadramentos; eventos operacionais não mudam os parâmetros de câmera.

Na revisão visual, paredes fragmentadas e acne de sombra foram corrigidas. O último enquadramento mantém os dois robôs inteiros visíveis. Tasks/Findings ficam em expansões temporárias; o card de agente tem menor altura, e o dock fica na base. O drawer concentra contexto e aprovação, sem três painéis grandes simultâneos. Núcleo operacional e controllers não foram redesenhados.

## Regressão e preservação

| Verificação executada | Resultado |
|---|---|
| `npm run build` | PASS — TypeScript + Vite |
| `npm run lint` | PASS |
| `npm run test:rooms` | PASS — 14 testes |
| `npm run test:nucleus` | PASS — 16 testes |
| Bloco 01, script original | PASS — 27 registros |
| Bloco 02, script original | PASS — 29 registros; zero erros/requests externos |
| Bloco 03, script original | PASS — 37 registros; zero erros/requests externos |
| Hashes de comportamento | PASS — 14 arquivos protegidos idênticos |

As regressões abrangem navegação, Back/Esc, busca, temas, notificações, plano/aprovação, ASK/DENY, Pause/Resume, budget simulado, Presence, missão/contexto, conclusão e execução em background. Não foram encontrados erros nas interações verificadas. Os nove estados de Presence foram capturados novamente na regressão 03 com o Agent importado.

Evidências: [regression-run.json](../review/visual-pass/regression-run.json), [01](../review/visual-pass/regression-01.json), [02](../review/visual-pass/regression-02.json), [03](../review/visual-pass/regression-03.json), [testes Rooms](../review/visual-pass/rooms-tests.txt), [testes Núcleo](../review/visual-pass/nucleus-tests.txt), [build](../review/visual-pass/build.txt), [lint](../review/visual-pass/lint.txt). Hashes protegem todos os arquivos de Core/Núcleo e contracts/adapters/controllers/context/presence de Rooms. Não há novas entidades, páginas, controllers nem integrações reais.

## Performance medida

O primeiro ensaio isolado em SwiftShader encontrou regressão: mediana ~850 ms em Panorama e ~1.800 ms em Room. Clearcoat exportado em todos os props e renderização de faces traseiras opacas eram custos evitáveis. Após remover clearcoat e habilitar backface culling nos materiais opacos, o ensaio ficou em ~567 / 800 ms. Continua lento no backend de software; não é apresentado como performance aceitável de produção.

O ensaio adicional com backend automático confirmou **AMD Radeon / ANGLE / Direct3D11**. Amostra curta de 24 frames RAF por cenário, após warmup e sem screenshots durante coleta; perfil BALANCED, 1440×900, reduced motion. Graybox e integrado ficaram próximos de **16,7 ms por frame (~60 FPS)** em Panorama/Room. Os valores exatos e renderer estão em [performance-gpu-auto.json](../review/visual-pass/performance-gpu-auto.json). É observação no Chrome com GPU, não teste prolongado nem certificação do shell nativo.

Orçamento estrutural: quatro GLBs totalizam ~3,15 MB, sem texturas externas; geometria compartilhada entre Agents. Props estáticos agrupados por material. No ensaio final, Panorama passou de 220 para 231 draw calls; a Room de 51 para 46. Triângulos visíveis aumentam com os assets detalhados. O QA impõe teto de 500 calls / 280 geometrias / 450 mil triângulos nas vistas Nave testadas. Esses tetos passaram; FPS do renderer de software permanece uma limitação explícita.

Evidências: [antes da otimização](../review/visual-pass/performance-before-optimization.json), [SwiftShader após otimização](../review/visual-pass/performance.json), [GPU automática](../review/visual-pass/performance-gpu-auto.json). O build mantém aviso de chunk JS acima de 500 kB; modelos são carregados como arquivos separados. Não houve instalação de dependências.

## Comparação e escopo restante

[Comparação navegável](../review/visual-pass/comparison.html) reúne capturas de graybox → Agent → Room → versão integrada. [Capturas anteriores preservadas](../review/visual-pass/before/) e [17 screenshots deste passe](../review/visual-pass/screenshots/).

- [Graybox anterior](../review/visual-pass/screenshots/graybox-room.png)
- [Agent canônico](../review/visual-pass/screenshots/agent-room.png)
- [Room importada](../review/visual-pass/screenshots/room-room.png)
- [Integração final](../review/visual-pass/screenshots/integrated-room.png)
- [Panorama integrado](../review/visual-pass/screenshots/integrated-panorama.png)
- [Permission na Room](../review/visual-pass/screenshots/integrated-room-permission.png)
- [Campus / árvore](../review/visual-pass/screenshots/integrated-campus-panorama.png)

São os primeiros assets de integração, modelados proceduralmente no Blender a partir das pranchas curadas; não se declara equivalência final de todos os detalhes/art direction das fichas. Tauri nativo, stress prolongado, LODs completos, baking de texturas e substituição das demais Rooms não foram qualificados neste passe. Estado operacional continua simulado em memória. Nenhum novo bloco funcional será iniciado antes da aprovação visual.
