# Setor Alpha — passe consolidado de 2026-10-04

Autorização: texto anexado `7076797f-92ae-4f4e-929c-9fae57adfba7/Texto colado.txt` e resposta “faça primeiro o prompt, por ultimo resolva o bug”. Implementar apresentação primeiro; reproduzir/corrigir zoom e clique na última etapa. Sem Bloco 04, nova Room, missão, provider real ou controller operacional.

## Antes de alterar

A cobertura já envolve o deck, mas o conjunto lê como disco isolado. Acessos terminam no espaço; módulos estão muito próximos do centro e separados por distâncias diferentes. Piso, núcleo e plantas ainda têm pouca diferenciação. Agents têm Presence/hover, mas posições fixas, propulsão pouco legível e nenhuma rotina visual de circulação. O botão de navegação abre um menu; o prompt agora exige ciclo normal e menu secundário. Câmera/seleção serão investigadas após o passe, sem presumir uma causa.

## Decisões

- A redoma é o habitat do Setor Alpha. Envolve salas, praça e circulação; a Nave continua além dela por quatro segmentos curtos de casco/corredor. Não existem novos setores navegáveis.
- Cinco slots existentes ganham projeção espacial de apresentação em um anel próximo de 10 m. Core mantém identidades/associações e posições persistentes de origem; o mesmo layout projetado é consumido por meshes, luzes, câmera e tags. Campus conserva sua projeção anterior. É World presentation metadata, não uma mudança operacional ROOM_MOVED.
- Preservar Agent/Command GLBs e blends Final Art. Novos GLBs versionados para piso/praça/corredor/estrutura de energia, cobertura mais leve e três famílias de vegetação. Os assets históricos continuam recuperáveis.
- Biblioteca de ações visuais e trajetórias determinísticas limitadas ao Centro de Comando. Presence decide a apresentação; não publica tasks/events/estado operacional. Caminhos devem respeitar obstáculos/radius e corpo dos Agents, congelar na pausa, respeitar reduced-motion e manter continuidade quando muda o foco.
- PBR/PMREM/AgX/AO/SMAA/bloom e perfis existentes refinados, sem dependência adicional ou redução automática. Meteoro raro, borboletas com corpo/asas, LEDs e propulsão local; atmosfera subordinada ao habitat.
- Sidebar: Expandido → Compacto → Oculto → Expandido no clique normal; menu por botão secundário/contexto. Opacidade/contraste continuam aprovados. Superfícies temporárias dismissíveis por clique fora; planos/permissões/execução preservados.

Paleta aprovada: polímero cerâmico, mineral claro, titânio/grafite, ciano controlado e luz quente, verde natural. Segoe UI e hierarquia existentes preservadas; não é nova direção visual.

