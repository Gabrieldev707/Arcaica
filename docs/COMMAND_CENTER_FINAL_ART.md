# Centro de Comando — Final Art Pass

Ordem confirmada pelo usuário: acabamento final da sala primeiro; aprofundamento do Núcleo funcional depois. Esta etapa não implementa o segundo prompt, não inicia Bloco 04 e não modifica contratos, controllers ou navegação operacional.

Base aprovada: checkpoint visual de 03/10/2026. Baseline preservado em `review/final-art-command/before`. Canonical docs > handoff v0.2 > prompts > interpretação. Sem nova concept art ou mudança de identidade/layout.

Diagnóstico: vegetação com frondes rígidas e hastes aparentes demais; cadeiras com perfil pouco acolchoado; mesmo material branco em estrutura e móveis; displays repetidos e arte de globo angular; pouca leitura de trims/juntas; piso refletor não usa todos os mapas PBR do asset. Batches estáticos com bounds extensos encarecem os passes.

Plano de acabamento: folhas curvas com UV/nervuras e variação natural; cadeiras com curvatura contínua, tecido e costura; diferenciação entre acabamento arquitetônico, polímero e metal; trims, juntas, grelhas técnicas e ferragens; arte específica para cada display existente; acabamento de piso/vidro/mesa. Otimização sem baixar preset/resolução: topologia de vegetação mais eficiente, controle de materiais/texturas repetidos e revisão de culling. Inspeção do código local confirmou que o Drei já desliga shadow autoUpdate no passe de reflexão; não adicionar um cache redundante ou congelar sombras.

O restante da Nave e Campus permanece na base aprovada. Exportar somente o Centro de Comando nesta etapa; cada iteração será examinada no app. A conclusão depende do resultado visual, não da quantidade de alterações.

## Implementação entregue

Blender 5.2.2 LTS → fonte editável `assets/blender/room-command.blend` → GLB 2.0 local → React Three Fiber. Texturas embutidas, sem decoder/CDN externo. Sem render Blender substituindo screenshots do app.

| Superfície/prop | Acabamento e decisão |
| --- | --- |
| Cadeiras | Perfil contínuo interpolado a partir dos mesmos landmarks, almofadas separadas, normal/roughness de tecido, costura, carcaça de polímero, mecanismo de reclinação e base metálica. Duas amostras por segmento preservam a curva com menos polígonos que a primeira tentativa. |
| Vegetação | Folhas curvas com UV, camber, nervuras e normal map; variação determinística, pecíolos finos, solo recuado e lábio cerâmico. Uma superfície por folha em vez de um esqueleto de tubos. Mesmas posições e vasos. |
| Arquitetura | Acabamento pintado distinto do polímero dos móveis; colares, parafusos, gaxetas recuadas, grelhas, perfis e fixações de vidro. Mesmo envelope/layout. |
| Vidro | Metalness zero, roughness 0,065 e alpha 0,13, com guarda-corpo, clamps e bordas metálicas legíveis. Sem sombras opacas de vidro. |
| Piso | Porcelanato com base color, normal e roughness; os três mapas agora chegam também ao refletor planar. Reflexo moderado e borrado, sem trocar o preset ou a resolução. |
| Estações | Tampo de polímero, undercut metálico, ventilação, grommets, teclados, monitores e plantas existentes. Três identidades de display correspondentes às estações aprovadas. |
| Displays | Texturas Canvas locais observam Mission/Goal/Tasks/Presence/Permissions/Runtime existentes, segregados pelo `roomContext`. Nenhum dispatch, nova ação, controller ou entidade. Atualização por mudança de estado, nunca por frame. Materiais isolados e texturas descartadas no unmount. |
| Mesa/holograma | Mesma mesa Ø2,20 m e altura de 0,75 m sobre o piso. Atlas local NASA reprojetado para esfera, orientação frontal corrigida e campo de varredura azul na metade sem dados; sem continentes inventados. Roughness/emission calibrados para evitar aparência de esfera cromada preta. |
| Agent | Fonte canônica aprovada preservada: lente integrada, face preta, LED plano, pivôs, materiais e nove expressões. Idle, seleção e estados WORKING/IDLE verificados no app com o acabamento da sala. Sombra ambiente suave sob cada Agent presente reforça o contato; duas superfícies leves, sem render target/passe extra da cena. Os ocupantes vêm do Core. |
| Iluminação/câmera | Menor luz de preenchimento e key no Focus/Room de Comando para preservar contraste/volume. Luzes arquitetônicas quentes/frias e ambiente existentes mantidos. Câmera padrão, órbita e fluxo aprovados preservados; enquadramentos extras apenas pela ferramenta DEV de QA. |

