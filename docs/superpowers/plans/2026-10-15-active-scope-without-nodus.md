# Arcádia — recorte atual sem Nodus/MCP

Data: 2026-10-15. Checkpoint de escopo definido por Gabriel. Este documento prevalece sobre a ordem de execução do plano geral de2026-10-14 nas partes abaixo.

## Decisão

Gabriel desenvolverá o MCP do Nodus separadamente e retomará a integração depois. “Node” nesta conversa significa Nodus; não é congelamento do runtime Node.js usado nas ferramentas de desenvolvimento.

**NODUS / MCP / CLI BRIDGE: FROZEN_IN_THIS_PASS.** Não editar C:/Dev/Nodus, criar cliente/servidor/stdio host, conectar CLIs, iniciar sessões externas, implementar dispatch externo ou criar robôs para execuções externas ainda não confirmáveis. A existência futura do MCP não autoriza integração automática; Gabriel retorna com o contrato para um próximo bloco.

O pedido atual solicita apresentar o recorte do próximo trabalho. Esta atualização muda documentos; não iniciou código, migrations, indexação pessoal, processos de usuário ou chamadas de modelo.

## Próximo bloco concreto: memória local navegável

Implementar A1→A4 do [plano de memória](2026-10-14-computer-memory-dynamic-agents/01-memory.md):

1. **Fontes e acesso:** selecionar pastas do computador, vinculá-las aos Projects e definir leitura/indexação/exportação. Cobertura do computador cresce por fontes visíveis; não scan oculto de todo C:.
2. **Indexação:** texto/código/documentação, exclusões, hashes/revisões, quotas, pause/cancel e retomada. Sem IA por arquivo e sem PostgreSQL/Docker por padrão.
3. **Busca e navegação:** encontrar conteúdo, abrir trechos da fonte atual, mostrar referências/estado antigo e respeitar revogação. Reutilizar Global Search e Action Registry.
4. **Memória pessoal:** preferências, decisões e resumos com confirmação, correção, proveniência e esquecimento; preservar a memória Project/Agent existente.

Entrega demonstrável: Project QA registrado com fonte, decisão antiga recuperável, arquivo atual consultável sem anexo, edição/reindex detectados, fonte revogada bloqueada e tudo preservado após restart. Nodus e provider não são requisitos desse bloco.

## Ordem seguinte, somente capacidades próprias da Arcádia

| Ordem | Trabalho | Gate |
|---|---|---|
| 2 | B1: router neutro e configuração segura de um modelo | Escolha de provider/modelo e budget antes de live; sem autoativação OpenAI |
| 3 | B2: conversa global do Companion com memória/tools próprias | Sem criar Agent fictício para Companion; exportação escopada |
| 4 | Agents nativos: conectar conversas/execuções próprias às projeções existentes | Contagem por IDs/estado backend; nenhum worker externo inventado |
| 5 | B3: abrir apps e ações locais gerenciadas | App aberto não significa Agent ativo; manifest/escopo/approval para efeitos |
| 6 | B4: Git Bot, Maintenance e Drone com observações/capacidades reais | Sem conclusões de reparo/Git simuladas; sem inferência contínua obrigatória |
| 7 | D1: pesquisa própria com fontes e orçamento | Busca/provider escolhidos; sem dependência Nodus |
| 8 | D2: QA do recorte sem Nodus | Memória, conversa, Agents próprios, ações, bots e restart; gates live separados |

Não começar providers múltiplos, Jev, Hermes, terminal irrestrito, instalações pessoais ou novos efeitos visuais por inferência deste checkpoint. Para terminal/instalação, usar apenas operações manifestadas e escopo aprovado no bloco de desktop; nada é executado ao revisar este texto.

## Agents e robôs neste recorte

Agents próprios já possuem identidade persistente e embodiment; reutilizar essas estruturas. A execução nativa informa seu estado ao renderer. Contar separadamente cadastrados, ativos e visíveis; robôs decorativos e Support Bots não inflacionam Agents operacionais. Sem modelo configurado, mostrar estado indisponível/ocioso coerente, sem simular conversa ou trabalho.

Equipe dinâmica externa e três robôs representando três CLIs continuam na visão geral, congelados com C1/C2. C3 aplicado a chegada de worker externo e brilho/fumaça também aguarda o vínculo real e a revisão visual. Não criar migration/work table externa vazia apenas para simular preparo.

## Schema e sequência

Propostas A/B permanecem0015_access_subjects até0020_desktop_actions, sujeitas à revalidação do baseline antes de criar. A migration de work_sessions não será criada neste recorte. Pesquisa usa a próxima versão livre: no baseline atual, **0021_research.sql**, substituindo o número0022 da proposta inicial. Números futuros do bloco Nodus serão redefinidos quando ele for retomado. Não criar buraco de versão ou placeholder de migration.

Migrations antigas/checksums continuam intactos. O checkout teve alterações concorrentes durante o planejamento anterior; revalidar source/status/hashes antes de código, preservando esse trabalho. Não inicializar Git nem apagar dados/cache/evidências.

## QA e status

- Rodar migrations por prefixo, reopen/FK/checksum/failure rollback e testes de permissões/revogação/escopo.
- QA Tauri isolada e persistência/restart; medir disco/CPU/RAM e busca P50/P95.
- Nenhum vídeo por padrão. Testes, logs/JSON sanitizados, Markdown/hashes e métricas.
- Nenhum teste de integração externa entra como requisito para aceitar memória local ou capacidades nativas.
- Sem declarar live de modelo/pesquisa antes de uso autorizado/verificado.

```text
ACTIVE_SCOPE: MEMORY_AND_NATIVE_ARCADIA_CAPABILITIES
NEXT_IMPLEMENTATION_BLOCK: A1_TO_A4_MEMORY
NODUS_MCP_AND_EXTERNAL_WORKERS: FROZEN_IN_THIS_PASS
MODEL: PENDING_SELECTION
IMPLEMENTATION_STARTED_BY_THIS_CHECKPOINT: NO
```
