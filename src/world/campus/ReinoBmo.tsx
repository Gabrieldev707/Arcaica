import {useEffect, useMemo, useRef, useSyncExternalStore} from 'react';
import {useFrame} from '@react-three/fiber';
import {RoundedBox} from '@react-three/drei';
import {CanvasTexture, SRGBColorSpace} from 'three';
import type {Group, Mesh} from 'three';
import {useArcadia} from '../../core/store';
import {useQuietMotion} from '../HabitatLife';
import {AgentContact} from '../RuntimeArt';
import {markWorldHit} from '../worldHit';
import {companionMood, onCompanionMood, openCompanion} from '../../usability/companionSignal';
import {navFree,reinoNavReady} from './reinoNav';
import {reinoGround, shopStops, walkable} from './ReinoActors';
import {useWalker} from './useWalker';

/** BMO: a homage to the little console-robot of the tree fort, living at the Árvore do Núcleo. It is the
 * Companion's body in the Reino: clicking it opens the Companion panel, and its screen wears the system's mood:
 *  - Companion open → listening / thinking / confused, following the panel;
 *  - emergency → alarm face, stands still;  an agent blocked or alerting → worried;
 *  - an agent just succeeded → happy and a little dance;  night → sleeps at home;
 *  - otherwise → blinks, looks around, plays a tiny game on its own screen, strolls round the plaza.
 * The bottom strip of the screen shows the active goal's progress. Visual only, reads Core, writes nothing. */

type Face = 'IDLE' | 'BLINK' | 'HAPPY' | 'SLEEP' | 'ALERT' | 'WORRY' | 'LISTEN' | 'THINK' | 'CONFUSED' | 'GAME';
const HOME: [number, number, number] = [1.0, 0, 3.25];          // by the bench in front of the tree-house door

function useCompanionMood() {return useSyncExternalStore(onCompanionMood, companionMood);}

