# Arcádia — Front-end Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans para executar em modo Native, task-by-task, após aprovação deste plano. A escolha Native anterior é preservada; este documento não inicia sua execução. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Levar as cinco Rooms do Alpha e sua ambientação autorizada a acabamento convincente na aplicação real, com Git Bot/Núcleo/Core protegidos e evidência humana de qualidade e custo.

**Architecture:** Blender produz derivados GLB versionados por ambiente e um kit ambiental compartilhado. R3F mantém composição, materiais estáticos compartilhados, articulação e um WorldLifeDirector exclusivamente visual; os Agents operacionais continuam consumindo os contratos atuais. O passe é um único incremento integrado de apresentação, dividido em entregas por Room e ambientação, sem novo bloco funcional.

**Tech Stack:** Windows/PowerShell, Blender 5.2, Python do Blender, React 19, R3F 9, drei 10, Three.js 0.180, TypeScript 5.9, Vite, Node.js/node:test, Playwright com Chrome instalado, FFmpeg local para cópias de reprodução.

**Spec:** [Especificação revisada](C:/Dev/Arcaica/docs/superpowers/specs/2026-10-06-frontend-completion-design.md). Executores leem integralmente os dois documentos, o prompt principal e os seis ajustes antes de trabalhar.

`PLAN STATUS: APPROVED`

`IMPLEMENTATION STATUS: AUTHORIZED`

`VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW`

## Global Constraints

- Prioridade Ateliê → Lab → Academia → Oficina → circulação Command → acessos → praça → NPC life. Baseline e pooling são preparações necessárias, não acabamento de outra área à frente das Rooms.
- Core/contratos/adapters/registries, Git Bot oficial, PNG projetado, Núcleo, Final Art Pass e evidências históricas protegidos.
- Cinco Rooms existentes; sem nova topologia, salas, corredores, setor, backend, integrações, física global ou alteração do habitat/anel estrutural.
- “Novas telas de produto ficam adiadas e serão avaliadas após o fechamento visual do Alpha; não fazem parte deste passe.”
- Dez atores ambientais: 2 Agents no anel + 2 dentro da cúpula + 1 drone externo + 2 internos + 1 Maintenance-class chassis + 1 Git-class no anel + 1 Git-class dentro da cúpula.
- NPCs sem Presence, registro no Core, online count, drawer, permissões, notificações ou identidade do Git Bot oficial; chassis Git-class não usam seu símbolo/PNG.
- Meteoro: primeiro 20–30s; próximos inícios 35–50s; duração 2,5–3,5s; no máximo um ativo; tempo de apresentação respeita pausa/reduced motion.
- Draw calls por Room: até 10% é faixa planejada; >10% até 15% exige análise/otimização; >15% bloqueia avanço sem justificativa visual forte para revisão. Não é licença automática para gastar 15%.
- Isolamento privado de população completa, Agents/chassis, drones e efeitos; materiais/meshes/triângulos com delta justificado. Pooling/instancing/batching antes de geometria repetida.
- Sem downgrade automático. HIGH/BALANCED/PERFORMANCE mantêm parâmetros e limitações explícitas.
- Panorama + cinco Rooms × três perfis, 1440×900: 18 casos antes e 18 depois. Medir FPS, p95, calls, triângulos, materiais, texturas, heap.
- Academia: before/after de silhueta e confronto direto com Command; detalhe de superfície sobre caixa não satisfaz.
- Command: dois Agents reais simultâneos; um faz rota completa, outro ocupa/move-se independentemente; sem clipping/congestionamento ou redução de escala.
- Aprovação visual somente humana. Nenhuma etapa é chamada FINAL/APPROVED/FROZEN por passar QA técnico.

## Review Focus

1. Agent real pausado no meio do percurso: outro Agent/NPC não pode atravessá-lo; teste em T7/T10 cobre fases independentes e corpo completo.
2. Nave → Campus/preview → Nave e troca de Focus: recursos não vazam e clocks não reiniciam/saltam; T2/T10/T12 testam ciclo de vida.
3. Material semelhante com textura/UV diferente ou emissive mutável: pooling não contamina arte, olhos, Git PNG ou estados; T2/T9 testam assinatura/exclusões.
4. NPC visual em trigger de porta ou sob cursor: porta responde visualmente, mas seleção/contagem/Core permanecem intactos; T10/T12 testam raycast/projeção.
5. Falha de carregamento/contexto WebGL ou captura sem dois corpos reais: não ocultar falha nem marcar captura como prova; T1/T9/T11/T12 registram indisponibilidade e validam evidências.

## Estado de origem e ferramentas

Checkout atual sem `.git`; não criar repositório/worktree nem usar reset/clean. Snapshot SHA256 e ledger substituem checkpoints de commits. Se Git existir no momento da execução, auditar branch/status antes de decidir qualquer operação; este plano não autoriza commit/push.

Vite atual: `http://127.0.0.1:1420/`. Não reiniciar/matar processo do usuário para QA. Chrome: `C:/Program Files/Google/Chrome/Application/chrome.exe`, flags GPU/WebGL. Blender: `C:/Program Files/Blender Foundation/Blender 5.2/blender.exe`. Não instalar dependências antes de demonstrar necessidade; as atuais bastam para a abordagem.

Origem visual: `review/room-decoration-2026-10-06/final/screenshots/`. Origem das Rooms: `assets/blender/decor-v2-{atelier,lab,academy,workshop,command,access}.blend`. Origem Git protegido: `identity-user-v2-git.blend/.glb` e `branding/GitHub_User_Approved.png`. Maintenance: `identity-v4-maintenance`; Drone: `decor-drone`; Agent: `decor-agent`. Fontes antigas são abertas somente para leitura, salvando derivados com nomes novos.

Performance anterior tinha dez casos HIGH/BALANCED, sem Panorama/PERFORMANCE completos; não equivale ao baseline exigido agora. As aproximadamente 425–426 instâncias de materiais observadas são diagnóstico anterior, não resultado desta execução.

## Mapa de arquivos e responsabilidades

Todos os caminhos abaixo são relativos a `C:/Dev/Arcaica/`. O sufixo `v1` é a primeira iteração deste passe; rerun de Blender usa `v2`, `v3` e preserva anteriores.

