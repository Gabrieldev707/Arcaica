# Campus → Reino Arcano — plano de produção

Data: 2026-10-14. Decisões do Gabriel nesta data: **Campus em 3D**, tema **reino antigo / ponto de comércio**, estilo **fantasia estilizada**, tecnologia como **magia arcana** (runas e cristais azuis; robôs canônicos continuam como os "golens" do reino), primeira peça = **Praça do Mercado**.

Isto substitui a direção visual das fichas `05_CAMPUS_PRODUCTION` (pavilhões brancos/azuis modernos). A regra canônica continua: Nave e Reino são **a mesma verdade** com representações diferentes; nada de estado novo no renderizador.

## Identidade

- **Paleta:** pedra quente (areia/ocre), madeira mel, telhas terracota, tecidos em cores fortes (vermelho, mostarda, verde-azulado, índigo), vegetação verde viva. Acento arcano: ciano `#6fe3ff` emissivo, usado com parcimônia (runas, veias da árvore, cristais).
- **Formas:** levemente exageradas e tortas (telhados inclinados, troncos grossos, pedras arredondadas). Nada perfeitamente reto.
- **Luz:** fim de tarde dourado como padrão; noite = lanternas quentes + runas azuis.

## Mapa (vista de cima)

```
                 Castelo / Conselho (COMMAND) no morro
                               │  escadaria
   ═══════════ rio ════════════╪═ ponte ═════════════════════
   Arena (ACADEMY)             │              Torre do Mago (LAB)
                     PRAÇA DO MERCADO + árvore-casa
   Forja (WORKSHOP)            │              Guilda (STUDIO)
   ovelhas + sítio             │              vacas
                      estrada do portão (câmera)
```

Posições (three.js x,z) em `reinoSlots` (`src/world/sectorAlphaLayout.ts`), espelhadas em `SLOTS3` em `assets/blender/campus_reino_kit.py`: COMMAND (0,−21), LAB (16,−4), ACADEMY (−16,−4), WORKSHOP (−18,7), STUDIO (18,7). Rio, morro do castelo (0,−36), campos, pastos, moinho e sítio também estão no kit. A câmera do panorama do Campus fica em `[0,30,40]` olhando para `[0,1,−12]`, para o castelo caber inteiro.

| Sala (Nave) | No Reino | Leitura |
| --- | --- | --- |
| Núcleo | **Árvore do Núcleo** no centro da Praça do Mercado | Coração do reino, veias arcanas = energia/estado |
| COMMAND | Castelo / Salão do Conselho | Coordenação |
| LAB | Torre do Mago | Pesquisa, segurança, findings |
| WORKSHOP | Forja | Código, produtos |
| ACADEMY | Arena / Academia | Estudo e treino |
| STUDIO | Guilda dos Artesãos | Design e arte |
| (futuro) Connectors | **Barracas do mercado** | Cada mercador = uma integração (Google, GitHub…). Barraca fechada = connector offline |

## Ordem de produção

1. **Praça do Mercado** (peça-herói): chão de pedra, Árvore do Núcleo com raízes e veias arcanas, anel de runas, barracas com toldos, caixotes/barris/sacos, lanternas, canteiros, estradas saindo para as 5 salas.
2. Luz e céu próprios do Reino no R3F (fim de tarde, névoa quente, noite com lanternas).
3. ~~Layout do Campus~~ e ~~as 5 salas~~ feitos.
4. Refinar copas de perto, interiores e vida.
5. Vida: robôs circulando pela praça, bandeiras ao vento, fumaça na Forja.

## Estado (2026-10-14, fim do dia)

| Peça | Script | Asset atual |
| --- | --- | --- |
| Praça + Árvore do Núcleo como árvore-casa | `build_campus_reino_market.py` + `campus_reino_treehouse.py` | `campus-reino-market-v6.glb` |
| Paisagem: morro, rio, ponte, campos, pastos com vacas e ovelhas, sítio com galinhas, moinho (pás animadas), florestas, colinas | `build_campus_reino_land.py` | `campus-reino-land-v3.glb` |
| Castelo (COMMAND) | `build_campus_reino_rooms.py --room castle` | `campus-reino-castle-v2.glb` |
| Torre do Mago (LAB) | `--room tower` | `campus-reino-tower-v2.glb` |
| Forja (WORKSHOP) | `--room forge` | `campus-reino-forge-v2.glb` |
| Arena (ACADEMY) | `--room arena` | `campus-reino-arena-v1.glb` |
| Guilda dos Artesãos (STUDIO) | `--room guild` | `campus-reino-guild-v2.glb` |

