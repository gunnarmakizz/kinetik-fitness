import { test, expect, person, saved } from './helpers.js';
import { SUPPLEMENTS, OWN_SUPPLEMENT, factsFor, findSupplements } from '../src/supplements.js';

const check = (page, name) => page.getByRole('button', { name: `${name} taken` });
async function add(page, id, amount, food) {
  await page.click('#supp-add');
  await page.click(`[data-supp-pick="${id}"]`);
  await page.fill('#supp-amount', amount);
  if (food) { await page.fill('#supp-cal', String(food[0])); await page.fill('#supp-protein', String(food[1])); }
  await page.click('#supp-save');
  await expect(page.locator('#supp-dialog')).toBeHidden();
}

test('every supplement has clear facts, a warning and an official source', async () => {
  const all = Object.values(SUPPLEMENTS);
  expect(all.length).toBeGreaterThanOrEqual(68);
  // What stores put on their shelves and in pre-workout mixes
  for (const name of ['Pre-workout', 'Citrulline', 'Taurine', 'Tyrosine', 'Electrolytes', 'Glutamine', 'L-carnitine', 'CLA', 'Mass gainer', 'Fat burners', 'Biotin', 'CoQ10', 'Elderberry', 'Apple cider vinegar', 'Greens powder', 'Shilajit']) expect(all.map((s) => s.name)).toContain(name);
  for (const s of all) {
    expect(s.steps, s.name).toHaveLength(3);
    expect(s.watch.length, s.name).toBeGreaterThan(20);
    // The example amount never looks like a dose, unless the source gives one
    expect(s.hint, s.name).toMatch(/^(5 grams|1 (scoop|tablet|softgel|capsule|cup))$/);
    for (const [name, url] of [s.source, s.also].filter(Boolean)) {
      expect(name, s.name).toBeTruthy();
      expect(url, s.name).not.toContain('/ency/');
      expect(url, s.name).toMatch(/^https:\/\/(www\.fda\.gov|ods\.od\.nih\.gov|www\.nccih\.nih\.gov|www\.ncbi\.nlm\.nih\.gov|pmc\.ncbi\.nlm\.nih\.gov|pubmed\.ncbi\.nlm\.nih\.gov|www\.scripps\.org|medlineplus\.gov)\//);
    }
    // Sprout shares facts and never tells anyone to take something
    expect(`${s.lead} ${s.rest} ${s.steps.join(' ')}`, s.name).not.toMatch(/you should take|you need to take|we recommend|cures?\b|treats?\b/i);
  }
});

test('a name someone types finds the right facts, or none at all', async () => {
  const named = (name) => factsFor('own-1', name).name;
  expect(['Long Jack', 'KSM-66 Ashwagandha 600 mg', 'whey isolate', 'BCAA powder', 'Testosterone booster', 'Metamucil', 'Glucosamine Chondroitin MSM', 'C4 Pre-Workout', 'Lion’s Mane', 'Vitamin K2', 'Beet root powder'].map(named))
    .toEqual(['Tongkat ali', 'Ashwagandha', 'Protein powder', 'BCAAs', 'Testosterone boosters', 'Fiber powder', 'Glucosamine & chondroitin', 'Pre-workout', 'Lion’s mane', 'Vitamin K', 'Beetroot']);
  // Not sure means no facts: unknown, mixed, or the opposite of the word
  for (const name of ['Fadogia', 'Zinc and magnesium', 'Caffeine free tea', 'Zincovia', '']) expect(factsFor('own-1', name), name).toBe(OWN_SUPPLEMENT);
  expect(findSupplements('test').map(([, s]) => s.name)).toEqual(expect.arrayContaining(['Testosterone boosters', 'Tongkat ali', 'DHEA']));
  expect(findSupplements('d3').map(([id]) => id)).toEqual(['vitamin_d']);
  expect(findSupplements('')).toHaveLength(Object.keys(SUPPLEMENTS).length);
});

test('search finds a supplement, and one we do not have keeps the typed name', async ({ page, app }) => {
  await app.tab('food');
  await page.click('#supp-add');
  // The most common ones first, then everything else by name
  await expect(page.locator('#supp-picks h2')).toHaveText(['Most common', 'A to Z']);
  const names = await page.locator('[data-supp-pick] strong').allTextContents();
  const rest = names.slice(names.indexOf('Apple cider vinegar'), -1);
  expect(rest.length).toBeGreaterThan(50);
  expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b)));
  await page.fill('#supp-search', 'long jack');
  await expect(page.locator('[data-supp-pick]')).toHaveCount(2);
  await page.click('[data-supp-pick=tongkat_ali]');
  await expect(page.locator('#supp-title')).toHaveText('Tongkat ali');
  await expect(page.locator('#supp-watch')).toContainText('liver');
  await expect(page.locator('#supp-sources a')).toHaveCount(2);
  await page.click('#supp-dialog .icon-close');
  // Two short source names still sit on their own lines
  await page.click('#supp-add');
  await page.click('[data-supp-pick=testosterone]');
  const [first, second] = await page.locator('#supp-sources a').evaluateAll((links) => links.map((a) => a.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom })));
  expect(second.top).toBeGreaterThanOrEqual(first.bottom);
  await page.click('#supp-dialog .icon-close');
  await page.click('#supp-add');
  await expect(page.locator('#supp-search')).toHaveValue('');
  await page.fill('#supp-search', 'Fadogia');
  await expect(page.locator('[data-supp-pick]')).toHaveCount(1);
  await page.click('[data-supp-pick=own]');
  await expect(page.locator('#supp-name')).toHaveValue('Fadogia');
  await page.click('#supp-save');
  await expect(page.locator('#supp-list')).toContainText('Fadogia');
});

