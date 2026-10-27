# Arcádia — Character Life, Motion, VFX & Lab Performance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans para executar em modo Native, task-by-task, somente depois da aprovação deste plano. A escolha Native anterior é preservada. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar intenção, personalidade e sustentação visual aos cinco personagens existentes e corrigir a regressão de custo do Lab, preservando o ganho visual do v8 e todos os contratos operacionais.

**Architecture:** Um contexto efêmero de apresentação resolve pose, relógios, expressões e VFX; os renderers aplicam esse resultado sem disputar joints. As rotas existentes continuam donas do deslocamento e o Core continua dono dos fatos operacionais. GLBs aprovados são reutilizados; somente Lab e pivôs mínimos necessários de Drone/Almofadas recebem derivados versionados, com materiais/instancing já existentes.

**Tech Stack:** Windows/PowerShell, Blender 5.2/Python, React 19, R3F 9, Three.js 0.180, drei 10, TypeScript 5.9, Vite, Node.js/node:test, Playwright/Chrome, composer próprio e shaders locais. Nenhuma dependência nova prevista.

**Spec:** [2026-10-07-character-life-motion-design.md](C:/Dev/Arcaica/docs/superpowers/specs/2026-10-07-character-life-motion-design.md), aprovada por Gabriel em 2026-10-07, incluindo equivalentes de reação por família e linhagem obrigatória do Lab v8.

`SPEC STATUS: APPROVED`

`PLAN STATUS: APPROVED`

`IMPLEMENTATION STATUS: AUTHORIZED`

`VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW`

Este arquivo contém instruções futuras. Comandos, testes, assets e resultados previstos abaixo não foram executados/criados por escrever o plano. T14 anterior permanece aberta; não herdar PASS nem autoaprovar sua exceção.

## Global Constraints

- `Core state → Event / projeção existente → apresentação → UI/3D`.
- Prioridade: **EMERGENCY/ALERT → CONTEXT_ACTION → REACTION → MOVEMENT → IDLE**; um dono por canal, nenhum clock oculto rodando sob freeze.
- Presence permanece OFFLINE / IDLE / THINKING / WORKING / WAITING / BLOCKED / ALERT / SUCCESS / EXHAUSTED. Emoção/gesto/recovery não são entidades/Presence novas.
- Core, contratos, adapters, IDs, entidades, missões, permissões, Command Room, Núcleo, topologia, circulação macro, arquitetura externa, Agent Bay e novas telas/backend permanecem protegidos.
- Git oficial: `identity-user-v2-git.glb/.blend`, `branding/GitHub_User_Approved.png`, casco, símbolo, escala e âncora preservados; não reexportar. Maintenance preserva casco/face/mochila/chave.
- NPCs/WorldLife sem Core/Presence/online count/permissões/notificações; população, keys e rotas regionais atuais mantidas.
- Socket local herda position/quaternion/scale do rig móvel; wash de solo separado. Drive de idle **25–40%**, cooldown de clique **2,5s** de tempo visual ativo.
- Agent possui 12 expressões mínimas. Drone/Almofadas usam equivalentes próprios quando necessário; nenhuma face genérica imposta por obrigação de contagem.
- Sem setState por frame, alocação recorrente de Vector3/Quaternion/material/texture, mixer duplicado, luz/ContactShadows por actor ou partículas em massa.
- Composer, GTAO/SSAO, Bloom, tone mapping, exposure, perfis e resolução global de sombras permanecem iguais. Sem downgrade silencioso para perseguir 60 FPS.
- Lab PERFORMANCE: baseline **150 draw calls**; alvo seguro **≤172**, ideal **≤165**. **>15% bloqueia aceite técnico sem nova decisão humana.** Atual histórico 194 não vira baseline de aceite.
- Toda otimização Lab deriva de `completion-v8-lab.blend/.glb`, preservando ganho visual; redução grosseira de qualidade não vale como PASS.
- Evidências próprias em `review/character-life-motion-2026-10-07/`; fontes/versões/evidências anteriores não são sobrescritas.
- Screenshots HIGH **2560×1440**; vídeos **1920×1080**, **1×**, originais preservados. Override privado é identificado, não prova de evento operacional.
- Matriz: Panorama + cinco Rooms × HIGH/BALANCED/PERFORMANCE × dois trials, **1440×900/DPR1**, **120 warm frames +360 medidos**, sem outra carga de QA GPU em paralelo.
- Novo plano requer revisão humana antes de implementação. Após aprovação, tarefas rotineiras seguem sem pedidos repetidos; exceções de proteção/escopo/performance permanecem gates reais.

## Review Focus

1. ALERT/Emergency durante um gesto e navegação para preview/Campus: relógios/mixer/VFX param; retorno não salta nem reapresenta sucesso. Testes T2/T5/T13.
2. Parent com yaw/pitch/roll/scale, actor freando ou yield: thrust segue o bocal e sua velocidade efetiva; wash fica no solo. Testes T3/T8/T10.
3. Ponteiro sob drag/oclusão e spam de click: reação respeita cooldown e seleção/back não se altera; NPC não intercepta raycast. Testes T5/T10/T13.
4. Face em visor curvo, vista traseira e família não humanoide: nada vaza, nenhum overlay cobre shell/olhos, emoções mantêm identidade. Testes T4/T8/T9.
5. Transparentes batched e objetos minúsculos do Lab vistos por câmera oblíqua: economia não depende de sorting favorável, pivô congelado ou objeto sumido. Testes T11/T12/T13.

## Estado de origem, execução e checkpoints

Em 2026-10-07, `C:/Dev/Arcaica` não possui `.git`. Não criar repositório/worktree/reset/clean. Checkpoints são snapshots SHA256 + ledger de alterações neste passe; não commits/push. Se Git aparecer antes da execução, auditar status/branch/worktree sem modificar o trabalho do usuário.

Blender e Chrome foram localizados em `C:/Program Files/Blender Foundation/Blender 5.2/blender.exe` e `C:/Program Files/Google/Chrome/Application/chrome.exe`. App de referência: `http://127.0.0.1:1420/`. Verificar que esse endpoint serve Arcádia antes de QA; não matar/reiniciar processo do usuário. Comandos assumem cwd do projeto.

Origem Lab: `assets/blender/completion-v8-lab.blend`, `public/assets/arcadia/completion-v8-lab.glb`. Origem Agent: `decor-agent.blend/.glb`; Drone: `decor-drone.blend/.glb`; Almofadas: `decor-almofadas.blend/.glb`; Maintenance: `identity-v4-maintenance.blend/.glb`. Fonte do ganho visual é o v8 atual, não regeneração de `build_frontend_completion_lab.py`, que reconstrói uma versão anterior se chamado diretamente.

Leitura histórica: `review/frontend-completion-2026-10-06/performance/before/measurements.json` (baseline T1); `performance/after-spacious-v4-complete/measurements.json` (estado anterior mais recente); `QA.md`; `comparison.html`. Não executar runners antigos que escrevem nessas pastas: criar derivados com destinos novos e assertions preservadas. `frontend-completion-test-loader.mjs` escreve módulos na pasta antiga; não reutilizar essa função no novo passe.

Limitações históricas a conferir em T1: duas expectativas de `polish2-test-runtime-art`; três unused vars em full lint. Não editar assertions antigas para produzir verde. Nenhum resultado anterior é evidência de que o código novo passou.

## Mapa de arquivos e limites de alteração

Todos os caminhos são relativos a `C:/Dev/Arcaica/`. `v1`, `v2` etc. são versões exclusivas deste passe, sem reutilizar nome já existente. Criar somente os arquivos usados pela tarefa correspondente.

|Arquivo/superfície|Responsabilidade|
|---|---|
|`src/world/characterLife/types.ts`, `clock.ts`, `poseArbiter.ts`, `lifeRegistry.ts`|Vocabulário visual, clocks, ownership por canal e retenção de dados efêmeros por Canvas; imports operacionais somente de tipos.|
|`rig.ts`, `sockets.ts`, `motion.ts`|Mapeamento de pivôs/rest pose, socket local, derivação de velocidade/atitude; nenhum pathing global.|
|`Propulsion.tsx`, `propulsionShader.ts`|Thrust e wash locais, com uniforms estáveis.|
|`expressions.ts`, `FaceDisplay.tsx`|Safe face e equivalentes por família; shader analítico sem textura por emoção.|
|`agentGestures.ts`, `AgentLifeRenderer.tsx`, `useCharacterLife.ts`|Renderer do Agent, integração de aparência/mixer, gaze/reação e aplicação centralizada.|
|`gitGestures.ts`, `maintenanceGestures.ts`, `droneMotion.ts`, `mascotMotion.ts`|Curvas/timing/repertório específico por família.|
|`bindings.ts`, `qaBridge.ts`|Leitura das projeções existentes e telemetria/overrides DEV privados, respectivamente.|
|`src/rooms/AgentPresence3D.tsx`|Troca de renderer conservando props/Suspense/fallback/seleção.|
|`src/world/HabitatCirculation.tsx`|Somente import/montagem do renderer novo com `groundY`; corpo da rota inteiro preservado.|
|`src/support/SupportWorld.tsx`|Um owner de clock/rota/vida por bot, lendo Core; cliques e anchors iguais.|
|`src/support/SupportBotModel.tsx`, `SupportActionProps.tsx`|Consumir pose/contexto resolvidos; eliminar clocks/escritores concorrentes. API pública anterior continua compatível com preview.|
|`src/support/modelPresentation.ts`, `worldPresentation.ts`|Somente opt-in de apresentação/paths de derivados Drone/Mascot; óptica e API operacional atual preservadas.|
|`src/world/completion/WorldLifeDirector.tsx`, `worldLifePresentation.ts`, `AmbientActorInstances.tsx`, `ambientSkinning.ts`|Integração de vida/articulação/VFX/caster subsets e máscaras privadas; meteor/população/rotas regionais iguais.|
|`src/world/characterLife/labMaterials.ts`, `src/world/LabRoomArt.tsx`|Política opt-in local do Lab e seleção versionada do asset; displays/estado/pivôs sem alterações semânticas.|
|`assets/blender/character_life_lab.py`, `character_life_rigs.py`|Derivação read-only do v8 e pivôs mínimos de Drone/Mascot.|
|`assets/blender/character-life-vN-{lab,drone,almofadas}.blend`, `public/assets/arcadia/character-life-vN-{lab,drone,almofadas}.glb`|Novos exports quando necessários; Git/Agent/Maintenance não reexportados.|
|`scripts/character-life-*.mjs`|Loader, testes, preservação, QA/performance, evidências e bundle, com destinos exclusivos.|
|`public/assets/arcadia/manifest.json`|Somente append de derivados realmente criados, se requerido pelo manifest atual; prefixo anterior byte/valor preservado.|

