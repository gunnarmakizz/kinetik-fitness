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
  await app.add('leg press');
  await app.check();
  await app.signOut();
  await expect(page.locator('#workout-active')).toBeHidden();

  const b = await app.signIn(nameB);
  await app.tab('workout');
  await expect(page.locator('#workout-empty')).toBeVisible();
  await app.tab('today');
  await expect(page.locator('#strong-streak-text')).toContainText('4 Strong days');
  await page.click('#settings-btn');
  await page.click('#settings-dialog [data-equip=bw]');
  await page.click('#settings-dialog .icon-close');
  await expect.poll(async () => (await settingsOf(b))?.equip).toBe('bw');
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
  await other.evaluate(async (n) => { await window.__signIn(n); document.querySelector('[data-equip=bw]').click(); }, name);
  await expect.poll(async () => (await settingsOf(uid)).equip).toBe('bw');
  expect(await settingsOf(uid)).toMatchObject({ unit: 'kg', weeklyGoal: 5, calorieTarget: 3500 });
  await expect(other.locator('[data-unit=kg]')).toHaveAttribute('aria-pressed', 'true');
  await other.context().close();
});

test('someone who had saved Dumbbells now sees Gym, with the dumbbell plans in it', async ({ page, app }) => {
  const uid = await app.signIn(person('olddb'));
  await put('userSettings', { ownerId: uid, equip: 'db', unit: 'lb', weeklyGoal: 4 }, uid);
  await page.reload();
  await app.tab('plans');
  await expect(page.locator('#panel-plans [data-equip=gym]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.plan-card', { hasText: 'Dumbbell Full Body' })).toBeVisible();
});

test('settings show at once when reopened, even without signal', async ({ page, app, context }) => {
  const uid = await app.signIn(person('copy'));
  await app.unit('kg');
  await expect.poll(async () => (await settingsOf(uid))?.unit).toBe('kg');
  await page.route(/:8085/, (r) => r.abort());
  await page.reload();
  expect(await page.locator('#today-rec-list').textContent()).toContain('kg');
});

test('the same exercise added twice counts in full', async ({ page, app }) => {
  const uid = await app.signIn(person('twice'));
  await lift(uid, [['bench', [100, 5]], ['bench', [200, 5]]]);
  await app.progress();
  await page.click('[data-lift=bench]');
  await expect(page.locator('#lift-facts')).toContainText('About 233 lb');
  await app.add('barbell bench');
  await expect(app.box('w')).toHaveValue('200');
});

test('plates use the weight just typed', async ({ page, app }) => {
  await app.add('barbell bench');
  await app.box('w').fill('225');
  await page.locator('.open-plate-btn').first().click();
  await expect(page.locator('#plate-target-input')).toHaveValue('225');
});

test('sets need reps, and a removed set can come back', async ({ page, app }) => {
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
  await expect(page.locator('#session-sets-count')).toHaveText('0/2');
  await page.click('#toast button');
  await expect(page.locator('#session-sets-count')).toHaveText('1/3');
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
  // The week starts on Monday, so Sunday belongs to the week before
  const monday = daysAgo((new Date().getDay() + 6) % 7);
  monday.setHours(0, 5, 0, 0);
  await lift(uid, [['Sled push', [0, 20]]], monday);
  await lift(uid, [['bench', [100, 5]]], new Date(monday.getTime() - 600000));
  await put('routines', { ownerId: uid, name: 'Mine', equip: 'gym', items: [{ id: 'Sled push', sets: 3, reps: 8 }] });
  await expect(page.locator('#week-count-text')).toHaveText('1 of 4');
  await expect(page.locator('#today-rec-list')).toContainText('Sled push');
  await app.progress();
  await expect(page.locator('[data-lift="Sled push"]')).toContainText('Most reps: 20');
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
  await page.click('#settings-btn');
  await page.selectOption('#weekly-goal-select', '5');
  await page.click('#settings-dialog .icon-close');
  await expect(page.locator('#tab-plusultra')).toBeVisible();
  await page.reload();
  await expect(page.locator('#tab-plusultra')).toBeVisible();
});

test('every kind of training has exercises, and common names find them', async ({ page, app }) => {
  const { EXERCISES, MUSCLES } = await import('../src/data.js');
  for (const key of ['id', 'name']) expect(new Set(EXERCISES.map((e) => e[key])).size).toBe(EXERCISES.length);
  // Each muscle has a choice with no equipment, with dumbbells and at the gym
  const gaps = MUSCLES.flatMap((m) => ['bw', 'db', 'gym'].filter((q) => !EXERCISES.some((e) => e.muscle === m && e.equip === q)).map((q) => `${m} ${q}`));
  expect(gaps).toEqual([]);
  await page.click('#own-workout-btn');
  const names = page.locator('#picker-list strong');
  for (const [text, name] of [['sit to stand', 'Chair Squat'], ['seated leg curl', 'Seated Leg Curl'], ['lying leg curl', 'Leg Curl'], ['ez bar curl', 'Barbell Curl'], ['one leg squat', 'Pistol Squat'], ['skipping', 'Jump Rope (jumps)'], ['beginner', 'Wall Push-Up']]) {
    await page.fill('#picker-search', text);
    await expect(names.first()).toHaveText(name);
  }
});

test('choosing Bodyweight shows plans and exercises for it, everywhere and next time', async ({ page, app }) => {
  const { EXERCISES, EX_MAP, BUILT_IN_ROUTINES, PLAN_GOALS } = await import('../src/data.js');
  const bodyweight = BUILT_IN_ROUTINES.filter((r) => r.equip === 'bw');
  // One for every goal, and none needs anything but a floor, a wall or a chair
  for (const g of PLAN_GOALS) expect(bodyweight.some((r) => r.goal === g.id)).toBe(true);
  for (const r of BUILT_IN_ROUTINES) for (const it of r.items) {
    expect(EX_MAP[it.id], it.id).toBeTruthy();
    if (r.equip === 'bw') expect([EX_MAP[it.id].equip, EX_MAP[it.id].needs], it.id).toEqual(['bw', undefined]);
    if (r.equip === 'db') expect(EX_MAP[it.id].equip, it.id).not.toBe('gym');
  }
  await app.tab('plans');
  const cards = page.locator('.plan-card');
  await expect(page.locator('#panel-plans [data-equip]')).toHaveText(['Gym', 'Bodyweight']);
  await expect(cards).toHaveCount(BUILT_IN_ROUTINES.length - bodyweight.length);
  await page.click('#panel-plans [data-equip=bw]');
  await expect(cards).toHaveCount(bodyweight.length);
  await app.tab('today');
  await expect(page.locator('#today-rec-meta')).toContainText('Bodyweight');
  await page.click('#own-workout-btn');
  const rows = page.locator('#picker-list [data-pick-ex]');
  await expect(rows).toHaveCount(EXERCISES.filter((e) => e.equip === 'bw').length);
  await expect(page.locator('[data-pick-ex=pullup]')).toContainText('needs a pull-up bar');
  // Typing still finds everything
  await page.fill('#picker-search', 'leg press');
  await expect(rows.first()).toContainText('Leg Press');
  await expect(page.locator('#picker-equip')).toBeHidden();
  await page.fill('#picker-search', '');
  await page.click('#picker-equip [data-equip=gym]');
  await expect(rows).toHaveCount(EXERCISES.length);
  await page.click('#picker-equip [data-equip=bw]');
  await page.reload();
  await app.tab('plans');
  await expect(page.locator('#panel-plans [data-equip=bw]')).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(bodyweight.length);
});

