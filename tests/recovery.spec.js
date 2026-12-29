import { test, expect, person, lift, daysAgo } from './helpers.js';

const row = (page, part) => page.locator(`[data-part=${part}]`);
const checks = (page) => page.locator('#stretch-list .check-btn');

test('Progress opens from the week card on Today and goes back', async ({ page, app }) => {
  await expect(page.locator('#panel-today #otis, #week-card-today svg')).toHaveCount(0);
  await expect(page.locator('#tab-progress')).toHaveCount(0);
  await page.click('#week-card-today');
  await expect(page.locator('#panel-progress')).toBeVisible();
  await expect(page.locator('#panel-today')).toBeHidden();
  await expect(page.locator('#tab-today')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#progress-title')).toBeFocused();
  await page.click('#progress-back');
  await expect(page.locator('#panel-today')).toBeVisible();
  await expect(page.locator('#panel-progress')).toBeHidden();
  await expect(page.locator('#week-card-today')).toBeFocused();
  // Any tab also leaves it
  await page.click('#week-card-today');
  await page.click('#tab-food');
  await expect(page.locator('#panel-progress')).toBeHidden();
});

test('someone new gets a blank map and three gentle stretches', async ({ page, app }) => {
  await app.tab('recovery');
  await expect(page.locator('[data-part]')).toHaveCount(6);
  for (const part of ['chest', 'shoulders', 'arms', 'core', 'back', 'legs']) await expect(row(page, part)).toContainText('Not yet');
  await expect(page.locator('#body-map [data-ago="none"]')).toHaveCount(await page.locator('#body-map [data-ago]').count());
  await expect(checks(page)).toHaveCount(3);
  await expect(page.locator('#recovery-note')).toContainText('Log a workout');
});

test('the map says when each part was last trained and suggests stretches for the last workout', async ({ page, app }) => {
  const uid = await app.signIn(person('map'));
  await lift(uid, [['bench', [100, 5]], ['ohp', [60, 5]]], daysAgo(1));
  await lift(uid, [['squat', [100, 5]], ['calf_raise', [0, 12]]], daysAgo(2));
  await lift(uid, [['bench', [90, 5]], ['plank', [0, 30]]], daysAgo(3));
  await lift(uid, [['my own curl', [20, 8]], ['Dumbbell Bicep Curl', [20, 8]]], daysAgo(9));
  await app.tab('recovery');
  await expect(row(page, 'chest')).toContainText('Yesterday');
  await expect(row(page, 'shoulders')).toContainText('Yesterday');
  await expect(row(page, 'legs')).toContainText('2 days ago');
  await expect(row(page, 'core')).toContainText('3 days ago');
  await expect(row(page, 'arms')).toContainText('9 days ago');
  await expect(row(page, 'back')).toContainText('Not yet');
  await expect(page.locator('#body-map [data-body=chest]').first()).toHaveAttribute('data-ago', '1');
  await expect(page.locator('#body-map [data-body=arms]').first()).toHaveAttribute('data-ago', '4');
  await expect(page.locator('#stretch-list')).toContainText('Doorway Stretch');
  await expect(page.locator('#stretch-list')).not.toContainText('Toe Reach');
});

for (const scheme of ['light', 'dark']) {
  test(`the dots match the body in ${scheme} mode`, async ({ page, app }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const uid = await app.signIn(person('dots'));
    await lift(uid, [['bench', [100, 5]]], daysAgo(1));
    await lift(uid, [['squat', [100, 5]]], daysAgo(2));
    await lift(uid, [['plank', [0, 30]]], daysAgo(3));
    await lift(uid, [['row', [80, 5]]], daysAgo(6));
    await app.tab('recovery');
    await expect(row(page, 'back')).toContainText('6 days ago');
    for (const part of ['chest', 'legs', 'core', 'back']) {
      const fill = await page.locator(`#body-map [data-body=${part}]`).first().evaluate((el) => getComputedStyle(el).fill);
      expect(await row(page, part).locator('.swatch').evaluate((el) => getComputedStyle(el).backgroundColor), part).toBe(fill);
    }
  });
}

test('a body part shows its own stretches, from the list or the body', async ({ page, app }) => {
  await app.tab('recovery');
  await row(page, 'legs').click();
  await expect(row(page, 'legs')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#stretch-heading')).toHaveText('Leg stretches');
  await expect(page.locator('#stretch-list')).toContainText('Wall Calf Stretch');
  await page.click('#stretch-all');
  await expect(page.locator('#stretch-heading')).toHaveText('Easy stretches');
  await expect(page.locator('#stretch-all')).toBeHidden();
  await page.locator('#body-map [data-body=back]').first().click();
  await expect(row(page, 'back')).toHaveAttribute('aria-pressed', 'true');
  await row(page, 'back').click();
  await expect(page.locator('#stretch-heading')).toHaveText('Easy stretches');
});

test('Otis walks through the stretches and lights a piece of his shell for each one', async ({ page, app }) => {
  await app.tab('recovery');
  const lit = page.locator('#otis .g-o-lit');
  await expect(page.locator('#otis .g-o-piece')).toHaveCount(3);
  await expect(lit).toHaveCount(0);
  await page.click('#stretch-start');
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 1 of 3');
  await expect(page.locator('#stretch-art .otis .g-head')).toHaveCount(1);
  await page.click('#stretch-done');
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 2 of 3');
  // Stopping early keeps the place
  await page.click('#stretch-dialog .icon-close');
  await expect(lit).toHaveCount(1);
  await expect(page.locator('#stretch-start')).toHaveText('Keep going with Otis');
  await page.click('#stretch-start');
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 2 of 3');
  await page.click('#stretch-done');
  await page.click('#stretch-done');
  await expect(page.locator('#stretch-dialog')).toBeHidden();
  await expect(lit).toHaveCount(3);
  await expect(page.locator('#recovery-title')).toHaveText('All stretched out');
  // Doing them again shows all three
  await page.click('#stretch-start');
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 1 of 3');
  await page.click('#stretch-done');
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 2 of 3');
});

test('a stretch opens from its name, and its check can be undone', async ({ page, app }) => {
  await app.tab('recovery');
  await page.locator('[data-stretch]').nth(2).click();
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 3 of 3');
  await page.click('#stretch-dialog .icon-close');
  await checks(page).first().click();
  await expect(checks(page).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(checks(page).first()).toBeFocused();
  await page.reload();
  await app.tab('recovery');
  await expect(checks(page).first()).toHaveAttribute('aria-pressed', 'true');
  await checks(page).first().click();
  await expect(checks(page).first()).toHaveAttribute('aria-pressed', 'false');
});

test('checks start fresh the next day and stay with the account', async ({ page, app }) => {
  await app.tab('recovery');
  await checks(page).first().click();
  await app.signIn(person('stretch'));
  await expect(checks(page).first()).toHaveAttribute('aria-pressed', 'true');
  await app.signOut();
  await expect(checks(page).first()).toHaveAttribute('aria-pressed', 'false');
  await checks(page).first().click();
  await page.evaluate(() => {
    const key = 'kinetik.stretched.v1';
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), day: '2020-01-01' }));
  });
  await page.reload();
  await app.tab('recovery');
  await expect(checks(page).first()).toHaveAttribute('aria-pressed', 'false');
});

