# QA — bloco inicial de UI

Validação realizada em 3 de outubro de 2026.

## Automação executada

- `npm run build`: TypeScript e build Vite passaram. Há aviso de chunk maior que 500 kB: bundle inicial ~1,17 MB minificado / ~329 kB gzip, incluindo Three/R3F. Separação e profiling ficam para o bloco de performance; não é erro de compilação.
- `npm run lint`: passou sem erros.
- `npm run qa`: passou com 27 registros: 13 screenshots e 14 verificações funcionais. `errors: []`.
- Chrome headless instalado, WebGL via SwiftShader, servidor local em `127.0.0.1:1420`. Isso valida UI/renderização em navegador; não mede performance de GPU física nem confirma execução Tauri nativa.

## Cenários verificados

1440×900 e 1920×1080: Nave/Campus, UI clara/escura, panorama, Focus, Room. Também 1000×800 e orientação compacta em 760×900. Nenhum overflow horizontal/vertical da página nesses screenshots. Conteúdo longo dentro de painéis mantém scroll intencional.

Cinco etiquetas de salas; troca de mundo preserva UI Theme; Nave com UI clara; preferências após reload; Focus abre drawer; Esc Room→Focus→Panorama; busca de sala; notificações lidas/estado vazio; estado ACTIVE preservado após navegação; missão COMPLETED continua disponível; AUTO reage à preferência de sistema; busca sem resultados.

## Revisão visual

Comparadas as capturas com Home, Room Focus e Notifications aprovados. Mantidos sidebar, busca superior, cards/drawer de vidro com cantos suaves, acesso rápido e mundo como área principal. A nomenclatura/conteúdo seguem a documentação escrita, sem copiar campos ou salas supersedidos das imagens.

Revisão corrigiu: instabilidade de overlays HTML com StrictMode, etiqueta ausente, enquadramento do panorama, artefatos de raio em props finos, sobreposição do botão Back, contraste do Campus à noite e acesso às ações inferiores do drawer em 1440×900. Após a última mudança, build/lint/QA foram executados novamente e passaram.

## Limite de aceite

Aceite deste bloco é de shell, graybox e navegação espacial mockada. Não é aceite da fase UI-first completa, dos assets finais, do backend ou do desktop nativo. Núcleo completo, customizador, fluxos de edição/criação e demais telas mestres continuam nos próximos blocos. Cargo ausente; Tauri preparado e não executado.

Artefatos: `review/qa-results.json` e `review/screenshots/`. Reprodução: iniciar `npm run dev`, depois `npm run qa`.