function drawFace(g: CanvasRenderingContext2D, face: Face, t: number, progress: number) {
  const W = 160, H = 120;
  g.fillStyle = face === 'ALERT' ? '#ffd0c8' : '#c6f3cf'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,.05)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);   // scanlines
  g.strokeStyle = '#1d2b25'; g.fillStyle = '#1d2b25'; g.lineWidth = 5; g.lineCap = 'round';
  const eye = (x: number, kind: string) => {
    g.beginPath();
    if (kind === 'dot') {g.arc(x, 48, 6, 0, Math.PI * 2); g.fill();}
    else if (kind === 'line') {g.moveTo(x - 8, 50); g.lineTo(x + 8, 50); g.stroke();}
    else if (kind === 'happy') {g.arc(x, 52, 8, Math.PI * 1.1, Math.PI * 1.9); g.stroke();}
    else if (kind === 'wide') {g.arc(x, 48, 9, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x, 48, 3, 0, Math.PI * 2); g.fill();}
    else if (kind === 'up') {g.arc(x + 2, 42, 6, 0, Math.PI * 2); g.fill();}
    else if (kind === 'worry') {g.arc(x, 50, 6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x - 10, 36 + (x < 80 ? 4 : 0)); g.lineTo(x + 10, 36 + (x < 80 ? 0 : 4)); g.stroke();}
  };
  const mouth = (kind: string) => {
    g.beginPath();
    if (kind === 'smile') {g.arc(80, 66, 14, Math.PI * .15, Math.PI * .85); g.stroke();}
    else if (kind === 'open') {g.arc(80, 70, 13, 0, Math.PI); g.fill();}
    else if (kind === 'o') {g.arc(80, 76, 7, 0, Math.PI * 2); g.stroke();}
    else if (kind === 'flat') {g.moveTo(70, 76); g.lineTo(90, 76); g.stroke();}
    else if (kind === 'wavy') {g.moveTo(66, 76); for (let i = 0; i <= 28; i += 4) g.lineTo(66 + i, 76 + (i % 8 ? 3 : -3)); g.stroke();}
    else if (kind === 'small') {g.arc(80, 74, 6, Math.PI * .1, Math.PI * .9); g.stroke();}
  };
  if (face === 'GAME') {
    // a tiny paddle game, BMO playing with itself
    const bx = 80 + Math.sin(t * 2.1) * 60, by = 50 + Math.sin(t * 3.3) * 28;
    g.fillRect(12, 50 + Math.sin(t * 3.3 - .4) * 26 - 12, 6, 24); g.fillRect(W - 18, 50 + Math.sin(t * 3.3 + .4) * 26 - 12, 6, 24);
    g.fillRect(bx - 4, by - 4, 8, 8);
    g.fillRect(79, 8, 2, 84);
  } else {
    const E = {IDLE: 'dot', BLINK: 'line', HAPPY: 'happy', SLEEP: 'line', ALERT: 'wide', WORRY: 'worry', LISTEN: 'dot', THINK: 'up', CONFUSED: 'dot', GAME: 'dot'}[face];
    eye(56, E); eye(104, face === 'CONFUSED' ? 'line' : E);
    mouth({IDLE: 'smile', BLINK: 'smile', HAPPY: 'open', SLEEP: 'flat', ALERT: 'o', WORRY: 'wavy', LISTEN: 'small', THINK: 'flat', CONFUSED: 'wavy', GAME: 'smile'}[face]);
    g.font = 'bold 16px monospace';
    if (face === 'SLEEP') {g.fillText('z', 118, 30 - (t * 6 % 10)); g.fillText('Z', 128, 20 - (t * 6 % 10));}
    if (face === 'THINK') g.fillText('.'.repeat(1 + Math.floor(t * 2.5) % 3), 112, 30);
    if (face === 'ALERT') {g.fillStyle = '#d23a2a'; g.font = 'bold 28px monospace'; g.fillText('!', 132, 34);}
    if (face === 'LISTEN') {for (let k = 0; k < 3; k++) {g.beginPath(); g.arc(128, 32, 6 + k * 6 + (t * 12 % 6), -.6, .6); g.stroke();}}
  }
  // goal progress strip
  g.fillStyle = 'rgba(29,43,37,.25)'; g.fillRect(20, 100, 120, 8);
  g.fillStyle = '#1d6b4e'; g.fillRect(20, 100, 120 * Math.max(0, Math.min(1, progress)), 8);
}

