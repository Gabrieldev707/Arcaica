# Arcádia — Character Life, Motion, VFX & Lab Performance

Data: 2026-10-07.

`SPEC STATUS: APPROVED`

`IMPLEMENTATION STATUS: AUTHORIZED`

`VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW`

Esta especificação consolida o novo pedido, incluindo a continuação das seções 52–95 fornecida por Gabriel no chat. É o desenho do passe, não um relatório de melhorias implementadas. Gabriel aprovou esta especificação em 2026-10-07 para elaboração do plano, com as duas observações incorporadas abaixo. A implementação permanece NOT_STARTED e requer revisão do novo plano; a aprovação T1–T14 anterior não substitui esse gate.

## 1. Intenção, autoridade e fronteira

Dar personalidade legível aos cinco personagens existentes através de movimento, expressão e efeitos ligados ao corpo; corrigir o custo do Lab antes de reconsiderar uma exceção. Qualidade será julgada no app real, em sequências contínuas e close-ups. Mexer um braço, exibir um efeito ou passar testes não constitui aceite visual.

Precedência: documentação canônica → handoff/fichas aprovadas → novo pedido de Gabriel → decisões deste desenho. Foram relidos os sete documentos canônicos, README/delta/manifest do handoff e master UI-first; inspecionados código, GLBs atuais e evidências anteriores. O pedido atual autoriza uma revisão da arquitetura de apresentação, não da arquitetura operacional.

Permanecem protegidos: Core, Presence, contratos, adapters, permissões, IDs, entidades, missões, Command Room aprovada, Núcleo, topologia, circulação macro, arquitetura externa, Agent Bay, telas, backend e fontes/evidências históricas. Git oficial mantém GLB, PNG, casco, símbolo, escala e âncora; somente sua articulação, expressão e efeitos de atividade podem mudar. Maintenance mantém casco, face, mochila e chave.

Os nove estados canônicos continuam exatamente: OFFLINE / IDLE / THINKING / WORKING / WAITING / BLOCKED / ALERT / SUCCESS / EXHAUSTED. Emoções, fases de gesto, velocidade visual e recovery são dados efêmeros do renderer, não novos estados do Core.

`Core state → Event / projeção existente → apresentação → UI/3D`.

Nenhum gesto COMMIT/PUSH executa Git, registra sucesso, concede permissão ou produz notification. Operações externas/destrutivas continuam submetidas ao ALLOW/ASK/DENY existente. NPCs permanecem sem Presence/Core/online count/permissões/notificações.

## 2. Auditoria do estado atual

|Área|Constatação no código/asset atual|Consequência para este passe|
|---|---|---|
|Propulsão canônica|`CanonicalAssets.tsx` monta `HoverWake` como irmão do GLB. `HabitatLife.tsx` acompanha apenas o Y do `AgentRoot`; o shader usa um eixo de billboard. O efeito não é filho do root que inclina/flutua.|Substituir o acompanhamento parcial por socket local que herda o transform completo. Validar a causa e o resultado no runtime, não só a presença de um componente.|
|Autores de pose|Clip `AgentRoot`, `CanonicalAgent`, `AgentOptics`, `HoverWake` e rotina externa escrevem em partes da pose. `SupportBotModel` e `SupportActionProps` usam relógios/loops independentes.|Dar um dono explícito a cada canal. Tirar competição de escritores em cabeça, braço, corpo e efeitos.|
|Bots|`SupportAction` tem 11 valores já aprovados; COMMIT/PUSH/PULL/BRANCH e os novos gestos não existem nesse contrato.|Criar vocabulário somente de apresentação. Não ampliar o enum operacional nem inventar eventos de Git.|
|Drone oficial|Rota possui sete segmentos lineares com easing/paradas, yaw interpolado; sem volume permitido/recovery explícito. `DroneCompactThrust` é cone minúsculo em offset fixo; scan e face THINKING são independentes.|Suavizar o caminho visual dentro dos corredores existentes, derivar atitude/velocidade, posicionar scan fora do visor e verificar confinamento com o corpo completo.|
|Almofadas|O GLB já possui HeadPivot, BodyPivot, quatro Paw pivots e TailPivot. Renderer anima somente uma pata/cauda e oscila o body em escala; não há gait/rest program completo.|Usar articulação existente. Somente se necessário, derivar pivôs de orelhas preservando a geometria de repouso e a fonte histórica.|
|NPCs|Existe instancing com rigid skin por juntas/material e phase offsets. Não há VFX de propulsão acoplado para os flutuantes. Caster policy inclui quase todas as partes opacas.|Preservar instancing/articulação, adicionar thrust em batch por família e separar caster mínimo de detalhes.|
|Lab GLB v8|29 meshes, 16 materiais, 1 textura, 82.648 triângulos: 18 primitivas opacas e 11 BLEND, estas double-sided; transmission do GLB é zero. 48.476 triângulos pertencem às primitivas BLEND.|A vidraria atual não usa MeshTransmissionMaterial. Auditar transparência, geometria interna e repetição antes de propor outra tecnologia.|
|Material/casters|`useArtMaterials` possui pooling e um retorno antecipado para CompletionStatic; isso exige conferir as flags reais de materiais transparentes no Lab, sem assumir que o filtro final de shadows foi aplicado.|Política local e auditável para Lab/NPCs; não alterar o acabamento global para satisfazer um teste.|
|Pipeline global|Composer próprio com RenderPass/GTAO/UnrealBloom/SMAA/OutputPass, AgX/exposure e perfis existentes. PERFORMANCE tem shadows/AO/bloom desligados.|Reutilizar a stack. Shadow audit melhora HIGH/BALANCED; não resolve sozinho o gate PERFORMANCE.|

