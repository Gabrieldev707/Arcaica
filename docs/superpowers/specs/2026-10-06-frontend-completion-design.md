# Arcádia — Front-end Completion Pass: especificação revisada

Data: 2026-10-06. Estado de origem: pacote `room-decoration-2026-10-06`.

`SPEC STATUS: APPROVED_WITH_REQUIRED_ADJUSTMENTS_INCORPORATED`

`VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW`

Implementação deste passe: não iniciada. A direção foi aprovada por Gabriel com seis ajustes obrigatórios, incorporados nesta revisão. Autorizado elaborar o plano; executar depende de sua revisão/aprovação. Este documento não é um relatório de resultado nem o plano de execução.

## 1. Intenção, autoridade e limite

Concluir a apresentação visual do Alpha existente pela composição espacial, arquitetura, materialidade, integração de equipamentos e presença intencional. O Git Bot atual é a referência interna de cuidado com encaixe, proporção e acabamento. Não se copia sua forma para as salas.

A prioridade permanece: documentação canônica → handoff e fichas aprovadas → solicitação atual → decisões desta especificação. Foram consultados os sete documentos canônicos, o master UI-first, o delta/manifest do handoff, a especificação anterior e os componentes atuais de apresentação. O pedido atual autoriza acabamento posterior à fase inicial de graybox.

O pedido amplia expressamente a apresentação anterior para praça, acessos existentes, NPCs ambientais e `WorldLifeDirector`. Não autoriza novos registros operacionais, missões, integrações, salas, setores ou mudanças de arquitetura do Core. O diretor é um subsistema de apresentação, por isso exige desenho e plano próprios antes da implementação.

Permanecem protegidos:

- Core, contratos, adapters, registries, fluxos, permissões e comportamentos dos Blocos 01–03;
- Git Bot: asset integrado, silhueta, materiais, olhos, símbolo e PNG aprovado projetado sobre o casco;
- Núcleo: forma, assets, iluminação reativa e interpretação dos estados existentes;
- posição/topologia das cinco Rooms, habitat/redoma, anel e passarelas estruturais existentes;
- Campus, Agent Bay e sua configuração atual;
- Final Art Pass e arquivos/evidências históricos, inclusive ZIPs anteriores.

Command pode ganhar área útil pela disposição interna. A proposta começa reorganizando mobiliário dentro do envelope existente; não desloca a Room nem altera conexões. Não haverá reforma arquitetônica do anel/habitat externo. NPCs podem circular por esses espaços existentes.

“Novas telas de produto ficam adiadas e serão avaliadas após o fechamento visual do Alpha; não fazem parte deste passe.” O fechamento deste passe não encerra conceitualmente toda a UI do produto.

## 2. Diagnóstico e abordagem

As capturas reais de `review/room-decoration-2026-10-06/final/screenshots/` são a origem visual. No Ateliê, quadros com motivos repetidos e peças isoladas não estabelecem um processo criativo. No Lab, bancada, caixas e monitor dominam; o equipamento científico ainda não estrutura o espaço. É necessário melhorar relações entre parede, trabalho, instrumento e circulação, não preencher o piso.

As fichas `04_NAVE_PRODUCTION/01_command_room.png` até `05_art_atelier.png`, mais `06_central_plaza_dome.png`, orientam linguagem e função. Sua distribuição retangular não será copiada à força para o envelope circular atual. Essa diferença será explicitada nas comparações.

| Abordagem | Vantagem | Custo/limite |
| --- | --- | --- |
| **Híbrida, recomendada:** interiores e equipamentos refinados em Blender; GLBs por Room; R3F para materiais compartilhados, articulação e ambientação | Preserva ativos, permite revisão por sala e mantém animação barata | Requer disciplina de palette e pivôs na exportação |
| Um GLB monolítico para todo o Alpha | Pode facilitar alguns batches estáticos | Dificulta isolamento, revisão, pooling e proteção dos ativos atuais |
| Recriar a arquitetura inteiramente em geometria procedural R3F | Flexibilidade de parâmetros | Risco de voltar a formas genéricas e aumentar manutenção sem ganho visual |

A abordagem híbrida orienta este desenho. Cada elemento novo precisa melhorar identidade, composição ou função visual; caso contrário, será omitido. A substituição pode reduzir quantidade de objetos.

## 3. Linguagem comum, materiais e luz

