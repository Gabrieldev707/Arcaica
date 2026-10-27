# Arcádia — Room Finalization Pass: especificação visual

**Estado:** aprovada pelo usuário em 05/10/2026 como escopo para o plano. Nenhuma implementação deste passe começou.

## Objetivo e critério de sucesso

Finalizar visualmente as cinco Rooms existentes da Nave, refinar o Agent canônico dentro da sua identidade base e integrar os bots auxiliares vivos ao espaço, para que função, identidade e relação com o habitat sejam legíveis sem depender do nome da sala. Cada Room precisa ter um protagonista, arquitetura e equipamento coerentes, escala adequada aos Agents, iluminação em camadas e uma câmera de entrada que mostre profundidade. O aceite estético continua pertencendo ao usuário; build e testes sozinhos não classificam a arte como pronta.

## Autoridade e limites

Ordem de decisão: documentação canônica da Arcádia, handoff visual aprovado, este passe aprovado e, por último, interpretação de implementação. Referências de production art orientam materiais, composição e acabamento sem autorizar mudanças de identidade. As cinco pranchas de Nave pertinentes são `04_NAVE_PRODUCTION/01_command_room.png` até `05_art_atelier.png`, dentro de `ARCADIA_UI_HANDOFF_v0.2`; cada ficha específica governa sua Room.

O escopo contém somente `room-0` Centro de Comando / `COMMAND`, `room-1` Laboratório / `LAB`, `room-2` Oficina / `WORKSHOP`, `room-3` Academia / `ACADEMY` e `room-4` Ateliê Artístico / `STUDIO`. O Ateliê permanece um ambiente artístico conforme sua identidade aprovada. Não existe Room Observatório entre os cinco registros atuais; ela está excluída. Nenhuma posição, nome, associação, template ou identidade operacional de Room será trocada.

O Core, CommandEngine, RoomController, contratos, fixtures, Missions/Tasks, Presence, permissões, notificações, navegação e estado de execução ficam congelados. Não entram nova Room, entidade, workflow, integração, provider ou capacidade. Mudanças de código, caso aprovadas, ficam no caminho visual Blender → GLB local → R3F, em materiais, iluminação, geometria de apresentação, composição, props, câmera visual e harness/evidência. Um evento visual pode apenas representar estado já existente; renderer e assets jamais escrevem no Core.

**Este documento cobre somente a finalização das cinco Rooms e da arte/apresentação de Agents e bots dentro desses ambientes e de seus acessos imediatos. Não é o passe final de todo o front/world.** Permanecem fora do escopo: anel e habitat externo da Nave, Praça/Núcleo, Agent Bay, uma framework geral de movimento/física e qualquer outro pacote de world art. Microanimações locais de apresentação e as rotinas visuais já existentes estão incluídas; física nova ou movimento operacional novo não está.

## Estratégia de implementação considerada

1. **Recomendada — assets por Room, com kit visual compartilhado:** derivar cenas Blender pequenas e reproduzíveis para os interiores que precisam de acabamento, reaproveitar materiais/peças e integrar cada derivado pelo padrão GLB/R3F já presente. Permite linguagem comum sem uniformizar as cinco identidades; torna custos e ajustes rastreáveis por Room.
2. **Uma cena monolítica para toda a Nave:** mantém poucos pontos de integração, mas mistura manutenção das Rooms, dificulta culling e revisão por sala e facilita mudanças acidentais na planta. Não escolhida.
3. **Construção majoritariamente procedural no R3F:** facilita prototipagem, mas desloca autoria arquitetônica para runtime, aumenta acoplamento ao renderer e tende a multiplicar primitivas/draw calls. Usar apenas componentes procedurais pequenos quando forem mais eficientes que um asset estático.

A unidade de autoria permanece cada Room existente; módulos compartilhados devem reduzir materiais e malhas repetidas. Ativos aprovados e históricos não serão sobrescritos: derivados recebem nomes próprios e entradas aditivas no manifest apenas se essa for a integração aprovada.

## Direção visual comum

Preservar cerâmica clara, grafite, metal usinado, polímero fosco, vidro preto óptico, acentos de cor já associados às Rooms e emissive ciano/azul controlado. O branco deve ter roughness e variação suficientes para separar polímero, cerâmica e metal; vidro só onde tenha função arquitetônica ou instrumental. Não resolver contraste elevando emissive globalmente. Luzes funcionais devem ter fonte legível no ambiente, com key, fill e acentos locais; a paleta da Nave conecta as salas sem apagar suas diferenças.

Piso, paredes e teto trabalham como arquitetura integrada: paginação e juntas contidas, trilhos/canaletas e alimentação fazem sentido com seus equipamentos, e luminárias/sensores aparecem apenas onde a função pede. Adicionar grupos de props com propósito, não preenchimento de espaço. Preferir instancing, materiais reutilizados, geometria compartilhada, culling e transparência seletiva. Evitar aparência gamer, concept art impossível, painéis HUD flutuantes grandes, neon uniforme ou excesso de vidro.

## Composição por Room

