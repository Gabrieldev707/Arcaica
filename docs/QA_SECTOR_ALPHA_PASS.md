# QA — Setor Alpha, 04/10/2026

Entrega para aprovação visual. Build/QA aprovados não equivalem à fidelidade estética de produção. Diferenças em `SECTOR_ALPHA_PASS.md`. Sem Bloco 04, provider real ou controller operacional novo.

## Validação executada

| Verificação | Resultado |
| --- | --- |
| Build de produção e TypeScript | Vite + tsc exit 0; aviso existente de bundle >500 kB preservado |
| Lint | ESLint exit 0 |
| Unit/contratos | 41 testes: nucleus 16, rooms 14, foundation 3, alpha 8 |
| Assets | 19 GLBs parseados, dimensões/Y-up/escala/materiais/animação verificados; 14 hashes de proteção históricos íntegros |
| Proteção do baseline atual | 65 arquivos originais de assets, Blender, Core, contratos e controllers byte-idênticos |
| Bloco 01 | 27 verificações de navegador |
| Bloco 02 | 29 verificações de navegador |
| Bloco 03 | 37 verificações de navegador |
| Fundação glass | 32 registros/assertions; 3 testes de revisão |
| Navegação corrigida | 11 verificações reais de roda, clique, drag, múltiplos focos, viewport e Campus |
| NPC/Front-end | 6 testes de ciclo real de seis ações, blink, freeze/resume, sidebar e click-outside |
| Ambiente/Presence/ASK | 7 testes; permissão dentro da Room, pausa/retomada e reduced-motion |
| Recursos/instancing | 3 testes incluindo sete trocas de perfil, oito instâncias de porta por material e planta sem matrizes zeradas |
| Meteoro | Evento raro observado com relógio real, dentro do frustum do Panorama, desaparece e não altera Command |

Evidências e logs em `review/sector-alpha/`, incluindo `final-checks.json`, `final-browser-qa.json`, `regression/run.json`, `qa/final-*.log`. O harness histórico do Bloco 02 recebe apenas a confirmação de pausa já aprovada. Harness de fundação abre agora o seletor secundário, porque o clique normal deve ciclar modos. Harness de instancing aponta para o kit botânico substituído; checks de recursos/Core continuam. Scripts e resultados históricos permanecem preservados.

## Bugs reproduzidos e corrigidos

- Tags traseiras ocultas: limite arbitrário de 42 m removido, com frustum e limites de tela mantidos.
- Zoom-out praticamente sem espaço: enquadramento por aspect ratio e limites de zoom por modo. Na reprodução anterior havia apenas 0,63 m; QA atual confirma aumento acima de 4 m com cinco movimentos de roda e clamp ao aproximar.
- Clique em mobiliário da própria Room voltava para Focus: seleção repetida não navega; drag não dispara seleção.
- Roda durante o voo interrompia o destino: câmera e target convergem juntos, com controles temporariamente desabilitados. Trocas rápidas terminam na última Room selecionada.

`navigation-before-fix.json` conserva quatro cenários falhando antes da alteração. `navigation-qa.json` registra o resultado corrigido. Focus/Enter/Back, trabalho em background, Campus e nove estados Presence são cobertos novamente pela regressão.

## Performance real

ANGLE (AMD, AMD Radeon (TM) Graphics (0x000015E7) Direct3D11 vs_5_0 ps_5_0, D3D11). Chrome headless com GPU auto; 300 frames por vista após aquecimento, sem outro harness de navegador concorrente. Aplicação Vite real; não é benchmark Tauri/device. Sessão sem controle térmico, médias sujeitas a drift. Comparações anteriores têm câmera/layout distintos e não demonstram ganho causal global.

| Resolução | Perfil | Vista | FPS médio | p95 ms | GL draws/frame | Triângulos/frame |
| --- | --- | --- | --- | --- | --- | --- |
| 1440×900 | PERFORMANCE | PANORAMA | 59.41 | 16.80 | 311 | 621.571 |
| 1440×900 | PERFORMANCE | ROOM | 45.00 | 33.40 | 127 | 424.654 |
| 1440×900 | BALANCED | PANORAMA | 25.79 | 50.20 | 576 | 1.206.795 |
| 1440×900 | BALANCED | ROOM | 22.61 | 66.60 | 531 | 1.447.677 |
| 1440×900 | HIGH | PANORAMA | 24.10 | 50.30 | 1155 | 2.421.040 |
| 1440×900 | HIGH | ROOM | 14.98 | 100.00 | 777 | 2.282.384 |
| 2560×1440 | BALANCED | PANORAMA | 16.48 | 83.30 | 576 | 1.206.795 |
| 2560×1440 | BALANCED | ROOM | 11.94 | 116.80 | 533 | 1.460.767 |
| 2560×1440 | HIGH | PANORAMA | 12.01 | 116.70 | 1155 | 2.421.040 |
| 2560×1440 | HIGH | ROOM | 7.91 | 166.90 | 781 | 2.308.564 |

