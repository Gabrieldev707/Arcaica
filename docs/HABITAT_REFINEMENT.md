# Nave / redoma / praça — refinamento visual

Pedido de 2026-10-03 após a Front-end Foundation: refinar materialidade, habitabilidade e vegetação na Nave existente. Implementação visual autorizada pelo pedido de continuação, sem um novo bloco funcional. Documentação canônica > handoff v0.2 > prompt > interpretação. Referência principal: `04_NAVE_PRODUCTION/06_central_plaza_dome.png`.

## Diagnóstico antes de alterar

- Piso do habitat usa o mesmo tile claro quase uniforme em toda a superfície. As cinco passarelas são caixas elevadas; a circulação não tem zonas claras de acabamento.
- Cúpula: tubos redondos grossos, faixas de vidro sem juntas, pouca diferenciação entre perfis portantes e encaixes. Algumas nervuras passam pelo meio dos painéis em vez de enquadrá-los.
- Praça: base circular simples, bancos em arcos grossos e vasos de vegetação com pouca variação de folhas. A integração base/circulação/coluna é superficial.
- Núcleo: coluna e tampa branca lisas, poucos detalhes de montagem e material. A fonte de 8 m é apresentada em escala 0,46 na composição existente; não mudar essa escala ou o anchor do Núcleo.
- Plantas do habitat usam lâminas simples; os proxies das quatro Rooms restantes ainda têm copas geométricas. Centro de Comando/Agent já têm Final Art Pass próprio e serão preservados.
- Fundo: Terra local e Stars já existem. Refinar sua intensidade/composição, sem inventar eventos ou ocupar a cena com wallpaper.

## Intervenção delimitada

Dois assets autorizados: `vessel-habitat` e `nucleus-vessel`. Modelagem Blender em metros, mapas PBR procedurais locais, GLB com texturas embutidas, consumo R3F existente. Exportar primeiro para staging, validar e só então importar na aplicação. Preservar fontes/GLBs/mapas da sala, Agent e Campus, além dos 14 arquivos protegidos, da fundação de vidro e dos contratos.

- Piso: módulos anulares, paginação e juntas finas, zonas de circulação com contraste moderado, superfície mineral acetinada, bordas metálicas e guias luminosas descontínuas.
- Redoma: perfis estruturais chanfrados, encaixes em pés/coroa, travessas e juntas alinhadas ao vidro. Vidro com menor metalness/tinta e sem camadas de refração caras. Manter o corte aberto de apresentação para interação e leitura das Rooms.
- Praça: bancos proporcionados com assento de madeira, apoios e jardineiras integradas; respiro e caminhos livres nas cinco conexões existentes. Não criar terminais operacionais novos: props ilustrativos existentes continuam sem controller.
- Núcleo: preservar coluna/coroa da ficha; estratificar base, metal, polímero, sleeve, canais e encaixes. Emissive ciano moderado, base conectada às trilhas do piso.
- Vegetação: folhas arqueadas/tapered com nervuras, agrupamentos orgânicos e variações determinísticas, vasos com borda/solo. Reaproveitar materiais/batch, sem alpha cards para folhas. Substituir somente os proxies de plantas da Nave por vegetação do habitat nas mesmas posições.
- Luz: reduzir a sensação de branco estourado no habitat, preservar a iluminação aprovada da Room Command e toda iluminação do Campus.

## Validação prevista

Baseline novo e comparação em `review/habitat-refinement/`, sem substituir a Front-end Foundation. Capturas reais 2560×1440 de Panorama/redoma/piso/praça/núcleo/plantas e verificação da sala preservada. Medições antes/depois e ablações visuais temporárias de folhas/vidro/luzes para observar custo, sempre restauradas e identificadas como experimento de renderização.

Build/lint, 30 testes operacionais + 3 de apresentação, review QA da fundação, regressão 93 checks dos Blocos 01–03, checks GLB/PBR/escala/hashes. Resultado visual será iterado no app e descrito no relatório QA; build não equivale à aprovação estética. Nenhuma expansão funcional ou serviço externo.

## Resultado implementado

