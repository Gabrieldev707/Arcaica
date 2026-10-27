import {useMemo, useRef, useEffect, useState} from 'react';
import type {ReactNode} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import {CatmullRomCurve3, Vector3} from 'three';
import type {Group, Object3D} from 'three';
import {actions, useArcadia} from '../../core/store';
import type {Agent} from '../../core/types';
import type {SupportBot} from '../../support/contracts';
import {SupportBotModel} from '../../support/SupportBotModel';
import {useQuietMotion} from '../HabitatLife';
import {AgentContact} from '../RuntimeArt';
import {useCharacterLife} from '../characterLife/useCharacterLife';
import {advanceLife, lifeDelta} from '../characterLife/clock';
import {supportGate} from '../characterLife/bindings';
import {reinoSlots} from './reinoLayout';
import {markWorldHit} from '../worldHit';
import {projectOfRoom} from '../../core/projectRooms';
import {GIT_REPORT_MS, ReinoGitReport, reportFresh, useGithubReport} from './ReinoGitReport';
import {buildReinoNav, clearReinoNav, navAirHeight, navFree,navRevision, navSnap, reinoLayoutRevision,reinoNavReady} from './reinoNav';
import {Walker} from './Walker';
import {campusWalkers,useWalker} from './useWalker';
export {Walker} from './Walker';

/** Campus projection of the Core's actors, mirroring how the Nave shows them (SupportWorld / HabitatCirculation /
 * RoomAgentRoutine): the same Support Bots and Agents with their Core presence, action, location and life gestures.
 * Everyone on foot walks on the Reino's walkable map (reinoNav): around walls, trunks, fences and parapets,
 * preferring the roads, accelerating, braking and turning before they set off. The drone flies its own patrol
 * above the roofs. Visual only: the Core stays the source of truth. */

type P = [number, number, number];

/** Bridge deck height on the castle road (mirrors deck_z in build_campus_reino_land.py). */
export function deck(x: number, z: number) {
  if (Math.abs(x) > 1.3 || Math.abs(z + 14.5) > 5) return 0;
  return Math.max(.06, 1.05 * Math.cos(Math.min(1, Math.abs(z + 14.5) / 5) * Math.PI / 2) ** 1.2);
}
/** Castle hill (mirrors hill_h in campus_reino_kit.py, without the small noise). */
function hill(x: number, z: number) {
  const d = Math.hypot(x, z + 36); if (d >= 13.5) return 0;
  let t = 1 - Math.max(0, d - 5.8) / 7.7; t = t * t * (3 - 2 * t); return 3.4 * t;
}
export const reinoGround = (x: number, z: number) => Math.max(deck(x, z), hill(x, z));

/** Mirrors frame() in campus_reino_kit.py: a point in a room's yard frame -> three.js world. */
function yardPoint(template: string, lx: number, ly: number): P {
  const [sx, , sz] = reinoSlots[template]; const bx = sx, by = -sz;
  const l = Math.hypot(bx, by), t = Math.atan2(by / l, bx / l) - Math.PI / 2;
  return [bx + lx * Math.cos(t) - ly * Math.sin(t), 0, -(by + lx * Math.sin(t) + ly * Math.cos(t))];
}
/** A yard point that is guaranteed walkable once the map exists. */
export function walkable(p: P): P {const [x, z] = navSnap(p[0], p[2]); return [x, 0, z];}

/** Where a Core location lives in the Reino. Rooms map by template to their yard; the plaza and dome to the market. */
function reinoAnchor(bot: SupportBot, templateOf: (roomId?: string) => string | undefined): P {
  const l = bot.location;
  if (l.kind === 'ROOM') {
    const template = templateOf(l.roomId);
    if (template && reinoSlots[template]) return bot.kind === 'MAINTENANCE' ? yardPoint(template, -.8, .6) : yardPoint(template, 1.3, .9);
  }
  if (bot.kind === 'MASCOT') return [2.2, 0, 5.4];
  return [0, 9, 8];
}