test('Otis has a saying for the day that fits on a small phone', async ({ page, app }) => {
  const { SAYINGS, sayingFor } = await import('../src/crew.js');
  expect(new Set(SAYINGS).size).toBe(SAYINGS.length);
  // A new one each day, and the same one all day
  expect(sayingFor('2026-12-31')).toBe(sayingFor('2026-12-31'));
  expect(sayingFor('2026-12-31')).not.toBe(sayingFor('2027-01-01'));
  await page.setViewportSize({ width: 320, height: 640 });
  await app.tab('recovery');
  expect(SAYINGS).toContain(await page.locator('#recovery-title').textContent());
  const lines = await page.evaluate((list) => {
    const el = document.getElementById('recovery-title');
    return list.filter((text) => { el.textContent = text; return el.getClientRects()[0].height > parseFloat(getComputedStyle(el).lineHeight) * 2 + 1; });
  }, SAYINGS);
  expect(lines).toEqual([]);
});

test('Otis stands still when the phone asks for less movement', async ({ page, app }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await app.tab('recovery');
  await page.click('#stretch-start');
  await expect(page.locator('#stretch-art figure')).toHaveCount(2);
  await expect(page.locator('#stretch-pause')).toBeHidden();
});

test('every body part has stretches, and every stretch stays in the picture', async ({ page, app }) => {
  const { PARTS, STRETCHES, stretchesFor, stretchSvg } = await import('../src/recovery.js');
  for (const { id } of PARTS) expect(stretchesFor(id).length, id).toBeGreaterThan(1);
  const frames = Object.entries(STRETCHES).flatMap(([id, s]) => {
    expect(s.how.length, id).toBeGreaterThan(20);
    return Array.from({ length: 11 }, (_, i) => [`${id} ${i / 10}`, stretchSvg(id, i / 10, id)]);
  });
  const outside = await page.evaluate((list) => {
    document.getElementById('stretch-dialog').show();
    const host = document.getElementById('stretch-art');
    return list.filter(([, svg]) => {
      host.innerHTML = svg;
      const el = host.querySelector('svg');
      const box = el.getBoundingClientRect();
      const [, top, , height] = el.getAttribute('viewBox').split(' ').map(Number);
      const floor = box.top + (185.5 - top) * box.height / height;
      const head = host.querySelector('.g-head').getBoundingClientRect();
      return /NaN|undefined/.test(svg) || head.top < box.top || [...host.querySelectorAll('svg > g > *')].some((part) => {
        const b = part.getBoundingClientRect();
        return b.left < box.left || b.right > box.right || b.top < box.top || b.bottom > floor;
      });
    }).map(([name]) => name);
  }, frames);
  expect(outside).toEqual([]);
});