`CanonicalAssets.tsx`, `RuntimeArt.tsx`, `HabitatLife.tsx`, `AlphaPresentation.tsx`, `FinalNucleusEnergy.tsx`, arquivos de Core/rooms engine/support engine/contracts/fixtures, assets da Command, Núcleo, Git oficial, branding e perfis globais ficam byte-identical. Não reutilizar `AgentOptics`/`HoverWake` antigos no renderer novo: adicionaria os writers concorrentes que este passe corrige. Preview existente recebe a API compatível de SupportBotModel; não redesenhar `AgentStudioScene.tsx`.

## Interfaces locais que as tarefas compartilham

Estas são interfaces de apresentação propostas, não contratos do produto. Arquivos existentes não passam a exportá-las para o Core.

```ts
// types.ts — tuples reutilizadas; identidade operacional não é criada aqui.
import type { Presence } from '../../core/types';
export type Family = 'AGENT'|'GIT'|'MAINTENANCE'|'DRONE'|'MASCOT';
export type Vec3 = [number,number,number];
export type Quat = [number,number,number,number];
export type Emotion = 'HAPPY'|'FOCUSED'|'ANGRY'|'SAD'|'CONFUSED'|'SURPRISED'
  |'RELAXED'|'SLEEPY'|'EXCITED'|'SUSPICIOUS'|'PLAYFUL'|'EXHAUSTED';
export type Priority = 'EMERGENCY_ALERT'|'CONTEXT_ACTION'|'REACTION'|'MOVEMENT'|'IDLE';
export type Channel = 'bodyAttitude'|'head'|'leftArm'|'rightArm'|'wheels'
  |'rotors'|'paws'|'tail'|'ears'|'face'|'contextVfx';
export type Gesture = 'IDLE'|'WAVE'|'POINT'|'ACKNOWLEDGE'|'OBSERVE'|'THINK'
  |'CELEBRATE'|'CONFUSED'|'COMMIT'|'PUSH'|'PULL_SYNC'|'BRANCH'|'CONFLICT'|'SUCCESS'
  |'INSPECT'|'SCAN'|'TOOL_USE'|'TIGHTEN'|'CALIBRATE'|'PANEL_CHECK'|'CLEAN'|'STOW_TOOL'
  |'WALK'|'SIT'|'LIE_DOWN'|'SLEEP'|'STRETCH'|'TAIL_SWING'|'LOOK_AT_AGENT'
  |'LOOK_AT_USER'|'SHORT_RUN'|'PLAY'|'EAR_REACTION'|'HEAD_TILT';
export type Gate = { emergency:boolean; interrupted:boolean; reducedMotion:boolean;
  active:boolean; presence:Presence|null }; // null para NPCs, sem Presence fabricada
export type Pose = { translation:Vec3; quaternion:Quat; scale:Vec3 };
export type Layer = { owner:string; priority:Priority; channel:Channel;
  weight:number; pose:Pose };
export type ActionState = { gesture:Gesture; phase:'PREPARE'|'LOOK'|'GESTURE'|'EFFECT'|'RETURN';
  elapsed:number; duration:number; contextToken:string|null };
export type LifeState = { seed:number; time:number; action:ActionState|null;
  pending:Gesture|null; cooldownUntil:number; emotion:Emotion; layers:Layer[];
  resolved:Partial<Record<Channel,Layer>> };
export type MotionState = { previous:Vec3; initialized:boolean; speed:number;
  acceleration:number; distance:number };
export type Drive = { value:number; length:number; alpha:number };
```

`Gate.presence` é leitura do Core para atores oficiais; NPC usa null. Seed tem hash estável do ID/key existente; não representa ID registrado. `contextToken` é fingerprint read-only de contexto, usado para evitar reexecutar gesto obsoleto, nunca um Event do Core.

```ts
// Exports produzidos nas tarefas indicadas; os argumentos são estáveis por ref.
// T2 clock/poseArbiter:
createLifeState(seed:number):LifeState;
advanceLife(state:LifeState, delta:number, gate:Gate):void;
requestGesture(state:LifeState, gesture:Gesture, source:'POINTER'|'CONTEXT'|'QA',
  contextToken:string|null, gate:Gate):boolean;
resolvePose(layers:readonly Layer[], out:Partial<Record<Channel,Layer>>):void;
// T3 rig/sockets/motion:
type Rig = { root:THREE.Group; nodes:Partial<Record<Channel,THREE.Object3D[]>>;
  rest:Map<THREE.Object3D,Pose>; bodyRoot:THREE.Object3D; head:THREE.Object3D|null };
mapRig(root:THREE.Group, family:Family):Rig;
applyResolvedPose(rig:Rig, state:LifeState, delta:number):void;
attachSocket(parent:THREE.Object3D, name:string, local:Vec3):THREE.Object3D;
updateMotion(out:MotionState, position:Readonly<Vec3>, delta:number, moving:boolean):void;
deriveDrive(out:Drive, motion:MotionState, maxSpeed:number, floorDistance:number):void;
// T4 expressions:
type FaceShape = { aperture:Vec3; angle:number; gaze:Vec3; blink:number; style:number };
type FamilyReaction = { face:FaceShape; headTilt:number; tailWeight:number;
  earWeight:number; observationHold:number; label:string };
reactionFor(family:Family, emotion:Emotion, out:FamilyReaction):void;
// T5 hook — é integração renderer, não outra fonte de estado:
useCharacterLife(options:{key:string;family:Family;gate:Gate;
  external?:React.RefObject<LifeState>}):React.RefObject<LifeState>;
```

As linhas de assinatura acima são documentação, não declarações TS para colar literalmente. Nos arquivos usar imports `type`, corpos reais e arrays/objetos pré-alocados. `FaceShape.aperture` contém abertura esquerda/direita/distância; `gaze` tem alvo normalizado. Pose-base de cada node permanece no rig; requests e snapshots podem alocar fora do frame, mas o loop não.

## T1 — Baseline próprio, preservação e instrumentos de teste

**Files:** Create `scripts/character-life-baseline.mjs`, `character-life-preservation.mjs`, `character-life-test-loader.mjs`, `character-life-harness-tests.mjs`, `character-life-performance.mjs`, `character-life-performance-report.mjs`, `character-life-budget-tests.mjs`, `character-life-regressions.mjs`, `character-life-capture.mjs`; novo review root. Read-only `scripts/frontend-completion-geometry.mjs`, baseline/performance/QA anteriores.

**Interfaces:** `loadLifeModules(paths:string[], options?:{outRoot:string}):Promise<Record<string,unknown>>` transpila closure TS e devolve módulos por basename; saída default no review novo. `snapshotPass():Promise<void>` cria receipt/hashes/allowlist; `verifyPass():Promise<{passed:boolean;changes:unknown[]}>` não normaliza nenhum arquivo. `measureMatrix({baseUrl,out,views,profiles,repeats,warmFrames,measuredFrames,baselinePath}):Promise<void>` coleta GL/FPS no protocolo histórico, sem depender do novo renderer. `classifyLabPerformance(calls:number):{safe:boolean;ideal:boolean;delta:number}` retorna `safe:calls<=172`, `ideal:calls<=165`, `delta:calls/150-1` depois de validar calls finito/não negativo. CLI baseline sem flags; preservation `--check`; performance usa `--base-url`, `--out`, `--stage`, `--views`, `--profiles`, `--repeats`, `--frames`, `--baseline`.

- [ ] Escrever o teste do loader/destino/proteção, com arquivo temporário somente na pasta nova:

```js
import test from 'node:test'; import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,mkdir} from 'node:fs/promises';
import {loadLifeModules} from './character-life-test-loader.mjs';
test('loader outputs only to new review and preserves sources', async()=>{
 const root='review/character-life-motion-2026-10-07/regressions/loader';
 await mkdir(root,{recursive:true}); const dir=await mkdtemp(root+'/case-');
 const file=dir+'/fixture.ts'; await writeFile(file,'export const answer:number=42;');
 const before=await readFile(file); const m=await loadLifeModules([file],{outRoot:dir+'/compiled'});
 assert.equal(m.fixture.answer,42); assert.deepEqual(await readFile(file),before);
});
```

- [ ] Rodar `node --test scripts/character-life-harness-tests.mjs`; confirmar RED por loader ausente, não por path de teste errado.
- [ ] Implementar loader derivado read-only da estratégia TS já usada, aceitando `.ts`, imports relativos, imports de pacote e JSON; destino por PID sob novo root, ciclo de dependências deduplicado. Não importar a função do loader antigo.
- [ ] Criar baseline manifest SHA256 de `src/`, fontes Blender/GLBs/texturas/branding, scripts históricos, cinco Rooms/Núcleo/Git e ZIPs anteriores. Hash de módulos mistos + allowlist de trechos permitidos; aprovar append do manifest somente quando derivado existir. Copiar a spec/plano como autoridade e registrar revisão/duas observações de Gabriel.
- [ ] Derivar os runners de regressão com **apenas** destino/loader/import closure adaptados. Registrar diff da cópia e guardar resultado histórico antes de mudanças; não executar `frontend-completion-unit-suite.mjs` ou `functional-suite.mjs` diretamente pois reescrevem arquivos/evidências antigos.
- [ ] Derivar runner genérico da coleta GL de `frontend-completion-performance.mjs`, com destino novo, funções exportadas sem execução no import e restores em finally. Parear câmeras com T1, DPR1/1440×900, seed10403,120warm+360medidos,2trials. Todos os efeitos/população default on; resets privados apenas no início de nova medição, nunca dentro de vídeo natural. Não mascarar custo por desligar população durante o gate.
- [ ] Escrever e executar RED→GREEN de `character-life-budget-tests.mjs`:150→safe/ideal,165→ambos,172→safe,173/194→não safe; NaN/Infinity/negativo rejeitados. O alvo seguro172 é mais restritivo que172,5 do limite matemático15%; registrar essa diferença sem arredondamento favorável.
- [ ] Capturar before próprio: cinco famílias em idle, thrust, faces THINKING/SCAN e Lab wide/scanner/vidraria; copiar câmeras T1 com origem/hash. Medir antes de produto:

```powershell
node scripts/character-life-performance.mjs --stage before --views panorama,room-0,room-1,room-2,room-3,room-4 --profiles HIGH,BALANCED,PERFORMANCE --repeats 2 --frames 120,360 --baseline review/frontend-completion-2026-10-06/performance/before/measurements.json --out review/character-life-motion-2026-10-07/performance/before
```

