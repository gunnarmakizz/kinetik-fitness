import { test, expect, person } from './helpers.js';
import { FOODS } from '../src/foods.js';
import { KINDS, NUTRIENTS, HIGH, MEALS, foodFacts, foodNamed } from '../src/food-facts.js';
import { STARTER_FOODS, AFTER_FOODS } from '../src/after.js';

const food = (name, serving) => FOODS.find((f) => f.name === name && (!serving || f.serving === serving));
const facts = (name, serving) => foodFacts(food(name, serving));
const pick = async (page, text) => {
  await page.fill('#meal-label', text);
  await page.locator('[data-food]').first().click();
};
const LINK = /^https:\/\/(www\.fda\.gov|www\.nccih\.nih\.gov|pubmed\.ncbi\.nlm\.nih\.gov|medlineplus\.gov|fdc\.nal\.usda\.gov)\//;

test('every food card is backed by the measured numbers and a source', () => {
  const names = Object.values(KINDS).flatMap((k) => k.foods);
  expect(new Set(names).size, 'a food is in two kinds').toBe(names.length);
  for (const name of names) expect(food(name), name).toBeTruthy();
  for (const key of Object.keys(HIGH)) expect(food(...key.split('|')), key).toBeTruthy();
  const cards = FOODS.map((f) => [f, foodFacts(f)]).filter(([, c]) => c);
  expect(cards.length).toBeGreaterThan(270);
  for (const [f, c] of cards) {
    const where = `${f.name}, ${f.serving}`;
    expect(c.steps.length, where).toBeGreaterThan(0);
    expect(c.sources.length, where).toBeGreaterThan(0);
    for (const [name, url] of c.sources) { expect(name, where).toBeTruthy(); expect(url, where).toMatch(LINK); expect(url, where).not.toContain('/ency/'); }
    expect(new Set(c.sources.map(([, url]) => url)).size, where).toBe(c.sources.length);
    const words = `${c.lead} ${c.rest} ${c.steps.flat().join(' ')} ${c.limits.join(' ')} ${c.watch}`;
    expect(words, where).not.toMatch(/undefined|\bNaN\b|you should|you need to eat|we recommend|cures?\b|superfood|\bbad\b|unhealthy|\bavoid\b/i);
    // "High in" is only for 20% of a day or more, the FDA's own line
    for (const [, percent] of c.high) expect(percent, where).toBeGreaterThanOrEqual(20);
  }
  for (const [key, n] of Object.entries(NUTRIENTS)) { expect(n.does, key).toBeTruthy(); expect(n.source[1], key).toMatch(LINK); }
});

test('the facts match what is really in the food', () => {
  // Beef and lentils have some iron, but under 20% of a day, so neither is called high in it
  expect(facts('Ground beef, 80% lean', '4 oz cooked').lead).toBe('High in vitamin B12, zinc and selenium');
  expect(facts('Lentils').lead).toBe('High in folate and fiber');
  expect(facts('Salmon').lead).toContain('vitamin D');
  // The side by side only compares the same amount, and marks the one you picked
  const beef = facts('Ground beef, 80% lean', '4 oz cooked').compare;
  expect(beef.map((r) => [r.label, r.calories, r.protein, r.mine])).toEqual([['80% lean', 306, 29, true], ['85% lean', 284, 29, false], ['90% lean', 246, 30, false], ['93% lean', 219, 30, false]]);
  expect(facts('Whole milk').compare).toHaveLength(4);
  // Warnings that matter
  expect(facts('Spinach, cooked').watch).toContain('blood thinner');
  expect(facts('Grapefruit').watch).toContain('medicine');
  expect(facts('Beef liver').watch).toContain('pregnant');
  expect(facts('Ground beef, 80% lean', '4 oz raw').watch).toContain('160°F');
  expect(facts('Chicken breast', '4 oz raw').watch).toContain('165°F');
  // The newer foods have the same care
  expect(facts('Basmati rice').steps.flat().join(' ')).toContain('glucose');
  expect(facts('Filet mignon').watch).toContain('145°F');
  expect(facts('Swiss chard').watch).toContain('blood thinner');
  expect(facts('Chicken liver').watch).toContain('pregnant');
  expect(facts('Snapper').watch).toContain('mercury');
  // Nothing solid to say means no card
  for (const name of ['Cola', 'Celery', 'Pepperoni pizza', 'Glazed doughnut']) expect(facts(name), name).toBeNull();
});