test('every goal, number of days and place makes a sound week', async () => {
  const { makeWeek, WEEK_DAYS } = await import('../src/week.js');
  const { EX_MAP, PLAN_GOALS } = await import('../src/data.js');
  for (const place of ['gym', 'bw']) for (const { id: goal } of PLAN_GOALS) for (const days of WEEK_DAYS) {
    const week = makeWeek(goal, days, place);
    const at = `${place} ${goal} ${days}`;
    expect(week, at).toHaveLength(days);
    expect(new Set(week.map((w) => w.name)).size, at).toBe(days);
    for (const w of week) {
      expect(w.items.length, at).toBeGreaterThanOrEqual(5);
      expect(new Set(w.items.map((i) => i.id)).size, `${at} ${w.name}`).toBe(w.items.length);
      for (const i of w.items) {
        expect(EX_MAP[i.id], i.id).toBeTruthy();
        if (place === 'bw') expect([EX_MAP[i.id].equip, EX_MAP[i.id].needs], i.id).toEqual(['bw', undefined]);
      }
    }
    // Two days that start alike are never back to back
    if (place === 'gym') for (let d = 1; d < days; d++) expect(week[d].items[0].id, at).not.toBe(week[d - 1].items[0].id);
  }
});

test('any two goals make a sound week, and the heavier one sets the main lifts', async () => {
  const { makeWeek, sortGoals, aboutMix, WEEK_DAYS } = await import('../src/week.js');
  const { EX_MAP, PLAN_GOALS } = await import('../src/data.js');
  for (const { id: a } of PLAN_GOALS) for (const { id: b } of PLAN_GOALS) {
    if (a === b) continue;
    for (const place of ['gym', 'bw']) {
      expect(aboutMix(a, b, place), `${a} ${b}`).toBe(aboutMix(b, a, place));
      for (const days of WEEK_DAYS) {
        const at = `${place} ${a} ${b} ${days}`;
        const week = makeWeek(a, days, place, b);
        expect(week, at).toEqual(makeWeek(b, days, place, a));
        expect(week, at).toHaveLength(days);
        for (const w of week) {
          expect(new Set(w.items.map((i) => i.id)).size, `${at} ${w.name}`).toBe(w.items.length);
          for (const i of w.items) {
            expect(EX_MAP[i.id], i.id).toBeTruthy();
            if (place === 'bw') expect([EX_MAP[i.id].equip, EX_MAP[i.id].needs], i.id).toEqual(['bw', undefined]);
          }
        }
      }
    }
  }
  expect(sortGoals(['endurance', 'strength'])).toEqual(['strength', 'endurance']);
  const reps = (goal, also) => makeWeek(goal, 3, 'gym', also)[0].items.map((i) => `${i.sets}x${i.reps}`);
  expect(reps('muscle', 'lose')).toEqual(['4x8', '4x8', '3x12', '3x12', '3x30', '2x30']);
  expect(reps('endurance', 'strength').slice(0, 3)).toEqual(['4x5', '4x5', '2x15']);
  expect(reps('muscle', 'nonsense')).toEqual(reps('muscle'));
});

test('two goals can be mixed in my week, changed and undone', async ({ page, app }) => {
  await app.tab('plans');
  await page.locator('[data-plan-week]:visible').first().click();
  const goal = (name) => page.locator('#week-goals').getByRole('button', { name, exact: true });
  const picked = page.locator('#week-goals [aria-pressed=true]');
  // Nothing is picked for you, so one tap means one goal
  await expect(picked).toHaveCount(0);
  await expect(page.locator('#week-save')).toBeDisabled();
  await goal('Lose weight').click();
  await expect(picked).toHaveText(['Lose weight']);
  await expect(page.locator('#week-mix')).toBeHidden();
  await goal('Build muscle').click();
  await expect(picked).toHaveText(['Build muscle', 'Lose weight']);
  await expect(page.locator('#week-mix')).toContainText('heart going');
  // A third takes the place of the one picked first
  await goal('Endurance').click();
  await expect(picked).toHaveText(['Build muscle', 'Endurance']);
  await goal('Endurance').click();
  await goal('Lose weight').click();
  await page.click('#week-save');
  await expect(page.locator('#week-card')).toContainText('Build muscle + Lose weight');
  await page.reload();
  await app.tab('plans');
  await expect(page.locator('#week-card')).toContainText('Build muscle + Lose weight');
  // Back to one goal, then undo
  await page.locator('[data-plan-week]:visible').first().click();
  await expect(picked).toHaveText(['Build muscle', 'Lose weight']);
  await goal('Lose weight').click();
  await page.click('#week-save');
  await expect(page.locator('#week-card')).not.toContainText('Lose weight');
  await page.locator('#toast button').click();
  await expect(page.locator('#week-card')).toContainText('Build muscle + Lose weight');
});

test('plans can show more than one goal at once', async ({ page, app }) => {
  await app.tab('plans');
  const chip = (id) => page.locator(`[data-plan-goal=${id}]`);
  const titles = page.locator('#plans-groups h3');
  await chip('muscle').click();
  await chip('lose').click();
  await expect(titles).toHaveText(['Build muscle', 'Lose weight']);
  await expect(chip('all')).toHaveAttribute('aria-pressed', 'false');
  await expect(chip('lose')).toBeFocused();
  await chip('muscle').click();
  await expect(titles).toHaveText(['Lose weight']);
  await chip('lose').click();
  await expect(chip('all')).toHaveAttribute('aria-pressed', 'true');
  await chip('mine').click();
  await chip('all').click();
  await expect(page.locator('#plans-filter-row [aria-pressed=true]')).toHaveText(['All']);
});

const planWeek = async (page, goal, days, place) => {
  await page.locator('[data-plan-week]:visible').first().click();
  // Goals add up, so the ones already picked come off first
  await page.locator('#week-goals').evaluate((el) => el.querySelectorAll('[aria-pressed=true]').forEach((b) => b.click()));
  for (const name of [goal, days, place]) await page.locator('#week-dialog').getByRole('button', { name, exact: true }).click();
  await page.click('#week-save');
};
const finishOne = async (page, app) => { await app.check(0); await page.click('#finish-session-btn'); await page.locator('#summary-dialog button').last().click(); };

test('my week moves on when a workout is saved, starts over at the end, and survives a reload', async ({ page, app }) => {
  await app.signIn(person('week'));
  await expect(page.locator('#week-invite')).toBeVisible();
  await planWeek(page, 'Get stronger', '2', 'Bodyweight');
  await expect(page.locator('#week-invite')).toBeHidden();
  await expect(page.locator('#week-count-text')).toHaveText('0 of 2');
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 1 of 2');
  await expect(page.locator('#today-rec-title')).toHaveText('Full Body 1');
  // Throwing a workout away does not count
  await page.click('#start-rec-btn');
  await page.click('#discard-session-btn');
  await page.click('#discard-session-btn');
  await expect.poll(app.draft).toBe(null);
  await app.tab('today');
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 1 of 2');
  await page.click('#start-rec-btn');
  await expect(page.locator('#workout-active')).toBeVisible();
  expect((await app.draft()).week.day).toBe(0);
  await finishOne(page, app);
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 2 of 2');
  await page.reload();
  await expect(page.locator('#today-rec-title')).toHaveText('Full Body 2');
  await page.click('#swap-plan-btn');
  await expect(page.locator('.week-num.done')).toHaveCount(1);
  await expect(page.locator('.week-list li').nth(1)).toContainText('Up next');
  // A plan from outside the week is saved, and the week waits
  await page.locator('.plan-card', { hasText: 'Bodyweight Starter' }).locator('[data-start-routine]').click();
  await finishOne(page, app);
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 2 of 2');
  await page.click('#start-rec-btn');
  await finishOne(page, app);
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 1 of 2');
});

test('my week moves on once a workout finished without signal is saved', async ({ page, app, context }) => {
  const uid = await app.signIn(person('weekoff'));
  await planWeek(page, 'Build muscle', '3', 'Bodyweight');
  await page.click('#start-rec-btn');
  await app.check(0);
  await context.setOffline(true);
  await app.finish();
  await expect(page.locator('#toast')).toContainText('kept on this phone');
  await context.setOffline(false);
  await expect.poll(app.draft).toBe(null);
  await app.tab('today');
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 2 of 3');
  expect((await saved('workouts', uid)).length).toBe(1);
});