Manter cerâmica/polímero acetinado claro, metal anodizado e usinado, faces escuras, vidro discreto, ciano funcional e calor pontual. Cada Room terá uma hierarquia de materiais reconhecível, sem virar um showroom branco.

Palette estática compartilhada proposta: polímero acetinado; cerâmica; metal escuro; alumínio usinado; borracha técnica; vidro; madeira; superfície de trabalho fosca; tecido; folhagem. Texturas específicas de arte, óptica e instrumentos continuam distintas quando isso é necessário para identidade. Os nomes são papéis visuais, não novos dados do Core.

Acabamento por roughness/normal e bordas reais onde afetam silhueta; não subdividir superfícies planas por detalhe invisível. Cabos têm início e destino, suportes sustentam peças, nichos têm profundidade e luminárias iluminam tarefas. Detalhes desenhados somente em telas não substituem geometria importante em close-up.

Preservar tone mapping, perfis HIGH/BALANCED/PERFORMANCE e sistema de vidro da UI. Luz ambiente dá continuidade; luz de tarefa estabelece atividade; emissive marca função sem estourar. Evitar uma luz com sombra para cada prop. Não reduzir qualidade automaticamente por FPS.

## 4. Ateliê — primeira prioridade

Referência: ficha aprovada de criação, estudo e experimentação; madeira clara, nichos, estudos visuais, cavalete e bancada de maquetes. Não converter em galeria, loja ou observatório.

Recompor quatro zonas conectadas dentro da Room:

1. **Criação, lateral esquerda:** cavalete com tela em processo e luz orientada; materiais associados em suporte próximo. O trabalho em andamento terá leitura diferente das peças concluídas.
2. **Preparação, lateral direita:** bancada de maquetes e pigmentos com borda, tampo, armazenamento inferior e ferramenta organizada. Reposicionar a mesa atual para abrir a entrada e o percurso central.
3. **Referência, arco posterior:** bancada mais rasa ligada a nichos e painel de estudos. Variar altura/profundidade sem empilhar módulos. Estudos de forma e cor coerentes com as fichas, em vez de repetir o mesmo quadro quatro vezes.
4. **Exposição de processo:** uma escultura e uma maquete integradas ao trabalho, sem formar uma fileira de pedestais no centro.

Reservar passagem entre entrada, cavalete, preparação e referência. O piso central permanece legível. Madeira, gesso/argila, papel/tela e metal técnico distinguem os processos. A iluminação quente pontual deve complementar a nave, preservando seu branco/ciano.

Microações: Agent olha o estudo, orienta-se para a tela, aproxima ferramenta visualmente e retorna à bancada. Não pintar textura nova por frame nem inventar resultado/artifact no Core. Movimento de luminária ou varredura sutil será esparso; a sala não precisa animar cada objeto.

Gate visual: sem label, reconhecer criação ativa pelos espaços e materiais; nenhuma ferramenta solta sem estação; nenhuma repetição de quadro usada para preencher parede; vista ampla com circulação clara e profundidade comparável à Command.

## 5. Laboratório — arquitetura de análise

Referência: bancada de pesquisa, módulo de testes/análise, armazenamento técnico e estação de simulação. Azul técnico com iluminação neutra, materiais laváveis e organização por função.

O protagonista será **um scanner/analisador refinado derivado do equipamento existente**, em posição central posterior levemente deslocada para a esquerda. Ele terá base integrada, carenagem, câmara óptica, anel de leitura, apoio de amostra e alimentação conectada à infraestrutura posterior. Não será outro Núcleo ou um tubo de energia sem função científica.

Dimensão e posição serão subordinadas à passagem, ao envelope e ao enquadramento: entrada livre; lado direito disponível para o Agent residente; esquerda com estação de observação acessível. O instrumento terá leitura vertical suficiente para estabelecer identidade, sem ocultar o monitor nem encostar cabeças no guarda-corpo.

Bancada de amostras lateral/frontolateral ligada ao scanner; armários posteriores embutidos em uma composição única, com poucas portas/nichos e trilho técnico organizado. Microscópio permanece instrumento secundário. Reduzir a aparência de caixas empilhadas sobre estruturas genéricas.

Animação de análise: amostra em suporte → orientação óptica → varredura → retorno calmo. Efeito é ilustrativo; conteúdo operacional das telas continua vindo do estado existente. Estado BLOCKED/WAITING interrompe a atuação do Agent conforme o contrato atual, sem mostrar uma falsa conclusão científica.

