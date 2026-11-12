# Arcádia

Aplicativo desktop Windows com React/Three.js, Tauri e SQLite. Inclui Projects, Agents, memória local pesquisável, Cortex, ferramentas com aprovação e conectores. O modo web usa demonstrações; execução e persistência reais exigem o shell nativo.

## Executar

Requer Node 24, Python 3 para os testes de subprocessos, Rust stable/MSVC, ferramentas de compilação C++ e WebView2.

```powershell
npm ci
npm run dev
# Em outro terminal, para o aplicativo nativo:
npm run tauri dev
```

Ctrl+K abre a busca. Nave/Campus e tema da interface são independentes. O banco nativo fica no diretório local do aplicativo.

## Conectar o computador

Em Memória → Fontes → Projetos do computador, use **Conectar C:\Dev**. A descoberta mostra pastas filhas; selecione quais conectar a um Project para autorizar leitura e indexação. Arquivos excluídos pela política, credenciais e pastas de dependências permanecem fora do índice. Comandos seguem o fluxo de aprovação do aplicativo. Pausar o Project ou revogar uma permissão interrompe trabalhos associados.

## Validar

```powershell
npm run check                 # lint, suítes atuais e build web
npm run test:backend          # testes Rust reproduzíveis, execução serial
npm run test:backend:system   # cinco verificações com recursos do Windows
cargo check --manifest-path src-tauri/Cargo.toml --locked
```

As cinco verificações de sistema exigem Credential Manager e criação de junctions/hardlinks/ACLs; registre bloqueios do ambiente separadamente. Dois testes de desempenho Rust já existentes são ignorados por padrão. Evidências das suítes atuais ficam em `review/current-tests`. Testes de layouts antigos estão em `scripts/historical`; a documentação de fases anteriores é histórica, incluindo `docs/README_HISTORICO.md`.

O workflow `.github/workflows/checks.yml` executa os checks no Windows. Sua presença não significa que uma execução remota já foi validada.

## QA por fluxos: agente dedicado

O procedimento do [agente de QA](docs/qa-flow-agent.md) reúne 11 vertentes em uma sessão, com critério de passagem, log e resultado por fluxo. O runner continua após uma falha e separa testes locais, recursos Windows, interface nativa e endpoints públicos. Contas Google/IA sem validação interativa ficam identificadas como bloqueadas.

```powershell
npm run qa:flows -- --list
npm run qa:flows
# Depois de preparar o host QA e a interface, conforme as instruções abaixo:
npm run qa:flows -- --system --native --live-public
```

Evidências: `review/flow-matrix/<sessão>/results.json` e `report.md`. PASS descreve os gateways executados; confira também SKIP/BLOCKED e `coverageComplete`. Dez vertentes não significam dez provedores de IA. A integridade da matriz faz parte de `npm test`.

## QA nativo isolado

Com o Vite ativo, use um diretório absoluto exclusivo para QA. O binário exige configuração de QA e compilação debug; builds normais ignoram `ARCADIA_QA_DATA_DIR`.

```powershell
$env:TAURI_CONFIG = Get-Content src-tauri/qa-audit.conf.json -Raw
$env:ARCADIA_QA_DATA_DIR = "$PWD/review/qa-data"
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9364 --remote-debugging-address=127.0.0.1'
cargo run --manifest-path src-tauri/Cargo.toml --bin arcadia-audit-qa --features audit-qa
# Em outro terminal:
$env:ARCADIA_QA_CDP = 'http://127.0.0.1:9364'
node scripts/master-native-qa.mjs
# Aguarde a indexação antes de verificar a busca:
node scripts/master-native-memory-qa.mjs
```

Os scripts criam fixtures somente no identificador `local.arcadia.masterloopqa`. Nunca habilite depuração remota no aplicativo de uso diário. O teste de memória também pode ser repetido após fechar/reabrir com o mesmo diretório de QA.

## Benchmark 3D

Com Vite ativo e Chrome/Edge instalado:

```powershell
npm run bench:3d -- --label=local --warmup=5 --seconds=8 --repeats=3
# Para medir o WebView2 da QA isolada:
npm run bench:3d -- --cdp=http://127.0.0.1:9364 --label=native --warmup=5 --seconds=8
```

Mede seis cenários de Campus/Nave, panorama/sala e Balanced/High. Salva JSON e captura em `review/master-loop`: renderer real, tamanho do canvas, FPS, percentis de frame, draw calls e recursos. Resultados variam com GPU, carga externa e adaptação de qualidade; só compare condições equivalentes. Reduzir a frequência de reflexos não demonstrou ganho consistente e foi descartado.

Esta rodada validou binários debug e build web; não produziu instalador de release nem publicou mudanças.

## Benchmark com frontend de produção

```powershell
npm run build:bench
npm run bench:production -- --suite=rooms --motion=orbit --seconds=10 --repeats=3 --label=production
# Com a janela QA isolada aberta no preview da build de benchmark:
node scripts/benchmark-production.mjs --cdp=http://127.0.0.1:9366 --suite=rooms --width=1920 --height=1080 --motion=orbit --seconds=10 --repeats=3 --label=native-fullhd
```

`build:bench` gera `review/performance/production-build`. Sirva essa pasta com `vite preview --outDir review/performance/production-build`, na porta do shell QA (1420). A medição nativa exige as dez fixtures de `master-native-qa.mjs`. Resultados ficam em `review/performance`: FPS médio, percentis de tempo de frame, resolução física, GPU e foco da janela. O host QA é debug; isso não equivale a validar um instalador release. O build normal (`npm run build`) não expõe a instrumentação de benchmark.