test('changing my week, undoing it, and turning it off', async ({ page, app }) => {
  await planWeek(page, 'Build muscle', '4', 'Gym');
  await app.tab('plans');
  await expect(page.locator('#week-card')).toContainText('Build muscle · 4 days · Gym');
  await expect(page.locator('.week-list strong')).toHaveText(['Upper Body 1', 'Lower Body 1', 'Upper Body 2', 'Lower Body 2']);
  await page.locator('.week-list button').nth(1).click();
  await expect(page.locator('#plan-title')).toHaveText('Lower Body 1');
  await expect(page.locator('#plan-lifts [data-guide]')).toHaveCount(5);
  await page.keyboard.press('Escape');
  await planWeek(page, 'Lose weight', '6', 'Bodyweight');
  await expect(page.locator('#week-card')).toContainText('Lose weight · 6 days · Bodyweight');
  await page.click('#toast button');
  await expect(page.locator('#week-card')).toContainText('Build muscle · 4 days · Gym');
  // The weekly goal in Settings is the same number
  await page.click('#settings-btn');
  await page.selectOption('#weekly-goal-select', '3');
  await page.click('#settings-dialog .icon-close');
  await expect(page.locator('.week-list strong')).toHaveText(['Full Body 1', 'Full Body 2', 'Full Body 3']);
  await page.click('#week-card [data-plan-week]');
  await page.click('#week-stop');
  await expect(page.locator('#week-card .week-list')).toHaveCount(0);
  await app.tab('today');
  await expect(page.locator('#swap-plan-btn')).toHaveText('Next plan');
  await expect(page.locator('#week-invite')).toBeHidden();
});

test('not now puts the invitation away, and a guest week moves to the account', async ({ page, app }) => {
  await page.click('#week-later');
  await expect(page.locator('#week-invite')).toBeHidden();
  await page.reload();
  await expect(page.locator('#own-workout-btn')).toBeVisible();
  await expect(page.locator('#week-invite')).toBeHidden();
  await app.tab('plans');
  await planWeek(page, 'Endurance', '3', 'Gym');
  await app.tab('today');
  await app.signIn(person('guestweek'));
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 1 of 3');
  await app.signOut();
  await expect(page.locator('#today-mode-label')).toHaveText('Up next');
});

test('my week keeps the reps of the goal and fits the weight to them', async ({ page, app }) => {
  const uid = await app.signIn(person('fitreps'));
  await lift(uid, [['bench', [100, 12]], ['row', [100, 5]]], new Date());
  await expect(page.locator('#week-count-text')).toHaveText('1 of 4');
  await planWeek(page, 'Get stronger', '4', 'Gym');
  const bench = page.locator('#today-rec-list > div', { hasText: 'Barbell Bench Press' });
  await page.click('.rec-details summary');
  // 100 for 12 is about 120 for 5; 100 for 5 stays as it was
  await expect(bench).toContainText('4 × 120 lb × 5');
  await expect(page.locator('#today-rec-list > div', { hasText: 'Barbell Bent-Over Row' })).toContainText('4 × 100 lb × 5');
  await page.click('#start-rec-btn');
  expect((await app.draft()).exercises[0].sets[0]).toMatchObject({ w: 120, r: 5 });
});

test('build my own week from Kinetik plans and a new plan of your own', async ({ page, app }) => {
  const uid = await app.signIn(person('ownweek'));
  await page.click('#week-invite [data-plan-week]');
  await page.locator('#week-days').getByRole('button', { name: '3', exact: true }).click();
  await page.click('#week-own');
  await expect(page.locator('#own-list li')).toHaveCount(3);
  await page.click('#own-days [value="2"]');
  // Every workout has to be chosen first
  await page.click('#own-save');
  await expect(page.locator('#toast')).toContainText('Choose workout 1 first');
  await page.click('[data-own-day="0"]');
  await page.click('[data-choose-place="bw"]');
  await page.locator('#choose-list button', { hasText: 'Bodyweight Starter' }).first().click();
  await expect(page.locator('#own-list li').first()).toContainText('Kinetik plan');
  await page.click('[data-own-day="1"]');
  await page.click('#choose-new');
  await page.fill('#routine-name-input', 'Leg <b>day</b>');
  await page.fill('#plan-search', 'leg press');
  await page.locator('#plan-matches [data-pick-ex]').first().click();
  await page.click('#routine-form [type="submit"]');
  await expect(page.locator('#choose-dialog')).toBeHidden();
  await expect(page.locator('#own-list li').nth(1)).toContainText('Leg <b>day</b>');
  await expect(page.locator('#own-list li').nth(1)).toContainText('Your plan · 1 exercise');
  await page.click('#own-save');
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 1 of 2');
  await expect(page.locator('#today-rec-title')).toHaveText('Bodyweight Starter');
  await expect(page.locator('#week-count-text')).toHaveText('0 of 2');
  await page.click('#start-rec-btn');
  await finishOne(page, app);
  await expect(page.locator('#today-rec-title')).toHaveText('Leg <b>day</b>');
  await page.reload();
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 2 of 2');
  await expect.poll(async () => (await saved('routines', uid)).length).toBe(1);

  // Editing the plan changes the week, and deleting it leaves the week whole
  await app.tab('plans');
  await expect(page.locator('#week-card')).toContainText('Built by you · 2 workouts');
  await page.locator('.week-list button[data-open-plan]').nth(1).click();
  await page.click('#plan-edit');
  await page.fill('#routine-name-input', 'Big leg day');
  await page.click('#routine-form [type="submit"]');
  await expect(page.locator('#week-card strong').nth(1)).toHaveText('Big leg day');
  await page.locator('.week-list button[data-open-plan]').nth(1).click();
  await page.click('#plan-edit');
  await page.click('#delete-plan-btn');
  await expect.poll(async () => (await saved('routines', uid)).length).toBe(0);
  await page.reload();
  await expect(page.locator('#week-card strong').nth(1)).toHaveText('Big leg day');
  await app.tab('today');
  await page.click('#start-rec-btn');
  await finishOne(page, app);
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 1 of 2');
});

test('swapping one workout of a Kinetik week keeps the rest, and the week can go back', async ({ page, app }) => {
  await planWeek(page, 'Get stronger', '4', 'Gym');
  await page.evaluate(() => { const k = 'kinetik.week.v1'; localStorage[k] = JSON.stringify({ ...JSON.parse(localStorage[k]), done: [0] }); });
  await page.reload();
  await app.tab('plans');
  await page.click('#week-card [data-plan-week]');
  await page.click('#week-own');
  await expect(page.locator('#own-list strong')).toHaveText(['Upper Body 1', 'Lower Body 1', 'Upper Body 2', 'Lower Body 2']);
  await page.click('[data-own-day="3"]');
  const pick = page.locator('#choose-list [data-choose]').first();
  const name = await pick.locator('strong').textContent();
  await pick.click();
  await page.click('#own-save');
  await expect(page.locator('#week-card .week-list strong')).toHaveText(['Upper Body 1', 'Lower Body 1', 'Upper Body 2', name]);
  await expect(page.locator('.week-num.done')).toHaveCount(1);
  // The weekly goal in Settings does not cut a week someone built
  await page.click('#settings-btn');
  await page.selectOption('#weekly-goal-select', '2');
  await page.click('#settings-dialog .icon-close');
  await expect(page.locator('#week-card .week-list li')).toHaveCount(4);
  await app.tab('today');
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 2 of 4');
  await page.click('#start-rec-btn');
  expect((await app.draft()).exercises[0].sets[0].r).toBe(5);
  await app.tab('plans');
  await page.click('#week-card [data-plan-week]');
  await page.click('#own-auto');
  await page.locator('#week-goals').getByRole('button', { name: 'Build muscle', exact: true }).click();
  await page.click('#week-save');
  await expect(page.locator('#week-card')).toContainText('Build muscle · 2 days · Gym');
  await page.click('#toast button');
  await expect(page.locator('#week-card')).toContainText('Built by you · 4 workouts');
  await page.click('#week-card [data-plan-week]');
  await page.click('#own-stop');
  await expect(page.locator('#week-card .week-list')).toHaveCount(0);
});

