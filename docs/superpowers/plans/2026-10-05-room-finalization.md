# Arcádia Room Finalization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finalize the visuals of the five existing Nave Rooms and the Agents/bots shown inside them, preserving all functional architecture and the approved identities.

**Architecture:** Author room-specific Blender derivatives using one small shared material/geometry kit, export local GLBs, register them additively, and integrate them through focused R3F presentation components. Visual state remains a read-only projection of existing Core/Presence/bot routines. Capture a separate acceptance record and performance profile for each room before and after refinement.

**Tech Stack:** Blender 5.2 Python, GLB/glTF 2.0, React 19, TypeScript 5.9, React Three Fiber 9, Three.js 0.180, Playwright, Node.js `node:test`, Vite.

**Spec:** `docs/superpowers/specs/2026-10-05-room-finalization-design.md` (approved scope: five Rooms and room-local Agents/bots only).

## Global Constraints

- Documentation canônica > handoff visual aprovado > especificação aprovada > interpretação de implementação.
- The only Rooms are `room-0` COMMAND, `room-1` LAB, `room-2` WORKSHOP, `room-3` ACADEMY and `room-4` STUDIO; Ateliê Artístico remains an art atelier.
- Core, CommandEngine, RoomController, contracts, fixtures, Missions/Tasks, Presence, permissions, notifications, navigation and execution state remain frozen.
- No Room, entity, workflow, integration, provider or operational capability is added.
- Existing room positions, identity, adjacencies, topology, paths and door operation remain unchanged; interior visual spacing may change only inside the current room envelope.
- The canonical Agent identity is preserved. Target presentation scale is +6% from current; this pass has a hard ceiling of +8%. A need to exceed it returns for review.
- Agent and bot animation/rendering may read existing state; no visual component or asset writes to Core.
- Support bots use only existing local routine/action states. Their visual poses respect pause and reduced motion where applicable.
- New assets use unique derivative filenames; never overwrite historical or approved files. Manifest changes only append completed, verified local GLBs.
- No automatic reduction of render quality, resolution or effects. Record visual/performance tradeoffs.
- Explicitly excluded: outer orbital ring/habitat, Praça/Núcleo, Agent Bay, general movement/physics framework and other world art.
- The checkout is not a Git repository. Do not initialize Git or include commit steps; preserve evidence through dated, additive files and hash audits.
- For every code or asset integration change, add its focused failing assertion before implementation, run it to observe the expected failure, make the smallest visual-only change, then rerun the focused suite. Blender-only geometry edits use the asset QA assertions as the failing gate before export.
- Command Room is the explicit visual benchmark for Academia and Oficina. They must match its material finish, lighting depth, composition care and identity legibility at equal viewport/profile; technical QA alone is insufficient.
- Identity QA hides all room tags, room names and explanatory labels for all five Rooms. Identity must be readable from architecture, props, lighting and composition alone.
- Every Room receives a composition/density score for breathing room, prop clutter, dead zones, equipment-to-circulation balance and protagonist hierarchy. Command, Academia and Oficina also receive detail crops and require another composition pass if any score is crowded or empty.

## Review Focus

1. **Functional state leakage:** animated monitors, lights and poses must never write state; their task validates visual changes against snapshots and asserts protected-file hashes remain unchanged.
2. **Agent scale and obstruction:** +6% may collide with a doorway, station or another Agent; its task compares the +6% variant, enforces the +8% ceiling and tests door/prop clearance for all five interiors.
3. **Room-local spacing:** equipment relocation must improve circulation without changing room/world positions or access topology; each room asset QA checks the approved bounds, opening and actor-clearance paths.
4. **Bot/Agent state and motion:** BLOCKED, pause, emergency pause and reduced motion must not leave an unsafe or misleading action running; the bot/Agent QA exercises these states and checks the visible transform/face.
5. **Camera and runtime cost:** aspect ratio or glass/shadow passes may hide the protagonist or regress an already costly scene; Playwright checks all four viewport sizes, while sequential GPU measurements compare equal presets and views.

---

## File map

**Create**