export function ReinoBmo() {
  const {command, core, worldPhase} = useArcadia(), quiet = useQuietMotion(), mood = useCompanionMood();
  const night = worldPhase === 'NIGHT';
  const root = useRef<Group>(null), body = useRef<Group>(null);
  const armL = useRef<Group>(null), armR = useRef<Group>(null), legL = useRef<Group>(null), legR = useRef<Group>(null);
  const screen = useRef<Mesh>(null);
  const canvas = useMemo(() => {const c = document.createElement('canvas'); c.width = 160; c.height = 120; return c;}, []);
  const texture = useMemo(() => {const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace; return t;}, [canvas]);
  useEffect(() => () => texture.dispose(), [texture]);
  const walker = useWalker('companion-bmo', .45);
  const brain = useRef({wait: 3, k: 0, playing: 0, dance: 0, wave: 0, lastSuccess: 0, drawAt: 0, lastFace: ''});
  const goal = core.goals?.[0] as {progress?: number} | undefined;
  const progress = typeof goal?.progress === 'number' ? (goal.progress > 1 ? goal.progress / 100 : goal.progress) : 0;
  const agents = core.agents ?? [];
  const worried = agents.some(a => a.presence === 'BLOCKED' || a.presence === 'ALERT');
  const succeeded = agents.filter(a => a.presence === 'SUCCESS').length;
  const emergency = command.emergency !== 'CLEAR';

  useFrame(({clock}, delta) => {
    const n = root.current; if (!n) return;
    const dt = Math.min(delta, .1), t = clock.elapsedTime, b = brain.current;
    const live = !quiet && !emergency;
    if (!walker.placed)walker.place(HOME);
    // a fresh success somewhere: celebrate
    if (succeeded > b.lastSuccess) b.dance = 3.5; b.lastSuccess = succeeded;
    if (b.dance > 0) b.dance -= dt; if (b.wave > 0) b.wave -= dt;
    const companion = mood !== 'CLOSED';
    // behaviour: sleep at home at night, hold still in an emergency or while talking, otherwise stroll and play
    if (live && !companion && walker.placed && walker.arrived && reinoNavReady() && (b.wait -= dt) < 0) {
      b.k++;
      if (night) {walker.go(walkable(HOME)); b.wait = 999;}
      else if (b.k % 3 === 0) {walker.go(walkable(HOME)); b.playing = 7; b.wait = 9;}
      else {const s = shopStops[(b.k * 3) % shopStops.length]; walker.go(walkable(b.k % 2 ? s : [s[0] * .82, 0, s[2] * .82])); b.wait = 5;}
    }
    if (b.playing > 0 && walker.arrived) b.playing -= dt;
    walker.step(dt, live && !companion, walker.arrived ? Math.atan2(-walker.pos.x * .2, 1) : undefined);
    n.visible=walker.placed&&navFree(walker.pos.x,walker.pos.z,walker.radius);
    n.position.set(walker.pos.x, reinoGround(walker.pos.x, walker.pos.z), walker.pos.z);
    n.rotation.y = walker.yaw;
    // pose
    const walking = walker.speed > .05, stride = t * 9;
    const swing = walking ? Math.sin(stride) * .55 * Math.min(1, walker.speed / .5) : 0;
    const dance = b.dance > 0 && live ? Math.sin(t * 10) : 0;
    const asleep = night && walker.arrived && !companion;
    if (legL.current && legR.current) {legL.current.rotation.x = swing; legR.current.rotation.x = -swing;}
    if (armL.current && armR.current) {
      armL.current.rotation.x = -swing * .8 + (dance ? .3 : 0); armL.current.rotation.z = .25 + (dance ? dance * .5 + .6 : 0);
      armR.current.rotation.x = swing * .8; armR.current.rotation.z = -.25 - (b.wave > 0 ? 1.9 + Math.sin(t * 12) * .35 : dance ? -dance * .5 + .6 : 0);
    }
    if (body.current) {
      body.current.position.y = .2 + (walking ? Math.abs(Math.sin(stride)) * .02 : 0) + (dance ? Math.abs(dance) * .05 : 0) - (asleep ? .03 : 0);
      body.current.rotation.z = dance * .12 + (asleep ? .08 : 0) + (b.playing > 0 ? Math.sin(t * 3) * .03 : 0);
      body.current.rotation.x = asleep ? .12 : 0;
    }
    // face, redrawn ~12 times a second
    const blink = (t % 4.3) > 4.15;
    const face: Face = emergency ? 'ALERT' : mood === 'ACTING' ? 'THINK' : mood === 'ERROR' ? 'CONFUSED' : companion ? 'LISTEN' : b.wave > 0 || b.dance > 0 ? 'HAPPY'
      : asleep ? 'SLEEP' : worried ? 'WORRY' : b.playing > 0 ? 'GAME' : blink ? 'BLINK' : 'IDLE';
    if (t - b.drawAt > .08 || face !== b.lastFace) {
      const g = canvas.getContext('2d'); if (g) {drawFace(g, face, t, progress); texture.needsUpdate = true;}
      b.drawAt = t; b.lastFace = face;
    }
  });

  const teal = '#63c7b2', tealDark = '#3f9e8b';
  return <group ref={root} name="ReinoBMO" userData={{visualOnly: true, companionBody: true}}
    onClick={e => {e.stopPropagation(); if (e.delta > 2) return; markWorldHit(); brain.current.wave = 2.2; openCompanion();}}
    onPointerOver={() => {document.body.style.cursor = 'pointer';}} onPointerOut={() => {document.body.style.cursor = 'auto';}}>
    <group scale={1.4}>
      <group ref={body} position={[0, .2, 0]}>
        {/* console body */}
        <RoundedBox args={[.42, .52, .28]} radius={.045} smoothness={3} position={[0, .26, 0]} castShadow>
          <meshStandardMaterial color={teal} roughness={.45} metalness={.05}/>
        </RoundedBox>
        {/* screen with bezel */}
        <RoundedBox args={[.34, .25, .02]} radius={.02} smoothness={2} position={[0, .36, .136]}>
          <meshStandardMaterial color={tealDark} roughness={.5}/>
        </RoundedBox>
        <mesh ref={screen} position={[0, .36, .148]}>
          <planeGeometry args={[.3, .225]}/>
          <meshStandardMaterial map={texture} emissive="#ffffff" emissiveMap={texture} emissiveIntensity={night ? .7 : .6} roughness={.3} toneMapped={false}/>
        </mesh>
        {/* controls: d-pad, buttons, slot, speaker */}
        <group position={[-.09, .14, .142]}>
          <mesh><boxGeometry args={[.085, .026, .02]}/><meshStandardMaterial color="#f2c53d" roughness={.4}/></mesh>
          <mesh><boxGeometry args={[.026, .085, .02]}/><meshStandardMaterial color="#f2c53d" roughness={.4}/></mesh>
        </group>
        {([[.07, .17, '#e8504a', .022], [.12, .13, '#5bd36a', .018], [.08, .1, '#4aa3ef', .016]] as const).map(([x, y, c, r], i) =>
          <mesh key={i} position={[x, y, .142]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r, r, .02, 16]}/><meshStandardMaterial color={c} roughness={.35}/></mesh>)}
        <mesh position={[0, .055, .142]}><boxGeometry args={[.16, .014, .012]}/><meshStandardMaterial color="#244f46" roughness={.6}/></mesh>
        <mesh position={[0, .52, 0]}><boxGeometry args={[.3, .012, .2]}/><meshStandardMaterial color={tealDark} roughness={.6}/></mesh>
        {/* arms */}
        <group ref={armL} position={[-.215, .3, 0]}>
          <mesh position={[0, -.1, 0]} castShadow><cylinderGeometry args={[.016, .016, .2, 8]}/><meshStandardMaterial color={tealDark} roughness={.5}/></mesh>
          <mesh position={[0, -.21, 0]}><sphereGeometry args={[.028, 12, 10]}/><meshStandardMaterial color={teal} roughness={.5}/></mesh>
        </group>
        <group ref={armR} position={[.215, .3, 0]}>
          <mesh position={[0, -.1, 0]} castShadow><cylinderGeometry args={[.016, .016, .2, 8]}/><meshStandardMaterial color={tealDark} roughness={.5}/></mesh>
          <mesh position={[0, -.21, 0]}><sphereGeometry args={[.028, 12, 10]}/><meshStandardMaterial color={teal} roughness={.5}/></mesh>
        </group>
      </group>
      {/* legs */}
      {[[-.09, legL] as const, [.09, legR] as const].map(([x, ref]) =>
        <group key={x} ref={ref} position={[x, .22, 0]}>
          <mesh position={[0, -.1, 0]} castShadow><cylinderGeometry args={[.018, .018, .2, 8]}/><meshStandardMaterial color={tealDark} roughness={.5}/></mesh>
          <mesh position={[0, -.205, .02]}><boxGeometry args={[.06, .025, .08]}/><meshStandardMaterial color={teal} roughness={.5}/></mesh>
        </group>)}
      <AgentContact ground={.001}/>
    </group>
  </group>;
}
