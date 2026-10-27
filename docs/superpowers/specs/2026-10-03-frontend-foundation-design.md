# Arcádia — Front-end Foundation + Núcleo UI

Status: aprovado pelo usuário com os ajustes obrigatórios abaixo; implementação autorizada em 2026-10-03.
Data: 2026-10-03.

## Pedido e autoridade

Esta proposta aplica o briefing enviado em `C:/Users/gabriel/.codex/attachments/bf37eb10-655e-4895-b408-34aa8c92aec7/Texto colado.txt`, lido integralmente. A etapa é exclusivamente front-end com mocks substituíveis. O novo pedido autoriza refinar menu, interfaces e tags; não autoriza refazer a arte final, ligar serviços ou iniciar o Bloco 04.

A documentação canônica continua definindo entidades, relações, estados e responsabilidades. As referências aprovadas definem identidade espacial e robôs. O novo briefing especifica o refinamento visual da interface nesta etapa, permitindo sidebar Expandida/Compacta/Oculta e dock, sem eliminar destinos ou mudar contratos canônicos.

## Diagnóstico verificado na base

- `src/App.tsx` reúne sidebar de 220 px, busca, notificações, configurações, páginas e HUD. `src/styles.css` reserva espaço lateral no Canvas e usa grandes superfícies azuis com blur de 22 px.
- `src/world/World.tsx` projeta tags em todos os frames, mas não considera movimento da câmera, distância ou destaque contextual. Tags de Rooms aparecem apenas em Panorama; tags de Agents aparecem na Room selecionada.
- `RoomExperience.tsx` já implementa Focus, Enter Room, Back, seleção de agente, observação, permissão e bloqueio. A composição precisa ganhar disclosure progressivo, mantendo essas ações acessíveis.
- O Core aprovado já possui estado, eventos e projeção de Presence. `CommandEngine` já simula planos, execução, permissões, orçamento e emergência. Não será apresentado como integração real nem como a implementação profunda do Núcleo descrita no prompt anterior.
- O catálogo existente contém cinco Projects, cinco Rooms e oito Agents. Não adicionar personagens, Rooms ou Projects derivados dos exemplos ilustrativos do briefing.
- O plano aprovado do engine tem duas ações. O ajuste de escopo do usuário determina reutilizá-lo: não criar outro slice operacional, cenários com cinco Tasks/três Agents ou grants por Mission nesta etapa.
- O projeto não tem repositório Git inicializado. Não criar Git nem declarar commits nesta etapa.

## Abordagens consideradas

1. **Composição sobre a base protegida — recomendada.** Componentes/tokens de apresentação observam o Core existente. O mesmo Núcleo e as operações aprovadas continuam chamando seus controllers. Preferências de UI ficam em uma chave separada, sem slice operacional adicional ou nova simulação.
2. **Expandir diretamente o engine protegido.** Facilitaria consolidar todo o cenário no mesmo engine, mas mudaria arquivos congelados e contratos aprovados. Não usar neste escopo.
3. **Simular dentro de cada componente.** Seria rápido inicialmente, mas perderia continuidade ao navegar e produziria badges, Missions e Presence inconsistentes. Não usar.

## Direção visual concreta

Tipografia: stack local Segoe UI / system-ui, sem download de fontes. Ícones: Lucide existente, 16–18 px, espessura consistente. Texto principal 13 px; títulos de seção 16–18 px; metadados 11–12 px. Não reduzir informação essencial a microtexto.

Tokens implementados: texto/secondary DARK `#f5f7f9`/`#d4dae0`, LIGHT `#1c2228`/`#30373d`; vidro DARK `#20262c`, LIGHT `#e1e5e9`. Opacidade é limitada por contraste; acento discreto fica nos indicadores, mantendo texto validado sobre a cena.

- **Subtle:** superfície contextual translúcida com piso de contraste, blur até 4 px, usada no HUD e tags.
- **Regular:** vidro cinza translúcido, blur até 8 px, usado no dock e superfícies de contexto.
- **Elevated:** contraste maior e blur até 12 px, restrito a popover, inspector, palette e aprovação.
- Um ancestral aplica o blur; linhas e cards internos usam preenchimento sutil sem novos backdrop-filters.
- Cantos de 12–16 px, borda de 1 px com baixa opacidade, sombra curta. Estado ativo por preenchimento cinza e pequeno indicador; não usar gradiente azul como seleção universal.
- Transições de 120–180 ms. Reduced motion elimina deslocamento e pulsação, preservando leitura e feedback.

## Composição