A medição integrada anterior de 36 casos é histórica e preservada: Lab PERFORMANCE 150→194 (+29,33%) em dois trials. O novo passe terá before/after próprio. Nenhuma medição nova ou ganho é declarado aqui.

O diagnóstico anterior baseado em `onBeforeRender` não é um contador de submissões GL: um callback pode abranger duas faces transparentes ou ser chamado em uma instância vazia. O perfil novo precisa distinguir callbacks, main pass e draw calls GL reais. Não converter o diagnóstico antigo em prova de economia.

## 3. Abordagem escolhida para revisão

|Opção|Benefício|Limite|
|---|---|---|
|**Híbrida, recomendada:** rigs/GLBs existentes, árbitro de pose procedural e VFX locais; Blender só para derivação necessária/otimização do Lab.|Preserva identidade, permite reação, blends e instancing com custo medido.|Exige mapear pivôs e remover escritores concorrentes.|
|Bakes completos de ações para todos os personagens.|Bom para gestos longos previamente definidos.|Mais clips/mixers, blending e variantes; reação ao cursor/velocidade continua exigindo lógica de apresentação.|
|Substituir modelos/pipeline por novo pacote de personagens/efeitos.|Pode fornecer recursos prontos.|Redesenho, dependências e perda dos ativos aprovados; fora da direção solicitada.|

Adotar a primeira abordagem. Reutilizar Three.js/R3F/drei instalados, composer próprio, material pooling, clock e instrumentos de QA existentes. Nenhuma dependência nova está prevista.

## 4. Donos de transform, clocks e arbitragem

Hierarquia local conceitual: `RouteRoot → BodyMotionRoot → rig importado → sockets`. RouteRoot pertence à rota visual existente e mantém seus pontos/ocupações. BodyMotionRoot recebe hover/attitude pequenos. Cabeça, membros e face recebem uma única pose resolvida. ThrusterSocket e ActionSocket pertencem ao corpo/membro correspondente; ground feedback é uma superfície separada sobre o piso.

Para o Agent canônico, manter o mixer existente como único dono do canal vertical já animado, com phase offset por actor. A apresentação procedural acrescenta atitude e articulação nos outros canais, sem um segundo hover vertical. Ele não concorre com a arbitragem de cabeça/membros; não se duplica mixer para adicionar gestos. O socket acompanha o rig animado. NPCs instanciados, que não têm esse mixer, mantêm hover procedural com um único autor por canal.

