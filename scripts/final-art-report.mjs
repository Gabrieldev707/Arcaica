import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='review/final-art-command';
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const [perf,before,assets,browser,rooms,integration,regression]=await Promise.all([read(`${out}/performance.json`),read(`${out}/before/performance.json`),read(`${out}/assets-qa.json`),read(`${out}/browser-qa.json`),read(`${out}/room-qa.json`),read(`${out}/integration-qa.json`),read(`${out}/regression.json`)]);
assert.equal(assets.protectedFilesUnchanged,14);assert.equal(browser.shots.length,10);assert.deepEqual(browser.errors,[]);assert.deepEqual(browser.external,[]);assert.deepEqual(rooms.errors,[]);assert.deepEqual(integration.errors,[]);assert.equal(regression.passed,true);assert.equal(perf.results.length,6);
const n=value=>value.toFixed(1);
const rows=perf.results.map(r=>{const old=before.results.find(b=>b.width===r.width&&b.mode===r.mode&&b.preset===r.preset);return `| ${r.width}×${r.height} / ${r.preset} / ${r.mode} | ${n(old.meanFps)} → ${n(r.meanFps)} | ${n(r.p95Ms)} | ${r.fullFrameMedianDrawCalls} | ${r.fullFrameMedianTriangles.toLocaleString('pt-BR')} | ${r.renderer.uniqueMaterials} / ${r.renderer.uniqueTextureObjects} | ${n(r.renderer.approxGeometryMiB)} / ${n(r.renderer.approxTextureMiB)} |`;}).join('\n');
const checkCounts=await Promise.all([1,2,3].map(async block=>{const r=await read(`${out}/regression-0${block}.json`);const count=Array.isArray(r.checks)?r.checks.length:r.checks??r.results?.length;assert.ok(Number.isInteger(count));return count;}));
await writeFile('docs/QA_COMMAND_CENTER_FINAL_ART.md',`# QA — Centro de Comando / Final Art Pass

03/10/2026. Evidência desta etapa em \`${out}\`; o checkpoint anterior foi preservado como baseline. Não é PASS retroativo de outra etapa.

## Validação executada

- Build TypeScript/Vite e lint: exit 0. Build mantém aviso de bundle principal >500 kB (não é erro; ~1,40 MB / ~398 kB gzip).
- Controllers aprovados: 16 testes Núcleo + 14 Rooms = 30, todos PASS.
- Regressão no Chrome GPU auto: Blocos 01/02/03 com ${checkCounts.join(' / ')} checks, exit 0 em todos. Reports individuais anexados.
- Integração 3D: ${integration.results.length} registros de teste/captura, sem erros ou requests externos.
- QA específico de sala: ${rooms.checks.length} registros, ${rooms.checks.filter(c=>c.screenshot).length} screenshots. Mesh do Agent selecionável; órbita não vira clique; 1000/1440/1920 px sem overflow; períodos do dia; PERFORMANCE desliga apenas reflexão conforme comportamento existente; permissão de outra Room permanece WAITING e seu aviso aparece no Centro de Comando; Campus preservado.
- Assets: cinco GLBs parseados no Three, eixos/bounds/unidades e animação reais, UV/texturas locais/PBR de piso/tecido/folhas exportados, três displays específicos, AO de vértice presente. 14 arquivos protegidos verificados por SHA-256 idênticos.
- Capturas finais: ${browser.shots.length} PNGs reais do app a 2560×1440, preset HIGH. Câmera DEV apenas para enquadramentos adicionais; nenhum write no Core. Idle com reduced motion e com movimento observado; faces IDLE/WORKING reais.
- Erros do navegador e chamadas externas: zero em cada suite. Sem serviços/LLMs reais, novas Rooms, entidades, controllers ou Bloco 04.

## Performance medida

${perf.scope}

Cada cenário amostra 300 frames, após warm-up, com idle ativo. Resolução/preset iguais ao baseline. Nenhum outro QA de navegador simultâneo. Não houve redução automática de qualidade ou resolução para atingir FPS.

| Cenário | FPS médio antes → final | p95 ms final | Draw calls frame completo | Triângulos frame completo | Materiais/texturas únicos | Geometria/texturas MiB aprox. |
| --- | --- | --- | --- | --- | --- | --- |
${rows}

Backend informado pelo WebGL: ${perf.results[0].backend}.

As duas séries são observações locais, não um experimento controlado de otimização. Variações de clock/carga/temperatura da GPU podem afetar FPS; por exemplo, o Panorama HIGH desta série foi mais rápido que BALANCED. Não atribuir toda a diferença de FPS a uma única alteração visual.

Draw calls/triângulos acima contam submissões GL reais, incluindo sombra e reflexão. \`renderer.info\` isolado tem números menores e não representa o custo total. Memória: bytes de atributos geométricos + estimativa RGBA das texturas com mipmaps; exclui driver, sombras, ambientes e render targets. Heap JS ${n(Math.min(...perf.results.map(r=>r.jsHeapMiB)))}–${n(Math.max(...perf.results.map(r=>r.jsHeapMiB)))} MiB; não é VRAM.

Gargalos observáveis: sombra de alta resolução, reflexão planar que repassa a cena e batches estáticos com bounds amplos. Maior resolução aumenta tempo por frame. A qualidade final tem custo real; não constitui qualificação 60 FPS ou aprovação de performance. Vegetação/sombras/reflexos continuam candidatos a otimização posterior medida, sem descartar o acabamento aprovado.

## Revisão visual e limites

Vistas examinadas no app: câmera padrão, frontal, detalhes de materiais, panorama, praça, Focus e close do Agent. Folhas curvas substituem hastes/folhas rígidas; cadeiras têm tecido, perfil contínuo e detalhes; estrutura, móveis, metal, vidro e LEDs têm respostas diferentes. Telas mostram contexto aprovado em vez de barras fictícias. Holograma está orientado para o enquadramento frontal. Reflexo do piso usa todos os mapas PBR e luz foi equilibrada para volume. Sombra ambiente radial sob cada Agent presente reforça seu contato com o piso, sem render target/passe extra da cena; é uma aproximação visual documentada.

Diferenças em relação às pranchas e decisão sobre a escala de apresentação do Agent estão em \`COMMAND_CENTER_FINAL_ART.md\`. Vidro, vegetação, GI e holograma têm simplificações de tempo real. Aprovação estética e decisão de viabilidade continuam com o usuário; não declaramos reprodução perfeita/100% equivalente à concept sheet. Qualificação nativa Tauri não executada.

Esta entrega fecha o passe visual para revisão. A ordem confirmada é sala primeiro, Núcleo funcional depois. O segundo prompt não foi implementado durante este acabamento. Nenhuma alteração funcional foi iniciada.
`);
const figure=(path,caption,full=false)=>`<figure${full?' class="full"':''}><a href="${path}"><img loading="lazy" src="${path}" alt="${caption}"></a><figcaption>${caption}</figcaption></figure>`;
const slider=`<div class="compare"><img src="before/command-front.png" alt="Base anterior"><img class="after" src="screenshots/command-front-2560.png" alt="Acabamento final"><span class="label old">Antes</span><span class="label new">Final</span></div><label class="control">Comparar <input aria-label="Comparação antes depois" type="range" min="0" max="100" value="50"></label>`;
await writeFile(`${out}/comparison.html`,`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Arcádia · Centro de Comando / Final Art</title><style>body{margin:0;background:#0b1423;color:#e9f1fa;font:16px/1.5 system-ui}main{max-width:1800px;margin:auto;padding:32px}h1{font-size:30px}p,figcaption{color:#b9ccdf}section{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin:28px 0}figure{margin:0}img{width:100%;display:block;border-radius:10px}figcaption{padding:8px 0}a{color:#6fd9ff}.full{grid-column:1/-1}.compare{position:relative}.after{position:absolute;top:0;left:0;clip-path:inset(0 0 0 50%)}.label{position:absolute;top:12px;background:#0b1423c9;padding:4px 10px;border-radius:6px}.old{left:12px}.new{right:12px}.control{display:flex;gap:20px;align-items:center;margin:12px 0}.control input{width:100%;accent-color:#42bde3}@media(max-width:900px){section{grid-template-columns:1fr}}</style><main><h1>Arcádia · Centro de Comando / Final Art Pass</h1><p>Capturas reais da aplicação em 2560×1440, preset Alto. A base anterior foi preservada. Sem renders substituindo a UI, nova concept art ou expansão funcional.</p>${slider}<section>${figure('before/command.png','Antes · câmera padrão')}${figure('screenshots/command-2560.png','Final · câmera padrão e UI aprovada')}${figure('before/command-materials.png','Antes · materiais e mobiliário')}${figure('screenshots/command-materials-2560.png','Final · folhas, tecido, trims, piso PBR e displays contextuais')}${figure('screenshots/agent-idle-2560.png','Agent canônico · IDLE')}${figure('screenshots/agent-working-2560.png','Mesmo asset · WORKING')}${figure('screenshots/focus-2560.png','Focus/drawer · mesma navegação aprovada',true)}${figure('screenshots/panorama-2560.png','Panorama · habitat aprovado preservado',true)}${figure('screenshots/plaza-2560.png','Praça/Núcleo · base preservada',true)}</section><p><a href="../../docs/COMMAND_CENTER_FINAL_ART.md">Decisões e diferenças</a> · <a href="../../docs/QA_COMMAND_CENTER_FINAL_ART.md">QA e performance</a>. Build/lint, 30 testes e regressão dos três blocos passaram. A decisão estética pertence ao usuário.</p></main><script>document.querySelector('input').addEventListener('input',e=>document.querySelector('.after').style.clipPath='inset(0 0 0 '+e.target.value+'%)');</script></html>`);
console.log(JSON.stringify({report:'docs/QA_COMMAND_CENTER_FINAL_ART.md',gallery:`${out}/comparison.html`,performance:perf.results.length,screenshots:browser.shots.length,protected:assets.protectedFilesUnchanged}));
