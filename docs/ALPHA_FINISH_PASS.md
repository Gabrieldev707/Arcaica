# Setor Alpha — acabamento e integração

## Diagnóstico anterior à alteração

A captura real `review/sector-alpha/screenshots/panorama.png` mostra quatro caixas pesadas de acesso, paredes retangulares de graybox em quatro salas, piso quase uniforme, vegetação repetida e propulsão triangular pouco convincente. A referência aprovada tem circulação contínua, fachadas curvas, metal e cerâmica diferenciados, iluminação embutida e profundidade arquitetônica. O Centro de Comando e o Agent canônico já têm geometria aprovada: precisam de calibração e integração, não de novas identidades.

## Passe autorizado

1. Trocar kits de piso/praça/acessos por exportações Blender versionadas, preservar fontes históricas e conectar a redoma ao anel habitável.
2. Acabar a superfície arquitetônica das quatro salas existentes com um kit comum; manter seus props e estados locais.
3. Refinar a estrutura física do Núcleo e seus materiais/energia derivados dos estados existentes.
4. Refinar vegetação, materiais compartilhados, iluminação e reflexos; retirar temporariamente as borboletas rejeitadas.
5. Refinar propulsão e locomoção dos Agents sem mudar a identidade, Presence ou contratos.
6. Abrir/fechar portas por proximidade geométrica dos Agents existentes, apenas na camada de apresentação.
7. Revisar vidro e UI; repetir inspeção visual real, regressões, screenshots, vídeo e medições.

## Limites

Nenhuma Room, entidade, integração, página ou controller operacional novo. Core → apresentação → UI/3D permanece válido. Os assets/fontes históricos protegidos do Final Art Pass e os contratos operacionais permanecem byte a byte; a apresentação de runtime recebe este refinamento autorizado. A baseline deste passe está em `review/alpha-finish/baseline.json`. Não existe repositório Git neste checkout.

O kit de acesso representa circulação local e a continuidade do casco, sem destinos fictícios ou rotas de produto. Portas observam transformações renderizadas; não autorizam operações externas. Os perfis gráficos continuam explícitos, sem downgrade automático.

## Implementação e iterações

Foram acrescentados nove assets versionados, com fontes Blender e exportações GLB locais: piso/praça, corredor, folha de porta, estrutura do Núcleo, três famílias botânicas, detalhes do casco e shell arquitetônico compartilhado. Nenhum asset histórico foi substituído no disco. O manifest agora contém 28 assets. Os oito kits estruturais têm QA geométrico dedicado; o shell também passa pelo QA global.

- **Habitat/redoma:** a redoma existente cobre o limite principal de 18,1 m, com cutaway somente durante Focus/Room. O novo cinturão estrutural dá espessura ao casco. Quatro acessos existentes ganharam abóbadas, aros de pressão e continuidades seladas de 2,2 m; não são novas salas ou destinos.
- **Piso/circulação:** placas setoriais, canais de dilatação, ombros metálicos e linhas embutidas distinguem praça, circulação e aproximação às salas. Cinco eixos de acesso respeitam os pivôs existentes.
- **Rooms:** as quatro salas simplificadas existentes usam fachadas curvas, rodapés, juntas, luz de cova e guarda-corpo compartilhados. Seus props e contratos continuam existentes. O Centro de Comando conserva sua geometria aprovada.
- **Praça:** quatro bancos curvos com estofamento e assento de madeira, floreiras arredondadas e circulação aberta. Os pequenos bancos/plantas duplicados do asset antigo foram filtrados somente na apresentação, preservando seu arquivo.
- **Núcleo:** pedestal, pétalas de manutenção, espinhas, coroa segmentada e anéis cercam o fluxo energético. O shader recebe a cor do estado existente; pausa e movimento reduzido permanecem respeitados.
- **Vegetação:** três famílias de folhas curvas e assimétricas, folíolos de samambaia e copa composta. São seis instâncias por família, com alternância de escala/raio/rotação e materiais compartilhados. As borboletas foram retiradas temporariamente conforme autorização do prompt.
- **Materiais/luz:** calibração por papel, microacabamento procedural em coordenadas de mundo, rig local de Lightformers/PMREM, luz principal direcional e preenchimento moderado. Vidros grandes usam Fresnel; transmissão/reflexos caros permanecem explícitos no HIGH.
- **Agents:** identidade/rig aprovados preservados; halos ópticos, piscar, hover, jato iônico estreito e wash no piso. O jato agora sai abaixo do HoverBase, sem cone triangular. A locomoção visual no Command usa partida/chegada suaves e orientação pelo caminho existente; não há novas rotinas fora dessa sala.
- **Câmera/UI:** Panorama um pouco mais próximo, mantendo limites de zoom, transições e seleção segura. Sidebar expandida/compacta/oculta, dock, contraste e transparência existentes permanecem. Nenhuma mudança em lógica operacional.

As capturas da primeira iteração estão em `review/alpha-finish/iterations/01`. O QA geométrico revelou a inversão de orientação de pivôs nos novos exportadores: foram corrigidos e os testes passaram a exigir continuidade e plano final corretos, em vez de apenas encontrar qualquer parede. O problema de watcher Vite/EBUSY durante gravação também foi corrigido excluindo os artefatos de review da observação; isso não altera o app servido.

Uma segunda revisão aproximou o Panorama (38 m em Z na proporção ampla) e reduziu/deslocou a Terra para o habitat assumir a composição. O solo das floreiras estava coplanar à borda, produzindo listras que inicialmente pareciam defeitos nas samambaias: foi elevado 13 mm no Blender e reexportado pelo helper `refine_alpha_soil.py`. O QA geométrico exige essa folga; as três famílias de plantas permanecem. A textura verde do Command deixou de receber um segundo tint escuro, e folhas usam reflexão especular moderada para não parecer cerâmica.

A cabeça dos Agents agora contrainclina após o corpo e antes do render, com observação e teste no vídeo real. Foi corrigida também uma corrida entre os harnesses de testes locais, que antes escreviam o mesmo módulo compilado em paralelo; seus outputs agora são separados. Nenhuma dessas correções altera fatos do Core.

## Diferenças conscientes e limites

A referência continua mais densa e fotográfica, especialmente em vegetação, composição do casco e detalhes industriais. Os quatro interiores secundários permanecem simplificados; acabamento arquitetônico não significa finalizar seus equipamentos. A iluminação ambiente usa um rig local sustentável, não HDRI fotográfico. Não foram adicionados decoders externos ou compressão à custa de fidelidade dos assets locais. O microacabamento é procedural; não substitui detalhes macro de geometria.

As rotinas e portas foram gravadas no app. Para testar proximidade no acesso, o harness aproxima temporariamente um Agent existente e restaura sua posição; isso não cria rota de produto nem escreve no Core. Não há humanos, serviços reais ou novas entidades. A aprovação visual final pertence ao usuário.

O relatório `QA_ALPHA_FINISH.md` registra medições reais, custos por ablação, memória estimada, limitações e regressões. HIGH em alta resolução permanece caro na GPU integrada medida; nenhum perfil é reduzido automaticamente para esconder esse custo.
