import {useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {useArcadia} from '../../core/store';
import type {SupportBot} from '../../support/contracts';
import {SupportBotModel} from '../../support/SupportBotModel';
import {useQuietMotion} from '../HabitatLife';
import {AgentContact} from '../RuntimeArt';

/** Life inside the Ateliê dos Autômatos while one character is shown on the dais: the Core's other Support Bots
 * go about the workshop (the Reino world is hidden on this page, so each appears once). Same presence, action and
 * gates as everywhere else; movement is presentation only and stops for emergencies, reduced motion and
 * offline/blocked states. Positions follow build_campus_reino_studio.py (three.js = Blender (x, z, -y)). */

type P = [number, number, number];
type Beat = {at: P; face: number; dwell: number};

const ROUTES: Record<string, Beat[]> = {
  // workbench (Blender angle .55, inset 1.6) -> the hearth -> the robot-parts board
  MAINTENANCE: [{at: [5.2, 0, -3.18], face: 2.03, dwell: 9}, {at: [1.5, 0, -6.2], face: -2.42, dwell: 6}, {at: [6.69, 0, 2.67], face: 1.19, dwell: 7}],
  // rune workstation <-> the lectern
  GIT: [{at: [5.96, 0, .72], face: 1.45, dwell: 10}, {at: [-1.99, 0, -5.98], face: -2.82, dwell: 8}],
  // dozing by the fire, then a stretch on the other side of it
  MASCOT: [{at: [1.7, 0, -6.4], face: -2.29, dwell: 16}, {at: [-1.6, 0, -6.3], face: 2.36, dwell: 12}],
};

function loop(beats: Beat[], t: number, speed: number) {
  const legs = beats.map((b, i) => ({a: b, b: beats[(i + 1) % beats.length], len: Math.hypot(beats[(i + 1) % beats.length].at[0] - b.at[0], beats[(i + 1) % beats.length].at[2] - b.at[2])}));
  const period = legs.reduce((s, l) => s + l.a.dwell + l.len / speed, 0);
  let u = ((t % period) + period) % period;
  for (const l of legs) {
    if (u < l.a.dwell) return {at: l.a.at, yaw: l.a.face, moving: false};
    u -= l.a.dwell; const w = l.len / speed;
    if (u < w) {const k = u / w, e = k * k * (3 - 2 * k); return {at: [l.a.at[0] + (l.b.at[0] - l.a.at[0]) * e, 0, l.a.at[2] + (l.b.at[2] - l.a.at[2]) * e] as P, yaw: Math.atan2(l.b.at[0] - l.a.at[0], l.b.at[2] - l.a.at[2]), moving: true};}
    u -= w;
  }
  return {at: beats[0].at, yaw: beats[0].face, moving: false};
}

function StudioBot({bot}: {bot: SupportBot}) {
  const {command} = useArcadia(), quiet = useQuietMotion();
  const node = useRef<Group>(null), t = useRef(0);
  const paused = quiet || command.emergency !== 'CLEAR' || !!bot.interrupted || ['OFFLINE', 'BLOCKED', 'WAITING', 'ALERT', 'EXHAUSTED'].includes(bot.presence);
  const offset = useMemo(() => ({MAINTENANCE: 0, GIT: 7, MASCOT: 3, DRONE: 0}[bot.kind] ?? 0), [bot.kind]);
  useFrame((_, delta) => {
    const n = node.current; if (!n) return;
    const dt = Math.min(delta, .1); if (!paused) t.current += dt;
    const time = t.current + offset;
    let at: P, yaw: number, moving: boolean;
    if (bot.kind === 'DRONE') {
      // slow orbit under the beams, dipping towards the shelves now and then
      const a = time * .16; at = [Math.cos(a) * 5.2, 2.7 + Math.sin(time * .5) * .35 + Math.max(0, Math.sin(a * 2)) * -.6, -Math.sin(a) * 5.2]; yaw = Math.atan2(-Math.sin(a), -Math.cos(a)); moving = true;
    } else ({at, yaw, moving} = loop(ROUTES[bot.kind] ?? ROUTES.GIT, time, .55));
    const k = 1 - Math.exp(-dt * 5);
    n.position.x += (at[0] - n.position.x) * k; n.position.y += (at[1] - n.position.y) * k; n.position.z += (at[2] - n.position.z) * k;
    n.rotation.y += Math.atan2(Math.sin(yaw - n.rotation.y), Math.cos(yaw - n.rotation.y)) * (1 - Math.exp(-dt * 3));
    Object.assign(n.userData, {presence: bot.presence, action: bot.action, paused, motionSpeed: moving && !paused ? .55 : 0, routePhase: moving ? 'MOVE' : 'IDLE'});
  });
  const start = bot.kind === 'DRONE' ? [5.2, 2.7, 0] : (ROUTES[bot.kind] ?? ROUTES.GIT)[0].at;
  return <group ref={node} position={start as P} name={`AtelierSupport-${bot.id}`} userData={{visualOnly: true, supportCharacter: true, supportId: bot.id, kind: bot.kind}}>
    <group scale={bot.kind === 'DRONE' ? 3.3 : bot.kind === 'MAINTENANCE' ? 3.1 : 3.25}>
      <SupportBotModel supportId={bot.id} kind={bot.kind} presence={bot.presence} action={bot.kind === 'MASCOT' ? 'REST' : bot.action} paused={paused} lifeKey={`atelier:${bot.id}`}/>
      {bot.kind !== 'DRONE' && <AgentContact ground={.001}/>}
    </group>
  </group>;
}

export function ReinoStudioLife({shownId}: {shownId?: string}) {
  const {core} = useArcadia();
  return <group name="AtelierLife">{core.supportBots?.filter(b => b.id !== shownId).map(b => <StudioBot key={b.id} bot={b}/>)}</group>;
}