```text
┌ localização / estado ───────────────────── busca · tema · sino ┐
│                                                              │
│                  ambiente 3D preservado                      │
│                                                              │
│ Cortex / plano compacto                 inspector temporário │
│                                                              │
│ estado resumido                  atividade quando solicitada │
│                  dock compacto                               │
└──────────────────────────────────────────────────────────────┘
```

Panorama deixa o habitat ocupar a largura útil inteira. O dock padrão é compacto, com ícones, tooltips, badges e foco visível. A sidebar tem estados Expandido, Compacto e Oculto; Expandido revela rótulos e destinos completos, incluindo Salas e Objetivos. O dock continua como acesso rápido nos três estados, e um botão global permite reabrir a sidebar oculta.

Ao entrar no Centro de Comando, Cortex e um resumo operacional surgem imediatamente nas bordas. O centro da sala permanece livre. O destino Núcleo conduz a essa superfície operacional no Centro de Comando, preservando o estado da execução. Em Campus, a representação correspondente usa a sala canônica, sem importar a arquitetura da Nave para o Campus.

Cortex, plano, missões, permissions e activity aprovados compartilham uma única coluna rolável no Centro de Comando. A ação de replanejar usa o disclosure já existente. Não criar novos inspectors ou uma Mission Live View paralela. Toast não bloqueia a navegação.

## Componentes e arquivos implementados

- `src/foundation/preferences.ts`: validação de preferências e política pura de contraste.
- `src/foundation/presentation.ts`: persistência exclusivamente de navegação/opacidade.
- `src/foundation/glass.tsx` e `glass.css`: primitives e tokens para superfícies antigas e novas; nenhum controller.
- `src/foundation/tagMotion.ts`: histerese da apresentação de tags.
- `src/foundation/NucleusSurface.tsx`: composição do Núcleo existente na Room 0, derivação dos estados e confirmação visual de pausa.
- `src/App.tsx`: Sidebar Expandida/Compacta/Oculta, dock, HUD, configurações de opacidade e composição das rotas existentes.
- `src/world/World.tsx`: tags contextuais; geometria, iluminação e parâmetros da câmera preservados.
- `src/rooms/RoomExperience.tsx`: evitar duplicar erro global quando o Núcleo já o apresenta. Erros locais continuam disponíveis.

Sem novas dependências, fixtures operacionais, entidades ou bindings de arte.

## Estado, continuidade e compatibilidade

O fluxo permanece `Core state → Event → Presence/World Manager → UI/3D`. Estado de câmera, hover, drawer e expansão do menu são apresentação. Tasks, permissões e conclusão pertencem ao mock state, fora de componentes e do Canvas.

O catálogo, missões, tasks, Agents, notificações, artifacts e permissões continuam pertencendo ao Core/CommandEngine aprovados. Nenhuma entidade é duplicada para a fundação. Trocar a composição de UI não inicia nem encerra execução.

Presence continua com os nove estados canônicos. ERROR é feedback operacional do Núcleo, não um décimo estado de Agent. A Room e as telas 3D recebem as mesmas projeções aprovadas.

## Fluxo demonstrável reutilizado

1. Entrada de intenção com exemplos, projeto e capacidade existentes.
2. `command.planning` prepara o plano local sem executar.
3. Preview de duas ações inerte, com ALLOW/ASK/DENY e estimativa de tokens fictícios.
4. Aprovação inicia a execução protegida; ASK suspende antes da ação.
5. Permission Inbox e notificação global referenciam a mesma solicitação do Core.
6. Aprovar em pausa não retoma. A confirmação de pausa é uma superfície de UI antes do mesmo método de emergência.
7. Retomada explícita revalida; resultado exige confirmação de conclusão; histórico e artifacts permanecem.

A demonstração global existente agenda publicação simulada enquanto o usuário está em Projects; preserva sua implementação, em vez de criar outro pedido `npm test` em LENS. Fechar o aviso não apaga a solicitação do Core. Destinos futuros continuam não configurados; nenhum uso/custo real é inventado.

Estados visuais do Cortex são derivados dos estados existentes (IDLE, PLANNING, PLAN_READY, EXECUTING, WAITING_APPROVAL, BLOCKED, SUCCESS, ERROR). Não adicionar timers artificiais de UNDERSTANDING ou novas transições operacionais.

## Tags do mundo

O manager de apresentação observa câmera e projeção; não escreve estado operacional. Movimento reduz opacidade progressivamente; retorno ocorre após estabilização com histerese para evitar piscadas. Distância e enquadramento controlam densidade; fora da viewport não há tag interativa invisível.

