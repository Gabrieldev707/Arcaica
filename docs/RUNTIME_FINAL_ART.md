# Runtime Final Art Pass — benchmark aprovado

Referência principal: imagem anexada em 2026-10-03, preservada em `review/runtime-final-art/approved-target.png`. Documentação canônica continua prevalecendo sobre detalhes não canônicos da imagem. Nenhuma nova Room, entidade, ação operacional, integração ou bloco funcional.

## Diagnóstico antes de alterar

Baseline atual é o passe integrado anterior; código/assets/capturas preservados com hashes. A cena funciona, mas ainda não atende à composição alvo: plataforma isolada, corte da redoma pouco convincente, piso/Rooms com polímero muito uniforme, falta de contato entre props e piso, iluminação muito branca e reflexo pouco contextual. A imagem mostra uma praça dentro de um casco com circulação externa, estrutura e vidro integrados, luz rasante, pisos diferentes e sombras suaves. Núcleo e robôs já animados, mas sua luz ainda lê como overlay.

## Plano visual autorizado

- Composição: conservar cinco Rooms, seus anchors e câmeras/fluxo; completar a leitura visual do casco com anel externo e acessos arquitetônicos não interativos inspirados no target. Esses acessos não são setores/Rooms de Core ou novas rotas.
- Blender: kit estático de casco/passarela com geometria moderada e materiais compartilhados, GLB local separado. Preservar os `.blend`/GLBs do Centro de Comando e Agent. Não inflar a vegetação existente para compensar luz/material ruim.
- Runtime: calibração por papel de material, ambiente HDR local via PMREM, tone mapping explícito e antialiasing; AO de profundidade com GBuffer compartilhado para evitar nova renderização completa da cena; contato leve sob Agents; Fresnel/reflexão do vidro e avaliação de transmissão HIGH. Presets existentes HIGH/BALANCED/PERFORMANCE com custos declarados.
- Núcleo: luz/pluma/fluxo/anéis e iluminação do piso derivados dos estados existentes. Agent: expressão/Presence preservadas; hover/microanimação e propulsão sem física ou novos facts.
- Vegetação/props: avaliar instancing de superfícies repetidas e LOD/culling visual; manter variedade/identidade. Compressão avaliada com decoders locais, sem CDN no runtime.
- UI: manter sidebar Expandido/Compacto/Oculto, dock, opacidade/contraste e componentes existentes. Refinar apenas composição visual e legibilidade sobre o novo ambiente.

Paleta preservada: polímero cerâmico `#c9ceca`, metal escovado `#9ca8ae`, grafite `#26323a`, energia `#56caff`, luz quente `#ffddb3`, folhagem verde. Tipografia e hierarquia aprovadas mantidas. Ambiente protagonista; vidro/UI temporários e discretos. Imagem é benchmark real, não autorização para criar fluxos de acesso/setores.

## Critério de revisão

Comparar capturas reais 2560×1440 com target e baseline a cada iteração relevante. Validar navegação/seleção/Presence/permissões/pausa/background e hashes protegidos. Testes não equivalem à aprovação visual; diferenças e limites serão explícitos. Performance real por perfil e ablações de vidro/sombras/AO/bloom/environment/vegetação/shaders, sem trabalho concorrente na GPU. Não reduzir automaticamente qualidade para atingir 60 FPS.

## Base técnica consultada

