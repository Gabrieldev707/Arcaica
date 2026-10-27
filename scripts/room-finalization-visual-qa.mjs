import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

function arg(name, fallback) { const index = process.argv.indexOf(`--${name}`); return index < 0 ? fallback : process.argv[index + 1]; }
const rooms = arg('room', 'all') === 'all' ? ['room-0', 'room-1', 'room-2', 'room-3', 'room-4'] : arg('room', '').split(',');
const baseUrl = arg('base-url', 'http://127.0.0.1:1420');
const out = arg('out', 'review/room-finalization/rooms');
const viewportArg = arg('viewport', '2560x1440');
const [width, height] = viewportArg.split('x').map(Number);
const profile = arg('profile', 'HIGH');
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--enable-webgl', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
const errors = [], externalRequests = [], captures = [];
const origin = new URL(baseUrl).origin;
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('request', (request) => { const target = new URL(request.url()); if (!['data:', 'blob:'].includes(target.protocol) && target.origin !== origin) externalRequests.push(request.url()); });

async function capture(roomId, view, agentId = null) {
  await page.waitForTimeout(900);
  const directory = path.join(out, roomId);
  await mkdir(directory, { recursive: true });
  const appPath = path.join(directory, `${view}-app.png`);
  const isolatedPath = path.join(directory, `${view}.png`);
  await page.screenshot({ path: appPath, animations: 'disabled' });
  await page.addStyleTag({ content: '.app>:not(.world-canvas){display:none!important}.world-labels{display:none!important}' });
  if (view === 'agent' && agentId) {
    await page.evaluate(async (id) => {
      const fiberUrl = performance.getEntriesByType('resource').find((entry) => entry.name.includes('/@react-three_fiber.js'))?.name;
      const { _roots } = await import(fiberUrl);
      const root = _roots.get(document.querySelector('canvas'));
      const { scene } = root.store.getState();
      let routine = null;
      scene.traverse((object) => { if (object.userData.asset === 'agent-canonical' && object.userData.agentId === id) routine = object; });
      let face = null;
      routine?.traverse((child) => { if (child.name.startsWith('Face_') && child.visible) face = child; });
      if (!routine || !face) throw new Error(`Agent ${id} canonical face missing`);
      const threeUrl = performance.getEntriesByType('resource').find((entry) => /\/three\.js/.test(entry.name))?.name;
      const { Vector3 } = await import(threeUrl ?? '/node_modules/.vite/deps/three.js');
      const target = face.getWorldPosition(new Vector3());
      const direction = face.getWorldDirection(new Vector3()).normalize();
      const eye = target.clone().addScaledVector(direction, 2.15);
      const visibility = [];
      scene.traverse((object) => {
        let ancestor = routine;
        let contains = false;
        while (ancestor) { if (ancestor === object) { contains = true; break; } ancestor = ancestor.parent; }
        let descendant = object;
        let inside = false;
        while (descendant) { if (descendant === routine) { inside = true; break; } descendant = descendant.parent; }
        if (!contains && !inside && !object.isLight && object.visible) { visibility.push([object, object.visible]); object.visible = false; }
      });
      window.__ROOM_QA_VISIBILITY__ = visibility;
      window.__ARCADIA_VISUAL_CAMERA__?.(eye.toArray(), target.toArray());
    }, agentId);
    await page.waitForTimeout(120);
  }
  await page.screenshot({ path: isolatedPath, animations: 'disabled' });
  if (view === 'agent') await page.evaluate(() => {
    for (const [object, visible] of window.__ROOM_QA_VISIBILITY__ ?? []) object.visible = visible;
    delete window.__ROOM_QA_VISIBILITY__;
  });
  await page.locator('style').last().evaluate((element) => element.remove());
  captures.push({ roomId, view, agentId, labelsHidden: true, width, height, profile, screenshot: isolatedPath, appScreenshot: appPath });
}