// ------------------------------------------------------------------ walking

/** Builds the walkable map once every Reino scenery root has mounted. */
const SCENERY = /^(ReinoLand|ReinoMarket|Reino_(castle|tower|forge|arena|guild))$/;
function useReinoNavBuilder() {
  const scene = useThree(s => s.scene); const wait = useRef(0);
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;queueMicrotask(()=>{if(!mounted.current){clearReinoNav();campusWalkers.clear()}})}},[scene]);
  useFrame((_, dt) => {
    if ((wait.current += dt) < 1.2) return; wait.current = 0;
    const roots: Object3D[] = []; scene.traverse(o => {if (SCENERY.test(o.name)) roots.push(o);});
    if (roots.length >= 7)buildReinoNav(roots,reinoGround,reinoLayoutRevision(roots));
    else if(reinoNavReady())clearReinoNav();
  });
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Plaza stops in front of the market stalls: the middle of each gap between two roads, on the walking ring. */
export const shopStops: P[] = (() => {
  const roads = [...Object.values(reinoSlots).map(([x, , z]) => Math.atan2(z, x)), Math.atan2(34, 0)].sort((a, b) => a - b);
  return roads.map((a, i) => {const b = i + 1 < roads.length ? roads[i + 1] : roads[0] + Math.PI * 2, m = (a + b) / 2; return [Math.cos(m) * 4.75, 0, Math.sin(m) * 4.75] as P;});
})();
const facePlaza = (p: P) => Math.atan2(-p[0], -p[2]);

// ------------------------------------------------------------------ drone

/** Reino drone patrol: a closed loop over the roofs (clear of the tree-house crown and the castle towers), dipping
 * over each yard to scan. Replaces the Nave route, which ran at ground level through the Reino scenery. */
const DRONE_ROUTE: {at: P; scan: boolean}[] = [
  {at: [0, 12.5, 9], scan: false}, {at: [11, 9.5, 2], scan: false}, {at: [15.2, 5, -2.6], scan: true}, {at: [19, 9, 4], scan: false},
  {at: [16.6, 4.6, 5.2], scan: true}, {at: [9, 10, 13], scan: false}, {at: [0, 6, 22], scan: true}, {at: [-9, 10, 13], scan: false},
  {at: [-16.6, 4.6, 5.2], scan: true}, {at: [-19, 9, 3], scan: false}, {at: [-14.8, 5, -2.6], scan: true}, {at: [-9, 10.5, -10], scan: false},
  {at: [0, 6.5, -18.5], scan: true}, {at: [9, 10.5, -10], scan: false},
];
const droneCurve = new CatmullRomCurve3(DRONE_ROUTE.map(r => new Vector3(...r.at)), true, 'centripetal', .5);
const DRONE_N = DRONE_ROUTE.length;
/** Geometry-only QA sampling of the same flight curve; no runtime or backend mutation. */
export function reinoFlightPoints(){return Array.from({length:1025},(_,i)=>droneCurve.getPoint(i/1024).toArray() as P);}

/** Walks the curve parameter (control point i sits at t = i / N) at a steady ground speed; holds 4.5 s over
 * every scan point with the scan beam on. */