O census profundo T11 não é dependência da baseline T1. As medições históricas foram conferidas na elaboração do plano: ambos trials Lab PERFORMANCE têm150 no T1 e194 no `after-spacious-v4-complete`, mesmo viewport/warm-up/sample count. Isso não constitui nova medição GPU.
- [ ] Executar loader test GREEN, `npm run build`, `npx tsc -b --pretty false` e regressões baseline derivadas. Salvar stdout/stderr/exit codes; os erros históricos permanecem listados. Criar `before/authority.json`, `hashes.json`, `baseline-errors.json`, `source-ledger.json` e `before/screenshots/`.
- [ ] CLI de preparação, depois de escrever os instrumentos desta tarefa: `node scripts/character-life-baseline.mjs`; `node scripts/character-life-capture.mjs --stage before`; `node scripts/character-life-regressions.mjs --stage before`; `node scripts/character-life-preservation.mjs --check`. Capture/regressions recebem `--stage before|after`, default after; paths são derivados exclusivamente do novo root. Wrapper deve registrar stdout/stderr/exit codes mesmo em FAIL, sem truncar arquivo anterior.
- [ ] Checkpoint SHA256 T1. Gate: baseline utilizável ou limitação explicitamente registrada; nenhuma implementação visual se hashes de origem ausentes ou app servido não for Arcádia.

## T2 — Clocks, arbitragem e preempção com um dono por canal

**Files:** Create `src/world/characterLife/types.ts`, `clock.ts`, `poseArbiter.ts`, `lifeRegistry.ts`, `scripts/character-life-clock-tests.mjs`, `character-life-arbiter-tests.mjs`, `character-life-registry-tests.mjs`.

**Interfaces:** Produz `createLifeState`, `advanceLife`, `requestGesture`, `resolvePose` conforme interfaces acima. `requestGesture` mantém no máximo um pending; context actions vencem pointer. A ação normal após ALERT revalida contextToken por binding antes da reentrada.

Registry de apresentação: `type LifeEntry={life:LifeState;routeTime:number;owner:symbol|null}`; `claimLife(canvas:object,key:string,seed:number,owner:symbol):LifeEntry`, `releaseLife(canvas:object,key:string,owner:symbol):void`, `pruneLife(canvas:object,remainingKeys:ReadonlySet<string>):void`. WeakMap por scene/Canvas, contendo apenas dados/times — nunca scene nodes, GLB, materiais ou timers. Release suspende owner, preservando clock/phase; prune retira keys de personagens removidos conforme snapshot read-only existente. Segundo owner simultâneo da mesma key é erro, não segunda rotina. Preview em outro Canvas não compartilha joints/mixer/clock com o mundo.

- [ ] Escrever testes de deltas inválidos, freeze completo, prioridade mesmo canal e cooldown sem crescimento de fila:

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';
const {clock,poseArbiter:arbiter}=await loadLifeModules([
 'src/world/characterLife/clock.ts','src/world/characterLife/poseArbiter.ts']);
test('Emergency/ALERT and reduced motion freeze all life time',()=>{
 const s=clock.createLifeState(7), active={active:true,emergency:false,
  interrupted:false,reducedMotion:false,presence:'WORKING'};
 clock.advanceLife(s,.04,active); const before=structuredClone(s);
 for(const patch of [{emergency:true},{presence:'ALERT'},{interrupted:true},
  {reducedMotion:true},{active:false},{presence:'BLOCKED'}]){
  clock.advanceLife(s,10,{...active,...patch}); assert.deepEqual(s,before);
 }
 for(const delta of [NaN,Infinity,-1]){clock.advanceLife(s,delta,active);assert.deepEqual(s,before);}
});
test('only highest owner survives on a shared arm',()=>{
 const out={}, pose={translation:[0,0,0],quaternion:[0,0,0,1],scale:[1,1,1]};
 arbiter.resolvePose([{owner:'idle',priority:'IDLE',channel:'rightArm',weight:1,pose},
  {owner:'tool',priority:'CONTEXT_ACTION',channel:'rightArm',weight:1,pose}],out);
 assert.equal(out.rightArm.owner,'tool'); assert.equal(Object.keys(out).length,1);
});
```

- [ ] Rodar `node --test scripts/character-life-clock-tests.mjs scripts/character-life-arbiter-tests.mjs`; RED exige funções ausentes/behaviour, não erro de transpilation.
- [ ] Implementar clock com política explícita:

```ts
const stopped = ['OFFLINE','WAITING','BLOCKED','ALERT','EXHAUSTED'];
const dt = gate.active && !gate.emergency && !gate.interrupted && !gate.reducedMotion
  && !(gate.presence && stopped.includes(gate.presence))
  && Number.isFinite(delta) && delta>0 ? Math.min(delta,.1) : 0;
if (dt===0) return; // não avançar phase/cooldown/blink/return escondidos
state.time+=dt;
```

- [ ] Resolver canais por ranking `EMERGENCY_ALERT:4, CONTEXT_ACTION:3, REACTION:2, MOVEMENT:1, IDLE:0`, tie-break estável por owner; limpar keys do out quando ação termina. Blends usam alvos/rest quaternions, não pose acumulada como base. Context props leem phase/time do mesmo LifeState. requestGesture valida o Gate atual antes de alterar fila/cooldown; eventos de pointer/QA sob Emergency/ALERT/inactive retornam false sem mutação. Reduced motion aceita somente key pose/expressão estática legível, sem fila ou relógio de gesto.
- [ ] Testar action→ALERT→contextToken alterado→resume: ação obsoleta retorna/idle, não SUCCESS. Testar Emergency no phase EFFECT mantém até uniforms; reduced motion apresenta key pose/face estática sem action clock. Testar dt=2s retorna incremento máximo .1s, sem catch-up.
- [ ] Registry RED→GREEN com o caso concreto abaixo; adicionar prune de key aposentada e remount sem reter rig/material/velocidade espúria. Cleanup de Canvas permite GC via WeakMap, sem timers/fila global. Rodar `node --test scripts/character-life-registry-tests.mjs`.

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';
const {lifeRegistry:r}=await loadLifeModules(['src/world/characterLife/lifeRegistry.ts']);
test('remount retains phase without a second owner',()=>{
 const canvas={},owner=Symbol('world'),other=Symbol('preview');
 const first=r.claimLife(canvas,'agent-existing',7,owner);first.life.time=4;
 assert.throws(()=>r.claimLife(canvas,'agent-existing',7,other));
 r.releaseLife(canvas,'agent-existing',owner);
 const again=r.claimLife(canvas,'agent-existing',7,other);
 assert.equal(again.life,first.life);assert.equal(again.life.time,4);
});
```
- [ ] GREEN + TypeScript + checkpoint T2. Gate: nenhuma função importando `actions`, store mutável ou adapters; clocks/priority/retention testáveis sem React.

## T3 — Rig, transform completo, velocidade e propulsão ligada ao bocal

**Files:** Create `rig.ts`, `sockets.ts`, `motion.ts`, `Propulsion.tsx`, `propulsionShader.ts` na pasta characterLife; `scripts/character-life-rig-tests.mjs`, `character-life-propulsion-tests.mjs`. Read-only Agent/Git/Maintenance GLBs e shader em `agentPropulsionPresentation.ts`.

**Interfaces:** Produz `Rig`, `mapRig`, `applyResolvedPose`, `attachSocket`, `updateMotion`, `deriveDrive`. Componente `Propulsion({socket,drive,gate,groundY})`, onde socket é Object3D real, drive é ref, gate é Gate e groundY é piso world-space; não lê Core. O efeito de bocal é filho do socket, wash usa floor transform separado.

- [ ] Escrever teste de composição completa, não apenas de Y:

```js
import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {loadLifeModules} from './character-life-test-loader.mjs';
const {sockets}=await loadLifeModules(['src/world/characterLife/sockets.ts']);
test('socket inherits rotation, scale and local offset',()=>{
 const parent=new THREE.Group(); parent.position.set(2,1,-3);
 parent.rotation.set(.14,.8,-.09); parent.scale.set(2,3,2);
 const socket=sockets.attachSocket(parent,'ThrusterSocket',[0,-.03,0]);
 parent.updateMatrixWorld(true);
 const expected=new THREE.Vector3(0,-.03,0).applyMatrix4(parent.matrixWorld);
 assert.ok(socket.getWorldPosition(new THREE.Vector3()).distanceTo(expected)<1e-8);
 assert.ok(socket.getWorldQuaternion(new THREE.Quaternion()).angleTo(
  parent.getWorldQuaternion(new THREE.Quaternion()))<1e-8);
});
```

- [ ] RED com `node --test scripts/character-life-rig-tests.mjs scripts/character-life-propulsion-tests.mjs`.
- [ ] Mapear rest pose/pivôs por GLB real: AgentRoot/HeadPivot/FlipperLeft/Right; Git/Maintenance ArmLeft/Right/Body/Head/Wheels; Drone Head/rotors; Almofadas 4 paws/Tail/Head/Body. Não inventar ElbowRight ausente. Socket de Agent preso ao `AgentRoot` animado; Drone ao body transform correto. Derivar offset do bocal e guardar posição em metadata, não magic world offset.
- [ ] Implementar kernel de movimento no out pré-alocado:

```ts
// mover somente no loop autorizado; primeiro sample não provoca acceleration spike
const length=Math.hypot(position[0]-out.previous[0],position[1]-out.previous[1],
  position[2]-out.previous[2]);
const nextSpeed=out.initialized && moving && delta>0 ? length/delta : 0;
const f=1-Math.exp(-Math.max(0,Math.min(delta,.1))*6);
out.acceleration=delta>0 ? (nextSpeed-out.speed)/delta : 0;
out.speed+=(nextSpeed-out.speed)*f;
out.distance+=out.initialized?length:0;
for(let i=0;i<3;i++)out.previous[i]=position[i]; out.initialized=true;
```

- [ ] Derivar drive idle .32, subida filtrada por velocidade/accel, cruise/freio sem snap; length limitado ao clearance do solo. Gate emergency congela out/shape; OFFLINE faz bocal ausente/estático sem sustentação. Use 1 volume/quad simples + wash, materiais por família/pool, uniforms por instância. Shader local-z do nozzle, não câmera vertical; emissive sem iluminação adicional.
- [ ] Testar pai rotacionado e childhover simultâneos, braking/yield→speed0, inicialização/resume sem pico, floorDistance0 não atravessa piso, scale não afasta efeito. Capturar close-up frontal/oblíquo idle/acel/move/freio no app em integração T5; instrumento de QA mostra socket/bocal sem virar UI de produto.
- [ ] GREEN/TypeScript; checkpoint T3. Gate visual: jato conectado com pitch/roll, sem bola azul/fogo/wash voando; custos separados na ablation posterior.

## T4 — Safe face, doze emoções e equivalentes de família

**Files:** Create `expressions.ts`, `FaceDisplay.tsx`, `scripts/character-life-expression-tests.mjs`; export `reactionFor` e FaceShape/FamilyReaction. Read-only faces/visors dos cinco GLBs.

**Interfaces:** `FaceDisplay({rig,family,life,presenceColor})` usa uniforms e máscara local de safe area; `reactionFor` escreve out. tabela JSON no review registra equivalentes/tipo de visor/margem, não é config de Core.