- `assets/blender/room_finalization_common.py` — shared local materials, manufacturing details, bounds checks and Blender export helpers; no room identity or operational data.
- `assets/blender/build_room_finalization_command.py`, `build_room_finalization_lab.py`, `build_room_finalization_workshop.py`, `build_room_finalization_academy.py`, `build_room_finalization_atelier.py` — one reproducible scene/export entry point per existing room.
- `src/world/LabRoomArt.tsx` and `src/world/AtelierRoomArt.tsx` — focused local presentation of the two currently simple room templates.
- `scripts/room-finalization-assets-qa.mjs`, `scripts/room-finalization-visual-qa.mjs`, `scripts/room-finalization-performance.mjs`, `scripts/room-finalization-report.mjs` — asset/integration, browser/camera and sequential performance evidence.
- `scripts/room-finalization-composition-qa.mjs` — label-hidden identity and density review manifest, including equal-viewport Command benchmark pairs for Academia and Oficina.
- `docs/ROOM_FINALIZATION.md`, `docs/QA_ROOM_FINALIZATION.md`, `docs/PERFORMANCE_ROOM_FINALIZATION.md` — decisions, final verification and measured performance.
- `review/room-finalization/` evidence folders as required by the spec.

**Modify only for presentation/assets**

- `src/world/World.tsx` — map the existing room templates to finished visual components and adjust only visual lighting/camera framing/local presentation anchors.
- `src/world/CanonicalAssets.tsx` — select derivative Command room asset and project the approved Agent presentation scale/visuals.
- `src/world/OperationalRoomArt.tsx` — refine existing Workshop/Academy GLB presentation and state-reactive screens without adding operations.
- `src/world/RuntimeArt.tsx` — shared PBR calibration and controlled screen/microanimation rendering.
- `src/world/visualAssets.ts` — local asset paths and visual anchor data only; room/world coordinates remain unchanged.
- `src/support/SupportBotModel.tsx`, `src/support/SupportWorld.tsx` and `src/support/SupportActionProps.tsx` — presentation-only integration of the existing support bot actions/poses into nearby rooms.
- `public/assets/arcadia/manifest.json` — append the five verified derivative room assets and any verified Agent derivative entry; retain all existing entries byte-for-byte.

**Protected from edits**

- `src/core/**`, `src/nucleus/**`, `src/rooms/controller.ts`, `src/rooms/contracts.ts`, `src/support/contracts.ts`, `src/support/engine.ts`, fixtures, mission/task logic, routing/navigation controllers, and existing Room IDs/positions.
- Existing Blender sources, GLBs, textures, screenshots, reports, packages and historical evidence. New exports have distinct names and dated evidence locations.

## Interfaces and command contracts

Every generated Blender entry point accepts `--output-blend <path>` and `--output-glb <path>` after Blender's `--` separator, and exits nonzero if either output is missing or invalid. `room_finalization_common.py` exposes `build_material(name: str, base_color: tuple[float,float,float,float], metallic: float, roughness: float, emission: tuple[float,float,float,float] | None = None) -> bpy.types.Material`, `make_beveled_box(name: str, size: tuple[float,float,float], location: tuple[float,float,float], material: bpy.types.Material, bevel: float) -> bpy.types.Object`, `assert_inside_bounds(objects: Sequence[bpy.types.Object], bounds: tuple[float,float,float,float,float,float], tolerance: float = 0.01) -> None`, and `export_room_glb(scene: bpy.types.Scene, blend_path: Path, glb_path: Path) -> None`. Bounds are local meters, Z-up in Blender, exported as glTF Y-up using Blender's glTF exporter.

The asset QA CLI is `node scripts/room-finalization-assets-qa.mjs --room <room-0..room-4|all> [--glb <path>] --baseline review/room-finalization/before/room-bounds.json --manifest public/assets/arcadia/manifest.json`; `--glb` is required for one room and omitted for `all`, and it exits 0 only on all mesh/material/bounds/manifest checks. The browser QA CLI is `node scripts/room-finalization-visual-qa.mjs --room <room-id|all> --base-url http://127.0.0.1:1420 --out review/room-finalization/rooms`; it writes screenshots and JSON results and fails on console errors, external requests, navigation mismatch or clipping assertions. The composition CLI is `node scripts/room-finalization-composition-qa.mjs --room all --screenshots review/room-finalization/final --benchmark review/room-finalization/final/room-0/overview.png --scores review/room-finalization/composition-scores.json --out review/room-finalization/composition.json`; it checks every label-hidden identity and requires scores for breathing room, prop clutter, dead zones, equipment/circulation balance and protagonist hierarchy. Command/Academia/Oficina additionally compare against equal-size/equal-preset Command captures. The performance CLI accepts `--room <room-id|all> --profiles HIGH,BALANCED,PERFORMANCE --viewport 1440x900 --frames 20,300 --out <new-output-dir>`; repeated viewport/profile flags are allowed and raw samples are never overwritten. Baseline and final capture scripts use distinct `before/` and `final/` output roots.