| Room existente | Protagonista e leitura pretendidos | Limites específicos |
|---|---|---|
| Centro de Comando | Núcleo fisicamente ligado ao piso/arquitetura; continuidade visual de energia → processamento → distribuição → controle; consoles e estações periféricas integrados à sala. | É a Room mais importante, mas o centro e as Agents continuam visíveis; não cobrir o espaço com UI flutuante nem duplicar o dashboard operacional. |
| Laboratório | Bancadas ergonômicas aos Agents, módulo de análise, mesas instrumentadas, instrumentos/scanner, armazenamento de amostras, canaletas e luz de tarefa; leitura análise → processamento → observação. | Laboratório científico Arcádia, não set genérico; vidro/transparência limitados ao que é instrumental. |
| Oficina | O braço articulado existente continua protagonista; bancada, módulo em manutenção e infraestrutura (painel de ferramentas, trilhos/alimentação, gavetas e suportes) formam um conjunto funcional. | Preservar braço, bancada e módulo; uso visual controlado, sem chuva de props pequenos. |
| Academia | Composição híbrida de treino físico dos Agents e simulação ofensiva/red-team: pórtico, três projetores, alvos direcionais, trilhos, zonas de impacto e equipamentos de resistência/mobilidade em escala robótica; piso demarca a arena. | Preservar o centro de circulação e identidade red-team. Pesos e equipamentos físicos de treino são permitidos quando desenhados/proporcionados aos Agents e integrados à simulação; evitar academia humana genérica (esteiras humanas, máquinas antropométricas e bonecos humanos). HUD físico mínimo e subordinado à arquitetura. |
| Ateliê Artístico | Identidade de criação artística aprovada, com protagonista de composição/criação, estações e suportes integrados; luz mais suave e paleta própria compatível com a Nave. | Não reinterpretar como Observatório nem substituir por estúdio de áudio/mídia. Evitar alterar a função aprovada para cumprir um pedido de outra Room. |

Estas são metas de composição, não autorizações para adicionar capabilities, texto operacional, medidores ou dados inventados. Monitores podem ter microanimações visuais e refletir estado já existente (por exemplo Presence, pausa ou atividade da sala); conteúdo cenográfico sem fonte de estado deve ser claramente ilustrativo, sem métricas operacionais fictícias. A atualização é render-only e nunca grava no Core.

## Interiores, transições e continuidade

As salas devem continuar ancoradas nas posições já aprovadas dentro da Nave. O passe pode reorganizar **spacing e arranjo local** de mesas, terminais, props e anchors puramente visuais para liberar circulação, ampliar respiro perceptivo e evitar colisões. Essa reorganização fica dentro do volume/polígono atual da sala; não muda identidade, posição externa da Room, adjacência, topologia, caminho entre salas, associações de Agents, abertura lógica de portas ou seleção/navegação. O passe pode refinar as peças existentes de acesso, corredor imediato, orientação, trilhos, juntas e iluminação para eliminar a leitura de módulos soltos. Pisos podem ganhar placas e inserts modulares; tetos internos podem ganhar iluminação, alimentação e sensores contextualizados. Toda peça deve ter uma relação funcional clara com a Room.

## Agents

O Agent canônico preserva sua identidade base e silhueta reconhecível, mas o refinamento visual **está autorizado** a aumentar sua escala de forma pequena e controlada, robustecer peças, corrigir gaps/encaixes, aperfeiçoar faces dinâmicas para os estados canônicos e tornar poses/ações bloqueadas legíveis no corpo e rosto. O aumento de escala parte de **+6% relativo à apresentação atual**, limitado a **+8%** neste passe; registrar o fator escolhido e validar portas, props, anchors e Agents nas cinco Rooms. Se a composição exigir exceder +8%, parar para revisão em vez de ampliar mais. Mudanças de malha/rig são apenas de apresentação: nenhuma Presence, permissão, ação, seleção ou associação operacional muda. As nove Presence canônicas governam faces/poses existentes, com `BLOCKED` visualmente inequívoco, sem criar novos estados ou comandos. Sombra de contato, reflexo contido, luz de recorte e propulsor compacto mantêm a leitura de hover. Microanimações de Agents respeitam Presence, pausa e reduced motion.

Git Bot, Maintenance Bot, Drone e Almofadas conservam identidade/função aprovadas e executam no mundo 3D suas rotinas e ações **já definidas pelo estado local existente**: gestos de acompanhamento/apresentação, inspeção/reparo simulado, patrulha/scan, brincadeira/descanso/cumprimento. Devem parecer habitantes com intenção, e não modelos imóveis. Não adicionar rotina/entidade/controlador; se um estado não pede ação, idle coerente continua válido. Transformações, faces e ações derivam do Core/adapters existentes e são só leitura pelo renderer.

Microanimações ambientais (luzes, mecanismos ou elementos de atmosfera já previstos na sala) e monitores com conteúdo renderizado dinâmico reduzem a sensação estática. Usar estados Core já disponíveis quando representarem dado operacional; caso contrário, movimento é decorativo, determinístico e sem semântica de medição. Respeitar reduced motion/emergency pause quando aplicável, limitar frequência de atualização de texturas e medir custo de GPU. Nenhum componente visual escreve no Core.