- [ ] Escrever testes de catálogo, shapes limitados e famílias distintas:

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';
const {expressions}=await loadLifeModules(['src/world/characterLife/expressions.ts']);
test('twelve reactions retain family-specific anatomy',()=>{
 const emotions=['HAPPY','FOCUSED','ANGRY','SAD','CONFUSED','SURPRISED','RELAXED',
  'SLEEPY','EXCITED','SUSPICIOUS','PLAYFUL','EXHAUSTED'];
 for(const emotion of emotions){
  const agent=makeReaction(), drone=makeReaction(), cat=makeReaction();
  expressions.reactionFor('AGENT',emotion,agent);
  expressions.reactionFor('DRONE',emotion,drone);
  expressions.reactionFor('MASCOT',emotion,cat);
  assert.ok(agent.face.aperture.every(Number.isFinite));
  assert.ok(drone.observationHold>=0); assert.ok(cat.earWeight>=0);
  assert.notDeepEqual(drone,agent); assert.notDeepEqual(cat,agent);
 }
});
// test fixture, não helper inexistente de produto
function makeReaction(){return{face:{aperture:[0,0,0],angle:0,gaze:[0,0,0],blink:1,style:0},
 headTilt:0,tailWeight:0,earWeight:0,observationHold:0,label:''};}
```

- [ ] RED `node --test scripts/character-life-expression-tests.mjs`.
- [ ] Implementar olhos analíticos/máscara no display real com 10% margem interna. Uma superfície por cabeça; para visor curvo, usar superfície original/UV ou decal ajustado ao volume. Esconder apenas geometria dos olhos/glyphs antigos na projeção dinâmica, preservando visor/casco/Git PNG. Não confiar em `depthTest=false` para colocar face à frente de tudo.
- [ ] Reação Drone usa abertura/foco/retículo pequeno, gaze/observation hold e attitude; não rosto humano/emoji. Almofadas usa olhos felinos, orelhas/head tilt/cauda/rest; não copiar anger humano indiscriminadamente. Git e Maintenance herdam família industrial com ritmos próprios. Presence tint sempre da projeção existente, sem mudar state.
- [ ] Em shader, mask fora da elipse deve zerar alpha (`1.0-smoothstep(.90,1.0,length(localUv))`); rear visibility protegida por orientação/shell/depth. Fixar bounds de gaze/olhos antes de uniforms; teste de safe area por amostras shader-equivalent + screenshots reais em frontal/oblíquo/traseiro.
- [ ] GREEN e capturas T13: 12 close-ups do Agent; painel de equivalentes Drone/Almofadas e compatibilidade Git/Maintenance. Gate: diferença expressiva legível sem face azul cheia, frames pretos traseiros, clipping ou overlay fora do visor.

## T5 — Agent vivo, mixer único, pointer e preservação de navegação

**Files:** Create `agentGestures.ts`, `AgentLifeRenderer.tsx`, `useCharacterLife.ts`, `bindings.ts`, `qaBridge.ts`, `scripts/character-life-agent-tests.mjs`; Modify `src/rooms/AgentPresence3D.tsx` e somente import/montagem de `src/world/HabitatCirculation.tsx`.

**Interfaces:** `AgentLifeRenderer` mantém props de CanonicalAgent `{agent,position?,scale?,groundY?}`; lê aparência/Presence já existentes. `useCharacterLife` retorna mesma ref externa quando fornecida, sem segundo step/clock. `sampleAgentGesture(gesture:Gesture,time:number,out:Layer[]):void` escreve layers reutilizados. `agentGate(presence:Presence,emergency:boolean,reducedMotion:boolean,active:boolean):Gate` e `supportGate(presence:Presence,emergency:boolean,reducedMotion:boolean,active:boolean,interrupted:boolean):Gate` são conversões read-only. Bridge DEV criada aqui tem getSnapshot/setMask/requestDemo/setEmotion/clearOverrides descritos em T13; registrar/desregistrar owner por key e instalar cleanup, sem segunda rotina de animação. T6–T12 usam essa bridge já existente; T13 amplia a cobertura de QA.

- [ ] Escrever testes WAVE/POINT/ACK/OBSERVE/THINK/CELEBRATE/CONFUSED; gesture→return converge à rest pose; context success apenas se Presence/action real permite. Testar cooldown:

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';
const {clock}=await loadLifeModules(['src/world/characterLife/clock.ts']);
test('spam reaction is bounded and alert invalidates it',()=>{
 const s=clock.createLifeState(11);
 const gate={active:true,emergency:false,interrupted:false,reducedMotion:false,presence:'IDLE'};
 assert.equal(clock.requestGesture(s,'WAVE','POINTER',null,gate),true);
 for(let i=0;i<100;i++)assert.equal(clock.requestGesture(s,'WAVE','POINTER',null,gate),false);
 assert.equal(s.pending,null); assert.equal(s.cooldownUntil,2.5);
 const paused=structuredClone(s);
 assert.equal(clock.requestGesture(s,'POINT','POINTER',null,{...gate,emergency:true}),false);
 assert.deepEqual(s,paused);
 const time=s.time;clock.advanceLife(s,.1,{active:true,emergency:false,
  interrupted:true,reducedMotion:false,presence:'ALERT'});assert.equal(s.time,time);
});
```

- [ ] RED `node --test scripts/character-life-agent-tests.mjs`.
- [ ] Renderer carrega/clona GLB e calibra aparência como CanonicalAgent atual; shader/material mutable isolado. Não montar renderer antigo + novo juntos. Um AnimationMixer único aplica o clip existente do AgentRoot; update no owner, depois pose de outros canais. Não usar dois useAnimations/mixers sobre scene. Freeze de gates para mixer também.
- [ ] useCharacterLife usa registry T2 scoped ao Canvas; actor remount retorna à phase/time retida, sem refazer sequência natural ou avançar quando desmontado. Restaurar clip vertical no tempo retido e inicializar velocity.previous na posição atual para evitar pico. Liberação descarta só rig/materials próprios, não LifeState válido. Não promover clocks das rotas protegidas da Command/Circulation a outro owner; elas continuam autoridade existente. Sem novo provider/controller do produto.
- [ ] Ordem de frame: route parent atualiza deslocamento; owner de life lê posição e resolve pose; mixer/joints/socket/VFX aplicam. Usar prioridades negativas de useFrame ou um único callback explícito para evitar depender de ordem casual de mounts. Sem writer antigo de HeadPivot/HoverWake/AgentOptics ativo.
- [ ] Preservar handler exatamente: `stopPropagation`, ignorar `event.delta>2`, selectAgent se ROOM correto, senão focusRoom. Pointer handlers só registram gaze/gesture, não chamam novas actions. Hover move alvo local com clamp; leave retorna. `AgentPresence3D` mantém Suspense/Graybox fallback. Em HabitatCirculation trocar somente renderer/import, mantendo body da função de rota/groundY e hash do trecho intacto.
- [ ] Implementar pose intenção com look→prepare→gesture→settle, hover moderado existente+attitude procedural, phases por ID; gestures em corredor contidos, sem clearance quebrado na Command.
- [ ] GREEN, TypeScript, QA privado hover/drag/click/spam e regressão zoom/focus/back. Provar dois Agents Command simultâneos com escala/rotas atuais; novo footprint de braço/pose deve passar clearance. No boundary Protected file change: registrar diff exato dos dois pontos, não alterar AlphaPresentation.
- [ ] Checkpoint T5 + iteration screenshot/video 1×. Gate: propulsão T3 acoplada, Agency legível, navegação e background intactos; iterar localmente antes do próximo personagem se gesto continuar mecânico.

## T6 — Git Bot: repertório especializado sem atividade Git inventada

**Files:** Create `gitGestures.ts`, `scripts/character-life-git-tests.mjs`; Modify apresentação de `src/support/SupportBotModel.tsx`, `SupportActionProps.tsx`, `SupportWorld.tsx`. `support/contracts.ts`, engine, fixtures, asset/PNG oficiais e anchors ficam byte-identical.

**Interfaces:** `sampleGitGesture(gesture:Gesture,time:number,out:Layer[]):void`; `SupportBotModel` preserva `{kind,presence,action,paused}` e aceita `life?:React.RefObject<LifeState>` para o mundo. Sem life externo, preview possui um único owner local, gateado por paused/quiet; com life externo não inicia outro clock. `SupportActionProps` mantém props anteriores e aceita life, deixando de avançar seu próprio relógio.