| Arquivo | Ação e responsabilidade |
| --- | --- |
| `assets/blender/frontend_completion_common.py` | Novo: palette, carga read-only, batch estático, export seguro e metadados |
| `assets/blender/build_frontend_completion_atelier.py` | Novo: quatro zonas e arquitetura do Ateliê |
| `assets/blender/build_frontend_completion_lab.py` | Novo: scanner protagonista e infraestrutura científica |
| `assets/blender/build_frontend_completion_academy.py` | Novo: silhuetas industriais/arena livre |
| `assets/blender/build_frontend_completion_workshop.py` | Novo: célula conectada, pivôs Repair preservados |
| `assets/blender/build_frontend_completion_command.py` | Novo: mobiliário/reposicionamento, corredor completo |
| `assets/blender/build_frontend_completion_shared.py` | Novo: acessos e infraestrutura de praça, exports separados |
| `assets/blender/build_frontend_completion_population.py` | Novo: chassis ambientais derivados, sem símbolo oficial |
| `assets/blender/completion-v1-*.blend` e `public/assets/arcadia/completion-v1-*.glb` | Novos: cinco Rooms, access, plaza, git-chassis, maintenance-chassis; sem sobrescrever originais |
| `src/world/completion/roomLayout.json` | Novo: anchors/footprints visuais em metros, fonte compartilhada Blender/TS; não é configuração do Core |
| `src/world/completion/materialPool.ts` | Novo: pool opt-in de materiais estáticos com ownership |
| `src/world/completion/materialRoles.ts` | Novo: palette explícita e assinatura completa |
| `src/world/completion/roomPresentation.ts` | Novo: amostras de rotas/silhueta de ação, sem fatos operacionais |
| `src/world/completion/RoomProcessMotion.tsx` | Novo: pivôs do scanner/luminária/equipamento, leitura de pausa/estado |
| `src/world/completion/ambientPopulation.ts` | Novo: dez actors e rotas locais, sem Core IDs/Presence |
| `src/world/completion/worldLifePresentation.ts` | Novo: relógio, fases, exclusões, meteor schedule, amostras puras |
| `src/world/completion/WorldLifeDirector.tsx` | Novo: integração do diretor visual com R3F |
| `src/world/completion/AmbientActorInstances.tsx` | Novo: meshes/partes instanciadas e poses ambientais |
| `src/world/completion/AmbientMeteor.tsx` | Novo: trail único controlado pelo diretor |
| `src/world/completion/PlazaInfrastructureArt.tsx` | Novo: kit instanciado sem modificar Núcleo |
| `src/world/completion/qaBridge.ts` | Novo: DEV-only switches/telemetria do harness, não UI de produto |
| `src/world/RuntimeArt.tsx` | Modificar só opt-in do pool para materiais `CompletionStatic_*`; manter calibration/profiles antigos |
| `src/world/AtelierRoomArt.tsx`, `LabRoomArt.tsx` | Modificar paths/anchors/arte; preservar dados dos displays |
| `src/world/OperationalRoomArt.tsx` | Modificar integração visual Academy/Workshop sem mudar projeção operacional |
| `src/world/room-asset-selection.mjs` | Modificar somente paths integrados Command/Academy/Workshop; fallback/Campus iguais |
| `src/world/roomOccupationPresentation.ts` | Delegar amostras refinadas para templates existentes mantendo assinatura/campos |
| `src/world/AlphaPresentation.tsx` | Montar infraestrutura/porta read-only; Command rotina; retirar apenas meteoro antigo para não duplicar |
| `src/world/RoomAccessArt.tsx`, `World.tsx` | Paths e mounts visuais, sem controllers/navegação novos |
| `src/world/inhabitedCirculationPresentation.ts` | Ajustar somente visitas locais Lab/Command para novo spacing; preservar circulação existente |
| `src/world/WorkshopArmMotion.tsx`, `workshopArmPresentation.ts` | Anchors/pivôs/peça conectada, assinatura atual compatível |
| `src/world/ReadOnlyDisplayMotion.tsx` | Gate ilustrativo opcional do diretor; conteúdo operacional intacto |
| `src/support/SupportWorld.tsx`, `worldPresentation.ts` | Melhorar orientação/rota local Maintenance e hover Drone; não mudar engine/contratos/modelo Git |
| `public/assets/arcadia/manifest.json` | Acrescentar registros dos derivados; preservar prefixo/records anteriores |
| `scripts/frontend-completion-*.mjs` | Novos: baseline, unit/asset/clearance, performance/custos, QA/evidências/relatórios; `geometry.mjs` reúne apenas utilitários read-only de inspeção para os testes |
| `review/frontend-completion-2026-10-06/` | Nova pasta: baseline, todas as iterações, after, raw, evidências, logs e review |

Não modificar `src/core/`, `src/nucleus/`, controllers/contracts de Rooms/Support, `App.tsx`, `artProfiles.ts`, `sectorAlphaLayout.ts`, `visualAssets.ts`, `modelPresentation.ts`, FinalNucleusEnergy, fontes Final Art nem arquivos antigos de QA. As cópias de regressão deste passe recebem nomes/output novos.

## Interfaces locais para implementação

Tipos abaixo são contratos internos de apresentação do plano, não contratos canônicos novos. `roomLayout.json` carrega bounds/anchors/rotas em eixos glTF Y-up; schema validado pelo QA; metros, posições finitas e escala aprovada.

```ts
// src/world/completion/roomPresentation.ts
export type CompletionRoom = 'COMMAND'|'LAB'|'STUDIO'|'ACADEMY'|'WORKSHOP';
export type RoomPose = {
 x:number;y:number;z:number;yaw:number;headYaw:number;
 speed:number;acceleration:number;moving:boolean;station:string;
 segment:number;cycle:number;phase:number;
 action:'IDLE'|'GO_TO_STATION'|'ANALYZE_PANEL'|'OBSERVE_HOLOGRAM'|'RETURN';
};
export function completionRoomSample(room:CompletionRoom,lane:number,time:number):RoomPose;
// roomOccupationSample mantém aplicação existente de actionForPresence e seus campos.

// src/world/completion/materialPool.ts
export type CompletionProfile = 'HIGH'|'BALANCED'|'PERFORMANCE';
export function acquireCompletionMaterial(
 source:import('three').MeshStandardMaterial,profile:CompletionProfile
):{material:import('three').MeshStandardMaterial;release:()=>void};

// src/world/completion/worldLifePresentation.ts
export type AmbientKind='AGENT'|'GIT_CHASSIS'|'MAINT_CHASSIS'|'DRONE';
export type AmbientPhase='TRAVEL'|'OBSERVE'|'INSPECT'|'SCAN'|'REST';
export type VisualVolume={x:number;y:number;z:number;radius:number};
export type AmbientMask={population:boolean;agents:boolean;chassis:boolean;
 drones:boolean;meteor:boolean;displayEffects:boolean};
export type LifeContext={paused:boolean;reducedMotion:boolean;mask:AmbientMask;
 obstacles:readonly VisualVolume[]};
export type ActorPose={key:string;kind:AmbientKind;phase:AmbientPhase;
 position:readonly[number,number,number];yaw:number;bank:number;
 speed:number;rotorAngle:number;visible:boolean};
export type LifeFrame={time:number;actors:readonly ActorPose[];
 meteor:{active:boolean;progress:number};displayRoom:string|null};
export type WorldLifeState={time:number;seed:number;frame:LifeFrame};
export function createWorldLifeState(seed:number):WorldLifeState;
export function stepWorldLife(state:WorldLifeState,delta:number,context:LifeContext):LifeFrame;
export function meteorSample(time:number,seed:number):{active:boolean;progress:number};
```

`stepWorldLife` atualiza somente o estado efêmero recebido, reutiliza buffers na versão runtime e não importa store/actions. Clocks individuais de rota podem residir internamente no estado; tipo será expandido nesse módulo, sem afetar Core. O wrapper R3F lê pausa/reduced motion/volumes de renderização, alimenta contexto e expõe frame por refs. Não fabrica `Agent` ou converte `AmbientPhase` em Presence.

### Helper de testes sem dependência nova

T1 cria `scripts/frontend-completion-test-loader.mjs`, exportando `loadCompletionModules(names:string[]):Promise<Record<string,object>>`. Transpilar a closure TS pura com `typescript.transpileModule` para `review/.../regressions/unit/modules/`, reescrever imports locais `.ts`/sem extensão para `.mjs` e copiar `roomLayout.json`. Não transpilar JSX ou executar builders ao importar. Node mantém imports `three` existentes. Todos os exemplos seguintes usam esse helper com os módulos/dependências explicitamente listados.

T1 também cria `scripts/frontend-completion-geometry.mjs`, biblioteca sem execução ao importar, reaproveitando `GLTFLoader` e cálculo de vertices/bounds de `room-decoration-clearance-tests.mjs`. Exporta `loadGLB(file):Promise<Group>`, `minBodyClearance(poseA,poseB,geometry):number`, `furnitureIntersections(pose,scene):string[]` e `cellClearance(samples,scene):{minimum:number}`. Poses/geometry/bounds dos exemplos são carregados por esse helper; não são valores inventados. Varredura conservadora por parte/OBB é refinada nos mínimos sobre meshes GLB. Todos os snippets são núcleos dos testes, com fixtures/teardown importados desses helpers, não arquivos autossuficientes.