Prioridade obrigatória: **EMERGENCY/ALERT → CONTEXT_ACTION → REACTION → MOVEMENT → IDLE**. Resolve-se um dono por canal a cada frame. Idle pode coexistir apenas em canais livres e com peso limitado. Nenhuma segunda ação disputa o mesmo braço. Uma microação é escolhida por vez, com seed/phase próprios.

Uma ação tem preparação, olhar, gesto, efeito, conclusão visual e retorno. Novas solicitações de menor prioridade são ignoradas ou substituem um único slot pendente; não há fila ilimitada. Cooldown de clique proposto: 2,5s por actor, apenas enquanto o tempo visual está ativo. PointerMove atualiza um alvo, não enfileira ações.

Poses usam quaternions/interpolação temporal, ângulos pelo menor arco, easing e alvos estáveis. Não há lerp acumulativo sobre o resultado do frame anterior como se fosse pose-base; preservar transforms de repouso. Rotação de cabeça ocorre em seu centro físico, não no origin distante do export.

Clocks da ação, idle e efeito pertencem ao mesmo contexto de apresentação, com delta finito/clamp já existente e sem uso de wall-clock para catch-up. Focus/Room não reiniciam o percurso ou ação. Troca de skin/preview suspende os recursos visuais conforme a política existente, preservando continuidade quando o mundo retorna. Nenhum estado operacional é alterado para sustentar um vídeo.

## 5. Interrupções, recovery e reduced motion

|Condição|Locomoção/gesto|Face/efeitos|Recovery|
|---|---|---|---|
|Emergency Pause|Congelar pose, clocks, joints, mistura e VFX exatamente; sem ações ou timers ocultos.|Indicador estático já permitido pela projeção operacional; sem pulsação.|Retomar do tempo congelado, sem salto ou replay da ação.|
|ALERT/interruption real|Congelar imediatamente rota, pose e relógios conforme os gates existentes; interromper o gesto normal sem continuar rodando em background.|Assumir expressão/LED estáticos do estado real e retirar o efeito de contexto. Sem face azul cheia ou falso sucesso.|Ao liberar o bloqueio, verificar contexto ainda válido; blend da pose congelada para retorno/reentrada segura. Não reexecutar automaticamente operação concluída.|
|WAITING/BLOCKED/EXHAUSTED|Respeitar gates existentes de parada e ownership da missão. Não seguir rota porque terminou um gesto.|Expressão coerente com espera/bloqueio/cansaço; sem celebração aleatória.|Apenas quando a projeção existente permitir; sem remover bloqueio no renderer.|
|OFFLINE|Sem microações, propulsão sustentadora ou rotors ativos; pose estática segura.|Face/LED offline atuais.|Não criar reconexão visualmente.|
|Reduced motion|Sem hover contínuo, banking, blink em loop ou scan sweep; manter key pose legível da ação/estado solicitado.|Expressão estática, scanner/efeito simplificado.|Sem relógios correndo escondidos; retorno à preferência normal sem catch-up.|

A atenção durante ALERT será comunicada pela face/LED estáticos, preservando o freeze imediato já aprovado. Blending da pose ocorre apenas depois da liberação operacional. Não relaxar testes antigos para simular compatibilidade. Emergency exige freeze completo, inclusive dos efeitos, sem transição adicional.

## 6. Expressões e face segura

As expressões usam sobretudo formato, abertura, distância e inclinação dos dois olhos, blink/gaze/head tilt. Não são emojis/glyphs cobrindo o visor. Presence continua vindo do Core; expressão emocional é subordinada a ela e ao contexto visual permitido.

|Expressão mínima|Leitura pelos olhos/postura|
|---|---|
|HAPPY|Arcos curtos de sorriso, abertura suave, postura cordial.|
|FOCUSED|Abertura reduzida e simétrica, olhar fixo para alvo.|
|ANGRY|Inclinação interna marcada e abertura curta; reação contida.|
|SAD|Inclinação externa caída, intensidade reduzida.|
|CONFUSED|Assimetria de abertura/inclinação e pequeno head tilt.|
|SURPRISED|Olhos mais abertos, breve recuo de cabeça.|
|RELAXED|Abertura média baixa, cantos suaves.|
|SLEEPY|Pálpebras baixas, postura descansada.|
|EXCITED|Olhos abertos/arcos vivos e gesto curto; sem pulos contínuos.|
|SUSPICIOUS|Um olho estreito, gaze lateral contido.|
|PLAYFUL|Assimetria amistosa/piscada ocasional.|
|EXHAUSTED|Olhos semicerrados e caídos, coerentes com Presence EXHAUSTED.|