Base técnica: [Three InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html), [Animation System](https://threejs.org/manual/pages/animation-system.html), [OrbitControls](https://threejs.org/docs/pages/OrbitControls.html), [R3F events](https://r3f.docs.pmnd.rs/api/events). Medir custo de apresentação separadamente de decisões operacionais. QA/screenshot não equivale a aprovação estética pelo usuário.

## Implementação entregue para revisão

Nove assets versionados, produzidos e exportados em Blender 5.2.2 LTS por `assets/blender/build_sector_alpha.py`. Os 10 GLBs anteriores continuam byte a byte; o manifesto passa a listar 19 assets. Novos `.blend` acompanham os GLBs. Não há renderer alternativo para screenshots: tudo vem do app R3F.

| Item | Refinamento |
| --- | --- |
| Layout | Cinco Rooms existentes com centros entre 10 e 10,3 m do Núcleo e separação entre centros acima de 8,5 m. Compartilhamento da projeção visual entre câmera, meshes, iluminação e tags. |
| Redoma | Envelope de raio 18,1 m e altura 10,85 m, arcos mais finos, painéis maiores, encaixes, recorte frontal em Focus/Room. Vidro Fresnel para preservar legibilidade. |
| Continuidade | Quatro segmentos curtos de corredor/casco, piso iluminado, nervuras, painéis de inspeção e teto modular. Chegam a aproximadamente 20,81 m do centro; sem rotas/Rooms novas. |
| Portas | Asset de folha separado, oito folhas instanciadas em quatro draws. `AlphaDoors(openness)` aceita abertura normalizada e interpola o deslocamento de 1,45 m. Metadata de trigger/conexão preparada. Sem detecção de aproximação, travessia ou controller novo: integração futura deve fornecer o estado de abertura. |
| Piso | Quatro bandas, juntas estreitas, ombros de grafite e trilhas de circulação embutidas. Materiais distintos para praça, circulação, acesso às salas e borda. Sem setas. |
| Praça | Quatro bolsões com bancos, jardins baixos e espaço livre de circulação. Bancos históricos preservados; não há movimentação de agentes na praça nesta etapa. |
| Núcleo | Pedestal, espinhas estruturais e suportes da coroa; interfaces ambientais inclinadas substituem os três sinalizadores com aparência de caixa. Hélice, anéis e 24 partículas discretas. |
| Vegetação | Famílias broad/fern/canopy, oito conjuntos instanciados por família, escalas/rotações variadas, folhas curvas e vasos/floreiras. |
| Agent | GLB/rig canônicos preservados. Clearcoat no shell/face, LEDs e expressões dos nove estados, blink, olhar, microgestos, hover, propulsão ampliada e sombra de contato. |
| NPC presentation | Apenas dois Agents existentes no Centro de Comando. Ciclo determinístico de 46 s, waypoints, retorno, turn e seis ações visuais. Sem tarefas/eventos/missões novos. |
| Atmosfera | Terra local anterior preservada, estrelas discretas, pequena Lua e meteoro durante 1,7 s a cada 83 s, com primeiro evento após 63 s. Borboletas com corpo, asas e trajetórias. |
| Front-end | Clique normal cicla Expandido/Compacto/Oculto; botão secundário e menu de contexto oferecem seleção direta. Notificações e popover fecham fora. Focus fecha em clique no espaço livre; contexto persistente de Room e modais de aprovação mantêm seus motivos funcionais. |

### Estado e continuidade

`Core state → Event → Presence/World Manager → UI/3D` continua válido. A projeção espacial e os relógios de NPC são apresentação, não persistência nem decisão. Identidades, vínculos, contratos, adapters, permissões e controllers dos Blocos 01–03 não foram alterados. Troca de foco não remonta os Agents nem reinicia seus relógios.

Núcleo: pausa tem prioridade; depois ASK, bloqueios/alertas, planejamento, execução, sucesso e estado estável. Paleta azul/ciano, roxo, âmbar, vermelho e verde. Histórico de política cancelado não conserva bloqueio visual. Pausa e reduced-motion congelam apresentação. Agentes OFFLINE/WAITING/BLOCKED/ALERT/EXHAUSTED interrompem a rotina local na posição atual. A biblioteca visual não inicia ação operacional. Ações externas/destrutivas continuam ALLOW/ASK/DENY existentes.

Trajetórias verificadas durante dois ciclos com passo de 50 ms, raio conservador de corpo de 0,28 m, obstáculos de mobiliário e separação entre Agents acima de 0,58 m. Isso é uma verificação da planta atual; não é navmesh nem garantia para móveis reposicionados no futuro.

### Zoom e seleção: etapa posterior ao primeiro passe visual

Reprodução real com roda e clique em prop: duas tags escondidas pelo limite de 42 m; zoom inicial quase coincidia com máximo de 38 m; clique no prop da própria Room voltava para Focus; roda durante aproximação deixava target a 1,646 m do destino.

Correção na apresentação: enquadramento por aspect ratio; Panorama 12–84 m, Focus 5–25 m, Room 2,8–16 m; projeção de tags usa frustum/tela; clique repetido na Room atual mantém seu modo; drag não seleciona; voo controla câmera e target até ambos convergirem. Roda/drag ficam brevemente desabilitados durante o voo para evitar destinos intermediários, voltando automaticamente ao terminar. Campus mantém suas posições/câmera anteriores. Dev helper de captura não é navegação operacional.

## Pipeline e custo

Preservados HIGH/BALANCED/PERFORMANCE, sem downgrade automático. PMREM local com Lightformers, PBR por papel, AgX, GTAO com profundidade compartilhada, SMAA e bloom discreto. Vidro físico HIGH limitado a guarda-corpos; redoma Fresnel em todos os perfis. Materiais/texturas locais, batching, instancing e frustum culling. Nenhuma dependência nova, CDN ou provider real.

HDRI fotográfico externo não foi introduzido. Os resultados de compressão offline do passe anterior continuam históricos: não significam assets Draco/Meshopt/KTX2 ativos agora. Novos GLBs permanecem sem decoder externo; KTX2 e compressão do novo kit ainda não qualificados no runtime. Prioridade foi preservar PBR/legibilidade e medir o custo real, sem prometer ganho de FPS por compressão de download.

## Diferenças restantes para a referência

- A riqueza de microdetalhes, iluminação indireta, reflexos e materiais do benchmark ainda não foi igualada. O panorama mantém leitura de módulos e algumas superfícies ainda são uniformes; esta entrega não é rotulada “100% produção”.
- Quatro interiores seguem simplificados, conforme escopo. Só Centro de Comando tem mobiliário/telas/vegetação completos anteriores. A Nave completa não foi modelada; os segmentos de casco indicam continuidade do Setor Alpha.
- Corredores continuam compactos e robustos, com acabamento menos orgânico que o target. Portas estão preparadas como folhas móveis; a sequência aproxima/abre/atravessa/fecha ainda depende de futura integração autorizada. O fechamento físico de fundo continua vedado: para habilitar travessia real será necessário recortar a antepara e conectar o próximo segmento, além de validar os bolsões das folhas.
- Vegetação é estilizada, com três famílias e repetições reconhecíveis; sem translucência botânica complexa. Piso possui mapas/juntas, mas ainda não tem toda a variação fina e reflexos da prancha.
- A Terra é um plano texturizado local, e a Lua uma pequena malha sem textura de crateras. Meteoro é um traço de atmosfera, sem física ou evento operacional. Borboletas não são perseguidas por Agents.
- Rotinas dos NPCs são pequenas e determinísticas, apenas no Centro de Comando. Não existe IA de conversa, locomoção entre Rooms ou atravessamento de portas. Escala dos Agents continua ampliada para legibilidade conforme decisão anterior.
- HIGH em resolução alta continua caro. FPS, GL submissions, texturas/materiais e estimativas de memória estão em `QA_SECTOR_ALPHA_PASS.md`; não há qualificação de performance Tauri nem meta de 60 FPS atingida em todas as vistas.

Galeria de revisão: `review/sector-alpha/comparison.html`. Nenhum próximo bloco funcional iniciado. A aprovação estética pertence ao usuário.