---

## T1 — Baseline, preservação e harness deste passe

**Files:** criar `scripts/frontend-completion-baseline.mjs`, `frontend-completion-test-loader.mjs`, `frontend-completion-geometry.mjs`, `frontend-completion-performance.mjs`, `frontend-completion-preservation.mjs`, `frontend-completion-preservation-tests.mjs`; criar `review/.../before/` e ledger.

**Consome:** estado atual/manifest, performance/evidence antigos somente como referência.
**Produz:** SHA/inventário protegido, assets atuais copiados para rollback visual, 18 medições baseline e câmeras pareáveis; nenhum mount/asset modificado.

- [ ] Registrar cwd, ausência/presença de Git, Vite disponível e Chrome/GPU; não matar processos nem abrir outro servidor.
- [ ] Escrever baseline helper copiando a lógica de `room-decoration-snapshot.mjs` com output novo; excluir `review/entregas/node_modules` da caminhada recursiva. Incluir hashes de toda `src`, fontes/GLBs, manifest, package/lockfile, docs de autoridade e ZIP histórico por streaming; não regravar os ZIPs.
- [ ] Expor helpers sem execução ao importar: `snapshotFiles(root:string,paths:string[]):Promise<{path:string,sha256:string,bytes:number}[]>` no baseline; `verifyProtectedFiles(root:string,before:Entry[]):Promise<{protectedChanges:string[],passed:boolean}>` no preservation. CLI usa guard de main module. Testar proteção fail-closed numa árvore temporária: snapshot → alterar um byte de Core/GLB Git → preservation report falha; arquivos novos fora de allowlist também falham na classificação final. Executar `node --test scripts/frontend-completion-preservation-tests.mjs`.

```js
const dir=await mkdtemp(join(tmpdir(),'arcadia-preservation-'));
await mkdir(join(dir,'src/core'),{recursive:true});
await writeFile(join(dir,'src/core/types.ts'),'protected');
const before=await snapshotFiles(dir,['src/core/types.ts']);
await writeFile(join(dir,'src/core/types.ts'),'protecteD');
const report=await verifyProtectedFiles(dir,before);
assert.equal(report.protectedChanges.length, 1);
assert.equal(report.passed, false);
// Teardown remove somente esta árvore temporária resolvida/verificada.
```

- [ ] Adaptar performance de `room-finalization-performance.mjs` para opção `--views panorama,room-0,...,room-4`, três perfis e `--stage before|after`; preservar instrumentação GL com restauração em `finally`. Acrescentar ausência de WebGL/telemetria como caso inválido, não zero ou PASS.
- [ ] Rodar **antes de qualquer alteração visual**:

```powershell
node scripts/frontend-completion-baseline.mjs
node scripts/frontend-completion-performance.mjs --stage before --views panorama,room-0,room-1,room-2,room-3,room-4 --profiles HIGH,BALANCED,PERFORMANCE --viewport 1440x900 --frames 120,360 --repeats 2
```

- [ ] Capturar 6 vistas atuais pareadas e silhuetas Academia, com câmeras registradas. Nesta tarefa, criar utilitários read-only GLB/clearance descritos acima e validar com duas caixas conhecidas (separadas e intersectadas) antes de usá-los nos assets reais. Registrar baseline build/lint/unit em logs separados depois do performance, incluindo as falhas históricas sem normalizá-las.
- [ ] Guardar checkpoint SHA/ledger. Gate: 18 combinações válidas × 2 repetições, inventário protegido e evidências antigas intactas. Se GPU indisponível, registrar indisponibilidade e resolver antes de comparação, não reutilizar números históricos como baseline.

## T2 — Palette e pooling estático seguro

**Files:** criar `src/world/completion/materialRoles.ts`, `materialPool.ts`, `assets/blender/frontend_completion_common.py`; modificar opt-in em `RuntimeArt.tsx`; testes `scripts/frontend-completion-material-tests.mjs`.

**Consome:** source MeshStandardMaterial e perfil; fontes read-only.
**Produz:** `acquireCompletionMaterial`, palette `CompletionStatic_*` exportada; materiais antigos/Git intocados.

- [ ] Escrever testes antes: duas origens estáticas equivalentes recebem a mesma referência; textura/UV/normal/alpha/side/clearcoat distintos não colapsam; duas chamadas `release` liberam uma vez; release repetido é idempotente; shader/emissive mutável e PNG Git ficam excluídos.

```js
const {materialPool}=await loadCompletionModules(['materialRoles','materialPool']);
const a=new MeshStandardMaterial({color:'#d6ddde',roughness:.36,metalness:0});
a.name='CompletionStatic_Polymer';
const b=a.clone();
const x=materialPool.acquireCompletionMaterial(a,'HIGH');
const y=materialPool.acquireCompletionMaterial(b,'HIGH');
assert.equal(x.material,y.material);
x.release(); assert.ok(y.material);
y.release(); y.release();
```

- [ ] Executar `node --test scripts/frontend-completion-material-tests.mjs`; red antes da existência do módulo e green após implementar. Não aceitar apenas teste de nomes de materiais.
- [ ] Implementar chave com papel explícito, tipo, perfil, propriedades PBR/alpha/side e identidades de mapas + transformações UV; mapa de referência/disposal. Somente sources `CompletionStatic_*` participam. Material não opt-in usa calibração atual sem alteração.
- [ ] Builder common: abrir fonte, remover/substituir conjuntos identificados, criar palette, manter nomes/pivôs, unir apenas estáticos com mesmo material/parent; `assert not output.exists()`; export extras/metros/Y-up. Antes de qualquer rerun, incrementar versão e atualizar paths correspondentes, nunca apagar iteração.
- [ ] Testar switch HIGH→BALANCED→HIGH e mount/unmount repetido: sem mudança de Git, textura descartada indevidamente ou crescimento monotônico. Comparar close-up Git antes/depois; protected hashes iguais.
- [ ] Gate: pool válido e app sem mudança visual involuntária fora dos novos materiais. Registrar contagem baseline/pool, sem prometer redução ainda não medida.

## T3 — Ateliê: arquitetura de processo criativo

**Files:** criar `build_frontend_completion_atelier.py`, `completion-v1-atelier.blend/.glb`, `roomLayout.json`, `roomPresentation.ts`, `RoomProcessMotion.tsx`, `scripts/frontend-completion-asset-tests.mjs`, `scripts/frontend-completion-room-tests.mjs`; modificar `AtelierRoomArt.tsx`, delegação STUDIO em `roomOccupationPresentation.ts`.

**Consome:** Ateliê decor-v2 read-only e ficha `05_art_atelier.png`; pool T2.
**Produz:** quatro zonas físicas, anchors/layout consumidos Blender/R3F, amostra `completionRoomSample('STUDIO',lane,time)` e ações coerentes sem resultado operacional.

- [ ] Escrever teste de composição sobre extras GLB: `CreativeZone`, `PreparationZone`, `ReferenceZone`, `ProcessExhibition` existem, bounds dentro do envelope; bancada/peça não se intersectam. Escrever ciclo com stations distintas e retorno exato:

```js
const {roomPresentation}=await loadCompletionModules(['roomPresentation']);
const samples=Array.from({length:800},(_,i)=>roomPresentation.completionRoomSample('STUDIO',0,i*.125));
assert.ok(new Set(samples.map(s=>s.station)).has('CREATION_EASEL'));
assert.ok(new Set(samples.map(s=>s.station)).has('PREPARATION_BENCH'));
assert.ok(samples.every(s=>[s.x,s.y,s.z,s.yaw,s.speed].every(Number.isFinite)));
```

