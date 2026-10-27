# Alpha — refinamento de Agents e habitat

## Escopo autorizado

Passe visual sobre o Alpha existente, com o prompt de 4/10/2026 e a documentação canônica como autoridade. Sem novo bloco ou serviços reais. O complemento posterior autoriza somente os quatro bots auxiliares e sua ponte local de estado/avisos. Core → Event → Presence/World → UI/3D permanece intacto. Command Room e evidências anteriores são preservados.

## Diagnóstico anterior à implementação

- Agent: silhueta e rig corretos, porém faltam acabamento mecânico do visor/corpo inferior e leitura do propulsor. O efeito atual parece um fio azul. Variantes têm acessórios discretos demais.
- Academia: arena e volumes pequenos não comunicam treino/simulação de imediato. Oficina: braço e bancada têm pouca hierarquia.
- Núcleo: estrutura de 3,72 m tem massa e leitura energética insuficientes no Panorama de 49 m de distância.
- Habitat: piso modular e casco reais já existem; falta continuidade perceptiva entre acessos, iluminação e circulação habitada.
- Agents: preview isolado em um cilindro sobre piso vazio, sem contexto técnico; painel reúne aparência, sem revelar os contratos atuais de função/capacidades.

## Ordem e decisões

1. Derivado Blender do Agent, mantendo pivôs, faces, dimensões-base e clips; propulsão procedural curta e volumétrica, materiais calibrados compartilhados.
2. Derivados de Academia/Oficina com portais de treino, alvos e bancada/braço de manutenção. Mesmas salas, posições e rotinas existentes.
3. Baia técnica local Blender → GLB → R3F. Agent continua protagonista; abas usam dados existentes, sem simular memória ou criação funcional.
4. Reforçar fisicamente o Núcleo e sincronizar o shader; ajustar iluminação e continuidade arquitetônica sem reformular planta.
5. Circulação é apresentação efêmera de Agents existentes, nunca alteração de associação de Room ou execução operacional. Respeitar pausa e redução de movimento.
6. QA visual iterativo na aplicação, regressões, métricas por perfil e comparações.

## Linguagem visual

Polímero branco frio, face preta óptica, metais acetinados e usinados distintos, ciano/azul funcional com emissão controlada, detalhes quentes de habitabilidade. Manter tipografia e vidro aprovados. Poucas superfícies temporárias, Agent e ambiente como foco. Nenhuma concept art nova.

## Evidências

Snapshot antes: `review/alpha-refinement/baseline.json`, `before/src`, `before/screenshots` e métricas anteriores. Novos assets e evidências recebem nomes/pastas próprios. Não sobrescrever pacotes ou relatórios de passes anteriores.

Status: implementação e QA deste passe concluídos; aprovação estética final pertence ao usuário.

## Complemento autorizado: bots auxiliares

O usuário forneceu durante o passe a prancha `codex-clipboard-de18db26-23f8-489c-b96e-874e4d4cdcba.png` como referência canônica de Git Bot, Maintenance Bot, Drone e Almofadas. Ela autoriza essas quatro identidades de suporte e suas rotinas locais, incluindo notificações de interrupções importantes. Não autoriza provedores reais, pushes, reparos reais ou novas Missions.

Os Agents comuns conservam o design flutuante. Os auxiliares seguem suas próprias silhuetas na prancha: base de apoio do Git/Maintenance, orb aéreo do Drone e corpo felino do Almofadas. Os novos estados pertencem ao Core; eventos locais produzem projeção visual e notificações. Microações não geram avisos. Almofadas é mascote, distinto dos Agents operacionais.

A integração usa quatro contratos locais de suporte, adapters substituíveis e cenários explicitamente simulados. Não substituir os oito Agents nem alterar missões/tarefas aprovadas. Preservar a série histórica de evidências e registrar separadamente a extensão agora autorizada.

## Implementação e diferenças para as referências

- Agent comum: derivado Blender com colares, vedação do visor, juntas e nozzle. Malhas originais, pivôs, nove faces e clip preservados e comparados numericamente. Hover e propulsão permanecem procedurais; não há física de voo.
- Academia: alvos direcionais, trilhos e pórtico com três projetores; área central de simulação permanece livre. Oficina: braço articulado/gripper, bancada de desmontagem e instrumentos. Não foram criadas novas salas.
- Habitat: acessos recebem colares, encaixes, cassettes e metal seletivo; o Núcleo ganha base e acoplamentos, com shader sincronizado à escala. Iluminação principal/ambiente e materiais foram calibrados para profundidade. Planta, redoma e câmera de navegação aprovadas preservadas.
- Baia de Agents: ambiente técnico Blender/GLB, protagonista 3D e abas de função, aparência, capacidades, contexto e acessórios. Memória individual não é fingida como configurada. Presets cosméticos antigos de Agents continuam distintos dos quatro auxiliares canônicos.
- Git Bot: base com rodas, glyph físico, braços e projeção de atividade local. Maintenance: ferramenta, mochila técnica, inspeção/diagnóstico/reparo e percurso curto junto à bancada. Drone: orb sem corpo, dois rotores, varredura e patrulha que ocasionalmente cruza o acesso existente. Almofadas: orelhas, patas, cauda, descanso, observação, cumprimento com pata elevada e pequena brincadeira com orb.
- Os nove estados canônicos existem no contrato e nos GLBs. Rotinas normais são silenciosas. Falha, bloqueio e permissão produzem aviso com personagem, motivo e próxima atenção, com deduplicação por incidente. Recovery e pausa são explícitos; negar a ação no Núcleo mantém o bot bloqueado.

As ações de repositório/manutenção/telemetria são observações de um adapter local. O botão de publicação reutiliza o Intent/Plan Preview existente, inclusive a conversão explícita de uma intenção ACT com múltiplas etapas em missão. Não há novas fixtures de missão/tarefa nem operação externa real. As simulações criadas durante QA pertencem somente às sessões de teste.

Simplificações conscientes: materiais sólidos PBR nos auxiliares, sem microtexturas; ferramentas fixas no rig; rotores e rodas sem física; Almofadas tem rig sentado e deslocamento lúdico curto, sem locomoção quadrúpede completa. Interação social é coreografia local, sem conversas produzidas por LLM. A vegetação e a densidade arquitetônica ainda são mais simplificadas que o benchmark. O piso amplo permanece menos rico em detalhe e reflexo que a imagem aprovada. A fidelidade não é declarada pixel a pixel nem 100%.

Não foram aplicados Draco/Meshopt/KTX2 aos novos modelos: os GLBs são pequenos e usam o loader local existente, sem serviço de decoder ou dependência externa. Props de atividade acrescentam poucos meshes somente quando relevantes. Métricas reais por perfil e ablações estão em `PERFORMANCE_ALPHA_REFINEMENT.md`.

O QA novo de rotina observa os quatro gestos da lane 0 do Command. A antiga lane 1 foi preservada nas funções puras, mas Íris agora circula no habitat; exigir seis gestos combinados de dois corpos dentro do Command deixaria de representar a composição atual. O harness histórico e sua evidência não foram editados. Zoom/seleção, navegação, portas e B01–03 têm verificações separadas.

Comparação: `review/alpha-refinement/comparison.html`. A prancha é alvo de direção: a imagem integrada ainda conserva arquitetura, vegetação, piso e superfícies auxiliares mais simples; não é declarada equivalente a concept art nem a acabamento final 100%. Capturas em 2560×1440; vídeos são gravações reais do navegador, sem composição por IA. Aprovação estética e decisão sobre continuidade permanecem com o usuário. Nenhum próximo bloco iniciado.
