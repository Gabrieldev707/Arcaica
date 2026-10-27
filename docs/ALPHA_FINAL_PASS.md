# Alpha — passe final de consolidação

Instrução principal: anexo humano `15b384fc-d223-4872-a508-78e99786cfe2/Texto colado.txt`, lido integralmente. Documentação canônica > handoff visual > prompt > interpretação. Sem novo bloco de produto; Agents são a única frente comportamental adicional permitida. Sem LLMs/providers/integrações reais.

## Diagnóstico antes de alterar

Comparados target aprovado, screenshots atuais, galeria antes/depois, relatórios e pacote ZIP de análise. O runtime ainda mostra grandes áreas de albedo cinza uniforme, fairings de acesso volumosos com caixas na extremidade, cúpula com poucas costuras visíveis, Núcleo estreito/longo com pouca hierarquia física e jato azul sem impacto suficiente. Academia/Oficina têm funções e GLBs reais mas props e materiais ainda simplificados. A UI e navegação estão maduras e devem ser preservadas.

## Plano visual e limites

1. Refinar as junções/casco dos quatro acessos existentes e as costuras da redoma; não criar setores ou destinos.
2. Revisar espaçamento dos cinco slots somente como projeção visual e refazer transições de piso/caminhos correspondentes. Verificar folgas, portas e novas câmeras; Core original não se move.
3. Dar hierarquia material a piso/plaza/passarela, ampliar decoração tecnológica com poucos elementos, manter vegetação controlada.
4. Melhorar silhouette/topo/base/anéis do Núcleo e seu shader reativo a Core/Presence; não criar estados operacionais.
5. Elevar acabamento dos interiores de Academia/Oficina e integrar ocupação visual dos Agents. Command segue benchmark, sem alterar o Final Art histórico.
6. Refinar hover/propulsão/motion, identidade de apresentação Drone/GitHub e ações contextuais. Mesma família canônica e sem pernas; sem novos agents lógicos ou serviços.
7. Melhorar estrelas visíveis/subordinadas e avaliar borboletas: as rejeitadas já foram retiradas; só reintroduzir se houver qualidade perceptível e custo controlado.
8. Inspecionar e iterar no app: Panorama aberto/topo/médio, praça, Núcleo, três interiores, robôs e acessos. QA funcional, regressões, screenshots/vídeo e profiling isolado.

Vidro/macOS, tipografia Segoe UI existente, branco cerâmico / metal azulado / face preta / ciano funcional / acento quente são mantidos. Sem redesign ou novas páginas. Separação Core → Event → Presence/World → UI/3D permanece obrigatória.

## Evidências e preservação

Saídas frescas em `review/alpha-final`. Baseline registra fontes/GLBs/BLENDs atuais e snapshots; caches Python separados. Fontes e assets históricos são entradas de derivações versionadas. ZIP e pacote anteriores foram preservados. Houve uma exceção por erro de destino de dois harnesses:28 saídas históricas da Foundation QA foram sobrescritas, sem backup exato; registro explícito em QA_ALPHA_FINAL.md e legacy-output-incident.json. Não se declara preservação integral dessas28 evidências.

## Implementação e iterações no app

- 15 GLBs e arquivos BLEND novos e versionados, incluindo versões1/2/3 de praça, acesso e casco. Manifest com51 registros mantém todos os históricos. Pipeline Blender5.2.2LTS → glTF2 → useGLTF local/R3F; sem decoders baixados, serviços ou dependências novas.
- Redoma mantém limite físico18.1m. Os quatro acessos atuais têm perfil chanfrado, glazing lateral, metal inferior, shoulders afunilados e portais de pressão. Galeria externa contínua22.35–24.80m conecta esses quatro acessos; nenhum destino/Setor foi criado. Cutaway frontal acompanha Focus/Room.
- Slots existentes passam de10.2m para11.15m só na projeção. Caminhos internos3.28–8.08 e externos14.21–16.73m, com passeio forecourt14.29–17.45m. Core original permanece idêntico. A câmera real de Panorama foi recuada para49m e elevada para26m, com limites de zoom12–84m.
- Piso recebe hierarquia entre porcelanato, terraço social, circulação azulada e tread técnico. Juntas16mm/tons claros, placas desencontradas, variação discreta de albedo, normal maps e acabamento shader. HIGH recebe reflexão espacial limitada ao raio5.1m em256px; não se espelha todo o habitat.
- Praça mantém bancos curvos, sinais/docks e acrescenta instrumentação/peças orbitais leves. Depois de inspecionar a versão inicialmente vazia, dois jardins compactos com broad/fern orgânicos entram nos interstícios, mantendo caminhos livres.
- Núcleo físico novo3.72m: base isolada, manifold metálico, oito ribs, tampas de inspeção, coroa larga com undercut. Shader usa filamentos contra-rotativos, faixas internas e anéis, sem chamar executor. Cor/intensidade vêm de projectEnergy existente. Em standby, acabamento visual permanece azul e estável; THINKING/ASK/erro/pausa mantêm cores canônicas. Atualização de uniforms foi corrigida após QA detectar relógio avançando sem animar material.
- Iluminação/environment local calibrados, vidro Fresnel com presença maior e transmissão física nos acessos em HIGH, microacabamentos PBR e emissive controlado. Materials distintos de metal, cerâmica, tecido, borracha, vidro, circuitos/cobre. Sem ray tracing.
- Centro de Comando conserva GLB/artwork/layout já aprovado; alteração local de LED no Agent evita clipping pastel. Academia ganha arena segmentada, emissores ópticos e consoles; Oficina ganha bancada detalhada, circuitos, diagnóstico e mecanismos do fabricador. Ambas têm menos triângulos que suas versões anteriores (11,490/13,908).
- Agents usam família/GLB canônico, hardware modular articulado Drone/GitHub, plasma azul concentrado, movimento/gaze/bank contextual. Academia/Oficina têm clocks próprios e zonas de ocupação seguras. Presence, pausa e reduced-motion congelam movimento conforme contratos existentes. Cosmetic storage segue separado do Core.
- Estrelas variadas mais visíveis em um draw, lua com mapa local e meteoro raro mantido. Terra continua subordinada. Borboletas rejeitadas não foram reintroduzidas: o resultado anterior era inadequado, e não se adicionou decoração de baixa qualidade para preencher checklist.

