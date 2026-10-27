/** Dev-only FPS benchmark driven by scripts/vite-bench-bridge.mjs. Runs inside whatever window loads the dev
 * server (the native Tauri app included), switches world/quality/view, measures real frame times, posts results. */
import {actions, getArcadiaSnapshot as getSnapshot} from '../core/store';
import type {Settings} from '../core/types';

type Scenario = {world: Settings['worldTheme']; graphics: Settings['graphics']; timeMode?: Settings['timeMode']; view?: 'panorama' | 'room'; seconds?: number; label?: string; hide?: string[]};
type Request = {scenarios: Scenario[]; settle?: number};

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Frame deltas for `seconds`; gives up after 3x that (an occluded window stops requestAnimationFrame). */
function frames(seconds: number) {
  return new Promise<number[]>(resolve => {
    const out: number[] = []; let last = performance.now(); const end = last + seconds * 1000;
    const bail = setTimeout(() => resolve(out.slice(5)), seconds * 3000);
    const step = (now: number) => {out.push(now - last); last = now; if (now < end) requestAnimationFrame(step); else {clearTimeout(bail); resolve(out.slice(5));}};
    requestAnimationFrame(step);
  });
}

async function run(req: Request) {
  const before = {...getSnapshot().settings};
  const results: Record<string, unknown>[] = [];
  for (const s of req.scenarios) {
    actions.settings({worldTheme: s.world, graphics: s.graphics, timeMode: s.timeMode ?? 'AFTERNOON'});
    actions.navigate('home');
    if (s.view === 'room') {const room = getSnapshot().core.rooms[0]; if (room) actions.focusRoom(room.id);}
    await sleep((req.settle ?? 9) * 1000);
    const hidden: {visible: boolean}[] = [];
    if (s.hide?.length) {const sc = Reflect.get(window, '__REINO_SCENE__') as {traverse(f: (o: {name: string; visible: boolean}) => void): void} | undefined; sc?.traverse(o => {if (s.hide!.includes(o.name) && o.visible) {o.visible = false; hidden.push(o);}});}
    const f = (await frames(s.seconds ?? 8)).sort((a, b) => a - b);
    if (f.length < 10) {results.push({label: s.label ?? `${s.world}/${s.graphics}/${s.view ?? 'panorama'}`, ...s, error: 'no frames (window hidden or covered?)', hidden: document.hidden}); continue;}
    hidden.forEach(o => {o.visible = true;});
    const mean = f.reduce((a, b) => a + b, 0) / f.length;
    const render = Reflect.get(window, '__ARCADIA_RENDER__') as {calls?: number; triangles?: number} | undefined;
    results.push({label: s.label ?? `${s.world}/${s.graphics}/${s.view ?? 'panorama'}`, ...s, frames: f.length, fpsMean: +(1000 / mean).toFixed(1),
      msMedian: +f[Math.floor(f.length / 2)].toFixed(2), msP95: +f[Math.floor(f.length * .95)].toFixed(2), calls: render?.calls, triangles: render?.triangles, cpuMs: +(Number(Reflect.get(window, '__ARCADIA_CPU_MS__')) || 0).toFixed(2),
      quality: {...(Reflect.get(window, '__ARCADIA_QUALITY__') as object | undefined)}, canvas: document.querySelector('canvas') ? [document.querySelector('canvas')!.width, document.querySelector('canvas')!.height] : null});
  }
  actions.settings(before); actions.navigate('home');
  const canvas = document.querySelector('canvas');
  await fetch('/__bench/result', {method: 'POST', body: JSON.stringify({at: new Date().toISOString(), userAgent: navigator.userAgent, window: [innerWidth, innerHeight], devicePixelRatio, canvas: canvas ? [canvas.width, canvas.height] : null, results}, null, 2)});
}

export function startBenchRunner() {
  let busy = false;
  const app = import('@tauri-apps/api/app').then(m => m.getIdentifier()).catch(() => 'web');
  setInterval(async () => {
    if (busy) return;
    try {const r = await fetch(`/__bench/poll?app=${encodeURIComponent(await app)}`); const req = await r.json() as (Request & {reload?: boolean; githubFlows?: boolean; manifestFlows?: {root: string; realRoot?: string; phase: 'a' | 'b'}; manifestImport?: {root: string}; commandFlows?: {root: string}; agentFlows?: {root: string}; mailFlows?: {root: string}; capabilityFlows?: {root: string}}) | null; if (req?.reload) {location.reload(); return;} if (req?.capabilityFlows) {busy = true; const {runCapabilityFlows} = await import('./manifestFlowRunner'); const out = await runCapabilityFlows(req.capabilityFlows.root).catch(e => ({error: e instanceof Error ? e.message : JSON.stringify(e)})); await fetch('/__bench/result', {method: 'POST', body: JSON.stringify({at: new Date().toISOString(), capabilityFlows: out}, null, 2)}); busy = false; return;} if (req?.mailFlows) {busy = true; const {runMailFlows} = await import('./manifestFlowRunner'); const out = await runMailFlows(req.mailFlows.root).catch(e => ({error: e instanceof Error ? e.message : JSON.stringify(e)})); await fetch('/__bench/result', {method: 'POST', body: JSON.stringify({at: new Date().toISOString(), mailFlows: out}, null, 2)}); busy = false; return;} if (req?.agentFlows) {busy = true; const {runAgentFlows} = await import('./manifestFlowRunner'); const out = await runAgentFlows(req.agentFlows.root).catch(e => ({error: e instanceof Error ? e.message : JSON.stringify(e)})); await fetch('/__bench/result', {method: 'POST', body: JSON.stringify({at: new Date().toISOString(), agentFlows: out}, null, 2)}); busy = false; return;} if (req?.commandFlows) {busy = true; const {runCommandFlows} = await import('./manifestFlowRunner'); const out = await runCommandFlows(req.commandFlows.root).catch(e => ({error: e instanceof Error ? e.message : JSON.stringify(e)})); await fetch('/__bench/result', {method: 'POST', body: JSON.stringify({at: new Date().toISOString(), commandFlows: out}, null, 2)}); busy = false; return;} if (req?.manifestImport) {busy = true; const {importAllManifests} = await import('./manifestFlowRunner'); const out = await importAllManifests(req.manifestImport.root).catch(e => ({error: e instanceof Error ? e.message : JSON.stringify(e)})); await fetch('/__bench/result', {method: 'POST', body: JSON.stringify({at: new Date().toISOString(), manifestImport: out}, null, 2)}); busy = false; return;} if (req?.manifestFlows) {busy = true; const {runManifestFlows} = await import('./manifestFlowRunner'); const out = await runManifestFlows(req.manifestFlows).catch(e => ({error: e instanceof Error ? e.message : JSON.stringify(e)})); await fetch('/__bench/result', {method: 'POST', body: JSON.stringify({at: new Date().toISOString(), manifestFlows: out}, null, 2)}); busy = false; return;} if (req?.githubFlows) {busy = true; const {runGithubFlows} = await import('./githubFlowRunner'); const out = await runGithubFlows().catch(e => ({error: e instanceof Error ? e.message : JSON.stringify(e)})); await fetch('/__bench/result', {method: 'POST', body: JSON.stringify({at: new Date().toISOString(), githubFlows: out}, null, 2)}); busy = false; return;} if (req?.scenarios?.length) {busy = true; await run(req); busy = false;}}
    catch (e) {busy = false; void fetch('/__bench/result', {method: 'POST', body: JSON.stringify({error: String(e)})});}
  }, 3000);
}
