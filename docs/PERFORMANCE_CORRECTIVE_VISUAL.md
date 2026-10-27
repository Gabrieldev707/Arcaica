# Arcádia — performance do passe corretivo visual, 05/10/2026

Aplicação real R3F em Vite DEV, Chrome headless com GPU. Backend observado: **ANGLE (AMD, AMD Radeon (TM) Graphics (0x000015E7) Direct3D11 vs_5_0 ps_5_0, D3D11)**. Viewports físicos/DPR 1; 20 frames de warmup e 180 frames de medição por caso. Browser QA pesado não foi executado em paralelo com estas medições. Máquina compartilhada; não é teste de GPU isolada ou executável desktop empacotado.

## 1440×900 — 21 amostras, sete vistas e três perfis

| Vista | HIGH FPS | BALANCED FPS | PERFORMANCE FPS | BALANCED p95 ms | BALANCED draw calls/frame | BALANCED triângulos submetidos/frame |
|---|---:|---:|---:|---:|---:|---:|
| Panorama | 19.1 | 30.3 | 47.8 | 49.8 | 1086 | 1.543.177 |
| Command | 18.4 | 28.8 | 42.9 | 50.1 | 810 | 1.401.626 |
| Laboratório | 24.6 | 25.2 | 46.0 | 50.3 | 621 | 986.168 |
| Oficina | 18.1 | 28.7 | 37.8 | 50.1 | 776 | 1.237.629 |
| Academia | 18.7 | 33.5 | 36.5 | 34.0 | 862 | 1.323.341 |
| Ateliê | 15.0 | 25.9 | 39.9 | 50.1 | 753 | 1.225.367 |
| Agent Bay | 37.9 | 34.1 | 59.7 | 50.1 | 160 | 105.301 |

HIGH e BALANCED não atingem 60 FPS nesta máquina. **Não houve downgrade automático**: artProfiles.ts, AO, bloom, environment, sombras e transmissão mantêm os valores do início da tarefa. PERFORMANCE é a escolha explícita já existente, não uma alteração silenciosa deste passe.

## 2560×1440 — HIGH, três vistas críticas

| Vista | FPS | p95 ms | Draw calls/frame | Triângulos submetidos/frame |
|---|---:|---:|---:|---:|
| Panorama | 12.3 | 117.0 | 1708 | 2.581.229 |
| Command | 9.9 | 133.3 | 1085 | 2.032.214 |
| Agent Bay | 15.9 | 99.9 | 201 | 125.248 |

## Comparação observada com task-start — BALANCED 1440×900

| Vista | Antes FPS | Passe FPS | Antes/passe draw calls | Antes/passe triângulos |
|---|---:|---:|---:|---:|
| Command | 36.7 | 28.8 | 801/810 | 1.413.434/1.401.626 |
| Oficina | 41.1 | 28.7 | 760/776 | 1.245.319/1.237.629 |
| Academia | 40.2 | 33.5 | 845/862 | 1.333.217/1.323.341 |

FPS caiu nas amostras posteriores; a queda está registrada, não normalizada. Draw calls aumentaram aproximadamente 1–2% nas três vistas e os triângulos submetidos caíram ligeiramente. Essas duas sessões distantes no tempo não isolam custo causal do passe: câmera e perfil equivalentes, mas fase da coreografia/culling, warmup, carga/estado do dispositivo variam. Não se alega ganho de performance. Baseline original preservado.

## Retirada temporária de um efeito — HIGH Panorama 1440×900

35 frames de aquecimento +180 frames por retirada; cada configuração restaurada antes da próxima. Valores são sensibilidade de frame completo, não ms GPU exclusivos nem custos somáveis. Ordem e drift importam: FULL repetido varia de 19.6 para 22.0 FPS.

