# Centro de Comando e Nave — passe de acabamento

## Registro antes das alterações

Pedido de 03/10/2026: concluir uma sala e a apresentação da Nave, mantendo Blocos 01–03. Sala escolhida: Centro de Comando, a mesma prancha enviada pelo usuário. Referência da Nave: Praça Central / cúpula `04_NAVE_PRODUCTION/06_central_plaza_dome.png`. A foto adicional do usuário ainda não foi apresentada; nenhuma arquitetura nova será inventada para substituí-la.

Baseline preservado em `review/room-finish/before`: interior, Panorama, GLB da sala e gerador anterior. Antes: cadeiras formadas por caixas, telas com cinco barras, globo sem conteúdo, vegetação esparsa, piso sem paginação, guarda-corpo como tubo, plataforma da Nave sem acabamento/cúpula.

## Alvo visual e escopo

- Sala circular completa: casca curva, janelas em módulos, painel panorâmico, entrada, guarda-corpo transparente, mesa de estratégia, cadeiras ergonômicas, três estações, plantas e luminárias. Planta e props vêm da ficha; sem salas/personagens novos.
- Todos os materiais da ficha: branco cerâmico, cinza claro/escuro, vidro preto, ciano emissivo, vidro transparente, metal fosco e folhas naturais. Superfícies e monitores recebem texturas locais reproduzíveis. Dados gráficos das telas são ilustração da ficha; estado operacional permanece no Core/Presence/UI.
- Nave: plataforma paginada, acessos às posições existentes, LED/corrimãos, núcleo/praça com bancos/jardineiras/terminais, estrutura e vidro da cúpula. Corte de apresentação da cúpula deixa a navegação e as salas legíveis. Outras quatro salas mantêm o graybox aprovado.
- UI, tipografia e identidade existentes. Uma superfície contextual principal e expansões temporárias; câmera dedicada à sala evita que os painéis escondam o espaço.

Fonte Blender em metros; mesa Ø2,20 m / altura 0,75 m, cadeiras ~0,90 m, estações ~1,60 m e pé-direito 2,80 m. As ampliações de apresentação do Agent e do núcleo continuam declaradas no renderer; isso não é escala global 1:1.

## Preservação e aceite

Sem novos controllers, páginas, entidades, fluxos ou serviços. Core → Event → Presence/World Manager → UI/3D. ALLOW/ASK/DENY e background não mudam. Hashes do passe anterior devem permanecer iguais.

Verificar GLB real com texturas embutidas, dimensões, materiais, animação, carregamento local, enquadramentos e performance. Executar build/lint, 30 testes, regressão dos Blocos 01–03 e QA visual. Capturas antes/depois em `review/room-finish`; relatório em `QA_ROOM_AND_VESSEL_FINISH.md`.

O objetivo é fechar o conteúdo visual deste kit. Aprovação de fidelidade à prancha é humana e não será inferida de build/testes. Expansão funcional permanece parada.

## Entrega do kit

`finish_habitat.py` modela o Centro de Comando, a praça/núcleo e o habitat da Nave; o gerador anterior continua responsável pelo Agent e pela árvore do Campus. Cinco cenas `.blend` editáveis, cinco GLBs locais, quatro texturas embutidas e manifest de medidas. `build-habitat-textures.mjs` reproduz a arte das telas e o piso sem downloads. A arte contém dados ilustrativos explicitamente simulados; decisões operacionais continuam nos contratos aprovados.

Sala: base Ø6,40 m, raio de parede 3,06 m, pé-direito 2,80 m acima do piso acabado. O diâmetro foi ampliado do kit de 5,60 m para acomodar três estações e circulação sem ocultar os Agents; a ficha não fixa esse diâmetro. A posição lógica da sala permanece igual. Mesa Ø2,20 m / altura 0,75 m, seis cadeiras de estratégia e três de operador, três estações com dois monitores cada, teclados/mouses/drawers, painel panorâmico curvo, globo UV, duas estantes, seis jardineiras maiores e vasos de bancada/estante, seis módulos de vidro, sete colunas, cove/downlights e guarda-corpo com entrada.

Materiais: shell branco, upholstery cinza claro, juntas cinza escuro, FaceGlass preto brilhante no Agent e bezels, azul emissivo, Glass transparente, metal fosco/polido e três tonalidades de folhas. Piso paginado, painéis e globo têm UV/texturas reais. `MeshReflectorMaterial` oferece reflexão planar na sala em Focus/Room; resolução 256 no Balanced e 512 no High, desligada no Performance e no Panorama.

Habitat: deck Ø24 m, cinco passarelas nas posições existentes, corrimãos, galeria posterior com oito vãos, oito nervuras, vidro da cúpula e anéis/cove, doze jardins periféricos. Praça: núcleo de 8 m na fonte, seis conjuntos de bancos/jardineiras e três terminais como props da ficha. Corte de apresentação abre teto/frente para preservar leitura e seleção; o modelo não cria espaços lógicos novos.

Meshes estáticos são transformados para origem comum, agrupados por material e simplificados para web. O Agent articulado e seus nove grupos de presença não são simplificados. Texturas são locais, empacotadas no Blender e embutidas no GLB. Nenhum decoder/HDR externo. Vidro não bloqueia raycast para elementos atrás dele nem projeta sombra opaca.

Câmera da sala reserva 320 px para o drawer por projeção, sem alterar estado do Core ou interromper Orbit/background. Anchors dos dois Agents são dados de apresentação em `visualAssets.ts`; UI labels e GLB usam o mesmo cálculo. O card operacional foi deslocado para a base, deixando robôs e piso visíveis; expansões mantêm os mesmos handlers.

Reprodução:

```powershell
node scripts/build-habitat-textures.mjs
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' --background --python assets/blender/build_arcadia_assets.py
node scripts/visual-assets-qa.mjs
node scripts/room-finish-qa.mjs
node scripts/visual-regression.mjs --gpu-auto
node scripts/visual-performance-qa.mjs --gpu-auto --long
```

Comparação: `review/room-finish/comparison.html`. Este documento complementa o passe anterior; medidas/contagens do primeiro kit permanecem registros históricos. Outras quatro salas da Nave e todas as salas do Campus continuam nos proxies aprovados. O objetivo desta entrega é uma sala acabada e o habitat que a abriga, não a modelagem de todas as salas. A foto adicional do usuário ainda pode orientar revisão da Nave; nenhum bloco funcional novo foi iniciado.