A Nave High usa vidro Fresnel, AO com 12 amostras, sombras estáticas em cache e sombras de contato dos personagens. A interface dentro das salas usa fundo pintado para reduzir composição. Reflexos planares ficam disponíveis em Configurações, desativados por padrão devido ao custo. Essas escolhas alteram a apresentação; o perfil High anterior do Campus permanece separado. Os benchmarks padrão medem os reflexos planares desativados, sem reduzir o canvas Full HD. FPS médio acima de 90 não garante que todos os frames fiquem abaixo de 11,1 ms.

O renderizador reutiliza as referências das rotinas para as etiquetas visíveis e envia apenas as poses usadas por cada material dos personagens. `--cpu-profile=1` no script de benchmark salva uma captura de cinco segundos em `.cpuprofile`, separada das amostras de FPS. A troca Campus/Nave também é verificada com `--qa=1`: seleção por clique, persistência da preferência de reflexos, câmera do reflexo, sombras e contagem de recursos após cinco ciclos. Recursos próprios de nuvens, folhas, borboletas e partículas são liberados ao desmontar; as texturas compartilhadas dos assets continuam em cache.

## Back-end e conexão de Projects

A organização atual e as responsabilidades estão em [docs/backend-current.md](docs/backend-current.md). Na tela Projects, selecione um Project para consultar pastas, cobertura do índice, contrato e fila de comandos. Use **Conectar ou gerenciar pasta** para autorizar leitura/indexação; um contrato cadastrado preenche o caminho, sem dispensar consentimento. O diagnóstico é somente leitura, e comandos mantêm sua aprovação própria.

## Ciclo de QA dos Projects (itens 1, 2 e 3)

No PowerShell, a partir deste repositório, compile a interface normal e o host QA isolado. Preserve qualquer configuração Tauri já definida:

```powershell
npm run check
$arcadiaPreviousTauriConfig = $env:TAURI_CONFIG
try {
    $env:TAURI_CONFIG = Get-Content src-tauri/qa-audit.conf.json -Raw
    cargo build --manifest-path src-tauri/Cargo.toml --bin arcadia-audit-qa --features audit-qa --locked
} finally {
    $env:TAURI_CONFIG = $arcadiaPreviousTauriConfig
}
python scripts/run-project-loop-qa.py
```

O runner serve `dist` em 1420, usa CDP local em 9366 e cria banco, perfil WebView e pastas próprios por rodada em `review/project-loop/runs`. Ele fecha e reabre somente a instância que criou. Requer essas portas livres, Python e dependências JS já instaladas. Não usa o banco do aplicativo diário.

O ciclo verifica três vertentes: funcionamento, permissões/isolamento e falhas/reinício. Inclui pasta compartilhada A/B, desvinculação, leitura IPC enquanto HTTP está retido, pedido/recusa/aprovação/saída, falha/parada, contrato alterado, pausa, histórico paginado e reinício sem execução automática. Evidências: `review/project-loop/native.json` e capturas da execução/reabertura. Um resultado FAIL exige corrigir o gap e repetir com banco novo.

Regressões focadas:

```powershell
cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --locked --test project_detach --test project_health --test project_execution --test project_manifest --test project_command -- --test-threads=1
```

## Banco SQL local e validação das integrações

O Arcádia desktop usa SQLite local, sem servidor SQL adicional. O aplicativo inicializa/migra o banco em `%LOCALAPPDATA%/local.arcadia.desktop/arcadia.db`. Para criar explicitamente um arquivo **novo** com as mesmas estruturas:

```powershell
cargo run --manifest-path src-tauri/Cargo.toml --example init_local_db --no-default-features --locked -- "$env:LOCALAPPDATA/local.arcadia.desktop/arcadia.db"
```

O comando recusa arquivos existentes. Não importe bancos de QA para o perfil real. Para o schema 24, use uma compilação atual do aplicativo. Tokens continuam no Credential Manager.

Validação optativa com rede, sem credenciais pessoais ou alterações remotas:

```powershell
cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --locked --test integration_live -- --ignored --nocapture --test-threads=1
python scripts/run-project-loop-qa.py --live-public
```

O primeiro comando verifica GitHub público e rejeição de um token sintético nas APIs Google. O segundo acrescenta GitHub real via IPC ao ciclo nativo isolado e verifica persistência/revogação local. Autorização Google/IA bem-sucedida depende de uma conta configurada e não é comprovada por esses testes.

Escala SQL reproduzível:

```powershell
cargo test --manifest-path src-tauri/Cargo.toml --no-default-features --locked --test project_execution_scale -- --nocapture
```

Cria 50 mil resultados em banco temporário, mede o mesmo snapshot antes/depois da migração 24 e confere acesso à página profunda por índice. `ARCADIA_SCALE_REPORT` pode apontar para um arquivo JSON de evidência.

## Decoração com o pacote Ultimate

O Campus e a Nave reutilizam modelos do pacote Ultimate Stylized Nature fornecido pelo usuário. O catálogo, a licença, a conversão, os limites de distribuição e os testes estão em [docs/ultimate-nature.md](docs/ultimate-nature.md). `npm run test:nature` verifica proveniência, apoio e espaço livre; `npm run qa:nature` verifica os cenários completos com o frontend em modo benchmark. Os recipientes e a arquitetura existentes foram preservados.

## Fluxos reais entre salas

A aba Fluxos de cada sala usa o projeto selecionado e mostra suas ligações, pedidos, aprovações e resultados reais. Os exemplos Pesquisa Aurora e Oficina Farol estão em [examples/room-flow-demo](examples/room-flow-demo/README.md). Contratos, limites e reprodução do QA em dez gateways: [docs/room-project-flows.md](docs/room-project-flows.md).