Safe area derivada do visor real de cada família, com margem interna proposta de 10% nos limites do display, máscara elíptica e superfície corretamente assentada. Avaliar máscara de shader/UV primeiro: um display por cabeça com formas analíticas e uniforms, em vez de uma textura nova por expressão. O plano definirá a superfície a partir dos meshes existentes; não presumir que um plane plano atravesse vidro curvo sem ajustes.

Não modificar casco/visor preto/PNG do Git. Olhos originais são substituídos somente na projeção dinâmica ativa; não deixar olhos e glyph antigos aparecendo por trás. Depth/normal/oclusão devem impedir vazamento pela traseira do crânio. Bloom local controlado; sem halos grandes sobre a face.

Capturar as 12 expressões no Agent e verificar compatibilidade nas quatro outras famílias. Drone e Almofadas recebem equivalentes de reação próprios da família quando anatomia/visor não suportarem a mesma linguagem facial; as 12 formas não serão impostas de modo idêntico. Registrar a equivalência e sua leitura, sem alterar Presence. Estados de erro/attention podem ter sinais complementares pequenos, mas os olhos continuam legíveis. Presets/cores salvos existentes permanecem respeitados; nenhuma nova tela de configuração será criada.

## 7. Propulsão, velocidade e solo

Socket explícito por família flutuante, derivado do bocal do asset em coordenadas locais e conectado ao BodyMotionRoot/rig móvel. O VFX herda position/quaternion/scale, inclusive pitch/roll e scale dos parents. Não compensar só o Y em world-space a cada frame.

Reusar a técnica de shader já disponível, com núcleo pequeno ciano/branco, glow azul e dissipação curta. Um volume/quad controlado por emissive/alpha é suficiente; sem dezenas de partículas, luzes dinâmicas por actor ou ajuste de bloom/exposure global. Feedback no solo será um wash/decal barato e discreto, separado do bocal para não inclinar com o corpo nem atravessar o piso.

Drive deriva da velocidade visual efetiva do actor após easing/yield/recovery, não apenas da fase nominal da rota. Normalizar pelo máximo da família e filtrar sem snapping. IDLE: 25–40% de drive, curto; aceleração aumenta comprimento/drive; cruise mantém nível médio; freio reduz e estabiliza. Limitar comprimento pela distância real ao piso/obstáculo. Pause congela uniforms e shape.

Agents e drones ambientais recebem VFX instanciado por família com intensidade/transform próprios. Chassis Git/maintenance de rodas mantêm propulsão mecânica legível através de rodas/aceleração/contato; não levitam nem recebem jato que contradiga a silhueta aprovada. Almofadas é terrestre, sem motor de Agent. A exigência de sustentação visual é aplicada aos NPCs flutuantes.

## 8. Personalidade e contexto dos personagens

### Agent padrão

Repertório: WAVE, POINT, ACKNOWLEDGE, OBSERVE, THINK, CELEBRATE, CONFUSED. Curioso, cordial, inteligente; hover sutil com correção secundária e phases distintos. O gesto depende de espaço/contexto; em corredor estreito, preferir acknowledge/olhar a levantar asa através do mobiliário. Rotas, escala e pontos da Command permanecem protegidos.

PointerEnter/Move/Leave locais do R3F permitem gaze pequeno e head turn de poucos graus. Click acrescenta reação curta com cooldown e mantém integralmente seleção/navegação/drag guard existentes; não atrasar nem substituir o fluxo para exibir uma animação. NPCs continuam raycast-through e não ganham seleção/entidade.

### Git Bot

Usar braços/head pivots existentes, preservando asset/símbolo/PNG/âncora/escala. Gestos de COMMIT, PUSH, PULL/SYNC, BRANCH, CONFLICT e SUCCESS possuem timing próprio: olhar → preparar → holograma pequeno → indicar/enviar/merge → feedback visual → retirar → retorno. Linha/nodes simples instanciados ou batched; sem card grande ou face usada como tela de Git.