## Iterações e custo

Baseline visual preservado em `review/final-art-command/before`. Primeira revisão: cadeiras mais densas e vegetação nova; segunda: piso PBR completo, telas contextuais e luz; terceira: redução de tesselação das cadeiras; revisão final: atlas/orientação do holograma. Screenshots reais examinados frontalmente, no detalhe de materiais, na câmera padrão e no close do Agent.

GLB da sala: 117.998 → 141.095 triângulos; 17 → 22 meshes por material; 8.437.388 → 10.570.728 bytes. A primeira tentativa chegou a cerca de 171 mil triângulos/11,04 MB; foi revisada. O limite local de carga da sala foi declarado como 12 MB; os outros assets continuam com 10 MB. A mudança registra o custo dos mapas/detalhes, sem retirar qualidade silenciosamente para passar no orçamento antigo. Não é meta de FPS nem aprovação de performance.

O Drei já suspende shadow autoUpdate durante o passe de reflexão. Não foi adicionado cache redundante nem sombra congelada. A redução de geometria das cadeiras é a otimização realizada; o custo combinado de sombras/reflexão ainda é medido no relatório de QA.

## Reprodução

1. `python scripts/build-final-art-textures.py` (somente dados/texturas locais; imagem NASA já armazenada).
2. Blender: `--background --python assets/blender/build_arcadia_assets.py -- room-command`.
3. `node scripts/visual-assets-qa.mjs`.
4. `ARCADIA_REVIEW_OUT=review/final-art-command` para `checkpoint-visual-qa.mjs` e `checkpoint-performance.mjs`.

`finalize_command_optics.py` documenta o re-export óptico da última iteração a partir do `.blend` com AO já baked. O gerador principal já incorpora esse acabamento, portanto não precisa desse reparo para novas gerações.

## Diferenças conscientemente mantidas

As fichas são direção estética, não renders que prometemos reproduzir pixel a pixel. Vidro usa transparência ordenada, sem refração física/caustics. Reflexos são ambiente local + planar de piso, sem SSR completo. Contato combina AO de vértice baked, sombras em tempo real e uma aproximação radial suave de sombra ambiente sob os Agents, sem GI dinâmica. Vegetação tem folhas curvas simplificadas, sem translucência volumétrica. O holograma é superfície emissiva + wire, sem volume ótico real. Telas têm conteúdo local legível e contextual, não gráficos decorativos da prancha. O corte frontal/ceiling permite navegação e leitura do interior; não existe um teto opaco completo que ocultaria a sala.

O Agent conserva a escala de apresentação aprovada (~0,714 m na cena), maior que a ficha de 0,28 m; o GLB permanece em escala canônica e a ampliação é da apresentação. A Nave/Redoma/Núcleo e as outras Rooms não foram remodelados nesta etapa. Não houve nova concept art, personagem ou sala.

## Limite de entrega

Este passe entrega acabamento e evidência visual para avaliação. Não equivale à aprovação estética automática, à reprodução perfeita da prancha ou à qualificação nativa Tauri. O usuário manteve a decisão de viabilidade do projeto após ver as capturas. O aprofundamento funcional do Núcleo é a etapa seguinte da ordem confirmada; não foi misturado a este passe. Bloco 04 não iniciado.