- Redoma: nove nervuras chanfradas delimitam oito bays traseiros. Encaixes, pés isolados, painéis de inspeção, coroa e travessas enquadram as grandes faixas de vidro. Acabamento de alumínio revestido, juntas grafite e iluminação de serviço quente/ciano.
- Chão: quatro zonas anulares com módulos e juntas reais; galeria com material próprio, inlays metálicos, guias embutidas descontínuas e cinco acessos na posição existente. Uma transição inclinada conecta o desnível já existente da praça.
- Praça: bancos periféricos com ripas de madeira, apoios metálicos e luz de cortesia, jardineiras integradas e circulação ao redor do Núcleo. Bancos curvos existentes ganharam assentos e acabamento. Props informativos existentes continuam ilustrativos, sem novo fluxo.
- Núcleo: base em camadas, collar de montagem, encaixes, pequenos pontos de inspeção, sleeve transparente e canais luminosos. Altura fonte 8 m, escala de apresentação 0,46 preservada; não é uma nova entidade operacional.
- Plantas: folhas curvas com variação de tamanho/rotação, nervuras, pecíolos e duas silhuetas (folhagem ampla/palma). Solo e bordas dos vasos modelados. Os proxies geométricos das quatro Rooms da Nave são ocultados apenas no estágio integrado; as substituições estão nos mesmos anchors do GLB do habitat. Campus/graybox permanecem intactos.
- Materialidade/ambiente: mapas locais de cor, normal e roughness para mineral, madeira e folhas; iluminação geral do habitat calibrada. Terra já existente teve escala/opacity levemente reduzidas. Campo de estrelas existente mantido; sem novos elementos orbitais ou eventos.

### Iterações observadas no app

Baseline capturado antes da alteração. A primeira exportação tinha excesso de tubos nos segmentos luminosos e vértices duplicados por AO de cantos. Faixas luminosas planas reduziram geometria; o AO foi mantido como cor por vértice sem diferenças artificiais entre cantos adjacentes. A primeira captura integrada revelou metal/juntas escuros demais. A segunda calibração clareou os metais, suavizou o grafite e ajustou o piso acetinado e o ciano. Capturas da primeira iteração continuam em `review/habitat-refinement/iteration-01/`.

### Pipeline reproduzível

1. `python scripts/build-habitat-refinement-textures.py` — dez mapas técnicos procedurais, sem downloads/concept art.
2. Blender 5.2.2 LTS: `--background --python-exit-code 1 --python assets/blender/run_habitat_refinement.py` — somente habitat/praça em staging. Reutiliza helpers de modelagem existentes sem executar/modificar os generators aprovados da sala/Agent.
3. O runner aplica `habitat_surface_finish.py` e packing ao final. Recalibração sem remodelar: Blender `--background --python-exit-code 1 --python assets/blender/pack_habitat_refinement.py`.
4. `node scripts/habitat-refinement-assets-qa.mjs --stage` — GLB/PBR/escala/preservação.
5. Publicar somente os dois `.glb`, os dois `.blend` correspondentes e suas entradas no manifest. Consumidos pelo loader R3F existente, sem novo controller.

### Simplificações conscientes e diferenças restantes

A cúpula continua um corte de apresentação aberto na frente e no topo, conforme a composição anterior; não simula um volume hermético fechado. Vidro usa superfície PBR transparente com roughness baixo, sem refração física/caustics. Piso usa grain normal e roughness moderados; não há reflexo planar novo em toda a Nave. Vegetação é estilizada e estática, com geometria opaca de dupla face; não há simulação de vento. Folhas compartilham material por asset, sem materiais por planta.

A apresentação permanece estilizada em tempo real: não reproduz integralmente a iluminação fotográfica da prancha. As quatro Rooms que já estavam simplificadas continuam simplificadas; isso limita a percepção global de ambiente final, embora habitat/praça tenham sido refinados. A sala Centro de Comando e o Agent não foram refeitos neste passe.

### Orçamento explícito

Habitat final: 11,469 MB (decimal), 176.084 triângulos, 13 materiais/meshes; praça/Núcleo: 6,639 MB, 103.246 triângulos, 14 materiais/meshes. O teto de arquivo do habitat foi explicitamente ampliado de 10 para 12 MB para comportar o acabamento. Não houve mudança de preset, resolução ou cortes silenciosos de qualidade. O AO por vértice permanece nos GLBs; meshes são agrupados por material para reduzir submissions. Texturas são embutidas e reusadas dentro de cada asset, mas existem duplicações entre os dois GLBs.

## Escopo encerrado aqui

Nenhum novo bloco, página, entidade, contrato, integração ou fluxo. A estética é entregue para avaliação do usuário; testes técnicos não substituem aprovação visual. Evidências e medições finais em `QA_HABITAT_REFINEMENT.md` e `review/habitat-refinement/comparison.html`.
