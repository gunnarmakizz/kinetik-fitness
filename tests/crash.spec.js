// The database library can crash, and then it saves nothing more until the app restarts.
// Kinetik keeps what comes after on the phone, restarts by itself, and saves it.
import { test, expect, saved, put, person } from './helpers.js';

// The crash can also cut off what the phone's database was doing
const CRASH = /INTERNAL ASSERTION FAILED/;
const CUT_OFF = /^The transaction was aborted, so the request cannot be fulfilled\.$/;
const crash = (page) => page.evaluate(() => { window.__crash = true; });
const running = (page) => page.evaluate(() => !window.__crash);
// Asking at the very moment the app restarts gets no answer, so ask again. Any other error still fails the test.
const restarted = (page) => running(page).catch((err) => {
  if (/Execution context was destroyed/.test(err.message)) return false;
  throw err;
});
const unsent = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kinetik.unsent')));
// The crash itself is expected here. Any other error still fails the test.
function sawCrash(app) {
  expect(app.errors.some((e) => CRASH.test(e))).toBe(true);
  app.errors.splice(0, app.errors.length, ...app.errors.filter((e) => !CRASH.test(e) && !CUT_OFF.test(e)));
}
const labels = async (uid) => (await saved('nutritionLogs', uid)).map((m) => m.label.split(' (')[0]).sort();
const tap = (page, n) => page.locator('[data-preset]').nth(n).click();

test('food logged after a crash is kept, and the app restarts on the same page', async ({ page, app }) => {
  const uid = await app.signIn(person('crash'));
  await app.tab('food');
  await crash(page);
  await tap(page, 0);
  await tap(page, 1);
  await expect.poll(() => restarted(page), { timeout: 15000 }).toBe(true);
  await expect(page.locator('#panel-food')).toBeVisible();
  await expect(page.locator('[data-del-meal]')).toHaveCount(2);
  await expect.poll(async () => (await saved('nutritionLogs', uid)).length).toBe(2);
  await expect.poll(() => unsent(page)).toEqual([]);
  // Everything works again
  await tap(page, 2);
  await expect.poll(async () => (await saved('nutritionLogs', uid)).length).toBe(3);
  sawCrash(app);
});

test('after a crash, nothing half typed is lost and saves wait on the phone', async ({ page, app }) => {
  const uid = await app.signIn(person('typing'));
  await app.tab('food');
  await page.fill('#meal-label', 'Grandma’s soup');
  await crash(page);
  await page.click('#settings-btn');
  await page.click('[data-unit=kg]');
  await page.click('#settings-dialog .icon-close');
  await page.waitForTimeout(2500);
  expect(await running(page)).toBe(false);
  await expect(page.locator('#meal-label')).toHaveValue('Grandma’s soup');
  await page.fill('#meal-cal', '300');
  await page.fill('#meal-p', '12');
  await page.locator('#meal-form [type=submit]').click();
  await expect.poll(() => restarted(page), { timeout: 15000 }).toBe(true);
  await expect.poll(() => labels(uid)).toEqual(['Grandma’s soup']);
  // Settings wait on the phone until the server has said what it holds, and a busy test server can take over 8 seconds
  await expect.poll(async () => (await saved('userSettings', uid))[0]?.unit, { timeout: 20000 }).toBe('kg');
  sawCrash(app);
});

test('a workout finished after a crash is saved once, and its draft is cleared', async ({ page, app }) => {
  const uid = await app.signIn(person('lifted'));
  await app.add('leg press');
  await app.box('w').fill('200');
  await app.box('r').fill('8');
  await app.check();
  await crash(page);
  await app.finish();
  await expect.poll(() => restarted(page), { timeout: 20000 }).toBe(true);
  await expect.poll(async () => (await saved('workouts', uid)).length).toBe(1);
  await expect.poll(() => app.draft()).toBe(null);
  await expect.poll(() => unsent(page)).toEqual([]);
  sawCrash(app);
});

test('something removed after a crash stays removed', async ({ page, app }) => {
  const uid = await app.signIn(person('gone'));
  const plum = `plum${uid}`;
  await put('nutritionLogs', { ownerId: uid, day: new Date().toLocaleDateString('en-CA'), label: 'My plum', calories: 105, protein: 1, carbs: 27, fat: 0, createdAt: 'long ago' }, plum);
  await app.tab('food');
  await expect(page.locator('[data-del-meal]')).toHaveCount(1);
  await crash(page);
  // The first save sets the crash off
  await tap(page, 0);
  await page.click(`[data-del-meal="${plum}"]`);
  await expect.poll(() => restarted(page), { timeout: 15000 }).toBe(true);
  await expect(page.locator(`[data-del-meal="${plum}"]`)).toHaveCount(0);
  await expect(page.locator('[data-del-meal]')).toHaveCount(1);
  await expect.poll(async () => { const all = await saved('nutritionLogs', uid); return all.length === 1 && all[0].createdAt !== 'long ago'; }).toBe(true);
  sawCrash(app);
});

test('what one person logged is never saved to someone else', async ({ page, app }) => {
  const name = person('first');
  const uid = await app.signIn(name);
  await page.evaluate((id) => localStorage.setItem(`kinetik.unsent.v1:${id}`, JSON.stringify([
    { id: 'a', path: 'nutritionLogs/unsentmeal' + id, data: { ownerId: id, day: new Date().toLocaleDateString('en-CA'), label: 'Oats', calories: 150, protein: 5, carbs: 27, fat: 3, createdAt: new Date().toISOString() } }
  ])), uid);
  await app.signOut();
  const other = await app.signIn(person('second'));
  await page.waitForTimeout(1000);
  expect(await saved('nutritionLogs', other)).toEqual([]);
  expect(await saved('nutritionLogs', uid)).toEqual([]);
  expect(await unsent(page)).toEqual([`kinetik.unsent.v1:${uid}`]);
  // Back in their own account, it is saved
  await app.signOut();
  await app.signIn(name);
  await expect.poll(() => labels(uid)).toEqual(['Oats']);
  await expect.poll(() => unsent(page)).toEqual([]);
});
