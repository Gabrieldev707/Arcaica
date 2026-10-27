import { chromium, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
const checks = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.goto('http://127.0.0.1:1420/review/alpha-finish/comparison.html');
  await page.locator('img').evaluateAll(images => images.forEach(image => image.loading = 'eager'));
  await page.waitForFunction(() => [...document.images].every(image => image.complete && image.naturalWidth > 0));
  expect(await page.locator('img').count()).toBe(18);
  checks.push('18 real/reference/before images load');
  const sliders = page.locator('input[type=range]');
  expect(await sliders.count()).toBe(3);
  for (let i = 0; i < 3; i++) {
    await sliders.nth(i).evaluate(slider => { slider.value = '75'; slider.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(await page.locator('.before').nth(i).evaluate(element => element.style.clipPath)).toBe('inset(0px 25% 0px 0px)');
  }
  checks.push('three comparison sliders respond');
  await page.waitForFunction(() => [...document.querySelectorAll('video')].every(video => video.readyState >= 1 && video.duration > 0));
  const videos = await page.locator('video').evaluateAll(elements => elements.map(video => ({ duration: video.duration, width: video.videoWidth, height: video.videoHeight })));
  expect(videos.length).toBe(2);
  expect(videos[0].duration).toBeGreaterThan(45);
  expect(videos[1].duration).toBeGreaterThan(5);
  checks.push('two runtime recordings have valid metadata');
  for (const width of [1440, 700]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  checks.push('desktop/mobile gallery has no horizontal overflow');
  expect(errors).toEqual([]);
  await writeFile('review/alpha-finish/gallery-qa.json', JSON.stringify({ passed: true, checks, videos, errors }, null, 2));
  console.log(JSON.stringify({ passed: true, checks: checks.length, videos }));
} finally {
  await browser.close();
}