All new R3F room components use `({ room }: { room: Room }) => React.JSX.Element`; they read `useArcadia()` and existing projection helpers, contain no dispatch/action calls, and annotate root groups with `userData.visualOnly === true`. Existing integrated-asset selection changes only at the presentation branch; no Room template, ID, position, relation or controller signature changes.

---

## Task 1: Baselines and preservation gate

**Files:** Create `review/room-finalization/before/`, `before/rooms/`, `before/agents/`, `before/performance/`, `scripts/room-finalization-baseline.mjs`. Read `review/alpha-refinement/baseline.json`, `review/alpha-refinement/screenshots/`, `review/alpha-refinement/performance.json`, `review/alpha-refinement/interior-performance.json` and the room fixtures.

- [ ] Snapshot the five current Rooms in the actual app: one overview, one detail and one Agent-in-room frame each, at 2560×1440; record room ID, graphics preset, camera and timestamp in a JSON index.
- [ ] Capture camera-fit checks at 1920×1080, 1440×900 and 1000×800 for every Room without changing zoom/orbit defaults.
- [ ] Record the current map, dimensions, transforms, materials, meshes and GLB bytes of each existing interior and associated Agent/bots before work.
- [ ] Run a baseline protected-file SHA-256 audit from `review/alpha-refinement/baseline.json`; save the exact checked paths and hashes under `before/protected-hashes.json`.
- [ ] Measure every Room at 1440×900 in HIGH, BALANCED and PERFORMANCE with 20 warm-up frames then 300 measured frames; also measure HIGH and BALANCED at 2560×1440. Record Chrome/ANGLE adapter, draw calls, GL triangles, renderer.info, p95, JS heap and estimated geometry/texture MiB separately.
- [ ] Validate the baseline harness parses all five fixture templates and fails on a missing screenshot, GLB or performance row. Run `node scripts/room-finalization-baseline.mjs`; expected baseline record has 5 Rooms × 4 viewport checks, 5 × 3 primary preset rows and 5 × 2 high-resolution rows.
- [ ] Confirm the new baseline output is additive and historical `review/alpha-refinement/` files have unchanged SHA-256 values; stop if the harness would overwrite one.
- [ ] Save initial label-hidden identity frames and density scores for all five Rooms; designate the Command overview/detail pair as the fixed same-viewport benchmark for Academy and Workshop.

## Task 2: Shared Blender kit and visual QA harness

**Files:** Create `assets/blender/room_finalization_common.py`, `scripts/room-finalization-assets-qa.mjs`, `scripts/room-finalization-visual-qa.mjs`; append no manifest entries yet. Read `assets/blender/build_alpha_refinement_rooms.py`, `build_alpha_operational_rooms.py`, `build_alpha_final_rooms.py`, `src/world/RuntimeArt.tsx` and `scripts/alpha-finish-asset-qa.mjs` for established Blender units/material/export conventions.

- [ ] Write asset-test fixtures first for unique derivative path, local meters/Y-up bounds, valid GLB parse, named shared materials, indexed triangles, no NaN transforms and no missing textures/decoder references.
- [ ] Run the asset harness with an intentionally absent derivative; verify it fails for that specific asset before building geometry.
- [ ] Implement only shared Blender helpers for approved ceramic/polymer/graphite/machined metal/rubber/functional accent finishes, bevel/weighted-normal limits, repeatable mesh naming, bounds export and local GLB export. Do not encode template/Room operations here.
- [ ] Implement a generated-asset manifest audit that compares historical manifest entries to the frozen baseline and permits only new derivative keys.
- [ ] Verify the shared helper by exporting a temporary fixture into `review/room-finalization/iterations/kit-probe/`, checking its GLB and discarding no historical data.
- [ ] Run Blender headless with the kit probe and common asset QA CLI; expected result is a parseable GLB with meter bounds and no missing texture references. Use the established command contract: `blender --background --python assets/blender/build_room_finalization_command.py -- --output-blend review/room-finalization/iterations/kit-probe/probe.blend --output-glb review/room-finalization/iterations/kit-probe/probe.glb`.

