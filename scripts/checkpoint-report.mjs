import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root='review/checkpoint-visual';const perf=JSON.parse(await readFile(`${root}/performance.json`,'utf8'));
assert.equal(JSON.parse(await readFile(`${root}/regression-run.json`,'utf8')).passed,true);
for(const file of ['browser-qa','room-functional-qa']){const qa=JSON.parse(await readFile(`${root}/${file}.json`,'utf8'));assert.deepEqual(qa.errors,[]);assert.deepEqual(qa.external,[]);}
assert.ok(perf.results.every(r=>r.fullFrameMedianDrawCalls>0&&r.fullFrameMedianTriangles>0&&r.samples===300));
const rows=perf.results.map(r=>`| ${r.width}×${r.height} | ${r.preset} | ${r.mode} | ${r.meanFps.toFixed(1)} | ${r.p95Ms.toFixed(1)} | ${r.fullFrameMedianDrawCalls} | ${r.fullFrameMedianTriangles.toLocaleString('pt-BR')} |`).join('\n');
const data=`# QA — checkpoint final de viabilidade visual

Data: 03/10/2026. Escopo restrito a Centro de Comando, Agent canônico e habitat/redoma/praça. Não há Bloco 04, provider real ou nova funcionalidade. Revisão estética do usuário pendente.

## Verificações executadas

| Verificação | Resultado |
|---|---|
| Blender 5.2.2 LTS → GLB → R3F | PASS; fontes editáveis locais, manifesto e GLBs sem decoder/CDN |
| Build final | PASS: TypeScript + Vite; bundle 1.399,27 kB / gzip 395,99 kB. Aviso de chunk >500 kB permanece. |
| Lint | PASS |
| Núcleo | 16/16 testes de engine/contratos |
| Rooms | 14/14 testes de controller/contratos |
| Arquivos de comportamento protegidos | 14 hashes SHA-256 idênticos |
| Escala/orientação/animação/assets | 5 GLBs importados pelo GLTFLoader; escala Y-up, nove faces, pivôs, Hover e AO COLOR_0 verificados |
| Blocos 01–03, navegador | 27 + 29 + 37 verificações; sem erros e sem chamadas externas |
| Integração visual | 20 registros: quatro estágios comparativos, câmera estável durante Presence, seleção do Agent, idle/reduced motion, Campus e permissão |
| QA funcional adicional da sala | 15 registros / 12 capturas: click real no Agent, orbit, tamanhos 1440/1920/1000, períodos, reflexo/preset, permissão de outra Room e Campus |
| Capturas finais | 10 screenshots reais 2560×1440, Alto, app/Canvas/UI visíveis; nenhuma imagem de Blender/concept usada como screenshot final |
| Runtime externo durante QA | Zero requests externos; adapters/mocks continuam substituíveis |

Fluxos verificados: Panorama → Focus/drawer → Enter Room → operação local → Back; execução e permissões continuam em background; ALLOW/ASK/DENY/emergency pause continuam nos contratos aprovados. Renderer só projeta o Core. Câmera de inspeção DEV não altera estado operacional.

## Performance real observada

Chrome headless, WebGL2/ANGLE **AMD Radeon (TM) Graphics / D3D11**, Windows. Idle ativo; 300 frames por vista após aquecimento. Sem outro navegador de QA concorrente. Não é qualificação de Tauri nativo nem teste prolongado/thermal. Outras aplicações do host não foram encerradas.

| Viewport | Preset | Vista | FPS médio | p95 frame ms | Draw calls frame completo | Triângulos submetidos/frame |
|---|---|---|---:|---:|---:|---:|
${rows}

GL.drawElements/Arrays/Instanced foram contados pelo harness, incluindo sombras e reflexo. Esse contador foi removido ao terminar cada amostra; não foi incorporado ao produto. O renderer.info sozinho indicou 252 calls / 497.276 triângulos no Panorama e 76 / 344.578 na sala, mas não representa os passes completos.

190 materiais únicos no mundo; 191 com piso refletor. 26 texturas alocadas no Panorama e 31 na sala. Geometria estimada: 17,75–17,76 MiB. Texturas comuns RGBA + mipmaps estimadas: 73–78,33 MiB. Heap JS observado: 86,7–104,9 MiB. Não somar esses números como VRAM total: ambiente/PMREM, render targets, shadow maps, driver e overhead ficam fora da estimativa de textura. O buffer de desenho deste Chrome usa DPR 1; o preset Alto aumenta sombras para 4096 e reflexo para 512, enquanto Balanceado usa 2048/256. DPR de até 2 em outros dispositivos não foi qualificado.

Uma série anterior, sem instrumentação de draw calls, observou 39,7/33,5 FPS (Panorama/sala em 1440), 25,2/21,7 (2560 Balanceado) e 31,1/21,0 (2560 Alto). Ambas as séries ficam disponíveis, sem escolher o melhor valor como garantia. Valores antigos de 60 FPS, coletados com movimento reduzido e janela menor, não são comparação controlada com este checkpoint.

Gargalos principais: passes de shadow/reflexo redesenham geometria; batching por material dá a algumas meshes estáticas bounds extensos, limitando culling; grandes superfícies transparentes causam overdraw; reflexão planar acrescenta render targets/pass; clearcoat do Agent e mapas PBR elevam shader/memória. A sala em 2560 continua próxima de 18–22 FPS nesta GPU integrada. Nenhuma redução silenciosa de qualidade foi aplicada para esconder esse custo.

## Evidências

Galeria: [antes/depois + capturas](../review/checkpoint-visual/comparison.html). Principais PNGs:

- [Centro de Comando](../review/checkpoint-visual/screenshots/command-2560.png)
- [Centro — frontal](../review/checkpoint-visual/screenshots/command-front-2560.png)
- [Materiais e holograma](../review/checkpoint-visual/screenshots/command-materials-2560.png)
- [Agent — IDLE](../review/checkpoint-visual/screenshots/agent-idle-2560.png)
- [Agent — WORKING](../review/checkpoint-visual/screenshots/agent-working-2560.png)
- [Praça/Núcleo](../review/checkpoint-visual/screenshots/plaza-2560.png)
- [Nave/redoma completa](../review/checkpoint-visual/screenshots/panorama-2560.png)
- [Focus e drawer](../review/checkpoint-visual/screenshots/focus-2560.png)

JSONs reproduzíveis em review/checkpoint-visual: browser-qa, assets-qa, integration-qa, room-functional-qa, regression-01/02/03, regression-run, performance e performance-initial. Build/export logs e baseline anterior preservados nessa pasta.

Diferenças frente às fichas, decisões de escala/vidro/vegetação, procedência NASA e pipeline: [VISUAL_VIABILITY_CHECKPOINT](VISUAL_VIABILITY_CHECKPOINT.md). O resultado passou QA técnico; isso não equivale à aprovação estética. A decisão de continuar a Arcádia permanece com o usuário.
`;
await writeFile('docs/QA_VISUAL_VIABILITY_CHECKPOINT.md',data);
console.log('QA report generated from measured performance.');
