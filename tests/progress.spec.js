import { test, expect, saved, lift, put, daysAgo, person } from './helpers.js';
import { mondayOf, liftStories, newBests } from '../src/progress.js';

const week = (n) => { const d = new Date(`${mondayOf(new Date().toLocaleDateString('en-CA'))}T00:05:00`); d.setDate(d.getDate() - 7 * n); return d; };
const lastSunday = () => { const d = week(0); d.setHours(-2); return d; };

test('a week runs from Monday to Sunday', () => {
  expect(mondayOf('2026-12-28')).toBe('2026-12-28');
  expect(mondayOf('2027-01-03')).toBe('2026-12-28');
  expect(mondayOf('2027-01-04')).toBe('2027-01-04');
});

test('the story of a lift: heaviest set, how far it came, and new bests', () => {
  const w = (date, ...exercises) => ({ docId: date, date, type: 'strength', exercises: exercises.map(([id, ...sets]) => ({ id, sets: sets.map(([lb, r]) => ({ w: lb, r })) })) });
  // Newest first, the way the app keeps them
  const list = [
    w('2026-12-05', ['bench', [135, 9]], ['pullup', [0, 9]], ['row', [90, 8]]),
    { docId: 'run', date: '2026-12-04', type: 'cardio', name: 'Run', durationSec: 600 },
    w('2026-12-03', ['bench', [145, 3], [135, 8]], ['pullup', [0, 6]], ['row', [95, 8]]),
    w('2026-12-01', ['bench', [125, 8]], ['bench', [130, 5]], ['pullup', [0, 6]], ['row', [100, 8]], ['bonus_reps', [0, 100]])
  ];
  const by = Object.fromEntries(liftStories(list).map((s) => [s.id, s]));
  expect(Object.keys(by).sort()).toEqual(['bench', 'pullup', 'row']);
  expect([by.bench.best.w, by.bench.best.r, by.bench.first.w, by.bench.gain]).toEqual([145, 3, 130, 'weight']);
  expect([by.pullup.best.r, by.pullup.first.r, by.pullup.gain]).toEqual([9, 6, 'reps']);
  // Going down is never pointed out
  expect([by.row.best.w, by.row.gain]).toEqual([100, '']);
  expect([...newBests(liftStories(list))].sort()).toEqual(['2026-12-03', '2026-12-05']);
});