## Task 3: Centro de Comando

**Files:** Create `assets/blender/build_room_finalization_command.py`; export `assets/blender/room-final-command.blend` and `public/assets/arcadia/room-final-command.glb`. Modify `src/world/CanonicalAssets.tsx`, `src/world/visualAssets.ts`, `src/world/World.tsx` only to load/render that derivative. Test with `scripts/room-finalization-assets-qa.mjs` and `scripts/room-finalization-visual-qa.mjs`.

- [ ] Capture a RED assertion that `room-0` integrated room renders the previous `room-command` GLB, then add an asset-selection test expecting `room-final-command` only for the existing integrated Command Room.
- [ ] Build/refine the room interior so floor channels, physically mounted control stations and the existing in-room nucleus installation read as connected energy → processing → distribution → control. Keep current room envelope, entry opening, world anchor and principal visual identity.
- [ ] Re-space stations and terminals only within the current interior bounds; verify each approved Agent anchor, entry path and door clearance before export.
- [ ] Export Blender source/GLB; run material, bounds, UV, face-normal, mesh, byte-size and transparent-raycast QA. Fix every failed assertion before integration.
- [ ] Load through existing R3F asset cache; check source and GLTF collider geometry do not intercept existing pointer selection through clear glazing.
- [ ] Capture 2560×1440 overview/detail/Agent-in-room plus three other viewport screenshots; inspect light hierarchy, console scale and visual link to nucleus. Run the asset harness and room browser QA; archive any rejected iteration.
- [ ] Run `blender --background --python assets/blender/build_room_finalization_command.py -- --output-blend assets/blender/room-final-command.blend --output-glb public/assets/arcadia/room-final-command.glb`, then `node scripts/room-finalization-assets-qa.mjs --room room-0 --glb public/assets/arcadia/room-final-command.glb --baseline review/room-finalization/before/room-bounds.json --manifest public/assets/arcadia/manifest.json` and `node scripts/room-finalization-visual-qa.mjs --room room-0 --base-url http://127.0.0.1:1420 --out review/room-finalization/rooms/room-0`; expected all asset assertions and captures pass before manifest registration.
- [ ] Hide the room tag for Command identity QA, then score breathing room, prop clutter, dead zones, equipment/circulation balance and protagonist hierarchy. Recompose if any score reads crowded or empty before it becomes the benchmark for later Rooms.

## Task 4: Laboratório

**Files:** Create `assets/blender/build_room_finalization_lab.py`, `src/world/LabRoomArt.tsx`; export `room-final-lab.blend` and `room-final-lab.glb`. Modify `src/world/World.tsx`, `src/world/visualAssets.ts`, `src/world/RuntimeArt.tsx` only for LAB presentation. Tests: asset QA and LAB-specific browser QA in `scripts/room-finalization-visual-qa.mjs`.

- [ ] Add failing asset assertions for the existing LAB bounds, door clearance, instrument groups, sample-storage groups and transparent-surface budget; baseline dimensions are read from the current LAB proxy before the first derivative.
- [ ] Build a group-led analysis/bank/process/observe arrangement sized to current Agents: bench, analysis module, scanner/instrument, sample storage, physical display housings and integrated cable/rail paths.
- [ ] Re-space local fixtures to clear the existing Agent routes without moving `room-1` or changing room adjacency. Keep scanner glass restricted to functional instruments.
- [ ] Export/inspect the `.blend` and GLB; run the asset assertions and check all static screen/art textures resolve locally.
- [ ] Integrate `LabRoomArt` under the existing LAB template branch; animate only existing visual state/texture and ensure no new store writes.
- [ ] Hide all room tags and verify LAB identity from instruments, sample storage, bench composition and task lighting without explanatory text; add its five composition scores to evidence.
- [ ] Validate LAB entry at all four viewport sizes and test selection, orbit, zoom and Back; take overview/detail/Agent shots. Run baseline-vs-LAB preview and archive iteration.
- [ ] Run `blender --background --python assets/blender/build_room_finalization_lab.py -- --output-blend assets/blender/room-final-lab.blend --output-glb public/assets/arcadia/room-final-lab.glb`, then asset QA `--room room-1 --glb public/assets/arcadia/room-final-lab.glb --baseline review/room-finalization/before/room-bounds.json --manifest public/assets/arcadia/manifest.json` and browser QA `--room room-1 --base-url http://127.0.0.1:1420 --out review/room-finalization/rooms/room-1`; expected no entry/Agent collisions and zero browser errors.