## Câmera e interação

Revisar apenas enquadramento visual de entrada das cinco Rooms. Ao entrar, a câmera deve revelar protagonista, identidade, profundidade e Agent quando houver um presente, sem começar voltada para parede vazia ou aproximada demais. Não mudar gesto, zoom, limites de órbita, focus/back, navegação nem continuidade de execução. Validar a composição em 2560×1440, 1920×1080, 1440×900 e 1000×800; discrepâncias de aspect ratio devem ser resolvidas sem esconder o protagonista atrás do drawer existente.

## Performance e observabilidade

Capturar baseline e resultado no mesmo Chrome/backend/GPU, perfil, viewport, estado e espera de warm-up. Para cada Room registrar FPS médio, p95 de frame time, draw calls, triângulos por frame, materiais/texturas carregados e estimativa de memória disponível; identificar métricas de renderer e GL separadamente. Incluir baseline e ablação seletiva de vidro/transparência, sombras/AO, ambiente, vegetação, shaders e reflexos, interpretando variação e custo combinado com cuidado. Não declarar VRAM/60 FPS a partir de estimativas ou uma medição curta.

HIGH permanece opção de fidelidade. Não baixar resolução, sombras ou efeitos automaticamente nem esconder qualidade para atingir alvo arbitrário. Otimização acontece por materiais compartilhados, instancing, geometrias reutilizadas, culling, limite de casters e simplificação que preserve leitura. Como HIGH já é caro, qualquer regressão de custo deve ser documentada junto do ganho visual e tratada antes do aceite.

## Evidência e aceite

Criar `review/room-finalization/` sem substituir as evidências anteriores: `before/`, `iterations/`, `rooms/`, `agents/`, `performance/`, `screenshots/`, `comparison.html`. Para cada Room, guardar baseline, primeira iteração e final; vistas geral, detalhe e Agent no ambiente. Incluir poses do Agent dinâmico/bloqueado e evidência das rotinas visuais de cada bot onde houver presença aplicável. Conservar arquivos fonte Blender e informação dos GLBs associados aos novos derivados. A comparação deve incluir as cinco Rooms.

`ROOM_FINALIZATION.md` registra decisões/limites; `QA_ROOM_FINALIZATION.md` registra build/lint, contratos protegidos, navegação/Rooms, colisões visuais, câmeras, erros/requests e resultados separados por sala; `PERFORMANCE_ROOM_FINALIZATION.md` contém medidas antes/depois e custos conhecidos. Falhas intermediárias permanecem como histórico. Marcar aceite técnico por Room somente depois de QA; “arte pronta para congelamento” permanece sujeito à revisão visual do usuário.

## Ajustes desta revisão

- Academia passa a combinar equipamento físico proporcional aos Agents com Red Team/simulação ofensiva; pesos são permitidos, aparelhos humanos genéricos não são o modelo visual.
- O Agent canônico pode receber scale-up pequeno (+6% inicial; teto +8%), correções de malha/encaixes e faces/poses dinâmicas incluindo leitura de `BLOCKED`, sem mudar identidade ou contratos.
- Spacing e anchors estritamente visuais podem ser reorganizados no volume atual de cada sala para melhorar circulação e amplitude perceptiva.
- Microanimações e monitores podem representar estado existente ou arte simulada claramente semântica-operacional neutra; bots executam as rotinas de apresentação já existentes.
- Reafirmado: o documento só cobre Rooms e Agents/bots no contexto das Rooms; elementos externos do world e Agent Bay exigem passe separado.

## Revisão de escopo

- Cinco Rooms listadas correspondem às fixtures atuais. Observatório não está presente e não será criado. Ateliê Artístico continua com a ficha aprovada.
- Academia é híbrida entre treino de Agents e Red Team; pesos são permitidos se robóticos/contextuais, sem converter a sala em academia humana genérica.
- Refinamento do Agent permite scale-up pequeno e medido, robustez/correção de encaixes, faces dinâmicas e ações bloqueadas, preservando identidade, Presence e comportamento.
- Spacing pode mudar apenas dentro do volume de cada Room e em anchors visuais; topologia, coordenadas externas, IDs e relações funcionais ficam intactos.
- Microanimações/monitores dinâmicos são render-only; bots representam suas rotinas locais existentes de forma legível e intencional.
- Este documento é explicitamente somente Rooms + Agents/bots no contexto local. Anel/habitat externo, Praça/Núcleo, Agent Bay e movement/physics pack geral ficam excluídos.
- Todos os requisitos de câmera, material, composição, corredores/acessos imediatos, piso/teto interiores, Agents, performance, evidência e preservação estão cobertos.
- Os limites funcionais prevalecem mesmo onde a descrição visual menciona processamento, análise ou atividade; esses termos descrevem leitura cenográfica e não adicionam comportamento.
- O passe é amplo, porém delimitado a um sistema visual existente e será planejado e executado na ordem definida pelo usuário, uma sala de cada vez.
- O workspace não tem metadados `.git` (verificado durante a continuação); portanto, esta proposta ainda não pode ser commitada. O usuário decide a próxima etapa após revisar o arquivo.