test('About this food opens the facts and never gets in the way', async ({ page, app }) => {
  await app.signIn(person('facts'));
  await app.tab('food');
  await expect(page.locator('#food-about')).toBeHidden();
  await pick(page, 'ground beef 80');
  await page.click('#food-about');
  await expect(page.locator('#food-title')).toHaveText('Ground beef, 80% lean');
  await expect(page.locator('#food-lead')).toContainText('vitamin B12');
  await expect(page.locator('#food-compare')).toContainText('80% lean (yours)');
  await expect(page.locator('#food-limits')).toContainText('Saturated fat');
  await expect(page.locator('#food-sources')).toBeHidden();
  await page.click('#food-more summary');
  await expect(page.locator('#food-sources a').first()).toBeVisible();
  await expect(page.locator('#food-sources a').first()).toHaveAttribute('href', LINK);
  await page.setViewportSize({ width: 360, height: 640 });
  expect(await page.locator('#food-dialog .dialog-body').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.click('#food-dialog .icon-close');
  // Your food is still there, ready to add
  await expect(page.locator('#meal-cal')).toHaveValue('306');
  await expect(page.locator('#food-about')).toBeFocused();
  await page.click('.meal-submit-btn');
  await expect(page.locator('#meal-list')).toContainText('Ground beef, 80% lean');
  await expect(page.locator('#food-about')).toBeHidden();
  // The same food from your own list still has its facts
  await pick(page, 'ground beef 80');
  await expect(page.locator('#serving-size')).toHaveText('You logged this before');
  await page.click('#food-about');
  await expect(page.locator('#food-title')).toHaveText('Ground beef, 80% lean');
  await page.click('#food-dialog .icon-close');
  // No facts, no button. A name you typed yourself has none either
  await pick(page, 'celery');
  await expect(page.locator('#serving-row')).toBeVisible();
  await expect(page.locator('#food-about')).toBeHidden();
  await page.fill('#meal-label', 'Grandma’s salmon');
  await expect(page.locator('#food-about')).toBeHidden();
});

test('every quick add food has facts that add up', () => {
  for (const f of new Set([...STARTER_FOODS, ...AFTER_FOODS])) expect(foodFacts(foodNamed(f.label)), f.label).toBeTruthy();
  for (const [label, meal] of Object.entries(MEALS)) {
    const f = [...STARTER_FOODS, ...AFTER_FOODS].find((x) => x.label === label);
    const c = foodFacts(foodNamed(label));
    // What is in it adds up to the numbers on the row
    expect(c.compare.reduce((n, r) => n + r.calories, 0), label).toBe(f.calories);
    expect(c.compare.reduce((n, r) => n + r.protein, 0), label).toBe(f.protein);
    expect(c.steps[0][0], label).toBe(`Protein, ${f.protein} grams`);
    expect(c.watch, label).not.toContain('cook it');
    for (const [, name, serving] of meal.parts) expect(food(name, serving), name).toBeTruthy();
    for (const [, percent] of c.high) expect(percent, label).toBeGreaterThanOrEqual(20);
    for (const [, url] of c.sources) expect(url, label).toMatch(LINK);
    expect(`${c.lead} ${c.rest} ${c.steps.flat().join(' ')} ${c.note} ${c.watch}`, label).not.toMatch(/undefined|\bNaN\b|you should|\bavoid\b/i);
  }
  const lead = (start) => foodFacts(foodNamed(Object.keys(MEALS).find((l) => l.startsWith(start)))).lead;
  // Powders and granola differ by brand, so none of their vitamins are counted
  expect(lead('Protein Shake')).toBe('High in vitamin B12 and calcium');
  expect(lead('Yogurt')).toBe('High in vitamin B12 and selenium');
  // Chicken & Rice has close to a day of niacin, and other USDA entries for chicken land a little under it
  const rice = foodFacts(foodNamed('Chicken & Rice (4 oz chicken, 1 cup rice)'));
  expect(rice.steps.map(([title]) => title)).toContain('Niacin, about a full day’s worth');
  expect(facts('Beef liver').steps.map(([title]) => title)).toContain('Vitamin B12, at least a full day’s worth');
  // Logged more than once, or typed by hand
  expect(foodNamed('Salmon (2 × 4 oz cooked)').name).toBe('Salmon');
  expect(foodNamed('Salmon (4 oz cooked) × 2').name).toBe('Salmon');
  for (const typed of ['Salmon', 'Grandma’s salmon (4 oz cooked)', '', undefined]) expect(foodNamed(typed), typed).toBeNull();
});

test('tapping a quick add food opens Sprout, and + still adds it', async ({ page, app }) => {
  await app.signIn(person('quickfacts'));
  await app.tab('food');
  const row = page.locator('#usual-list > div').filter({ hasText: 'Eggs & Toast' }).or(page.locator('#usual-list > div').filter({ hasText: 'Yogurt Bowl' })).first();
  await row.locator('[data-food-facts]').click();
  await expect(page.locator('#food-title')).toHaveText('Yogurt Bowl');
  await expect(page.locator('#food-art .sprout')).toBeVisible();
  await expect(page.locator('#food-compare h2')).toHaveText('What’s in it');
  await expect(page.locator('#food-rows tr')).toHaveCount(3);
  await expect(page.locator('#food-compare')).toContainText('differs by brand');
  await page.setViewportSize({ width: 360, height: 640 });
  expect(await page.locator('#food-dialog .dialog-body').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.click('#food-dialog .icon-close');
  await expect(row.locator('[data-food-facts]')).toBeFocused();
  // Looking adds nothing
  await expect(page.locator('#meal-list')).not.toContainText('Yogurt');
  await row.locator('[data-preset]').click();
  await expect(page.locator('#meal-list')).toContainText('Yogurt Bowl');
  // The facts are still there once it is one of your usual foods, and a food you typed has none
  await page.fill('#meal-label', 'Grandma’s <b>soup</b>');
  await page.fill('#meal-cal', '200');
  await page.fill('#meal-p', '9');
  await page.click('.meal-submit-btn');
  const mine = page.locator('#usual-list > div').filter({ hasText: 'soup' });
  await expect(mine).toContainText('Grandma’s <b>soup</b>');
  await expect(mine.locator('[data-food-facts]')).toHaveCount(0);
  await expect(page.locator('#usual-list [data-food-facts]').filter({ hasText: 'Yogurt Bowl' })).toBeVisible();
  // The side by side is back for a single food
  await pick(page, 'ground beef 80');
  await expect(page.locator('#food-about .sprout')).toBeVisible();
  await page.click('#food-about');
  await expect(page.locator('#food-compare h2')).toHaveText('Same amount, side by side');
  await expect(page.locator('#food-compare')).not.toContainText('differs by brand');
});
