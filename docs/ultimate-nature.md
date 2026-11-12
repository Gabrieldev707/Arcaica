# Vegetação revisada do Arcádia

Revisão das árvores e arbustos secundários usando o pacote **Ultimate Stylized Nature - May 2022**, fornecido pelo usuário, sob licença CC0. A Árvore do Núcleo foi preservada: `campus-reino-market-v13.glb` mantém SHA-256 `dc699109ce19159d10602c398cbd0c84f3606872986900fa795844ca4a6c5194`.

## Alterações visuais

Os antigos pinheiros em cone e copas arredondadas foram retirados das malhas de terreno e horizonte. Seus apoios foram recuperados da geometria anterior: 156 árvores e 94 arbustos na vila, mais 869 árvores no horizonte. As novas espécies usam galhos, folhas recortadas e verdes mais escuros. Não foram refeitos o relevo, a arquitetura nem a árvore principal.

O catálogo atual tem 16 protótipos: NormalTree 2/3 e PineTree 1/3, quatro variantes simplificadas para distância, Bush Large e Large Flowers, dois grupos de flores, Grass Small e três rochas. A arte foi adaptada com alinhamento das raízes, simplificação de troncos e variantes distantes. As texturas originais foram preservadas e reduzidas, com fatores de cor e materiais foscos.

Na Nave, quatro árvores pequenas verdes e dois arranjos florais ocupam os seis vasos existentes; cerâmica, aro e solo permanecem. A distribuição anterior de grama e flores baixas continua. O perfil Performance conserva três vasos.

## Renderização e circulação

`UltimateNature.tsx` usa instâncias com geometria e materiais compartilhados. Matrizes e cores são estáticas; blocos espaciais permitem descarte pelo frustum. A decoração não intercepta a seleção das salas. Apenas vegetação próxima projeta sombras no Campus; o horizonte usa protótipos simplificados.

Quantidade de placements por perfil (não representa chamadas de desenho):

| Mundo | Performance | Balanced / Auto | High |
| --- | ---: | ---: | ---: |
| Campus | 643 | 1193 | 1379 |
| Nave | 13 | 22 | 22 |

Os perfis mantêm uma distribuição cumulativa. As colisões usam apoios estáveis, independentes da densidade gráfica: troncos bloqueiam suas bases, arbustos usam sua largura, e a câmera considera as copas. Não se usa a malha do protótipo na origem para calcular obstáculos.

As malhas limpas `campus-reino-land-v15-nature.glb` e `campus-reino-vista-v6-nature.glb` preservam os atributos e índices de terreno e construções byte a byte. As fontes antigas continuam disponíveis para reprodução e comparação. O bundle da vegetação tem aproximadamente 10,5 MiB; os dois cenários limpos somam aproximadamente 5,2 MiB. Isso é um orçamento de arquivos, não uma comprovação de ganho de FPS.

## Reprodução

Os scripts leem o ZIP original, extraindo apenas fontes selecionadas para uma pasta temporária. A primeira importação histórica é feita por `import-ultimate-nature.py` e `prepare-nature-layout.py`; a revisão usa:

```powershell
node scripts/rebuild-secondary-vegetation.mjs
blender --background --disable-autoexec --python-exit-code 1 --python scripts/build-refined-vegetation.py -- --archive <pacote-original.zip> --scratch <pasta-temporaria> --repo <raiz-do-repositorio>
```

O manifesto público e `src/world/nature/catalog.json` registram hashes das fontes, dimensões, limites das copas, número de triângulos e níveis de detalhe. O script interrompe a preparação se o hash protegido da árvore principal não corresponder.

## Validação

```powershell
$env:ARCADIA_NATURE_SOURCE_ARCHIVE='<pacote-original.zip>'
npm run test:nature
npm run check
# Frontend local com instrumentação de QA:
npm run dev -- --mode benchmark
npm run qa:nature -- --out=review/vegetation-refinement/web
# Instância nativa isolada, com CDP habilitado:
npm run qa:nature -- --cdp=http://127.0.0.1:9366 --out=review/vegetation-refinement/native
```

As 13 verificações específicas cobrem integridade, procedência no ZIP, limites geométricos, apoio no relevo, vasos, vias livres, preservação da árvore principal e geometria restante, obstáculos e acesso à praça. Sem a variável do ZIP, apenas essa verificação opcional é marcada como ignorada.

O QA visual verifica 18 combinações de mundo/perfil/horário, cinco salas por mundo e oito reentradas em cada mundo. Critérios: matrizes estáticas, compartilhamento de recursos, ausência de erros de carregamento/WebGL e estabilização de geometrias/texturas. Os resultados ficam em `review/vegetation-refinement`. Capturas e contagens não comprovam aumento de FPS nem homologam contas reais ou instalador.
