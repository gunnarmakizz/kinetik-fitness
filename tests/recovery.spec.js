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
  await expect(checks(page)).toHaveCount(3);
  await page.click('#stretch-all');
  await expect(page.locator('#stretch-heading')).toHaveText('Easy stretches');
  await expect(page.locator('#stretch-all')).toBeHidden();
  await page.locator('#body-map [data-body=back]').first().click();
  await expect(row(page, 'back')).toHaveAttribute('aria-pressed', 'true');
  await row(page, 'back').click();
  await expect(page.locator('#stretch-heading')).toHaveText('Easy stretches');
});

// Taps through one stretch, both sides if it has them
const finish = async (page) => {
  if (await page.locator('#stretch-done').textContent() === 'Done, other side') await page.click('#stretch-done');
  await page.click('#stretch-done');
};

test('Otis walks through the stretches and lights a piece of his shell for each one', async ({ page, app }) => {
  await app.tab('recovery');
  const lit = page.locator('#otis .g-o-lit');
  await expect(page.locator('#otis .g-o-piece')).toHaveCount(3);
  await expect(lit).toHaveCount(0);
  await page.click('#stretch-start');
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 1 of 3');
  await expect(page.locator('#stretch-art .otis .g-head')).toHaveCount(1);
  await finish(page);
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 2 of 3');
  // Stopping early keeps the place
  await page.click('#stretch-dialog .icon-close');
  await expect(lit).toHaveCount(1);
  await expect(page.locator('#stretch-start')).toHaveText('Keep going with Otis');
  await page.click('#stretch-start');
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 2 of 3');
  await finish(page);
  await finish(page);
  await expect(page.locator('#stretch-dialog')).toBeHidden();
  await expect(lit).toHaveCount(3);
  await expect(page.locator('#recovery-title')).toHaveText('All stretched out');
  // Doing them again shows all three
  await page.click('#stretch-start');
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 1 of 3');
  await finish(page);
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

test('a stretch with sides is done on both, and Otis turns around', async ({ page, app }) => {
  await app.tab('recovery');
  await page.click('[data-part=legs]');
  await page.locator('[data-stretch=quad]').click();
  const sides = page.locator('#stretch-sides span');
  await expect(sides.first()).toHaveClass(/on/);
  await expect(page.locator('#stretch-art g.otis')).not.toHaveAttribute('transform', /scale/);
  await expect(page.locator('#stretch-feel')).toHaveText('Feel it in the front of your thigh');
  await expect(page.locator('#stretch-steps li')).toHaveCount(3);
  await expect(page.locator('#stretch-watch')).toContainText('arch your back');
  await page.click('#stretch-done');
  await expect(sides.last()).toHaveClass(/on/);
  await expect(page.locator('#stretch-art g.otis')).toHaveAttribute('transform', /scale\(-1/);
  // Only counted after both sides
  expect(await page.evaluate(() => localStorage.getItem('kinetik.stretched.v1'))).toBeNull();
  await page.click('#stretch-done');
  expect(await page.evaluate(() => localStorage.getItem('kinetik.stretched.v1'))).toContain('quad');
  // One without sides goes straight on
  await page.click('#stretch-dialog .icon-close');
  await page.locator('[data-stretch=toe_reach]').click();
  await expect(page.locator('#stretch-sides')).toBeHidden();
});

test('every stretch can be found, and one from the longer list opens on its own', async ({ page, app }) => {
  const { STRETCHES } = await import('../src/recovery.js');
  await app.tab('recovery');
  await expect(page.locator('#more-list')).toBeHidden();
  await page.click('#stretch-more');
  await expect(page.locator('[data-stretch]')).toHaveCount(Object.keys(STRETCHES).length);
  await page.locator('[data-stretch=cat]').click();
  await expect(page.locator('#stretch-title')).toHaveText('Cat Stretch');
  await page.click('#stretch-done');
  await expect(page.locator('#stretch-dialog')).toBeHidden();
  await expect(page.locator('[data-stretched=cat]')).toHaveAttribute('aria-pressed', 'true');
  // It is an extra, so the three for today are still to do
  await expect(page.locator('#otis .g-o-lit')).toHaveCount(0);
  await page.click('[data-part=legs]');
  await expect(page.locator('#more-list')).toBeHidden();
  await expect(page.locator('#stretch-more')).toContainText('leg');
});

test('leg stretches follow the muscle that was trained', async ({ page, app }) => {
  const uid = await app.signIn(person('hams'));
  await lift(uid, [['rdl', [100, 5]], ['leg_curl', [60, 8]]], daysAgo(1));
  await app.tab('recovery');
  await expect(row(page, 'legs')).toContainText('Yesterday');
  await expect(page.locator('#stretch-list .muted').first()).toHaveText('Back of your thighs');
  await expect(page.locator('#stretch-list')).not.toContainText('Front of your thigh');
});

test('Otis offers stretches for the workout that was just saved', async ({ page, app }) => {
  await app.signIn(person('after'));
  await app.add('bench press');
  await app.check();
  await app.finish();
  await expect(page.locator('#summary-after')).toBeVisible();
  await page.click('#summary-after [data-after-stretch]');
  await expect(page.locator('#summary-dialog')).toBeHidden();
  await expect(page.locator('#stretch-name')).toHaveText('Doorway Stretch');
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 1 of 3');
  await page.click('#stretch-dialog .icon-close');
  await expect(page.locator('#panel-recovery')).toBeVisible();
  // Saying no goes home as before
  await app.add('leg press');
  await app.check();
  await app.finish();
  await page.click('#summary-dialog form .btn');
  await expect(page.locator('#panel-today')).toBeVisible();
  await expect(page.locator('#stretch-dialog')).toBeHidden();
});

test('every stretch has three steps, a warning, a glowing spot and stays in the picture', async ({ page, app }) => {
  const { PARTS, STRETCHES, stretchesFor, stretchSvg } = await import('../src/recovery.js');
  const { EXERCISES } = await import('../src/data.js');
  expect(Object.keys(STRETCHES).length).toBeGreaterThan(25);
  for (const { id } of PARTS) expect(stretchesFor(id).length, id).toBeGreaterThan(2);
  // Every muscle someone can train has at least two of its own
  for (const muscle of new Set(EXERCISES.map((e) => e.muscle))) expect(Object.values(STRETCHES).filter((s) => s.muscles[0] === muscle).length, muscle).toBeGreaterThan(1);
  const frames = Object.entries(STRETCHES).flatMap(([id, s]) => {
    expect(s.steps, id).toHaveLength(3);
    expect(s.steps[2], id).toContain('5 slow breaths');
    expect(s.watch.length, id).toBeGreaterThan(20);
    expect(s.feel, id).toMatch(/^the /);
    expect(stretchSvg(id, 0, id), id).not.toContain('g-glow');
    expect(stretchSvg(id, 1, id), id).toContain('g-glow');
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

test('on a day without a workout, Recovery says to warm up before stretching', async ({ page, app }) => {
  const uid = await app.signIn(person('cold'));
  await app.tab('recovery');
  await expect(page.locator('#stretch-warm')).toHaveText('Warm up first with a 5 minute walk. Cold muscles are easier to hurt.');
  await lift(uid, [['bench', [100, 5]]], daysAgo(0));
  await expect(page.locator('[data-part=chest]')).toContainText('Today');
  await expect(page.locator('#stretch-warm')).toBeHidden();
});

test('Otis is the body chart, and recent parts glow warm', async ({ page, app }) => {
  const uid = await app.signIn(person('chart'));
  await app.tab('recovery');
  const map = page.locator('#body-map');
  await expect(map.locator('svg')).toHaveCount(2);
  // His face on the front, his shell on the back
  await expect(map.locator('svg').first().locator('.g-lens')).toHaveCount(2);
  await expect(map.locator('svg').last().locator('.g-lens')).toHaveCount(0);
  const back = map.locator('[data-body=back] ellipse');
  await expect(back).toHaveCount(1);
  await lift(uid, [['row', [100, 8]]], daysAgo(1));
  await lift(uid, [['bench', [185, 8]]], daysAgo(3));
  await expect(map.locator('[data-body=back]')).toHaveAttribute('data-ago', '1');
  await expect(map.locator('[data-body=chest]')).toHaveAttribute('data-ago', '3');
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    const rgb = (part) => map.locator(`[data-body=${part}]`).first().evaluate((el) => getComputedStyle(el).fill.match(/\d+/g).map(Number));
    const [red, peach] = [await rgb('back'), await rgb('chest')];
    for (const [r, g, b] of [red, peach]) expect(r).toBeGreaterThan(Math.max(g, b) + 30);
    expect(red[1]).toBeLessThan(peach[1] - 60);
    // The dot beside each name matches
    const dot = await page.locator('[data-part=back] .swatch').evaluate((el) => getComputedStyle(el).backgroundColor.match(/\d+/g).map(Number));
    expect(dot).toEqual(red);
  }
  // Tapping his shell picks the back
  await back.click();
  await expect(page.locator('[data-part=back]')).toHaveAttribute('aria-pressed', 'true');
});
