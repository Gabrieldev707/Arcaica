# Arcádia — bloco inicial de UI

## Fontes lidas antes da implementação

- Todos os sete arquivos de `ARCADIA_CANONICAL_DOCS_v0.1`.
- Handoff v0.2 completo: README, manifesto, relatório QA, inventário JSON, documentos e delta visual, master prompt e todas as 21 imagens.
- `MASTER_PROMPT_UI_FIRST.md` da raiz.
- As sete cópias canônicas e o master prompt do handoff foram comparados por SHA-256 e são idênticos aos materiais da raiz.

Precedência: documentação canônica > handoff visual > master prompt > decisões de implementação. O delta v0.2 complementa somente os pontos explicitamente atualizados. Referência antiga do drawer orienta composição, não inventário de salas. Branding Nodus nas folhas do robô não muda sua identidade de Agent da Arcádia. Gallery não foi usada como blueprint.

## Plano em blocos

1. Shell + Home/World: navegação, mocks, temas independentes, panorama graybox, busca e Agents Online. Revisar visualmente antes de ampliar telas.
2. Room Focus/Room: câmera, drawer canônico, ações contextuais e retorno em duas etapas.
3. Núcleo: Core Chat compacto, chips, saúde, objetivos, missões, usage e planos com revisão antes de ação.
4. Goals/Missions e browsers completos de Projects/Agents/Rooms; histórico preservado.
5. Connections, Library, Notifications, customizador 360°, Settings completas e estados transversais.
6. QA consolidado, validação desktop nativa e refinamento dos assets somente após validar a interação.

## Escopo implementado nesta entrega

Shell + panorama interativo de Nave/Campus; Focus/Room com retorno; sidebar/dock; busca por nomes e tipos; Agents Online; drawer de sala com Project/Goal/Mission/Agents/Connectors; notificações demonstrativas; temas LIGHT/DARK/AUTO; período do dia e presets básicos de resolução/sombras; preferências locais persistidas.

Projects/Rooms/Agents têm browser de leitura e localização espacial. Núcleo, Goals/Missions, Connections e Library têm prévias explícitas dos mocks para fechar os destinos da navegação inicial. Essas prévias **não** constituem entrega dos respectivos fluxos completos. Nenhum comando de provider, criação/execução de missão, retry de runtime, Git ou importação externa é executado.

## Decisões de implementação

- Não havia código ou `.git` no diretório inicial. Criado frontend React 19/TypeScript/Vite e shell Tauri 2 mínimo. Documentos e imagens originais preservados.
- Mocks tipados centralizados em `src/core/fixtures.ts`, contratos em `types.ts`, estado e intenções em `store.ts`. UI/R3F consomem o mesmo snapshot. Navegação não muta estado operacional.
- Cinco slots do Sector Alpha representam as cinco salas de trabalho; o Núcleo/Praça é separado. Campus compõe os cinco ambientes oficiais ao redor da árvore oficial em proxy. Posições são provisórias de graybox, não um mapa final aprovado.
- Associação Room↔Project é apenas um exemplo de fixture. Nodus é um Project mock e um adapter desconectado, sem dependência obrigatória do produto.
- Os proxies preservam escala relativa, flutuação, face escura e flippers. Não são meshes Blender finais. Não foram extraídos meshes de imagens nem usadas imagens/vídeos como substituto do 3D.
- UI com painéis suaves, transparência controlada, azul de ação e iconografia simples conforme referências. Usa fonte do sistema; nenhum recurso remoto é necessário para carregar a UI.
- Etiquetas ficam na camada DOM principal; R3F apenas projeta suas âncoras para acompanhar câmera. Isso evita roots React independentes que geravam avisos de desmontagem em StrictMode.
- Preferências usam localStorage versionado, com validação de enums e tratamento de falha. SQLite/Rust Core completos ficam fora deste bloco UI-first. Nenhuma credencial armazenada.
- Desktop mínimo 960px; viewports menores apresentam orientação sem overflow. Essa orientação não substitui uma UI mobile, que não está no escopo desktop aprovado.
- Dependências locais registradas em package/lockfile: React/R3F/Three/Drei, Lucide, toolchain Vite/TypeScript/ESLint, Playwright e CLI Tauri 2. Chrome já instalado é usado para QA. Nenhuma instalação global, Blender ou Rust foi feita.

## Limites e evidências

Screenshots e resultados automatizados: `review/screenshots/` e `review/qa-results.json`, produzidos por `npm run qa`. O graybox é comparado à composição/linguagem das referências, sem alegação de equivalência à arte final.

Resultado final: TypeScript/build, lint e QA passaram; 13 capturas e 14 verificações funcionais, sem erros de navegador. O período do dia é derivado no mock state e atualizado por relógio local; o renderer apenas consome a fase. Ações do drawer permanecem visíveis e o conteúdo interno pode rolar. Ver `QA_BLOCK_01.md` para escopo e limitações da evidência.

Cargo não foi encontrado no PATH nem em `C:\Users\gabriel\.cargo\bin\cargo.exe`. A base Tauri está preparada, mas execução/build nativo não são confirmados. Backend, SQLite, runtime real, conectores reais e modelagem final não foram implementados.