- [ ] Executar tests red; no builder novo importável ou assets não existentes. Não usar teste que meramente procura strings no TSX como prova de composição.
- [ ] Blender: recompor lateral esquerda com cavalete/luz; preparação na direita; arco posterior com bancada rasa/nichos/estudos; uma escultura e maquete. Substituir volumes isolados do kit antigo ao montar esses conjuntos; não sobrepor dois interiores. Usar a ficha como referência de profundidade/material, adaptada ao círculo.
- [ ] Arte: distinguir estudo geométrico, tela em processo e peça concluída; texturas locais compartilhadas e geradas uma vez, sem nova concept art/IA. Integrar UV/frame; eliminar repetição de quatro motivos idênticos. Luz de tarefa quente, superfície fosca; ajuste de exposure global não é solução para acabamento de uma Room.
- [ ] Exportar pelo builder:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' --background --python assets/blender/build_frontend_completion_atelier.py -- --version v1
node scripts/frontend-completion-asset-tests.mjs --room atelier
```

CLI de teste lê `--room` antes de `node:test` registrar casos. Quando usar o runner nativo `node --test`, não passar essa flag customizada ao Node.

- [ ] Integrar path `/assets/arcadia/completion-v1-atelier.glb`, anchors e pivô `CreativeTaskLight`; `completionRoomSample` retorna campos acima, wrapper mantém Presence/actionForPresence existentes. Não usar `WORKING` fictício para obrigar animação.
- [ ] QA real: navegação/foco/entrada, 2 ciclos naturais, perspectivas ampla/no-label/equipment; comparar ficha, densidade e trabalho legível. Rodar performance Room em três perfis com ambientação ainda ausente. Iterar geometry/material/posição até compor ambiente, salvando resultados intermediários.
- [ ] Gate de saída: quatro zonas reconhecíveis, caminho livre em todas as fases/pausas, sem clipping e delta de calls registrado dentro do budget ou exceção documentada. Status visual segue pendente humano.

## T4 — Lab: scanner protagonista e infraestrutura

**Files:** criar `build_frontend_completion_lab.py`, `completion-v1-lab.blend/.glb`; ampliar `roomLayout.json`, `roomPresentation.ts`, `RoomProcessMotion.tsx`; modificar `LabRoomArt.tsx`, delegação LAB, visitas locais Lab em `inhabitedCirculationPresentation.ts`; testes asset/clearance.

**Consome:** Lab decor-v2, ficha `02_laboratory.png`, preservação displays/read-only projection.
**Produz:** scanner com pivôs `AnalysisOpticsPivot`, `AnalysisSampleSupport`, base/alimentação; bancada secundária e armazenagem integrada.

- [ ] Tests red para scanner/amostra/óptica dentro do envelope, amostra acima do suporte e sem sobreposição; monitor legível e route reach scanner. Exemplo GLB:

```js
assert.ok(scene.getObjectByName('AnalysisOpticsPivot'));
assert.ok(scene.getObjectByName('AnalysisSampleSupport'));
assert.ok(scanBounds.min.y>=benchSurfaceY);
assert.ok(clearanceReport.intersections.length===0);
```

`benchSurfaceY` vem dos anchors JSON; `clearanceReport` usa volumes reais GLB pelo helper criado em T1, com a verificação espacial mais ampla descrita em T7.

- [ ] Modelar um scanner posterior levemente à esquerda com carenagem, câmara/óptica, suporte e conexão elétrica; diminuir rack/caixas repetidas substituídos pela armazenagem integrada. Nenhuma coluna de energia duplicando Núcleo. Bancada lateral conectada, instrumento secundário em suporte.
- [ ] Exportar `build_frontend_completion_lab.py -- --version v1`; testar GLB e anchors finitos. Atualizar path/posição display sem mudar `projectOperationalRoomState` nem conteúdo canônico.
- [ ] Animar orientação e varredura em pivôs/uniforms sem Canvas upload por frame; restrições BLOCKED/WAITING/Emergency/reduced motion permanecem. Efeito ilustrativo não cria resultado científico.
- [ ] Refazer rota residente, observador e visitante somente na projeção local; verificar cabeça/asa contra guarda-corpo em todo o ciclo, visitante ao scanner esquerdo e residente no lado direito. Preservar identidade/circulação geral dos Agents existentes.
- [ ] QA ampla/no-label/óptica + vídeo análise natural, benchmark de material/architecture da Command, Room três perfis. Gate: ciência pela forma da sala, um protagonista, sem clipping/medição fictícia e custo explicado.

## T5 — Academia: resolver silhueta industrial

**Files:** criar `build_frontend_completion_academy.py`, `completion-v1-academy.blend/.glb`; modificar `room-asset-selection.mjs` path ACADEMY, anchors Academy e `RoomProcessMotion.tsx`; criar `scripts/frontend-completion-academy-silhouette.mjs`; ampliar asset/clearance tests.

**Consome:** decor-v2 Academy, ficha `04_academy.png`, Command baseline HIGH/BALANCED.
**Produz:** arena desocupada, aparelhos com forma resolvida e evidência pareada de silhueta.

- [ ] Test red: footprint de equipamento não invade arena; armature/aparelho têm componentes inclinados/apoios reais; ação visual não atravessa carenagem. Marcar grupos `ResistanceAssembly`, `LoadAssembly`, `TacticalAssembly` no GLB.

```js
for(const name of ['ResistanceAssembly','LoadAssembly','TacticalAssembly'])
 assert.ok(scene.getObjectByName(name),name);