test('someone new sees how to begin, not zeros', async ({ page, app }) => {
  await app.progress();
  const start = page.locator('#progress-new');
  await expect(start).toContainText('Your progress starts here');
  await expect(start.locator('svg [class="bell"]')).toHaveCount(1);
  await expect(page.locator('#progress-main')).toBeHidden();
  await page.click('#progress-cardio');
  await expect(page.locator('#cardio-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  const name = (await page.locator('#progress-start').textContent()).replace('Start ', '');
  await page.click('#progress-start');
  await expect(page.locator('#active-session-title')).toHaveText(name);
});

test('Progress shows the days, the lifts that went up and each workout', async ({ page, app }) => {
  const uid = await app.signIn(person('progress'));
  await lift(uid, [['bench', [125, 8]], ['pullup', [0, 6]], ['row', [100, 8]], ['curl', [25, 10]]], week(2));
  await lift(uid, [['bench', [135, 8]], ['pullup', [0, 9]]], lastSunday());
  await lift(uid, [['bench', [145, 8], [145, 7]], ['row', [90, 8]]], new Date());
  await put('workouts', { ownerId: uid, name: 'Run', date: week(1).toISOString(), durationSec: 5400, type: 'cardio', exercises: [] });
  // Both pages count the same week, which starts on Monday
  await expect(page.locator('#week-count-text')).toHaveText('1 of 4');
  await app.progress();
  await expect(page.locator('#progress-new')).toBeHidden();
  await expect(page.locator('#progress-count')).toHaveText('1 of 4');
  await expect(page.locator('#progress-days [data-day]')).toHaveCount(28);
  await expect(page.locator('#progress-days .on')).toHaveCount(new Set([week(2), week(1), lastSunday(), new Date()].map((d) => d.toDateString())).size);
  await expect(page.locator('#progress-days .now')).toHaveClass(/on/);
  await expect(page.locator('#progress-month')).toHaveText('4 workouts in the last 4 weeks');

  const rows = page.locator('#lift-list [data-lift]');
  await expect(rows).toHaveCount(3);
  await expect(page.locator('#lift-list [data-lift=bench]')).toContainText('Heaviest: 145 lb × 8');
  await expect(page.locator('#lift-list [data-lift=bench]')).toContainText('Up 20 lb');
  await expect(page.locator('#lift-list [data-lift=pullup]')).toContainText('Most reps: 9');
  await expect(page.locator('#lift-list [data-lift=pullup]')).toContainText('Up 3 reps');
  await page.click('#lift-more');
  await expect(rows).toHaveCount(4);
  await expect(page.locator('#lift-list [data-lift=row]')).not.toContainText(/up|down/i);

  await expect(page.locator('#history-list [data-past]').first()).toContainText('New best');
  await expect(page.locator('#progress-totals')).toContainText('4');
  await expect(page.locator('#progress-totals')).toContainText('1.5 hours');
  await expect(page.locator('#panel-progress')).not.toContainText(/volume|one-rep|30d/i);
});

test('tapping a lift opens its story, and Back returns to it', async ({ page, app }) => {
  const uid = await app.signIn(person('story'));
  await lift(uid, [['bench', [125, 8]]], daysAgo(9));
  await lift(uid, [['bench', [145, 8], [145, 7]], ['Sled <b>push</b>', [0, 20]]], daysAgo(1));
  await app.progress();
  await page.click('[data-lift=bench]');
  await expect(page.locator('#lift-title')).toHaveText('Barbell Bench Press');
  await expect(page.locator('#lift-title')).toBeFocused();
  await expect(page.locator('#lift-best')).toHaveText('145 lb × 8');
  await expect(page.locator('#lift-chart')).toContainText('125');
  await expect(page.locator('#lift-facts')).toContainText('Up 20 lb');
  await expect(page.locator('#lift-facts')).toContainText('2 times');
  await expect(page.locator('#lift-facts')).toContainText('About 184 lb');
  await expect(page.locator('#lift-times > div')).toHaveCount(2);
  await expect(page.locator('#lift-times > div').first()).toContainText('145 × 8, 7');
  await expect(page.locator('#lift-times > div').first()).toContainText('New best');
  await page.click('#lift-guide [data-guide]');
  await expect(page.locator('#guide-title')).toHaveText('Barbell Bench Press');
  await page.keyboard.press('Escape');
  await page.click('#lift-back');
  await expect(page.locator('[data-lift=bench]')).toBeFocused();
  // Someone's own exercise, without weight
  await page.click('[data-lift^=Sled]');
  await expect(page.locator('#lift-title')).toHaveText('Sled <b>push</b>');
  await expect(page.locator('#lift-best')).toHaveText('20 reps');
  await expect(page.locator('#lift-guide')).toBeHidden();
  // Leaving and coming back starts at the top again
  await app.tab('food');
  await app.progress();
  await expect(page.locator('#progress-main')).toBeVisible();
  await app.unit('kg');
  await page.click('[data-lift=bench]');
  await expect(page.locator('#lift-best')).toHaveText('66 kg × 8');
});

test('the Workout page shows what is next, with its lifts and Show me', async ({ page, app }) => {
  await app.tab('workout');
  const name = await page.locator('#today-rec-title').textContent();
  await expect(page.locator('#next-title')).toHaveText(name);
  await expect(page.locator('#next-art svg')).toBeVisible();
  const n = await page.locator('#next-lifts > div').count();
  expect(n).toBeGreaterThan(2);
  await expect(page.locator('#next-about')).toContainText(`${n} exercises`);
  await page.locator('#next-lifts [data-guide]').first().click();
  await expect(page.locator('#guide-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  // Bodyweight changes the workout and brings Ace
  await page.click('#settings-btn');
  await page.click('#settings-dialog [data-equip=bw]');
  await page.click('#settings-dialog .icon-close');
  await expect(page.locator('#next-art .ace')).toHaveCount(1);
  await page.click('#empty-plans-btn');
  await expect(page.locator('#panel-plans')).toBeVisible();
  await app.tab('workout');
  const next = await page.locator('#next-title').textContent();
  await page.click('#empty-start-btn');
  await expect(page.locator('#active-session-title')).toHaveText(next);
});

test('a body part opens its exercises without the keyboard', async ({ page, app }) => {
  await app.tab('workout');
  await page.click('[data-start-muscle=Legs]');
  await expect(page.locator('#picker-filters [aria-pressed=true]')).toHaveText('Legs');
  await expect(page.locator('#picker-search')).not.toBeFocused();
  const kinds = await page.locator('#picker-list button .muted').allTextContents();
  expect(new Set(kinds.map((t) => t.split(' ·')[0]))).toEqual(new Set(['Quads', 'Hamstrings', 'Glutes', 'Calves']));
  await page.click('#picker-list [data-pick-ex=leg_press]');
  await expect(page.locator('.ex-card h3')).toHaveText(['Leg Press']);
});

test('a past workout can be done again from the Workout page', async ({ page, app }) => {
  await app.tab('workout');
  await expect(page.locator('#again-card')).toBeHidden();
  const uid = await app.signIn(person('again'));
  for (const n of [1, 3]) await lift(uid, [['leg_press', [200, 10], [200, 9]]], daysAgo(n));
  await lift(uid, [['curl', [25, 10]], ['Own <i>move</i>', [0, 12]]], daysAgo(5));
  // The same workout done twice is listed once
  await expect(page.locator('#again-list [data-again]')).toHaveCount(2);
  await expect(page.locator('#again-list [data-again]').nth(1)).toContainText('Own <i>move</i>');
  await page.locator('#again-list [data-again]').first().click();
  await expect(page.locator('#session-sets-count')).toHaveText('0/2');
  await expect(app.box('w')).toHaveValue('200');
  expect((await saved('workouts', uid)).length).toBe(3);
});

test('export and delete account live in Settings', async ({ page, app }) => {
  await app.progress();
  await expect(page.locator('#panel-progress #export-csv-btn, #panel-progress #delete-account-btn')).toHaveCount(0);
  await page.click('#settings-btn');
  await page.click('#export-csv-btn');
  await expect(page.locator('#toast')).toHaveText('No workouts to export');
  await expect(page.locator('#delete-account-btn')).toBeVisible();
});
