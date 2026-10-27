# Arcádia — Front-end Foundation + Núcleo integrado

Implementação de 2026-10-03, autorizada pelo usuário com três ajustes: sidebar Expandida/Compacta/Oculta, preferência Glass Opacity com proteção de contraste e escopo operacional mínimo. A avaliação estética da entrega continua pertencendo ao usuário. Nenhum Bloco 04 foi iniciado.

## Resultado

O Canvas ocupa o viewport inteiro, atrás do vidro. Menu, dock, HUD, tags, busca, notificações, configurações e superfícies existentes usam uma linguagem compartilhada de vidro cinza. O Centro de Comando mantém sua arte final e recebe o Núcleo aprovado em uma coluna lateral rolável; Cortex, plano, execução, permissões, budget e connections compartilham essa coluna. A sala, a mesa e os agentes continuam visíveis no centro. Os controles locais do Agent mantêm disclosure por detalhes.

- **Expandido:** sidebar com todos os rótulos e destinos existentes.
- **Compacto:** ícones com nomes acessíveis e tooltips de hover/foco.
- **Oculto:** sidebar escondida, dock e botão global de reabertura disponíveis.
- **Glass Opacity:** solicitação de 35–94%; o valor efetivo pode ser maior para proteger a leitura. A UI informa o ajuste, sem fingir que aplicou 35% quando o contraste requer mais.

Navegação e opacidade persistem em `arcadia.presentation.v1`, separadas do schema protegido de Settings. Preferência ausente/corrompida volta para Compacto/78%; números não finitos e modos desconhecidos são rejeitados. Falha de storage aparece na configuração. Temas LIGHT/DARK/AUTO, Nave/Campus, horário e qualidade gráfica continuam independentes e usam suas ações existentes.

## Sistema de vidro

| Token | DARK | LIGHT |
| --- | --- | --- |
| Superfície | `#20262c` | `#e1e5e9` |
| Texto | `#f5f7f9` | `#1c2228` |
| Secundário | `#d4dae0` | `#30373d` |
| Blur subtle / regular / elevated | 4 / 8 / 12 px | 4 / 8 / 12 px |

`glassPolicy` calcula a composição sRGB sobre os extremos preto/branco e encontra a opacidade mínima para texto primário/secundário de pelo menos 4,5:1. Elevated recebe piso adicional (82% DARK, 76% LIGHT). Na menor solicitação, o vidro regular fica aproximadamente 75% DARK e 70% LIGHT. O clamp tem prioridade sobre transparência decorativa. Cards internos usam preenchimento sutil; não há blur em cada linha. O toolbar sticky do Núcleo tem blur local de 10 px para evitar texto de conteúdo aparecendo por trás dele.

Textos de ações herdados também usam tokens seguros. Testes de navegador verificam os valores CSS efetivos dos rótulos internos de Projects/Rooms/Agents, nos dois temas e nos limites do slider, incluindo composição do card sobre o painel. Isso não é certificação WCAG de todo pixel/estado: tags secundárias e em movimento recebem fade de divulgação contextual e recuperam leitura ao foco/hover.

Primitives em `src/foundation/glass.tsx`: GlassPanel, GlassSidebar, GlassDock, GlassPopover, GlassCard, GlassToast, GlassTooltip e GlassModal. Overrides em `glass.css` integram as superfícies anteriores sem modificar o CSS protegido do Núcleo. Não foi baixada fonte nem instalada dependência.

## Núcleo e estado

`NucleusSurface` compõe o componente protegido `Nucleus`, sem copiar seu engine ou criar um estado operacional paralelo. O destino Núcleo entra na Room 0 pelo fluxo existente; o link de Permission/Execution abre uma seção uma vez por solicitação de navegação. Eventos posteriores não retomam o scroll; sair da Room consome o alvo antigo.

Os estados de apresentação derivam do CommandEngine: IDLE, PLANNING, PLAN_READY, EXECUTING, WAITING_APPROVAL, BLOCKED, SUCCESS e ERROR. ERROR não adiciona um décimo estado de Presence. A rail inferior resume os mesmos Agents, requests e tokens fictícios. Não foram inventadas transições UNDERSTANDING, tarefas, missões, grants por Mission ou respostas de providers.

Emergency Pause tem confirmação antes de chamar o método aprovado. Cancelar/Escape preserva a execução; confirmar chama o mesmo engine. A confirmação retém foco/Tab/Shift+Tab, bloqueia Ctrl/Cmd+K por trás dela e devolve foco ao gatilho. Aprovar uma Permission durante pausa continua sem executar; a retomada permanece explícita.

Fluxo demonstrado: intenção → preview inerte → aprovação → execução local → ASK suspende → decisão → eventos/output → confirmação de conclusão/artifact. A demonstração existente em Projects entrega um pedido em background; fechar o aviso não apaga o pedido, que continua nas notificações e Inbox. ALLOW/ASK/DENY, budget e connections permanecem no Core aprovado. Nenhuma integração externa foi ativada.

## Tags e mundo

`TagMotion` observa posição, quaternion e FOV, com 240 ms de estabilidade. A projeção altera atributos/transformações DOM sem setState React por frame nem escrita no Core. Panorama mostra nomes compactos; Focus destaca a seleção e reduz as secundárias; Room mostra Agents pertinentes. Fora da viewport, atrás da câmera ou além do alcance, tags ficam não interativas (`inert`). Movimento faz fade, com recuperação para foco de teclado. Reduced motion remove transições CSS; a interação espacial aprovada permanece.

O fluxo continua **Core state → Event → Presence/World Manager → UI/3D**. Geometria, câmera final, iluminação, materiais, GLBs, textures, Blender e artwork do Final Art Pass não foram editados. Ampliar o Canvas muda o enquadramento em pixels/aspect ratio e a área renderizada; parâmetros de câmera não foram redesenhados. Em Campus permanece a representação canônica correspondente.

## Arquivos e proteção

Novos módulos estão em `src/foundation/`. Integração em `src/App.tsx` e projeção de tags em `src/world/World.tsx`. Em `src/rooms/RoomExperience.tsx`, apenas a apresentação de um erro global foi deduplicada na Room 0: o Núcleo já o exibe; erros locais continuam disponíveis.

Os 14 arquivos protegidos mantêm hashes iguais. Os sete arquivos públicos de arte (cinco GLBs, mapa terrestre e manifest) também são idênticos ao baseline. Evidência em `review/frontend-foundation/final-hashes.json`; validação de dimensões, PBR, hierarquia, idle e batching em `assets-qa.json`. Fontes Blender e geradores de arte não foram editados nesta etapa.

## Limites e revisão

Nenhum novo controller, fluxo operacional, entidade, Room, personagem, mock, missão ou task. Sem chamada de provider, serviço externo, backend ou repositório Git inicializado. A execução operacional continua simulada; recarregar a página segue o comportamento de sessão da base.

A revisão independente somente leitura encontrou três problemas de integração: scroll repetido após eventos; busca roubando foco da confirmação de pausa; texto herdado azul com contraste baixo em LIGHT. Os três foram reproduzidos antes do patch (`review-red.json`) e passaram depois (`review-qa.json`). A busca herdada ainda não tem focus trap/retorno próprio; esse item menor foi registrado como anterior ao escopo, sem adicionar um novo fluxo de palette.

Resultados, métricas, limitações e caminhos de screenshots estão em `QA_FRONTEND_FOUNDATION.md`. Galeria: `review/frontend-foundation/comparison.html`. A entrega apresenta evidência funcional e visual; não declara aprovação estética do usuário.
