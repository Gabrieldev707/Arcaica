# Arcádia — QA do Bloco 02

Validação local em 2026-10-03. Escopo: UI e controller simulado do Núcleo, com regressão do Bloco 01. Esta evidência não qualifica runtime/LLM/conector real nem execução desktop nativa.

## Resultados

| Verificação | Resultado | Evidência |
|---|---|---|
| TypeScript + build Vite | PASS | `npm run build` |
| ESLint | PASS | `npm run lint` |
| Controller / contratos simulados | 16 testes PASS, 0 falhas | `npm run test:nucleus`, `review/block-02/engine-tests.txt` |
| UI do Núcleo no navegador | 14 verificações funcionais + 15 capturas, PASS | `review/block-02/ui-qa-results.json` |
| Erros de navegador no Núcleo | 0 | `errors: []` no resultado |
| Requests externos observados no cenário Núcleo | 0 | `externalRequests: []` no resultado |
| Regressão do Bloco 01 | 14 verificações + 13 capturas, PASS; 0 erros | `npm run qa`, `review/qa-results.json` |
| Preservação de arquivos protegidos | 6/6 SHA-256 idênticos | `review/block-02/preservation.json` |

O build mantém o aviso de bundle acima de 500 kB por incluir o mundo Three/R3F. O aviso não impediu o build; otimização de carregamento não foi incluída neste bloco para evitar alterações no mundo aprovado.

## QA funcional

O navegador verifica: entrada no Núcleo, preview sem execução/consumo, ASK antes de gravação, aprovação e avanço até revisão, conclusão explícita/histórico, chegada do pedido enquanto Projetos permanece aberto, CTA para a Permission Inbox, pausa global, aprovação sem execução durante pausa, retomada explícita, filtro de outputs, pausa acessível durante rolagem, seis destinos futuros não configurados, bloqueio por orçamento, bloqueio por conexão offline e negação preservada. Todas as capturas verificam ausência de overflow da janela; painéis têm rolagem interna.

Os testes do controller incluem também: início duplicado, permissão externa independente, hard DENY destrutivo, grant uma vez versus grant por escopo/projeto, cancelamento/expiração sem replay e artifacts parciais, resposta tardia após pausa, recusa de pausa, pausa manual sem recibo seguida de emergência, recuperação de conexão sem retomada automática, redução de orçamento durante ação, pedido em segundo plano sem navegação de retorno, ações rápidas sem missões, rejeição de adapter não configurado, entrega durante emergência, cancelamento sem recibo e resposta vinculada à execução errada. Há asserts para correlação dos eventos com Permission Request e emissão única de MISSION_STARTED.

## Capturas e revisão visual

Capturas em `review/block-02/screenshots/`, com Chrome headless usando WebGL/software GPU:

| Arquivo | Estado |
|---|---|
| `nucleus-idle-dark-1440.png` | Entrada / compositor / snapshot ativo |
| `plan-preview-1440.png` | Plano inerte com ALLOW/ASK e revisão |
| `permission-inbox-1440.png` | Permissão local pendente |
| `permission-inbox-1920.png` | Permissão pendente no desktop amplo |
| `runtime-result-1920.png` | Resultado aguarda conclusão explícita |
| `completed-history-1920.png` | Missão concluída no histórico |
| `permission-on-projects-1920.png` | Permission Request chega em Projetos |
| `emergency-pause-1920.png` | Pausa confirmada, grant sem execução |
| `runtime-output-1920.png` | Output simulado filtrado e controle de pausa |
| `connections-contracts-1920.png` | Destinos futuros não configurados |
| `nucleus-light-1440.png` | Tema claro independente do mundo |
| `budget-blocked-1440.png` | Preflight impede iniciar sem saldo |
| `runtime-offline-1440.png` | Preflight impede iniciar offline |
| `permission-denied-1440.png` | Negativa mantém execução bloqueada |
| `nucleus-1000.png` | Layout compacto desktop |

Viewports: 1440×900, 1920×1080 e 1000×800. Revisão visual inspecionou compositor/plano, permissões, emergência, outputs, conexões, temas claro/escuro e aviso em Projetos. O cabeçalho permanece acessível durante a rolagem; o compositor se recolhe após preparar para favorecer a revisão.

## Preservação e limites

Baseline de SHA-256 e cópias das capturas anteriores em `review/block-02/block-01-baseline-hashes.json` e `block-01-baseline-screenshots/`. Os arquivos preservados são `src/world/World.tsx`, `src/styles.css`, `src/core/fixtures.ts`, `docs/UI_FIRST_BLOCK_01.md`, `docs/QA_BLOCK_01.md` e `scripts/visual-qa.mjs`. A regressão original permaneceu com o script idêntico. Não se afirma comparação pixel a pixel: o mundo contém animação e período do dia derivado do relógio.

Os contratos futuros não significam integrações prontas para produção. Intent é determinístico; consumo é fictício; dados operacionais e grants ficam em memória e reiniciam ao recarregar. Nenhuma credencial, chamada de provider, envio GitHub ou ação de VS Code/Browser externo foi utilizada. O teste de chegada é uma solicitação local deliberadamente agendada pelo botão de demonstração.

Tauri não foi compilado nem executado nativamente; a indisponibilidade de Cargo registrada no Bloco 01 permanece uma limitação da evidência nativa. Persistência operacional/SQLite, processos reais, protocolos dos providers e assets finais continuam fora do bloco.