const secondPhone = async (browser, site, name) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(site.url);
  if (name) await page.evaluate((n) => window.__signIn(n), name);
  return page;
};
const weekOf = async (uid) => { const text = (await settingsOf(uid))?.week; return text === undefined ? undefined : JSON.parse(text); };
const phoneWeek = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(`kinetik.week.v1:${localStorage.getItem('kinetik.account.v1')}`)));

test('my week follows the account to another phone, both ways', async ({ page, app, browser, site }) => {
  const name = person('sync');
  const uid = await app.signIn(name);
  await planWeek(page, 'Get stronger', '3', 'Bodyweight');
  await expect.poll(async () => (await weekOf(uid))?.goal).toBe('strength');
  await page.click('#start-rec-btn');
  await finishOne(page, app);
  await expect.poll(async () => (await weekOf(uid)).done).toEqual([0]);

  const other = await secondPhone(browser, site, name);
  await expect(other.locator('#today-mode-label')).toHaveText('Workout 2 of 3');
  await expect(other.locator('#week-invite')).toBeHidden();
  // A change on the new phone shows on the first one
  await other.click('#tab-plans');
  await planWeek(other, 'Lose weight', '2', 'Gym');
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 1 of 2');
  await other.click('#toast button');
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 2 of 3');
  await page.click('#swap-plan-btn');
  await page.click('#week-card [data-plan-week]');
  await page.click('#week-stop');
  await expect(other.locator('#today-mode-label')).toHaveText('Up next');
  expect(await settingsOf(uid)).toMatchObject({ unit: 'lb', weeklyGoal: 3, equip: 'bw' });
  await other.context().close();
});

test('the largest week someone can build is saved to the account', async ({ page, app }) => {
  const uid = await app.signIn(person('bigweek'));
  await page.evaluate(() => {
    const items = Array.from({ length: 40 }, () => ({ id: '"'.repeat(60), sets: 20, reps: 500 }));
    const own = Array.from({ length: 6 }, () => ({ plan: 'x'.repeat(20), name: '"'.repeat(80), equip: 'gym', items }));
    localStorage.setItem(`kinetik.week.v1:${localStorage.getItem('kinetik.account.v1')}`, JSON.stringify({ id: 1, own, done: [0, 1, 2, 3, 4] }));
  });
  await page.reload();
  // A week from before this version moves up by itself, once the server has said it has none
  await expect.poll(async () => (await weekOf(uid))?.own?.length, { timeout: 20000 }).toBe(6);
  await app.unit('kg');
  await expect.poll(async () => (await settingsOf(uid)).unit).toBe('kg');
});

test('settings and week are saved again in full if the saved ones disappear', async ({ page, app }) => {
  const uid = await app.signIn(person('gone'));
  await planWeek(page, 'Endurance', '3', 'Gym');
  await expect.poll(async () => (await weekOf(uid))?.goal).toBe('endurance');
  await fetch(`http://localhost:8085/v1/projects/brilliant-text-14flp/databases/kinetik-fitness-db/documents/userSettings/${uid}`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  await expect.poll(async () => (await weekOf(uid))?.goal).toBe('endurance');
  await app.unit('kg');
  await expect.poll(async () => (await settingsOf(uid)).unit).toBe('kg');
  expect(await settingsOf(uid)).toMatchObject({ weeklyGoal: 3, equip: 'gym' });
});

test('the week in the account wins over one made before signing in', async ({ page, app, browser, site }) => {
  const name = person('wins');
  const uid = await app.signIn(name);
  await planWeek(page, 'Endurance', '5', 'Gym');
  await expect.poll(async () => (await weekOf(uid))?.goal).toBe('endurance');
  const other = await secondPhone(browser, site);
  await planWeek(other, 'Build muscle', '2', 'Gym');
  await other.evaluate((n) => window.__signIn(n), name);
  await expect(other.locator('#toast')).toContainText('Showing the week saved to your account');
  await expect(other.locator('#today-mode-label')).toHaveText('Workout 1 of 5');
  expect((await weekOf(uid)).goal).toBe('endurance');
  await other.context().close();
});

test('a workout finished without signal does not bring back an old week', async ({ page, app }) => {
  const uid = await app.signIn(person('stale'));
  await planWeek(page, 'Build muscle', '3', 'Gym');
  await expect.poll(async () => (await weekOf(uid))?.goal).toBe('muscle');
  const old = await phoneWeek(page);
  // The phone has heard that its week is saved, so it has nothing left to send
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('weekPending')))).toEqual([]);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem(`kinetik.settings.v1:${localStorage.getItem('kinetik.account.v1')}`)).pending)).toEqual({});
  // The day count is sent after the week. Closing before it arrives would send it again, over the newer one.
  await page.evaluate(() => window.__allSaved());
  // Meanwhile another phone started a new week, and this one was closed with progress not sent yet
  const newer = { id: old.id + 5, goal: 'lose', done: [0, 1] };
  await page.goto('about:blank');
  await put('userSettings', { ownerId: uid, unit: 'lb', weeklyGoal: 4, equip: 'gym', week: JSON.stringify(newer) }, uid);
  await page.goBack();
  await page.evaluate((w) => {
    const id = localStorage.getItem('kinetik.account.v1');
    localStorage.setItem(`kinetik.week.v1:${id}`, JSON.stringify({ ...w, done: [0] }));
    localStorage.setItem(`kinetik.weekPending.v1:${id}`, 'done');
  }, old);
  await page.reload();
  await expect(page.locator('#today-mode-label')).toHaveText('Workout 3 of 4');
  expect(await weekOf(uid)).toEqual(newer);
  // A newer app's week that this one cannot read is left alone
  await put('userSettings', { ownerId: uid, unit: 'lb', weeklyGoal: 4, equip: 'gym', week: '{"v":9}' }, uid);
  await page.reload();
  await expect(page.locator('#auth-btn')).toHaveText('Sign out');
  await app.unit('kg');
  await expect.poll(async () => (await settingsOf(uid)).unit).toBe('kg');
  expect((await settingsOf(uid)).week).toBe('{"v":9}');
});

test('food list has sound numbers, and everyday words find it', async ({ page, app }) => {
  const { FOODS } = await import('../src/foods.js');
  expect(FOODS.length).toBeGreaterThan(1300);
  expect(new Set(FOODS.map((f) => `${f.name}|${f.serving}`)).size).toBe(FOODS.length);
  // Parentheses hold the serving in a logged name, and saved names stop at 80 letters
  expect(FOODS.filter((f) => /[()]/.test(f.name + f.serving) || `${f.name} (0.5 × ${f.serving})`.length > 80).map((f) => f.name)).toEqual([]);
  // Alcohol has calories of its own
  const off = FOODS.filter((f) => !/beer|wine|vodka|hard |alcohol/i.test(`${f.name} ${f.also}`) && Math.abs(4 * f.protein + 4 * f.carbs + 9 * f.fat - f.calories) > Math.max(25, f.calories * 0.25));
  expect(off.map((f) => f.name)).toEqual([]);
  await app.tab('food');
  for (const [text, name] of [['rice', 'White rice'], ['mac n cheese', 'Macaroni and cheese'], ['pb&j', 'Peanut butter and jelly sandwich'], ['eggs', 'Egg'], ['ham', 'Ham, deli sliced'], ['tofu', 'Tofu, firm'],
    ['chicken', 'Chicken breast'], ['milk', 'Whole milk'], ['coffee', 'Coffee, black'], ['steak', 'Sirloin steak'], ['ground beef', 'Ground beef, 80% lean'],
    ['basmati', 'Basmati rice'], ['jasmine rice', 'Jasmine rice'], ['penne', 'Pasta'], ['pot roast', 'Pot roast'], ['skyr', 'Skyr, plain'], ['seltzer water', 'Sparkling water'],
    ['pecan pie', 'Pecan pie'], ['gouda', 'Gouda'], ['arugula', 'Arugula'], ['naan garlic', 'Garlic naan'], ['ramen bowl', 'Ramen bowl, restaurant'], ['big mac', 'Big Mac'],
    ['tzatziki', 'Tzatziki'], ['chickpea pasta', 'Chickpea pasta'], ['pepsi', 'Cola'], ['keto bread', 'Low carb bread'], ['dolma', 'Stuffed grape leaves'], ['quest bar', 'Quest bar']]) {
    await page.fill('#meal-label', text);
    await expect(page.locator('.food-match strong').first()).toHaveText(name);
  }
  await page.fill('#meal-label', 'chicken nugget');
  await page.locator('.food-match').first().click();
  await expect(page.locator('#meal-cal')).toHaveValue('295');
  await expect(page.locator('#serving-size')).toHaveText('6 nuggets');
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
  await page.click('#week-card-today');
  await expect(page.locator('[data-past]')).toHaveCount(1);
  await page.click('#settings-btn');
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#export-csv-btn')]);
  const { readFileSync } = await import('node:fs');
  expect(readFileSync(await file.path(), 'utf8')).toContain('2026-12-27 20:30,Earlier,strength,Barbell Bench Press,100,5');
  await context.close();
});