test('one added by hand before it had a card now shows its facts', async ({ page, app }) => {
  await page.evaluate(() => localStorage.setItem('kinetik.supplements.v1', JSON.stringify({ list: [{ id: 'own-5', name: 'Tongkat Ali', amount: '1 capsule' }], taken: {} })));
  await page.reload();
  await app.tab('food');
  await page.click('[data-supp="own-5"]');
  await expect(page.locator('#supp-title')).toHaveText('Tongkat Ali');
  await expect(page.locator('#supp-watch')).toContainText('liver');
  await expect(page.locator('#supp-name')).toBeVisible();
  await expect(page.locator('#supp-amount')).toHaveValue('1 capsule');
});

test('add a supplement, check it off, and it is there after reopening', async ({ page, app }) => {
  await app.tab('food');
  await expect(page.locator('#supp-list')).toContainText('Add what you take');
  await expect(page.locator('#supp-count')).toBeHidden();
  await add(page, 'creatine', '5 grams');
  await add(page, 'vitamin_d', '1 tablet');
  await expect(page.locator('#supp-list')).toContainText('5 grams');
  await expect(page.locator('#supp-count')).toHaveText('0 of 2 taken today');
  await check(page, 'Creatine').click();
  await expect(check(page, 'Creatine')).toHaveAttribute('aria-pressed', 'true');
  await expect(check(page, 'Creatine')).toBeFocused();
  await expect(page.locator('#supp-count')).toHaveText('1 of 2 taken today');
  await expect(page.locator('#meal-count-label')).toHaveText('0 items');
  await page.reload();
  await app.tab('food');
  await expect(check(page, 'Creatine')).toHaveAttribute('aria-pressed', 'true');
  await check(page, 'Creatine').click();
  await expect(page.locator('#supp-count')).toHaveText('0 of 2 taken today');
  // One already on the list is not offered twice
  await page.click('#supp-add');
  await expect(page.locator('[data-supp-pick=creatine]')).toHaveCount(0);
  await expect(page.locator('[data-supp-pick=magnesium]')).toBeVisible();
});

test('each day has its own checks', async ({ page, app }) => {
  await app.tab('food');
  await add(page, 'creatine', '5 grams');
  await check(page, 'Creatine').click();
  await page.fill('#nutrition-day-input', '2026-01-05');
  await expect(page.locator('#supp-count')).toHaveText(/^0 of 1 taken/);
  await expect(check(page, 'Creatine')).toHaveAttribute('aria-pressed', 'false');
});

test('protein powder counts as food, once, and unchecking takes it out', async ({ page, app }) => {
  const uid = await app.signIn(person('powder'));
  await app.tab('food');
  await page.click('#supp-add');
  await page.click('[data-supp-pick=protein]');
  await page.fill('#supp-amount', '1 scoop (30 g)');
  await page.click('#supp-save');
  await expect(page.locator('#supp-dialog'), 'needs its calories first').toBeVisible();
  await page.fill('#supp-cal', '120');
  await page.fill('#supp-protein', '24');
  await page.click('#supp-save');
  await expect(page.locator('#supp-list')).toContainText('120 calories, 24g protein');
  const box = check(page, 'Protein powder');
  await box.dblclick();
  await expect(box).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#macro-line')).toContainText('24 of');
  await expect(page.locator('#cal-detail')).toContainText('120 of');
  await expect.poll(async () => (await saved('nutritionLogs', uid)).length).toBe(1);
  expect(await saved('nutritionLogs', uid)).toMatchObject([{ calories: 120, protein: 24 }]);
  // Removing it from the food list unchecks it, and Undo brings both back
  await page.locator('[data-del-meal]').click();
  await expect(box).toHaveAttribute('aria-pressed', 'false');
  await page.click('#toast button');
  await expect(box).toHaveAttribute('aria-pressed', 'true');
  // A new amount does not log today's scoop again
  await page.click('[data-supp="protein"]');
  await page.fill('#supp-amount', '2 scoops');
  await page.click('#supp-save');
  await expect(box).toHaveAttribute('aria-pressed', 'true');
  await box.click();
  await expect(box).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#meal-count-label')).toHaveText('0 items');
  await expect.poll(async () => (await saved('nutritionLogs', uid)).length).toBe(0);
});

