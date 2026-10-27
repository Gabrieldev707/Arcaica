# Checkpoint final de viabilidade visual

## Escopo e diagnóstico anterior à alteração

Centro de Comando + habitat/redoma/praça da Nave + Agent existente. Sem telas, Rooms, controllers, entidades operacionais ou integrações novas. Core, permissions e execução/background dos Blocos 01–03 protegidos pelos hashes anteriores. Nenhuma concept art nova.

Baseline em `review/checkpoint-visual/before`: sala, Panorama, fontes Blender/renderer e métricas anteriores. Fonte de direção: texto canônico, fichas v0.2 do Centro de Comando, Praça Central/redoma e Agent Nodus. Não usar galeria não canônica como blueprint.

Problemas observados: iluminação ambiente uniforme demais; shell, vidro e metal sem contraste suficiente; piso e sombras sem profundidade; roughness sem microestrutura; plantas finas e pálidas; globo com continentes grosseiros; Agent com face oval sobreposta e rim pouco integrado; praça muito pequena para convivência; redoma parece armação de maquete, sem grandes planos de vidro percebidos ou exterior espacial.

## Direção de produção

Manter branco cerâmico, preto de vidro, metais neutros, ciano controlado e verdes naturais. Tipografia/shell/sidebar permanecem aprovados. O protagonista continua sendo o mundo; drawer e ações existentes conservam hierarquia e handlers.

1. Resposta PBR coerente, microtexturas, oclusão de contato estática quando viável e luz direcional/ambiental com contraste. Luz funcional local e reflexos suaves.
2. Refino do Agent sem modificar identidade: lente integrada, LED/olhos, shell/pivôs/juntas, flippers e idle existentes.
3. Centro de Comando: superfícies/pedestal/holograma, estofamento/cadeiras, estações, estrutura e vegetação. Enquadramento verificável na UI real.
4. Habitat: metal/vidro, composição externa e espaço visto pelas janelas, praça ampliada com circulação/bancos/jardineiras e acessos aos slots existentes. Outras salas seguem simplificadas.

Qualidade é prioridade; não rebaixar preset/LOD silenciosamente para fechar FPS. Registrar custo de materiais/texturas, geometria, draw calls, FPS/frame time e memória estimada. Documentar cortes/simplificações de referência e limitar afirmações ao que foi medido. Capturas finais devem vir do app/R3F, não de render offline ou imagem ilustrativa.

## Aceite e evidência

Iterações por screenshots reais, comparadas às fichas. Entregar sala em alta resolução, close-up do mesmo Agent na sala, praça e Panorama completo, antes/depois, diferenças de fidelidade, métricas e build/lint/testes/regressões. O QA não confere aprovação estética automática; decisão de continuar o produto pertence ao usuário. Nenhum Bloco 04.

## Implementação final

Três iterações renderizadas no app: primeiro resposta PBR/luz/câmera; depois contato exportado, globo e praça; por fim lente/LED óptico, arcos/glazing e leitura do rótulo do Núcleo. O close-up inicial mostrava o guarda-corpo cruzando o rosto: a câmera de inspeção final fica dentro do perímetro da sala. Os olhos perderam o volume de botão; nove expressões continuam nos mesmos pivôs/contratos. Idle usa o clip Hover existente, com movimento reduzido respeitado.

Centro de Comando: piso com normal/roughness, metal escovado, estofamento com trama, polímero dielétrico, lente preta com clearcoat seletivo, vidro transparente, key/fill contrastantes, luzes funcionais locais, sombras de maior densidade durante Focus/Room, reflexo planar suave. AO real do Blender remapeado para contato moderado e exportado em COLOR_0. Vidro e emissivos ficam fora do bake.

Habitat: base e circulação contínuas de 24 m, estrutura metálica com acabamento cerâmico e inlay, grandes painéis de vidro, crown estrutural, galeria com bancos/jardineiras, cinco acessos aos slots existentes. Praça ampliada para 6,624 m no app, bancos curvos com assentos, vegetação periférica e passagem aberta ao redor do Núcleo. Agentes não foram duplicados na praça: as entidades existentes continuam em suas salas operacionais.