- [ ] Escrever testes do repertório completo e read-only:

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {loadLifeModules} from './character-life-test-loader.mjs';
const {gitGestures}=await loadLifeModules(['src/world/characterLife/gitGestures.ts']);
test('Git repertoire is presentation-only and returns the arm',()=>{
 for(const gesture of ['COMMIT','PUSH','PULL_SYNC','BRANCH','CONFLICT','SUCCESS']){
  const layers=[];gitGestures.sampleGitGesture(gesture,1,layers);
  assert.ok(layers.some(x=>x.channel==='rightArm'||x.channel==='contextVfx'));
  const end=[];gitGestures.sampleGitGesture(gesture,20,end);
  assert.ok(end.every(x=>x.channel!=='contextVfx'||x.weight===0));
 }
});
test('operational support action enum was not extended',async()=>{
 const source=await readFile('src/support/contracts.ts','utf8');
 assert.doesNotMatch(source,/COMMIT|PUSH|PULL_SYNC|CONFLICT/);
});
```

- [ ] RED `node --test scripts/character-life-git-tests.mjs`.
- [ ] Inhabitant passa ref de LifeState ao model e props; owner route/clock separado de aplicação de joints. Handler existente navega Agents imediatamente; gesto não atrasa clique. Preview API antiga continua funcionando sem nova tela.
- [ ] Route/patrolTime de SupportWorld fica no LifeEntry visual por key/Canvas e usa samples existentes; ao voltar de skin/preview, revalidar action/contexto real antes de retomar. External life no SupportBotModel significa consumer-only: não registrar segundo owner nem atualizar fallback clock oculto. Preview sem external tem owner próprio em seu Canvas. Nenhum registro de Agent/Core é criado.
- [ ] Implementar sequências com timing nominal: COMMIT 4,5s, PUSH 5s, PULL_SYNC 5,5s, BRANCH 4,5s, CONFLICT 5s, SUCCESS 3,5s, com prepare/look/gesture/effect/return. COMMIT reúne um node/check; PUSH indica envio; PULL traz/merge; BRANCH bifurca; CONFLICT observa divergência e hesita; SUCCESS confirma discretamente. ArmRight/Left/Head existentes, nenhum elbow inventado. Ajustar curvas/timing localmente se leitura ruim, registrando mudança.
- [ ] Pequeno holograma é filho de ActionSocket no membro/corpo correto. Linhas/nodes batched, visible/opacity derivados da phase resolvida; remove ao interromper. Não animar overlay no rosto, não esconder belly PNG.
- [ ] Binding normal usa apenas SupportAction/Presence existentes: ANALYZE/PRESENT podem acionar análise/apresentação ilustrativa; não anunciar commit/push concluídos sem fato real. Repertório completo só no harness privado identificado `ILLUSTRATIVE_GESTURE_DEMO`; não injectSupportEvent para fabricar COMMIT. Emergency/ALERT reais invalidam a demo sem clock oculto.
- [ ] GREEN + hashes oficiais antes/depois + captura frontal/traseira e vídeo contínuo 1× idle→todos os seis gestos→return, sem seek/speed-up. Gate: cada gesto comunica Git, face limpa, símbolo/escala/âncora exatamente preservados.

## T7 — Maintenance: percurso, inspeção, ferramenta e célula sincronizados

**Files:** Create `maintenanceGestures.ts`, `scripts/character-life-maintenance-tests.mjs`; Modify trechos de apresentação em `SupportWorld.tsx`, `SupportBotModel.tsx`, `SupportActionProps.tsx`. Read-only `src/world/completion/maintenancePresentation.ts` e `workshopArmPresentation.ts`; não mudar clocks/poses da célula.

**Interfaces:** `sampleMaintenanceGesture(gesture:Gesture,time:number,out:Layer[]):void`; `maintenanceGestureFor(phase:string,cellTime:number,cellAvailable:boolean):Gesture`. Binding lê `completionMaintenanceSample`/armPhase existentes; ausência da célula usa apenas a rota fallback existente.

- [ ] Escrever teste de ferramenta/readiness e distância das rodas:

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';
const {maintenanceGestures,motion}=await loadLifeModules([
 'src/world/characterLife/maintenanceGestures.ts','src/world/characterLife/motion.ts']);
test('Maintenance does not tool-use during travel or absent workcell',()=>{
 for(const phase of ['MOVE','RETURN','SETTLE'])
  assert.notEqual(maintenanceGestures.maintenanceGestureFor(phase,26,true),'TOOL_USE');
 assert.notEqual(maintenanceGestures.maintenanceGestureFor('INSPECT',26,false),'TOOL_USE');
 assert.equal(maintenanceGestures.maintenanceGestureFor('INSPECT',26,true),'TOOL_USE');
});
test('zero effective distance holds wheels despite active action time',()=>{
 const out={previous:[0,0,0],initialized:true,speed:0,acceleration:0,distance:0};
 motion.updateMotion(out,[0,0,0],.016,true);assert.equal(out.distance,0);
});
```

- [ ] RED `node --test scripts/character-life-maintenance-tests.mjs`.
- [ ] Sincronizar ao sample existente: travel/return guardam tool, approach desacelera, align/gaze inspeciona, fase INSPECT de arm no intervalo24–29 autoriza tool gesture, verify retira/observa, stow antecede leave. Não iniciar ciclo próprio que entre no envelope da pinça. `cellAvailable=false` não dispara reparo imaginário.
- [ ] Gestos INSPECT/SCAN/TOOL_USE/TIGHTEN/CALIBRATE/PANEL_CHECK/CLEAN/STOW_TOOL usam braço/chave existentes; sem redesenhar ferramenta/acessórios. Roda usa angular distance/radius medido, não tempo×constante; estacionado não gira. Corpo acompanha aceleração contida, não body.scale sinusoidal.
- [ ] Criar clearance atual por geometry/joints da Oficina v6 e Maintenance, fases independentes a cada .25s, distância mínima exigida do protocolo anterior. Não permitir nariz/tool invadir braço/bancada nem ocultar fato diminuindo escala.
- [ ] GREEN + vídeo natural contínuo pelo menos um ciclo completo40s e margem5s inicial/final; travel→approach→inspection→tool→verify→stow→exit. Se estado real bloquear o bot, guardar prova de bloqueio e demonstrar repertoire em QA identificada separadamente, não editar fixtures.
- [ ] Gate: ferramenta comunica contato/intenção, circulação e portas continuam legíveis, identidade e arm/cell source hashes intactos; checkpoint T7.

## T8 — Drone: rota suave, sustentação, scan e recovery confinado

**Files:** Create `droneMotion.ts`, `scripts/character-life-drone-tests.mjs`, `assets/blender/character_life_rigs.py` quando pivô físico exigir derivado; Modify apresentações `SupportWorld.tsx`, `SupportBotModel.tsx`, `SupportActionProps.tsx`, `worldPresentation.ts`, `modelPresentation.ts` somente path Drone se derivado necessário. Add `character-life-v1-drone.blend/.glb` sem sobrescrever decor-drone.

**Interfaces:** `type DroneVolume={segments:readonly{from:Vec3;to:Vec3;radius:number;minY:number;maxY:number}[];bodyRadius:number}`; `type DronePose={position:Vec3;quaternion:Quat;speed:number;phase:'HOVER'|'MOVE'|'SCAN'|'RECOVER_ROUTE'}`; `sampleDroneRoute(time:number,points:readonly Vec3[],volume:DroneVolume,out:DronePose):void`; `containsDrone(position:Readonly<Vec3>,volume:DroneVolume):boolean`; `recoverDrone(out:DronePose,target:Readonly<Vec3>,delta:number,volume:DroneVolume):void`. T10 adapta mesmos kernels aos drones ambientais. Script rigs CLI: `--family drone|almofadas --source <blend> --output <blend> --glb <glb>`, todos destinos novos.

- [ ] Escrever tests near-boundary e curve overshoot, fullbody/rotors:

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';
const {droneMotion}=await loadLifeModules(['src/world/characterLife/droneMotion.ts']);
test('confinement includes the rotor envelope and recovery never snaps',()=>{
 const volume={segments:[{from:[0,2,0],to:[4,2,0],radius:1,minY:1,maxY:3}],bodyRadius:.35};
 assert.equal(droneMotion.containsDrone([2,2,.60],volume),true);
 assert.equal(droneMotion.containsDrone([2,2,.90],volume),false);
 const out={position:[2,2,.64],quaternion:[0,0,0,1],speed:.2,phase:'RECOVER_ROUTE'};
 const before=[...out.position];droneMotion.recoverDrone(out,[2,2,0],.016,volume);
 assert.ok(Math.hypot(...out.position.map((v,i)=>v-before[i]))<=.02);
 assert.equal(droneMotion.containsDrone(out.position,volume),true);
});
```

- [ ] RED `node --test scripts/character-life-drone-tests.mjs`.
- [ ] Derivar volume permitido das posições/geometry do habitat atual e segmentos regionais existentes, usando corpo+rotors+propulsão como envelope. Guardar `before/drone-volume.json` com medidas/câmeras. Não usar radius18.1 metadata como limite universal. Se rota antiga tocar shell, corrigir somente curva/offset local dentro do corredor aprovado; mudança macro exige consulta.
- [ ] Gerar curva centripetal/local limitada nos waypoints existentes; tangente orienta quaternion via slerp, aceleração e turn rate controlam pitch/bank≤.10rad, altitude corrections pequenas. Se spline sai do volume, limitar handles/reduzir curvatura dentro do segmento, não atravessar redoma. Tempos/paradas existentes preservados como referência; não acionar teleporte visível para trocar de segmento.
- [ ] VFX no socket do corpo com Drive; yaw/pitch/roll não destacam plume. Scan somente no hold, filho de ScanSocket fora da face; cone/arc muito translúcido, retículo pequeno sem BlueFace. RotorSpinPivot deve girar apenas hélice/hub, ducto/suporte fixos. Caso export atual una tudo, script deriva GLB com separação mínima ou adiciona rotor visual mínimo; comparar silhouette/rest bounds e registrar custo. Não reexportar casco Git/Drone com identidade nova.
- [ ] Blender derivado seguro, quando necessário. GLB atual possui RotorLeft/RotorRight, Rotor hub/Rotor hub.001, ceramic ducts e protected blue rims. Hub gira no eixo físico; ductos/rims/suportes permanecem imóveis. Se native usar nomes diferentes, mapear pelos objetos reais e registrar receipt; não ligar pivô ao conjunto todo. Núcleo do reparent:

```python
# character_life_rigs.py: abrir origem, preservar, salvar destino novo
source=Path(args.source).resolve(); target=Path(args.output).resolve()
assert source != target and not target.exists()
bpy.ops.wm.open_mainfile(filepath=str(source))
for anchor_name,hub_name in [('RotorLeft','Rotor hub'),('RotorRight','Rotor hub.001')]:
    rotor_anchor=bpy.data.objects.get(anchor_name); rotor_piece=bpy.data.objects.get(hub_name)
    assert rotor_anchor is not None and rotor_piece is not None
    spin_pivot=bpy.data.objects.new(anchor_name+'SpinPivot',None)
    bpy.context.scene.collection.objects.link(spin_pivot)
    spin_pivot.parent=rotor_anchor; spin_pivot.matrix_world=rotor_anchor.matrix_world.copy()
    world=rotor_piece.matrix_world.copy(); rotor_piece.parent=spin_pivot
    rotor_piece.matrix_world=world
bpy.ops.wm.save_as_mainfile(filepath=str(target))
```

- [ ] RECOVER_ROUTE: desacelerar/orientar/mover para ponto seguro mais próximo no volume, gradual; marcar metadata. Sem teleport em vídeo natural. Fallback apenas offscreen irrecuperável, logado; teste da condição frustum real/oclusão, não flag manual `invisible=true`.
- [ ] GREEN e vídeo natural ≥105s (rota atual97s+settle), outro vídeo de perturbação QA identificado; hover/patrol/turn/bank/scan/altitude/recovery. Provar nenhum sample natural do corpo cruza redoma/corridor, incluindo transições e fullscale. No teste iniciado fora do volume, registrar a posição inválida como perturbação: a distância à região segura cai sem salto até reentrada; não exigir teleporte imediato após um passo minúsculo.
- [ ] Gate: estabilidade/autonomia, rotor sustentado, face limpa; checkpoint T8. Reactions Drone validam equivalentes T4, não12 caras humanas.

## T9 — Almofadas: gait terrestre, posturas e personalidade felina

**Files:** Create `mascotMotion.ts`, `scripts/character-life-mascot-tests.mjs`; Modify montagem/articulação de `SupportWorld.tsx`/`SupportBotModel.tsx`; Add pivôs mínimos pelo script `character_life_rigs.py` e `character-life-v1-almofadas.blend/.glb` somente se postura/orelhas exigirem. Não redesenhar planta/praça para acomodar mascote.

**Interfaces:** `type MascotPose={paws:[Pose,Pose,Pose,Pose];body:Pose;head:Pose;tail:Pose;ears:[Pose,Pose];emotion:Emotion}`; `sampleMascotPose(gesture:Gesture,time:number,distance:number,out:MascotPose):void`. Consome MotionState.distance real do actor; route/anchor fornecidos pelo mundo existente.

- [ ] Escrever testes rest/gait/distance e floor support:

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';
const {mascotMotion}=await loadLifeModules(['src/world/characterLife/mascotMotion.ts']);
test('mascot gait advances with distance; sleep is a distinct rest pose',()=>{
 const still=makeMascotPose(),move=makeMascotPose(),sleep=makeMascotPose();
 mascotMotion.sampleMascotPose('WALK',1,0,still);
 mascotMotion.sampleMascotPose('WALK',1,.12,move);
 mascotMotion.sampleMascotPose('SLEEP',1,0,sleep);
 assert.notDeepEqual(move.paws,still.paws);assert.notDeepEqual(sleep.body,move.body);
 assert.ok(move.paws.every(p=>p.translation[1]>=-.005));
});
// fixture explícita
function makeMascotPose(){const pose=()=>({translation:[0,0,0],quaternion:[0,0,0,1],scale:[1,1,1]});
 return{paws:[pose(),pose(),pose(),pose()],body:pose(),head:pose(),tail:pose(),ears:[pose(),pose()],emotion:'RELAXED'};}
```