Gate visual: o scanner estabelece pesquisa mesmo sem labels; bancada, armazenagem e energia parecem partes do mesmo laboratório. Medir clearance de corpo/cabeça, não apenas centros da rota.

## 6. Academia — treino físico de Agents e Red Team

Manter arena central livre. Reorganizar equipamentos existentes nas bordas, sem academia humana genérica e sem proibir pesos/cargas físicas para Agents.

O conjunto de resistência recebe carenagem inclinada, ancoragem estrutural, cabo com retorno, amortecedor, proteção e sensor. O módulo de cargas recebe suporte e encaixes coerentes com manipulação por Agent. A estação tática recebe estrutura e integração com o painel de simulação existente; não é só uma caixa com um monitor.

Base de borracha técnica escura e metal protegido distinguem treino de pesquisa. Accent tático atual permanece controlado, coexistindo com o ciano da nave. Marcas no piso delimitam arena e borda de equipamento sem cobrir todo o chão de sinais.

Ações blocadas derivadas da atividade existente: estabilizar → alinhar ao equipamento → gesto de resistência ou avaliação tática → soltar → recuperar postura. Sem nova física, score ou sistema de combate.

Command é benchmark explícito de profundidade, luz, encaixes e acabamento; passar lint não basta. Gate de densidade: arena desocupada, limites legíveis, nenhum prop usado para disfarçar volume simples.

Gate específico de silhueta: before/after dos aparelhos com mesma câmera, incluindo vista de contorno sem textura/accent no harness privado; comparação direta com a Command no mesmo perfil e escala perceptiva. Suportes, inclinações, carenagens e encaixes precisam alterar a leitura volumétrica. Acrescentar LEDs, parafusos ou decals sobre as mesmas caixas/blocos simples não satisfaz esse gate. A revisão humana deve conseguir apontar a mudança de forma nas evidências.

## 7. Oficina — uma célula de manutenção

O braço atual e seus pivôs permanecem articuláveis. Base do braço, bancada, peça, scanner, ferramenta e armazenamento formam uma sequência espacial única. Reposicionar dentro da Room quando necessário para tornar essa conexão visível.

A peça ficará em cradle com orientação compatível com a pinça; bancada com estrutura, superfícies resistentes e passagem técnica inferior; scanner orientado ao ponto de inspeção; dock de ferramenta alinhado ao alcance; energia e cabos com terminação. Preferir poucos componentes legíveis à multiplicação de ferramentas.

Maintenance preserva casco, face e chave de serviço. A rotina visual inclui aproximar-se, desacelerar, orientar cabeça/corpo ao alvo, inspecionar, utilizar gesto de ferramenta e retornar. Não mudar sua identidade operacional nem inventar reparo concluído. Braço e bot alternam atividade para evitar movimentos concorrentes sobre a peça.

Validar extremos de ombro/cotovelo/punho, base, bancada e cabeça do bot em movimento. Nenhum cabo atravessa articulação ou circulação. Academia e Oficina precisam alcançar acabamento comparável à Command, cada uma com sua identidade.

## 8. Command — identidade preservada, percurso completo

Preservar mesa/holograma, painel curvo, linguagem arquitetônica e qualidade atual. Revisar quantidade e posição de cadeiras/consoles para abrir uma passagem contínua pelos dois lados da mesa. Não ampliar globalmente a Room para esconder um problema de layout.

Rota obrigatória: entrada → estação lateral → aproximação da mesa central → estação oposta → saída. Caminho usa curvas suaves e velocidades consistentes, com pausas de observação. O percurso atual de apenas um lado não comprova este requisito.

A rota deve continuar segura se outro Agent permanecer parado em qualquer ponto aprovado. Avaliar envelope de corpo, asas, cabeça e móveis, além da distância entre Agents em fases independentes. O mobiliário cede espaço ao percurso; não se reduz o Agent para caber.

Teste obrigatório com dois Agents simultaneamente: primeiro executa o percurso completo; segundo ocupa uma estação ou percorre sua rota independente. Validar fases não sincronizadas, incluindo pausa do segundo Agent, sem clipping, congestionamento ou bloqueio de mesa, cadeiras e acesso. Registrar ambos visíveis em vídeo e clearance quantitativo sobre seus volumes reais. A escala aprovada dos dois permanece constante.

