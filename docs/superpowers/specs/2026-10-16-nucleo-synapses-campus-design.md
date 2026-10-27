# Núcleo imersivo, sinapses e vida do Campus

**DIRECTION_APPROVED_FOR_PLANNING — PRODUCT_IMPLEMENTATION_NOT_STARTED**

Em 16/10 Gabriel indicou prosseguir após a apresentação da direção. A forma visual concreta continua sujeita ao protótipo previsto abaixo. Plano de execução: ../plans/2026-10-16-nucleo-synapses-campus.md.

Builder check independente: nenhuma pergunta estrutural importante restante para elaborar o plano. Decisões visuais continuam propostas para Gabriel; o parecer não é autorização de implementação.

## Intenção

Gabriel quer clicar no Núcleo, atravessar uma pequena transição e entrar em uma superfície que ocupa a janela inteira. Deseja explorar memória e projetos como sinapses, com atividade luminosa quando Arcádia realmente consulta fontes do computador. Também pediu auditoria de fontes, explicação das funções do Campus atual e robôs com caminhada e limites físicos consistentes. A auditoria está em review/nucleo-campus-audit-2026-10-16/AUDIT.md.

Este documento descreve a próxima evolução; não altera o Córtex V1 aceito nem apresenta novos efeitos como implementados. O cérebro é metáfora de interface. O mapa representa somente registros e fontes cadastradas/autorizadas; não existe acesso automático a todo o computador.

## 1. Entrada no Núcleo

- Árvore 3D, menu lateral, Command Palette e Companion reutilizam a mesma Action Registry e destino.
- Abrir um workspace imersivo dentro da janela do app, sem exigir F11 nem alterar fullscreen do Windows.
- Proposta do implementador: transição de 350–450 ms, aproximação/fade da entrada e revelação suave da rede. Não atravessar a malha da árvore nem gerar partículas sem necessidade.
- No máximo um canvas 3D renderizando: encerrar a fase visual do World antes de ativar o Córtex. Mundo continua montado/pausado, câmera/tempo/Room/Agent/contexto preservados. Sem bitmap permanente do mundo ou segundo renderer ativo.
- Layout ocupa a área inteira da aplicação, com cabeçalho leve contendo Voltar, título, busca e acesso à Operação. Barra lateral/dock deixam de ocupar a área do mapa enquanto o usuário está nessa superfície. Não empilhar modal.
- Esc primeiro fecha inspector/palette; com mapa sem camada transitória, retorna ao contexto de origem em uma ação. Voltar também retorna ao contexto anterior, inclusive busca direta de um Project.
- Reduced motion: entrada imediata/fade simples e atividade por destaque estático finito. Minimize/offscreen mantém os gates existentes.

## 2. Aparência proposta para o cérebro

Minha recomendação, ainda não decisão aprovada de Gabriel: silhueta reconhecível de córtex feita de pontos/fibras, com dobras sugeridas e interior profundo. Luz branca/cyan contida, base escura existente, sem aspecto de órgão, massa rosa, duas esferas/ovais simétricas, rosto de entidade ou dashboard de cards.

O desenho da árvore, edifícios, paisagem, materiais, Companion e outros assets do Campus é preservado. O novo formato deve ser mostrado em um protótipo visual leve para revisão antes de substituir a geometria aprovada do Córtex.

Semântica:

- Project = agrupamento navegável real; fonte = origem cadastrada; documento/nota/memória/Agent = registro real autorizado.
- A disposição por Project continua determinística; não atribuir significado cognitivo a hemisférios ou regiões anatômicas arbitrárias.
- Fibra ambiente decorativa fica discreta e sem identidade selecionável. Relações selecionáveis continuam derivadas de evidência do backend.
- Inspector e lista acessível explicam o registro e a relação; a forma não substitui busca nem obriga o usuário a acertar um ponto minúsculo.
- Limites V1 mantidos: 500 nós, 1.000 relações, 512 KiB, recortes/paginação honestos. Nenhuma nova graph DB, embedding ou extração Graphify.

## 3. Linguagem das sinapses