- Árvores com "normais suaves" (cada copa sombreia como uma nuvem). Folhagem não recebe sombra de si mesma, para não virar polígono.
- Cada prédio é clicável e foca a sala. Os agentes ficam no pátio na frente do prédio.
- Janelas, forja e lanternas acendem à noite; as runas brilham mais.
- Ainda falta: interiores (o modo "entrar na sala" mostra o pátio), robôs circulando, fumaça na forja, água animada, barracas ligadas aos Connectors.
- Carregamento: ~700 mil triângulos no total. Na GPU deste PC o Campus leva alguns segundos para aparecer no perfil Alta; falta medir FPS.
- Testes de contrato antigos agora esperam a câmera do Campus em `[0,30,40]`. Duas falhas que já existiam continuam (raio dos slots da Nave e hashes de `src/core`/`src/rooms` alterados em passes anteriores); não vêm deste trabalho.
- Capturas: `review/campus-reino/reino-v2-*.jpg`.

## Passe "vida + polimento" (2026-10-15)

- **Motion na interface:** `src/foundation/motion.css` (importado em `App.tsx`). Botões sobem e crescem com mola no hover, afundam no clique, ícones dão um "pop", o sino balança, o item ativo da barra lateral anima, cards levantam com sombra, tags do mundo saltam e os controles de vidro ganham um brilho que passa. Usa `scale`/`translate` independentes (não briga com `transform` de tooltips e labels) e desliga com "reduzir movimento" do sistema.
- **Bichos orgânicos:** vaca com barril, ombro e quadril embutidos, pescoço, focinho, narinas, olhos com brilho, orelhas, chifres curvos, pernas com joelho, úbere e rabo com tufo; manchas coladas no corpo. Ovelha com lã em cachos, franja e pernas com joelho. Galinha com asas, cauda e crista.
- **Copas menos geométricas:** cada tufo tem volume próprio (normal 60% "nuvem"), tufos maiores e redondos até 36 m do centro, e o shader das folhas escurece embaixo e ilumina a borda.
- **Vida (`src/world/campus/ReinoLife.tsx` + shader):** vento com rajadas nas árvores, trigo, juncos e plantações; bandeiras, toldos e tecidos tremulando; sombras de nuvem passando no chão de dia; 7 pássaros planando; 14 borboletas de dia; 70 vagalumes à noite; fumaça na forja e no sítio; folhas caindo da árvore-casa. Cada efeito custa uma chamada de desenho.
- **Assets:** `campus-reino-market-v9`, `campus-reino-land-v7` (~239 mil faces).
- **Medição:** o painel de navegador usado nos testes fica oculto e quase não desenha frames, então tempo de abertura e FPS medidos aqui não são confiáveis. O processador fica travado ~2,3 s no total durante a abertura. Medir no app nativo.

## Passe "FPS + noite + robôs" (2026-10-15)

- **Campus é o mundo padrão** (`src/core/store.ts`, `defaults.worldTheme`). Quem já escolheu Nave mantém a escolha salva.
- **Noite com luar:** lua azul forte, preenchimento do céu e exposição 1.3; lanternas continuam quentes.
- **Chamadas de desenho no panorama: 430 → 249.** (1) `mergeByKind` em `reinoMaterials.ts` junta cada GLB do Reino em uma malha por tipo de material (cor no vértice), separando o que fica dentro/fora da área de sombra; (2) nuvens instanciadas (45 → 1); (3) `ReinoRobotLod` esconde as micro-peças dos robôs (juntas, vedações, anéis) além de 16 m, só no Campus; (4) mapa de sombra atualizado a cada 2 frames.
- **Menos geométrico:** árvores distantes, arbustos, pedras, pinheiros (20 lados, perfil curvo) e troncos mais redondos. Paisagem `land-v8` (~404 mil faces); o total por frame fica ~930 mil triângulos, compensado pela queda de chamadas.
- **Robôs aprovados passeando** (`ReinoWanderers.tsx`): Git Bot, Bot de Manutenção e Drone do Core (mesmos modelos e presença da Nave) + 3 Agents padrão como NPC, rodando praça → estradas → pátios → ponte. Visual apenas.
- Removida a dica "Selecione uma sala…" do canto inferior esquerdo (aparecia como caixa vazia).
- Medição feita em Chrome headless (Playwright): chamadas e triângulos são confiáveis; FPS não (renderização por software).