Gate de composição: mesa central permanece protagonista, estações têm área útil, entradas não viram gargalos. Vídeo contínuo do ciclo inteiro, sem teleporte, aceleração de tempo ou ocultação de trechos.

## 9. Acessos e praça existentes

Acessos: aprimorar moldura, jambas/vedações, soleira, luz embutida e placa existente. Piso e parede convergem para o vão; reforçar profundidade sem estreitá-lo. Conservar abertura/fechamento, trigger e seleção da Room. Não criar corredor novo.

Praça: Núcleo intocado. Usar a ficha de convivência para acabar a infraestrutura próxima aos bancos/apoios existentes. Proposta inicial de poucas peças: dois apoios/docks integrados e dois pontos de wayfinding, reaproveitando meshes/materials. Displays de orientação mostram contexto existente ou gráficos ambientais explicitamente ilustrativos; não adicionam rotas de navegação ou serviços.

Preservar raios de circulação e visadas para Rooms. Docks têm leitura visual de função, sem criar carregamento/bateria operacional. Vegetação e bancos existentes são ajustados apenas onde essa integração exige, sem novo jardim denso.

## 10. Vida ambiental e WorldLifeDirector

### População proposta

População definida: dois Agents visuais no anel, dois dentro da cúpula, um drone externo e dois internos. Um chassis de serviço ambiental, derivado da família Maintenance, fará uma inspeção em um apoio existente da praça. Somam-se obrigatoriamente dois `Git-class service chassis`: um circulando no anel e um dentro da cúpula. Total: dez atores ambientais, com rotas e fases distintas.

Os chassis Git-class preservam a família industrial do modelo, mas não usam o símbolo oficial do Git Bot, não instanciam o PNG protegido e não possuem identidade semântica do personagem oficial. Um marcador industrial neutro distingue essas unidades. Não criar Presence nem registrar como Agent no Core; usar somente fase/pose local de apresentação. Nenhum ator ambiental integra online count, drawer, seleção, permissões ou notificações. Git Bot oficial permanece único e protegido.

Essa quantidade é uma escolha da especificação, não um novo registro canônico. A fidelidade do modelo deve permanecer consistente com os personagens atuais. Reaproveitar geometrias e materiais estáticos; variáveis de olhos/pose ficam isoladas para não contaminar estados dos personagens reais.

### Separação e fluxo

Estado operacional: **Core → Event → projeção existente → Presence/World → UI/R3F** permanece intacto.

Ambientação: **configuração visual estática + relógio de apresentação + contexto operacional somente de leitura → WorldLifeDirector → poses/effects R3F**. Não despacha actions, não emite eventos canônicos, não persiste actors e não cria IDs de Agent no Core. Atores ambientais são marcados como visuais e não são disfarçados de Agents operacionais para reutilizar componentes.

O diretor coordena janelas de movimento/observação/inspeção e efeitos. Usa relógio compartilhado e refs; evita setState por frame e leitura integral repetida da árvore 3D. Não controla a verdade operacional nem substitui Presence. Renderizadores consomem amostras de pose locais e mantêm articulações nos pivôs aprovados.

Foco/troca de Room não reinicia o ciclo ambiental. Emergency Pause e reduced motion suspendem movimento/efeitos respeitando os comportamentos existentes; retomada não acumula tempo perdido nem causa salto. Unmount encerra recursos; ausência de asset falha de forma segura, sem registrar personagem substituto no Core.

### Ritmo e espaço

No máximo dois atores ambientais terrestres/flutuantes próximos ao piso se deslocam simultaneamente, incluindo Agents e chassis Git/Maintenance; os demais observam/aguardam em recessos previstos. Drones têm trajetórias e altitudes distintas, banking e estabilização, alternando deslocamento e hover. Inspeção do chassis de serviço, varreduras de telas e meteoro não iniciam juntos por uma fase global comum.

Rotas são desenhadas em circulação existente, com volumes de exclusão para mobiliário, vidro e Núcleo. Actors ambientais cedem passagem aos operacionais, lendo posições projetadas; espera temporária usa poses locais, sem sistema global de física/pathfinding. Não interrompem nem reposicionam Agents reais.

