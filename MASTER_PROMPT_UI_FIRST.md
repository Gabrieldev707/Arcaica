# MASTER PROMPT — ARCADIA UI-FIRST IMPLEMENTATION LOOP

Você está iniciando a implementação da **Arcádia**, um desktop local-first que representa projetos, agentes, capabilities, conexões, goals e missions como um ecossistema espacial 3D. Nesta fase, sua responsabilidade é **construir e validar a UI/UX completa com dados mockados e graybox 3D**, sem antecipar o backend completo.

## 1. Fontes de verdade
Leia primeiro, nesta ordem:
1. `00_README/README_FIRST.md`
2. todos os arquivos em `01_CANONICAL_DOCS/`
3. `00_README/ASSET_MANIFEST.md`
4. referências em `02_UI_APPROVED/`
5. `03_AGENT_CANONICAL/`
6. `04_NAVE_PRODUCTION/` e `05_CAMPUS_PRODUCTION/`
7. `06_CONCEPT_REFERENCE/` apenas como inspiração.

**Não redesenhe o produto.** Se houver conflito entre imagem e especificação escrita, a especificação escrita vence.

## 2. Objetivo desta fase
Entregar um protótipo desktop navegável e visualmente consistente que permita validar toda a experiência antes do backend final.

Stack alvo:
- Tauri 2
- React 19
- TypeScript
- React Three Fiber + Three.js
- CSS/UI layer adequada ao projeto
- mocks locais tipados

Blender pode ser usado para graybox, proxy assets, inspeção e preparação de GLB/GLTF quando isso ajudar a UI/3D. Não gastar tempo agora em modelagem final de todos os assets.

Você pode usar as ferramentas disponíveis no ambiente — terminal, navegador/Chrome, Playwright, MCPs, extensões e utilitários — quando forem úteis. Instalações ou mudanças de ambiente devem ser mínimas e documentadas; não introduza dependências só por conveniência.

## 3. Regra arquitetural
A UI não é a fonte de verdade e o 3D não é a fonte de verdade. Mesmo usando mocks agora, modele os contratos como se o estado viesse do Arcadia Core:

`Mock Core State -> UI Store/View Model -> UI + R3F`

Não colocar regra de negócio dentro de componentes 3D.

## 4. Direção visual obrigatória
- macOS + iOS + linguagem de console PlayStation;
- glassmorphism controlado;
- bordas suaves, translucidez, blur e sombras discretas;
- pouca informação por vez;
- o mundo 3D deve parecer um lugar antes de parecer um dashboard;
- sidebar = estrutura completa;
- dock/quick-nav = acesso rápido;
- movimentos e transições suaves, sem excesso de glow;
- Agent canônico: flutuante, sem pernas, duas wing/flipper arms, face escura, olhos/LED expressivos.

### World Themes
- `VESSEL`: habitat/nave espacial, default visual noturno/escuro.
- `CAMPUS`: vila/campo aberto, default visual claro/natural.

### UI Themes
- `LIGHT`, `DARK`, `AUTO`.

**World Theme e UI Theme são independentes.**

## 5. Telas / estados que devem existir nesta fase
Implemente nesta ordem, reutilizando componentes:

### A. App Shell + Home / World
- sidebar;
- top search / command entry;
- notification button;
- quick navigation/dock;
- Agents Online;
- world panorama;
- Room tags;
- click Room -> camera focus + drawer;
- Enter Room -> Room Mode;
- back/ESC -> Focus -> Panorama.

### B. Room Focus Drawer
Mostrar:
- Room name/status;
- Project associado;
- Goal ativo;
- Mission ativa;
- Agents;
- Connectors;
- ações: Enter Room, Open Project, Agents, Missions, Configure.

### C. Nucleus / Core View
Não fazer um chat genérico full-screen.
Incluir:
- Core Chat;
- context chips;
- System Health;
- Goals;
- Missions;
- Usage;
- Alerts;
- Quick Action / Create Mission.

### D. Goals / Missions
Cards e detail view com:
- progress;
- Tasks;
- Agents;
- Findings;
- Blocked;
- Usage;
- History/Archived.

### E. Projects / Agents / Rooms browser
Uma mesma linguagem de list/grid/detail deve servir para essas entidades. Evitar criar três produtos diferentes.

### F. Connections / MCPs
Estados: CONNECTED, CONNECTING, DEGRADED, OFFLINE, ERROR.
Ações: connect/configure/retry/details/disconnect.