function useDronePatrol() {
  const s = useRef({t: 0, hold: 0, speed: 0});
  const air=useRef<{revision?:string;height:number|null}>({height:null});
  const p = useMemo(() => new Vector3(), []), q = useMemo(() => new Vector3(), []);
  return (dt: number, live: boolean) => {
    const st = s.current;
    const revision=navRevision();if(air.current.revision!==revision){
      let height=4;for(let k=0;k<=1024;k++){droneCurve.getPoint(k/1024,p);const safe=navAirHeight([p.x,p.y,p.z],.9);if(safe===null){height=Infinity;break}height=Math.max(height,safe)}
      air.current={revision,height:Number.isFinite(height)?height:null};
    }
    if(air.current.height===null){st.speed=0;droneCurve.getPoint(st.t,p);return{position:[p.x,Math.max(12.5,p.y),p.z] as P,yaw:0,moving:false,scanning:false,speed:0,valid:false};}
    if (live) {
      if (st.hold > 0) {st.hold -= dt; st.speed = Math.max(0, st.speed - dt * 2.5);}
      else {
        st.speed = Math.min(2.4, st.speed + dt * 1.1);
        droneCurve.getPoint(st.t, p); droneCurve.getPoint((st.t + .001) % 1, q);
        const next = st.t + st.speed * dt / Math.max(.5, p.distanceTo(q) / .001);
        const crossed = Math.floor(next * DRONE_N) !== Math.floor(st.t * DRONE_N), k = Math.floor(next * DRONE_N) % DRONE_N;
        st.t = next % 1;
        if (crossed && DRONE_ROUTE[k].scan) {st.t = k / DRONE_N; st.hold = 4.5;}
      }
    }
    droneCurve.getPoint(st.t, p); droneCurve.getPoint((st.t + .003) % 1, q);
    p.y=Math.max(p.y,air.current.height);q.y=Math.max(q.y,air.current.height);
    return {position: [p.x, p.y, p.z] as P, yaw: Math.atan2(q.x - p.x, q.z - p.z), moving: st.speed > .05, scanning: st.hold > 0, speed: st.speed,valid:true};
  };
}

// ------------------------------------------------------------------ support bots

