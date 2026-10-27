# Arcádia — Room Finalization Pass

## Escopo congelado

Este passe cobre somente Centro de Comando, Laboratório, Oficina, Academia e Ateliê Artístico, mais Agents/bots já presentes nessas salas e em seus acessos imediatos. Não altera IDs, posições externas, topologia, adjacências, Core, contratos, controllers, permissões, navegação, missões ou rotinas operacionais. Não inclui anel/habitat externo, Praça/Núcleo, Agent Bay ou física geral.

O Ateliê Artístico mantém sua identidade de criação. A Academia continua híbrida: treino físico para Agents e simulação ofensiva/Red Team, sem equipamentos humanos genéricos. A Command Room é a referência de comparação visual para Academia e Oficina na mesma resolução e preset.

## Decisões de apresentação

- Agents usam a mesma identidade canônica e escala 3.18 em apresentação (3.00 anterior; +6%, abaixo do teto +8%). Os componentes existentes de face, LED, pose, hover e pausa continuam sendo projeções do Presence/Core.
- Derivados usam nomes novos e permanecem locais. Os assets anteriores não foram sobrescritos; o manifesto recebeu somente cinco entradas `room-final-*`.
- O Laboratório recebeu asset Blender próprio com bancada, cartuchos de amostras, scanner, armazenamento e monitor de estado local. O scanner foi reposicionado visualmente dentro do envelope aprovado para permanecer legível da entrada.
- Oficina e Academia foram derivados dos `.blend` aprovados, com calibração PBR de cerâmica, polímero, grafite, metal, borracha e acento. Braço, bancada, arena, projetores, alvos e proporções originais foram preservados.
- O Ateliê recebeu mobiliário e utensílios estáticos via Blender/GLB. Obras abstratas são texturas Canvas locais do R3F e não representam dados operacionais.
- A escala do Agent canônico foi refinada; os modelos/poses dos bots auxiliares não receberam remodelagem própria nesta rodada. Suas rotinas e contratos existentes permaneceram intocados.
- Telas operacionais existentes continuam lendo `projectOperationalRoomState`; nenhuma arte, animação ou mesh escreve no Core.
- Ateliê não recebeu planta no resultado final: as iterações mostraram silhueta artificial e a remoção melhorou respiro e circulação.
- Composição foi revisada com labels do mundo ocultos. Os scores são revisão visual humana do agente em screenshots reais, não uma medição automatizada de qualidade.

## Assets

| Room | Derivado final | Fonte de construção |
|---|---|---|
| Centro de Comando | `public/assets/arcadia/room-final-command.glb` | `assets/blender/build_room_finalization_command.py` |
| Laboratório | `public/assets/arcadia/room-final-lab.glb` | `assets/blender/build_room_finalization_lab.py` |
| Oficina | `public/assets/arcadia/room-final-workshop.glb` | `assets/blender/build_room_finalization_workshop.py` → `finalize_existing_room.py` |
| Academia | `public/assets/arcadia/room-final-academy.glb` | `assets/blender/build_room_finalization_academy.py` → `finalize_existing_room.py` |
| Ateliê Artístico | `public/assets/arcadia/room-final-atelier.glb` | `assets/blender/build_room_finalization_atelier.py` + superfícies de arte locais no R3F |

## Identidade e densidade

O gate em `review/room-finalization/composition-scores.json` verifica identidade label-hidden, respiração visual, excesso de props, zonas mortas, circulação/equipamento e hierarquia do protagonista. Command, Oficina e Academia exigem score mínimo 4. Oficina e Academia registram exatamente `2560×1440 / HIGH`, como o benchmark Command.

## Limitações declaradas

- A arquitetura da shell/pódio comum permanece a aprovada e ainda compartilha linguagem geométrica entre Rooms; este passe refinou o mobiliário e a leitura interna sem redesenhar os módulos ou mudar topologia.
- Acesso imediato, teto/shell comum e rotinas dos bots auxiliares foram preservados; não houve passe de remodelagem independente dessas peças.
- O monitor do Laboratório projeta estado operacional local, mas o scanner e seus detalhes continuam sendo geometria estilizada de tempo real.
- Os derivados de Oficina e Academia recalibram materiais aprovados e preservam suas malhas; não representam remodelagem integral em novo estilo.
- As composições label-hidden foram avaliadas em 2560×1440. A regressão funcional cobre 1440×900, 1920×1080 e 1000×800; screenshots de identidade de todos os formatos ainda não foram produzidas.
- A arte do Ateliê é uma composição Canvas procedural local; não é uma obra exportada/modelada no Blender.
- A média visual observada não deve ser confundida com capacidade garantida em outros GPUs. O relatório de performance registra o adapter e amostras reais desta máquina.

## Evidências

- Baseline imutável desta rodada: `review/room-finalization/before/`.
- Iterações e capturas rejeitadas: `review/room-finalization/iterations/`.
- Capturas finais reais do app: `review/room-finalization/final/room-0` a `room-4`.
- Comparação HTML: `review/room-finalization/comparison.html`.
- QA e medidas finais: `docs/QA_ROOM_FINALIZATION.md`, `docs/PERFORMANCE_ROOM_FINALIZATION.md`.
