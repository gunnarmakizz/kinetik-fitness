import { test, expect, saved, put, lift, daysAgo, person } from './helpers.js';

const settingsOf = async (uid) => (await saved('userSettings', uid))[0];

test('log a workout without a plan', async ({ page, app }) => {
  const uid = await app.signIn(person('log'));
  await app.add('leg press');
  await app.box('w').fill('200');
  await app.box('r').fill('10');
  await app.check();
  await app.add('zz my own thing');
  await app.check(3);
  await app.finish();
  await expect(page.locator('#summary-dialog')).toBeVisible();
  const [w] = await saved('workouts', uid);
  expect(w.exercises).toEqual([{ id: 'leg_press', sets: [{ w: 200, r: 10 }] }, { id: 'Zz my own thing', sets: [{ w: 0, r: 8 }] }]);
  expect(await app.draft()).toBe(null);
});

test('a guest who signs in at Finish keeps their workout, check-in and kilograms', async ({ page, app }) => {
  await app.unit('kg');
  await page.reload();
  await expect(page.locator('#today-rec-list')).toContainText('kg');
  await page.click('[data-feel=push]');
  await page.click('#feel-submit-btn');
  await app.add('leg press');
  await app.box('w').fill('61.25');
  await app.check();
  const uid = await app.signIn(person('guest'));
  await expect(app.box('w')).toHaveValue('61.25');
  await app.finish();
  await expect(page.locator('#summary-dialog')).toBeVisible();
  expect((await saved('workouts', uid)).length).toBe(1);
  await expect.poll(async () => (await settingsOf(uid))?.unit).toBe('kg');
  expect(await page.evaluate((id) => Object.values(JSON.parse(localStorage.getItem(`kinetik.checkIns.v1:${id}`))), uid)).toEqual(['push']);
  expect(await page.evaluate(() => localStorage.getItem('kinetik.checkIns.v1'))).toBe(null);
});