test('deleting an account with an old sign-in asks Google first', async ({ page, app }) => {
  const name = person('old');
  const uid = await app.signIn(name);
  await lift(uid, [['bench', [100, 5]]]);
  // Make the session look an hour old, inside the page so that no request can slip past
  await page.evaluate(() => {
    const realFetch = window.fetch;
    window.fetch = async (...args) => {
      const res = await realFetch(...args);
      if (!String(args[0]?.url || args[0]).includes('securetoken.googleapis.com')) return res;
      const body = await res.json();
      const [head, claims, sign] = body.id_token.split('.');
      const old = JSON.parse(atob(claims.replace(/-/g, '+').replace(/_/g, '/')));
      old.auth_time = old.iat - 3600;
      body.id_token = body.access_token = [head, btoa(JSON.stringify(old)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), sign].join('.');
      window.madeOld = true;
      return new Response(JSON.stringify(body), { status: res.status, headers: { 'content-type': 'application/json' } });
    };
  });
  await app.progress();
  await expect(page.locator('[data-past]')).toHaveCount(1);
  await app.settings();
  const press = async () => { await page.click('#delete-account-btn'); await page.click('#delete-account-btn'); };
  // Stand in for the phone's Google account picker: first left open, then answered
  await page.evaluate(() => { window.Capacitor = { Plugins: { GoogleSignIn: { signIn: () => new Promise(() => {}) } } }; });
  await press();
  await expect(page.locator('#signin-dialog')).toBeVisible();
  expect(await page.evaluate(() => window.madeOld)).toBe(true);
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
  await app.progress();
  await expect(page.locator('[data-past]')).toHaveCount(1);
  await app.settings();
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

test('tapping a feeling checks in, and Undo takes it back', async ({ page, app }) => {
  const pressed = page.locator('[data-feel][aria-pressed=true]');
  await expect(pressed).toHaveCount(0);
  await page.click('[data-feel=push]');
  await expect(pressed).toHaveText('Strong');
  await page.click('#toast button');
  await expect(pressed).toHaveCount(0);
  await page.click('[data-feel=push]');
  // Ending a streak takes a second tap
  await page.click('[data-feel=normal]');
  await expect(pressed).toHaveText('Strong');
  await expect(page.locator('#feel-feedback')).toContainText('Tap Good again');
  await page.click('[data-feel=normal]');
  await expect(pressed).toHaveText('Good');
  await page.reload();
  await expect(pressed).toHaveText('Good');
});

test('finished exercises fold, show last time, and come back after removal', async ({ page, app }) => {
  const uid = await app.signIn(person('fold'));
  await lift(uid, [['leg_press', [200, 10], [200, 9], [210, 8]]]);
  await app.add('leg press');
  await expect(page.locator('.last-time')).toHaveText('Last time: 200 × 10, 9 · 210 × 8');
  await app.add('lateral raise');
  for (let i = 0; i < 3; i++) await app.check(i);
  await expect(page.locator('.ex-fold')).toContainText('3 sets · best 200 × 10');
  await expect(page.locator('.ex-card h3')).toHaveText(['Lateral Raise']);
  await page.click('.ex-fold');
  await expect(page.locator('.ex-card')).toHaveCount(2);
  await page.click('[data-fold-ex]');
  await expect(page.locator('.ex-fold')).toHaveCount(1);
  await page.click('[data-rm-ex]');
  await expect(page.locator('.ex-card')).toHaveCount(0);
  await page.click('#toast button');
  await expect(page.locator('.ex-card h3')).toHaveText(['Lateral Raise']);
  expect((await app.draft()).exercises.map((e) => e.id)).toEqual(['leg_press', 'lat_raise']);
});

test('usual foods add in one tap, and removing one can be undone', async ({ page, app }) => {
  const uid = await app.signIn(person('usual'));
  const log = (label, calories) => put('nutritionLogs', { ownerId: uid, day: daysAgo(1).toLocaleDateString('en-CA'), label, calories, protein: 30, carbs: 0, fat: 11, createdAt: daysAgo(1).toISOString() });
  await log('Banana', 105);
  await log('Ground beef, 90% lean (4 oz cooked)', 245);
  await log('Ground beef, 90% lean (4 oz cooked)', 245);
  await app.tab('food');
  const first = page.locator('#usual-list > div').first();
  await expect(first).toContainText('Ground beef, 90% lean');
  await expect(first).toContainText('4 oz cooked · 245 calories · 30g protein');
  await first.locator('[data-preset]').click();
  await expect(page.locator('#cal-headline')).toHaveText('1,955 calories left');
  const today = async () => (await saved('nutritionLogs', uid)).filter((m) => m.day === daysAgo(0).toLocaleDateString('en-CA'));
  await expect.poll(async () => (await today()).length).toBe(1);
  const [before] = await today();
  await page.click('[data-del-meal]');
  await expect(page.locator('#toast')).toContainText('removed');
  await expect.poll(async () => (await today()).length).toBe(0);
  await page.click('#toast button');
  await expect.poll(async () => (await today())[0]).toEqual(before);
  // Typing swaps the usual foods for the form
  await page.fill('#meal-label', 'soup');
  await expect(page.locator('#usual-foods')).toBeHidden();
  await expect(page.locator('#meal-cal')).toBeVisible();
  await page.click('#meal-clear');
  await expect(page.locator('#usual-foods')).toBeVisible();
  await expect(page.locator('#meal-cal')).toBeHidden();
});

test('a slow save never takes over the Undo of a removal', async ({ page, app, context }) => {
  await app.signIn(person('slow'));
  await app.tab('food');
  await context.setOffline(true);
  await page.locator('[data-preset]').first().click();
  await page.click('[data-del-meal]');
  await expect(page.locator('#toast')).toContainText('removed');
  await context.setOffline(false);
  // Longer than the wait before "Saved on this phone"
  await page.waitForTimeout(3600);
  await expect(page.locator('#toast')).toContainText('removed');
  await page.click('#toast button');
  await expect(page.locator('#meal-list')).toContainText('Protein Shake');
  await expect(page.locator('#cal-headline')).toHaveText('2,017 calories left');
});

test('open a past workout, do it again, remove it and undo', async ({ page, app }) => {
  const uid = await app.signIn(person('past'));
  await lift(uid, [['bench', [185, 8], [185, 7]], ['Sled push', [0, 20]]]);
  await app.progress();
  await page.click('[data-past]');
  await expect(page.locator('#past-list')).toContainText('185 lb × 8, 7');
  await expect(page.locator('#past-list')).toContainText('20 reps');
  await page.click('#past-again');
  await expect(page.locator('#session-sets-count')).toHaveText('0/3');
  await expect(app.box('w')).toHaveValue('185');
  // Doing it again never replaces a workout without asking
  await app.progress();
  await page.click('[data-past]');
  await page.click('#past-again');
  await expect(page.locator('#replace-dialog')).toBeVisible();
  await page.click('#replace-dialog [value=keep]');
  await app.progress();
  const [before] = await saved('workouts', uid);
  await page.click('[data-past]');
  await page.click('#past-remove');
  await expect.poll(async () => (await saved('workouts', uid)).length).toBe(0);
  await page.click('#toast button');
  await expect.poll(async () => (await saved('workouts', uid))[0]).toEqual(before);
});

test('build, reorder, edit, delete and restore a plan', async ({ page, app }) => {
  const uid = await app.signIn(person('plan'));
  const plans = () => saved('routines', uid);
  await app.tab('plans');
  await page.click('#open-routine-builder');
  await page.fill('#routine-name-input', 'Arms day');
  for (const text of ['dumbbell curl', 'pushup', 'zz own move']) {
    await page.fill('#plan-search', text);
    await page.keyboard.press('Enter');
  }
  const rows = page.locator('[data-plan-row]');
  await expect(rows).toHaveCount(3);
  await page.click('[data-plan-more="0"]');
  // Drag the last one to the top
  const from = await rows.nth(2).locator('[data-plan-drag]').boundingBox();
  const to = await rows.nth(0).boundingBox();
  await page.mouse.move(from.x + 10, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, to.y + 60, { steps: 12 });
  await page.mouse.move(from.x + 10, to.y + 2, { steps: 12 });
  await page.mouse.up();
  await expect(rows.first()).toContainText('Zz own move');
  await page.click('#routine-form [type=submit]');
  await expect(page.locator('#routine-dialog')).toBeHidden();
  await expect.poll(async () => (await plans()).length).toBe(1);
  const [made] = await plans();
  expect(made.items.map((i) => i.sets)).toEqual([3, 4, 3]);
  expect(made.items[0].id).toBe('Zz own move');
  expect(made.equip).toBe('db');

  await page.click('[data-edit-routine]');
  await page.fill('#routine-name-input', 'Arm day');
  await rows.first().locator('[data-plan-drag]').focus();
  await page.keyboard.press('ArrowDown');
  for (let i = 0; i < 3; i++) await page.click('[data-plan-less="2"]');
  await expect(rows).toHaveCount(2);
  await page.click('#routine-form [type=submit]');
  await expect.poll(async () => (await plans())[0].name).toBe('Arm day');
  const [edited] = await plans();
  expect(edited.items.map((i) => i.id)).toEqual([made.items[1].id, 'Zz own move']);
  expect(edited.createdAt).toBe(made.createdAt);

  await page.click('[data-edit-routine]');
  await page.click('#delete-plan-btn');
  await expect.poll(async () => (await plans()).length).toBe(0);
  await page.click('#toast button');
  await expect.poll(async () => (await plans())[0]).toEqual(edited);
});

test('cardio logs with a time, without one, and can be undone', async ({ page, app }) => {
  const uid = await app.signIn(person('cardio'));
  const log = async (name, minutes) => {
    await app.tab('today');
    await page.click('#open-cardio');
    await expect(page.locator('#cardio-minutes')).toHaveValue('');
    await page.click(`[data-cardio=${name}]`);
    await page.fill('#cardio-minutes', minutes);
    await page.click('#cardio-save');
  };
  await page.click('#open-cardio');
  await expect(page.locator('#cardio-save')).toHaveText('Log run');
  const half = page.locator('[data-minutes="30"]');
  await half.click();
  await expect(page.locator('#cardio-minutes')).toHaveValue('30');
  await expect(half).toHaveAttribute('aria-pressed', 'true');
  await half.click();
  await expect(page.locator('#cardio-minutes')).toHaveValue('');
  await half.click();
  await page.click('#cardio-save');
  await expect(page.locator('#toast')).toContainText('Logged Run, 30 minutes');
  const all = () => saved('workouts', uid);
  expect((await all()).map((w) => [w.name, w.durationSec, w.type])).toEqual([['Run', 1800, 'cardio']]);
  await page.click('#toast button');
  await expect.poll(async () => (await all()).length).toBe(0);

  await log('Walk', '');
  await expect(page.locator('#toast')).toContainText('Logged Walk');
  await log('Bike', '61');
  await expect(page.locator('#toast')).toContainText('Logged Bike, 1 hour 1 minute');
  // More than a day is not accepted
  await log('Stretch', '1441');
  await expect(page.locator('#cardio-dialog')).toBeVisible();
  expect((await all()).length).toBe(2);
  await page.keyboard.press('Escape');

  await app.progress();
  await expect(page.locator('[data-past]').nth(0)).toContainText('1 hour 1 minute');
  await expect(page.locator('[data-past]').nth(1)).toContainText('· Cardio');
  await page.locator('[data-past]').first().click();
  await expect(page.locator('#past-date')).toContainText('· 1 hour 1 minute');
  await page.keyboard.press('Escape');
  await app.settings();
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#export-csv-btn')]);
  const { readFileSync } = await import('node:fs');
  const csv = readFileSync(await file.path(), 'utf8');
  expect(csv).toMatch(/,Bike,cardio,,0,0,61/);
  expect(csv).toMatch(/,Walk,cardio,,0,0,(\n|$)/);
});

test('a guest who logs cardio keeps the time if they close sign-in', async ({ page, app }) => {
  await page.click('#open-cardio');
  await page.fill('#cardio-minutes', '25');
  await page.click('#cardio-save');
  await expect(page.locator('#signin-dialog')).toBeVisible();
  await page.click('#signin-close');
  await page.click('#open-cardio');
  await expect(page.locator('#cardio-minutes')).toHaveValue('25');
});

test('Show me acts out the exercise and can be paused', async ({ page, app }) => {
  await app.add('overhead press');
  await app.add('zz own move');
  // Only built-in exercises have a guide
  await expect(page.locator('[data-guide]')).toHaveCount(1);
  await page.click('[data-guide=ohp]');
  await expect(page.locator('#guide-title')).toHaveText('Overhead Press');
  await expect(page.locator('#guide-steps li')).toHaveCount(3);
  const drawing = () => page.locator('#guide-art').innerHTML();
  const first = await drawing();
  await expect.poll(async () => (await drawing()) !== first).toBe(true);
  await page.click('#guide-pause');
  const paused = await drawing();
  await page.waitForTimeout(300);
  expect(await drawing()).toBe(paused);
  await page.click('#guide-pause');
  await expect.poll(async () => (await drawing()) !== paused).toBe(true);
  await page.click('#guide-dialog .btn-primary');
  await expect(page.locator('#guide-dialog')).toBeHidden();
  const closed = await drawing();
  await page.waitForTimeout(300);
  expect(await drawing(), 'stops when closed').toBe(closed);
  await expect(page.locator('#session-sets-count')).toHaveText('0/6');
  // Phones set to less motion get two still pictures
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('[data-guide=ohp]');
  await expect(page.locator('#guide-art figcaption')).toHaveText(['Start', 'Finish']);
  await expect(page.locator('#guide-pause')).toBeHidden();
});

test('a plan opens with every lift and its Show me, then starts', async ({ page, app }) => {
  const uid = await app.signIn(person('openplan'));
  await put('routines', { ownerId: uid, name: 'Mine <b>', equip: 'gym', items: [{ id: 'Sled push', sets: 1, reps: 8 }, { id: 'farmer_carry', sets: 3, reps: 40 }] });
  await app.tab('plans');
  // Tapping anywhere on the card opens it, not just the name
  const card = page.locator('.plan-card', { hasText: 'Dumbbell Full Body' });
  await expect(card.locator('.plan-list li').last()).toHaveText('+1 more');
  await card.click({ position: { x: 60, y: 110 } });
  await expect(page.locator('#plan-title')).toHaveText('Dumbbell Full Body');
  await expect(page.locator('#plan-about')).toHaveText('Dumbbells · 6 exercises');
  await expect(page.locator('#plan-lifts [data-guide]')).toHaveCount(6);
  await expect(page.locator('#plan-edit')).toBeHidden();
  await page.click('#plan-lifts [data-guide=goblet]');
  await expect(page.locator('#guide-title')).toHaveText('Goblet Squat');
  await page.click('#guide-dialog .btn-primary');
  // Closing the guide goes back to the plan, and looking starts nothing
  await expect(page.locator('#plan-dialog')).toBeVisible();
  expect(await app.draft()).toBeFalsy();
  await page.click('#plan-dialog .icon-close');
  // Your own plan: own lifts have no guide, and it can be edited from here
  await page.locator('.plan-card', { hasText: 'Mine <b>' }).locator('[data-open-plan]').click();
  await expect(page.locator('#plan-title')).toHaveText('Mine <b>');
  await expect(page.locator('#plan-lifts .muted')).toHaveText(['1 set of 8 reps', '3 sets of 40 steps']);
  await expect(page.locator('#plan-lifts [data-guide]')).toHaveCount(1);
  await page.click('#plan-edit');
  await expect(page.locator('#routine-name-input')).toHaveValue('Mine <b>');
  await page.click('#routine-dialog .icon-close');
  await card.locator('[data-open-plan]').click();
  await page.click('#plan-start');
  await expect(page.locator('#workout-active')).toBeVisible();
  expect((await app.draft()).exercises).toHaveLength(6);
  // Starting another one from inside still asks first
  await app.tab('plans');
  await page.locator('[data-open-plan]').first().click();
  await page.click('#plan-start');
  await expect(page.locator('#replace-dialog')).toBeVisible();
});

test('new exercises are found by everyday names, and a typed-in twin is listed once', async ({ page, app }) => {
  await page.click('#own-workout-btn');
  const names = page.locator('#picker-list strong');
  for (const [text, name] of [['trap bar', 'Hex Bar Deadlift'], ['inner thigh', 'Hip Adduction'], ['side plank', 'Side Plank (seconds)'], ['pushup easier', 'Incline Push-Up']]) {
    await page.fill('#picker-search', text);
    await expect(names.first()).toHaveText(name);
  }
  await page.click('#exercise-picker-dialog .icon-close');
  // Someone's own exercise with a built-in name keeps its history, so the built-in one steps aside
  const other = await app.signIn(person('twin2'));
  await lift(other, [['bird dog', [0, 15]]]);
  await app.progress();
  await expect(page.locator('[data-past]')).toHaveCount(1);
  await app.add('bird dog');
  expect((await app.draft()).exercises[0].id).toBe('bird dog');
  await expect(page.locator('.last-time')).toContainText('15');
  await page.click('[data-guide=bird_dog]');
  await expect(page.locator('#guide-title')).toHaveText('Bird Dog');
});

test('every built-in exercise has a guide that stays in the picture', async ({ page, app }) => {
  const { EXERCISES } = await import('../src/data.js');
  const { hasGuide, guideText, guideEnd, guideSvg } = await import('../src/guide.js');
  expect(EXERCISES.filter((e) => !hasGuide(e.id)).map((e) => e.id)).toEqual([]);
  const frames = EXERCISES.flatMap(({ id }) => {
    expect(guideText(id).steps, id).toHaveLength(3);
    expect(guideText(id).watch.length, id).toBeGreaterThan(20);
    return Array.from({ length: guideEnd(id) * 10 + 1 }, (_, i) => [`${id} ${i / 10}`, guideSvg(id, i / 10, id)]);
  });
  const outside = await page.evaluate((list) => {
    const host = document.getElementById('guide-art');
    document.getElementById('guide-dialog').show();
    return list.filter(([, svg]) => {
      host.innerHTML = svg;
      const svgBox = host.querySelector('svg').getBoundingClientRect();
      const [left, top, width, height] = host.querySelector('svg').getAttribute('viewBox').split(' ').map(Number);
      const scale = height / svgBox.height;
      // The whole head stays in the picture, and nothing else goes through the floor
      const head = host.querySelector('.g-head').getBoundingClientRect();
      if (head.left < svgBox.left || head.right > svgBox.right || head.top < svgBox.top || head.bottom > svgBox.bottom) return true;
      return /NaN|undefined/.test(svg) || [...host.querySelectorAll('svg > g > :not(.g-head)')].some((part) => {
        const box = part.getBoundingClientRect();
        const x = left + (box.left - svgBox.left) * scale;
        const y = top + (box.top - svgBox.top) * scale;
        return x < left || x + box.width * scale > left + width || y < top - 2 || y + box.height * scale > 185.5;
      });
    }).map(([name]) => name);
  }, frames);
  expect(outside).toEqual([]);
});

test('figures move like people: nothing under the floor, no skating feet, real jumps and turns', async ({ page, app }) => {
  const { EXERCISES } = await import('../src/data.js');
  const { guideEnd, guideSvg, guidePose } = await import('../src/guide.js');
  const frames = EXERCISES.flatMap(({ id }) => Array.from({ length: guideEnd(id) * 10 + 1 }, (_, i) => [`${id} ${i / 10}`, guideSvg(id, i / 10, id)])).filter(([, svg]) => !svg.includes('g-view'));
  const sunk = await page.evaluate((list) => {
    const host = document.getElementById('guide-art');
    document.getElementById('guide-dialog').show();
    return list.filter(([, svg]) => {
      host.innerHTML = svg;
      const box = host.querySelector('svg').getBoundingClientRect();
      const [, top, , height] = host.querySelector('svg').getAttribute('viewBox').split(' ').map(Number);
      return host.querySelector('.g-head').getBoundingClientRect().bottom > box.top + (186.5 - top) * box.height / height;
    }).map(([name]) => name);
  }, frames);
  expect(sunk, 'heads').toEqual([]);
  // A foot that steps lifts off the floor, and the other one stays where it is
  for (const [id, steps, stays] of [['lunge', 'leg', 'legFar'], ['db_lunge', 'leg', 'legFar'], ['reverse_lunge', 'legFar', 'leg'], ['lateral_lunge', 'leg', 'legFar']]) {
    const [from, half, to] = [0, 0.5, 1].map((pos) => guidePose(id, pos));
    expect(Math.abs(from[stays].end[0] - to[stays].end[0]), `${id} plants a foot`).toBeLessThan(1);
    expect(half[steps].end[1], `${id} lifts a foot`).toBeLessThan(Math.min(from[steps].end[1], to[steps].end[1]) - 3);
  }
  // Over the edge of the box, not through it
  for (let i = 0; i <= 20; i++) { const [x, y] = guidePose('step_up', i / 20).legFar.end; if (x > 94) expect(y, `step up ${i / 20}`).toBeLessThan(153); }
  expect(guidePose('jumping_jack', 0.5).leg.end[1]).toBeLessThan(guidePose('jumping_jack', 0).leg.end[1] - 6);
  // While walking one foot is always on the floor, and the other swings past it in the air
  for (let i = 0; i <= 20; i++) { const s = guidePose('farmer_carry', i / 10); expect(Math.max(s.leg.end[1], s.legFar.end[1])).toBeGreaterThan(173); }
  for (const id of ['pullup', 'chinup', 'dead_hang', 'hanging_leg']) expect(guidePose(id, 0).leg.end[1], `${id} hangs`).toBeLessThan(168);
  for (const id of ['russian_twist', 'wood_chop']) expect(Math.sign(guidePose(id, 0).p.turn), `${id} turns`).toBe(-Math.sign(guidePose(id, 1).p.turn));
});

test('Bell coaches the gym lifts and Ace the ones without equipment', async () => {
  const { EXERCISES } = await import('../src/data.js');
  const { coachOf, guideSvg } = await import('../src/guide.js');
  for (const ex of EXERCISES) expect(coachOf(ex.id), ex.id).toBe(ex.equip === 'bw' ? 'ace' : 'bell');
  expect(guideSvg('pushup', 0, '')).toContain('g-band');
  expect(guideSvg('bench', 0, '')).toContain('g-grip');
});

test('Blaze shows up with Plus Ultra, and his flame grows with the streak', async ({ page, app }) => {
  const { flameSize } = await import('../src/crew.js');
  for (let d = 4; d < 30; d++) expect(flameSize(d + 1)).toBeGreaterThan(flameSize(d));
  expect(flameSize(400)).toBe(flameSize(30));
  const strong = (n) => page.evaluate((list) => localStorage.setItem('kinetik.checkIns.v1', JSON.stringify(Object.fromEntries(list.map((d) => [d, 'push'])))),
    Array.from({ length: n }, (_, i) => daysAgo(i).toLocaleDateString('en-CA')));
  await expect(page.locator('#tab-plusultra')).toBeHidden();
  const flame = async (n) => {
    await strong(n);
    await page.reload();
    await page.click('#tab-plusultra');
    await expect(page.locator('#pu-streak-text')).toHaveText(`${n} Strong days and counting`);
    const banner = await page.locator('.pu-hero').boundingBox();
    const box = await page.locator('#pu-blaze .g-b-flame').boundingBox();
    expect(box.y).toBeGreaterThan(banner.y);
    return box.height;
  };
  const sizes = [await flame(4), await flame(8), await flame(30)];
  expect(sizes[1]).toBeGreaterThan(sizes[0] * 1.15);
  expect(sizes[2]).toBeGreaterThan(sizes[1] * 1.15);
  // He goes all out when a finisher is done, then rests
  for (let i = 0; i < 3; i++) await page.click('[data-pu-bonus="25"]');
  await expect(page.locator('#pu-blaze .g-b-teeth')).toHaveCount(0);
  await page.click('[data-pu-bonus="25"]');
  await expect(page.locator('#pu-blaze .g-b-teeth')).toHaveCount(1);
  await expect(page.locator('#pu-blaze .g-b-teeth')).toHaveCount(0);
});

for (const width of [320, 360, 390, 430]) {
  test(`every screen fits at ${width}px`, async ({ page, app }) => {
    await page.setViewportSize({ width, height: 740 });
    const uid = await app.signIn(person('fit'));
    await lift(uid, [['bench', [185, 8], [185, 7]], ['db_ohp', [40, 10]]], new Date());
    await lift(uid, [['bench', [165, 8]], ['row', [135, 8]], ['curl', [30, 8]], ['squat', [225, 5]], ['db_ohp', [35, 10]]], daysAgo(20));
    await put('workouts', { ownerId: uid, name: 'Run', date: daysAgo(20).toISOString(), durationSec: 5400, type: 'cardio', exercises: [] });
    await put('routines', { ownerId: uid, name: 'My long upper body plan', equip: 'db', items: [{ id: 'db_ohp', sets: 3, reps: 8 }, { id: 'pullup', sets: 3, reps: 8 }] });
    await put('nutritionLogs', { ownerId: uid, day: daysAgo(0).toLocaleDateString('en-CA'), label: 'Ground beef, 90% lean (4 oz cooked)', calories: 2450, protein: 30, carbs: 100, fat: 11, createdAt: daysAgo(0).toISOString() });
    const check = async (name) => {
      const problems = await page.evaluate(() => {
        const root = [...document.querySelectorAll('dialog[open]')].pop() || document;
        const shown = [...root.querySelectorAll('button, a, select, input, summary, strong, h1, h2, h3, h4')].filter((el) => el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width);
        const out = shown.filter((el) => { const r = el.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; });
        const small = shown.filter((el) => el.matches('button, select, summary, input') && !el.closest('.day-pick') && !el.matches('.drag-handle') && el.getBoundingClientRect().height < 43.5);
        const cut = shown.filter((el) => !el.matches('input, select') && el.scrollWidth > el.clientWidth + 1 && el.clientWidth);
        const list = (l) => l.map((el) => `${el.id || el.className} ${el.textContent.slice(0, 20)}`);
        return { sideways: document.documentElement.scrollWidth - innerWidth, out: list(out), small: list(small), cut: list(cut) };
      });
      expect(problems, name).toEqual({ sideways: 0, out: [], small: [], cut: [] });
    };
    const close = () => page.keyboard.press('Escape');
    // Open the app fresh, so everything above is there from the start
    await page.reload();
    await expect(page.locator('#week-count-text')).toHaveText('1 of 4');
    await expect(page.locator('#today-rec-title')).toHaveText('My long upper body plan');
    await page.click('.rec-details summary');
    await check('today');
    await page.locator('#week-invite [data-plan-week]').click(); await check('plan my week'); await page.locator('#week-goals button').nth(0).click(); await page.locator('#week-goals button').nth(1).click(); await check('two goals'); await page.click('#week-save');
    await expect(page.locator('#week-steps')).toBeVisible(); await check('today with a week');
    await app.tab('plans'); await check('plans with a week');
    await page.click('#week-card [data-plan-week]'); await check('change my week');
    await page.click('#week-own'); await page.click('#own-days [value="6"]'); await check('build my own week');
    await page.click('[data-own-day="5"]'); await check('choose a workout'); await page.locator('#choose-list [data-choose]').first().click();
    await page.click('[data-own-day="4"]'); await page.locator('#choose-list [data-choose]').nth(1).click(); await page.click('#own-save'); await check('plans with my own week');
    await page.click('#week-card [data-plan-week]'); await check('change my own week'); await page.click('#own-stop'); await app.tab('today');
    await page.click('#open-cardio'); await check('cardio'); await close();
    await page.click('#settings-btn'); await check('settings'); await close();
    await app.tab('plans'); await check('plans');
    await page.locator('[data-open-plan]').first().click(); await check('my plan'); await close();
    await page.locator('.plan-card', { hasText: 'Legs, Glutes' }).locator('[data-open-plan]').click(); await check('open plan'); await close();
    await page.click('[data-edit-routine]'); await check('plan builder');
    await page.fill('#plan-search', 'press'); await check('plan search'); await close();
    await app.tab('food'); await check('food');
    await expect(page.locator('#cal-headline')).toHaveText('250 calories over');
    await page.fill('#meal-label', 'beef'); await check('food search');
    await page.locator('.food-match').first().click(); await check('food serving');
    await app.progress(); await check('progress'); await page.click('#lift-more'); await check('every lift');
    await page.click('[data-lift=db_ohp]'); await check('one lift');
    await app.tab('workout'); await check('before a workout'); await page.click('[data-start-muscle=Legs]'); await check('leg exercises'); await close();
    await app.tab('recovery'); await check('recovery');
    await page.click('#stretch-more'); await check('every stretch');
    await page.click('[data-part=legs]'); await check('recovery legs');
    await page.click('#stretch-more'); await check('every leg stretch');
    await page.click('#stretch-start'); await check('stretch'); await page.click('#stretch-done'); await check('the other side'); await close();
    await app.progress();
    await page.locator('[data-past]').first().click(); await check('past workout');
    await page.click('#past-again');
    await app.check(0); await app.check(1);
    await expect(page.locator('.ex-fold')).toHaveCount(1);
    await check('workout');
    await page.click('[data-guide]'); await check('show me'); await close();
    const tops = await page.locator('.tab-icon').evaluateAll((l) => [...new Set(l.map((i) => Math.round(i.getBoundingClientRect().top)))]);
    expect(tops, 'tab icons line up').toHaveLength(1);
    await page.click('[data-rm-ex]'); await check('undo');
    await page.click('#finish-session-btn'); await expect(page.locator('#summary-after')).toBeVisible(); await check('workout saved');
  });
}