## Passe "FPS real + atores do Core + campo" (2026-10-15)

**Medição no app nativo** (ponte `scripts/vite-bench-bridge.mjs` + `src/foundation/benchRunner.ts`, só em dev; pedir com `curl -X POST http://127.0.0.1:1420/__bench/request --data-binary @scripts/bench-scenarios-final.json`, resultado em `review/perf/bench-latest.json`; a janela do app precisa estar visível). 1536×890 @1,25:

| Cena | Base | Agora |
| --- | --- | --- |
| Campus panorama (Auto) | 22 | 53 |
| Campus sala (Auto) | 25 | 50 |
| Nave panorama (Auto) | ~15–23 | 50 |
| Nave sala (Auto) | 23 | 42 |

- **Auto é o padrão** com `QualityGovernor` (`src/world/qualityGovernor.tsx`): degraus de resolução 1,25 → 1,0 → 0,85 → 0,75, oclusão, brilho e detalhe de superfície, subindo e descendo pelo FPS medido. Alta e Desempenho continuam fixas.
- Brilho em meia resolução; sombra a cada 2 frames nos dois mundos; ruído procedural dos materiais do Reino trocado por uma textura de ruído 3D pré-calculada (o maior custo por pixel); telemetria de dev pesada a cada 3 s; pássaros removidos.
- Medir com outros renderizadores abertos (navegador interno, Playwright) derruba o resultado pela metade numa GPU integrada.
- **Atores do Core no Campus** (`src/world/campus/ReinoActors.tsx`): os mesmos Support Bots da Nave (Git, Manutenção, Drone, Almofadas) com presença, ação, local e gestos do Core; trocam de sala andando pelas estradas; Drone faz a patrulha da Nave no céu do Reino; Manutenção vai da forja à bigorna; o Agent que circula na Nave (`circulationIds`) passeia pelos pátios nas mesmas condições. Os "figurantes" inventados foram removidos.
- **Campo:** pomar com maçãs, muros de pedra, poço, carroça de feno, colmeias, galinheiro, varal, lenha, montes de feno, trilhas de terra, placa de direção (`land-v9`), e ~2.600 tufos de grama instanciados com vento (`ReinoGrass.tsx`, 1 chamada de desenho).

## Pipeline

Igual ao da Nave: script Python do Blender (`assets/blender/build_campus_reino_*.py`) → `.blend` + `.glb` versionados (`campus-reino-<peça>-vN`) → componente R3F em `src/world/campus/`. Geometria agrupada por material na exportação para manter poucos draw calls. O código do Campus fica em arquivos próprios para não colidir com o trabalho da Nave.

## Passe "Noite Estrelada + robôs andando + ateliê" (2026-10-15, tarde)