- [ ] RED `node --test scripts/character-life-mascot-tests.mjs`.
- [ ] Apoio alternado de quatro paws, body/head lowCOM/antecipação e tail balance vinculados à distância, não seno de wall-clock. Posturas SIT/LIE_DOWN/SLEEP claramente distintas por body/head/paws; blends desaceleram antes de pousar. STRETCH, LOOK_AT_AGENT/USER, TAIL_SWING/EAR_REACTION/HEAD_TILT entre descansos longos, SHORT_RUN curto dentro da rota local livre. Evitar deslizar o modelo sentado.
- [ ] Persistir schedule seedado de repouso/microações no LifeState, sem recriar ação a cada render. Binding PLAY/REST/GREET existente escolhe subset; repertoire inteiro no harness privado legível, sem novos eventos. Almofadas não imita hover/timing de Git.
- [ ] Se a anatomia atual não suportar lean/gait/orelhas, derivar mínimo no Blender com pose/silhouette/material original; assento/body shell/fourpaws mantidos. Registrar quais pivôs mudaram. Aumentar escala até10% apenas se close-up/contexto demonstrar necessidade e clearance total passar; valor original preferido.
- [ ] GREEN, contato conservativo dos paws/body no floor local e vídeo contínuo natural de90–120s com walk/sit/lie/tail/look/stretch/sleep/run. Sequência privada cobrindo ações ausentes do contexto fica identificada. Reações T4 usam olhos/orelhas/cauda próprios.
- [ ] Gate: parece mascote vivo, não mesh deslizando; sem contato impossível com piso ou passagem através de Agent; checkpoint T9.

## T10 — NPC life instanciado, fases independentes e caster mínimo

**Files:** Modify `src/world/completion/{WorldLifeDirector.tsx,worldLifePresentation.ts,AmbientActorInstances.tsx,ambientSkinning.ts}` apenas vida/render; Create `src/world/characterLife/ambientLife.ts`, `scripts/character-life-ambient-tests.mjs`, `character-life-instancing-tests.mjs`.

**Interfaces:** `stepAmbientLife(state:LifeState,family:Family,delta:number,active:boolean,paused:boolean,reducedMotion:boolean):void` usa Gate.presence=null; `ambientJointMatrices(rig:Rig,life:LifeState,out:THREE.Matrix4[]):void`; `packVisibleActorSlots(visibility:readonly boolean[],outIndices:number[]):number` escreve os índices originais visíveis em ordem estável e devolve count. Renderer usa o mesmo outIndices para body/joints/face/thrust e encerra a parte ativa em count. Máscaras DEV somente na bridge privada: expressions/thrust/contextVfx/casterSubset. `ambientPopulation.ts` e meteor scheduling byte-identical.

- [ ] Escrever testes isolamento/phase, compactedinstanceindex e pause:

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';
const {clock,ambientLife}=await loadLifeModules([
 'src/world/characterLife/clock.ts','src/world/characterLife/ambientLife.ts']);
test('NPC life has no Presence or operational events',()=>{
 const a=clock.createLifeState(17),b=clock.createLifeState(19);
 ambientLife.stepAmbientLife(a,'AGENT',.04,true,false,false);
 ambientLife.stepAmbientLife(b,'AGENT',.04,true,false,false);
 assert.notEqual(a.seed,b.seed);assert.equal('presence' in a,false);
 const before=structuredClone(a);ambientLife.stepAmbientLife(a,'AGENT',1,true,true,false);
 assert.deepEqual(a,before);
});
test('culling compaction retains per-actor face/thrust ownership',()=>{
 const indices=[-1,-1,-1];
 const count=ambientLife.packVisibleActorSlots([true,false,true],indices);
 assert.equal(count,2);assert.deepEqual(indices.slice(0,count),[0,2]);
 assert.equal(ambientLife.packVisibleActorSlots([false,false,false],indices),0);
});
```

- [ ] RED `node --test scripts/character-life-ambient-tests.mjs scripts/character-life-instancing-tests.mjs`. Acrescentar teste de rigid batches reais com GLBs das quatro famílias: cabeça/extreme wing e inverse-transpose normals conservam silhouette; body/face/thrust uniformslots usam exatamente os source keys devolvidos por packVisibleActorSlots. Prova no browser identifica actors a/c depois do culling de b, evitando testar só o helper de índices.
- [ ] Diretor mantém tempo/rotas/yield/população; life perkey com seedphase próprio, sem new Map porframe. Articulação/head/blink/idle das famílias e Drive dos flutuantes incorporados nos rigid skin uniforms. Agent NPC/Drone hover não sincronizam; chassis rodas distance-driven, sem símboloGit oficial; nenhuma seleção/notification/Corewrite.
- [ ] Preservar `skinAmbientParts` material finish/normal inverse transpose e onBeforeCompile; índice compactado de pose/face/thrust sincronizado após visibility filter. Thrust em batch instanciado por família flutuante. Fase/node de erro NPC é somente reação visual quando contexto permitido, nunca Presence registrada.
- [ ] Caster subset body/head: separar geometria de acessórios antes do merge ou proxy caster equivalente; não desativar sombra do corpo. Não criar contactshadows/muitos lights. Culling manual atual permanece até bounds articulados testados; não ligar frustumCulled com bounds estáticos errados.
- [ ] Testar cabeça/wing extrema, raycast-through, portas, NPC yield a Agent real congelado, retorno/preview/Campus, shadows do body sem acessórios. Comparar contagens de instâncias/materiais/geometria com before; justificar cada novo batch.
- [ ] GREEN + vídeos Panorama/dome/ring com população atual, máscaras isoladas e ablations de NPC/drones/thrust/expressions. Gate: mundo habitado sem microações sincronizadas/parque temático; hash meteor/ambientPopulation/Core intacto; checkpoint T10.

## T11 — Lab: census real, passes e mapa de custo por mesh

**Files:** Create `scripts/character-life-lab-profile.mjs`, `character-life-profile-tests.mjs`; Extend runner `character-life-performance.mjs` de T1 somente com metadata/context hooks e relatório de pass. Read-only Lab v8 e baseline T1. Nenhum asset/material otimizado nesta tarefa.

**Interfaces:** `profileLab({baseUrl,out,profiles}):Promise<void>` produz `meshes.json`, `submissions.json`, `categories.json`. `measureMatrix({baseUrl,out,views,profiles,repeats,warmFrames,measuredFrames,baselinePath}):Promise<void>` mantém opções do runner T1. `classifyLabPerformance(calls:number):{safe:boolean;ideal:boolean;delta:number}` no helper `scripts/character-life-performance-report.mjs` usa denominador150 fixo.

- [ ] Escrever teste do collector real com fake GL e restauradores, não contar callbacks como submissões:

```js
import test from 'node:test';import assert from 'node:assert/strict';
import {instrumentDraws} from './character-life-lab-profile.mjs';
test('two submissions are counted even with one mesh callback',()=>{
 const gl={drawElements(){},drawArrays(){},drawElementsInstanced(){},drawArraysInstanced(){}};
 const original=gl.drawElements,probe=instrumentDraws(gl);
 try{
  probe.setOwner('glass','MAIN');
  gl.drawElements(4,120,5123,0);gl.drawElements(4,120,5123,0);
  probe.setOwner('empty','MAIN'); // callback sem draw não gera custo
  assert.equal(probe.snapshot().calls,2);
  assert.equal(probe.snapshot().byOwner.glass.calls,2);
  assert.equal(probe.snapshot().byOwner.empty?.calls??0,0);
 }finally{probe.restore();}
 assert.equal(gl.drawElements,original);
});
```

- [ ] RED `node --test scripts/character-life-profile-tests.mjs`. Export do collector: `instrumentDraws(gl):{setOwner(name,pass),snapshot(),restore()}`; snapshot aloca apenas fora do loop medido. Adicionar assert de cleanup em erro/timeout e contagem de instâncias/triângulos; criar zero-count submission caso WebGL chame draw explicitamente, distinguindo custo de chamada e geometria0.
- [ ] Censar meshes efetivos com path/name, material uuid/signature, transparent/transmission/thickness/forceSinglePass/side, castShadow/receiveShadow/frustumCulled, instancing count, unique/submitted triangles, renderOrder, static/animated pivot e categoria opaque/transparent/emissive. Flags são após calibração no runtime; não inferir do nome do GLB.
- [ ] Instrumentação temporária combina callbacks mesh/shadow para identificar owner e wrapper de `renderer.renderBufferDirect` para atribuir buffer/material/pass; **contagem oficial no GL**: drawElements, drawArrays e versões Instanced. onBeforeRender pode abranger duas submissões; não equivale a call. Preserve `original.apply(this,args)` e restaure todos os wrappers/callbacks em finally.
- [ ] Capturar detalhes de um frame warmed por perfil. Não guardar log por chamada nos360frames do teste de timing. Draws sem owner ficam identificados como auxiliares, não atribuídos arbitrariamente ao Lab. Usar telemetry de main pass existente e validar com GL main attribution; composer intacto. onBeforeShadow/onAfterShadow identificam pass de sombra, renderBufferDirect fornece mesh/material, mas não é o contador oficial.
- [ ] Comparar before/post-T10 pareados; separar delta global dos personagens de custo exclusivo Lab. Rastrear11primitivas BLEND double-sided e16materiais do v8. Confirmar se runtime introduziu transmissão e se early return do pool preservou casts indevidos. Auditar drawgroups dos optical/sample pivots.
- [ ] Medir usando:

```powershell
node scripts/character-life-lab-profile.mjs --profiles HIGH,BALANCED,PERFORMANCE --out review/character-life-motion-2026-10-07/performance/lab-census-v8
node scripts/character-life-performance.mjs --stage post-character --views room-1 --profiles HIGH,BALANCED,PERFORMANCE --repeats 2 --frames 120,360 --baseline review/frontend-completion-2026-10-06/performance/before/measurements.json --out review/character-life-motion-2026-10-07/performance/post-character
```

- [ ] GREEN + census reconciliado com GL/pass/materials e lista priorizada das fontes de calls/triângulos. Gate: nenhuma economia alegada por callback menor, mask desligada em default ou câmeras diferentes; checkpoint T11.

## T12 — Lab: derivados v8, batching/vidraria/casters sem perda visual

**Files:** Create `assets/blender/character_life_lab.py`, `src/world/characterLife/labMaterials.ts`, `scripts/character-life-lab-asset-tests.mjs`, `character-life-lab-material-tests.mjs`; Add `character-life-vN-lab.blend/.glb`; Modify path/política local de `src/world/LabRoomArt.tsx`; manifest append only. Read-only RoomProcessMotion, global palette e native v8.

**Interfaces:** Blender CLI `--source <blend> --output <blend> --glb <glb> --stage batching|glass|triangles|casters`; exige source v8 ou derivado com receipt v8 validado. `applyLabMaterialPolicy(scene:THREE.Group,profile:'HIGH'|'BALANCED'|'PERFORMANCE'):()=>void` usa ownership local/pool, com rollback idempotente. Não muda assinatura/global policy de useArtMaterials. Cada iteração registra parent/source hashes e diff de geometry/materials.

- [ ] Escrever testes de linhagem/pivôs/texturas/clearance e isolamento de material:

```js
import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {loadGLB} from './frontend-completion-geometry.mjs';
test('Lab derivative retains moving pivots and visual bounds',async()=>{
 assert.ok(process.env.ARCADIA_LAB_ASSET,'candidate path required');
 const before=await loadGLB('public/assets/arcadia/completion-v8-lab.glb');
 const after=await loadGLB(process.env.ARCADIA_LAB_ASSET);
 for(const name of ['AnalysisOpticsPivot','AnalysisSampleSupport']){
  assert.ok(after.getObjectByName(name));
  assert.ok(after.getObjectByName(name).position.distanceTo(before.getObjectByName(name).position)<1e-6);
 }
 const a=new THREE.Box3().setFromObject(before),b=new THREE.Box3().setFromObject(after);
 assert.ok(a.min.distanceTo(b.min)<.01&&a.max.distanceTo(b.max)<.01);
});
```

- [ ] Teste separado de material: dois meshes de Rooms distintas compartilham base; aplicar policy no Lab não muda side/forceSinglePass/opacity da base; cleanup duas vezes restaura material original sem dispose de borrowed map. Carregar labMaterials pelo loader T1. RED por policy/candidato ausentes, não por env indefinido esquecido.
- [ ] Derivar **abrindo o v8 atual**, sem chamar builder antigo. Guardar versão inicial com geometry preservada antes da otimização. Script recusa sobrescrita e verifica source SHA256/receipt. Export seguro:

```python
source=Path(args.source).resolve(); target=Path(args.output).resolve(); glb=Path(args.glb).resolve()
assert source.exists() and not target.exists() and not glb.exists()
bpy.ops.wm.open_mainfile(filepath=str(source))
# Após alterações locais auditadas, preserving UV/normals/material indices/transforms.
bpy.ops.wm.save_as_mainfile(filepath=str(target))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,
  export_animations=True,export_extras=True)