## Task 5: Oficina

**Files:** Create `assets/blender/build_room_finalization_workshop.py`; export `room-final-workshop.blend/.glb`. Modify `src/world/OperationalRoomArt.tsx`, `src/world/visualAssets.ts` and `src/world/World.tsx` only for presentation. Tests: asset QA and Workshop browser QA.

- [ ] Add a failing collision assertion for articulated-arm envelope, maintenance module, repair surface, Agent service approach and door route using transforms/bounds read from the approved `alpha-refinement-workshop.glb`.
- [ ] Extend the existing articulated arm, bench and module scene with a coherent tool wall, rail/power path, organized cables, drawers and Agent maintenance dock; keep the arm as protagonist and avoid small-prop clutter.
- [ ] Keep new access paths within the current Room envelope and verify arm sweep does not overlap the Agent dock or approach route.
- [ ] Export/inspect source and GLB; pass geometry/material/bounds/draw batch/collision QA before manifest registration.
- [ ] Integrate as replacement derivative for WORKSHOP presentation only. Drive display accents from `projectOperationalRoomState`; do not change that adapter, Core values or action flow.
- [ ] Verify states IDLE/WORKING/BLOCKED and the existing Maintenance Bot inspection/repair routine in the room. Confirm pause/reduced motion freezes presentation and take overview/detail/Agent shots at all required camera viewports.
- [ ] Run the Blender entry point to `room-final-workshop.blend/.glb`, then asset QA `--room room-2` and browser QA `--room room-2 --base-url http://127.0.0.1:1420 --out review/room-finalization/rooms/room-2`; expected IDLE/WORKING/BLOCKED and maintenance action frames pass with unchanged Core/support snapshots.
- [ ] Hide all labels and compare Workshop overview/detail directly with Command at identical viewport and graphics preset. Require comparable material finish, lighting depth, composition care and identity legibility; score density/circulation/dead zones and iterate any crowded/empty rating.

## Task 6: Academia híbrida / Red Team

**Files:** Create `assets/blender/build_room_finalization_academy.py`; export `room-final-academy.blend/.glb`. Modify `src/world/OperationalRoomArt.tsx`, `src/world/World.tsx` and `src/world/visualAssets.ts` only for presentation. Tests: asset QA and Academy browser QA.

- [ ] Add a failing geometry check ensuring the center remains open, existing three-projector portal/tracks/directional targets are present, the entry path stays clear and all new exercise props fit an Agent-scale bounding envelope.
- [ ] Create a balanced set of robotic resistance/weight apparatus, target/impact zones, sensors, directional emitters, protection elements and minimal physical HUD. Use few coherent groups; keep open arena floor dominant and clear.
- [ ] Do not use a human gym composition: do not add human-scale treadmill/machines, sports props or humanoid dummies. Weights are allowed only when designed for Agents and tied to adversarial/simulation training.
- [ ] Export/inspect and run geometry/material/center-clearance/entry-clearance tests. Confirm all three projector mounts remain in existing layout.
- [ ] Integrate into the existing ACADEMY branch, reuse current local projection material and state-color path, and cap transparent/emissive draw groups.
- [ ] Validate readable Academy identity without label text and verify target/projection animation pauses under pause/reduced motion. Run all four camera viewports and save overview/detail/Agent evidence.
- [ ] Run `build_room_finalization_academy.py` to `room-final-academy.blend/.glb`, then asset QA `--room room-3` and browser QA `--room room-3 --base-url http://127.0.0.1:1420 --out review/room-finalization/rooms/room-3`; expected tests confirm center/door clearance, existing projectors, Agent-sized gear and Red Team identity without text.
- [ ] Hide all labels and compare Academy directly with Command at identical viewport and graphics preset. Require comparable material finish, lighting depth, composition care and identity legibility; score density/circulation/dead zones and iterate any crowded/empty rating.

