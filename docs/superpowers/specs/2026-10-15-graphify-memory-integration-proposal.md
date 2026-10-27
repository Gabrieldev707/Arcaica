# Córtex — significado, escala e Graphify

2026-10-15. Proposta para discussão; visual do Córtex aprovado, contratos abaixo ainda propostos. Nenhuma instalação, extração em massa, importação, chamada de modelo ou alteração nos projetos foi executada.

## O que cada elemento representa

| Elemento | Significado proposto |
|---|---|
| Região na visão geral | Project registrado; Pessoal é escopo separado |
| Grupo ao expandir Project | Área/comunidade do projeto; nome e origem visíveis |
| Ponto detalhado | Arquivo, símbolo/conceito, memória, decisão, nota ou identidade de Agent |
| Linha | Relação tipada: contém, importa, chama, depende, evidencia ou pertence; origem obrigatória |
| Brilho em produção | Consulta/atividade autorizada observada; não representa pensamento interno do modelo |

Ícones/formas e inspector distinguem tipos. Relações inferidas têm indicação própria e confiança/origem disponíveis. Identidade de Agent fica distinta de conteúdo de arquivo; pertencer ao Project não prova leitura ou execução. Sem arestas de similaridade inventadas pelo renderer.

## Projetos grandes

Panorama mostra Projects e grupos agregados. Entrar em um Project expande suas áreas; selecionar uma área mostra arquivos/conceitos e a vizinhança relevante. Busca salta diretamente ao resultado e preserva Voltar. Inspeção revela a fonte/revisão; leitura continua sujeita a grants/ASK.

Limites de payload/nós permanecem os propostos no documento principal. Nunca desenhar todos os arquivos de todos os Projects de uma vez. Agregados, contagens e labels são calculados após autorização; paginação/cursor e cobertura/truncamento explícitos. Mudança de zoom não precisa carregar o banco inteiro. Relações entre Projects exigem origem identificada; nomes iguais não bastam para unir entidades.

A forma do Córtex é linguagem visual. Pontos decorativos da prévia não são entidades reais. Produção precisa permitir distinguir geometria de apresentação de nós selecionáveis com significado; sem padding de entidades fictícias para preencher uma forma.

## Graphify como uma fonte do mapa

Consulta local em 2026-10-15: comando `graphify --version` respondeu **0.9.53**. `graphify-out/graph.json` não existe neste checkout da Arcádia. Não foi auditada a presença/qualidade dos grafos nos demais projetos.

Uma instalação compartilhada da ferramenta pode atender múltiplos projetos. Cada projeto mantém sua configuração de escopo/exclusões, grafo e estado de atualização. Reaproveitar grafos existentes antes de extrair novamente. Começar com um piloto, medir custo/tamanho/tempo, depois processar os demais em fila controlada.

Contrato proposto: **Graphify graph.json → importador backend validado → projeção normalizada do Project → Córtex / busca de contexto**. Arcádia continua source of truth de Projects, Agents, grants, memória revisada e atividade. Nenhum MCP, servidor HTTP, provider novo ou processo Graphify contínuo é necessário para ler um JSON existente.

Importação futura deve:

- Validar versão/schema e limites de bytes, nós, arestas e strings. Versão incompatível falha de forma segura; versão legada sem metadata exige adaptador explicitamente testado. Não presumir compatibilidade da instalação 0.9.53 com a documentação atual.
- Namespaces incluem Project + origem + ID. Preservar tipo/direção, fonte, posição, classificação extraída/inferida/ambígua e identificação da geração. JSON/HTML importado nunca executa instruções ou scripts.
- Mapear arquivos para fontes locais previamente autorizadas e validar canonicalização. Path externo ao escopo não concede acesso; metadados do grafo também passam por autorização.
- Indicar quando a revisão/hash não pode ser confirmada e quando o grafo está desatualizado. Revalidar ao abrir a fonte. Importação não transforma um snapshot em leitura atual.
- Publicar uma geração validada de forma atômica. Manter a geração anterior em falha; revogar projeções quando a fonte perder acesso. Definir persistência/cache e schema somente no plano revisado, sem migration antecipada.
- Excluir build/dependências/caches/segredos/DBs pessoais e artefatos de QA. Índice derivado tem retenção e limites; não duplicar fotos/vídeos ou gerar vault/HTML por padrão.

O Graphify documenta AST local para código e uma passagem com modelo para documentos e outros materiais. Extração semântica exige decisão explícita sobre modelo, dados e custo. A extração Graphify não cria sozinha memória de conversas, decisões e eventos da Arcádia; essas fontes continuam ligadas ao histórico persistente próprio.

## Contexto para conversa futura

Project selecionado + pergunta → localizar áreas/entidades pertinentes → percorrer um subgrafo limitado → recuperar trechos autorizados e suas referências → montar contexto com orçamento. Ter todos os Projects registrados não significa enviar todos eles ao modelo em cada mensagem. Provider continua pendente; não foi ativado neste passe.

## Ordem proposta

1. Aprovar significado dos elementos, níveis e fronteira Graphify.
2. Inventário somente dos Projects/raízes escolhidos e grafos já existentes.
3. Plano de importador/armazenamento/grants/atualização e revisão dos gates.
4. Piloto em um Project; integridade, referências antigas, revogação, escala, disco e tempo.
5. Expansão incremental para os demais Projects autorizados.

Referência primária consultada: https://github.com/Graphify-Labs/graphify (README: graph.json, schema_version/graphify_version, AST e relações extraídas/inferidas). Proposta própria da Arcádia; nenhum resultado externo foi importado.
