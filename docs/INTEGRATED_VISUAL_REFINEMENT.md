# Refinamento integrado — Blender / R3F / Glass

Brief recebido em 2026-10-03: finalizar o habitat existente para avaliação visual de continuidade. Prancha checklist orienta acabamento; documentos canônicos vencem divergências. Todos os sete documentos canônicos foram lidos; cópias do handoff são byte-idênticas. Master prompt do root/handoff têm texto igual. A fase final visual explicitamente pedida substitui a restrição inicial de permanecer em graybox, sem autorizar expansão funcional.

## Antes de alterar

Baseline verificado por hash contra o passe anterior. Capturas reais da versão sem alterações preservadas em `review/integrated-refinement/before/`. Núcleo opaco parece tubo; a praça é pequena na composição. Folhas atuais têm hastes expostas e palmas com muitas partes; piso sem riqueza próxima da referência. Redoma carece de detalhes de montagem e luz integrada. Robots já são canônicos e animados, mas hover sem propulsão visível; UI tem tipos pequenos e bordas uniformes que parecem overlay.

## Decisões autorizadas por este pedido

- Refinar os dois assets de habitat/praça no Blender, mantendo arquivo/source anterior em snapshots. Aumentar o diâmetro da praça em 12% (diâmetro fonte anterior 14,4 m → 16,128 m; área +25,44%), preservar altura de 8 m e escala de apresentação 0,46. Ajustar a rampa e os acessos visuais; posições lógicas das Rooms não mudam.
- Núcleo mantém proporções/linguagem de coluna e halo, passa a energia translúcida com hélice/aneis e movimento controlado. Leitura de runtime/pause/permission é derivada de Core, sem gerar estados/eventos a partir de animação.
- Folhagem com lâminas mais arqueadas/serrilhadas, variação de porte e verde; substituir silhuetas de palmas com palitos, sem multiplicar plantas. Piso recebe variação modular PBR, caminhos e guias mais legíveis. Redoma preserva bays e corte aberto, acrescenta leitura de montagem/iluminação.
- Centro de Comando conserva o Final Art Pass: geometria, mapas, displays e GLB aprovados não são descartados. Refinamento de materiais/reflexos/iluminação da apresentação e holograma ocorre em R3F. Agent conserva mesh, pivots, expressões, arms/flippers e animação base; acrescentar hover/microanimação/LED vivos, sem pernas ou braços articulados da nova imagem.
- Borboletas são elementos ambientais render-only com geometria instanciada, voo/flap sutil e proximidade; não são NPCs/Agents/entidades de Core.
- Vidro/sidebar/dock continuam Expandido/Compacto/Oculto. Apenas acabamento CSS/densidade/tipografia, mantendo preferência de opacidade e contraste mínimo 4,5:1. Não criar painel/configuração/fluxo novo.
- Presets existentes recebem níveis documentados de efeitos; reduced-motion congela movimento ambiental e hover adicional. Sem dependências novas, LLMs, conexões ou serviços reais.

## Frentes de execução

Blender: modelos/materiais, praça +12%, vegetação/encaixes, export staging→validar→publicar. R3F: energia/hover/ambientação, borboletas, iluminação/reflexos/efeitos limitados; UI: acabamento glass e hierarquia dos componentes existentes. Não há novo bloco funcional ou controller.

## Validação

Build/lint; 33 testes existentes; regressão 93 checks; QA da fundação, contratos/hashes, GLB/PBR/escala/câmera/idle/reduced-motion e novas superfícies ambientais. Capturas 2560×1440 e comparação antes/depois. FPS/calls/triângulos/materiais/texturas/memória antes/depois, sem Blender/QA concorrente na GPU; documentar custos e diferenças restantes. A imagem-alvo não vira promessa de reprodução fotográfica integral nem testes equivalem à aprovação estética.

## Implementação entregue

**Blender:** `integrated_habitat.py` usa os helpers de exportação existentes, sem executar os builders históricos. `run_integrated_refinement.py` exporta apenas habitat/praça para staging; `pack_integrated_refinement.py` conserva AO em cor por vértice POINT e agrupa por material. Validador GLTFLoader verifica os arquivos reais antes de publicar. Blender 5.2.2 LTS, unidades em metros, mapas PBR locais 1024/512. Arquivos `.blend` e GLBs publicados correspondem ao staging validado.

- Redoma: encaixes de vidro/arcos, inspeção nos pés, pequenos beacons e coves; estrutura portante, oito bays traseiros e crown preservados. Vidro e metal têm roughness e resposta ambiental distintas.
- Piso: mapa mineral com juntas, variação por placa e microgrão; caminhos mais escuros, trilhas/inlays estreitos e guias LED. Praça ampliada e rampa recalculada; positions lógicas das Rooms intactas.
- Praça: mantém seis bancos curvos, três props informativos e circulação. Madeira/metal/polímero diferem. Plantas da praça afastadas dos encostos para evitar interpenetração; mesmo número de plantas. A medida de 12% é linear, não um aumento de 12% na área.
- Núcleo: sleeve e coluna transparentes (alpha 0,07 / 0,022), emitter plates e anéis; materiais calibrados para não esconder a hélice atrás de uma massa ciano opaca.
- Vegetação: folhas curvas com lâmina/nervura, fronds contínuas em vez de pinnae/palitos soltos, materiais opacos de dupla face e variação determinística. Batches por material, sem um objeto/draw call por folha.