## Task 7: Ateliê Artístico

**Files:** Create `assets/blender/build_room_finalization_atelier.py`, `src/world/AtelierRoomArt.tsx`; export `room-final-atelier.blend/.glb`. Modify `src/world/World.tsx`, `src/world/visualAssets.ts` and `src/world/RuntimeArt.tsx` for STUDIO template presentation. Tests: asset QA and Atelier browser QA.

- [ ] Add a failing identity/layout assertion for existing `room-4` bounds, door access, visual art atelier signature, Agent-scale work zones and local station clearances.
- [ ] Refine the approved art atelier with a clear creation/composition protagonist, existing stations/support surfaces, material/light variation and organized local power/rail details. Use the approved handoff `05_art_atelier.png`.
- [ ] Keep the Studio/Ateliê visually artistic. Do not change it into an observatory, audio booth, human media studio or new Room; no capability or operation is added.
- [ ] Export and inspect Blender/GLB; run the required asset/layout assertions and verify local textures/shaders only.
- [ ] Integrate the new art component only in the existing STUDIO render branch. Any animated artwork remains abstract/render-only and uses no fabricated operational metrics.
- [ ] Verify identity by rendered screenshot with the room-name label hidden, camera framing at four target sizes, Agent clearance and existing selection/Back. Save overview/detail/Agent frames.
- [ ] Run `build_room_finalization_atelier.py` to `room-final-atelier.blend/.glb`, then asset QA `--room room-4` and browser QA `--room room-4 --base-url http://127.0.0.1:1420 --out review/room-finalization/rooms/room-4`; expected identity assertions pass with label hidden and existing Back behavior intact.
- [ ] Score Ateliê breathing room, clutter, dead zones, equipment/circulation balance and protagonist hierarchy on the label-hidden view; iterate any crowded/empty rating without altering its approved artistic identity.

## Task 8: Accesses, internal floor/ceiling and local lighting

**Files:** Create `assets/blender/build_room_finalization_access_trim.py` only if repeated access details need a derivative; create or reuse helpers in `room_finalization_common.py`. Modify `src/world/World.tsx` and `src/world/RuntimeArt.tsx` for interior presentation only. Test with asset QA plus all-five-room visual QA.

- [ ] Add asset assertions that existing door opening, path width and world entry anchors match the protected baseline before changing trims.
- [ ] Refine only existing room access and immediate corridor joins using shared bevels, cable channels, orientation light, floor panel/joint inserts and contextual internal ceiling fixtures; preserve the outer habitat, ring, plaza, room transforms, path and door controller.
- [ ] Add one key, one fill and room-local functional accents per interior with restrained room palette; prove each fixture has an authored physical source and avoid a global cyan/white lift.
- [ ] Reuse shared materials/meshes or instancing for repeated panels. Recheck accessible door openings, pick rays, agent approaches and any glass shadow/raycast settings.
- [ ] Capture before/after all-five-room overview frames; fail the task if a room reads as a floating module or its opening/navigation changed.

## Task 9: Canonical Agent refinement and room-local integration

**Files:** Create `assets/blender/build_room_finalization_agent.py` and derivative `room-final-agent.blend/.glb` only for approved geometry changes. Modify `src/world/CanonicalAssets.tsx`, `src/world/RoomAgentRoutine.tsx` and `src/world/visualAssets.ts` for presentation. Tests: `scripts/alpha-refinement-agent-tests.mjs` plus new Agent visual assertions in the finalization QA.