São nomes de gesto de apresentação. Bindings consomem apenas atividade já disponível. Quando não existir fato de Git, o runtime não anuncia commit/push concluído: mantém idle/observação e análise ilustrativa explicitamente local. O vídeo contínuo do repertório completo será uma demonstração privada identificada, sem novos eventos/ações/contratos nem operações de repositório. Um CONFLICT dessa demonstração não gera alerta operacional; ALERT real usa a cadeia existente e interrompe os gestos.

### Maintenance Bot

Repertório: INSPECT, SCAN, TOOL_USE, TIGHTEN, CALIBRATE, PANEL_CHECK, CLEAN, STOW_TOOL. Sequência legível: travel → approach/decelerate → align → look → inspect → tool use → verify → stow → leave. Usar ferramenta existente; manter cabo/mochila/chave.

Sincronizar a ação ao braço/célula existente da Oficina, que tem autoridade visual própria sobre sua fase. Bot não entra no envelope da pinça enquanto o braço trabalha. Verificação é gesto visual, nunca reparo concluído inventado no Core. Rodas giram conforme deslocamento efetivo, e não um seno/tempo constante desconectado da distância.

### Drone

Manter família de casco e ductos. Rota curva local deriva dos pontos/corredores existentes; curva suave equivalente/centripetal com tangente, easing, paradas de observação e atitude filtrada. Não substituir pathing global. Tilt/banking são leves, com correção de altitude. Girar somente parte do rotor que corresponde ao eixo físico; ducto e braço de suporte permanecem sustentando o conjunto.

Confinamento distingue drone interno, drone do anel e surveyor já existente: volume permitido obtido do habitat real, corredor/radial/altitude local e margem do corpo/rotores. Não usar somente o metadata radius 18,1 como se descrevesse toda a nave; validar contra geometria atual, inclusive shell invisível em cutaway. Não inventar drone externo livre no espaço.

Scan curto durante hover/parada, orientado a ponto de interesse permitido, com beam/cone/arc fora do visor e translucidez discreta. Finaliza e retira o efeito; sem loop infinito sobre os olhos.

RECOVER_ROUTE reduz velocidade, orienta para posição segura e retorna suavemente dentro do volume. Perturbações de QA serão identificadas; registrar todas as recuperações/teleportes. Fallback offscreen só se irrecuperável e realmente invisível, nunca como forma de passar o vídeo. Prova natural e teste de perturbação ficam separados.

### Almofadas

Repertório: WALK, SIT, LIE_DOWN, SLEEP, STRETCH, TAIL_SWING, LOOK_AT_AGENT, LOOK_AT_USER, SHORT_RUN, PLAY, EAR_REACTION, HEAD_TILT. Aproveitar quatro paws/Body/Head/Tail existentes; períodos de descanso mais longos, pausas variadas com seed e microações esparsas. Ritmo felino, cabeça antecipando mudança, cauda compensando, baixo centro de massa e pés compatíveis com o chão.

Não deslizar um mesh sentado para representar walk/run. Vincular ciclo das patas à distância, desacelerar antes de sentar/deitar e evitar penetrar corpo/piso no blend. Medir escala em câmera/contexto reais antes de aumentar; ajuste moderado, até 10%, somente se a evidência mostrar necessidade e clearance permitir. Não é aumento obrigatório.

Se o asset atual não permitir orelhas/posturas sem deformação ruim, derivar um novo GLB/native preservando silhueta, materiais e pose de repouso, com pivôs mínimos. Não sobrescrever fonte histórica, trocar identidade ou copiar hover de robôs.

### NPCs ambientais

Manter população/keys/famílias/rotas regionais existentes e isolamento do Core. Repertório menor: observar, parar, olhar painel/outro actor, pequeno gesto, retornar. Seeds distintos para blink/head/hover/idle; não sincronizar tudo nem criar parque temático.

Conservar batching por material e rigid skin/instancing por partes ou equivalente. VFX/expressões instanciados acompanham o índice realmente compactado após culling. Proxies de porta devem refletir o corpo completo em movimento/escala, sem ganhar raycast interceptador ou contagem operacional.