| Retirada | FPS | p95 ms | Objetos ocultados |
|---|---:|---:|---:|
| FULL | 19.6 | 66.7 | 0 |
| GLASS | 30.6 | 50.0 | 9 |
| SHADOWS | 24.3 | 50.4 | 0 |
| AO | 22.0 | 66.6 | 0 |
| BLOOM | 22.3 | 66.6 | 0 |
| ENVIRONMENT | 24.7 | 50.1 | 0 |
| VEGETATION | 20.1 | 66.7 | 15 |
| SHADERS | 18.4 | 67.1 | 21 |
| SCREENS | 21.0 | 66.7 | 16 |
| AGENTS | 24.4 | 50.4 | 12 |
| FULL_REPEAT | 22.0 | 66.6 | 0 |

Todos os casos mantiveram Command byte-idêntico durante a medição. A retirada de vidro foi a maior melhora observada; ela inclui perda de superfícies e passes de transmissão. Sombras, environment e Agents também tiveram custo relevante. AO/bloom são passes em tela; telas e vegetação tiveram efeito menor nesta amostra. SHADERS ficou dentro/abaixo da faixa de variação do FULL: não se conclui que retirar shaders melhora a performance. Valores negativos ou melhorias pequenas não são estimativas causais confiáveis.

## Inventário e memória aproximada

Inventário da scene, incluindo objetos atualmente ocultos: 382–411 materiais únicos, 39–42 objetos de textura, 43–77 texturas registradas no renderer. Buffers de geometria estimados: 21.3–22.4 MiB; imagens/mips estimados: 99.1–107.1 MiB. Heap JS amostrado: 111.9–146.7 MiB.

Não são medidas de VRAM. Não incluem adequadamente render targets AO/bloom/reflexão/transmissão, shadow maps, packing/driver ou cache de assets. Draw calls/triângulos medidos interceptam as quatro submissões GL durante frames completos e incluem passes auxiliares, sombras e reflexões; o snapshot gl.info pode ser de um único passe e não substitui essa contagem.

## Medidas sustentáveis deste passe

Props estáticos dos novos kits agrupados por material preservando pivots; nove GLBs locais, sem decoder/CDN. Bay reutiliza uma textura/material de display em cinco monitores e só redesenha quando Presence muda. Sweep dos monitores usa uniforms, não CanvasTexture por frame. Duas borboletas num InstancedMesh, sem novas luzes/entidades. Portas são instanced. Perfis/fidelidade originais preservados.

A última iteração de contorno/corpo das borboletas mantém um draw call e nenhuma textura, acrescentando apenas 36 triângulos no total das duas instâncias; as 24 amostras acima são da integração imediatamente anterior a esse microajuste. Verificação posterior focada e custos atuais estão registrados separadamente. Nenhum resultado antigo foi convertido em medida nova.

## Verificação após a última iteração das borboletas

Nova sessão real, mesmos 20/180 frames, Panorama 1440×900. Draw calls iguais aos da integração anterior. Variação de FPS entre sessões não comprova otimização: a alteração de geometry foi pequena e nenhum efeito foi reduzido.

| Perfil | FPS | p95 ms | Draw calls | Triângulos submetidos |
|---|---:|---:|---:|---:|
| HIGH | 23.1 | 50.2 | 1708 | 2.581.301 |
| BALANCED | 36.7 | 33.5 | 1086 | 1.543.213 |

26 amostras de perfis no total, mais 11 casos de retirada de efeitos. Receipts em performance/profiles, high-2560, post-butterfly e effects.

## Gargalos e limites

Transmissão/reflexão e shadow passes dominam a pressão observada. O Panorama HIGH chegou a 1708 draw calls e 2.58 milhões de triângulos submetidos/frame. Muitas famílias de materiais/meshes do kit e variantes dos Agents aumentam state changes. Bundle JS grande (1.64 MB, 488 KB gzip), sem novo passe estrutural de code splitting.

Não reduzir vidro/sombras silenciosamente para perseguir FPS. Otimização mais ampla de lighting/reflection/static batching e material pooling exige um passe medido próprio, mantendo qualidade perceptível e arquivos protegidos. Nenhuma próxima etapa foi iniciada.