- [ ] Add a failing assertion that the chosen presentation scale is +6% and never exceeds +8%, and that source canonical geometry/identity and all nine presence face keys remain accounted for.
- [ ] Refine joints, catches/gaps and robust shell fits without changing recognizable silhouette; model only gaps shown by inspection. Preserve face black, optical eye color and compact lower propulsion.
- [ ] Map the nine current Presence values to face/expression and existing pose. Ensure BLOCKED/ALERT/WAITING read explicitly; don’t add a Presence value or command.
- [ ] Add collision/clearance checks for five doorways, work props, floor contact and Agent-to-Agent proximity at selected scale. Reduce scale back toward +6% when clearance requires; stop if more than +8% is needed.
- [ ] Verify idle/hover/contact shadow, local reorientation and reduced motion against existing states. No new physics, controller or Core mutation.
- [ ] Inspect close-up, front/side in-room shots and 4-resolution room entries. Preserve original/previous Agent model hashes and save final Agent evidence.
- [ ] Run Agent asset tests and browser captures at +6% first; expected scale, silhouette identity, nine faces, five doors and floor contact pass. If clearance fails, revise within the +8% ceiling and record the final factor.

## Task 10: Support bot activity inside existing Rooms

**Files:** Modify `src/support/SupportBotModel.tsx`, `src/support/SupportWorld.tsx`, `src/support/SupportActionProps.tsx` only to improve rendering of existing bot state/actions. Tests: existing `scripts/support-model-tests.mjs`, `scripts/support-route-tests.mjs`, `scripts/support-notice-tests.mjs` and new `scripts/room-finalization-bot-visual-qa.mjs`.

- [ ] Add visual QA cases for each existing bot routine in its relevant room/context: Git Bot observe/present, Maintenance inspect/simulated repair, Drone patrol/scan when at an in-scope access, Almofadas greet/play/rest where applicable.
- [ ] Render each action as purposeful body/tool/head/rotor/paw/prop motion and expression. Do not add new timer, behavior controller, action, notification, routine or external I/O.
- [ ] Cross-check every frame against the current Core/support snapshot and assert no new Core events are generated by a render frame.
- [ ] Exercise BLOCKED, WAITING, ALERT and emergency pause; assert the bot stops the appropriate ongoing visual action and presents the existing state. Exercise reduced motion and ensure timers do not catch up with a jump.
- [ ] Compare new role-specific frames with the approved auxiliary bot reference and save close-up plus in-room captures. Keep historical model hashes intact.
- [ ] Run `node scripts/room-finalization-bot-visual-qa.mjs --rooms room-0,room-1,room-2,room-3,room-4 --out review/room-finalization/agents`; expected output maps only existing routine states to action frames and reports unchanged Core/support snapshots.

## Task 11: Dynamic room displays and environmental microanimation

**Files:** Modify focused display/material logic in `src/world/OperationalRoomArt.tsx`, `src/world/RuntimeArt.tsx`, and if necessary the new `LabRoomArt.tsx` / `AtelierRoomArt.tsx`. Test in `scripts/room-finalization-visual-qa.mjs`.

- [ ] Add failing assertions that screen state maps only from the existing read-only room projection and that no operational metrics/payload are fabricated.
- [ ] Animate existing screen visualization, functional LEDs and one or two already-established environmental elements per room with deterministic bounded presentation; tie relevant state color/content to existing Presence/room state only.
- [ ] Throttle canvas texture updates and avoid new materials per frame; share shader/material instances and dispose resources on unmount.
- [ ] Ensure all environmental and monitor movement respects reduced motion and the existing emergency-pause contract; test idle, active, blocked and paused captures.
- [ ] Save screenshots at each relevant state and rerun browser-error/network-capture assertions; expect zero external requests.

## Task 12: Performance optimization and final measurements

**Files:** Create/update `scripts/room-finalization-performance.mjs`, `docs/PERFORMANCE_ROOM_FINALIZATION.md`, `review/room-finalization/performance/`.