## 9. Lab: diagnóstico e otimização sem exceção antecipada

Gate continua relativo ao baseline aprovado de 150 calls, não ao current 194: **≤15% = ≤172,5**, tendo 172 submissões inteiras como alvo seguro; **≤10% = ≤165** ideal. Registrar cada trial e perfil. A exceção de +29,33% não está aprovada e o antigo pedido fica suspenso até as novas otimizações/medidas.

Antes de alterar, relatório por mesh efetivamente renderizado: name/path, material/signature, transparent/transmission/forceSinglePass/side, castShadow, receiveShadow, frustumCulled, instance count, unique/submitted triangles, renderOrder, static/animated owner e pass. Separar opacos, transparentes, emissivos, estáticos e pivôs. Contar submissões GL reais; callbacks são metadata, não custo por si sós. Instrumentação read-only, restaurada em finally.

Ordem conceitual de otimização:

1. **Material reuse e batches:** confirmar assinaturas reais/UV/maps; consolidar estáticos equivalentes, incluindo líquidos/vidraria somente onde sorting continuar correto. Não unir optical/sample pivots nem converter static batches em obstáculo AABB maciço.
2. **Instancing de repetidos:** tubos/frascos/dishes/suportes com geometria e material iguais; transforms preservados. Transparência de instâncias precisa de QA em câmeras distintas, não apenas uma vista frontal favorável.
3. **Transparência:** pequenos vidros já têm transmission zero no GLB. Avaliar double-pass/parede interna/forceSinglePass com comparação perceptiva real e teste de sorting. Câmara protagonista não pode perder volume/materialidade. Nenhum boolean mágico é economia aprovada sem vídeo/close-up e medida GL.
4. **Geometria:** auditar repetição, cilindros, bevels, faces internas e segmentos de frascos/líquidos. Reduzir detalhe invisível, com normals/UV/material índices corretos. A atual massa de triângulos BLEND é um foco concreto; triangle reduction não equivale a draw-call reduction.
5. **Caster policy local:** manter scanner/bancadas/estruturas importantes; omitir detalhes pequenos transparentes/acessórios sem sombra perceptível. Não reduzir mapa/shadow global; PERFORMANCE já não tem esse custo. Bounds/culling dos animados devem continuar válidos.
6. **Medir e avaliar visual:** após mudança significativa, HIGH/BALANCED/PERFORMANCE com mesma câmera/DPR/resolução/warm-up/cenário. Se a melhoria de chamada for global via NPC batching, atribuí-la separadamente; não chamá-la otimização do asset Lab.

Toda otimização do Lab parte de derivados versionados do v8/native atual; preservar todas as versões anteriores. Registrar a linhagem até `completion-v8-lab.blend/.glb`, incluindo mudanças exclusivas de runtime. Scanner, vidraria, bancadas, instrumentos, cores, floor/layout e identidade científica permanecem. Redução grosseira de qualidade não vale como PASS de performance. Sem novo equipamento/Room/LOD manager; LOD só se o perfil demonstrar necessidade perceptivamente segura.

## 10. Integração e arquivos previstos no desenho

Esta tabela define responsabilidade/superfície de alteração, não tarefas ou comandos do plano.

|Superfície|Papel e limite|
|---|---|
|Novo `src/world/characterLife/`|Arbitragem de pose, expressões/safe face, sockets/VFX e integração de clocks, com utilitários puros e refs; nenhuma operação/Core write.|
|`src/rooms/AgentPresence3D.tsx` e pontos de montagem dos Agents|Integrar renderer de vida mantendo props, fallback, IDs, seleção e comportamento atual. `CanonicalAssets.tsx` pode permanecer inteiro preservado com renderer novo separado; Command/Núcleo não são reescritos.|
|`src/support/SupportBotModel.tsx`, `SupportActionProps.tsx`, `SupportWorld.tsx`, arquivos de apresentação|Substituir concorrência de poses/efeitos, preservando asset paths oficiais e bindings Core. Engine/contracts/fixtures operacionais ficam byte-identical.|
|`src/world/completion/WorldLifeDirector.tsx`, `AmbientActorInstances.tsx`, helpers de apresentação|Reutilizar owner/instancing/yield/QA mask atuais; refinar rig/VFX/casters sem nova população ou macro rota.|
|`src/world/LabRoomArt.tsx`, nova política/render helpers Lab|Opt-in de asset versionado/instancing/shadows/materials locais. Não mudar RuntimeFinish/perfis/composer nem outros interiores.|
|Novas fontes Blender/GLBs quando necessários|Lab otimizado e pivôs mínimos Drone/Almofadas, derivados e versionados; não sobrescrever GLBs/PNGs/fontes aprovados. Git GLB/PNG não será reexportado.|
|Novo `scripts/character-life-*` e harness privado|Testes/profiling/QA/evidências próprios, sem nova página de produto; production sem bridge pública.|

