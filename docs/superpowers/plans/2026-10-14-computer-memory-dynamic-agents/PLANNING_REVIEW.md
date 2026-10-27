# Revisão da elaboração do plano

Data local: 2026-10-14. Entrega somente de documentos. Nenhuma task de implementação executada, teste de produto repetido, provider chamado, instalação iniciada ou scan amplo do computador realizado.

## Cobertura conferida

| Pedido | Desenho/plano |
|---|---|
| Memória do computador e projetos antigos | Spec4, A1–A4 |
| Navegar arquivos durante conversa | A3, B2 |
| Histórico versus arquivo atual | Spec4.3, A3/A4 |
| Memória independente de modelo | Spec5, B1/B2 |
| Haiku/Luna/Qwen/DeepSeek ainda em escolha | B1; credencial e budget antes de live |
| Ações no computador sem Nodus | Spec6, B3 |
| Abrir app versus iniciar Agent | B3, C2 |
| Equipe dinâmica e três robôs reais | Spec7, C1–C3 |
| Uso de CLIs/plano e origem | B1, C1/C2 |
| Nodus MCP com desacoplamento | Spec7, C1 |
| Support Bots com propósito | Spec8, B4 |
| Notificações por execução | C2, D2 |
| Efeito brilho/fumaça | C3, com revisão visual ainda necessária |
| Pesquisa avançada | Spec9, D1 |
| Indexador “aranha” não identificado | A2, sem dependência adotada |
| pgvector não presumido | Baseline consultado; A3 |
| Permissões, secrets, cancel, recovery | A1/B1/B2/B3/C1/C2/D2 |
| Restart, espaço/CPU/RAM, preservação | Todos os gates, D2 |

## Revisão de consistência

- Schema Arcádia observado até0014, Nodus migrations.ts até0010_ev12_bundle_references. Números novos são propostas, revalidáveis no início da execução.
- Toda migration proposta referencia somente tabelas de versões anteriores ou da mesma versão em ordem definida. SQL final deve materializar exatamente esses contratos; divergência requer decisão antes de aplicar.
- Companion tem sujeito/thread próprios, sem Agent fictício. Worker confirmado possui identidade operacional real e vínculo único. Support Bots não viram trabalhadores por aparência.
- Backend é autoridade. RUN_STARTED do Nodus atual não prova DISPATCHED; o plano exige receipt do adapter para materializar worker.
- Estado do job e saúde da observação separados. Lost ACK e crash após efeito externo exigem reconciliação, não retry cego.
- Pergunta conceitual sem match textual não é vendida como embedding pronto. Primeira entrega combina índice textual, decisões/resumos e exploração guiada; FTS/semântica têm gate de medição e revisão tecnológica.
- Source local indexada não concede exportação para API. Agent DENY permanece terminal.
- Duração/estilo de materialização, fontes pessoais e provider/budget continuam decisões explícitas; o plano não as inventa.
- Migrations/checksums antigos, evidências e dados não foram editados. Não houve alteração no checkout Nodus por esta elaboração.

## Preservação da sessão de planejamento

Todas as mutations feitas por esta elaboração foram `apply_patch` em `docs/superpowers/`.

Foi capturado um fingerprint agregado de978 arquivos de source/config (src, src-tauri/src, migrations, tests, scripts e manifests), sem ler banco pessoal/secrets:

- Inicial: `798C3B9D86BA49555AB8DF5D28AB5894286D2BB67EE6F522A82D6E0A30D7FC71`.
- Conferência posterior: `59CCC7B4A657D08D841159CA98C1A23B9BFB95FABCE9C44D4B8CA26C852A22ED`.

Os fingerprints diferiram durante o planejamento. Foram observadas edições recentes fora destes documentos em World/campus/layout/câmera e testes visuais. Sua autoria não foi atribuída; nenhuma foi revertida ou incorporada a uma alegação de preservação hash idêntico. Revalidar o baseline no início da implementação, preservando trabalho concorrente. Não declarar checkout inteiro inalterado por esta entrega de documentos.

**Status:** DOCUMENTS_ONLY; PLAN_READY_FOR_GABRIEL_REVIEW; IMPLEMENTATION_NOT_STARTED_FOR_THIS_SCOPE.

Checagem automatizada dos documentos: sete arquivos, treze task IDs A1–D2, links locais resolvidos, fences fechadas e nenhum marcador TODO/TBD/FIXME; PASS_DOCUMENT_CHECKS. Essa checagem não é teste do produto, migration apply ou qualificação live. O plano principal foi enviado ao painel Codex; o retorno da UI foi queued, sem confirmação de exibição imediata.