Agent fonte: 0,28 m de altura, lente conformada à cabeça, abertura LED plana, shell/juntas/flippers/hoverbase separados, clearcoat apenas na cabeça/lente. Amplificação de leitura existente de 3× preservada (0,714 m em uma instância de escala 0,85); não confundir com escala literal da ficha. Sala 1×, mesa Ø2,2 m/0,75 m do piso; Núcleo fonte 8 m, instância 0,46× = 3,68 m. Layout lógico de Rooms e atribuições de Agents inalterado.

A imagem externa da Terra vem da [NASA Blue Marble](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/), crédito NASA GSFC/Reto Stöckli/Robert Simmon. JPEG oficial convertido para PNG com transparência de fundo e empacotado localmente. O pequeno globo é um atlas derivado dessa vista; o hemisfério não observado fica como campo de varredura escuro, sem inventar continentes. Não é mapa científico. Nenhum download ocorre no runtime.

## Diferenças conscientes frente às fichas

| Elemento | Diferença restante / motivo |
|---|---|
| Redoma | Corte frontal e abertura superior de inspeção; planos traseiros/laterais e arcos definem o habitat. Casca fechada ocultaria Rooms e agentes no Panorama. Não é redoma selada simulada fisicamente. |
| Vidro | Alpha + especular PBR; sem refração volumétrica/ray tracing e sem reflexos completos do mundo em todos os painéis. Evita múltiplas capturas refrativas e preserva seleção através do vidro. |
| Iluminação | Luz direta, ambiente gerado localmente, AO estático e reflexo planar da sala. Sem GI dinâmica/path tracing/SSAO global; oclusão não responde ao movimento dos móveis, que permanecem estáticos. |
| Vegetação | Folhas e frondes modeladas com materiais distintos; ainda mais estilizadas e menos orgânicas que a ilustração. Sem translucência botânica, texturas fotográficas por espécie ou vento complexo. |
| Bancos/cadeiras | Silhueta e materiais respeitados; costuras, ergonomia e detalhes industriais simplificados. Trama de tecido visível sobretudo em proximidade. |
| Holograma | Esfera emissiva com atlas e órbitas, sem volume holográfico real. Telas são arte local de apresentação; estado verdadeiro permanece nos contratos/UI. |
| Outras Rooms | Continuam simplificadas conforme escopo; árvores esféricas e props graybox nessas salas permanecem visíveis no Panorama. |
| Escala | Nave 24 m, sala 6,4 m e praça 6,624 m adaptadas aos slots aprovados; Agents amplificados para leitura. Não reproduz literalmente cada distância da prancha. |
| Terra | Vista distante em plano, em vez de planeta físico com atmosfera e iluminação orbital. Composição estável, nenhum serviço externo. |

Essas diferenças são apresentadas para revisão estética, sem equiparar o app a um render offline da referência. Nenhum Bloco 04 foi iniciado.

## Pipeline reproduzível

1. `node scripts/build-habitat-textures.mjs` — arte local das telas/piso.
2. Python 3.12 + Pillow/NumPy: `scripts/build-production-textures.py` — mapas PBR e atlas; NASA só na preparação inicial.
3. Blender 5.2: `--background --python assets/blender/build_arcadia_assets.py` — GLBs locais + fontes `.blend` + manifesto. Preserva o asset Campus; aceita `-- agent-canonical vessel-habitat` para refino parcial.
4. `node scripts/visual-assets-qa.mjs` — import real glTF, escala, clip/pivôs/faces, COLOR_0, 14 hashes protegidos.
5. `node scripts/checkpoint-visual-qa.mjs` — app real, preset Alto, 2560×1440, dez capturas, câmera de inspeção somente DEV. O helper só enquadra o renderer; não grava Core, não cria controllers ou páginas. Zoom de Room permite aproximação de 0,7 m.
6. `node scripts/checkpoint-performance.mjs` — 300 frames por vista, sem outro navegador de QA concorrente, idle ativo.

GLBs com mapas PBR/AO passaram de 4 MB para um teto explícito de 10 MB por asset. Guard estrutural de integração passou de 450 mil para 650 mil triângulos, com custo medido: sem reduzir a qualidade para cumprir o teto anterior. Não houve alteração silenciosa de preset, LOD ou resolução. O app mantém o padrão Balanceado; Alto aumenta DPR, sombras e reflexo. Métricas e limites de memória em `QA_VISUAL_VIABILITY_CHECKPOINT.md`.