assert.deepEqual(report.arenaIntersections,[]);
assert.ok(report.equipmentBounds.every(b=>b.distanceFromArena>0));
```

- [ ] Remodelar volumes existentes, não revestir caixas com LEDs: estrutura inclinada de resistência, cabo/retorno/ancoragem, amortecedor protegido; suporte de cargas com encaixes e carenagem distinta; estação tática integrada à parede. Manter equipamento físico e simulação ofensiva, centro livre.
- [ ] Exportar `build_frontend_completion_academy.py -- --version v1`, manter arena e accents atuais. Capturar câmera fixa frontal e 3/4 no app antes/depois com material neutro privado; não alterar arquivos/produto para fazer silhouette shot.
- [ ] Integrar path e ações blocadas leves nos pivôs `ResistanceHandlePivot`/`LoadSupport`; relacionar pose de Agent com equipamento sem física ou score. Testar transições de Presence e pausa com handlers existentes.
- [ ] Fazer prancha de comparação real Academy versus Command no mesmo perfil/escala perceptiva: bordas, materiais, densidade, profundidade e luz. Não escolher só close-up favorável.
- [ ] Rodar `node scripts/frontend-completion-academy-silhouette.mjs`, asset/clearance tests e três perfis. Gate humano disponível: silhueta mudou estruturalmente e deixou de ler caixas/blocos; detalhe superficial não passa mesmo com QA verde.

## T6 — Oficina/Maintenance: célula conectada e ação

**Files:** criar `build_frontend_completion_workshop.py`, `completion-v1-workshop.blend/.glb`, `src/world/completion/maintenancePresentation.ts`; modificar path WORKSHOP, anchors, `WorkshopArmMotion.tsx`/`workshopArmPresentation.ts`, integração visual Maintenance em `SupportWorld.tsx`/`worldPresentation.ts`; ampliar tests de braço/rotas.

**Consome:** braço de seis pivôs Repair, Maintenance atual e seus bot.action/presence somente de leitura.
**Produz:** cradle/energia/scanner/dock no alcance; `completionMaintenanceSample(time:number,armPhase:string)` retorna `{offset:[number,number,number],yaw:number,gazeTarget:[number,number,number],gesture:'OBSERVE'|'TOOL'|'REST'}`. Não cria ação operacional.

- [ ] Escrever tests red para extremos articulares e peça: `RepairYaw`, `RepairShoulder`, `RepairElbow`, `RepairWrist`, `RepairGripper`, `RepairPart` continuam; peça permanece sobre/na pinça quando held, sem penetration em bancada. Corpo/ferramenta Maintenance fora do volume do braço em todas as fases.

```js
const samples=Array.from({length:800},(_,i)=>workshopArmPose(i*.05));
assert.ok(samples.some(p=>p.held));
assert.ok(samples.some(p=>p.phase==='INSPECT'));
assert.ok(cellClearance(samples,assetBounds).minimum>0);
// cellClearance é função read-only do harness T1, não controller/physics de produto.
```

- [ ] Blender: manter pivôs/names, integrar base+bancada+cradle+scanner+dock+energia; ajustar targets à geometria exportada. Cabos terminados e fora da junta móvel. Reduzir ferramentas redundantes. Source original nunca salva alterações.
- [ ] Exportar `build_frontend_completion_workshop.py -- --version v1`; integrar path, atualizar offsets da peça/IK à bancada real. Preservar signature `workshopArmPose(seconds)` e nomes de fases existentes, sem regressão de `held`/gripper.
- [ ] Maintenance aproxima, orienta-se ao scanner/peça, inspeciona, gesticula ferramenta e retorna. Sincronização local pode ler `WorkshopInterior.userData.armTime/armPhase` por ref obtida no mount; não fazer traversal por frame nem escrever no Core. Se braço indisponível, usar pose neutra segura e registrar falha de QA, não fingir reparo.
- [ ] Respeitar paused/interrupted/presence do SupportWorld. Git no mesmo componente mantém ramo/paths/materiais exatamente como antes. Não modificar `supportModelPose`, engine, fixture ou insignia para criar atividade.
- [ ] QA vídeo de pelo menos um ciclo do braço e rotina completa Maintenance com pausa/retomada em logs separados; comparar benchmark Command. Gate: a cadeia braço→peça→scanner→ferramenta é visível e alcançável; cabeças, tool e juntas livres; custo três perfis explicado.

## T7 — Command: circulação completa com dois Agents reais

**Files:** criar `build_frontend_completion_command.py`, `completion-v1-command.blend/.glb`, `scripts/frontend-completion-clearance-tests.mjs`, `scripts/frontend-completion-command-route.mjs`; modificar path Command, amostras COMMAND/visita local em `roomPresentation.ts`/`roomOccupationPresentation.ts`/`inhabitedCirculationPresentation.ts`; integração CommandAgentRoutine em `AlphaPresentation.tsx` preservando clock/gates.

**Consome:** Command atual, modelos em escala `3.18 × .85`, residente e visitante existentes. `agent-1`/`agent-4` pertencem à circulação única atual; não criar segundo corpo do mesmo ID.
**Produz:** percurso de residente completo e rota/apron independente do visitante, layout com clearance real validado. Não modifica Core room association nem trajetória estrutural do anel.

- [ ] Test red com matriz de fases independentes (0,125s, ciclo de cada rota) e segundo Agent parado em cada amostra. Verificar malhas de head/body/arms com transforms reais, footprints GLB de mesa/chairs/consoles/rail; raio central sozinho não serve.

```js
for(let a=0;a<residentCycle;a+=.125){
 for(let b=0;b<visitorCycle;b+=.125){
  const first=residentPose(a),second=visitorPose(b);
  assert.ok(minBodyClearance(first,second,agentGeometry)>0);
  assert.equal(furnitureIntersections(first,commandGeometry).length,0);
  assert.equal(furnitureIntersections(second,commandGeometry).length,0);
 }
}
assert.deepEqual([...visitedStations],['ENTRY','SIDE_STATION','STRATEGY_TABLE','OPPOSITE_STATION','EXIT']);
assert.equal(agentScaleBefore,agentScaleAfter);
```

Usar exports da biblioteca de geometria T1; não duplicar algoritmos entre tests. Margem planejada ≥5cm corpo/mobiliário e ≥10cm entre corpos, ajustada se a geometria detalhada revelar overhang. Qualquer clearance negativo bloqueia.

- [ ] Blender: reduzir/mover mobiliário que invade percurso; mesa e painel preservados. Reservar dois corredores em torno da mesa e recessos laterais do segundo corpo. Remover cadeira inconveniente antes de ampliar área; não reduzir escala. Exportar footprints/anchors para JSON e conferir que não alterou volume global/topologia.
- [ ] Implementar sequência entrada→estação lateral→mesa→estação oposta→saída com ease/tangentes contínuas e pausas de observação. Replanejar espaçamento se teste falhar, sem ajustar teste para ignorar obstáculo. Sample retorna todas as stations na ordem dentro de um ciclo.
- [ ] Visitante real permanece visível na Command tempo suficiente para um ciclo inteiro do residente, em rota/apron independente; duração local pode mudar sem mudar circulação externa ou identidade. Validar entrada/saída do visitante contra residente e comparar suas fases independentes, incluindo OFFLINE/WAITING/BLOCKED. A associação do Core permanece a original.
- [ ] Exportar `build_frontend_completion_command.py -- --version v1`; `node --test scripts/frontend-completion-clearance-tests.mjs`; preservar escala do Agent/assetPaths e rosto/Git.
- [ ] QA app: aguardar chegada natural do visitante, registrar IDs únicos e duas meshes simultâneas, gravar residente completando rota enquanto segundo move/ocupa outra estação. Não avançar clock, teleportar visitante nem clonar Agent para vídeo. Separar teste privado de pausa/estado da evidência natural.
- [ ] Gate: vídeo cobre ciclo completo com ambos identificados em telemetria; zero clipping/congestionamento, mesa/cadeiras/acesso livres e budgets por perfil registrados. Foto vazia da Command não atende.

## T8 — Acessos e praça, sem tocar Núcleo

**Files:** criar `build_frontend_completion_shared.py`, `completion-v1-access.blend/.glb`, `completion-v1-plaza.blend/.glb`, `PlazaInfrastructureArt.tsx`; modificar path `RoomAccessArt.tsx` e mount `AlphaHabitat` em `AlphaPresentation.tsx`; ampliar asset/porta/circulação tests.

**Consome:** kit decor-v2-access, espaços existentes da praça, ficha `06_central_plaza_dome.png`, boundaries atuais.
**Produz:** kit de acesso compartilhado com depth/sill/vedação e quatro conjuntos de infraestrutura de praça (2 apoios/docks, 2 wayfinding), não novas entidades/funções.

- [ ] Test red: nenhum novo footprint invade vias/radius do Núcleo; acessos mantêm vão útil e offsets Command específicos; mounts não adicionam handlers navegacionais.

```js
assert.equal(accessMeta.connectionCount,4); // Quatro gateways existentes, não novas conexões.
assert.equal(plazaMeta.supportCount,2);
assert.equal(plazaMeta.wayfindingCount,2);
assert.deepEqual(report.coreZoneIntersections,[]);
assert.deepEqual(report.circulationIntersections,[]);
```

- [ ] Construir jambas, soleira, LED e sinalização ligados ao piso/parede; reusar material/meshes entre cinco thresholds. Não estreitar porta ou obstruir raio de seleção. Gateways estruturais existentes não são reconstruídos; a porta mantém travel/trigger.
- [ ] Modelar docks/apoios e orientação na escala de Agent junto à infraestrutura atual. Etiquetas neutras/room names existentes, sem bateria/charging runtime. Agrupar/instanciar staticprops, com sombras apenas quando perceptíveis.
- [ ] Exportar dois assets pelo `build_frontend_completion_shared.py -- --version v1`; montar somente VESSEL/integrated, manter Campus e Núcleo byte iguais.
- [ ] Tests positivos/negativos de proximidade e vidro/frame raycast-through; vídeo da porta abrindo/fechando na passagem real. Rodar performance de Panorama e Rooms; registrar custo global mesmo que kit off-camera participe das sombras.
- [ ] Gate: melhora de infraestrutura, nenhuma nova via, Corezone e circulação desimpedidas, forma/estado do Núcleo intocados.

## T9 — População ambiental: assets reutilizados e sem identidade operacional

**Files:** criar `build_frontend_completion_population.py`, `completion-v1-git-chassis.blend/.glb`, `completion-v1-maintenance-chassis.blend/.glb`, `ambientPopulation.ts`, `AmbientActorInstances.tsx`; testes `frontend-completion-population-tests.mjs`/asset.

**Consome:** geometrias aprovadas Git/Maintenance/Agent/Drone como fontes read-only; render opt-in pool. Não modificar os paths oficiais.
**Produz:** dez configs visuais e renderer instanciado por parte/material, com faces/rotors individuais; dois Git-class compartilham um derivado neutro.

- [ ] Test red: exatamente dez actors, regiões/kinds corretos, dois Git-class; objetos não têm `presence`, `agentId`, `supportId`, mission/permissions; key é só chave de render. Exemplo:

```js
const {ambientPopulation}=await loadCompletionModules(['ambientPopulation']);
const actors=ambientPopulation.ambientPopulation;
assert.equal(actors.length,10);
assert.equal(actors.filter(a=>a.kind==='GIT_CHASSIS').length,2);
for(const a of actors)for(const key of ['presence','agentId','supportId','missionId'])
 assert.equal(Object.hasOwn(a,key),false);
