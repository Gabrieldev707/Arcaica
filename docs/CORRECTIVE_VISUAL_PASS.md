# Arcádia — passe corretivo visual, 05/10/2026

Instrução: anexo `0c5a3301-b107-449c-ad81-f58f76c67a62/Texto colado.txt`. Execução Native autorizada. Este passe substitui somente os limites visuais do passe anterior: agora inclui Agent Bay, bots, circulação e acabamento imediato da shell. Core, contratos, entidades, topologia e serviços continuam congelados.

## Diagnóstico e sequência

1. Baseline real em 1920×1080/HIGH: cinco salas, Focus/interior, Panorama, Bay e quatro previews auxiliares. Hashes prévios e manifesto congelado em `review/corrective-visual/before`.
2. Circulação: tempos de 204/224 segundos tornam deslocamentos quase imperceptíveis. Ajustar somente a velocidade da coreografia existente, sem transferir associação de Room nem gerar trabalho. Portas: proximidade deve ignorar hierarquias invisíveis e altitude, abrir no corredor e fechar depois da travessia, com histerese contida.
3. Drone: retirar o anel artificial preso ao hover; varredura ocorre por feixe localizado somente em SCAN/ANALYZE. Ajustar silhueta/material/escala perceptiva dos quatro bots, preservando rigs e nove faces.
4. Agent Bay: trazer arquitetura técnica existente para o enquadramento, melhorar fundo e laterais com derivados Blender, painéis, nichos e infraestrutura. A tela continua sendo preview, não uma nova Room. Nenhum bot duplicado como entidade.
5. Command: reduzir cadeiras centrais e liberar corredores sem mudar mesa, estações, parede ou identidade. Workshop/Academy: acabamento físico coerente com reparo e treino robótico/red-team, a partir dos assets atuais. Lab/Atelier: apenas microanimação e apresentação contextual; conservar identidade artística.
6. Shell/acessos: correções restritas de apresentação, continuidade de materiais/iluminação e animação das portas. Não remodelar macro habitat nem Praça/Núcleo.
7. Borboletas: corpo e asas recortadas naturais, voo curvo e flap articulado. Estrelas e meteoro com contraste sutil. Monitores com loop gráfico neutro e limitado, pausa/reduced motion respeitados, sem métricas fictícias.
8. QA real: navegação, zoom/seleção, estado/pause, portas e rotina, identidade sem labels, densidade, previews. Build/lint/testes e regressões. Performance sequencial e comparação antes/depois. Aceite estético pertence ao usuário.

## Preservação e decisões

- Sem Git neste checkout: evidência aditiva e SHA-256, sem inicializar repositório ou limpar arquivos.
- Assets aprovados permanecem byte-idênticos. Novos assets `corrective-*` e manifesto aditivo.
- Escala canônica permanece +6% (3.18), dentro do teto aprovado +8%; robustez por encaixes/material/câmera. Auxiliares têm calibração própria de apresentação, validada em acessos.
- Helpers de proximidade, clocks e shaders são apresentação local; não são novos controllers ou contratos funcionais.
- Testes funcionais seguem os contratos existentes. QA visual não equivale a aprovação humana nem garantia de 60 FPS.

## Resultados

Nove fontes Blender e nove GLBs derivados (`corrective-*`) importados no app; assets anteriores e Final Art Pass permanecem byte-idênticos. A primeira iteração expôs a tool wall escondida na Oficina e displays do Bay sem conteúdo; uma segunda integração corrigiu posição e leitura antes da captura final.

- Command: quatro cadeiras, mesmo painel/mesa/estações, apron frontal aberto.
- Oficina: ferramenta exposta em parede lateral, detailing de fabricador e power feed, Maintenance alinhado à bancada com easing; não adiciona trabalho ao Core.
- Academia: resistência/cargas robóticas laterais coexistem com arena e targets de red-team; centro livre.
- Lab: sweep gráfico discreto no monitor existente, scanner/amostras/bancada preservados. Ateliê: identidade, circulação e arte existentes preservadas.
- Bay: alcovas recessadas, piers de serviço, infraestrutura superior, apoios laterais, piso técnico e monitores que projetam Presence real. Nenhuma nova Room ou entidade.
- Agent: bearing do pescoço, juntas/encaixes, asas mais robustas, face com roughness calibrada; nove faces e rigs preservados, +6% de escala já aprovado mantido. Auxiliares: acabamento cerâmico/metal/elastômero e escala por silhueta; Drone sem ring de patrulha, propulsão compacta e scan frontal localizado.
- Movimento: mesmas rotas/associações, tempos mais legíveis, estabilização e gates existentes. Portas filtram visibilidade/altitude/throat, abrem e fecham após travessia real.
- Ambiente: duas borboletas instanciadas com quatro lobos/corpo/flap/voo curvo; estrelas sutilmente mais legíveis e meteoro real raro; monitores apenas gráficos de apresentação, sem métricas fictícias.

46 capturas finais de Rooms/Focus/Bay/bots/Agents e vídeos de QA, comparação interativa e relatório técnico em `review/corrective-visual`. `QA_CORRECTIVE_VISUAL.md` documenta regressões e auditoria; `PERFORMANCE_CORRECTIVE_VISUAL.md` documenta medições atuais.

## Diferenças restantes frente às fichas

A cena mantém o kit arquitetônico estilizado e não equivale ao render offline das pranchas. Lab/Ateliê conservam props mais simples; Academia/Oficina ganharam identidade funcional, mas não receberam a mesma densidade de microdetalhe de bancada do Command. Não foram inventadas espécies/personagens/Rooms para preencher espaços.

Vidro HIGH usa transmissão, demais perfis Fresnel; contact shadows são analíticas e reflexos são limitados por superfície. Plantas mantêm a solução existente neste passe; borboletas são geometry/shader estilizados, sem textura fotográfica. Faces usam os estados e blink existentes, sem interpretação por LLM. O preview cosmético do Bay continua distinto da Presence operacional.

Não existe novo motor de collision/pathfinding/physics. Coreografias visuais continuam nas rotas existentes; QA verifica os acessos e condições exercitadas. Exterior, Praça/Núcleo e topologia não foram redesenhados.

HIGH permanece custoso e nenhum perfil foi degradado automaticamente. Há aviso de bundle grande. Qualidade final e continuidade do projeto dependem da avaliação de Gabriel; não se declara aprovação estética ou inicia nova etapa.
