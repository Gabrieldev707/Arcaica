import { chromium } from '@playwright/test';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const baseUrl = process.env.ARCADIA_BASE_URL ?? 'http://127.0.0.1:1420';
const out = 'review/room-finalization/before';
const rooms = process.env.ROOM_FINALIZATION_SINGLE_ROOM
  ? [process.env.ROOM_FINALIZATION_SINGLE_ROOM]
  : ['room-0', 'room-1', 'room-2', 'room-3', 'room-4'];
const executablePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
await mkdir(`${out}/rooms`, { recursive: true });
await mkdir(`${out}/agents`, { recursive: true });
await mkdir(`${out}/performance`, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath, args: ['--enable-webgl', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
const errors = [];
const requests = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('request', (request) => {
  const target = new URL(request.url());
  const localOrigin = new URL(baseUrl).origin;
  if (!['data:', 'blob:'].includes(target.protocol) && target.origin !== localOrigin) requests.push(request.url());
});
const captures = [];

async function save(roomId, view, currentAgentId) {
  await page.waitForTimeout(900);
  const directory = `${out}/${view === 'agent' ? 'agents' : 'rooms'}/${roomId}`;
  await mkdir(directory, { recursive: true });
  const screenshot = `${directory}/${view}.png`;
  const appScreenshot = `${directory}/${view}-app.png`;
  await page.screenshot({ path: appScreenshot, animations: 'disabled' });
  const isolate = await page.addStyleTag({ content: '.app>:not(.world-canvas){display:none!important}.world-labels{display:none!important}' });
  await page.screenshot({ path: screenshot, animations: 'disabled' });
  await isolate.evaluate((element) => element.remove());
  const perf = await page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType('resource').find((entry) => entry.name.includes('/@react-three_fiber.js'))?.name;
    if (!fiberUrl) return null;
    const { _roots } = await import(fiberUrl);
    const root = _roots.get(document.querySelector('canvas'));
    if (!root) return null;
    const { gl, scene } = root.store.getState();
    let meshes = 0;
    let triangles = 0;
    scene.traverse((object) => {
      if (!object.isMesh) return;
      meshes += 1;
      triangles += (object.geometry.index?.count ?? object.geometry.attributes.position?.count ?? 0) / 3;
    });
    return { calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, meshes, sceneTriangles: triangles, jsHeapBytes: performance.memory?.usedJSHeapSize ?? null };
  });
  captures.push({ roomId, view, agentId: currentAgentId ?? null, screenshot, appScreenshot, labelsHidden: true, screenshotSource: 'isolated live WebGL compositor frame', width: 2560, height: 1440, profile: 'HIGH', performance: perf, capturedAt: new Date().toISOString() });
}

try {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="tag-room-0"]', { timeout: 45000 });
  await page.getByRole('button', { name: 'Início', exact: true }).click().catch(() => {});
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (/arcadia.*(core|navigation)/i.test(key)) localStorage.removeItem(key);
    }
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="tag-room-0"]', { timeout: 45000 });

  for (const roomId of rooms) {
    const tag = page.getByTestId(`tag-${roomId}`);
    await tag.click({ timeout: 15000 });
    await page.waitForSelector(`[data-testid="room-drawer"][data-room-id="${roomId}"]`, { timeout: 10000 });
    await save(roomId, 'overview');
    const agentId = await page.locator('[data-testid^="room-agent-"]').first().getAttribute('data-testid').then((value) => value?.replace('room-agent-', '') ?? null);
    await page.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
    await page.waitForSelector(`[data-testid="room-interior"][data-room-id="${roomId}"]`, { timeout: 10000 });
    await save(roomId, 'detail');
    if (agentId) {
      const focused = await page.evaluate(async (id) => {
        const fiberUrl = performance.getEntriesByType('resource').find((entry) => entry.name.includes('/@react-three_fiber.js'))?.name;
        if (!fiberUrl) return null;
        return import(fiberUrl).then(async ({ _roots }) => {
          const root = _roots.get(document.querySelector('canvas'));
          if (!root) return null;
          const { scene } = root.store.getState();
          const agent = scene.getObjectByName(`CommandRoutine-${id}`) ?? scene.getObjectByName(`RoomRoutine-${id}`);
          if (!agent) return null;
          const { Vector3 } = await import('/node_modules/.vite/deps/three.js');
          let face = null;
          agent.traverse((child) => { if (child.name.startsWith('Face_') && child.visible) face = child; });
          if (!face) return null;
          const facePoint = face.getWorldPosition(new Vector3());
          const direction = face.getWorldDirection(new Vector3()).normalize();
          const target = [facePoint.x, facePoint.y, facePoint.z];
          return { position: target, eye: [target[0] + direction.x * 2.15, target[1] + direction.y * 2.15, target[2] + direction.z * 2.15], target };
        });
      }, agentId);
      if (focused) {
        await page.evaluate(({ eye, target }) => window.__ARCADIA_VISUAL_CAMERA__?.(eye, target), focused);
        await save(roomId, 'agent', agentId);
      } else {
        await save(roomId, 'agent', agentId);
      }
    } else {
      await save(roomId, 'agent', null);
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="tag-room-0"]', { timeout: 45000 });
  }

  const previous = JSON.parse(await readFile('review/alpha-refinement/baseline.json', 'utf8'));
  const protectedHashes = [];
  const changed = [];
  for (const record of previous.files) {
    const file = path.resolve(record.path);
    const bytes = await readFile(file);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    protectedHashes.push({ path: record.path, sha256, expectedSha256: record.sha256, unchanged: sha256 === record.sha256 });
    if (sha256 !== record.sha256) changed.push(record.path);
  }
  const index = { createdAt: new Date().toISOString(), source: baseUrl, resolution: [2560, 1440], profile: 'HIGH', views: captures, errors, externalRequests: [...new Set(requests)], protectedFileCount: protectedHashes.length, changedHistoricalHashes: changed };
  await writeFile(`${out}/capture-index.json`, JSON.stringify(index, null, 2));
  await writeFile(`${out}/protected-hashes.json`, JSON.stringify({ files: protectedHashes, changedHistoricalHashes: changed }, null, 2));
  if (captures.length !== rooms.length * 3) throw new Error(`Expected ${rooms.length * 3} baseline frames, got ${captures.length}`);
  if (errors.length) throw new Error(`Browser errors: ${errors.join('; ')}`);
  console.log(JSON.stringify({ passed: true, captures: captures.length, changedHistoricalHashes: changed.length, externalRequests: [...new Set(requests)].length, out }, null, 2));
} catch (error) {
  await writeFile(`${out}/capture-failure.json`, JSON.stringify({ error: String(error), errors, captures }, null, 2));
  throw error;
} finally {
  await browser.close();
}