```

- [ ] **Batching/material reuse:** unir estáticos somente de mesmo material/assinatura/attrlayout, preservando world transform/material index/UV/normals. Não unir pivôs. Não compartilhar por nome apenas; map/UV diferentes ficam separados. Instancing de tubos/frascos/dishes idênticos se census justificar; formas distintas não viram uma mesma garrafa.
- [ ] **Transparência:** o GLB atual já tem transmission0. Não adicionar pacote/transmissão. Avaliar forceSinglePass apenas em pequenos transparentes onde paredes/cavidade/backface mantêm volume legível. Scanner/câmara protagonista preservados. Validar pairedT1, frontal, oblíqua esquerda e traseira/contra luz, incluindo sorting e nível dos líquidos. Se batch piorar sorting, separar clusters coerentes e registrar custo.
- [ ] **Triângulos:** reduzir segmentos invisíveis de líquidos/cilindros, bevel pequeno1–3segments, paredes ocultas e duplicação. Nada de transformar frascos/scanner em caixas, remover instrumentos ou trocar volumes por cards. Preservar normals e textura; close-up antes/depois obrigatório. Triangle reduction não prova draw-call reduction.
- [ ] **Casters/material policy local:** scanner/bancadas/estruturas mantêm shadow; detalhes minúsculos/glass podem perder caster se imperceptível. PERFORMANCE já não renderiza shadows: ganhos de caster são atribuídos a HIGH/BALANCED. Não mutar pooled material compartilhado: clone opt-in se flags divergirem, dispose só do owner local; reportar delta de materiais. Bounds/culling dos pivôs corretos.
- [ ] Após **cada mudança significativa**, export versão nova, runtime somente novo path Lab/preload, asset/material tests, measure3profiles×2trials e comparação visual. Primeiro candidato:

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe' --background --python assets/blender/character_life_lab.py -- --source assets/blender/completion-v8-lab.blend --output assets/blender/character-life-v1-lab.blend --glb public/assets/arcadia/character-life-v1-lab.glb --stage batching
$env:ARCADIA_LAB_ASSET='public/assets/arcadia/character-life-v1-lab.glb'
node --test scripts/character-life-lab-asset-tests.mjs scripts/character-life-lab-material-tests.mjs
node scripts/character-life-performance.mjs --stage lab-v1 --views room-1 --profiles HIGH,BALANCED,PERFORMANCE --repeats 2 --frames 120,360 --baseline review/frontend-completion-2026-10-06/performance/before/measurements.json --out review/character-life-motion-2026-10-07/performance/lab-v1
```

- [ ] v2/v3 usam nomes novos e parent derivado, receipt com ancestral v8. Guardar alternativas rejeitadas e custos/diferenças em `iterations/lab-vN/`; native/assets/metadata no ledger. Registrar também versões de policy runtime — economia sem reexport continua derivação rastreável do v8.
- [ ] Gate combinado: identidade científica/materialidade pelo menos v8 no app **e** Lab PERFORMANCE≤172 em ambos trials pareados; ideal≤165. Outras Rooms seguem gate T1≤15%. Se ficar>172 depois de todas as categorias seguras, emitir `VISUAL_EXCEPTION_REQUIRED`, nova exceção com tentativas/custo residual. Não renormalizar para194 nem dar PASS por degradação visual. Completar trabalho não dependente do aceite e apresentar decisão humana ao final.

## T13 — QA integrada, regressões, lifetime e performance completa

**Files:** Extend `src/world/characterLife/qaBridge.ts` de T5 e `scripts/character-life-{capture,regressions}.mjs` de T1; Create `scripts/character-life-unit-suite.mjs`, `character-life-functional-qa.mjs`, `character-life-videos.mjs`, `character-life-lifetime-qa.mjs`; Extend instrumentos próprios. Testes antigos ficam intactos.

**Interfaces:** Bridge `window.__ARCADIA_CHARACTER_QA__` somente DEV: `getSnapshot()`, `setMask(patch)`, `requestDemo(key:string,gesture:Gesture):boolean`, `setEmotion(key:string,emotion:Emotion):boolean`, `clearOverrides():void`. Snapshot contém `{actors:[{key,family,time,mixerTime,pose,drive,effectTime,owners,socket,faceUV}]}`; JSON tuples/números finitos, mixerTime=null quando não existe. setMask aceita somente booleans expressions/thrust/contextVfx/casterSubset; getSnapshot faz cópia fora do frame. Overrides não ignoram Emergency/ALERT reais. `--case` seleciona prova isolada; runner semcase executa todas. Production não exporta bridge.

- [ ] Escrever teste de bridge DEV/cleanup e gate de overrides; validar ausência no production build. QA não altera permissões ou gera Presence/notification. Snapshot aloca apenas ao solicitar evidência. Teste de Emergency por frame deve capturar clocks/mixer/pose/uniforms, não somente posição externa:

```js
// No functional-qa, dentro da página real, após Emergency Pause via UI existente.
const before=await page.evaluate(()=>window.__ARCADIA_CHARACTER_QA__.getSnapshot());
await page.waitForTimeout(900);
const after=await page.evaluate(()=>window.__ARCADIA_CHARACTER_QA__.getSnapshot());
assert.deepEqual(after.actors.map(a=>[a.time,a.mixerTime,a.pose,a.drive,a.effectTime]),
 before.actors.map(a=>[a.time,a.mixerTime,a.pose,a.drive,a.effectTime]));
```

- [ ] Unit suite chama os arquivos novos harness/budget/clock/arbiter/registry/rig/propulsion/expression/agent/git/maintenance/drone/mascot/ambient/instancing/profile/lab-asset/lab-material; logs e exit codes por job na pasta nova. Execução em série quando compartilham geometry/GL. Fixtures não substituem os testes da implementação real.
- [ ] Regressões derivadas T1:17famílias unit (`polish2-test-{nucleus-engine,rooms-engine,foundation,support,support-notice,support-model,support-route,alpha-final-agent,room-finalization-agent-scale,room-finalization-composition,room-finalization-selection,runtime-art}`, `final-alpha-{motion-tests,room-route-tests,arm-tests,tour-tests,bot-clearance-tests}`) e7Browser (`polish2-{navigation-qa,pointer-qa,nucleus-qa,rooms-qa,room-motion-qa,support-execution-qa,runtime-qa}`). Transpilar closure real preservando assertions. Distinguir falha nova de fixture histórica; não reescrever teste antigo deFace9 para fabricar verde.
- [ ] Funcional real: intenção→plano→aprovação→execução→eventos→conclusão com mock existente; Permission Request em Room/fora; ALLOW/ASK/DENY; focus/back/zoom/drag; dois Agents reais Command, portas, arm+Maintenance, NPC yield/raycast-through/noCore/online count. Usar ações existentes da UI/adapters para QA; não adicionar controller ou fixture de produto.
- [ ] Interrupção normal→ALERT→freeze→clear→recovery usa **evento operacional existente**, não apenas override visual. Registrar todos os cinco personagens oficiais e NPC freeze global. Se contexto mudou durante pausa, gesto obsoleto não retoma sucesso. Emergency congela também offscreen/clocks/uniforms. Reduced motion mostra key pose/scan simplificado e não avança loops; retorno sem catch-up. WAITING/BLOCKED/OFFLINE/EXHAUSTED preservados.
- [ ] Capturas:12emoções do Agent e tabela de equivalentes de Drone/Almofadas; Git/Maintenance compatíveis; cabeças traseiras/símbolos; Agent thrust4estados; Drone hover/scan/bank/altitude; Lab4câmeras/3perfis; Panorama+cinco Rooms com UI integrada. Framing exige personagem visível, face não oculta e bounds na tela; salvar câmera/timestamp/ID/sourcehash/override. Screenshot vazio é FAIL, nunca substituído por histórico.
- [ ] Vídeos contínuos1×: Agent percurso completo+reaction; Git idle+6gestos+return (~40s); Maintenance≥45s; Drone≥105s natural e recovery QA separado; Almofadas90–120s; interação hover/click/cooldown/idle; ALERT e Emergency reais. Guardar metadata por timestamp; sem seek/reset/speed-up/cut para esconder colisão. FFmpeg apenas para cópia compatível com mesmo tempo; raw permanece.
- [ ] Lifetime: aquecer shaders/gestos das5famílias; mínimo10ciclos Nave→Focus→Room→Agents preview→Campus→Nave e20min de habitantes ativos. Não resetar LifeState. Medir geometries/materials/textures/buffers/heap após GC se disponível. Crescimento lazy no primeiro ciclo identificado; analisar tendência dos últimos8, dispose/retain balances e plateau — não apenas últimoheap<primeiro. Borrowed GLTF recursos não são descartados; listeners/timers/clones próprios têm cleanup idempotente.
- [ ] Matriz36casos: comparar after com before do passe e gateT1; default com todas as features ligadas. Mesmo backend/camera/DPR/resolução/seed/warm; divergência invalida comparação de FPS. Registrar FPS/p95ms, GL all/main calls, triângulos únicos/submetidos, materiais/texturas/geometries/estimativas/heap e VRAM indisponível. Ablations isoladas NPC/drone/face/thrust/scan/context props/casterSubset; não somar deltas como independentes.