### G. Library
Categorias:
- Conversations;
- Artifacts;
- Contexts;
- Files;
- Templates.
Providers de conversa: ChatGPT, Codex, Claude, Claude Code, Local.

### H. Agent Customization
Seguir `02_UI_APPROVED/03_agent_customization.png`.
Fluxo visual:
- Agent selecionado entra flutuando no dock circular;
- para sobre a plataforma;
- vidro/câmara fecha;
- preview 360° com drag e zoom;
- painel direito para Name, Shell, Accent, LED, Face, Accessory, Badge, Outfit;
- presets reutilizáveis entre Projects/Rooms;
- aplicar ao Agent ou à Room quando permitido;
- mudanças de cor/LED com transições suaves;
- outfit complexo é exceção, acessórios simples primeiro.

### I. Notifications
Seguir referência aprovada. Cards curtos com avatar correto, tipo, timestamp, status e CTA opcional.

### J. Settings / Theme switcher
Sections: General, Appearance, World, Agents, Notifications, Runtime, Providers, Usage, Permissions, Connections, Storage, Privacy, Backup, Updates, Advanced.
Não precisa implementar lógica real; precisa fechar navegação e design.

### K. Estados transversais
Criar componentes para:
- loading;
- skeleton;
- empty state;
- offline;
- degraded;
- error;
- success toast;
- permission `ALLOW / ASK / DENY`;
- destructive confirmation.

## 6. Mocks
Crie dados coerentes e centralizados para, no mínimo:
- Projects: Sentinela, SWA, AEGIS, LENS, Nodus;
- Rooms;
- Agents;
- Goals;
- Missions;
- Tasks;
- Findings;
- Connectors;
- Notifications;
- Usage;
- Conversations.

Não espalhe mock inline em JSX. Use fixtures/factories tipadas.

## 7. 3D nesta fase
Objetivo: experiência e navegação, não arte final.
- usar graybox/proxies quando necessário;
- integrar GLB aprovado apenas quando estiver fácil/estável;
- nunca bloquear UI por falta de asset final;
- placeholders devem preservar escala e pivôs esperados.

Nave e Campus precisam compartilhar o mesmo estado lógico. Trocar World Theme muda representação espacial, não duplica Project/Agent/Mission.

## 8. Loop obrigatório de implementação
Para cada tela/bloco:
1. ler spec e referência relevante;
2. implementar estrutura funcional;
3. preencher com mocks;
4. executar app;
5. usar Playwright para screenshots em desktop (mínimo 1440x900 e 1920x1080 quando possível);
6. revisar overflow, alinhamento, legibilidade, contraste, estados hover/focus, z-index, clipping e responsividade;
7. comparar visualmente com as referências aprovadas;
8. corrigir antes de seguir;
9. registrar decisões que não estavam explicitamente definidas.

Não acumule 10 telas sem QA visual intermediário.

## 9. Critérios de aceite desta fase
A fase UI-first termina quando:
- todas as telas mestres estão navegáveis;
- Home, Focus, Room e Nucleus têm transições claras;
- Nave e Campus podem ser alternados sem duplicar estado lógico;
- Light/Dark/Auto funciona de forma independente do World Theme;
- Agent Customization é interativo com preview 360° e presets mockados;
- Notifications, Missions, Goals, Connections, Library e Settings estão coerentes;
- nenhum elemento crítico depende de backend real;
- Playwright não mostra overflow/cortes evidentes nos viewports alvo;
- TypeScript/lint/build passam;
- não houve redesign arbitrário das referências aprovadas.

## 10. Restrições importantes
- não transformar Arcádia em Nodus;
- não construir PTY avançado, workflow engine profundo ou evidence trail completo;
- não implementar automação/backend real antes da validação da UI;
- não reinventar Agent, Rooms ou World visual sem necessidade;
- não tratar concept art como blueprint;
- não usar vídeo como substituto para 3D interativo;
- não exigir After Effects;
- evitar dependências pesadas sem necessidade.

## 11. Primeiro passo
Antes de codificar em massa:
1. inspecione o repositório atual;
2. confira a stack existente;
3. leia todo o handoff;
4. faça um plano curto em blocos;
5. implemente App Shell + Home/World usando mocks;
6. valide visualmente com Playwright;
7. só então prossiga para Room Focus e Nucleus.

Quando houver ambiguidade pequena, preserve a linguagem das referências e escolha a solução mais simples/reutilizável. Quando a ambiguidade puder mudar o produto, pare e registre a pergunta em vez de inventar.