GL submissions incluem cena, sombra, transmissão, reflexão e pós-processamento. `renderer.calls` é telemetria da vista e não substitui esse total. HIGH preserva materiais/efeitos e continua caro, sobretudo em 2560×1440. Nenhum downgrade automático ou meta arbitrária de 60 FPS foi aplicada.

Materiais únicos em cena: 246.00–248.00; objetos de textura: 48.00–54.00; geometria estimada 19.06–19.07 MiB; texturas RGBA+mips estimadas 139.92–163.92 MiB. Recursos de GPU estabilizados em sete trocas de perfil. Essas estimativas não incluem toda VRAM, buffers de efeitos/sombra/driver; JS heap em cada amostra está no JSON. Material batching, instancing de corredores/folhas/vegetação e culling evitam duplicação desnecessária. O Agent mantém malha/rig canônicos e ainda contribui muitas chamadas.

## Custo por efeito

HIGH, Panorama 1440×900: remoção de um efeito por vez, 180 frames após 35 de aquecimento. Valores não são timings GPU isolados, não são aditivos e resultados negativos são ruído/drift, não benefício do efeito. Baseline repetido explicita a variação.

| Removido | FPS médio | ms médio | Baseline − amostra, ms | Objetos ocultos |
| --- | --- | --- | --- | --- |
| FULL | 25.35 | 39.44 | 0.00 | 0 |
| GLASS | 35.76 | 27.96 | 11.48 | 5 |
| SHADOWS | 28.65 | 34.91 | 4.54 | 0 |
| AO | 24.60 | 40.65 | -1.21 | 0 |
| BLOOM | 27.48 | 36.39 | 3.05 | 0 |
| ENVIRONMENT | 26.41 | 37.87 | 1.57 | 0 |
| VEGETATION | 26.34 | 37.96 | 1.48 | 17 |
| SHADERS | 27.76 | 36.02 | 3.43 | 19 |
| PARTICLES | 23.13 | 43.24 | -3.80 | 1 |
| PROPULSION | 22.22 | 45.00 | -5.55 | 8 |
| NPC_GEOMETRY | 27.20 | 36.76 | 2.68 | 2 |
| METEOR_INACTIVE | 26.47 | 37.78 | 1.67 | 0 |
| FULL_REPEAT | 26.21 | 38.15 | 1.30 | 0 |

O vidro tem a maior redução observada nesta sessão: overdraw/transmissão e passes de reflexão são os principais gargalos, junto de resolução e quantidade de draws. AO/bloom/environment variam com custo do restante da cadeia; amostras únicas não permitem atribuição causal precisa. Instancing das portas reduz 32 draws principais para quatro, preservando a geometria; evidência anterior em `performance-before-door-instancing.json`, sem controle experimental equivalente.

PARTICLES e PROPULSION omitem sua geometria/shader; não removem os callbacks de apresentação. NPC_GEOMETRY omite desenhos dos dois NPCs, mantendo clocks/CPU: custo de decisão operacional não existe nessa rotina e custo CPU não foi isolado. METEOR_INACTIVE ocorreu com meteoro invisível; não qualifica custo do traço ativo, que ocupa apenas 1,7 s a cada 83 s. Não foi inventado custo numérico para esses componentes. Métrica bruta completa em `effect-costs.json`.

## Capturas e limites

Dez capturas principais 2560×1440: Panorama, habitat, praça, Núcleo, vegetação, corredor exterior/interior, Focus/drawer, Centro de Comando e close do Agent. Capturas adicionais: perfis, permissão/pausa, viewports e meteoro. Vídeo real do ciclo dos Agents em `video/command-routines.webm`. Comparação antes/depois e target em `comparison.html`; target é referência, não captura do app.

Falhas intermediárias preservadas: harness inicialmente presumiu NPC no Campus; ajustado para ausência intencional. Uma execução durante publicação do novo GLB de porta encontrou 404; asset publicado e teste repetido após estabilizar. Vite ficou indisponível em uma tentativa de performance; servidor local restabelecido e medição completa repetida. Logs de falhas não foram convertidos em PASS histórico.

O resultado continua abaixo da riqueza do benchmark em piso, vegetação, cascos, indireta/reflexos e quatro interiores simplificados. Esta versão comprova o pipeline e integração local, fica para avaliação do usuário e não autoriza próximo bloco funcional.

Galeria verificada em Chrome: 20 imagens carregadas, dois comparadores interativos, dez linhas de performance, vídeo real de 75,64 s em 1280×800, sem overflow horizontal ou erro de página. Evidência em `gallery-qa.json`. Inspeções do corredor e close do Agent usam câmera temporária de QA no app, sem alterar os limites de zoom de produção.