Qualquer arquivo antes protegido que exigir integração será classificado pelo trecho permitido, com hashes de funções/seções protegidas e diff explícito. Nenhuma permissão implícita para alterar o resto de um módulo misto. O plano precisa listar arquivos reais e permitir somente os pontos de apresentação acima.

## 11. Performance, pooling e memória

Sem setState por frame, criação recorrente de vectors/quaternions/materials/textures, partículas em massa, PointLight por actor, ContactShadows por personagem ou mixer duplicado. Pré-alocar working data, usar refs/uniforms e pooling com assinatura incluindo maps/UV/profile/flags de render. Mutabilidade de olhos/LEDs permanece isolada por actor ou instância; não contaminar Git/arte/cores através do pool.

NPCs usam caster mínimo de body/head; braços/acessórios pequenos só se houver justificativa visual. Batch opaco de body/head não pode levar sombras de todos os detalhes junto: classificar o subset antes do merge ou manter proxy caster visualmente equivalente. Custos/shapes comparados, sem downgrade silencioso. O critério de shadow é separado do critério de geometria visível; reduzir casters não remove acessórios do main pass.

Culling precisa manter bounds da pose articulada e VFX. Não trocar o culling manual atual por frustumCulled=true com sphere estática incorreta. InstancedMesh permite bounds corretos agregados ou culling manual por actor; justificar a escolha e provar quaternions/instance index em frames extremos.

Matriz final: mesmas seis vistas do protocolo anterior, três perfis, dois trials, 1440×900/DPR1, 120 warm frames +360 medidos; registrar contexto/seed/câmera/backend. Lab e Panorama são obrigatórios; repetir as outras quatro vistas impede esconder custo global nos personagens. Separar comparação com baseline T1 e com before deste passe; nunca substituir o denominador 150 por 194.

FPS médio/p95, draw calls totais/main pass, unique/submitted triangles, geometries/materials/textures, estimativas de buffers/texturas e JS heap após GC quando disponível. VRAM indisponível continua indisponível. Janela do teste e warm-up de shaders registrados; sem render paralelo durante a matriz.

Ablations isoladas para expressions/thrust/scan/context props, população, drones e caster subsets. Sem somar deltas como se fossem independentes. Não instalar postprocessing nem mudar exposure/tone mapping/Bloom/GTAO/shadow resolution global para alcançar um número.

Se, depois de batching, instancing, shadow/transparency/triangle audit e reuse, Lab permanecer >15%, produzir nova exceção com tentativas, antes/depois e custo residual, e solicitar decisão humana. Não aprovar o gate nem encerrar T14 automaticamente.

## 12. QA e evidências obrigatórias

Testes novos: arbitragem/preempção sem dois donos do mesmo membro; cooldown bounded; blending/menor arco/sem snapping; pose de repouso idempotente; transforms socket em yaw/pitch/roll/scale; velocidade após yield/braking; face segura em 12 emoções/9 Presences; phase variation; route containment/recovery; paws/solo; instancing/culling índices; materiais isolados; cleanup/release.

Regressões: Core/contratos/permissions/notifications/ownership, zoom/drag/seleção/back, cinco Rooms, dois Agents Command simultâneos, braço Oficina e bot, passagem natural de porta/proxy/raycast, skins/Focus/preview, Emergency/reduced motion e lifetime. Não editar testes antigos para fabricar verde; registrar baseline failure separadamente e criar os testes de comportamento novo ao lado.