- [ ] First rerun a sequential full baseline/final matrix on the same adapter as Task 1: each Room at 1440×900 for HIGH/BALANCED/PERFORMANCE and at 2560×1440 for HIGH/BALANCED; warm 20 frames and measure 300. Close each browser between samples.
- [ ] Record mean FPS/p95, GL draw calls/triangles (including separately labeled shadow/reflection passes), `renderer.info`, unique loaded materials/textures, estimated geometry/texture MiB and JS heap. Mark device/backend and measurement omissions; do not label estimates VRAM.
- [ ] Run one-at-a-time ablations for each observed transparency, shadows/AO, environment, vegetation, bloom/shaders and reflection group in HIGH 1440×900 for Command and the most glass-heavy other room. Repeat full baseline once to expose drift.
- [ ] If p95, GL submissions or heap regress relative to baseline, profile the responsible room, share materials/geometries, instance repeated pieces, reduce unnecessary transparent/casting objects and recapture. Do not auto-downgrade graphics or delete visible function-bearing props.
- [ ] Run the performance report generator and verify every table row resolves to raw JSON data and every before/after pair uses the same adapter, viewport and profile.
- [ ] Execute the sequential performance CLI with the matrix above and output `review/room-finalization/performance/final/`; do not reuse baseline output. Persist raw frame samples per Room/profile/viewport before generating summaries.

## Task 13: Final browser QA, protected-file audit, reports and comparison

**Files:** Create/update `scripts/room-finalization-visual-qa.mjs`, `scripts/room-finalization-report.mjs`, `docs/ROOM_FINALIZATION.md`, `docs/QA_ROOM_FINALIZATION.md`, `review/room-finalization/comparison.html`.

- [ ] Test Panorama → Focus → Enter Room → Back for each of five IDs; test in-room Agent select, orbit, wheel zoom, drag, resize and return while another existing Room activity continues.
- [ ] Visit each room at 2560×1440, 1920×1080, 1440×900 and 1000×800; assert no page overflow, missing hero prop, clipped Agent, obscured doorway or stuck pointer state.
- [ ] Test every existing Presence face, blocked pose, bot role routine, display update, pause/reduced-motion freeze and restoration; fail on console/page errors or any external request.
- [ ] Run the focused commands attached to each Room, Agent and bot task; keep this full-suite gate for the final task after all individual results are saved.
- [ ] Run the Block 01–03 regression in an additive output folder so no prior evidence is overwritten: `$env:ARCADIA_REGRESSION_OUT='review/room-finalization/regression'; node scripts/foundation-regression.mjs`. Record adapted selectors, source hashes, requests and browser errors in the QA report.
- [ ] Recompare the approved 193-file inventory against the task-start protected hashes and current frozen-file list. The 18 paths recorded as `changedHistoricalHashes` in `before/protected-hashes.json` predate this pass and must be preserved. Expect no further diff in Core, controller, contract, fixture, historic GLB/BLEND/texture/evidence. Any unexpected hash change stops acceptance and is investigated; never revert task-start or prior approved work automatically.
- [ ] Generate `review/room-finalization/comparison.html` with five-room before/iteration/final pairs, each overview/detail/Agent set, support bot activity frames, and links to the three reports.
- [ ] Verify all gallery URLs remain inside `review/room-finalization/`, all five final sets exist, and reports distinguish technical verification from user visual approval.
- [ ] Execute final gates in order: `npm run build`; `npm run lint`; `npm run test:rooms`; `npm run test:nucleus`; `node scripts/room-finalization-assets-qa.mjs --room all --baseline review/room-finalization/before/room-bounds.json --manifest public/assets/arcadia/manifest.json`; `node scripts/room-finalization-visual-qa.mjs --room all --base-url http://127.0.0.1:1420 --out review/room-finalization/final`; the full performance matrix; then additive Block 01–03 regression. Record command, exit code and test/capture count in `docs/QA_ROOM_FINALIZATION.md`.
- [ ] Run `node scripts/room-finalization-composition-qa.mjs --room all --screenshots review/room-finalization/final --benchmark review/room-finalization/final/room-0/overview.png --out review/room-finalization/composition.json`; verify all five identities without labels and all density scores exist. The report generator blocks acceptance if evidence is missing or Academy/Workshop fails the equal-viewport Command comparison.

## Completion gates

1. A Room advances only after its source/GLB validation, integrated screenshot review, camera/clearance test and per-room performance record are present.
2. The next room starts only after the current room's evidence and regression pass are saved; no shared asset iteration may replace historical evidence.
3. The pass ends with the final reports and comparison presented for user review. Do not begin outer world, Plaza/Nucleus, Agent Bay or general movement/physics after this plan.

