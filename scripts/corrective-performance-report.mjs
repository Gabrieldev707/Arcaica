import {readFile,writeFile} from 'node:fs/promises';
const root='review/corrective-visual/performance',p=JSON.parse(await readFile(root+'/profiles/measurements.json','utf8')),hi=JSON.parse(await readFile(root+'/high-2560/measurements.json','utf8')),effects=JSON.parse(await readFile(root+'/effects/effect-costs.json','utf8')),before=JSON.parse(await readFile('review/corrective-visual/before/performance/measurements.json','utf8'));
const names={panorama:'Panorama','room-0':'Command','room-1':'Laboratório','room-2':'Oficina','room-3':'Academia','room-4':'Ateliê',agents:'Agent Bay'},n=v=>v.toFixed(1);
const rows=Object.entries(names).map(([id,name])=>{const rows=p.results.filter(r=>r.roomId===id),b=rows.find(r=>r.profile==='BALANCED');return `| ${name} | ${['HIGH','BALANCED','PERFORMANCE'].map(profile=>n(rows.find(r=>r.profile===profile).meanFps)).join(' | ')} | ${n(b.p95Ms)} | ${b.medianDrawCalls} | ${b.medianSubmittedTriangles.toLocaleString('pt-BR')} |`;});
const memory=p.results.map(r=>r.rendererSnapshot),max=k=>Math.max(...memory.map(m=>m[k]??0)),min=k=>Math.min(...memory.map(m=>m[k]??0));
let doc=`# Arcádia — performance do passe corretivo visual, 05/10/2026

Aplicação real R3F em Vite DEV, Chrome headless com GPU. Backend observado: **${p.results[0].backend}**. Viewports físicos/DPR 1; 20 frames de warmup e 180 frames de medição por caso. Browser QA pesado não foi executado em paralelo com estas medições. Máquina compartilhada; não é teste de GPU isolada ou executável desktop empacotado.

## 1440×900 — 21 amostras, sete vistas e três perfis

| Vista | HIGH FPS | BALANCED FPS | PERFORMANCE FPS | BALANCED p95 ms | BALANCED draw calls/frame | BALANCED triângulos submetidos/frame |
|---|---:|---:|---:|---:|---:|---:|
${rows.join('\n')}

HIGH e BALANCED não atingem 60 FPS nesta máquina. **Não houve downgrade automático**: artProfiles.ts, AO, bloom, environment, sombras e transmissão mantêm os valores do início da tarefa. PERFORMANCE é a escolha explícita já existente, não uma alteração silenciosa deste passe.

## 2560×1440 — HIGH, três vistas críticas

| Vista | FPS | p95 ms | Draw calls/frame | Triângulos submetidos/frame |
|---|---:|---:|---:|---:|
${hi.results.map(r=>`| ${names[r.roomId]} | ${n(r.meanFps)} | ${n(r.p95Ms)} | ${r.medianDrawCalls} | ${r.medianSubmittedTriangles.toLocaleString('pt-BR')} |`).join('\n')}

## Comparação observada com task-start — BALANCED 1440×900

| Vista | Antes FPS | Passe FPS | Antes/passe draw calls | Antes/passe triângulos |
|---|---:|---:|---:|---:|
${before.results.map(b=>{const a=p.results.find(r=>r.roomId===b.roomId&&r.profile==='BALANCED');return `| ${names[b.roomId]} | ${n(b.meanFps)} | ${n(a.meanFps)} | ${b.medianDrawCalls}/${a.medianDrawCalls} | ${b.medianSubmittedTriangles.toLocaleString('pt-BR')}/${a.medianSubmittedTriangles.toLocaleString('pt-BR')} |`;}).join('\n')}

FPS caiu nas amostras posteriores; a queda está registrada, não normalizada. Draw calls aumentaram aproximadamente 1–2% nas três vistas e os triângulos submetidos caíram ligeiramente. Essas duas sessões distantes no tempo não isolam custo causal do passe: câmera e perfil equivalentes, mas fase da coreografia/culling, warmup, carga/estado do dispositivo variam. Não se alega ganho de performance. Baseline original preservado.

## Retirada temporária de um efeito — HIGH Panorama 1440×900

35 frames de aquecimento +180 frames por retirada; cada configuração restaurada antes da próxima. Valores são sensibilidade de frame completo, não ms GPU exclusivos nem custos somáveis. Ordem e drift importam: FULL repetido varia de ${n(effects.results[0].meanFps)} para ${n(effects.results.at(-1).meanFps)} FPS.

| Retirada | FPS | p95 ms | Objetos ocultados |
|---|---:|---:|---:|
${effects.results.map(r=>`| ${r.effect} | ${n(r.meanFps)} | ${n(r.p95Ms)} | ${r.hidden} |`).join('\n')}

Todos os casos mantiveram Command byte-idêntico durante a medição. A retirada de vidro foi a maior melhora observada; ela inclui perda de superfícies e passes de transmissão. Sombras, environment e Agents também tiveram custo relevante. AO/bloom são passes em tela; telas e vegetação tiveram efeito menor nesta amostra. SHADERS ficou dentro/abaixo da faixa de variação do FULL: não se conclui que retirar shaders melhora a performance. Valores negativos ou melhorias pequenas não são estimativas causais confiáveis.

## Inventário e memória aproximada

Inventário da scene, incluindo objetos atualmente ocultos: ${min('uniqueMaterials')}–${max('uniqueMaterials')} materiais únicos, ${min('uniqueTextureObjects')}–${max('uniqueTextureObjects')} objetos de textura, ${min('textures')}–${max('textures')} texturas registradas no renderer. Buffers de geometria estimados: ${n(min('approxGeometryMiB'))}–${n(max('approxGeometryMiB'))} MiB; imagens/mips estimados: ${n(min('approxTextureMiB'))}–${n(max('approxTextureMiB'))} MiB. Heap JS amostrado: ${n(Math.min(...p.results.map(r=>r.jsHeapMiB)))}–${n(Math.max(...p.results.map(r=>r.jsHeapMiB)))} MiB.

Não são medidas de VRAM. Não incluem adequadamente render targets AO/bloom/reflexão/transmissão, shadow maps, packing/driver ou cache de assets. Draw calls/triângulos medidos interceptam as quatro submissões GL durante frames completos e incluem passes auxiliares, sombras e reflexões; o snapshot gl.info pode ser de um único passe e não substitui essa contagem.

## Medidas sustentáveis deste passe

Props estáticos dos novos kits agrupados por material preservando pivots; nove GLBs locais, sem decoder/CDN. Bay reutiliza uma textura/material de display em cinco monitores e só redesenha quando Presence muda. Sweep dos monitores usa uniforms, não CanvasTexture por frame. Duas borboletas num InstancedMesh, sem novas luzes/entidades. Portas são instanced. Perfis/fidelidade originais preservados.

A última iteração de contorno/corpo das borboletas mantém um draw call e nenhuma textura, acrescentando apenas 36 triângulos no total das duas instâncias; as 24 amostras acima são da integração imediatamente anterior a esse microajuste. Verificação posterior focada e custos atuais estão registrados separadamente. Nenhum resultado antigo foi convertido em medida nova.

## Gargalos e limites

Transmissão/reflexão e shadow passes dominam a pressão observada. O Panorama HIGH chegou a ${Math.max(...p.results.map(r=>r.medianDrawCalls))} draw calls e ${(Math.max(...p.results.map(r=>r.medianSubmittedTriangles))/1e6).toFixed(2)} milhões de triângulos submetidos/frame. Muitas famílias de materiais/meshes do kit e variantes dos Agents aumentam state changes. Bundle JS grande (1.64 MB, 488 KB gzip), sem novo passe estrutural de code splitting.

Não reduzir vidro/sombras silently para perseguir FPS. Otimização mais ampla de lighting/reflection/static batching e material pooling exige um passe medido próprio, mantendo qualidade perceptível e arquivos protegidos. Nenhuma próxima etapa foi iniciada.
`;
const post=JSON.parse(await readFile(root+'/post-butterfly/measurements.json','utf8'));
doc=doc.replace('## Gargalos e limites',`## Verificação após a última iteração das borboletas

Nova sessão real, mesmos 20/180 frames, Panorama 1440×900. Draw calls iguais aos da integração anterior. Variação de FPS entre sessões não comprova otimização: a alteração de geometry foi pequena e nenhum efeito foi reduzido.

| Perfil | FPS | p95 ms | Draw calls | Triângulos submetidos |
|---|---:|---:|---:|---:|
${post.results.map(r=>`| ${r.profile} | ${n(r.meanFps)} | ${n(r.p95Ms)} | ${r.medianDrawCalls} | ${r.medianSubmittedTriangles.toLocaleString('pt-BR')} |`).join('\n')}

26 amostras de perfis no total, mais 11 casos de retirada de efeitos. Receipts em performance/profiles, high-2560, post-butterfly e effects.

## Gargalos e limites`).replace('silently','silenciosamente');
await writeFile('docs/PERFORMANCE_CORRECTIVE_VISUAL.md',doc);