```powershell
node scripts/character-life-unit-suite.mjs
npx tsc -b --pretty false
npm run build
npx eslint src/world/characterLife src/rooms/AgentPresence3D.tsx src/world/HabitatCirculation.tsx src/world/LabRoomArt.tsx src/support/SupportWorld.tsx src/support/SupportBotModel.tsx src/support/SupportActionProps.tsx src/support/modelPresentation.ts src/support/worldPresentation.ts src/world/completion/WorldLifeDirector.tsx src/world/completion/worldLifePresentation.ts src/world/completion/AmbientActorInstances.tsx src/world/completion/ambientSkinning.ts 'scripts/character-life-*.mjs'
npm run lint
node scripts/character-life-regressions.mjs
node scripts/character-life-functional-qa.mjs
node scripts/character-life-capture.mjs
node scripts/character-life-videos.mjs
node scripts/character-life-lifetime-qa.mjs
node scripts/character-life-performance.mjs --stage after --views panorama,room-0,room-1,room-2,room-3,room-4 --profiles HIGH,BALANCED,PERFORMANCE --repeats 2 --frames 120,360 --baseline review/frontend-completion-2026-10-06/performance/before/measurements.json --out review/character-life-motion-2026-10-07/performance/after
node scripts/character-life-performance-report.mjs --before review/character-life-motion-2026-10-07/performance/before/measurements.json --after review/character-life-motion-2026-10-07/performance/after/measurements.json --authority review/frontend-completion-2026-10-06/performance/before/measurements.json
node scripts/character-life-preservation.mjs --check
```

- [ ] Falhas novas unit/build/scopedlint bloqueiam gate. Full lint/suite históricos são explicitamente históricos se causa/bytes/assertions continuarem iguais; runner completo não vira PASS com1famíliaFAIL. Registrar saída/exitcode de cada comando. Iterar no owner/asset local e repetir checks afetados quando falha real surgir.
- [ ] Checkpoint T13: todas as evidências correspondem ao runtime, preservation compatível, Lab avaliado sem exceção automática; limitações/falhas reais permanecem visíveis.

## T14 — Revisão técnica independente e pacote para Gabriel

**Files:** Create `scripts/character-life-gallery.mjs`, `character-life-media-qa.mjs`, `character-life-delivery.mjs`, `character-life-review-status.mjs`; novo reviewroot README/QA/PERFORMANCE/DIFFERENCES/REVIEW_STATUS/comparison.html/manifest. Pacotes antigos read-only.

**Interfaces:** `buildGallery():Promise<void>`, `verifyMedia():Promise<{passed:boolean;failures:unknown[]}>`, `buildBundle():Promise<void>` com manifestSHA256/ZIP; CLI no arquivo respectivo. `review-status` grava REVIEW_STATUS.md e `review-status.json` no root novo. labMeasuredCalls é o maior medianDrawCalls dos dois trials PERFORMANCE válidos; não média favorável. Se faltar medição, valor=null e gate=UNMEASURED, sem PASS. Estado visual sempre pending; nenhuma aprovação por score.

- [ ] Em execução Native, seguir `executing-plans` e obter **um reviewer novo independente no modelo mais capaz disponível** para o diff completo, hashes/testes/performance/evidências antes do pacote. É revisão prevista pelo método, não delegação agora na etapa de plano. Indisponibilidade/limite de uso = `UNAVAILABLE`; não inventar relatório ou herdar a tentativa antiga como revisão deste passe.
- [ ] Reviewer verifica owners/clocks/arbitragem, safe face/anatomia, socket local/velocity, Core read-only, Git não fabricado, preservação dos assets, Labv8lineage/sorting/materialsharing, culling/instancing e medições. Corrigir findings dentro do escopo; se exigir arquivo protegido/exceção humana, consultar e suspender trabalho dependente.
- [ ] QA.md distingue automated/browser/natural video/illustrative demo/unavailable/pending human, cada claim aponta prova. PERFORMANCE.md contém matriz/custos residuais/150→172/165 e visual preservado, sem promessa60FPS. DIFFERENCES.md mostra equivalentes de família e simplificações/diferenças perante fichas, inclusive alternativas rejeitadas.
- [ ] Gallery compara câmeras pareadas before/iterations/after por personagem e Lab, sem misturar demos com atividade real. README explica como abrir, origem, limitações e status. Validar1440/2560/390px sem overflow/404/media ausente. PNG decode/dimensões/camera metadata e ffprobe duration/codec/frame timing para vídeo1×; node geometry harness não constitui validação de pixels.
- [ ] Empacotar localmente em `entregas/Arcadia-Character-Life-2026-10-07-Review-Pending-v1/` e `.zip`, nomes novos por revisão. Incluir gallery/screenshots/raw-video/cópias, relatórios/authority/preservation/sourceledger, derivedassets/receipts usados e manifest. Verificar ZIP CRC/count/hash e manifest independente. Sem upload/externals nesta rodada; não alterar ZIP histórico.
- [ ] Delivery test do estado medido:

```js
import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const status=JSON.parse(await readFile(
 'review/character-life-motion-2026-10-07/review-status.json','utf8'));
assert.equal(status.visual,'WAITING_FOR_GABRIEL_REVIEW');
assert.equal(status.labBaselineCalls,150);assert.equal(status.labSafeTarget,172);
assert.equal(status.labIdealTarget,165);assert.equal(status.humanVisualApproval,false);
if(status.labMeasuredCalls>172)assert.equal(status.labGate,'VISUAL_EXCEPTION_REQUIRED');
```

- [ ] Executar os checks de entrega:

```powershell
node scripts/character-life-gallery.mjs
node scripts/character-life-media-qa.mjs
node scripts/character-life-delivery.mjs
node scripts/character-life-review-status.mjs
node scripts/character-life-preservation.mjs --check
```

- [ ] Entregar links para evidências/pacote e fatos medidos. Lab≤172 só vira PASS **técnico** com medição válida e visual preservado; ideal≤165 apenas se alcançado de fato. Se residual>172, pedir nova decisão humana com tentativas/custo/alternativas, não considerar exceção aprovada.
- [ ] Encerrar com **`VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW`**; não iniciar backend, nova Room/Agent Bay/passarelas/redesign/tela/setor. Nenhum resultado visual é autoaprovado pelo agente.

## Cobertura, dependências e execução após aprovação

|Spec/requisito|Tarefas e prova|
|---|---|
|Autoridade/proteção/auditoria|T1 receipt/hashes; T14 revisão/preservation|
|Ownership/clocks/prioridade/interrupção|T2, integração T5–T10, T13 real ALERT/Emergency|
|Socket/actual velocity/VFX/solo|T3, T5/T8/T10, T13 quatro estados de thrust|
|Expressões/safe area/equivalentes|T4, T8 Drone/T9 Almofadas, T13 close-ups/traseira|
|Agent/pointer/navegação|T5, T13 cooldown/selection/rota|
|Git protegido/repertório sem operações|T6, T13 vídeo1×/hashes|
|Maintenance/arm/tool/circulação|T7, T13 ciclo/portas|
|Drone curva/confinamento/scan/recovery|T8, T10, T13 natural vs perturbação|
|Almofadas gait/posturas/repouso|T9, T13 vídeo/anatomia|
|NPC sem Core/instancing/casters/fases|T10, T13 masks/lifetime|
|Lab 150→≤172/ideal165/linhagem v8/qualidade|T1 baseline, T11 census, T12 derivados, T13 matriz|
|Pooling/culling/transparência/custos isolados|T3/T4/T10/T11/T12, T13 ablation/lifetime|
|Build/TS/lint/testes/regressões|T1 baseline, T2–T12 RED→GREEN, T13 checks|
|Evidências/QA humano/STOP|T1 before, T5–T12 iterations, T13 captures, T14 bundle|

Ordem: **T1→T2→T3→T4→T5→T6→T7→T8→T9→T10→T11→T12→T13→T14**. Runner genérico de matriz em T1 fornece before; census profundo T11 separa custo Lab do delta global depois dos personagens. Câmeras/assets/evidências before não são reescritos.

Cada tarefa termina com teste, checkpoint/ledger e evidência proporcional. Visual fraco é iterado antes de avanço; T13 pode exigir revisitar uma tarefa com falha real. Não repetir autorização por tarefa dentro do plano aprovado. Consultar apenas conflito com proteção/escopo, regressão grave sem solução local, decisão estrutural não prevista ou exceção humana de custo.

**Este plano aguarda Gabriel; nenhum comando ou produto deste plano será executado antes da aprovação.**

## Revisão do documento

Revisão local de cobertura/dependências/APIs concluída na elaboração do plano. Corrigidos: runner before e captura/regressões pertencem a T1; bridge privada nasce em T5, antes das demos; requests recebem Gate para recusar input durante pausa; registry retém somente dados efêmeros; recovery iniciado fora do volume não exige teleporte para fingir containment. Todas as 14 tarefas são instruções futuras, não resultados implementados. Nenhum código, asset, teste, medição GPU ou evidência histórica foi modificado por esta etapa de planejamento.
