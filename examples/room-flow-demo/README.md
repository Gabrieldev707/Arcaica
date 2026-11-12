# Dois projetos para explorar fluxos entre salas

**Pesquisa Aurora** mora no Laboratório/Torre de Pesquisa e precisa de `demo.analysis`. **Oficina Farol** mora na Oficina/Forja e fornece essa capacidade por MCP local. O fornecedor usa somente a biblioteca padrão do Python, sem serviços externos.

1. Em Projetos → Projetos do PC, procure esta pasta e importe os dois projetos. Cada pasta tem seu contrato em `.arcadia/project.json`.
2. Associe/crie o agente do projeto usando a ação existente. Entre no Laboratório e abra a aba **Fluxos**. Se houver vários projetos associados, selecione Pesquisa Aurora.
3. Revise e aprove a ligação. Abra **Solicitar ferramenta**; ative o agente se estiver parado. Escolha `analisar_amostra` com entrada `{"valores":[2,4,6,8]}` e clique **Criar pedido**.
4. Revise a chamada e clique **Aprovar e chamar**. Resultado esperado: quantidade 4, soma 20, média 5. A mesma chamada e resultado aparecem na aba Fluxos da Oficina Farol.

`falha_controlada` devolve um erro de demonstração. `aguardar` recebe `{"segundos": 10}` para observar a execução e revogação. Aprovar a ligação apenas lista ferramentas; cada chamada precisa da própria aprovação. Mensagens entre agentes continuam distintas de execução.

Os exemplos não se registram nem executam automaticamente. Importar o mesmo caminho reutiliza o projeto existente. O histórico das chamadas fica no SQLite do perfil em uso. Não copie bancos de QA para o perfil pessoal.
