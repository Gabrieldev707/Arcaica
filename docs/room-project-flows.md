# Fluxos reais no contexto das salas

Entrega de 03/11/2026: contexto de projeto das salas e acompanhamento de capacidades reais, usando o runtime/SQLite existentes.

## Contexto e isolamento

`projectsOfRoom` reúne vínculos persistidos em `Project.roomIds` e os vínculos legados `Room.projectId`. Salas e projetos arquivados são excluídos. Um projeto associado é resolvido automaticamente; vários exigem seleção explícita, preservada na navegação da sessão. Uma seleção explícita inválida não escolhe outro projeto arbitrariamente. Se a seleção some, o seletor continua disponível para recuperação.

`roomContext` expõe `projectId` e `projectIds`, filtrando agentes físicos, missões, tarefas, execuções, permissões, resultados e presença pelo projeto selecionado. Permissões com projeto explícito estrangeiro são excluídas; sem projeto, só entram por uma execução já correlacionada. Não há igualdade entre dois valores ausentes para conceder contexto.

No perfil SQLite, a aba Fluxos mostra os relacionamentos de entrada e saída do projeto. Uma chamada tem o mesmo identificador, estado e resultado nas duas pontas. Os controles de simulação local não aparecem como operação real na sala nativa.

## Caminho de uma chamada

`Sala / Fluxos → CapabilityMapPanel → arcadiaApi.tools.run(capability.call) → ToolRuntime → pedido persistido → aprovação pelo usuário → CapabilityService → MCP local → resultado SQLite → ambas as salas`.

As decisões de ligação e de chamada usam os IPCs e a autorização já existentes. O formulário restringe o agente ao projeto solicitante, exige runtime READY e entrada JSON objeto. A ativação do agente é uma ação explícita. O runtime atualmente resolve uma capacidade por fornecedor aprovado; por isso o formulário exige exatamente um fornecedor aprovado, em vez de selecionar um implicitamente. A autorização final continua no backend e a tela de aprovação mostra o destino efetivo e a entrada.

Atualizações por evento são serializadas e agrupadas, com polling visível de recuperação a cada quatro segundos. Desmontagem descarta atualizações da tela antiga. Erros de ação permanecem visíveis até nova ação; recarregar dados não os apaga. Histórico recente segue o limite existente de 40 chamadas globais do serviço, sem nova paginação nesta entrega.

## Exemplos

`examples/room-flow-demo` contém Pesquisa Aurora (LAB) e Oficina Farol (WORKSHOP). O fornecedor Python é MCP stdio UTF-8 com três ferramentas: análise numérica, falha controlada e espera limitada. Sem rede, credenciais ou dependências Python adicionais. O contrato não é execução automática.

## Verificar

```powershell
node scripts/room-project-context-tests.mjs
node scripts/room-flow-tests.mjs
npm test
# Iniciar frontend instrumentado em outro terminal:
npm run dev -- --mode benchmark
# Host arcadia-audit-qa já compilado, portas 1420 e 9366 disponíveis:
python scripts/run-room-flows-qa.py
```

O runner nativo usa o servidor local já iniciado, cria cópias temporárias dos dois projetos, banco e WebView exclusivos, percorre os dez gateways e reabre o mesmo perfil isolado. O processo de janela pertence ao runner e é fechado ao terminar. Evidências ficam em `review/room-flows/<sessão>/native.json` e capturas. Nenhum banco de QA deve substituir dados pessoais.

Gateways: associação; multiplicidade e recuperação da seleção; ligação sem execução; recusa; resultado exato nas duas pontas; falha controlada; contrato alterado; revogação durante execução; isolamento e oito trocas de sala/mundo; persistência no reinício sem execução automática.

As regressões puras de contexto usam o mapper nativo real. Os testes Rust existentes de capacidades e correio cobrem políticas, contratos, pausas, cancelamento e mensagens que não executam ferramentas.

## Limites

Esta entrega não implementa expansão espacial para novas salas do mesmo tipo, orquestração completa de missões reais no Núcleo, paginação ilimitada do histórico, caminhadas entre salas nem configuração de contas Google/IA. O estado real é apresentado no painel de capacidades, separado das demonstrações do Núcleo. Não homologa FPS, instalador ou CI remota.