| Item | O que mudou | Onde |
|---|---|---|
| Céu noturno | Noite Estrelada: pinceladas que espiralam em vórtices, estrelas com halos em anéis, lua crescente com anel dourado. Câmera do Campus inclina até ~88° pra ver o céu. | `src/world/campus/reinoStarrySky.ts`, `ReinoWorld.tsx` (ReinoStarrySky), `World.tsx` (maxPolarAngle) |
| Escada do castelo | Cada degrau fica acima do morro em toda a pegada (o morro é smoothstep, mais íngreme que a escada) — sem grama atravessando. | `build_campus_reino_rooms.py` → `castle-v4` |
| Bandeiras | Flâmula de tecido com rabo de andorinha, UV.x = distância do mastro; shader `flag` ondula a ponta solta, o lado do mastro fica preso. | `campus_reino_kit.flag`, `reinoMaterials.ts` (kind `flag`) |
| Pinheiros | Verticilos de galhos com bordas recortadas e pontas caídas (`_skirt`), tronco com raízes; nada de cones empilhados. | `campus_reino_kit.tree_pine` |
| Árvores redondas | Mais tufos (10), todos sub 3, levemente irregulares; longe: 6 tufos. | `campus_reino_kit.tree_round/canopy` |
| Ovelhas | Lã única com relevo encaracolado + lóbulos que se fundem, cara escura longa com topete, orelhas, olhos, cascos; ~1/3 pastando. | `campus_reino_kit.sheep` |
| Árvore do Núcleo | Tronco mais alto, copa-guarda-chuva alta e recuada, segundo deck com cabana, barquinho com mastro e vela nos galhos (homenagem à casa da árvore de Hora de Aventura). | `campus_reino_treehouse.py` → `market-v12` |
| Agents nas salas | `ReinoYardAgent`: rotina de pátio (estações, pausas) equivalente ao `RoomAgentRoutine` da Nave; livres fazem ida ao mercado e voltam pelas estradas. Mesmos gates (presença, emergência, reduced motion). | `ReinoActors.tsx`, `World.tsx` |
| Git Bot | Ronda pelo pátio da sala dele, parando virado pra praça. | `ReinoActors.tsx` |
| Andar de verdade | Rotinas do Campus marcam `visualRoutine`, então propulsão/gestos de andar dos robôs ligam (antes o Miro deslizava). | `ReinoActors.tsx` |
| Tela de agente | Campus tem sala própria: Ateliê dos Autômatos (pedra, vigas, lareira com engrenagem, estantes, bancada com cabeça de autômato, pedestal com runas). Nave mantém a baia branca. | `build_campus_reino_studio.py` → `campus-reino-studio-v2.glb`, `ReinoStudio.tsx`, `AgentStudioScene.tsx` |
| Ruído | Lookup do ruído 3D com remapeamento smoothstep: sem degraus de voxel no relevo de perto. | `reinoMaterials.ts` |
| UI | Em foco de sala, as etiquetas Projeto/Sala não ficam mais por cima do "Sector Alpha". | `usability.css` |

Bench (app nativo, Auto): Campus panorama **49.8**, Campus sala **56.7**, Nave panorama **53.4** FPS. Land subiu pra ~589k faces (árvores/ovelhas), ainda dentro da meta.

## Passe "física, montanhas, forja, torre, ateliê vivo" (2026-10-15, noite)

| Item | O que mudou | Onde |
|---|---|---|
| Física dos robôs | Mapa caminhável gerado dos próprios GLBs (triângulos na faixa do corpo bloqueiam; pedra baixa = estrada mais barata). A* + suavização; andador com aceleração, frenagem e giro antes de andar. Ninguém atravessa parede, cerca, mureta da ponte ou plantação. | `reinoNav.ts`, `ReinoActors.tsx` |
| Drone | Rota própria acima dos telhados (Catmull fechada), descendo pra escanear cada pátio; a rota da Nave rodava no nível do chão no Reino. | `ReinoActors.tsx` |
| Clique no robô | Clicar num robô com a sala em foco não fecha mais a sala (marcador de clique no mundo 3D); em foco, seleciona o agente. | `worldHit.ts`, `App.tsx`, `AgentLifeRenderer.tsx`, `GrayboxAgent.tsx` |
| Paisagem | Anel de morros com florestas + cordilheira com rocha/neve (cor por vértice, ruído ridged), mais alta atrás do castelo. Far plane 480, névoa mais longe. Morros "massinha" removidos. | `build_campus_reino_vista.py` → `vista-v5`, `ReinoWorld.tsx` |
| Nuvens | Cúmulos de billboards macios (textura pintada em canvas), base reta, topo iluminado. | `ReinoWorld.tsx` (ReinoClouds) |
| Forja | Refeita: ferraria de pedra e madeira aberta pra praça, lareira com brasas e chaminé, fole, bigorna no toco, tina, parede de ferramentas, rebolo, caldeira de latão, autômato na bancada, placa. Faíscas da bigorna + luz da brasa piscando; fumaça na chaminé nova; corredor sem árvores até a câmera. | `forge-v5`, `ReinoLife.tsx` |
| Torre | Cursos de pedra, janelas em arco com peitoril, porta com ferragens, balcão com mãos-francesas, chapéu com cinta de latão, anéis de telha, mansarda iluminada, estrela de cristal; cristais hexagonais em cachos; anéis e cristais giram devagar. | `tower-v7`, `ReinoWorld.tsx` |
| Animais | Ovelhas com proporção real (pernas à mostra, lã fina, cabeça com focinho/orelhas); galinhas com cauda em leque, asas, crista, barbela, pés. | `campus_reino_kit.py` |
| Árvores | Copa dividida em 2-3 lóbulos sobre galhos (tronco bifurca), longe: um lóbulo. Grama alta removida. | `campus_reino_kit.py`, `ReinoLife.tsx` |
| Rio | UV na fita do rio: correnteza em faixas, espuma nas margens. | `campus_reino_kit.ribbon`, `reinoMaterials.ts` |
| Árvore do Núcleo | Copa mais leve, varais de luzinhas nos dois decks. | `market-v13` |
| Ateliê | Vitrais, canos de latão com manômetros, lanternas em correntes, ervas secando, mesa de mapas com globo, telescópio, vasos, painel com peças de robô, estação de runas, engrenagem girando no teto; os outros Support Bots trabalham lá dentro. Detalhe procedural ampliado pra visão de perto. | `studio-v3`, `ReinoStudioLife.tsx`, `ReinoStudio.tsx` |