test('starting a plan asks before replacing a workout', async ({ page, app }) => {
  await app.add('leg press');
  await app.check();
  const start = async () => { await app.tab('plans'); await page.locator('[data-start-routine]').nth(3).click(); };
  await start();
  await expect(page.locator('#replace-text')).toContainText('1 finished set.');
  await page.click('#replace-dialog [value=keep]');
  await expect(page.locator('.ex-card h3')).toHaveText(['Leg Press']);
  await start();
  await page.keyboard.press('Escape');
  expect((await app.draft()).exercises[0].id).toBe('leg_press');
  await start();
  await page.click('#replace-dialog [value=replace]');
  await expect(page.locator('#panel-workout')).toBeVisible();
  expect((await app.draft()).exercises.length).toBeGreaterThan(1);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('switching units mid-workout converts the boxes', async ({ page, app }) => {
  await app.add('leg press');
  await app.box('w').fill('135');
  await app.unit('kg');
  await expect(app.box('w')).toHaveValue('61');
  await app.box('w').fill('140');
  await app.unit('lb');
  await expect(app.box('w')).toHaveValue('308.5');
  await app.unit('kg');
  await expect(app.box('w')).toHaveValue('140');
  for (const kg of ['61.25', '11.25', '0.5', '97.75']) {
    await app.box('w').fill(kg);
    await app.unit('lb');
    await app.unit('kg');
    await expect(app.box('w')).toHaveValue(kg);
  }
});

test('two people on one phone stay separate', async ({ page, app }) => {
  const [nameA, nameB] = [person('a'), person('b')];
  const a = await app.signIn(nameA);
  await app.tab('food');
  await page.fill('#target-cal-input', '3500');
  await page.click('#target-form button');
  await expect.poll(async () => (await settingsOf(a))?.calorieTarget).toBe(3500);
  await app.unit('kg');
  await app.tab('today');
  await page.click('[data-feel=push]');
  await page.click('#feel-submit-btn');
  await app.add('leg press');
  await app.check();
  await app.signOut();
  await expect(page.locator('#workout-active')).toBeHidden();

  const b = await app.signIn(nameB);
  await app.tab('workout');
  await expect(page.locator('#workout-empty')).toBeVisible();
  await app.tab('today');
  await expect(page.locator('#strong-streak-text')).toContainText('4 Strong days');
  await page.click('[data-equip=db]');
  await expect.poll(async () => (await settingsOf(b))?.equip).toBe('db');
  expect(await settingsOf(b)).toMatchObject({ unit: 'lb', calorieTarget: 2200 });
  await app.signOut();

  await app.signIn(nameA);
  await app.tab('workout');
  await expect(page.locator('.ex-card h3')).toHaveText(['Leg Press']);
  await expect(page.locator('.set-head').first()).toContainText('kg');
  expect(await settingsOf(a)).toMatchObject({ unit: 'kg', calorieTarget: 3500 });
});

test('an offline finish goes to its owner, not the next person', async ({ page, app, context }) => {
  const nameA = person('offa');
  const a = await app.signIn(nameA);
  await app.add('leg press');
  await app.check();
  await context.setOffline(true);
  await app.finish();
  await expect(page.locator('#toast')).toContainText('kept on this phone');
  await app.signOut();
  await context.setOffline(false);
  const b = await app.signIn(person('offb'));
  expect(await app.draft()).toBe(null);
  await app.signOut();
  await app.signIn(nameA);
  await expect.poll(async () => (await saved('workouts', a)).length).toBe(1);
  await expect.poll(app.draft).toBe(null);
  expect((await saved('workouts', b)).length).toBe(0);
});

test('tapping a setting before settings load keeps saved goals', async ({ page, app, browser, site }) => {
  const name = person('early');
  const uid = await app.signIn(name);
  await put('userSettings', { ownerId: uid, unit: 'kg', weeklyGoal: 5, calorieTarget: 3500 }, uid);
  const other = await (await browser.newContext()).newPage();
  await other.goto(site.url);
  await other.evaluate(async (n) => { await window.__signIn(n); document.querySelector('[data-equip=db]').click(); }, name);
  await expect.poll(async () => (await settingsOf(uid)).equip).toBe('db');
  expect(await settingsOf(uid)).toMatchObject({ unit: 'kg', weeklyGoal: 5, calorieTarget: 3500 });
  await expect(other.locator('#today-rec-list')).toContainText('kg');
  await other.context().close();
});

test('settings show at once when reopened, even without signal', async ({ page, app, context }) => {
  const uid = await app.signIn(person('copy'));
  await app.unit('kg');
  await expect.poll(async () => (await settingsOf(uid))?.unit).toBe('kg');
  await page.route(/:8085/, (r) => r.abort());
  await page.reload();
  expect(await page.locator('#today-rec-list').innerText()).toContain('kg');
});

test('the same exercise added twice counts in full', async ({ page, app }) => {
  const uid = await app.signIn(person('twice'));
  await lift(uid, [['bench', [100, 5]], ['bench', [200, 5]]]);
  await app.tab('progress');
  await expect(page.locator('#e1rm-chart-wrap')).toContainText('233');
  await app.add('barbell bench');
  await expect(app.box('w')).toHaveValue('200');
});

test('plates use the weight just typed', async ({ page, app }) => {
  await app.add('barbell bench');
  await app.box('w').fill('225');
  await page.locator('.open-plate-btn').first().click();
  await expect(page.locator('#plate-target-input')).toHaveValue('225');
});

test('sets need reps, and finished sets are not removed by one tap', async ({ page, app }) => {
  await app.add('leg press');
  await app.box('r').fill('');
  await app.check();
  await expect(page.locator('#toast')).toHaveText('Enter your reps first');
  await expect(page.locator('#session-sets-count')).toHaveText('0/3');
  await app.box('r').fill('5');
  await app.check();
  await expect(page.locator('#session-sets-count')).toHaveText('1/3');
  await app.box('r').fill('');
  await app.box('w').click();
  await expect(page.locator('#session-sets-count')).toHaveText('0/3');
  await app.check(2);
  await page.click('[data-del-set]');
  await expect(page.locator('#session-sets-count')).toHaveText('1/3');
  await page.click('[data-del-set]');
  await expect(page.locator('#session-sets-count')).toHaveText('0/2');
  await page.click('[data-del-set]');
  await expect(page.locator('#session-sets-count')).toHaveText('0/1');
});

test('food takes decimals, keeps corrections and unsaved goals', async ({ page, app }) => {
  const uid = await app.signIn(person('food'));
  await app.tab('food');
  await page.fill('#target-cal-input', '2750');
  await page.fill('#meal-label', 'Stew');
  await page.fill('#meal-cal', '300.4');
  await page.fill('#meal-p', '12.5');
  await page.click('#meal-form [type=submit]');
  await expect(page.locator('#meal-list')).toContainText('Stew');
  await expect.poll(async () => (await saved('nutritionLogs', uid))[0]).toMatchObject({ calories: 300, protein: 13 });
  await expect(page.locator('#target-cal-input')).toHaveValue('2750');
  await page.fill('#meal-label', 'banana');
  await page.locator('.food-match').first().click();
  await page.fill('#meal-cal', '120');
  await page.click('#serving-more');
  await page.click('#serving-more');
  await expect(page.locator('#meal-cal')).toHaveValue('240');
});

test('weekly count, own exercises in plans, and lifts without weight', async ({ page, app }) => {
  const uid = await app.signIn(person('week'));
  const early = daysAgo(6);
  early.setHours(0, 5, 0, 0);
  await lift(uid, [['Sled push', [0, 20]]], early);
  await lift(uid, [['bench', [100, 5]]], daysAgo(7));
  await put('routines', { ownerId: uid, name: 'Mine', equip: 'gym', items: [{ id: 'Sled push', sets: 3, reps: 8 }] });
  await expect(page.locator('#week-count-text')).toHaveText('1/4');
  await expect(page.locator('#today-rec-list')).toContainText('Sled push');
  await app.tab('progress');
  await page.selectOption('#chart-exercise-select', 'Sled push');
  await expect(page.locator('#e1rm-chart-wrap')).toContainText('Most reps in one set');
  await expect(page.locator('#e1rm-chart-wrap')).toContainText('20');
});

test('changing the weekly goal does not rewrite a streak', async ({ page, site }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('seeded')) return;
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('en-CA'); };
    localStorage.setItem('seeded', '1');
    // Three rest days in a week, which a goal of 4 allows and a goal of 5 does not
    localStorage.setItem('kinetik.checkIns.v1', JSON.stringify({ [day(6)]: 'push', [day(5)]: 'push', [day(1)]: 'push', [day(0)]: 'push' }));
  });
  await page.goto(site.url);
  await expect(page.locator('#tab-plusultra')).toBeVisible();
  await page.selectOption('#weekly-goal-select', '5');
  await expect(page.locator('#tab-plusultra')).toBeVisible();
  await page.reload();
  await expect(page.locator('#tab-plusultra')).toBeVisible();
});

