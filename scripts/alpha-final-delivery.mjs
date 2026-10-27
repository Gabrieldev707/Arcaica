import {readFile, writeFile, stat} from 'node:fs/promises';
import {resolve, relative, join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

// Read existing final evidence only. Never invokes capture, QA, Blender or the app.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const evidence = join(root, 'review/alpha-final');
const docs = ['ALPHA_FINAL_PASS.md', 'QA_ALPHA_FINAL.md', 'PERFORMANCE_ALPHA_FINAL.md'];
const videos = ['visual-walkthrough.webm', 'command-routines.webm', 'airlock-proximity.webm'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
const url = value => value.split('/').map(encodeURIComponent).join('/');
const exists = async path => {try {return (await stat(path)).isFile();} catch (error) {if (error.code === 'ENOENT') return false; throw error;}};
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const capture = await json(join(evidence, 'capture.json'));
if (!Array.isArray(capture.shots) || capture.shots.length !== 16) throw new Error('Expected exactly 16 final capture records; inspect capture.json.');
const names = new Set();
const shots = [];
for (const shot of capture.shots) {
  if (!/^[a-z0-9-]+$/.test(shot.name) || names.has(shot.name)) throw new Error(`Invalid/duplicate shot name: ${shot.name}`);
  names.add(shot.name);
  const after = `screenshots/${shot.name}.png`;
  if (!await exists(join(evidence, after))) throw new Error(`Missing capture: ${after}`);
  const before = `before/screenshots/${shot.name}.png`;
  shots.push({...shot, after, before: await exists(join(evidence, before)) ? before : null});
}
for (const doc of docs) if (!await exists(join(root, 'docs', doc))) throw new Error(`Final report not ready: docs/${doc}`);
for (const video of videos) if (!await exists(join(evidence, 'video', video))) throw new Error(`Missing final video: ${video}`);
if (!await exists(join(evidence, 'approved-target.png'))) throw new Error('Missing approved-target.png');

const performance = [];
for (const file of ['performance.json', 'interior-performance.json']) {
  if (!await exists(join(evidence, file))) continue;
  const data = await json(join(evidence, file));
  performance.push({file, scope: data.scope || 'Consultar os dados brutos.', rows: Array.isArray(data.results) ? data.results : []});
}
const number = value => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('pt-BR', {maximumFractionDigits:2}) : '—';
const tables = performance.map(group => `<section><h2>${group.file === 'performance.json' ? 'Performance · Panorama / Command' : 'Performance · interiores e preview'}</h2><p>${esc(group.scope)}</p><p>Perfis manuais HIGH / BALANCED / PERFORMANCE. Métricas existentes, sem nova medição ou classificação por esta galeria.</p><div class="table-scroll"><table><thead><tr><th>Resolução</th><th>Perfil</th><th>Vista</th><th>FPS médio</th><th>P95 ms</th><th>Draws completos</th><th>Triângulos completos</th></tr></thead><tbody>${group.rows.map(row => `<tr><td>${esc(row.width)} × ${esc(row.height)}</td><td>${esc(row.preset)}</td><td>${esc(row.mode)}</td><td>${number(row.meanFps)}</td><td>${number(row.p95Ms)}</td><td>${number(row.fullFrameMedianDrawCalls)}</td><td>${number(row.fullFrameMedianTriangles)}</td></tr>`).join('')}</tbody></table></div><a href="${url(group.file)}">Abrir dados brutos</a></section>`).join('');
const title = name => name.replace(/^final-/, '').replaceAll('-', ' ');
const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arcádia · Alpha Final · revisão visual</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0b1118;color:#e5edf3;font:16px/1.65 'Segoe UI',system-ui,sans-serif}main{max-width:1560px;margin:auto;padding:32px}h1{font-size:clamp(26px,4vw,42px);line-height:1.15;margin:10px 0}h2{font-size:23px}p,small{color:#b9c7d2}a{color:#a8deef}button,input{font:inherit}button{cursor:pointer}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #b3ecff;outline-offset:4px}.eyebrow{letter-spacing:.13em;font-size:12px}.note{padding:18px 22px;border:1px solid #526272;border-radius:12px;background:#17212c}.links{display:flex;gap:12px 25px;flex-wrap:wrap;margin:18px 0}.viewer{position:relative;aspect-ratio:16/9;background:#030608;border:1px solid #445566;border-radius:12px;overflow:hidden}.viewer img{position:absolute;width:100%;height:100%;object-fit:contain}.viewer .before{clip-path:inset(0 50% 0 0)}.labels{position:absolute;inset:12px 14px auto;display:flex;justify-content:space-between;pointer-events:none}.labels span{background:#111e2eee;color:#fff;padding:4px 10px;border-radius:5px;font-size:12px}.compare-controls{display:flex;gap:14px;align-items:center;margin:15px 0}.compare-controls input{flex:1;min-width:80px;accent-color:#a8deef}.details{min-height:66px;margin:0 0 18px}.thumbnails{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.shot{padding:0;text-align:left;border:1px solid #425363;border-radius:9px;overflow:hidden;background:#131f2b;color:#dfeaf3}.shot[aria-pressed=true]{outline:3px solid #a8deef;outline-offset:1px}.shot img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}.shot span{display:block;padding:8px 11px;font-size:14px;text-transform:capitalize}section{margin-top:36px;border-top:1px solid #334452;padding-top:22px}.table-scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:14px}td,th{text-align:left;border-bottom:1px solid #344452;padding:10px;white-space:nowrap}.video-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}figure{margin:0}video{width:100%;aspect-ratio:16/9;background:#000}figcaption{font-size:14px;margin-top:9px}footer{margin-top:40px;color:#b9c7d2;font-size:13px}@media(max-width:850px){main{padding:18px}.thumbnails{grid-template-columns:repeat(2,minmax(0,1fr))}.video-grid{grid-template-columns:1fr}.compare-controls{flex-wrap:wrap}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
</style></head><body><main>
<header><div class="eyebrow">ARCÁDIA · SETOR ALPHA · 04 OUT 2026</div><h1>Passe final para revisão visual</h1><p>16 capturas reais · 2560 × 1440 · três vídeos locais. Extraia o pacote inteiro para manter os arquivos vinculados.</p></header>
<div class="note">A direção canônica e as referências aprovadas prevalecem. Esta entrega não declara fidelidade visual de 100% ao benchmark nem aprovação estética. Laboratório e Ateliê mantêm interiores simplificados; HIGH e BALANCED são escolhas manuais. A continuidade dos Blocos 01–03 e suas verificações são descritas nos relatórios, sem novo veredito desta galeria.</div>
<nav class="links" aria-label="Relatórios e referência"><a href="approved-target.png">Target aprovado · imagem original</a>${docs.map(doc => `<a href="../../docs/${doc}">${esc(doc.replace('.md',''))}</a>`).join('')}<a href="capture.json">Registro das capturas</a></nav>
<div class="viewer"><img id="after" src="${url(shots[0].after)}" alt="Captura atual: ${esc(title(shots[0].name))}"><img id="before" class="before" ${shots[0].before ? `src="${url(shots[0].before)}"` : 'hidden'} alt="Captura preservada do passe anterior"><div class="labels"><span id="before-label">Anterior preservado</span><span>Alpha Final</span></div></div>
<div class="compare-controls"><label for="slider">Antes / depois</label><input id="slider" type="range" min="0" max="100" value="50" aria-valuetext="50% da imagem anterior"><a id="open-image" href="${url(shots[0].after)}">Abrir imagem original</a></div>
<div class="details" aria-live="polite"><strong id="caption">${esc(title(shots[0].name))}</strong><p id="detail">${esc(shots[0].detail)}</p><small id="comparison-note"></small></div>
<nav class="thumbnails" aria-label="Todas as 16 capturas">${shots.map((shot, i) => `<button type="button" class="shot" data-index="${i}" aria-pressed="${i===0}"><img loading="lazy" src="${url(shot.after)}" alt="${esc(title(shot.name))}"><span>${esc(title(shot.name))}</span></button>`).join('')}</nav>
<noscript><p>A seleção e o slider exigem JavaScript local. As 16 imagens permanecem visíveis acima; abra os arquivos na pasta screenshots para tamanho original.</p></noscript>
<section><h2>Vídeos reais preservados</h2><div class="video-grid">${videos.map((file, i) => `<figure><video controls preload="none" src="video/${file}" aria-label="${['Percurso visual','Rotinas no Command','Porta por proximidade'][i]}"></video><figcaption><a href="video/${file}">${['Percurso visual','Rotinas no Command','Porta por proximidade'][i]}</a></figcaption></figure>`).join('')}</div></section>
${tables || '<section><h2>Performance</h2><p>Nenhuma tabela de medições encontrada na geração. Consulte o relatório de performance; não inferir resultados a partir das capturas.</p></section>'}
<section><h2>Proveniência e limites</h2><p>O slider usa somente capturas anteriores preservadas em before/screenshots. Iluminação, estado, pose e enquadramento podem diferir; a comparação não é um diff de pixels controlado. As câmeras DEV estão identificadas no registro de cada captura.</p><p>O incidente de sobrescrita de 28 saídas históricas do Foundation QA está registrado em <a href="legacy-output-incident.json">legacy-output-incident.json</a> e no relatório final de QA. Ele não deve ser omitido nem transformado em PASS retroativo.</p><p>Este material serve à revisão. Não é instalador, aplicação completa ou autorização para implementar funcionalidades ou integrações.</p></section>
<footer>Dados e arquivos locais. Sem CDN, analytics, fetch, captura ou execução de QA pela galeria.</footer></main>
<script>
const shots=${JSON.stringify(shots).replaceAll('<','\\u003c')};
const after=document.getElementById('after'),before=document.getElementById('before'),slider=document.getElementById('slider');
function choose(index){const shot=shots[index];after.src=shot.after;after.alt='Captura atual: '+shot.name;before.hidden=!shot.before;if(shot.before)before.src=shot.before;else before.removeAttribute('src');slider.disabled=!shot.before;document.getElementById('before-label').hidden=!shot.before;document.getElementById('caption').textContent=shot.name.replace(/^final-/,'').replaceAll('-',' ');document.getElementById('detail').textContent=shot.detail+' · '+shot.width+' × '+shot.height;document.getElementById('comparison-note').textContent=shot.before?'Anterior preservado do passe de consolidação; enquadramento, pose e iluminação podem diferir.':'Sem captura anterior equivalente preservada; comparação desativada.';document.getElementById('open-image').href=shot.after;document.querySelectorAll('.shot').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));}
document.querySelectorAll('.shot').forEach(button=>button.addEventListener('click',()=>choose(Number(button.dataset.index))));
slider.addEventListener('input',()=>{before.style.clipPath='inset(0 '+(100-Number(slider.value))+'% 0 0)';slider.setAttribute('aria-valuetext',slider.value+'% da imagem anterior');});choose(0);
</script></body></html>`;

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const filename = await exists(join(evidence, 'comparison.html')) ? `comparison-${stamp}.html` : 'comparison.html';
const output = join(evidence, filename);
await writeFile(output, html, {flag:'wx'});
const summary = {generatedAt:new Date().toISOString(), gallery:relative(root, output).replaceAll('\\','/'), sha256:createHash('sha256').update(html).digest('hex'), captures:shots.length, comparisons:shots.filter(s=>s.before).length, videos, performanceRows:performance.reduce((sum, group)=>sum+group.rows.length,0), scope:'Presentation of existing evidence only; no capture, QA result, or visual acceptance created.'};
await writeFile(join(evidence, `delivery-${stamp}.json`), JSON.stringify(summary,null,2), {flag:'wx'});
console.log(JSON.stringify(summary,null,2));
