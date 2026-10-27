# Arcádia — Visual Integration Pass

## Registro anterior à alteração

Expansão funcional interrompida após o Bloco 03. Sem novos controllers, páginas, entidades, providers ou fluxos. Contratos, estado, adapters e execução aprovados ficam protegidos por hashes em `review/visual-pass/protected-hashes.json`. O passe depende da aprovação visual antes de Missions/Goals ou outro bloco.

### Graybox e divergências observadas

- Agent atual: esferas independentes, torso oval, face pouco recortada, ausência de gola/juntas/anel lateral/base propulsora e junção canônica cabeça-corpo. Flippers e estados funcionam, mas proporções/material não reproduzem o turnaround. Não há arquivo Blender/GLB.
- Rooms: plataformas circulares e paredes retas com props simbólicos. Centro de Comando carece de parede curva, painel integrado, mesa holográfica detalhada, estações, cadeiras, guarda-corpo e vegetação modular. Demais salas permanecem explicitamente graybox nesta substituição progressiva.
- Núcleo: cilindro transparente com linhas e wireframe. Não tem anéis estruturais/coroa/base detalhada nem integração da praça. Campus usa tronco cilíndrico/copa poliédrica, distante da árvore orgânica oficial.
- Iluminação: intensidades elevadas e superfícies sem ambiente de reflexão; vidro/plástico/metal pouco distintos. Proporções de Agent estavam ampliadas para legibilidade, sem unidade de referência declarada.
- Room Focus/interior: drawer + card de agente/execução + toast de permissão podem ocupar três superfícies simultâneas. O robô perde protagonismo. Controles precisam de apresentação compacta e expansão temporária, mantendo as ações existentes.

### Ordem de substituição

1. Agent único, com shell branco, face de vidro escuro, gola/juntas discretas, duas asas/flippers, base flutuante, LEDs laterais/ciano. Mesmo mesh compartilhado pelas oito instâncias; materiais e presença variam.
2. Centro de Comando da Nave: ambiente modular inspirado diretamente em `04_NAVE_PRODUCTION/01_command_room.png`, mantendo Room/Project e posição lógica. As outras quatro Rooms e o Salão do Conselho mantêm os proxies existentes neste passe.
3. Núcleo da Nave: coluna de energia, base/coroa/anéis, circuito e paisagismo da praça aprovada. Árvore do Campus recebe asset orgânico separado a partir de `06_nucleus_tree_OFFICIAL.png`, sem copiar quiosques/novas entidades ilustradas na prancha.
4. Materiais/luz/câmera e superfícies contextuais. Nenhuma alteração do Command Center ou da navegação lógica.

### Direção e pipeline

Pranchas v0.2 são referência principal; texto canônico prevalece. Branco cerâmico `#eef3fa`, vidro preto `#07111d`, ciano `#53d5ff`, metal fosco `#7e8f9e`, verde natural `#608b45`. Tipografia e UI Theme existentes. Composição: espaço 3D no centro, drawer contextual único à direita, faixa compacta de agente na base esquerda; opções detalhadas temporárias. Os controles aprovados conservam rótulos/handlers.

Blender instalado: 5.2.2 LTS. Fonte procedural reproduzível em `assets/blender/build_arcadia_assets.py`, cenas editáveis `.blend` e exportação GLB glTF 2.0 em `public/assets/arcadia`. Pivôs nomeados, materiais PBR, metros na fonte, Y-up na exportação. Sem Draco/URLs de decoder nem HDR externo. R3F carrega arquivos locais e compartilha geometria; materiais de Agent são isolados por instância para não vazar Presence. Animação básica exportada/consumida no renderer, sem escrever Core.

A ficha indica Agent ~0,28 m, mesa ~0,75 m de altura e ~2,20 m de diâmetro, núcleo Nave ~8 m e árvore ~6,5 m. A fonte registra metros. A apresentação do Agent usa ampliação declarada para legibilidade do ecossistema; não será descrita como escala arquitetônica 1:1. Mesas/cadeiras/estrutura mantêm proporções internas; bases existentes são respeitadas na integração.

## Validação e evidências

Capturas antes do passe preservadas em `review/visual-pass/before`. Comparações controladas devem usar os estágios visuais graybox / agent / room / integrated, sem mudar estado operacional. GLBs devem ser analisados por dimensões, materiais, nós/triângulos e clips; navegador verifica carregamento local, expressão, animação, câmera e métricas do renderer. Performance medida em SwiftShader é evidência do ambiente local, não certificação de GPU física.

