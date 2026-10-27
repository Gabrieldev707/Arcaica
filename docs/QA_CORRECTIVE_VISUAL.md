# Arcádia — QA do passe corretivo visual, 05/10/2026

Aplicação real em `http://127.0.0.1:1420/`. Execução Native. Este relatório diferencia execução técnica, inspeção visual e aceite humano. Evidências em `review/corrective-visual`; arquivos históricos não foram sobrescritos.

## Validação executada

| Validação | Resultado/evidência |
|---|---|
| Build TypeScript + Vite | PASS, `build-final.log`; aviso de chunk JS 1.64 MB permanece |
| ESLint | PASS, `lint-final.log` |
| Core/Núcleo/Rooms/foundation/support/rig/rotas/composição/seleção | 74 testes PASS, `regressions/unit-suite.json` |
| Novas regressões de circulação/proximidade | 3 PASS, `corrective-presentation-tests.mjs`; RED preservado |
| GLBs Blender | 9 PASS: bounds, materiais PBR, transforms finitos, buffers locais, pivots e nove faces |
| Bloco 02 UI | 29 verificações PASS; intenção, plano, aprovação, execução, eventos, permissões, DENY e emergency |
| Bloco 03 UI | 37 verificações/capturas PASS; Focus/drawer/Enter/Back, nove presenças, contexto/execução em background |
| Bots auxiliares UI | 9 PASS; ações normais sem ruído, interrupção visível, deduplicação, ASK dentro de sala e conclusão |
| Runtime corretivo | 5 PASS: ausência do anel no Drone, travessia natural abre/fecha porta, habitantes invisíveis não a seguram, monitores/borboletas animam, reduced motion pausa |
| DENY + emergency dos bots | 3 PASS: bloqueio no mesmo Git Bot, aviso com motivo/atenção, transforms/clocks congelados |
| Movimento em salas | 5 PASS: background contínuo, troca de foco, bloqueio localizado, sequência de Presence, reduced motion |
| Zoom/seleção/Campus | 11 PASS: limites, scroll durante flight, clique em props, drag, foco rápido e navegação original |
| Ponteiro/preview | 4 PASS: drag vazio, seleção repetida, Back e resize/orbit do Bay |
| Capturas finais | 16 em 1920×1080 HIGH (`final-current`) +30 em 2560×1440 HIGH (`final/rooms`), incluindo cinco identidades sem labels e close-ups; iterações anteriores preservadas |
| Preservação | 736 arquivos auditados: 719 byte-idênticos, 17 alterações visuais permitidas; Core/contratos/arquivos históricos intactos; 66 entradas históricas do manifesto intactas |
| Revisão independente | Nenhum Critical/Important/Minor acionável; escopo e preservação confirmados |

Nenhum erro de navegador ou request externo nos testes que registram esses canais. Os serviços continuam simulados/não configurados; as ações externas permanecem sob ALLOW/ASK/DENY.

## Auditoria visual no app

| Área | Identidade sem label / composição / observação |
|---|---|
| Command | Mesa/holograma e painel curvo sustentam identidade. Quatro cadeiras em vez de sete abrem apron frontal e estações laterais. Dois Agents e Git Bot mantêm presença sem mobiliar o corredor. UI Núcleo continua operacional e pode ocupar parte considerável da vista, comportamento preservado. |
| Laboratório | Scanner, bancada de amostras e módulos de armazenamento identificam análise. Frente livre para dois Agents; varredura discreta somente na parte gráfica do monitor. Props permanecem estilizados, menos detalhados que o Command. |
| Oficina | Ferramentas expostas na lateral, braço técnico, peças e fabricador distinguem manutenção. Tool wall foi movida depois de ficar escondida na primeira iteração. Maintenance aproxima a bancada usando o estado INSPECT/ANALYZE/REPAIR já existente. Bancada posterior evita bloquear apron/entrada. |
| Academia | Arena/targets/red-team coexistem com equipamentos de resistência e discos de carga próprios de Agents. Equipamentos físicos ficam nas bordas, não viram academia humana. Mantida a zona central de simulação/circulação. Geometria/equipamentos ainda mais simples que a referência de produção. |
| Ateliê | Quadros, cavalete, materiais e bancada preservam a identidade artística. Frente livre e bancada acessível. Não convertido em Observatório; obras abstratas existentes preservadas. |
| Agent Bay | Alcovas, módulos de serviço, piers, rail superior, displays e dois apoios laterais dão profundidade. Materiais graphite/metal/polímero/piso distinguíveis. Sem novas entidades/robôs decorativos; o preview/cosméticos continua separado da Presence operacional. |
| Acessos | Dois Agents existentes circulam em coreografia mais legível, Drone usa rota existente, sem mais NPCs. Volume de sensor filtra altitude e posição transversal. Porta abre no throat e fecha após passagem natural. Não foi introduzido sistema de colisão/física. |
| Auxiliares | Git com wheels/holograma, Maintenance com pack/ferramenta, Drone com rotores e propulsão compacta, Almofadas com orelhas/cauda. Nove faces/pivots mantidos. Sem anel de scanner na patrulha; scan é feixe frontal limitado. |

A inspeção verifica leitura, gaps evidentes, distribuição de props, alinhamento, zonas de circulação e densidade. Não é teste cego com participantes independentes nem aprovação estética do usuário.

## Evidências temporais e tratamento de falhas

`ambient/meteor-qa.json`: meteoro observado no relógio real, visível no frustum com opacity >.16, desaparece e Command permanece idêntico. Vídeo de vida orbital e vídeo de bots/permissões disponíveis na comparação. Borboletas usam asas de quatro lobos com corpo, instancing, flap e percurso curvo; close-up adicional isola sua leitura. A primeira iteração ainda parecia papel no close-up e foi refinada com borda pigmentada, contorno orgânico, thorax com volume e antenas. `ambient/butterfly-qa.json` confirma duas instâncias e mudança das matrizes durante 900ms reais; vídeo final separado preserva a iteração anterior.

Falhas de harness preservadas: duas esperas iniciais de GLB, Panorama capturado antes da shell carregar, alvo antigo de câmera e amostragem de userData entre commit React/frame. Corrigidos os harnesses e reexecutadas somente as verificações afetadas. O teste de continuidade antigo limitava velocidade a 1.5m/s; a rota autorizada mais ativa usa teto 2.5m/s e mantém ausência de jumps/clearance/ciclo fechado.

Teste histórico `runtime-art-tests` permanece FAIL contra seu baseline de fase anterior e teto bloom<.08. Ambos já eram incompatíveis no início desta tarefa (HIGH=.085). Ele foi excluído da suíte atual com razão explícita; sua falha está preservada em `legacy-runtime-art.log`. Perfis atuais foram auditados byte-idênticos ao início do passe. Nenhuma evidência histórica recebeu PASS retroativo.

Comparação do Panorama usa replay identificado de arte: GLBs task-start intactos servidos ao runtime atual. O `before/panorama.png` inicial incompleto foi preservado e excluído. As demais comparações usam capturas reais do início e do fim do passe. Fases de animação podem diferir.

## Limites do resultado

Não certifica equivalência fotográfica com as pranchas, 60 FPS em todas as máquinas, física geral, colisão contínua universal ou integrações reais. Performance detalhada em `PERFORMANCE_CORRECTIVE_VISUAL.md`. O passe implementado está pronto para avaliação visual de Gabriel; não inicia próximo bloco.