Proximidade visual das portas pode considerar explicitamente os NPCs nos acessos já existentes. Isso é sensor de apresentação, não pedido de permissão nem entrada operacional em Room. Nenhum NPC bloqueia um vão ou permanece sobre o percurso de um Agent real. Corpos e rotores, não apenas pivôs, entram na verificação espacial.

### Telas e meteoro

Manter conteúdo de estado das telas; o diretor espaça somente os efeitos ilustrativos. Alerta/bloqueio verdadeiro conserva prioridade visual. Não sincronizar todos os monitores nem criar dados fictícios de sucesso.

O meteoro atual tem período de 72 segundos e visibilidade de 3,8 segundos. Ajuste aprovado: primeiro evento entre 20–30 segundos; eventos seguintes com intervalo determinístico variado de aproximadamente 35–50 segundos entre inícios; duração natural curta de 2,5–3,5 segundos. No máximo um meteoro por vez, com trajetória externa e trail graduado. Melhorar ângulo/brilho percebido sem chuva, flashes ou novo sistema de eventos. Registrar ocorrência real no vídeo; não manipular relógio para fingir que aconteceu naturalmente.

## 11. Pipeline e controle de custo

Assets Blender/GLB derivados receberão nomes novos; fontes/GLBs protegidos não serão sobrescritos. Um GLB por Room preserva pivôs animados e agrega superfícies estáticas por material. Kit de acesso/praça será compartilhado. Unidades em metros, escala e orientação consistentes com o runtime atual.

O pool atual usa UUID de material de origem: compartilha instâncias do mesmo asset, mas não equivalentes entre GLBs. O novo compartilhamento fica restrito a papéis estáticos explícitos, com assinatura completa de acabamento/textura/UV/perfil. Nome semelhante não autoriza fusão. Materiais de olhos, Presence, telas, hologramas, accents individuais e Git PNG ficam fora dessa deduplicação mutável.

Gestão de referências/dispose deve impedir vazamento ou descarte de material ainda em uso. Instancing para props repetidos e shells ambientais quando rig, materiais e culling permitirem. Articulações de NPCs podem ser batches separados por parte; não fundir pivôs que precisam mover. Sombras/transparência serão medidos, sem downgrade silencioso.

Não aumentar centenas de materiais. A meta é reduzir a fragmentação atual; qualquer crescimento deve ter causa visual comprovada. Registrar delta de meshes, materiais, texturas e memória por asset e cena. Otimização estrutural precede aumento de população.

Budget explícito: por Room/perfil/câmera comparável, delta de draw calls de até 10% é a faixa planejada; acima de 10% até 15% exige análise e otimização registrada; acima de 15% impede avançar sem justificativa visual forte, comparação e custo identificados para revisão humana. Não é autorização automática para gastar 15%. Uma melhoria não é aceita só por permanecer abaixo do budget.

Todos os atores ambientais podem ser desligados isoladamente no harness privado, incluindo suas sombras, efeitos e clocks. Medir população completa on/off e separadamente Agents/chassis, drones e efeitos ambientais (telas/meteoro), com os demais grupos constantes. Crescimento relevante de materiais, meshes ou triângulos sempre recebe causa, evidência visual e alternativa de pooling/instancing/batching avaliada. Sem alteração dos perfis ou redução automática de fidelidade.

## 12. Performance, QA e evidências obrigatórias

Criar pasta nova `review/frontend-completion-2026-10-06/`, preservando todas as anteriores. Antes da implementação, guardar inventário/hash dos arquivos protegidos, screenshots atuais e baseline completo.

Performance pareada: seis vistas (Panorama + cinco Rooms) × três perfis = **18 casos antes e 18 depois**, 1440×900. Mesma máquina, navegador/GPU, DPR, câmera, cenário e procedimento. Aquecer assets/shaders; medir janelas suficientes para cobrir rotina estável; repetir casos com variação relevante. Sem outro QA GPU, transcode, lint ou hash concorrente. Registrar FPS, p95 de frame time, chamadas do renderer com origem definida, triângulos, materiais únicos carregados/visíveis, texturas, heap e estimativas de buffers/texturas quando disponíveis. Heap não é VRAM.

Diagnóstico de custo por isolamento de NPCs, vidro, sombras, AO/bloom e telas apenas no harness de QA. Não adicionar UI de debug ou novas preferências de produto. HIGH/BALANCED mantêm sua limitação documentada; 60 FPS não justifica apagar acabamento automaticamente.