Resultados, limitações e comparação final serão registrados em `QA_VISUAL_INTEGRATION_PASS.md`. Regressão integral dos scripts de Blocos 01–03, build, lint e testes de controllers são obrigatórios. Não se atribui aprovação visual automática ao resultado técnico.

Referências técnicas do pipeline: [Blender glTF](https://docs.blender.org/manual/en/4.4/addons/import_export/scene_gltf2.html), [Drei useGLTF](https://drei.docs.pmnd.rs/loaders/gltf-use-gltf), [Drei useAnimations](https://drei.docs.pmnd.rs/abstractions/use-animations).

## Implementação e limites do passe

- Quatro arquivos `.blend` editáveis e quatro GLBs exportados no Blender instalado. Fonte em `assets/blender`; manifest com bounds em metros em `public/assets/arcadia/manifest.json`.
- Agent: 0,208 × 0,280 × 0,178 m, sem pernas, duas flippers, face/LEDs/gola/base flutuante. Oito instâncias compartilham geometria e isolam materiais LED. Grupos `Face_<Presence>` e pose consomem o Presence Manager aprovado. Animação de cena exportada é consumida por `useAnimations`; o renderer nunca escreve Core.
- Centro de Comando: base Ø 5,6 m, mesa Ø 2,2 m e altura de 0,75 m acima do piso, parede curva com banda de vidro, estações/cadeiras, plantas e painel/globo emissivos. Este primeiro kit aberto tem 2,54 m de envelope; não é reprodução arquitetônica final de toda a ficha (~2,8 m).
- Núcleo Nave: coluna/coroa/anéis e praça modular, 8 m na fonte e fator de apresentação 0,46× no slot existente. Árvore: tronco/raízes/ramificações, veios e copa orgânicos, envelope de 6,156 m e fator 0,72×. Não cria quiosques/salas/personagens ilustrados na prancha.
- Agent usa 3× de ampliação antes do fator existente 0,85 da Room: altura exibida ~0,714 m. Conserva legibilidade do graybox; não declara escala arquitetônica 1:1. Medidas físicas e fatores explícitos permitem revisão visual.
- `useGLTF` local, sem decoders Draco/Meshopt externos. Reflexão produzida por Lightformers locais, sem HDR/texture remoto. Bias da luz principal evita acne; vidro não projeta sombra opaca.
- Props estáticos agrupados por material no Blender: Room 10 meshes, Núcleo Nave 7, árvore 4. Agent preserva 20 meshes articulados/displays. Cache GLTF compartilha geometrias; materiais de Agent são clonados e descartados ao desmontar.
- Drawer compacto concentra Goal/Mission, agentes e decisões ASK. Tasks e Findings/Artifacts ficam em expansões temporárias. Faixa menor de agente/execução e aviso operacional compacto conservam handlers/rótulos. Cards e mensagens do Núcleo continuam completos.
- `?visual-stage=graybox|agent|room|integrated` controla apenas comparação do renderer. Sem nova página/controller/estado operacional. Default `integrated`; métricas são somente leitura e somente desenvolvimento.
- Enquadramento específico do Centro de Comando importado mantém os dois Agents inteiros visíveis. Arrastos de câmera são distinguidos de cliques no mesh por distância do gesto; callbacks de seleção/foco continuam os mesmos. O dock ocupa a base e recolhe durante avisos temporários.

Permanecem graybox: quatro Rooms da Nave, todas as Rooms do Campus, plataforma/cúpula/passarelas gerais e vegetação periférica. O passe prova o primeiro kit e a substituição progressiva, sem declarar modelagem final de todo o ecossistema. A superfície operacional do Núcleo não foi redesenhada. Aprovação visual humana permanece pendente antes de qualquer expansão funcional.

### Reprodução dos assets e QA

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' --background --python assets/blender/build_arcadia_assets.py
node scripts/visual-assets-qa.mjs
node scripts/visual-integration-qa.mjs
node scripts/visual-performance-qa.mjs
```

Export glTF 2.0 GLB com Y-up, extras de medidas e animações de cena. `.blend1` são backups automáticos de iterações; `.blend` é a fonte corrente. Comparação navegável em `review/visual-pass/comparison.html`. Resultados e limitações em `QA_VISUAL_INTEGRATION_PASS.md`.