Panorama usa nome pequeno legível. Focus destaca a Room selecionada e reduz as secundárias. Room oculta rótulos externos, mantendo apenas contexto de Agent quando útil. Hover/foco de teclado eleva legibilidade da entidade relevante. Não colocar setState em cada frame para todas as tags; atualizar atributos/transformações DOM e trocar estado de movimento apenas na mudança.

## Proteções e regressão

Manter byte a byte os 14 arquivos listados em `review/visual-pass/protected-hashes.json`. Preservar GLBs, Blender, mapas e manifest do Final Art Pass. Registrar hashes antes/depois; não sobrescrever evidências históricas.

Preservar navegação Panorama → Focus → Room → Back, mesh click, seleção de Agents, troca de Room, tema independente, Campus, período do dia, presets gráficos e continuidade. Não criar um modo escondido que passe a regressão numa interface diferente da entregue. Tests anteriores continuam exercitando os contratos e os comportamentos aprovados; qualquer incompatibilidade de selector visual deve ser relatada, nunca mascarada como PASS.

## QA e entrega previstas

- Build/TypeScript/lint, testes existentes de Núcleo e Rooms, checks de assets/proteções e regressão funcional dos Blocos 01–03.
- Novos testes de apresentação: política de contraste, preferências e histerese de câmera. Reutilizar testes existentes de preview inerte, cancelamento/revisão/resposta tardia, execução idempotente, progresso, reservas, ASK/DENY, persistência do pedido, pausa/retomada e histórico.
- QA browser: fluxo completo, global Permission em Projects e Room, sidebar nos três estados/dock, palette por teclado, superfícies e erros existentes, tags em movimento/Focus/Room, reduced motion e navegação sem interromper trabalho.
- Viewports 2560×1440, 1920×1080, 1440×900 e 1000×800. Verificar overflow, z-index, hover, foco, tooltips, contraste e leitura sobre a cena real.
- FPS antes/depois com mesma câmera/preset/resolução e sem QA GPU concorrente; registrar calls, triângulos, materiais/texturas e memória aproximada. Medições anteriores são contexto, não baseline novo confirmado.
- Screenshots do menu, Panorama/Focus/Room/tags, Núcleo/preview/execution/permission, páginas e notificações existentes; comparar composição antes/depois. Vídeo somente se a infraestrutura existente permitir sem novos serviços.
- Evidências novas em `review/frontend-foundation/`; documentação de componentes, mocks, QA, perf e pendências. Nenhuma aprovação estética ou finalização será inferida só porque build passou.

## Revisão desta proposta

O briefing está coberto sem novas Rooms, agentes, providers reais ou mudança do Final Art Pass. Diferenças conceituais resolvidas: ERROR não altera Presence; a conclusão mantém confirmação canônica; uso real não é inferido de custo mock; uma Permission não desaparece com toast; reservas e conflitos preexistentes são parte obrigatória da integração, não um detalhe do renderer.

O usuário aprovou o desenho com os três ajustes abaixo e autorizou implementação. A aprovação estética da entrega continua sendo do usuário; evidências de implementação/QA ficam nos relatórios desta etapa.

## Ajustes obrigatórios aprovados — prevalecem sobre a proposta inicial

1. Navegação com três estados persistidos: **Expandido / Compacto / Oculto**. A sidebar expandida permanece válida, reconstruída como vidro integrado ao ambiente. O dock permanece como acesso rápido separado. Oculto mantém um botão global acessível para reabrir a navegação; não é um modo sem saída.
2. Preferência **UI Transparency / Glass Opacity** independente dos temas e gráficos. Controla preenchimento das superfícies com limites automáticos de legibilidade. Cores de texto/superfície são contrastadas contra os extremos claros e escuros da cena; permissões, formulários e texto secundário recebem piso seguro maior que o vidro decorativo. Nunca sacrificar leitura para chegar ao mínimo solicitado.
3. **Não ampliar o escopo funcional**: reutilizar o Core, CommandEngine, RoomController, mocks, Tasks, Missions e notificações existentes. A fundação adiciona somente preferências de apresentação, vidro, composição, disclosure, sidebar/dock, tags e integração dos estados já existentes. A proposta anterior de um slice operacional novo, plano de cinco Tasks/três Agents, novas fixtures de providers e concessões por Mission fica retirada desta etapa. Não criar workflows adicionais para cumprir exemplos ilustrativos do briefing anterior.

Execução autorizada diretamente pelo usuário após incorporar estes ajustes. Implementação realizada nesta sessão; uma revisão final independente somente leitura verificou a integração, sem tarefas de implementação delegadas. Não pedir nova aprovação para escolhas rotineiras da implementação dentro deste escopo. Entrega e QA devem distinguir refinamento visual de funcionalidades preexistentes.