Testes de apresentação: pool/referências/dispose; separação NPC/Core; amostragem determinística de rotas/fases; pausa e retomada; rotor/hover; volumes de circulação e limites das Rooms; coexistência assíncrona/parada; braço e peça; portas; ausência de reinício ao trocar foco. Comparar bytes do Core/contratos e ativos protegidos.

Regressão Blocos 01–03: Panorama/zoom/seleção, Focus/drawer, Enter/Back, background missions, Presence, permission chegando noutra tela/Room, ALLOW/ASK/DENY, Emergency Pause e preferências de vidro/navegação. Nenhum novo mock operacional para produzir screenshot.

Rodar build, lint e suíte pertinente. Falhas históricas atuais devem ser rechecadas e separadas de regressões: lint em dois helpers antigos; duas expectativas legadas de runtime-art. Não modificar arquivos protegidos ou testes antigos apenas para declarar verde.

Evidências por Room: Focus, interior, no-label, close-up do equipamento, entrada, Agent dentro e vista ampla; **35 capturas mínimas**, mais Panorama, praça, acessos, bots e comparações pareadas. Capturas principais em alta resolução; fotos não substituem avaliação em movimento.

Seis vídeos reais: Ateliê completo; Lab/análise; Oficina/braço/Maintenance; Academia/arena/equipamento; Command com percurso completo; vida da cúpula com NPCs/drones/chassis/portas/telas e meteoro se ocorrer. Tempo natural, trechos suficientes para provar as ações, arquivos originais e reprodução acessível.

Galeria/comparison, README, QA, performance e relatório de diferenças versus fichas. Teste sem label para todas as cinco Rooms fica disponível para revisão humana; detector automatizado não certifica identidade. Gate de composição/densidade examina respiro, espaços mortos, circulação, excesso de props e equilíbrio equipamento/arquitetura.

## 13. Ordem e aceite

Ordem de acabamento: Ateliê → Lab → Academia → Oficina → circulação Command → acessos → infraestrutura de praça → vida ambiental. Isso é prioridade de desenho; o plano seguinte definirá tarefas, dependências, arquivos e execução Native após aprovação.

Cada Room passa por comparação real com sua ficha, vista ampla/no-label, equipamento e ação em movimento antes de dispersar esforço na seguinte. Command continua benchmark de acabamento de Academia/Oficina. Git Bot é benchmark de atenção, sem intervenções cosméticas neste passe.

Pronto **para revisão** exige os ambientes convincentes nas evidências reais, rotas completas, sistemas visuais integrados e custo medido. QA verde comprova comportamento, não paridade estética. Se uma área não alcançar isso, relatório deve identificá-la; não chamar trabalho parcial de conclusão.

O status de entrega permanece `VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW`. Não avançar para outro bloco após este passe. Aceite visual pertence a Gabriel.

## 14. Revisão deste documento

Escopo conferido: cinco Rooms existentes, seus acessos, infraestrutura próxima da praça e atores ambientais autorizados. Sem nova topologia, Core, integrações, telas ou semântica operacional. Quantidades/ritmos propostos estão definidos; escolhas de layout são adaptáveis dentro dos limites descritos e devem produzir as evidências exigidas.

Os seis ajustes aprovados foram incorporados: dois chassis Git-class sem Presence/símbolo; meteoro 35–50s; budgets e isolamento privado; adiamento explícito de telas; silhueta da Academia versus Command; circulação Command com dois Agents. Próximo gate: revisão do plano de implementação por Gabriel, incluindo arquivos, exportação Blender, integração R3F, métricas, QA e execução. Nenhuma implementação foi autorizada por este documento por si só.

## Adendo autorizado — revisão visual humana
Gabriel rejeitou visualmente Ateliê, Lab, Academia e Oficina e autorizou ampliar as quatro salas e aprofundar o acabamento conforme as fichas. Command v3 é a única sala visualmente aprovada e passa a ficar preservada. A ampliação é somente do envelope/apresentação das Rooms existentes, mantendo IDs, centros, acessos, Core e fluxos. Priorizar amplitude real, formas orgânicas, materialidade/cor, estações maiores e vidraria científica. As quatro salas exigem nova comparação direta, circulação, performance e revisão humana; nenhum PASS anterior constitui aceite visual dessas salas.