function ReinoSupportBot({bot}: {bot: SupportBot}) {
  const {command, navigation, core} = useArcadia(), quiet = useQuietMotion();
  const templateOf = (roomId?: string) => core.rooms.find(r => r.id === roomId)?.template;
  const anchor = reinoAnchor(bot, templateOf);
  const node = useRef<Group>(null);
  const walker = useWalker(bot.id, .3);   // true body radius: the ring round the tree-house (benches / stalls) is the only link to the castle side
  const brain = useRef({key: '', k: 0, wait: 0, stop: 6, face: undefined as number | undefined, phase: 'IDLE', lot: '', retry: 0, lastX: 1e9, lastZ: 1e9, side: 1});
  const drone = useDronePatrol();
  // Service rounds visit the lots that host a project (rooms with a projectId), in a stable order.
  // Real GitHub sync (support/githubBridge): while a report is fresh the Git Bot stays at that project's lot presenting it.
  const report = useGithubReport();
  const presenting = bot.kind === 'GIT' && reportFresh(report) && !!report && report.roomId === bot.location.roomId;
  const [, expire] = useState(0);
  useEffect(() => {if (!presenting || !report) return; const left = report.status === 'SYNCING' ? 5000 : GIT_REPORT_MS - (Date.now() - report.at); const t = setTimeout(() => expire(x => x + 1), Math.max(500, left + 50)); return () => clearTimeout(t);}, [presenting, report]);
  const projectLots = core.rooms.filter(r => projectOfRoom(core, r) && !r.archived && reinoSlots[r.template]).map(r => r.template).filter((t, i, all) => all.indexOf(t) === i);
  const gate = supportGate(bot.presence, command.emergency !== 'CLEAR', quiet, navigation.page !== 'agents', !!bot.interrupted);
  const life = useCharacterLife({key: bot.id, family: bot.kind, gate});
  const paused = command.emergency !== 'CLEAR' || !!bot.interrupted || ['OFFLINE', 'BLOCKED', 'WAITING', 'ALERT', 'EXHAUSTED'].includes(bot.presence);
  const key = anchor.map(v => v.toFixed(2)).join(',');
  useFrame((_, delta) => {
    const n = node.current; if (!n) return;
    const dt = Math.min(delta, .1), live = lifeDelta(delta, gate) > 0 && !paused;
    if (lifeDelta(delta, gate) > 0) advanceLife(life.current, delta, gate);
    if (bot.kind === 'DRONE') {
      const pose = drone(dt, live);
      n.visible=pose.valid;
      if (!n.userData.placed) {n.position.set(...pose.position); n.userData.placed = true;}
      const k = 1 - Math.exp(-dt * 6); n.position.x += (pose.position[0] - n.position.x) * k; n.position.y += (pose.position[1] - n.position.y) * k; n.position.z += (pose.position[2] - n.position.z) * k;
      n.rotation.y += wrap(pose.yaw - n.rotation.y) * (1 - Math.exp(-dt * 2.5));
      Object.assign(n.userData, {presence: bot.presence, action: bot.action, paused: paused || quiet, motionSpeed: pose.speed, routePhase: pose.scanning ? 'OBSERVE' : pose.moving ? 'MOVE' : 'IDLE', thrustPower: pose.moving ? .9 : .6});
      return;
    }
    const b = brain.current, template = templateOf(bot.location.roomId);
    if (!walker.placed) {walker.place(anchor,facePlaza(anchor));b.key=key;}
    if (walker.placed&&key !== b.key) {b.key = key; walker.go(walkable(anchor)); b.wait = 0;}       // Core moved it: walk there
    // Facing a building: from where it stands towards a point deep in that lot (the building sits behind the yard).
    const faceLot = (t: string) => {const [x, , z] = yardPoint(t, 0, 4); return Math.atan2(x - walker.pos.x, z - walker.pos.z);};
    if (presenting) {
      b.wait = 0; b.face = undefined; b.phase = 'OBSERVE';
      // A sidestep to let someone pass replaces the walk; resume the trip to the project's lot afterwards.
      if (live && walker.placed && walker.arrived && reinoNavReady() && Math.hypot(walker.pos.x - anchor[0], walker.pos.z - anchor[2]) > 1.2 && (b.retry -= dt) < 0) {
        // No progress since the last try (someone stands in the way): detour round them via a point to one side.
        const stuck = Math.hypot(walker.pos.x - b.lastX, walker.pos.z - b.lastZ) < .5;
        b.lastX = walker.pos.x; b.lastZ = walker.pos.z; b.retry = 1.5;
        if (stuck) {
          const dx = anchor[0] - walker.pos.x, dz = anchor[2] - walker.pos.z, l = Math.hypot(dx, dz) || 1; b.side = -b.side || 1;
          walker.go(walkable([walker.pos.x + dx / l * 1.2 + dz / l * 1.6 * b.side, 0, walker.pos.z + dz / l * 1.2 - dx / l * 1.6 * b.side]));
        } else walker.go(walkable(anchor));
      }
    }
    else if (live && walker.placed && walker.arrived && reinoNavReady() && (b.wait += dt) > b.stop) {
      b.wait = 0; b.k++;
      if (bot.kind === 'GIT' && template) {
        // Repository round: home yard, then each project lot in turn (stops at the yard edge, faces the building,
        // analyses), back home between visits. The Core action/presence still drive its gestures and LEDs.
        const lots = projectLots.filter(t => t !== template), visit = b.k % 2 === 1 && lots.length > 0;
        const lot = visit ? lots[Math.floor((b.k - 1) / 2) % lots.length] : template;
        walker.go(walkable(visit ? yardPoint(lot, 1.7, -.7) : yardPoint(template, ...([[1.3, .9], [2.1, -1.1], [-1.5, -.5]] as [number, number][])[Math.floor(b.k / 2) % 3])));
        b.face = faceLot(lot); b.stop = visit ? 8 : 5; b.phase = visit ? 'OBSERVE' : 'IDLE';
      } else if (bot.kind === 'MAINTENANCE' && template) {
        // Inspection round: two beats at the forge (anvil, quench trough), then the door of the next building.
        const others = [...projectLots, ...Object.keys(reinoSlots)].filter((t, i, all) => t !== template && all.indexOf(t) === i);
        const step = b.k % 3;
        if (step === 2 && others.length) {
          const lot = others[Math.floor(b.k / 3) % others.length];
          walker.go(walkable(yardPoint(lot, -.9, 2.0))); b.face = undefined; b.stop = 9; b.phase = 'INSPECT';
          b.lot = lot;
        } else {
          walker.go(walkable(yardPoint(template, ...([[-.75, 1.25], [1.15, 1.6]] as [number, number][])[step])));
          b.stop = 7; b.phase = 'INSPECT'; b.lot = template;
        }
      } else if (bot.kind === 'MASCOT') {
        // Almofadas keeps the ecosystem company: every other stop it trots up a road to greet a lot that hosts a project.
        const lots = projectLots.length ? projectLots : Object.keys(reinoSlots);
        if (b.k % 2 === 1) {const lot = lots[Math.floor(b.k / 2) % lots.length]; walker.go(walkable(yardPoint(lot, 0, -1.6))); b.stop = 6;}
        else {const a = b.k * 2.1; walker.go(walkable([anchor[0] + Math.cos(a) * 1.4, 0, anchor[2] + Math.sin(a) * .9])); b.stop = 4;}
      }
    }
    let idleYaw: number | undefined = b.face ?? facePlaza(anchor);
    if (bot.kind === 'MAINTENANCE' && walker.arrived) idleYaw = faceLot(b.lot || template || 'WORKSHOP');
    walker.step(dt, live, idleYaw);
    n.visible=walker.placed&&navFree(walker.pos.x,walker.pos.z,walker.radius);
    n.position.set(walker.pos.x, reinoGround(walker.pos.x, walker.pos.z) + (bot.kind === 'MASCOT' ? -.002 : .0045), walker.pos.z);
    n.rotation.y = walker.yaw;
    Object.assign(n.userData, {presence: bot.presence, action: bot.action, paused: paused || quiet, motionSpeed: walker.speed, routePhase: walker.speed > .05 ? 'MOVE' : b.phase, navStatus: walker.status, navGoal: b.lot || b.k, coreRoom: bot.location.roomId});
  });
  return <group ref={node} name={`ReinoSupport-${bot.id}`} userData={{visualOnly: true, supportCharacter: true, supportId: bot.id, kind: bot.kind}}
    onClick={e => {e.stopPropagation(); if (e.delta <= 2) {markWorldHit(); actions.navigate('agents', bot.id);}}}>
    <group scale={bot.kind === 'DRONE' ? 3.3 : bot.kind === 'MAINTENANCE' ? 3.1 : 3.25}>
      <SupportBotModel supportId={bot.id} kind={bot.kind} presence={bot.presence} action={bot.action} paused={paused || quiet} life={life} lifeKey={bot.id} gate={gate}/>
      {bot.kind !== 'DRONE' && <AgentContact ground={.001}/>}
    </group>
    {presenting && report && <ReinoGitReport report={report}/>}
  </group>;
}