try {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('tag-room-0').waitFor({ timeout: 45_000 });
  await page.evaluate(async () => {
    const { setPresentation } = await import('/src/foundation/presentation.ts');
    setPresentation({ navigation: 'EXPANDED' });
  });
  await page.getByRole('button', { name: 'Configurações', exact: true }).click({ timeout: 5_000 });
  await page.getByLabel('Qualidade gráfica').selectOption(profile);
  await page.getByRole('button', { name: 'Início', exact: true }).click();
  for (const roomId of rooms) {
    if (roomId !== 'room-0') {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByTestId('tag-room-0').waitFor({ state: 'attached', timeout: 45_000 });
      await page.getByRole('button', { name: 'Início', exact: true }).click();
    }
    await page.getByTestId(`tag-${roomId}`).waitFor({ state: 'visible', timeout: 12_000 });
    await page.getByTestId(`tag-${roomId}`).click();
    const drawer = page.locator(`[data-testid="room-drawer"][data-room-id="${roomId}"]`);
    await drawer.waitFor({ timeout: 12_000 });
    await capture(roomId, 'overview');
    const agentId = await page.locator('[data-testid^="room-agent-"]').first().getAttribute('data-testid').then((value) => value?.replace('room-agent-', '') ?? null);
    await page.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
    await page.waitForFunction((id) => document.querySelector('[data-testid="room-interior"]')?.getAttribute('data-room-id') === id, roomId);
    await capture(roomId, 'detail');
    if (agentId) {
      const frame = await page.evaluate((id) => {
        const fiberUrl = performance.getEntriesByType('resource').find((entry) => entry.name.includes('/@react-three_fiber.js'))?.name;
        if (!fiberUrl) return null;
        return import(fiberUrl).then(async ({ _roots }) => {
          const root = _roots.get(document.querySelector('canvas'));
          if (!root) return null;
          const { scene } = root.store.getState();
          let routine = null;
          scene.traverse((object) => { if (object.userData.asset === 'agent-canonical' && object.userData.agentId === id) routine = object; });
          if (!routine) return null;
          let face = null;
          routine.traverse((child) => { if (child.name.startsWith('Face_') && child.visible) face = child; });
          if (!face) return null;
          const threeUrl = performance.getEntriesByType('resource').find((entry) => /\/three\.js/.test(entry.name))?.name;
          const { Vector3 } = await import(threeUrl ?? '/node_modules/.vite/deps/three.js');
          const target = face.getWorldPosition(new Vector3());
          const direction = face.getWorldDirection(new Vector3()).normalize();
          const eye = target.clone().addScaledVector(direction, 2.15);
          window.__ARCADIA_VISUAL_CAMERA__?.(eye.toArray(), target.toArray());
          return { target: target.toArray(), eye: eye.toArray() };
        });
      }, agentId);
      assert.ok(frame, `${roomId}: canonical Agent front face not found`);
      await capture(roomId, 'agent', agentId);
    }
    // Back/focus navigation remains exercised by the separate UI QA.
  }
  assert.deepEqual(errors, [], 'Browser/page errors');
  assert.deepEqual([...new Set(externalRequests)], [], 'Unexpected external requests');
  const report = { passed: true, source: baseUrl, viewport: [width, height], profile, rooms, captures, errors, externalRequests: [...new Set(externalRequests)] };
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'visual-qa.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: true, rooms: rooms.length, captures: captures.length, output: path.join(out, 'visual-qa.json') }, null, 2));
} catch (error) {
  const diagnostics = await page.evaluate(() => ({
    sidebarMode: document.querySelector('.sidebar')?.getAttribute('data-mode') ?? null,
    navigation: document.querySelector('[aria-label="Navegação principal"]')?.innerText ?? null,
    buttons: [...document.querySelectorAll('button')].filter((button) => button.getBoundingClientRect().width > 0 && button.getBoundingClientRect().height > 0).map((button) => ({ label: button.getAttribute('aria-label'), text: button.innerText.trim() })).slice(0, 30),
  })).catch(() => null);
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'visual-qa-failure.json'), JSON.stringify({ error: String(error), errors, externalRequests, captures, diagnostics }, null, 2));
  throw error;
} finally {
  await browser.close();
}
