import {useEffect, useRef} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import type {Settings} from '../core/types';
import {reinoDetail} from './campus/reinoMaterials';

/** Presentation-only adaptive quality. Never touches Core or saved settings: it only trades render resolution and
 * screen effects for frame rate, so AUTO/BALANCED hold ~40+ FPS on integrated GPUs and climb back up when there is
 * headroom. HIGH and PERFORMANCE stay fixed (the user chose them explicitly). */
export type QualityStep = {dpr: number; ao: boolean; bloom: boolean; detail: boolean};
export const qualitySteps: QualityStep[] = [
  {dpr: 1.25, ao: true, bloom: true, detail: true},
  {dpr: 1.0, ao: true, bloom: true, detail: true},
  {dpr: 1.0, ao: false, bloom: true, detail: true},
  {dpr: .85, ao: false, bloom: true, detail: false},
  {dpr: .75, ao: false, bloom: false, detail: false},
];
// Calm governor: a step down needs two slow windows in a row, a step up needs 6 fast ones (~12 s), and if a step
// up had to be undone soon after, the governor stays put for 90 s instead of flickering between two qualities.
const START = 1, LOW_FPS = 36, HIGH_FPS = 57, WINDOW = 2, UP_WINDOWS = 6, HOLD_AFTER_BOUNCE = 90;

/** Current step, read by RuntimeFinish every frame (no React state, no re-render). */
export const quality = {step: START, adaptive: false};
export const currentQuality = (): QualityStep => qualitySteps[quality.step];

export function adaptiveFor(graphics: Settings['graphics']) {return graphics === 'AUTO' || graphics === 'BALANCED';}

export function QualityGovernor({graphics}: {graphics: Settings['graphics']}) {
  const setDpr = useThree(s => s.setDpr);
  const acc = useRef({time: 0, frames: 0, good: 0, bad: 0, cooldown: 0, lastUp: -1e9, holdUntil: 0, clock: 0});
  useEffect(() => {
    quality.adaptive = adaptiveFor(graphics);
    if (quality.adaptive) {quality.step = START; setDpr(Math.min(window.devicePixelRatio, qualitySteps[START].dpr));}
    reinoDetail.value = quality.adaptive ? (qualitySteps[quality.step].detail ? 1 : 0) : graphics === 'PERFORMANCE' ? 0 : 1;
    if (import.meta.env.DEV) Object.assign(window, {__ARCADIA_QUALITY__: quality});
  }, [graphics, setDpr]);
  const viewportDpr = useThree(s => s.viewport.dpr);
  useFrame((_, dt) => {
    if (!quality.adaptive) return;
    const a = acc.current; a.time += Math.min(dt, .25); a.frames += 1; a.clock += Math.min(dt, .25);
    if (a.time < WINDOW) return;
    // Any re-render of <Canvas> re-applies its dpr prop; re-assert the governed resolution.
    const want = Math.min(window.devicePixelRatio, qualitySteps[quality.step].dpr);
    if (Math.abs(viewportDpr - want) > .01) setDpr(want);
    const fps = a.frames / a.time; a.time = 0; a.frames = 0;
    if (a.cooldown > 0) {a.cooldown -= 1; return;}                      // let a change settle before judging it
    let next = quality.step;
    if (fps < LOW_FPS) {
      a.good = 0; a.bad += 1;
      if (a.bad >= 2 && quality.step < qualitySteps.length - 1) {
        next = quality.step + 1; a.bad = 0;
        if (a.clock - a.lastUp < 30) a.holdUntil = a.clock + HOLD_AFTER_BOUNCE;   // the last step up did not hold
      }
    } else if (fps > HIGH_FPS) {
      a.bad = 0; a.good += 1;
      if (a.good >= UP_WINDOWS && quality.step > 0 && a.clock > a.holdUntil) {next = quality.step - 1; a.good = 0; a.lastUp = a.clock;}
    } else {a.good = 0; a.bad = 0;}
    if (next === quality.step) return;
    quality.step = next; a.cooldown = 1; reinoDetail.value = qualitySteps[next].detail ? 1 : 0;
    setDpr(Math.min(window.devicePixelRatio, qualitySteps[next].dpr));
  });
  return null;
}

/** Shadow maps refreshed every other frame in both worlds: casters are mostly static and the sun barely moves. */
export function ShadowThrottle() {
  const gl = useThree(s => s.gl); const frame = useRef(0);
  useEffect(() => {const previous = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; return () => {gl.shadowMap.autoUpdate = previous;};}, [gl]);
  useFrame(() => {frame.current += 1; if (frame.current % 2 === 0) gl.shadowMap.needsUpdate = true;});
  return null;
}

/** Dev-only: rolling mean of the CPU side of a frame (all useFrame work + render submission), for the benchmark. */
export function FrameCpuProbe() {
  const start = useRef(0), mean = useRef(0);
  useFrame(() => {start.current = performance.now();}, -1000);
  useFrame(() => {const ms = performance.now() - start.current; mean.current = mean.current * .95 + ms * .05; if (import.meta.env.DEV) Object.assign(window, {__ARCADIA_CPU_MS__: mean.current});}, 1000);
  return null;
}