test('food logged after midnight goes to the new day', async ({ page, app }) => {
  const uid = await app.signIn(person('night'));
  await app.tab('food');
  await page.evaluate(() => {
    const Real = Date;
    const ahead = 86400000;
    window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + ahead); } static now() { return Real.now() + ahead; } };
  });
  await page.locator('[data-preset]').first().click();
  await expect.poll(async () => (await saved('nutritionLogs', uid))[0]?.day).toBe(daysAgo(-1).toLocaleDateString('en-CA'));
});

test('the spreadsheet uses the local day', async ({ browser, site }) => {
  const context = await browser.newContext({ timezoneId: 'America/New_York' });
  const page = await context.newPage();
  await page.goto(site.url);
  const uid = await page.evaluate((n) => window.__signIn(n), person('csv'));
  await lift(uid, [['bench', [100, 5]]], new Date('2026-12-28T01:30:00Z'));
  await page.click('#tab-progress');
  await expect(page.locator('#stat-total-workouts')).toHaveText('1');
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#export-csv-btn')]);
  const { readFileSync } = await import('node:fs');
  expect(readFileSync(await file.path(), 'utf8')).toContain('2026-12-27 20:30,Earlier,strength,Barbell Bench Press,100,5');
  await context.close();
});

test('deleting an account with an old sign-in asks Google first', async ({ page, app }) => {
  const name = person('old');
  const uid = await app.signIn(name);
  await lift(uid, [['bench', [100, 5]]]);
  // Make the session look an hour old
  await page.route(/securetoken.googleapis.com/, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    const parts = body.id_token.split('.');
    const claims = JSON.parse(Buffer.from(parts[1], 'base64url'));
    parts[1] = Buffer.from(JSON.stringify({ ...claims, auth_time: claims.iat - 3600 })).toString('base64url');
    body.id_token = body.access_token = parts.join('.');
    await route.fulfill({ response: res, json: body });
  });
  await app.tab('progress');
  await expect(page.locator('#stat-total-workouts')).toHaveText('1');
  const press = async () => { await page.click('#delete-account-btn'); await page.click('#delete-account-btn'); };
  // Stand in for the phone's Google account picker: first left open, then answered
  await page.evaluate(() => { window.Capacitor = { Plugins: { GoogleSignIn: { signIn: () => new Promise(() => {}) } } }; });
  await press();
  await expect(page.locator('#signin-dialog')).toBeVisible();
  await page.click('#signin-close');
  await expect(page.locator('#toast')).toHaveText('Account not deleted');
  expect((await saved('workouts', uid)).length).toBe(1);
  await expect(page.locator('#auth-btn')).toHaveText('Sign out');

  await page.evaluate((sub) => { window.Capacitor.Plugins.GoogleSignIn.signIn = async () => ({ idToken: JSON.stringify({ sub, email: `${sub}@example.com`, email_verified: true }) }); }, name);
  await press();
  await expect(page.locator('#toast')).toHaveText('Account deleted');
  expect((await saved('workouts', uid)).length).toBe(0);
});

test('deleting an account', async ({ page, app, context }) => {
  const uid = await app.signIn(person('gone'));
  await lift(uid, [['bench', [100, 5]]]);
  await app.unit('kg');
  await app.tab('today');
  await page.click('[data-feel=push]');
  await page.click('#feel-submit-btn');
  await app.tab('progress');
  await expect(page.locator('#stat-total-workouts')).toHaveText('1');
  const press = async () => { await page.click('#delete-account-btn'); await page.click('#delete-account-btn'); };

  // Offline, and with a sign-in Google considers too old: nothing may be lost
  await context.setOffline(true);
  await press();
  await expect(page.locator('#toast')).toContainText('Connect to the internet');
  await context.setOffline(false);
  await page.waitForTimeout(1000);
  expect((await saved('workouts', uid)).length).toBe(1);

  await press();
  await expect(page.locator('#toast')).toHaveText('Account deleted');
  await expect(page.locator('#auth-btn')).toHaveText('Sign in');
  for (const col of ['workouts', 'userSettings']) expect((await saved(col, uid)).length).toBe(0);
  expect(await page.evaluate((id) => Object.keys(localStorage).filter((k) => k.includes(id)), uid)).toEqual([]);
  await page.waitForTimeout(2000);
  expect((await saved('userSettings', uid)).length).toBe(0);
});
