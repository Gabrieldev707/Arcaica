# Arcádia — consolidação visual do Setor Alpha

Retomada autorizada em 04/10/2026 às 07:30 America/Sao_Paulo. Instrução principal: anexo `412dd1c8-5087-4674-bbec-fa37630481bb/Texto colado.txt`. Documentação canônica > handoff > prompt > interpretação. Este passe termina com entrega para revisão, sem abrir outro bloco.

## Diagnóstico e plano antes do acabamento

As capturas anteriores mostram o piso e a circulação já legíveis, mas praça com repetição radial de vasos, quatro abóbadas de acesso pesadas, interiores simplificados de Academia/Oficina e tela de Agents ainda baseada em cards. O Núcleo já tem estrutura versionada e energia reativa: preservar e calibrar. O Command conserva sua arquitetura, porém precisa aliviar mobiliário e manter rotas livres. O motion existente tem partida suave, mas trajetórias segmentadas e olhar pouco intencional.

Checklist de execução: continuidade arquitetônica e acabamento dos acessos; praça com menos vegetação e pequenos apoios tecnológicos; estrelas/Lua discretas; curvas/antecipação/propulsão dos Agents; Academia e Oficina com interiores reais; preview dedicado e preferências cosméticas; inspeção visual; correção final de zoom/seleção; profiling, regressões e entrega.

## Limites e decisões

- Os cinco Rooms e os oito Agents existentes (sete online) continuam sendo a população do Core. Sem integração real, controlador operacional, missão ou task nova.
- Academia e Oficina agora recebem acabamento de equipamentos, expressamente autorizado. Academia é treino de Agents; o texto atual exclui equipamentos humanos de fitness presentes em algumas fichas antigas.
- Tela de Agents usa o GLB canônico, dock e vidro, não uma Room nova. Presets GitHub Bot e Drone são variações visuais reutilizáveis; não são conectores nem novas entidades.
- Preferências cosméticas ficam separadas do Core. Preview de face/LED é identificado como preview; no mundo Presence continua definindo expressão e LED operacional. Cor principal salva aplica-se à superfície do Agent existente.
- Background e relógios visuais do habitat permanecem montados ao abrir o preview. A decisão operacional nunca fica no renderer.
- Assets/fontes existentes são preservados; refinamentos Blender são exportações versionadas. `review/alpha-consolidation/baseline.json` registra os 107 arquivos operacionais/assets existentes. O manifest recebe entradas novas.
- Saídas deste passe são direcionadas a `review/alpha-consolidation`; o incidente isolado de regeneração de um JSON histórico está registrado na auditoria abaixo.

## Validação

App implementado, capturas reais em 2560×1440, vídeo e profiling em `review/alpha-consolidation`. Build/lint, testes locais, QA funcional e regressões passaram. A aprovação estética permanece pendente da avaliação humana; não se declara equivalência fotográfica à referência.

## Mudanças Blender

Oito assets versionados, somados ao manifest sem substituir os GLBs históricos: praça, dock baixo, totem, junção de acesso, corredor, Academia, Oficina e variante respirável do Command. Os geradores ficam em `assets/blender/build_alpha_consolidation.py`, `refine_alpha_consolidation_access.py`, `build_alpha_operational_rooms.py`, `build_alpha_command_consolidation.py`. BLENDs editáveis acompanham os GLBs. Metadados métricos e geometria são validados com Three; não são imagens simulando um runtime inexistente.

Command conserva mesa de 0,75 m / diâmetro 2,20 m, pé-direito 2,80 m, estações, materiais e holograma. Remove exatamente duas das seis cadeiras de estratégia, conserva quatro e as três de operador. Redução de 8.928 triângulos. Nenhuma arquitetura aprovada foi redesenhada.

## Mudanças R3F