Capturas de quatro inspeções estão em review/alpha-final/iterations. Primeira inspeção evidenciou acessos pesados, piso rígido/plaza vazia e plasma pastel; a segunda revisão alterou geometria e shader, e a terceira revisou integração. Na quarta inspeção, fitas de18mm ficavam subpixel em Panorama: canais foram alargados para55mm/aneis45mm nos GLBs v3, com os mesmos triângulos/batches da v2. Filamentos/pulso do Núcleo receberam maior presença. A hipótese inicial de LOD foi descartada após rastrear o componente ativo; não se mudou a vegetação com base nessa hipótese. Capturas pré-v3 preservadas em iterations/04/before-optical, antes de recapturar os16frames finais.

## Ferramentas e arquitetura

BlenderPython/bmesh, glTF2 exporter, Three r180/R3F9/Drei10, shadersGLSL, PBR/environmentPMREM local, ManagedReflection, GTAO/Bloom/SMAA/AgX/OutputPass, PlaywrightChrome/WebGL, TypeScript/ESLint/Node tests e scripts de geometria/hashes. Skill frontend-design aplicada à integração com a identidade aprovada. Três frentes auxiliares autorizadas separaram arquitetura, interiores e Agents; integração/QA final feitos na aplicação por este passe.

Pesquisa técnica primária: [OutputPass](https://threejs.org/docs/pages/OutputPass.html) e [UnrealBloomPass](https://threejs.org/docs/pages/UnrealBloomPass.html). Pipeline conserva render linear HDR e conversão/tone mapping na saída; emissive/alpha do plasma são calibrados para evitar dessaturação por highlights.

Core → Event → Presence/World → UI/3D permanece a regra. Nenhum Core/controller/adapter operacional novo, missão ou integração real. Doors e choreography são apresentação efêmera; não autorizam efeitos. ALLOW/ASK/DENY e Emergency Pause mantêm executor original.

Vidro foi avaliado por composição: transmissão irrestrita no guarda-corpo externo produziu uma projeção/refração do piso excessiva. HIGH mantém transmissão nos grandes vidros dos acessos e reflexão espacial da praça; o guarda-corpo e a grande redoma usam Fresnel fino para preservar transparência/leitura. BALANCED/PERFORMANCE usam Fresnel. Não foi aplicado downgrade automático; as opções e custos estão explícitos.

## Diferenças restantes da referência

A direção aprovada foi convertida em rasterização em tempo real; não há reflexos de ray tracing, iluminação cinematográfica offline, volume de energia volumétrico ou transparência física irrestrita em todas as superfícies. A praça possui menor densidade de plantas/props que a prancha. Acessos mostram quatro conexões locais e galeria, sem construir setores futuros. Laboratório e Ateliê conservam interiores simplificados. O ambiente ainda é mais sóbrio/industrial que a imagem benchmark, sobretudo em Panorama aberto; não se declara equivalência de 100% à prancha nem aprovação estética automática.

Rooms continuam em cutaway com orientação de leitura aprovada. Caminhos chegam às plataformas/circuito da sala; não foi criada navegação física de personagem através de mobiliário nem deslocamento autônomo entre salas. Abrir portas por aproximação foi comprovado com um Agent existente temporariamente reposicionado pelo harness, depois restaurado — não é novo comportamento de missão.

## Validação e evidências

Build, TypeScript, ESLint e57testes locais passaram;118 arquivos protegidos são byte idênticos. Assets51 e regressão01–03 com93checks passaram, além das suites de zoom/pointer, Presence/rotinas/pausa, permissões em background e profiles.16capturas2560×1440 e3vídeos reais;19vistas e15ablações de performance em Chrome/WebGL. Relatórios QA_ALPHA_FINAL.md/PERFORMANCE_ALPHA_FINAL.md distinguem os resultados finais, memória aproximada, custo/deriva, evidências transitórias e incidente histórico. Nada disso substitui o aceite visual humano.

Galeria `review/alpha-final/comparison.html`:16vistas,14pares com antes preservado,3vídeos e métricas. Cinco checks de seleção/decodificação/slider/vídeo/responsividade passaram. O bundle de avaliação contém essa evidência, referências e GLBs novos/canônico, não é app instalável nem autorização para expandir o produto.

