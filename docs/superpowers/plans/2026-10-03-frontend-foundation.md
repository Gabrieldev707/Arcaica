# Front-end Foundation — plano de implementação aprovado por escopo

**Objetivo:** reconstruir a apresentação de vidro e iniciar o Núcleo integrado ao Centro de Comando usando o estado aprovado.
**Arquitetura:** apresentação e preferências separadas do Core protegido. O Núcleo existente é composto em uma superfície lateral; seus handlers e contratos não mudam. Tags observam câmera e contexto, nunca alteram execução.
**Spec:** ../specs/2026-10-03-frontend-foundation-design.md, especialmente Ajustes obrigatórios aprovados.
**Stack:** React 19 / TypeScript / CSS / Lucide / R3F existentes. Sem novas dependências.

## Restrições
- 14 arquivos protegidos e assets/Blender/artwork/câmera final preservados.
- Nenhum novo mock operacional, workflow, controller, provider ou entidade.
- Preferências de vidro/sidebar em chave própria; não alterar schema protegido de Settings.
- Navegação existente, política ASK/DENY, execução em background e histórico preservados.

## Tarefas e verificações
- [x] 1. Baseline visual/performance e hashes sem sobrescrever evidência anterior.
- [x] 2. Testar limites de opacity/contraste e os três estados de navegação antes da implementação. Criar `src/foundation/preferences.ts` (validação pura e contraste), `presentation.ts` (store local apenas de UI) e script Node de testes com transpile TS já instalado.
- [x] 3. Criar primitives/tokens reutilizáveis de vidro, incorporar Sidebar/Dock/HUD/Settings no App e centralizar overrides de apresentação em CSS. Sidebar: Expanded com rótulos, Compact com tooltips, Hidden com acesso de reabertura. Persistência/reload e teclado testados em browser.
- [x] 4. Compor Núcleo protegido em uma superfície lateral, confirmar Emergency Pause por popup antes de encaminhar o clique, expor seus estados existentes. Abrir Núcleo na sala aprovada; não inventar workflow de cinco tarefas. Preservar selectors/handlers e todas as ações de simulação já existentes.
- [x] 5. Testar e implementar classificação de movimento com histerese e tags projetadas considerando viewport/distância/modo/seleção/foco. Sem rerender React por frame; câmera/3D somente leitura.
- [x] 6. QA real nas quatro resoluções, modos/sidebar/opacity/temas/Campus, intenção→plano→ASK→aprovação→execução→conclusão, pedido global existente, teclado/reduced motion e regressões 01–03. Inspecionar screenshots e corrigir composição/overflow.
- [x] 7. Medir performance após, verificar hashes, rodar build/lint/testes/asset QA e documentar resultados/limitações em docs/FRONTEND_FOUNDATION.md e docs/QA_FRONTEND_FOUNDATION.md. Galeria real em review/frontend-foundation.

## Pontos de revisão
Texto sobre piso branco e espaço escuro; preferência corrompida; navegação oculta com keyboard; clique/zoom enquanto tags desaparecem; aprovar durante pausa sem retomar; trabalho em background após fechamento de drawer; Room 0 em Campus sem receber arquitetura da Nave.

## Registro
Ruling: usar a UI e mocks protegidos atuais, sem facade operacional adicional — ajuste 3 explícito do usuário — limita esta etapa aos cenários existentes e evita dois sources of truth.
Ruling: prosseguir nesta sessão após autorização explícita do usuário, incorporando os ajustes antes do código — autorização mais recente prevalece sobre handoffs de aprovação redundantes de skills.

## Revisão final executada
Uma revisão independente somente leitura (autorizada pelo workflow de execução) encontrou três Important e nenhum Critical. Reproduzidos RED antes do patch, corrigidos num passe e validados GREEN: scroll por alvo estável/consumido; modal retém atalhos/foco; texto interno herda token seguro. Minor da busca herdada registrado, sem ampliar o escopo. Build/lint/33 testes, revisão browser e regressão 93 passaram após o patch; hashes 14+7 iguais. Métricas e limitações estão nos relatórios da entrega. Nenhuma nova etapa funcional iniciada.
