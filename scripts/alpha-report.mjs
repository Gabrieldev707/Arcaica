import {readFile,writeFile} from 'node:fs/promises';
const out='review/sector-alpha';const json=async path=>JSON.parse(await readFile(`${out}/${path}`));
const [perf,cost,checks,browser,nav,routine,assets,regression,foundation,review,profile,life,meteor]=await Promise.all(['performance.json','effect-costs.json','final-checks.json','final-browser-qa.json','navigation-qa.json','routine-qa.json','assets-qa.json','regression/run.json','foundation/ui-qa.json','foundation-review.json','runtime-contract-qa.json','life-qa.json','meteor-qa.json'].map(json));
if(!checks.passed||!browser.passed||!regression.passed||!nav.passed||!routine.passed||!meteor.passed)throw Error('Do not generate a passing report without passing final evidence');
const rr=await Promise.all([1,2,3].map(b=>json(`regression/0${b}/ui-qa-results.json`)));
rr.forEach(r=>{r.checks??=r.results;});
const rows=perf.results.map(r=>`| ${r.width}×${r.height} | ${r.preset} | ${r.mode} | ${r.meanFps.toFixed(2)} | ${r.p95Ms.toFixed(2)} | ${r.fullFrameMedianDrawCalls} | ${Math.round(r.fullFrameMedianTriangles).toLocaleString('pt-BR')} |`).join('\n');
const base=cost.results[0];const effectRows=cost.results.map(r=>`| ${r.effect} | ${r.meanFps.toFixed(2)} | ${r.meanMs.toFixed(2)} | ${(base.meanMs-r.meanMs).toFixed(2)} | ${r.hidden} |`).join('\n');
const range=key=>{const vs=perf.results.map(r=>r.renderer[key]);return `${Math.min(...vs).toFixed(2)}–${Math.max(...vs).toFixed(2)}`;};
const units=await Promise.all(['nucleus','rooms','foundation','alpha'].map(async name=>({name,count:Number((await readFile(`${out}/qa/final-${name}.log`,'utf8')).match(/tests (\d+)/)[1])})));
const unitCount=units.reduce((s,r)=>s+r.count,0);
await writeFile('docs/QA_SECTOR_ALPHA_PASS.md',`# QA — Setor Alpha, 04/10/2026

Entrega para aprovação visual. Build/QA aprovados não equivalem à fidelidade estética de produção. Diferenças em \`SECTOR_ALPHA_PASS.md\`. Sem Bloco 04, provider real ou controller operacional novo.

## Validação executada

| Verificação | Resultado |
| --- | --- |
| Build de produção e TypeScript | Vite + tsc exit 0; aviso existente de bundle >500 kB preservado |
| Lint | ESLint exit 0 |
| Unit/contratos | ${unitCount} testes: ${units.map(r=>`${r.name} ${r.count}`).join(', ')} |
| Assets | ${assets.results.length} GLBs parseados, dimensões/Y-up/escala/materiais/animação verificados; 14 hashes de proteção históricos íntegros |
| Proteção do baseline atual | 65 arquivos originais de assets, Blender, Core, contratos e controllers byte-idênticos |
| Bloco 01 | ${rr[0].checks.length} verificações de navegador |
| Bloco 02 | ${rr[1].checks.length} verificações de navegador |
| Bloco 03 | ${rr[2].checks.length} verificações de navegador |
| Fundação glass | ${foundation.checks.length} registros/assertions; ${review.results.length} testes de revisão |
| Navegação corrigida | ${nav.checks.length} verificações reais de roda, clique, drag, múltiplos focos, viewport e Campus |
| NPC/Front-end | ${routine.checks.length} testes de ciclo real de seis ações, blink, freeze/resume, sidebar e click-outside |
| Ambiente/Presence/ASK | ${life.checks.length} testes; permissão dentro da Room, pausa/retomada e reduced-motion |
| Recursos/instancing | ${profile.checks.length} testes incluindo sete trocas de perfil, oito instâncias de porta por material e planta sem matrizes zeradas |
| Meteoro | Evento raro observado com relógio real, dentro do frustum do Panorama, desaparece e não altera Command |

Evidências e logs em \`review/sector-alpha/\`, incluindo \`final-checks.json\`, \`final-browser-qa.json\`, \`regression/run.json\`, \`qa/final-*.log\`. O harness histórico do Bloco 02 recebe apenas a confirmação de pausa já aprovada. Harness de fundação abre agora o seletor secundário, porque o clique normal deve ciclar modos. Harness de instancing aponta para o kit botânico substituído; checks de recursos/Core continuam. Scripts e resultados históricos permanecem preservados.

## Bugs reproduzidos e corrigidos

- Tags traseiras ocultas: limite arbitrário de 42 m removido, com frustum e limites de tela mantidos.
- Zoom-out praticamente sem espaço: enquadramento por aspect ratio e limites de zoom por modo. Na reprodução anterior havia apenas 0,63 m; QA atual confirma aumento acima de 4 m com cinco movimentos de roda e clamp ao aproximar.
- Clique em mobiliário da própria Room voltava para Focus: seleção repetida não navega; drag não dispara seleção.
- Roda durante o voo interrompia o destino: câmera e target convergem juntos, com controles temporariamente desabilitados. Trocas rápidas terminam na última Room selecionada.

\`navigation-before-fix.json\` conserva quatro cenários falhando antes da alteração. \`navigation-qa.json\` registra o resultado corrigido. Focus/Enter/Back, trabalho em background, Campus e nove estados Presence são cobertos novamente pela regressão.

## Performance real

${perf.results[0].backend}. Chrome headless com GPU auto; 300 frames por vista após aquecimento, sem outro harness de navegador concorrente. Aplicação Vite real; não é benchmark Tauri/device. Sessão sem controle térmico, médias sujeitas a drift. Comparações anteriores têm câmera/layout distintos e não demonstram ganho causal global.

| Resolução | Perfil | Vista | FPS médio | p95 ms | GL draws/frame | Triângulos/frame |
| --- | --- | --- | --- | --- | --- | --- |
${rows}

GL submissions incluem cena, sombra, transmissão, reflexão e pós-processamento. \`renderer.calls\` é telemetria da vista e não substitui esse total. HIGH preserva materiais/efeitos e continua caro, sobretudo em 2560×1440. Nenhum downgrade automático ou meta arbitrária de 60 FPS foi aplicada.

Materiais únicos em cena: ${range('uniqueMaterials')}; objetos de textura: ${range('uniqueTextureObjects')}; geometria estimada ${range('approxGeometryMiB')} MiB; texturas RGBA+mips estimadas ${range('approxTextureMiB')} MiB. Recursos de GPU estabilizados em sete trocas de perfil. Essas estimativas não incluem toda VRAM, buffers de efeitos/sombra/driver; JS heap em cada amostra está no JSON. Material batching, instancing de corredores/folhas/vegetação e culling evitam duplicação desnecessária. O Agent mantém malha/rig canônicos e ainda contribui muitas chamadas.

## Custo por efeito

HIGH, Panorama 1440×900: remoção de um efeito por vez, 180 frames após 35 de aquecimento. Valores não são timings GPU isolados, não são aditivos e resultados negativos são ruído/drift, não benefício do efeito. Baseline repetido explicita a variação.

| Removido | FPS médio | ms médio | Baseline − amostra, ms | Objetos ocultos |
| --- | --- | --- | --- | --- |
${effectRows}

O vidro tem a maior redução observada nesta sessão: overdraw/transmissão e passes de reflexão são os principais gargalos, junto de resolução e quantidade de draws. AO/bloom/environment variam com custo do restante da cadeia; amostras únicas não permitem atribuição causal precisa. Instancing das portas reduz 32 draws principais para quatro, preservando a geometria; evidência anterior em \`performance-before-door-instancing.json\`, sem controle experimental equivalente.

PARTICLES e PROPULSION omitem sua geometria/shader; não removem os callbacks de apresentação. NPC_GEOMETRY omite desenhos dos dois NPCs, mantendo clocks/CPU: custo de decisão operacional não existe nessa rotina e custo CPU não foi isolado. METEOR_INACTIVE ocorreu com meteoro invisível; não qualifica custo do traço ativo, que ocupa apenas 1,7 s a cada 83 s. Não foi inventado custo numérico para esses componentes. Métrica bruta completa em \`effect-costs.json\`.

## Capturas e limites

Dez capturas principais 2560×1440: Panorama, habitat, praça, Núcleo, vegetação, corredor exterior/interior, Focus/drawer, Centro de Comando e close do Agent. Capturas adicionais: perfis, permissão/pausa, viewports e meteoro. Vídeo real do ciclo dos Agents em \`video/command-routines.webm\`. Comparação antes/depois e target em \`comparison.html\`; target é referência, não captura do app.

Falhas intermediárias preservadas: harness inicialmente presumiu NPC no Campus; ajustado para ausência intencional. Uma execução durante publicação do novo GLB de porta encontrou 404; asset publicado e teste repetido após estabilizar. Vite ficou indisponível em uma tentativa de performance; servidor local restabelecido e medição completa repetida. Logs de falhas não foram convertidos em PASS histórico.

O resultado continua abaixo da riqueza do benchmark em piso, vegetação, cascos, indireta/reflexos e quatro interiores simplificados. Esta versão comprova o pipeline e integração local, fica para avaliação do usuário e não autoriza próximo bloco funcional.
`);console.log(JSON.stringify({report:'docs/QA_SECTOR_ALPHA_PASS.md',unitCount,regressionChecks:rr.reduce((s,r)=>s+r.checks.length,0)}));
