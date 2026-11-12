# Agente de QA de fluxos do Arcádia

A sessão é reproduzível por `node scripts/qa-flow-matrix.mjs`. O manifesto `scripts/qa-flow-matrix.json` define 11 vertentes locais e o critério de passagem de cada uma. Cada alvo Rust pertence a uma única vertente; o runner recusa duplicatas e novos alvos sem classificação. Falhar uma vertente não interrompe as demais. Uma execução sem testes, com timeout ou com saída incompleta não passa.

## Executar

```powershell
npm run qa:flows
npm run qa:flows -- --system --native --live-public
node scripts/qa-flow-matrix.mjs --list
node scripts/qa-flow-matrix.mjs
node scripts/qa-flow-matrix.mjs --system --native --live-public
node scripts/qa-flow-matrix.mjs --out=C:/caminho/absoluto/evidencias
```

Requisitos locais: Node, Rust/MSVC, Python e dependências instaladas. `--system` executa separadamente os cinco testes que usam Credential Manager, junction/hardlink e ACL. Esses testes são excluídos das vertentes comuns para evitar repetição.

`--native` usa o ciclo de QA isolado existente: compile primeiro a interface normal e o host `arcadia-audit-qa` com `src-tauri/qa-audit.conf.json`, seguindo README. Exige portas 1420 e 9366 livres. O runner existente cria diretório/banco/WebView/fixtures próprios e fecha somente o processo que iniciou. Não usa o perfil diário.

`--live-public` faz leituras públicas do GitHub e testa rejeição de token Google sintético inválido. Não cria conteúdo remoto, não usa credenciais pessoais e não comprova login Google/IA.

## Evidência e interpretação

Cada sessão grava `review/flow-matrix/<timestamp>/results.json`, `report.md` e um log por gateway. `--out` escolhe outro diretório. Results contém comandos, duração, códigos de saída e contagens. O status principal descreve os gateways executados; `coverageComplete` permanece falso quando existem SKIP ou BLOCKED. Contas reais sempre têm gateway BLOCKED até validação interativa autorizada separadamente.

As onze vertentes são Projects/pastas; permissões; comandos; saúde/concorrência; SQLite/recuperação; índice/busca/memória; Agents/habilidades; roteamento/modelo/tools; MCP/transporte; conectores/OAuth; interface. Aqui gateway significa critério de passagem por fluxo. O runtime atual possui adaptador OpenAI; esta matriz não declara dez provedores.

Testes Rust e suítes JS têm totais separados. Unidades de runtime ficam na vertente MCP/transporte; isso também cobre outros limites internos. Testes de desempenho ignorados ficam registrados como ignorados, sem virar PASS. QA nativo não é contado como teste unitário adicional. FPS, instalador e CI remota exigem sessões próprias.

Para manter a matriz, registre um novo alvo Rust no manifesto e atualize seu critério. Verifique a integridade do runner com `node scripts/qa-flow-matrix-tests.mjs` e rode novamente a matriz após corrigir falhas. Dados de contas e tokens não devem aparecer nas evidências.