| Estado real | Apresentação proposta | O que não implica |
|---|---|---|
| Sem operação | Respiração leve, desligável | Não significa raciocínio/modelo ativo |
| Usuário executou consulta | Realce finito do recorte retornado, identificado como consulta | Não significa leitura integral dos arquivos |
| Leitura autorizada concluída | Pulso no documento/fonte realmente lido, ligado ao recibo | Não significa ler toda a pasta nem todos os vizinhos |
| Indexação real em curso | Atividade na fonte/Project correspondente ao job | Não emitir pulso por arquivo sem observação individual |
| Memória confirmada | Realce da memória e de evidência existente | Não fabricar similaridade semântica |
| ASK / bloqueio / erro | Aviso localizado e estado explicado | Não iluminar caminho como execução bem-sucedida |

Proposta de duração: 1–3 s por sinal de conclusão, com pequena fila limitada e coalescência em lote. Job prolongado pode manter indicação discreta enquanto seu estado real for ativo. Query de reconciliação/refocus/retry não dispara uma falsa leitura nem uma animação de introdução repetida.

Sem atividade real, somente respiração. Não há um robô virtual percorrendo livremente o PC só porque o mapa foi aberto.

### Autoridade e eventos

- Application Services e repositories continuam responsáveis pela autorização e pela persistência; UI/R3F apenas apresentam.
- Reusar Events/Activity e payload_json existente. Primeira implementação não prevê migration nem nova tabela. Acrescentar helper de repositório para payload tipado quando necessário; nenhum SQL textual em Service.
- Um recibo de leitura com identidade validada é gravado na mesma transação que seu Event/Activity após revalidação da leitura. Emissão Tauri acontece somente após commit e sua falha não desfaz a leitura já persistida.
- A projeção deve conter apenas IDs, tipo, timestamp e relação com Project/Agent quando disponível; não conteúdo, caminho absoluto, nome secreto, token, approval contextToken ou credencial. Usar o eventId retornado pela transação; não procurar “o último evento” global sob concorrência.
- Filtrar a projeção para o usuário/sujeito e escopo autorizados antes de emitir/consultar, sem broadcast irrestrito por documento. O frontend apenas associa IDs ao recorte já autorizado.
- Sem identidade de documento válida no evento antigo: mostrar somente o nível Project/fonte comprovado ou nenhuma sinapse, sem inventar destino.
- Se houver leitura sem uma relação persistida entre origem/destino, realçar os nós conhecidos; não acrescentar uma aresta semântica fictícia ao grafo.
- Revogação, disable, archive, forget e troca de contexto limpam sinais/seleções imediatamente. Mensagem tardia ou duplicada não reativa dado removido. Permissões são rechecadas no backend; isso não é garantido apenas pelo cache da UI.
- Histórico continua consultável pelo sistema existente. Visualização de replay exige ação explícita e rótulo de histórico; reiniciar não reproduz sinais antigos como atividade atual.
- Reusar a validação de contratos existente (Rust/serde e fronteiras TS); não instalar provider, Zod ou biblioteca de física por consequência deste desenho.

## 4. Tipografia

Consolidar a UI desktop em Segoe UI/system-ui, preservando fontes artísticas dentro do mundo. Proposta: corpo 14 px, controles 13–14 px, metadados >=12 px, títulos 24–32 px, pesos 400/600 e line-height 1.4–1.5. Corrigir a competição de seletores do título Córtex e a herança do painel de 840 px. Monospace somente onde o conteúdo é técnico; o display pixelado do Companion é arte e não deve ser “corrigido” junto.

A auditoria inclui 36 declarações de família/font shorthand/canvas e 236 declarações font-size menores que 12 px; parte é legacy ou sobrescrita. Corrigir superfícies em uso e riscos concretos, sem refazer toda a UI ou editar snapshots só para verde.

## 5. Campus: backend e corpos

Os Agents persistentes já chegam ao Core via bootstrap SQLite e projeção WorldAgent/embodiment. O Campus deve consumir esses mesmos UUIDs, perfil, aparência, currentRoom e Presence backend-authoritative. Não criar outro cadastro para a cena.

O navegador de desenvolvimento usa MOCK_DEV; ter robôs caminhando nele não qualifica o fluxo persistente. A validação deve ocorrer no Tauri atual, com banco QA separado. Nenhuma fixture do navegador será importada para produção.

Companion permanece domínio separado. Support Bots preservam propósito e identidade; seu passeio/gesto não prova operação Git ou manutenção. Nada deste passe implementa shell, instalação de software, provider, Nodus, MCP ou autonomia.

### Circulação