/** All of the Core's Support Bots, placed in the Reino (also owns building the walkable map). */
export function ReinoSupportWorld() {
  const {core} = useArcadia();
  useReinoNavBuilder();
  return <group name="ReinoSupportPopulation" userData={{source: 'Core', simulation: true}}>
    {core.supportBots?.map(bot => <ReinoSupportBot key={bot.id} bot={bot}/>)}
  </group>;
}

// ------------------------------------------------------------------ agents

const MOBILE = (presence: Agent['presence']) => !['OFFLINE', 'WAITING', 'BLOCKED', 'ALERT', 'EXHAUSTED'].includes(presence);

function routineData(n: Group, w: Walker, live: boolean, agent: Agent, station: string | undefined) {
  Object.assign(n.userData,{movementState:w.status,movementRadius:w.radius,movementValid:navFree(w.pos.x,w.pos.z,w.radius)});
  Object.assign(n.userData, {motionSpeed: live ? w.speed : 0, motionAcceleration: live ? Math.max(-.05, Math.min(.05, w.accel * .05)) : 0,
    visualAction: w.speed > .05 ? 'MOVE' : station === 'market' ? 'ANALYZE_PANEL' : 'WAIT', station: w.speed > .05 ? undefined : station,
    presence: agent.presence, thrustMode: !live || w.speed < .05 ? 'IDLE' : w.accel > .1 ? 'ACCELERATE' : w.accel < -.1 ? 'STOP' : 'MOVE', coreRoomId: agent.roomId});
}

