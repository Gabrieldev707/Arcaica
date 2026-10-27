# QA — Centro de Comando / Final Art Pass

03/10/2026. Evidência desta etapa em `review/final-art-command`; o checkpoint anterior foi preservado como baseline. Não é PASS retroativo de outra etapa.

## Validação executada

- Build TypeScript/Vite e lint: exit 0. Build mantém aviso de bundle principal >500 kB (não é erro; ~1,40 MB / ~398 kB gzip).
- Controllers aprovados: 16 testes Núcleo + 14 Rooms = 30, todos PASS.
- Regressão no Chrome GPU auto: Blocos 01/02/03 com 27 / 29 / 37 checks, exit 0 em todos. Reports individuais anexados.
- Integração 3D: 20 registros de teste/captura, sem erros ou requests externos.
- QA específico de sala: 15 registros, 12 screenshots. Mesh do Agent selecionável; órbita não vira clique; 1000/1440/1920 px sem overflow; períodos do dia; PERFORMANCE desliga apenas reflexão conforme comportamento existente; permissão de outra Room permanece WAITING e seu aviso aparece no Centro de Comando; Campus preservado.
- Assets: cinco GLBs parseados no Three, eixos/bounds/unidades e animação reais, UV/texturas locais/PBR de piso/tecido/folhas exportados, três displays específicos, AO de vértice presente. 14 arquivos protegidos verificados por SHA-256 idênticos.
- Capturas finais: 10 PNGs reais do app a 2560×1440, preset HIGH. Câmera DEV apenas para enquadramentos adicionais; nenhum write no Core. Idle com reduced motion e com movimento observado; faces IDLE/WORKING reais.
- Erros do navegador e chamadas externas: zero em cada suite. Sem serviços/LLMs reais, novas Rooms, entidades, controllers ou Bloco 04.

## Performance medida

Chrome headless, GPU auto; 300 frames per view, active idle, no concurrent browser QA. Not native Tauri qualification.

Cada cenário amostra 300 frames, após warm-up, com idle ativo. Resolução/preset iguais ao baseline. Nenhum outro QA de navegador simultâneo. Não houve redução automática de qualidade ou resolução para atingir FPS.

| Cenário | FPS médio antes → final | p95 ms final | Draw calls frame completo | Triângulos frame completo | Materiais/texturas únicos | Geometria/texturas MiB aprox. |
| --- | --- | --- | --- | --- | --- | --- |
| 1440×900 / BALANCED / PANORAMA | 44.2 → 43.4 | 33.4 | 486 | 1.026.096 | 197 / 27 | 19.4 / 84.2 |
| 1440×900 / BALANCED / ROOM | 31.7 → 37.2 | 33.5 | 397 | 1.240.986 | 198 / 30 | 19.4 / 92.2 |
| 2560×1440 / BALANCED / PANORAMA | 27.8 → 32.6 | 33.5 | 486 | 1.026.096 | 197 / 27 | 19.4 / 84.2 |
| 2560×1440 / BALANCED / ROOM | 18.3 → 19.5 | 66.7 | 397 | 1.240.986 | 198 / 30 | 19.4 / 92.2 |
| 2560×1440 / HIGH / PANORAMA | 27.6 → 30.5 | 33.5 | 486 | 1.026.096 | 197 / 27 | 19.4 / 84.2 |
| 2560×1440 / HIGH / ROOM | 21.6 → 18.1 | 66.8 | 397 | 1.240.986 | 198 / 30 | 19.4 / 92.2 |

Backend informado pelo WebGL: ANGLE (AMD, AMD Radeon (TM) Graphics (0x000015E7) Direct3D11 vs_5_0 ps_5_0, D3D11).

As duas séries são observações locais, não um experimento controlado de otimização. Variações de clock/carga/temperatura da GPU podem afetar FPS; por exemplo, o Panorama HIGH desta série foi mais rápido que BALANCED. Não atribuir toda a diferença de FPS a uma única alteração visual.

Draw calls/triângulos acima contam submissões GL reais, incluindo sombra e reflexão. `renderer.info` isolado tem números menores e não representa o custo total. Memória: bytes de atributos geométricos + estimativa RGBA das texturas com mipmaps; exclui driver, sombras, ambientes e render targets. Heap JS 83.6–116.8 MiB; não é VRAM.

Gargalos observáveis: sombra de alta resolução, reflexão planar que repassa a cena e batches estáticos com bounds amplos. Maior resolução aumenta tempo por frame. A qualidade final tem custo real; não constitui qualificação 60 FPS ou aprovação de performance. Vegetação/sombras/reflexos continuam candidatos a otimização posterior medida, sem descartar o acabamento aprovado.

## Revisão visual e limites

Vistas examinadas no app: câmera padrão, frontal, detalhes de materiais, panorama, praça, Focus e close do Agent. Folhas curvas substituem hastes/folhas rígidas; cadeiras têm tecido, perfil contínuo e detalhes; estrutura, móveis, metal, vidro e LEDs têm respostas diferentes. Telas mostram contexto aprovado em vez de barras fictícias. Holograma está orientado para o enquadramento frontal. Reflexo do piso usa todos os mapas PBR e luz foi equilibrada para volume. Sombra ambiente radial sob cada Agent presente reforça seu contato com o piso, sem render target/passe extra da cena; é uma aproximação visual documentada.

Diferenças em relação às pranchas e decisão sobre a escala de apresentação do Agent estão em `COMMAND_CENTER_FINAL_ART.md`. Vidro, vegetação, GI e holograma têm simplificações de tempo real. Aprovação estética e decisão de viabilidade continuam com o usuário; não declaramos reprodução perfeita/100% equivalente à concept sheet. Qualificação nativa Tauri não executada.

Esta entrega fecha o passe visual para revisão. A ordem confirmada é sala primeiro, Núcleo funcional depois. O segundo prompt não foi implementado durante este acabamento. Nenhuma alteração funcional foi iniciada.