- Instancing dos utilitários, três pares de plantas exteriores, quatro uniões radiais de acesso; os quatro acessos existentes continuam ancorados ao casco e às portas por proximidade.
- Estrelas em um draw, variação de brilho/profundidade, crateras da Lua geradas localmente; Terra e evento raro anteriores preservados. Campo antigo duplicado removido. Sem download externo.
- Trajetórias curvas contínuas, partida/chegada com velocidade e aceleração zero, gaze antecipado, banking e compensação do pivot físico da cabeça. Propulsão azul reage a velocidade/aceleração, sem gerar decisões no Core.
- Nove ações visuais: IDLE / MOVE / LOOK_AT / GO_TO_STATION / ANALYZE_PANEL / OBSERVE_HOLOGRAM / TALK_TO_AGENT / WAIT / RETURN. Compatibilidade dos seis labels históricos preservada. WAIT/BLOCKED/OFFLINE não deslocam Agents.
- Energia lê estados existentes e destaca THINKING; idle/offline conjunto gera STANDBY. ASK/emergency mantêm precedência. Renderer permanece consumidor de estado.
- Academia recebe deck escuro, consoles e arena de treino tecnológico; Oficina recebe bancada, rack, fabricador e diagnóstico. Displays projetam Mission/Tasks/Permissions existentes, sem scores fictícios. Piso escuro da arena foi corrigido após a primeira inspeção.
- Preview usa o GLB canônico real, materiais clonados, dock, iluminação e vidro Fresnel. Recurso montado só na página de Agents; habitat permanece montado e oculto, conservando execução em background.

## Mudanças front-end

Página de Agents autorizada pelo prompt atual: seleção dos Agents existentes, nome cosmético, cor principal, acabamento, LED/face/acessório de preview, presets Arcádia/Pesquisa/GitHub Bot/Drone, persistência local e localizar na Room existente. GitHub Bot não conecta ao GitHub; Drone não cria entidade. No habitat, LEDs/expressão continuam de Presence; apenas a cor principal salva se aplica à casca. Essa separação está explicitada na UI.

Expandido/Compacto/Oculto, dock e glass opacity preservados. Contraste mínimo 4,5:1 foi verificado nos dois temas e extremos de opacidade. A ação de localizar usa texto de alto contraste e sublinhado, corrigindo azul insuficiente sobre vidro claro. Preview suporta 1000/1440/1920 e orbit/zoom. Resize preserva view offset.

## Zoom e seleção — após o passe visual

Clique repetido no tag da Room atual conserva ROOM. Drag no vazio de Focus não dispara Back; clique intencional posterior continua voltando ao Panorama. Wheel não é tratado como seleção. O limite polar da câmera de preview foi corrigido: a primeira posição estava fora do limite de OrbitControls e mantinha o controle desabilitado. Foi ajustada a câmera, não o contrato operacional. Rapid focus, props reais, roda durante voo, Campus e background foram verificados no app.

## Diferenças conscientes e pendências para avaliação

O habitat está mais integrado, mas não é uma reprodução de cinema da prancha. Corredores são trechos locais selados; os setores futuros não foram construídos. Ateliê e laboratório conservam interiores simplificados. Vegetação usa kits anteriores com menor densidade, conforme o prompt novo. A Academia substitui explicitamente fitness humano por equipamentos de Agents. A geometria do robô foi preservada; Drone/GitHub são variantes de apresentação, sem modelagem de personagem novo.

Materiais PBR, luzes, AO, AgX, AA, shaders e perfis anteriores permanecem. HIGH é pesado na GPU integrada (Panorama 2560 ~12 FPS); BALANCED 1440 ~39 FPS. Sem redução automática. Custos individuais, limites de memória estimada e diferenças para a medição anterior estão em `PERFORMANCE_ALPHA_CONSOLIDATION.md`.

Não houve teste Tauri nativo nesta rodada. Capturas de inspeção usam câmera DEV e são identificadas na galeria; Focus/Enter/Back têm capturas pela câmera real da navegação. Vídeos incluem movimento, pause/resume e proximidade da porta. Próximo bloco não foi iniciado.

## Auditoria de arquivos e incidente de evidência

Os 98 arquivos de fonte/GLB/BLEND históricos do baseline deste passe continuam byte a byte iguais; manifest apenas acrescenta oito entradas. O baseline amplo de 107 também incluía oito caches Python e o manifest. A importação Blender regenerou um `.pyc` de `command_final_art`, sem alterar seu `.py`; caches são agora auditados separadamente e o novo gerador desativa escrita de bytecode. O teste inicial que incluía esse cache falhou e está documentado, sem transformar essa falha em preservação histórica total.

Uma chamada ao QA global foi executada sem `ARCADIA_ASSET_QA_OUT` e regenerou por engano `review/visual-pass/assets-qa.json`. O resultado fresco foi salvo também em `review/alpha-consolidation/assets-qa.json`; não se afirma que aquele JSON histórico permaneceu intacto. Demais capturas/vídeos/relatórios antigos não foram substituídos. Os assets e fontes protegidos permaneceram iguais. Comandos seguintes usam destino explícito.