test('tapping a name shows Sprout, and removing can be undone', async ({ page, app }) => {
  await app.tab('food');
  await add(page, 'magnesium', '200 milligrams');
  await page.click('[data-supp=magnesium]');
  await expect(page.locator('#supp-title')).toHaveText('Magnesium');
  await expect(page.locator('#supp-art svg.sprout')).toBeVisible();
  await expect(page.locator('#supp-steps li')).toHaveCount(3);
  await expect(page.locator('#supp-watch')).toContainText('medicines');
  await expect(page.locator('#supp-sources a')).toHaveAttribute('href', SUPPLEMENTS.magnesium.source[1]);
  await expect(page.locator('#supp-amount')).toHaveValue('200 milligrams');
  await page.click('#supp-remove');
  await expect(page.locator('[data-supp=magnesium]')).toHaveCount(0);
  await page.click('#toast button');
  await expect(page.locator('[data-supp=magnesium]')).toContainText('200 milligrams');
});

test('a supplement of your own is shown safely and only counts as food if it has numbers', async ({ page, app }) => {
  await app.tab('food');
  await page.click('#supp-add');
  await page.click('[data-supp-pick=own]');
  await page.fill('#supp-name', '<img src=x onerror=alert(1)>');
  await page.click('#supp-save');
  await expect(page.locator('#supp-list')).toContainText('<img src=x');
  await expect(page.locator('#supp-list img')).toHaveCount(0);
  await page.locator('#supp-list .check-btn').click();
  await expect(page.locator('#supp-count')).toHaveText('1 of 1 taken today');
  await expect(page.locator('#meal-count-label')).toHaveText('0 items');
  // The same name twice would be confusing
  await page.click('#supp-add');
  await page.click('[data-supp-pick=own]');
  await page.fill('#supp-name', 'creatine');
  await page.click('#supp-save');
  await page.click('#supp-add');
  await page.click('[data-supp-pick=own]');
  await page.fill('#supp-name', 'Creatine ');
  await page.click('#supp-save');
  await expect(page.locator('#toast')).toContainText('already on your list');
  await expect(page.locator('#supp-dialog')).toBeVisible();
});

test('the list belongs to one person', async ({ page, app }) => {
  await app.tab('food');
  await add(page, 'creatine', '5 grams');
  await check(page, 'Creatine').click();
  await app.signIn(person('one'));
  await app.tab('food');
  await expect(check(page, 'Creatine')).toHaveAttribute('aria-pressed', 'true');
  await app.signOut();
  await app.tab('food');
  await expect(page.locator('[data-supp]')).toHaveCount(0);
  await app.signIn(person('two'));
  await app.tab('food');
  await expect(page.locator('[data-supp]')).toHaveCount(0);
});

test('damaged saved data does not break the Food page', async ({ page, app }) => {
  for (const bad of ['{"list":5,"taken":[]}', '{"list":[null,{"id":"x"},{"id":"creatine","name":"Creatine"}],"taken":{"x":3}}', 'nope']) {
    await page.evaluate((v) => localStorage.setItem('kinetik.supplements.v1', v), bad);
    await page.reload();
    await app.tab('food');
    await expect(page.locator('#supp-add')).toBeVisible();
  }
});

for (const [width, scheme] of [[360, 'light'], [360, 'dark'], [430, 'light']]) {
  test(`supplements fit and read well at ${width} wide in ${scheme}`, async ({ page, app }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.emulateMedia({ colorScheme: scheme });
    await app.tab('food');
    await add(page, 'protein', 'One very heaping scoop of powder', [120, 24]);
    await add(page, 'multivitamin', '1 tablet');
    const fits = () => page.evaluate(() => {
      const open = document.querySelector('dialog[open]') || document.getElementById('panel-food');
      const small = [...open.querySelectorAll('button, input, a')].filter((e) => e.offsetParent && e.type !== 'date' && (e.closest('#supp-card') || e.closest('dialog')))
        .filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((e) => e.id || e.textContent.trim());
      return { small, wide: document.documentElement.scrollWidth > innerWidth || open.scrollWidth > open.clientWidth + 1 };
    });
    expect(await fits()).toEqual({ small: [], wide: false });
    await page.click('#supp-add');
    expect(await fits()).toEqual({ small: [], wide: false });
    for (const id of [...Object.keys(SUPPLEMENTS).filter((x) => !['protein', 'multivitamin'].includes(x)), 'own']) {
      if (!await page.locator('#supp-pick-dialog').isVisible()) await page.click('#supp-add');
      await page.click(`[data-supp-pick="${id}"]`);
      expect(await fits(), id).toEqual({ small: [], wide: false });
      expect(await page.locator('#supp-save').evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight), id).toBe(true);
      await page.click('#supp-dialog .icon-close');
    }
  });
}