/** Campus equivalent of RoomAgentRoutine: the room has no interior here, so its Agents work the yard: they walk
 * between yard stations and pause at each; WORKING agents keep to two work spots. Free Agents (idle / thinking /
 * success, no mission) now and then run an errand to a market stall and back. Same gates as the Nave routine:
 * frozen when not mobile, in an emergency or with reduced motion. Visual only. */
export function ReinoYardAgent({agent, index, template, children}: {agent: Agent; index: number; template: string; children: ReactNode}) {
  const {command} = useArcadia(), quiet = useQuietMotion();
  const node = useRef<Group>(null);
  const origin = useMemo(() => new Vector3(...reinoSlots[template]), [template]);
  const stations = useMemo(() => ([[-1.5, .5], [1.4, 1.1], [.3, -1.6], [-.5, 1.7], [1.7, -.6], [-1.8, -1.0]] as [number, number][])
    .map(([x, y]) => yardPoint(template, x * (1 - index * .1) + index * .3, y)), [template, index]);
  const walker = useWalker(agent.actorKey || agent.id, .45,'yard');
  const brain = useRef({k: index, wait: 1.5 + index * 2.2, errands: 0, station: 'yard' as string, face: undefined as number | undefined, presence: agent.presence as string, delivery: 0});
  // Delivery stop: where this room's road meets the plaza, facing the Árvore do Núcleo (where work is handed in).
  const delivery = useMemo(() => {const l = Math.hypot(origin.x, origin.z) || 1; return [origin.x / l * 8.6 + (index % 2 ? 1 : -1) * origin.z / l * .7, 0, origin.z / l * 8.6 - (index % 2 ? 1 : -1) * origin.x / l * .7] as P;}, [origin, index]);
  useFrame((_, delta) => {
    const n = node.current; if (!n) return;
    const dt = Math.min(delta, .1), live = !quiet && command.emergency === 'CLEAR' && MOBILE(agent.presence);
    const b = brain.current;
    if (!walker.placed) {const s=stations[index%stations.length];walker.place(s,facePlaza(s));}
    // Work finished (Core presence turned SUCCESS): carry it down the road to the Núcleo, hand it in, come back.
    // The agent still lives in its project's room; this trip is the visible trace of the result.
    if (agent.presence !== b.presence) {
      if (agent.presence === 'SUCCESS' && live && walker.placed && reinoNavReady() && walker.go(walkable(delivery)) === 'MOVING') {b.station = 'delivery'; b.face = facePlaza(delivery); b.wait = 6; b.delivery = 1;}
      b.presence = agent.presence;
    }
    const atNucleus = b.station === 'delivery' || b.station === 'nucleus';
    if (atNucleus && walker.arrived && b.wait > 0) b.wait -= dt;       // handing a result in / reading the board
    else if (atNucleus && walker.arrived) {const s = stations[b.k % stations.length]; walker.go(walkable(s)); b.station = 'returning'; b.face = undefined; b.wait = 2;}
    else if (live && walker.placed && walker.arrived && reinoNavReady() && (b.wait -= dt) < 0) {
      const away = Math.hypot(walker.pos.x - origin.x, walker.pos.z - origin.z) > 5;
      b.k++;
      const working = agent.presence === 'WORKING';
      if (away) {const s = stations[b.k % stations.length]; walker.go(walkable(s)); b.station = 'yard'; b.face = undefined; b.wait = 3;}
      else if (!agent.currentMissionId && ((agent.presence === 'IDLE' && b.k % 2 === 1) || (agent.presence === 'THINKING' && b.k % 3 === 2))) {
        // Idle: walk down to the Núcleo to look for work; thinking: go and consult it. Then back home (still lives in its room).
        walker.go(walkable(delivery)); b.station = 'nucleus'; b.face = facePlaza(delivery); b.wait = 7;
      }
      else {   // agents live where their project lives: they work their own room's yard and never leave it
        const s = stations[(working ? (b.k % 2) * 3 : b.k) % stations.length];
        walker.go(walkable(s)); b.station = 'yard'; b.face = undefined; b.wait = working ? 6 + (b.k % 3) * 2 : 2.5 + (b.k % 4);
      }
    }
    walker.step(dt, live, b.face ?? facePlaza([walker.pos.x, 0, walker.pos.z]) * .7 + facePlaza([origin.x, 0, origin.z]) * .3);
    n.visible=walker.placed&&navFree(walker.pos.x,walker.pos.z,walker.radius);
    // Parent group sits at the room position: world -> room-local.
    n.position.set(walker.pos.x - origin.x, reinoGround(walker.pos.x, walker.pos.z), walker.pos.z - origin.z);
    n.rotation.y = walker.yaw;
    routineData(n, walker, live, agent, b.station);
  });
  return <group ref={node} name={`ReinoYard-${agent.id}`} userData={{agentId: agent.id, visualRoutine: true, visualOnly: true, template}}>{children}</group>;
}