Bench nesta sessão (máquina carregada: a Nave, sem mudanças, caiu de 53 → 27): Campus panorama 28.4, sala 28.3, Nave 27.1 — o Campus segue no mesmo custo da Nave. Refazer o bench com o app em primeiro plano e nada pesado aberto.

## Passe "folhagem, BMO, menu" (2026-10-16)

| Item | O que mudou | Onde |
|---|---|---|
| Drone "preto" | O LOD dos robôs escondia a carcaça (Ceramic) e o corpo (Elastomer) acima de 16 m; agora só some acabamento minúsculo. | `ReinoWorld.tsx` (ROBOT_TRIM) |
| Árvores | ~17,6 mil cartões de folhas (textura de raminho pintada em canvas, billboard, normal da copa, vento) espalhados por área sobre as copas; pinheiros ficam com as saias de agulhas. | `ReinoFoliage.tsx` |
| Céu estrelado | Sem `acos` nos laços (corda ≈ ângulo), turbilhões fora do raio pulados, nada pintado abaixo dos morros. | `reinoStarrySky.ts` |
| Vento | Bandeiras com onda maior e terceira harmônica; panos (toldos, varal, estandartes) e plantação balançam mais. | `reinoMaterials.ts` |
| Menu | Lateral sem barra de rolagem horizontal (rola só na vertical, invisível), ícones centrados; busca numa linha só, encolhe em janelas médias; ajustes pra janelas baixas. | `foundation/responsive.css` |
| BMO | Robô-console (homenagem) que mora na Árvore do Núcleo: é o corpo do Companion. Clique abre o Companion; a tela mostra o humor (ouvindo, pensando, confuso, alarme na emergência, preocupado com agente bloqueado, feliz/dança com sucesso, dorme à noite, joguinho quando à toa) e a barra do objetivo ativo. Anda pela praça no mapa caminhável. | `ReinoBmo.tsx`, `usability/companionSignal.ts`, `Companion.tsx` |

Bench (app nativo, Auto, janela na frente): Campus panorama **45.5**, Campus sala **56.7**, Nave **49.7** FPS.

## Git Bot ligado ao GitHub real (2026-10-25)

- **Ponte** `src/support/githubBridge.ts`: o botão "Atualizar issues, PRs e commits" do painel GitHub do projeto (`ProjectGithubPanel`) chama `syncProjectGithub`. Fluxo: evento real pro Git Bot (WORKING/ANALYZE, local = sala do projeto) → `sync_project_github` no back-end → diferença entre os itens antes e depois → evento SUCCESS/PRESENT com "N novidades — X issues, Y PRs, Z commits". Em falha: BLOCKED com interrupção e notificação.
- **Sem simulação no desktop:** no app nativo o Git Bot sai do ciclo de demonstração do `SupportRuntime` (fica "Aguardando sincronização do GitHub de um projeto"); no navegador, a demonstração pausa 90 s depois de atividade real.
- **No Campus:** o Git Bot anda até o lote do projeto (desvia de quem estiver no caminho e retoma) e mostra um quadro flutuante (`ReinoGitReport`) com repositório, contagens e os 4 itens mais novos por 2 minutos; clicar abre o projeto. Depois volta às rondas.
- **Rondas:** sem sincronização recente, o Git Bot alterna entre a sala dele e os lotes que têm projeto; a Manutenção alterna entre a forja e a porta dos outros prédios. Os dois usam raio de corpo de 0,30 m (a passagem em volta da Árvore do Núcleo é a única ligação com o lado do castelo).
- **Correção:** índice fracionário na ronda do Git Bot quando não havia outro lote (`Math.floor`).