assert.deepEqual(actors.filter(a=>a.kind==='GIT_CHASSIS').map(a=>a.region).sort(),['DOME','RING']);
```

`ambientPopulation` exporta readonly configs `{key,kind,region:'RING'|'DOME'|'OUTER',route,phaseOffset}`. Regions são tags internas de apresentação.

- [ ] Abrir fonte Git read-only; **no derivado** remover mesh/decal do PNG/símbolo e acessórios semanticamente oficiais, substituir por marcador industrial neutro. Export não inclui imagem protegida nem branch-logo antigo. Mesmo procedimento neutro para Maintenance-class; official wrench/face permanecem intactos na fonte oficial.
- [ ] Asset test: scan de imagens/texturas GLB do chassis não contém hash do PNG; nenhum node `OfficialGitInsignia`; `AmbientIndustrialMark` presente; compare source Git/PNG hash antes/depois. Nenhuma alteração de Git Bot oficial por pooling.
- [ ] Renderer usa geometria source compartilhada e transforms por pivot; shells/partes instanciadas quando material/deformation seguro. LEDs podem usar instance color/uniform individual; não usar SupportBotModel com Presence falsa. Instâncias e bounds recalculados conservadoramente para frustum culling.
- [ ] Ausência de asset registra erro de QA e não gera novo Agent/placeholder operacional. `dispose` não libera buffers GLTF compartilhados; mount/unmount mantém references/heap estáveis. Raycast dos NPCs é noop e não intercepta clique na Room.
- [ ] Gate: família reconhecível e finish consistente, duas unidades Git-class neutras, modelos oficiais intactos, actors não aparecem em nenhuma UI operacional. Medir custo parcial antes de liberar todos em movimento.

## T10 — WorldLifeDirector, drones, meteoros e efeitos

**Files:** criar `worldLifePresentation.ts`, `WorldLifeDirector.tsx`, `AmbientMeteor.tsx`, `qaBridge.ts`, tests `frontend-completion-world-life-tests.mjs`; modificar mounts em `World.tsx` e visual doors/meteo de `AlphaPresentation.tsx`; gate ilustrativo em `ReadOnlyDisplayMotion.tsx`; ajustes Drone visual em SupportWorld/worldPresentation sem alterar contratos.

**Consome:** dez configs, geometria instanciada T9, volumes existentes somente read-only, context LifeContext.
**Produz:** amostra e relógio visual, efeitos sem sincronização coletiva, hooks privados de custo. Meteoro antigo desativado no mount integrado para evitar duplicação; starfield/moon/Núcleo permanecem.

- [ ] Test red: determinismo, pausas, masks individuais, fases desencontradas e nenhum Presence/Core import. Invalid delta (negativo/NaN) não acelera ou corrompe, delta clamped a 0,1s; reduced motion congela; resume não inclui tempo passado em pausa.

```js
const {worldLifePresentation:life}=await loadCompletionModules(['ambientPopulation','worldLifePresentation']);
const mask={population:true,agents:true,chassis:true,drones:true,meteor:true,displayEffects:true};
const s=life.createWorldLifeState(7),context={paused:false,reducedMotion:false,mask,obstacles:[]};
life.stepWorldLife(s,.08,context);const before=s.time;
life.stepWorldLife(s,30,{...context,paused:true});assert.equal(s.time,before);
const resumed=life.stepWorldLife(s,.08,context);assert.ok(Math.abs(resumed.time-before-.08)<1e-8);
const hidden=life.stepWorldLife(s,0,{...context,mask:{...mask,population:false}});
assert.ok(hidden.actors.every(a=>!a.visible));
```

- [ ] Escrever scheduler de no máximo dois actors de piso movendo simultaneamente, com lugares de repouso seguros; drones em rotas distintas e altitudes/hover/banking coerentes, rotores giram com props refs próprias. Pausar rota de NPC antes de aproximação a Agent real, recuo somente por corredor já seguro; nunca reposicionar o Agent real. Não deixar NPC parado dentro de trigger/acesso.
- [ ] Tests de meteorSample: varrer 600s em passos 0,02s, extrair início/fim de cada burst; primeiro entre 20–30; intervalos 35–50; durations 2,5–3,5; sem overlaps. Seed estável por sessão para reprodutibilidade, não Date.now por frame.
- [ ] Montar diretor num proprietário estável da cena, fora das branches de Focus/Room. Retenção de relógio durante previews que desmontam render utiliza estado local do proprietário Canvas, não Core/localStorage. Campus não mostra NPCs; retorno à Nave preserva ciclo efêmero sem avançar invisível por wall clock.
- [ ] Portas reconhecem explicitamente `userData.ambientDoorProxy` em volumes visuais; nunca marcar actor como canonicalAgent/supportCharacter. Cache das refs no mount/cleanup; nenhuma duplicação de detecção por mesh. Uniforms de tela apenas ilustrativos; alerta operacional conserva prioridade.
- [ ] Bridge privado em DEV:

```ts
// Tipos exportados de qaBridge.ts; não menu/preferência de produto.
type CompletionQA = {
 setMask(patch:Partial<AmbientMask>):void;
 getSnapshot():LifeFrame;
 resetSessionForMeasurement(seed:number):void;
};
// window.__ARCADIA_COMPLETION_QA__; remover no cleanup e inexistente em build de produção.
```

Reset permitido somente para runs pareados de performance/testes; vídeos de evidência não fazem seek/reset após iniciar percurso.

- [ ] Browser QA: máscaras separadas, Emergency Pause durante voo/porta, retorno ao Focus/Room mantém clock, NPC sobre click não altera Core/counts; pelo menos dois bursts naturais no Panorama, drone completo sem clipping. Rodar novos tests, budget parcial e Core hash.
- [ ] Gate: movimento distribuído e compreensível, sem parque temático; dez actors existem, mas não todos em deslocamento; Git/Núcleo/semântica operacional protegidos.

## T11 — Performance integrada e custo individual

**Files:** completar `frontend-completion-performance.mjs`; criar `frontend-completion-effect-costs.mjs`, `frontend-completion-budget-tests.mjs`, `frontend-completion-performance-report.mjs`; gerar `review/.../performance/after/`, `costs/`, `PERFORMANCE.md`.

**Consome:** baseline T1, QA bridge T10, câmeras/estados registrados, scene telemetry existente.
**Produz:** 18 casos after × 2 repetições, tabelas delta e atribuição de custo por grupo. Não escreve perfis/settings de produto persistidos.

- [ ] Testar classificação quantitativa antes de medições. Criar/exportar `classifyDrawBudget(before:number,after:number):{delta:number;gate:'WITHIN'|'ANALYZE'|'VISUAL_EXCEPTION_REQUIRED'}` no script report sem execução ao importar; entradas ausentes/zero inválido geram erro explícito.

```js
assert.equal(classifyDrawBudget(100,109).gate,'WITHIN');
assert.equal(classifyDrawBudget(100,112).gate,'ANALYZE');
assert.equal(classifyDrawBudget(100,116).gate,'VISUAL_EXCEPTION_REQUIRED');
assert.throws(()=>classifyDrawBudget(0,100));
```

- [ ] Executar sequencialmente, sem outros browsers GPU ou transcode/lint/hash:

```powershell
node scripts/frontend-completion-performance.mjs --stage after --views panorama,room-0,room-1,room-2,room-3,room-4 --profiles HIGH,BALANCED,PERFORMANCE --viewport 1440x900 --frames 120,360 --repeats 2
node scripts/frontend-completion-effect-costs.mjs --viewport 1440x900 --profiles HIGH,BALANCED,PERFORMANCE --frames 120,360 --repeats 2
node scripts/frontend-completion-performance-report.mjs
```

- [ ] Medir população on/off integral e ablações separadas: Agents genéricos; chassis (Git-class + Maintenance-class); drones; meteoro; efeitos de tela. Vidro, sombras, AO, bloom, environment e vegetação com toggles privados separados para diagnóstico. Manter população/qualidade/câmera iguais nos demais fatores, identificar interação entre custos; diferenças não são necessariamente aditivas.
- [ ] Ao desligar actor/grupo no harness, excluir mesh, sombra, propulsão e atualização do seu clock/pose; preservar seu estado para retomada. Clock do diretor pode continuar servindo grupos ativos; clocks de grupos desligados ficam congelados. Reportar diferença entre geometric draw calls, shadow/transmission/postprocess calls e main render; não misturar denominadores no delta.
- [ ] Registrar browser/GPU, viewport/DPR/drawing buffer, profiles, frames, timings e fase dos actors. Contagem carregada versus visível de materiais/meshes/texturas separada; triangles submetidos incluem passes, triangles únicos GLB em outra coluna. Heap não é VRAM; VRAM indisponível fica indisponível. Repetir casos divergentes em sessions limpas e preservar todos os runs.
- [ ] Budget Room/perfil usa baseline pareado all-pass calls e também main-pass diagnóstico. >10% investigar/batch; >15% criar registro `COST_EXCEPTION` com asset/grupo, delta absoluto/relativo, before/after que prove ganho, alternativas tentadas e decisão humana pendente. Não mascarar aumento removendo efeito do HIGH. Panorama tem delta explicado e ablações mesmo sem limite percentual Room aplicado.
- [ ] Justificativa de materiais/meshes/triângulos: todo crescimento fica na tabela; considerar relevante aumento >10% em meshes/triângulos únicos da Room, qualquer novo material não compartilhável e qualquer nova textura grande (>2048 por lado). Esses gatilhos exigem análise, não qualidade automática menor. Nenhuma exceção de budget equivale a aceite visual.
- [ ] Gate: 18 pares completos, resultados não filtrados, maiores gargalos tratados por pooling/batch/instancing/culling, limitações HIGH/BALANCED descritas. Se budget excedido sem ganho visual defensável, voltar à tarefa de asset responsável antes de fechar pacote.

## T12 — Build, lint e regressões Blocos 01–03

**Files:** criar `scripts/frontend-completion-unit-suite.mjs`, `frontend-completion-functional-suite.mjs`, cópias `frontend-reg-*.mjs` de helpers atuais com destinos novos; gerar logs `review/.../regressions/`. Não sobrescrever scripts/expectativas antigos.

**Consome:** Node tests novos e suites anteriores, adapters locais existentes; nenhuma chamada a LLM/serviço real.
**Produz:** resultados separados de checks novos, regressões, erros históricos e preservação.

- [ ] Selecionar suites atuais `decor-reg-polish2-test-{nucleus-engine,rooms-engine,foundation,support,support-notice,support-model,support-route,alpha-final-agent,room-finalization-agent-scale,room-finalization-composition,room-finalization-selection,runtime-art}` e motion/room-route/arm/tour/bot-clearance. Copiar helpers que escrevem outputs para nomes `frontend-reg-*`, alterando **somente destino e path de derivado quando teste validava seleção visual antiga**; registrar diff. Não importar script de topo que escreve na pasta antiga.
- [ ] Executar sequência e salvar stdout/stderr/status por caso:

```powershell
npm run build
npm run lint
node scripts/frontend-completion-unit-suite.mjs
node scripts/frontend-completion-functional-suite.mjs
node scripts/frontend-completion-preservation.mjs --stage after
```

- [ ] Gate de build e testes novos: devem passar. Comparar falhas lint/runtime-art com baseline T1; três unused vars em dois helpers históricos e duas expectativas legacy já observadas não podem virar PASS retroativo. Se persistirem byte iguais, reportar full lint/suite com falha histórica e scoped checks em separado. Toda falha nova é corrigida no escopo responsável, não suprimida.
- [ ] Browser: Panorama zoom in/out/drag/click, five tags, seleção 3D, Focus/drawer/Enter/Back, resize 1000×800/1440×900/1920×1080, Campus, preferências sidebar Expandido/Compacto/Oculto e glass opacity. Props/NPCs não bloqueiam eventos e transições camera existentes continuam.
- [ ] Operacional: intent→plan→approval→execution→events→completion usando mocks atuais; pedido de permissão chegando em outra tela e dentro de Room; ALLOW/ASK/DENY; Presence canônica; emergência; troca de foco com execução background. Não criar missão nova só para captura.
- [ ] Isolamento NPC: comparar IDs/counts/registries online e permissões antes/depois de um ciclo natural, com runtimes operacionais conhecidos; nenhum actor ambiental entra no snapshot. Monitorar dispatch/eventos e distinguir notificações reais esperadas de falsa notificação ambiental. Hash comprova arquivos, não substitui este teste em runtime.
- [ ] Lifetime: navegar Nave/Campus/Agent preview/Room repetidamente; referências de materiais, geometrias e heap não crescem continuamente depois de warm-up/GC disponível. Pausar em movimento com segundo Agent estacionário e testar retorno; resetSession não usado nesse teste.
- [ ] Gate: comportamento preservado, logs completos e nenhuma alteração proibida. Nova falha de Core/contrato bloqueia entrega; rollback de mounts/derivado visual usa cópia registrada, nunca reset global.

## T13 — Capturas, seis vídeos e identidade humana

**Files:** criar `scripts/frontend-completion-evidence.mjs`, `frontend-completion-media-qa.mjs`, `frontend-completion-gallery.mjs`; gerar `review/.../after/screenshots/`, `video/`, `raw-video/`, `comparison.html`, `README.md`, `QA.md`, `DIFFERENCES.md`, `REVIEW_STATUS.md`.

**Consome:** app real integrado, câmera pareada T1, refs aprovadas, logs/actor IDs atuais.
**Produz:** 35 capturas Room mínimas + Panorama/praça/bots/acessos/comparações e seis vídeos com proveniência verificável.

- [ ] Capture script derivado de `room-decoration-evidence.mjs`, com output novo e sete shots por Room: Focus, interior, no-label, equipamento, entrada, Agent dentro, ampla. HIGH 2560×1440 para shots principais; before/after comparável em mesma câmera/resolução. Não retoque/compostilhe WebGL com arte conceitual.
- [ ] No-label: esconder chrome/nome/tag e headers nominativos em contexto privado, preservar equipamento/arte/arquitetura; backup/restauração de textures/styles/visibility em `finally`. Não apagar toda tela/equipamento, o que alteraria identidade. Disponibilizar ordem embaralhada e folha de respostas em branco para Gabriel; sem atribuir taxa de reconhecimento inventada.
- [ ] Capturar Academia silhouettes before/after e lado a lado com Command; mostrar volume neutro e render normal. Closeups de encaixes e cenas amplas incluem espaços mortos, circulação e densidade; não recortar gargalos fora da foto.
- [ ] Gravar seis clips reais, duração definida por ciclo demonstrado:

| Clip | Prova mínima |
| --- | --- |
| `atelier-process` | Quatro zonas, material/luz e Agent completando circuito criativo |
| `lab-analysis` | Scanner/óptica/análise, estação e Agent com ida/retorno |
| `workshop-maintenance` | Ciclo braço+peça e Maintenance orientando/inspecionando, sem atravessar |
| `academy-training` | Arena livre, aparelhos físicos/táticos, aproximação/ação/retorno |
| `command-two-agents-full-route` | Residente percorre todas as stations com visitante real independente simultâneo |
| `dome-life` | População neutra, drones diferentes, chassis Git-class no anel/cúpula, portas, telas e meteoro se ocorrer |

- [ ] IDs reais e stations/positions/timestamps no JSON acompanhante. Record esperar ciclo natural; Command começa quando visitante chega e cobre full resident cycle, sem seek/replay/teleport. Dome-life grava cerca de 90s de apresentação ativa para observar frequência, duração e calma; registrar se meteoro não foi enquadrado, não alegar prova ausente.
- [ ] Salvar WebM original e MP4 de reprodução na mesma velocidade após QA/performance. `ffprobe` valida duração/dimensões/fps/áudio; sem narrativas de sucesso baseadas só em tamanho de arquivo. Audit de screenshots com decode/viewport e links da galeria funcionando, caminhos locais relativos dentro da pasta entregue.
- [ ] Media QA falha se vídeo obrigatório ausente, frames ilegíveis ou Command só mostra um body/ID. Galeria separa before, after, refs e cada iteração rejeitada, com datas/perfis/asset versions. Nenhum mock de screenshot substitui imagem real do app.
- [ ] Gate: conjunto completo e navegável para revisão humana; status de todos os documentos `VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW`.

## T14 — Revisão técnica, entrega e STOP

**Files:** completar `QA.md`, `DIFFERENCES.md`, `PERFORMANCE.md`, `README.md`; criar `scripts/frontend-completion-delivery.mjs`; entregar pasta/ZIP novos em `entregas/Arcadia-Frontend-Completion-2026-10-06-Review-v1/` e `.zip`.

**Consome:** outputs T1–T13, spec/plan e preservação. Revisão Native preservada usa reviewer independente somente após execução autorizada; não dispara reviewer/implementer durante planejamento.
**Produz:** pacote para Gabriel com decisão visual pendente, nenhuma próxima etapa automática.

- [ ] Revisar scope/diffs efetivos contra allowlist e todos os SHA protegidos. Revisão técnica independente olha integração/claridade dos módulos/pool/rotas/bugs, não se declara juiz de paridade estética. Corrigir achados reais e repetir só checks afetados; preservar evidências anteriores.
- [ ] Relatório por área: problema anterior, mudança estrutural, materiais/spacing/animação, before/after, delta custo, diferenças remanescentes da ficha. Distinguir envelope circular adaptado, simplificações de detalhe/perfil e limitações de performance; não vender número de props como qualidade.
- [ ] Empacotar review completo, spec/plan, fontes derivadas/GLB manifest/source subset e instruções; explicitar se pacote não é app executável completo. Não incluir credenciais/node_modules. Verificar inventário SHA256/CRC/links e preservar ZIPs históricos.
- [ ] Entrega local por padrão; não reenviar para Drive/conta externa implicitamente. Se upload deste novo pacote for solicitado, o local completo torna a ação revisável antes do upload; não trocar contas.
- [ ] Abrir `comparison.html` no navegador/app quando permitido e linkar pasta/ZIP/relatórios. Reportar build/lint/unit/regressões com alcance e falhas históricas, custos/limitações e qualquer evidência ausente.
- [ ] Encerrar em `VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW`; não congelar, não iniciar bloco funcional, novas telas ou passe de anel/habitat/Agent Bay. Gabriel decide aceite e continuidade.

## Cobertura e gates de revisão do plano

| Requisito | Tarefa/evidência |
| --- | --- |
| Arquitetura e quatro zonas Ateliê | T3; wide/no-label/process video |
| Scanner protagonista e Lab ciência | T4; scanner geometry/analysis video |
| Academia híbrida, silhueta, benchmark Command | T5; silhouette + comparação direta |
| Oficina conectada e Maintenance trabalhando | T6; clearance e ciclo completo |
| Command dois Agents, full route, escala mantida | T7; matriz fase/freeze + vídeo IDs reais |
| Acessos existentes e infraestrutura praça | T8; porta/piso e Core-zone clearance |
| Git oficial/PNG/Núcleo/Core preservados | T1/T2/T9/T12/T14; hashes + runtime visuals |
| Dois Git-class neutros e dez actors visuais | T9/T10; configuração, imagem sem PNG e isolamento Core |
| WorldLifeDirector visual e meteoros 35–50s | T10; scheduler e bursts reais |
| Material pooling/instancing/batching e budgets | T2/T9/T11; referências/dispose e 18 pares |
| Performance all profiles/atores/efeitos isolados | T1/T11; raw measurements/custos |
| UI/Presence/Permissions/background/pausa/zoom | T12; functional/browser reports |
| Capturas 7 por Room, seis vídeos, no-label | T13; media audit + galeria humana |
| Telas adiadas, scope/STOP/human acceptance | Global/T14; README/status |

Self-review do plano: tarefas cobrem todos os seis ajustes e escopo da spec; interfaces de apresentação isoladas; caminhos antigos apenas fontes/read-only; no redo de Core. Antes de executar, registrar review de Gabriel deste documento. Pendência atual é aprovação do plano, não uma autorização para começar uma tarefa preparatória de produto.

## Adendo de execução autorizado por Gabriel
Reabrir T3–T6: preservar capturas do estado anterior ao feedback; criar GLB/native envelope ampliado sem mover centros; iterar Ateliê v8 → Lab v5 → Academia v4 → Oficina v3 com equipamentos/materiais fiéis. Não alterar Command v3. Revalidar full-body clearance, máscaras/pausa, câmera/seleção e geometria/instancing. Repetir T11–T14 nos assets novos; preservar resultados anteriores. A autorização explícita para aumentar as salas substitui o limite dimensional anterior dessas quatro Rooms; topologia operacional e demais limites continuam.