/** The Nave's circulating Agent (circulationIds) tours the Reino yards when free, under the same conditions as
 * HabitatCirculatingAgent: idle/thinking/success, no mission, no emergency. Otherwise it waits where it is. */
export function ReinoCirculatingAgent({agent, home, index=0, children}: {agent: Agent; home: P; index?:number;children: ReactNode}) {
  const {command} = useArcadia(), quiet = useQuietMotion();
  const tour = useMemo(() => {const t = Object.keys(reinoSlots); return [...[4, 1, 0, 3, 2].map(k => yardPoint(t[k], .6, -1.4)), ...shopStops.slice(0, 2), home];}, [home]);
  const node = useRef<Group>(null), walker = useWalker(agent.actorKey || agent.id, .45,'tour'), brain = useRef({k: index, wait: 1+index*.7});
  useFrame((_, delta) => {
    const n = node.current; if (!n) return;
    const dt = Math.min(delta, .1), b = brain.current;
    const live = !quiet && command.emergency === 'CLEAR' && ['IDLE', 'THINKING', 'SUCCESS'].includes(agent.presence) && !agent.currentMissionId;
    if (!walker.placed) {const angle=index*2.399963;walker.place([home[0]+Math.cos(angle)*1.7,0,home[2]+Math.sin(angle)*1.7]);}
    if (live && walker.placed && walker.arrived && reinoNavReady() && (b.wait -= dt) < 0) {walker.go(walkable(tour[b.k++ % tour.length])); b.wait = 3.5;}
    walker.step(dt, live, facePlaza([walker.pos.x, 0, walker.pos.z]));
    n.visible=walker.placed&&navFree(walker.pos.x,walker.pos.z,walker.radius);
    n.position.set(walker.pos.x, reinoGround(walker.pos.x, walker.pos.z), walker.pos.z);
    n.rotation.y = walker.yaw;
    routineData(n, walker, live, agent, 'tour');
  });
  return <group ref={node} name={`ReinoCirculating-${agent.id}`} userData={{agentId: agent.id, visualRoutine: true, visualOnly: true}}>{children}</group>;
}

/** For QA: is a world point walkable on the Reino map. */
export const reinoWalkable = navFree;
