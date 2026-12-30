import { test as base, expect } from '@playwright/test';
import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const DB = 'http://localhost:8085/v1/projects/brilliant-text-14flp/databases/kinetik-fitness-db/documents';
const HEADERS = { Authorization: 'Bearer owner', 'content-type': 'application/json' };

export const DIST = path.resolve(import.meta.dirname, 'dist');

// A small file server. Its folder can be swapped to act out a new release.
export async function serve(folder) {
  const site = { folder };
  site.server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x').pathname;
    const file = path.join(site.folder, url === '/' ? 'index.html' : url);
    if (!file.startsWith(site.folder) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    createReadStream(file).pipe(res);
  });
  await new Promise((done) => site.server.listen(0, done));
  site.url = `http://localhost:${site.server.address().port}/`;
  return site;
}

const plain = (v) => {
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(plain);
  const [type, value] = Object.entries(v)[0];
  return type === 'integerValue' || type === 'doubleValue' ? Number(value) : value;
};
const wrap = (v) => {
  if (Array.isArray(v)) return { arrayValue: { values: v.map(wrap) } };
  if (v && typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, wrap(x)])) } };
  return typeof v === 'number' ? { doubleValue: v } : { stringValue: v };
};
// What the server really holds for one account
export async function saved(col, uid) {
  const docs = [];
  let next = '';
  // One answer holds at most 300, so keep asking until there are no more
  do {
    const res = await (await fetch(`${DB}/${col}?pageSize=300&pageToken=${encodeURIComponent(next)}`, { headers: HEADERS })).json();
    docs.push(...(res.documents || []));
    next = res.nextPageToken || '';
  } while (next);
  return docs.map((d) => plain({ mapValue: d })).filter((d) => d.ownerId === uid);
}
export const put = (col, data, id = '') => fetch(`${DB}/${col}${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', headers: HEADERS, body: JSON.stringify(wrap(data).mapValue) });
export const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
export const lift = (uid, exercises, date = daysAgo(1)) => put('workouts', {
  ownerId: uid, name: 'Earlier', date: date.toISOString(), durationSec: 0, type: 'strength',
  exercises: exercises.map(([id, ...sets]) => ({ id, sets: sets.map(([w, r]) => ({ w, r })) }))
});

let people = 0;
export const person = (name) => `${name}-${process.pid}-${Date.now()}-${people++}`;

export const test = base.extend({
  // One server per worker for the emulator-connected build
  site: [async ({}, use) => { const s = await serve(DIST); await use(s); s.server.close(); }, { scope: 'worker' }],
  context: async ({ context }, use) => { await use(context); },
  app: async ({ page, site }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // Google never answers here, so a sign-in window stays open until the test closes it
    await page.route('https://apis.google.com/**', () => {});
    await page.goto(site.url);
    const app = {
      errors,
      signIn: async (name) => { const uid = await page.evaluate((n) => window.__signIn(n), name); await expect(page.locator('#auth-btn')).toHaveText('Sign out'); return uid; },
      signOut: async () => { await page.evaluate(() => window.__signOut()); await expect(page.locator('#auth-btn')).toHaveText('Sign in'); },
      tab: (id) => page.click(`#tab-${id}`),
      progress: async () => { await page.click('#tab-today'); await page.click('#week-card-today'); },
      unit: async (u) => { await page.click('#settings-btn'); await page.click(`[data-unit=${u}]`); await page.click('#settings-dialog .icon-close'); },
      settings: () => page.click('#settings-btn'),
      // Start or extend a workout by searching
      add: async (text) => {
        if (await page.locator('#workout-active').isVisible()) await page.click('#open-exercise-picker');
        else { await page.click('#tab-workout'); await page.locator('#workout-empty [data-own-workout]').click(); }
        await page.fill('#picker-search', text);
        await page.locator('#picker-list button').first().click();
      },
      box: (field, n = 0) => page.locator(`.set-input[data-field=${field}]`).nth(n),
      check: (n = 0) => page.locator('#active-exercises-container .check-btn').nth(n).click(),
      finish: () => page.click('#finish-session-btn-end'),
      draft: () => page.evaluate(() => {
        const id = localStorage.getItem('kinetik.account.v1');
        return JSON.parse(localStorage.getItem(`kinetik.activeSession.v1${id ? `:${id}` : ''}`));
      })
    };
    await use(app);
    expect(errors, 'errors on the page').toEqual([]);
  }
});
export { expect };