Evidências reais em nova pasta `review/character-life-motion-2026-10-07/`: before, iterations, after/screenshots, after/video, after/raw-video, performance, regressions, QA.md, PERFORMANCE.md, DIFFERENCES.md, REVIEW_STATUS.md e comparison.html. Não modificar o pacote frontend-completion ou seu ZIP para reatribuir resultados.

|Prova|Conteúdo mínimo|
|---|---|
|Expressões|12 close-ups reais, olhos/visor/casco/margens/oclusão, mais compatibilidade nas quatro famílias auxiliares.|
|Propulsão Agent|Idle, aceleração, movimento, frenagem; socket/bocal/corpo no mesmo frame e close-up, câmera frontal e oblíqua.|
|Drone|Hover, patrol/turn/bank, scan fora da face, correção de altitude, confinement e recovery identificado. Trajetória natural e perturbação QA separados.|
|Git|Vídeo contínuo 1×: idle, commit, push, pull/sync, branch, conflict, success. Identificar demonstração de gestos e ausência de Git real.|
|Maintenance|Travel, approach, inspection, tool use, verify, stow, exit, articulado com a célula/braço real existente.|
|Almofadas|Walk, sit, lie down, tail/look, stretch/sleep, short run; apoio de patas e transições legíveis, sem mesh sentado deslizando.|
|Interação|Hover/click do Agent, reação pequena, cooldown sob spam, retorno, seleção/drag/Room navigation preservadas.|
|Interrupção|Ação → ALERT real → interrupção → recovery; Emergency pausa todos os clocks/poses/uniforms, sem trabalho visual escondido.|
|Lab|Antes/depois pareado, vidraria/scanner close-up, câmeras distintas para transparência/sorting, relatório mesh/pass e três perfis após cada otimização significativa.|
|Lifetime|Sequência prolongada com cinco famílias, troca de Focus/skin/preview e mount/unmount; geometries/materials/textures/heap estabilizam.|

Screenshots principais HIGH 2560×1440; vídeos 1920×1080, velocidade1×, originais/IDs/poses/clocks preservados. Não usar teleporte/seek, speed-up ou reset após iniciar ciclos naturais. Overrides privados de expressão/repertório serão explícitos e não apresentados como fatos operacionais.

Build/TypeScript, scoped lint, novos unit tests, functional QA e hashes de preservação serão executados na implementação. Histórico continua documentado: três erros de lint completo e duas expectativas runtime-art da suíte anterior; este desenho não declara que passaram ou sumiram. A revisão técnica anterior não foi concluída por limite de uso; permanece pendente, independente do aceite visual.

## 13. Critérios de revisão e STOP

Agent: vivo/curioso/responsivo; Git: especializado e expressivo; Maintenance: técnico e preciso; Drone: estável e autônomo; Almofadas: orgânico, curioso/preguiçoso/brincalhão. O critério é intenção legível, não contagem de animações. Efeitos precisam parecer acoplados à sustentação/ação, sem esconder expressão ou arquitetura.

O resultado só é apresentado para avaliação quando as sequências reais mostrarem qualidade e continuidade, o Lab estiver otimizado ou com nova exceção explicitamente pendente, e o impacto global estiver medido. Não autoaprovar acabamento, não congelar, não anunciar production-ready. Nenhum bloco/backend/passarela/redesign de Room/Agent Bay/tela/setor seguinte.

`VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW`

## 14. Gate de processo desta especificação

Classificação: **arquitetural de apresentação**, porque o pedido reorganiza donos de pose, clocks, VFX e integração entre os renderers existentes; não é arquitetura nova do Core.

A skill `superpowers:brainstorming` determina para essa classe: “the human partner reviews and approves the written spec, then reviews the written implementation plan and selects its execution method.” A revisão desta especificação está concluída por aprovação explícita de Gabriel; o próximo gate é a revisão do plano antes da implementação. A execução futura pode seguir o modo Native já escolhido por Gabriel, após aprovação do plano correspondente. Não há gates adicionais entre tarefas rotineiras dentro de um plano aprovado.
