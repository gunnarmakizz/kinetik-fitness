import { cpSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, expect, serve, DIST } from './helpers.js';

// A copy of the app that stands in for the next release
function nextRelease() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'kinetik-next-'));
  cpSync(DIST, dir, { recursive: true });
  const old = readdirSync(path.join(dir, 'assets')).find((f) => /^index-.*\.js$/.test(f));
  renameSync(path.join(dir, 'assets', old), path.join(dir, 'assets', 'index-nextnext.js'));
  for (const f of ['index.html', 'sw.js']) {
    const file = path.join(dir, f);
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll(old, 'index-nextnext.js').replace(/kinetik-shell-v\d+/, 'kinetik-shell-next'));
  }
  return dir;
}
const cacheNames = (page) => page.evaluate(async () => (await caches.keys()).join()).catch(() => 'reloading');
const ready = (page) => expect.poll(() => page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  return Boolean(navigator.serviceWorker.controller && reg?.active?.state === 'activated' && !reg.installing && !reg.waiting);
})).toBe(true);
const works = async (page) => {
  await expect(page.locator('#today-rec-meta')).toContainText('exercises');
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.header-actions')).display)).toBe('flex');
};
const script = (page) => page.evaluate(() => document.querySelector('script[type=module]').src.split('/').pop());

test('opens without signal after one visit, and right after an update', async ({ page, context }) => {
  const site = await serve(DIST);
  await page.goto(site.url);
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await works(page);

  await context.setOffline(false);
  site.folder = nextRelease();
  await page.reload();
  expect(await script(page)).toBe('index-nextnext.js');
  await expect.poll(() => cacheNames(page)).toBe('kinetik-shell-next');
  await context.setOffline(true);
  await page.reload();
  await works(page);
  site.server.close();
});

test('a stalled connection opens the saved app', async ({ page }) => {
  const site = await serve(DIST);
  await page.goto(site.url);
  await ready(page);
  site.server.removeAllListeners('request');
  site.server.on('request', () => {}); // accepts, never answers
  const started = Date.now();
  await page.reload({ waitUntil: 'commit' });
  await works(page);
  expect(Date.now() - started).toBeLessThan(9000);
  site.server.closeAllConnections();
  site.server.close();
});

test('an open app restarts into the new version, but not during a workout', async ({ page }) => {
  const site = await serve(DIST);
  await page.goto(site.url);
  await ready(page);
  const before = await script(page);
  const comeBack = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.click('#own-workout-btn');
  await page.locator('#picker-list button').first().click();
  site.folder = nextRelease();
  await comeBack();
  await expect.poll(() => cacheNames(page)).toBe('kinetik-shell-next');
  await comeBack();
  await page.waitForTimeout(800);
  expect(await script(page)).toBe(before);
  await page.click('#discard-session-btn');
  await page.click('#discard-session-btn');
  await comeBack();
  await expect.poll(() => script(page).catch(() => 'reloading')).toBe('index-nextnext.js');
  await works(page);
  site.server.close();
});

test('a busy server never shows a blank page', async ({ page }) => {
  const site = await serve(DIST);
  await page.goto(site.url);
  await ready(page);
  const [normal] = site.server.listeners('request');
  site.server.removeAllListeners('request');
  site.server.on('request', (_req, res) => { res.writeHead(429, { 'content-type': 'text/plain' }).end('Rate exceeded.'); });
  await page.reload();
  await works(page);
  // Halfway through a release, the new page can arrive a moment before its files do
  let refused = 0;
  site.folder = nextRelease();
  site.server.removeAllListeners('request');
  site.server.on('request', (req, res) => {
    if (req.url.includes('index-nextnext.js') && refused < 2) { refused++; res.writeHead(404).end(); } else normal(req, res);
  });
  await page.reload();
  await works(page);
  expect(refused).toBe(2);
  site.server.close();
});