Implementação instalada Three r180 e documentação oficial: [GTAOPass](https://threejs.org/docs/pages/GTAOPass.html), [MeshPhysicalMaterial](https://threejs.org/docs/pages/MeshPhysicalMaterial.html), [RoomEnvironment](https://threejs.org/docs/pages/RoomEnvironment.html), [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html). GTAO permite usar profundidade/normal externas; transmissão física acrescenta custo de shading/pass e exige ambiente. As escolhas finais dependem da inspeção/medição no app.

## Implementação e correção de cobertura

A correção posterior do usuário prevalece sobre a imagem: **a redoma acompanha toda a Nave, até a borda do casco**, incluindo circulação externa e acessos. Envelope nominal: raio 18,1 m, altura 10,85 m; deck original 24 m preservado dentro do casco ampliado. Câmara do Panorama recuada de `[0,14,28]` para `[0,17,34]` para enquadrar essa cobertura. Focus/Room e seus destinos/transições permanecem os mesmos. Não foi criada uma entidade “setor”: os quatro acessos arquitetônicos são props não interativos com placa física “CIRCULAÇÃO”.

Cinco novos GLBs produzidos em Blender, total ~3,8 MB: casco/circulação, módulo de acesso, meia redoma traseira, meia redoma frontal e kit botânico. A metade frontal usa recorte de apresentação em Focus/Room; a traseira permanece. A cúpula antiga menor foi retirada da apresentação por filtragem de índices de batches arquitetônicos; o GLB histórico não foi alterado. Piso, vegetação e positions canônicos preservados. Normais suaves no vidro; juntas do piso afinadas após a primeira inspeção. Os `.blend` correspondentes ficam em `assets/blender/`; execução reproduzível em `build_runtime_hull.py` com `--python-exit-code 1`.

Quatro acessos instanciados em seis draws; doze kits botânicos em seis draws, com variações de escala/rotação. Matrizes são reaplicadas no commit para resistir à recriação do material entre perfis. Frustum culling nativo dos meshes/instâncias; culling de borboletas em 44 m (ajustado à nova câmera) e do conjunto botânico em 52 m. Sem LOD destrutivo dos assets próximos. O Centro de Comando e o Agent conservam seus arquivos Final Art byte a byte; recebem somente iluminação/acabamento de apresentação, sombra de contato e os efeitos de Presence existentes.

## Pipeline de apresentação

Cena HDR linear → GTAO usando a profundidade do render principal, sem segunda passagem de geometria/normais → bloom discreto → SMAA → AgX/output sRGB. Tone mapping aplicado uma vez; exposição 1,05. Environment local em HDR/PMREM gerado com Lightformers, resolução 256, sem fetch de HDRI/CDN. Não é um HDRI fotográfico externo. Piso mineral, circulação, polímero, metal, tecido e folhas possuem calibração por papel; texturas PBR aprovadas mantidas. LEDs/hélice/propulsão consomem os estados existentes de Core. Animação ambiental nunca escreve no Core. Pausa e reduced-motion continuam respeitados.

A transmissão física na cobertura foi avaliada e rejeitada por aparência leitosa e perda de legibilidade. **Redoma Fresnel em todos os perfis; transmissão física HIGH nos guarda-corpos**, em buffer de escala 0,5. Esta é uma simplificação explícita em relação a vidro refrativo completo. Não há nova preferência operacional, apenas uso dos perfis gráficos já existentes.

| Perfil | AO | Bloom | Sombras | Reflexos planares | Environment |
| --- | --- | --- | --- | --- | --- |
| HIGH | 0,5 da resolução; 20 samples | 0,055 | 4096² | Praça 256²; Room 512² | HDR/PMREM 256; intensidade 0,46 |
| BALANCED / AUTO | 0,35; 10 samples | 0,025 | 2048² | Room 256² | HDR/PMREM 256; 0,42 |
| PERFORMANCE | Desligado | Desligado | Desligadas | Desligados | HDR/PMREM 256; 0,32 |

AUTO resolve para BALANCED; nenhum ajuste automático baseado em FPS. Vidro físico não é ativado fora de HIGH. PERFORMANCE mantém geometria, identidades, vegetação e estados; duas borboletas em vez de quatro. UI/sidebar/dock e política de contraste/opacidade não foram redesenhados: permanecem as superfícies de vidro aprovadas, verificadas sobre o novo ambiente.

## Recursos e compressão

O QA revelou que o componente de reflexão instalado não descartava seus FBOs/blur e que a transmissão do renderer guardava um target por nova câmera de reflexão. `ManagedReflection.js` é um adapter local do componente MIT de drei, com o mesmo render/blur, descarte explícito e pool limitado de câmeras por resolução. Não é controller operacional. O material GTAO também é descartado explicitamente. Após a correção, repetidas trocas HIGH/BALANCED/PERFORMANCE mantiveram as contagens de GPU estáveis; evidência em `profile-resources.json`.

Meshopt foi avaliado offline com roundtrip byte a byte de atributos reais dos cinco novos assets. Resultado em `compression-evaluation.json`. A avaliação não é um GLB comprimido e não mede FPS/decodificação no navegador. Runtime continua local e sem codecs/CDN; compressão não reduz automaticamente draw calls/shading. Draco não foi ativado nos assets articulados/protegidos. KTX2 não foi ativado: encoder local ausente. Texturas existentes permanecem; não houve redução silenciosa de resolução.

## Diferenças ainda existentes

- Cinco Rooms canônicas preservadas; quatro interiores permanecem simplificados. A referência mostra quatro salas com props mais ricos; não foram inventados novos interiores neste escopo.
- A redoma cobre toda a Nave por instrução posterior, em vez de terminar na praça da imagem. O panorama ficou mais amplo; câmara de sala mantém proximidade e contexto.
- Casco/acessos mais simples que os grandes corredores e paredes de casco da referência; sem novos setores navegáveis.
- Vidro usa Fresnel na cobertura, sem refração completa/caustics. Sombras e AO em tempo real, sem GI ray tracing ou reflexo completo do mundo em cada tile.
- Materiais/reflexos do piso e variedade botânica ainda não igualam a riqueza da imagem. Kit orgânico compartilhado tem repetição visível em vista próxima.
- Terra é textura NASA local em plano distante, não planeta volumétrico com atmosfera física. Estrelas controladas; sem fundo gerado.

Capturas reais, comparação e vídeo em `review/runtime-final-art/comparison.html`. Não afirmar equivalência visual integral com a referência nem tratar testes como aprovação estética. Nenhum próximo bloco iniciado; a decisão visual continua com o usuário.

## Otimização secundária após medição

A primeira medição com transmissão física também nas câmeras de reflexão mostrou 1294 submissões/frame e ~21 FPS no HIGH 1440×900 Panorama; ~11 FPS em 2560×1440. Essa configuração foi preservada em `pre-secondary-optimization/`, não apresentada como resultado final.

O passe final **omite somente os guarda-corpos refrativos das câmeras secundárias de reflexo do piso**. A câmera principal continua renderizando o vidro físico HIGH. Isso evita outra captura de transmissão de toda a cena para cada plano refletor. Piso, props, Agents e energia permanecem no reflexo; não houve redução de sombras, resolução principal, AO, geometria ou texturas. A pequena ausência do guarda-corpo no reflexo é uma aproximação declarada; não confundir com refração completa/GI. Os FPS/draws finais e a ablação por efeito são registrados após essa mudança.

As capturas de reflexão também mantêm HDR linear; AgX ocorre na saída final. A escala fonte do Agent continua 0,28 m; o multiplicador de apresentação já aprovado (×3 e ×0,85) foi preservado. Não confundir escala fonte com tamanho apresentado no mundo.