- Remover dependência de agent-4 para Agents persistentes. Selecionar de forma determinística entre Agents existentes e elegíveis (embodiment válido, estado permite movimento, sem operação que exija permanecer na estação).
- Meta visual inicial herdada: até 4–5 walkers visíveis quando houver atores elegíveis suficientes. Com menos Agents reais, mostrar a quantidade real; Support/ambient só com sua identidade/origem própria. Não criar Agent row, mudar Presence para IDLE ou inventar execução para povoar o Campus.
- Pátios e praça continuam sendo movimento efêmero. Não salvar home_room_id/currentRoom em SQLite a cada passo e não fazer IPC em useFrame.

### Contenção e física proposta

Reusar movimento cinemático e grade atual; não introduzir motor físico pesado sem necessidade medida.

1. Estado explícito NAV_NOT_READY / NO_PATH / MOVING / WAITING, separado da Presence operacional.
2. Sem mapa ou rota válida: esperar em ponto válido; nunca trocar NO_PATH por reta atravessando cenário. Retry limitado por mudança de destino/mapa, sem loop agressivo.
3. Rejeitar coordenadas fora dos limites antes de converter para célula; checar spawn e destino.
4. Validar footprint por família/tamanho do robô e os segmentos finais após arredondamento das curvas.
5. Resolver altura de chão, ponte e inclinação coerentes com terreno atual; validar pontos críticos contra a malha exportada. Sem teleporte para atravessar barreira.
6. Separação dinâmica simples: raio pessoal, frenagem/cessão e prioridade estável para gargalos. Evitar sobreposição e deadlock; novo cálculo continua fora do IPC por frame.
7. Velocidade/aceleração/frenagem configuradas por família e validadas visualmente. Não aumentar globalmente 0,9 para mascarar ausência de rota ou gate de estado.
8. Drone usa volume aéreo próprio, teto/piso e exclusão de telhados/copas/torres. Não aplicar colisão de chão ao voo.
9. Revisionar/reconstruir mapa quando layout/asset muda. Falha de asset mantém os walkers seguros e explica indisponibilidade.
10. Emergency, OFFLINE/WAITING/BLOCKED e reduced motion preservam seus gates; movimento visual não muda autoridade backend.

## 6. Sequência proposta

1. Auditoria atual e inventário de alterações simultâneas (entregues neste pedido).
2. Consolidar tipografia e layout imersivo com transição, retorno contextual e um canvas ativo.
3. Corrigir contenção/rota/seleção por UUID no Campus, sem substituir arte.
4. Implementar projeção de atividade/recibos reais e validar permissões antes de conectar efeitos.
5. Mostrar o protótipo do córtex com sinapses; após revisão visual, integrar a forma e os sinais já validados.
6. QA nativa final e guia curto de uso; parar antes de próximos sistemas.

Esta é uma sequência de desenho para revisão, não um plano de implementação aprovado. Um plano por arquivos/testes deve ser preparado a partir dela antes de começar o produto.

## 7. Critérios de aceite

- Árvore/menu/busca abrem mesma superfície imersiva; Voltar e Esc respeitam camadas e origem; reduced motion e janela menor funcionam.
- Corpo/textos úteis legíveis; título não sofre override; nenhum recorte de teclado ou zoom de texto.
- Leitura ALLOW concluída gera apenas o realce comprovado. ASK sem approval, DENY, erro, evento duplicado, antigo, escopo diferente e revogação não geram acesso nem brilho enganoso.
- Restart mantém entidades/persistência, limpa estado efêmero e não converte histórico em execução atual. Falha de emissão reconcilia via consulta.
- Agents SQLite com UUIDs caminham quando elegíveis; sem rota, fora de limites, curvas, gargalos, ponte, torre/drone, emergência e estados imóveis são testados.
- Native performance mede dataset real e limites de recorte, CPU do mapa de navegação, FPS visível, idle/minimize e memória; não chamar resultado MOCK_DEV de PASS backend.
- Rust/TS/ESLint/testes direcionados, FK/integridade do DB QA, SHA256 de assets/migrations e regressões de câmera/clock/Rooms/Character Life. Evidência leve; sem vídeo ou mídia em massa.
- Preservar alterações paralelas. Comparar o código atual e o build executado antes de editar; banco pessoal não é fixture de QA.

## Fora de escopo

Provider/modelo, autonomia, PC inteiro sem cadastro/permissão, terminal, instalações, Nodus/MCP, Graphify import/extraction, novas Rooms/edifícios/hero assets, cloud sync, release/MSVC/mobile. Qualquer necessidade inesperada de schema é apresentada com SQL/gates em outro plano antes de executar.