**R3F:** `HabitatLife.tsx` é uma camada de apresentação que apenas lê Core. `NucleusEnergy` deriva WORKING/WAITING/PAUSED/STABLE, com hélice e anéis animados; essas labels são projeções visuais e não novos estados operacionais. ASK reduz energia; Emergency Pause reduz luz, muda a hélice para âmbar e congela hélice/rotação/pulsação. A estrutura emissiva ciano continua ligada. A retomada depende do controle existente do Core.

Agent mantém mesh/pivots/expressões/escala do Final Art Pass. Hover base continua o clip aprovado; flippers/head recebem micro movimento e LED recebe pulso de 4,5%, modulados pela Presence. Propulsão e anel de luz têm cor/intensidade derivadas da Presence, sem modificar facts. O robô OFFLINE não ganha animação. `prefers-reduced-motion` congela os movimentos ambientais/adicionais e o clip idle, mantendo qualidade geométrica/material.

Quatro borboletas luminosas estilizadas orbitam a praça com flap e reação discreta ao ponteiro. As oito asas e quatro corpos são dois InstancedMeshes, sem hit targets, controllers, missões, colisão ou navegação. PERFORMANCE usa duas; HIGH/BALANCED/AUTO usam quatro. Culling ambiental quando câmera está além de 36 unidades. Holograma existente gira lentamente sem trocar a textura ou fabricar informações.

HIGH acrescenta bloom HDR sutil e SMAA; reflexo planar da praça é 256², além do reflexo existente do Centro de Comando. BALANCED mantém reflexo da Room e glows analíticos, PERFORMANCE conserva a política anterior de sombras/reflexos mais leves. Sombras 4096² HIGH / 2048² BALANCED e DPR existentes preservados. Não houve redução silenciosa do preset.

**Front-end:** vidro com highlight interno, gradientes discretos, tags/fontes maiores, alinhamento/spacing e densidade refinados. Sidebar Expandido/Compacto/Oculto e dock continuam existentes; opacidade e política de contraste usam o módulo aprovado sem alterações. UI clara/escura mantêm backgrounds calculados, inclusive nos textos sobre piso claro. Nenhum componente operacional foi reconstruído para adicionar fluxo.

## Iterações verificadas

A primeira captura revelou aliasing no bloom. O ensaio com MSAA em render target HDR produziu blocos pretos no backend AMD com reflexos planares; foi rejeitado após inspeção real. A versão final usa SMAA, com texturas de lookup já embutidas na biblioteca instalada. O mapa do reflexo da praça foi ajustado para manter tamanho de placa coerente. Um passe adicional reduziu opacidade do sleeve/energia e afastou vegetação dos bancos. Os erros de seletores do novo harness foram corrigidos no harness: Configurações fica fora do nav principal, e o Centro de Comando usa Inbox existente em vez de toast concorrente. Nenhum controller foi alterado para fazer QA passar.

## Escala e fidelidade

Habitat fonte 24 × 9,455 × 24 m, apresentação 1:1. Praça fonte 16,128 × 8 × 16,128 m; apresentação 0,46: diâmetro 7,419 e altura 3,68 unidades. Centro de Comando fonte 6,414 × 3,192 × 6,414 m permanece intacto. O Agent fonte canônico é de aproximadamente 28 cm; a apresentação conserva o fator existente e scale 0,85 nas Rooms, resultando em leitura de ~71 cm. Essa ampliação para leitura espacial já existia, não foi corrigida silenciosamente neste passe.

## Diferenças e limites que permanecem

- A iluminação é rasterizada em tempo real, sem path tracing, caustics ou vidro refrativo físico. Redoma mantém corte frontal/superior para seleção/câmera. O halo/sleeve tem geometria simplificada, hélice via shader; sem fluido volumétrico.
- Vegetação é estilizada, opaca e estática, sem translucência foliar física ou vento. Borboletas são formas ambientais estilizadas, sem anatomia ou IA. HIGH usa bloom moderado para não lavar telas/texto.
- Quatro Rooms continuam com geometria simplificada aprovada. Não foram remodeladas para simular uma conclusão fora de escopo. Materiais/layout do Centro de Comando e Agent são os assets finais preservados, com acabamento da apresentação neste passe.
- Há textura duplicada entre GLBs e resposta especular limitada por ambiente procedural local. O resultado continua distinguível da imagem de direção estética; não se afirma reprodução fotográfica ou aprovação estética automática.
- Meta ilustrativa de 60 FPS depende da máquina/resolução e será comparada com os números reais no relatório de QA. Não há fallback automático novo nem degradação silenciosa para atingir essa meta.

## Pronto para reutilização

Paleta PBR, mapas técnicos, helpers de foliage/bancos/encaixes, processo staging→QA→publicação e material batching; presenter de Agent/hover/LED já atende todas as instâncias e estados; glass/sidebar/dock/opacity/contrast atendem as superfícies existentes. Replicar geometria final nas demais Rooms é trabalho futuro sujeito à decisão do usuário, não parte desta entrega.

Evidências e performance: `QA_INTEGRATED_VISUAL_REFINEMENT.md`. Galeria: `review/integrated-refinement/comparison.html`. Sem avanço para próximo bloco.
