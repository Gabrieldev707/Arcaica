import {readFile,writeFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root='review/frontend-foundation';
const json=async path=>JSON.parse(await readFile(path,'utf8'));
const [before,after,qa,review,regression,hashes,assets]=await Promise.all([
 json(`${root}/before/performance.json`),json(`${root}/performance.json`),json(`${root}/ui-qa.json`),json(`${root}/review-qa.json`),json(`${root}/regression/run.json`),json(`${root}/final-hashes.json`),json(`${root}/assets-qa.json`)
]);
assert.ok(regression.passed&&review.results.every(r=>r.passed));assert.equal(qa.errors.length,0);assert.equal(qa.externalRequests.length,0);
assert.ok([...hashes.protected,...hashes.assets].every(e=>e.unchanged));assert.equal(assets.results.length,5);
const shots=(await readdir(`${root}/screenshots`)).filter(f=>f.endsWith('.png')&&f!=='failed.png');
assert.equal(shots.length,26);assert.equal(after.results.length,6);
const num=(n,d=1)=>n.toFixed(d);const comparison=after.results.map((r,i)=>{const b=before.results[i];assert.equal(r.width,b.width);assert.equal(r.mode,b.mode);assert.equal(r.preset,b.preset);return {before:b,after:r};});
const fpsRows=comparison.map(({before:b,after:r})=>`| ${r.width}×${r.height} | ${r.preset} | ${r.mode} | ${num(b.meanFps)} → ${num(r.meanFps)} | ${num(b.p95Ms)} → ${num(r.p95Ms)} | ${b.buffer.join('×')} → ${r.buffer.join('×')} |`).join('\n');
const renderRows=after.results.map(r=>`| ${r.width} / ${r.preset} / ${r.mode} | ${r.renderer.calls} / ${r.renderer.triangles.toLocaleString('en-US')} | ${r.fullFrameMedianDrawCalls} / ${r.fullFrameMedianTriangles.toLocaleString('en-US')} | ${r.renderer.uniqueMaterials} / ${r.renderer.uniqueTextureObjects} / ${r.renderer.textures} | ${num(r.renderer.approxGeometryMiB)} / ${num(r.renderer.approxTextureMiB)} / ${num(r.jsHeapMiB)} |`).join('\n');
const links=shots.map(s=>`- [${s}](../review/frontend-foundation/screenshots/${s})`).join('\n');
const report=`# QA — Front-end Foundation + Núcleo UI

Data: 2026-10-03. Versão corrigida após revisão independente. Evidência real do app local em Chrome headless com GPU automática (AMD Radeon integrada / ANGLE Direct3D11). Não é qualificação nativa do Tauri nem aprovação estética do usuário.

## Verificações executadas

| Verificação | Resultado / evidência |
| --- | --- |
| Build TypeScript/Vite | PASS; build.log. JS 1.413,75 kB (401,30 gzip); CSS 59,85 kB (11,55 gzip) |
| Lint | PASS; lint.log |
| Contratos protegidos Núcleo / Rooms | 16 + 14 testes PASS; nucleus-tests.log / rooms-tests.log |
| Política de contraste, preferências, histerese | 3 testes PASS; presentation-tests.log |
| Revisão reproduzida antes do patch | 3 falhas esperadas observadas; review-red.json |
| Casos da revisão depois do patch | 3 testes de navegador PASS; review-qa.json |
| Regressão 01 / 02 / 03 | 27 + 29 + 37 = 93 checks PASS; regression/run.json e relatórios por bloco |
| Novo QA browser | ${qa.checks.length} registros incluindo ${shots.length} capturas/overflow; asserts de navegação/estado/teclado no script; ui-qa.json |
| Assets | 5 GLBs validados (dimensões, PBR, hierarquia, idle, batching); assets-qa.json |
| Preservação | 14/14 protegidos + 7/7 arquivos públicos de arte iguais ao baseline; final-hashes.json |
| Erros de página / requests externas no QA | 0 / 0; blobs do próprio app são recursos locais |

O warning de bundle >500 kB continua visível no build. Não foi escondido aumentando limite nem foi feita outra etapa de bundling. Não há Git neste workspace; não foram criados commits.

## Exercícios funcionais

- Sidebar Expandida/Compacta/Oculta, dock disponível no modo Oculto, reabertura, persistência em reload, slider mínimo/máximo e contraste limitado explicitamente.
- LIGHT/DARK, Nave/Campus, fluxo Room Focus/Enter/Back, palette Ctrl+K, troca para Ateliê sem alterar a operação protegida.
- Movimento de câmera observado via MutationObserver: tags escondem durante deslocamento, reaparecem estáveis e destacam a seleção. Teste puro também cobre rotação e FOV.
- Intenção → plano → PLAN_READY → revisão → ASK → WAITING_APPROVAL → pausa confirmada → aprovação durante pausa sem executar → retomada explícita → conclusão → SUCCESS.
- Pedido global existente recebido em Projects, aviso dispensado, notificação preservada, revisão no Núcleo, aprovação e confirmação do resultado.
- Review regression: link real de notificação leva à Inbox; evento posterior do engine não puxa scroll; reentrar manualmente na Room não reutiliza alvo anterior. Ctrl/Cmd+K não abre busca atrás da pausa; Tab/Shift+Tab recuperam foco dentro dela; Escape devolve foco e não pausa.
- Cor CSS efetiva do texto interno de entity cards nas três páginas, nos dois temas e em 35%/94%, validada contra composição sobre preto e branco (≥4,5:1).
- Viewports 2560×1440, 1920×1080, 1440×900 e 1000×800, sem overflow do documento. Inspeção visual das capturas de sala, vidro claro, sidebar, Inbox, Campus e layout de 1000 px.

As cópias de harness dos Blocos 01–03 preservam todos os asserts. A única adaptação comportamental do harness do Bloco 02 clica na confirmação nova depois do botão Pausar tudo. Os scripts originais não foram editados; seus hashes estão no run.json. Saídas novas ficam em regression/01, /02, /03, preservando as evidências históricas.

## Performance antes/depois

Mesmo harness/preset/resolução e parâmetros de câmera; seis amostras de 300 frames, com warm-up, idle ativo e sem QA de navegador concorrente. O Canvas agora ocupa o viewport inteiro: o buffer anterior excluía 240–255 px da sidebar conforme o viewport. Isso aumenta pixels renderizados, inclusive atrás do vidro. A coluna Núcleo também está visível no ROOM posterior. A comparação mede a composição inteira; não isola o custo de CSS ou prova uma causa por uma única execução.

| Viewport | Preset | Vista | FPS médio antes → depois | p95 ms antes → depois | Buffer antes → depois |
| --- | --- | --- | --- | --- | --- |
${fpsRows}

| Vista / preset | renderer.info calls / tris | GL frame inteiro calls / tris (mediana) | materiais / texturas únicas / texturas renderer | geometria / texturas / heap JS MiB |
| --- | --- | --- | --- | --- |
${renderRows}

renderer.info descreve o passe observado pelo renderer; o harness conta também submissões reais de sombras/reflexo planar. As estimativas de geometria/textura incluem attributes e mipmaps; excluem render targets, ambiente, driver, sombras e overhead. Heap JS não é VRAM. Dados completos/GPU/buffers em performance.json; baseline fresco em before/performance.json.

O custo de preencher mais pixels, o passe de sombras, o reflexo planar na Room, transparências e blur são os principais candidatos a gargalo. Não foi executado profiler GPU para atribuir causalidade. O host integrado não sustenta 60 FPS nesses cenários; a entrega não declara essa meta atingida. Não foram reduzidos resolução, qualidade, assets ou reflexos silenciosamente para obter um número melhor. Uma única amostra tem variação de agendamento/carga, particularmente visível entre presets; comparar tendência exige séries controladas, fora deste escopo.

## Evidência visual e limites

Galeria comparativa: [comparison.html](../review/frontend-foundation/comparison.html). Antes: três screenshots reais de 1920×1080 da composição anterior (Panorama, Room, Núcleo). Depois: ${shots.length} capturas reais, incluindo 2560×1440. Capturas de execução possuem estados distintos intencionalmente; comparação avalia apresentação, sem alegar igualdade de Tasks em todas as imagens.

${links}

failed.png e ui-qa-failure.json são diagnósticos conservados de uma execução anterior: o coletor inicial tratava blob local do GLB como request externa. O coletor foi corrigido para excluir somente blobs da origem local; a execução final passou com zero requests externas. Esses arquivos não integram a galeria nem o resultado final. before/ui-qa.json conserva o coletor inicial e não é classificado como PASS de requests; o baseline usado é de imagens/performance, não aceitação funcional retroativa.

Diferenças/pendências: busca herdada ainda não contém/restaura foco como um modal completo; item menor anterior registrado pela revisão. Art final e Rooms simplificadas mantêm as diferenças documentadas no Final Art Pass anterior, sem reclassificação de qualidade ou aprovação. Texto compacto herdado do Núcleo permanece em alguns metadados. Não há benchmark nativo, certificação integral de acessibilidade, provider real, novo mock ou Bloco 04.

## Reprodução

App local disponível em http://127.0.0.1:1420. Executar a partir de C:/Dev/Arcaica:

~~~powershell
npm run build
npm run lint
node scripts/foundation-tests.mjs
npm run test:nucleus
npm run test:rooms
node scripts/foundation-review-qa.mjs
node scripts/foundation-qa.mjs
node scripts/foundation-regression.mjs
node review/frontend-foundation/assets-qa.mjs
$env:ARCADIA_REVIEW_OUT='review/frontend-foundation'
node scripts/checkpoint-performance.mjs
node scripts/foundation-report.mjs
~~~

Não executar os harnesses GPU simultaneamente. --baseline/--red são modos históricos de captura/reprodução, e não devem ser usados para substituir a evidência anterior pelo código final.
`;
await writeFile('docs/QA_FRONTEND_FOUNDATION.md',report);
const figure=(src,label)=>`<figure><a href="${src}"><img loading="lazy" src="${src}" alt="${label}"></a><figcaption>${label}</figcaption></figure>`;
const groups=[['Navegação',['sidebar-expanded','sidebar-compact','sidebar-hidden']],['Vidro e leitura',['glass-opacity-minimum-dark','glass-opacity-minimum-light','glass-opacity-maximum-light']],['Contexto e operação',['focus-tags','command-room-nucleus','plan-preview','permission-inbox','emergency-paused','mission-success','permission-global-projects','notifications-persistent','studio-room-preserved']],['Resoluções e Campus',['panorama-2560','nucleus-2560','panorama-1920','nucleus-1920','panorama-1440','nucleus-1440','panorama-1000','nucleus-1000','campus-preserved','campus-command-surface']]];
const perfHtml=comparison.map(({before:b,after:r})=>`<tr><td>${r.width}×${r.height}</td><td>${r.preset} / ${r.mode}</td><td>${num(b.meanFps)} → ${num(r.meanFps)}</td><td>${num(b.p95Ms)} → ${num(r.p95Ms)}</td></tr>`).join('');
const html=`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Arcádia — Foundation / comparação real</title><style>
:root{color-scheme:dark;font-family:'Segoe UI',system-ui,sans-serif;background:#12171d;color:#e4e9ee}body{max-width:1600px;margin:0 auto;padding:32px}h1{font-size:30px;font-weight:550}h2{font-size:21px;margin-top:42px}p,figcaption{color:#c2cbd3;line-height:1.6}a{color:#bed6e1}nav{display:flex;gap:24px;flex-wrap:wrap}.grid,.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.triple{grid-template-columns:repeat(3,minmax(0,1fr))}figure{margin:0;border:1px solid #39424b;border-radius:12px;overflow:hidden;background:#1a222a}img{display:block;width:100%;height:auto}figcaption{padding:12px;font-size:13px}.badge{display:inline-block;border:1px solid #45505a;padding:6px 10px;border-radius:8px;margin:4px 6px 4px 0;font-size:12px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px;border-bottom:1px solid #39424b;font-size:13px}.table{overflow:auto}footer{margin:48px 0 12px;border-top:1px solid #39424b;padding-top:16px}@media(max-width:900px){body{padding:18px}.grid,.pair,.triple{grid-template-columns:1fr}}</style>
<header><p>ARCÁDIA · FRONT-END FOUNDATION · 03 OUT 2026</p><h1>O mesmo ambiente. Uma fundação de vidro integrada.</h1><p>Capturas reais da aplicação. Sidebar Expandida / Compacta / Oculta, opacidade limitada para leitura e Núcleo existente dentro do Centro de Comando. Nenhum asset ou contrato protegido foi substituído. Clique na imagem para abrir a resolução original.</p><span class="badge">93 checks de regressão</span><span class="badge">33 testes de contratos/apresentação</span><span class="badge">3 correções de revisão validadas</span><span class="badge">14 arquivos + 7 assets preservados</span><nav><a href="#antes">Antes/depois</a><a href="#evidencias">Capturas</a><a href="#performance">Performance</a><a href="/docs/QA_FRONTEND_FOUNDATION.md">Relatório QA</a></nav></header>
<section id="antes"><h2>Panorama · antes / depois</h2><div class="pair">${figure('before/panorama.png','Antes — composição anterior, 1920×1080')}${figure('screenshots/sidebar-expanded.png','Depois — sidebar Expandida, Canvas atrás do vidro, 1920×1080')}</div><h2>Centro de Comando · antes / depois</h2><div class="pair">${figure('before/room.png','Antes — Room aprovada e superfície local')}${figure('screenshots/command-room-nucleus.png','Depois — a mesma arte final com Núcleo na borda')}</div><h2>Núcleo · antes / depois</h2><div class="pair">${figure('before/nucleus.png','Antes — tela operacional sobreposta')}${figure('screenshots/command-room-nucleus.png','Depois — componente protegido integrado à Room; centro livre')}</div></section>
<section id="evidencias">${groups.map(([title,names])=>`<h2>${title}</h2><div class="grid ${names.length===3?'triple':''}">${names.map(name=>figure(`screenshots/${name}.png`,name.replaceAll('-',' '))).join('')}</div>`).join('')}</section>
<section id="performance"><h2>Performance real · antes / depois</h2><p>Chrome headless, GPU AMD integrada, 300 frames por vista, sem QA concorrente. Canvas posterior maior: inclui a área atrás do menu. A Room posterior inclui a coluna Núcleo. Uma amostra não isola causas nem comprova performance nativa.</p><div class="table"><table><thead><tr><th>Viewport</th><th>Preset / vista</th><th>FPS médio</th><th>p95 ms</th></tr></thead><tbody>${perfHtml}</tbody></table></div><p>Não foi atingido 60 FPS nesses cenários; não houve redução silenciosa de qualidade. Draw calls, triângulos, texturas, materiais e estimativas de memória: <a href="performance.json">dados completos</a> / <a href="before/performance.json">baseline</a>.</p></section><footer><a href="http://127.0.0.1:1420/">Abrir app local</a> · <a href="/docs/FRONTEND_FOUNDATION.md">Escopo e decisões</a> · <a href="final-hashes.json">Preservação</a><p>Entrega funcional e evidência visual para avaliação do usuário. Nenhum novo bloco foi iniciado.</p></footer></html>`;
await writeFile(`${root}/comparison.html`,html);
const plan='docs/superpowers/plans/2026-10-03-frontend-foundation.md';let source=await readFile(plan,'utf8');source=source.replaceAll('- [ ]','- [x]');if(!source.includes('## Revisão final executada'))source+='\n## Revisão final executada\nUma revisão independente somente leitura (autorizada pelo workflow de execução) encontrou três Important e nenhum Critical. Reproduzidos RED antes do patch, corrigidos num passe e validados GREEN: scroll por alvo estável/consumido; modal retém atalhos/foco; texto interno herda token seguro. Minor da busca herdada registrado, sem ampliar o escopo. Build/lint/33 testes, revisão browser e regressão 93 passaram após o patch; hashes 14+7 iguais. Métricas e limitações estão nos relatórios da entrega. Nenhuma nova etapa funcional iniciada.\n';await writeFile(plan,source);
console.log(JSON.stringify({screenshots:shots.length,qaRecords:qa.checks.length,regressionPassed:regression.passed,reviewPassed:true,protectedUnchanged:hashes.protected.length,assetsUnchanged:hashes.assets.length},null,2));
