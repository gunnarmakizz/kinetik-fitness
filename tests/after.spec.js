import { test, expect, person, saved, put, lift, daysAgo } from './helpers.js';
import { eats, afterFood, isLong, AFTER_FOODS, STARTER_FOODS, SKIPS } from '../src/after.js';
import { FOODS } from '../src/foods.js';

const card = (page) => page.locator('#after-card');
const meal = (uid, label, calories, protein, carbs = 10, date = daysAgo(2)) => put('nutritionLogs', {
  ownerId: uid, day: date.toLocaleDateString('en-CA'), label, calories, protein, carbs, fat: 5, createdAt: date.toISOString()
});
const cardio = async (page, name, minutes) => {
  await page.click('#tab-today');
  await page.click('#open-cardio');
  await page.click(`[data-cardio=${name}]`);
  await page.fill('#cardio-minutes', String(minutes));
  await page.click('#cardio-save');
};
const skip = async (page, ...ids) => {
  await page.click('#settings-btn');
  for (const id of ids) await page.click(`[data-skip=${id}]`);
  await page.click('#settings-dialog .icon-close');
};

test('foods someone does not eat are recognized by name', async () => {
  for (const [name, id, ok] of [
    ['Cheeseburger, fast food', 'red', false], ['Turkey burger', 'red', true], ['Veggie burger patty', 'red', true], ['Lamb chop', 'red', false],
    ['Chicken & Rice', 'red', true], ['Ham and cheese sandwich', 'pork', false], ['Graham crackers', 'pork', true], ['Turkey bacon', 'pork', true],
    ['Turkey bacon', 'chicken', false], ['Hot dog, no bun', 'pork', false], ['Peanut butter', 'dairy', true], ['Peanut butter', 'nuts', false],
    ['Glazed doughnut', 'nuts', true], ['Butternut squash', 'nuts', true], ['Almond milk, unsweetened', 'dairy', true], ['Almond milk, unsweetened', 'nuts', false],
    ['Eggplant', 'eggs', true], ['Scrambled eggs', 'eggs', false], ['Tuna steak', 'red', true], ['Tuna steak', 'fish', false], ['Cauliflower steak', 'red', true],
    ['Mac and cheese', 'dairy', false], ['Whole wheat bread', 'gluten', false], ['Gluten-free bread', 'gluten', true], ['Corn tortilla', 'gluten', true]
  ]) expect(eats(name, [id]), `${name} / ${id}`).toBe(ok);
});

test('every kind of food in the list is sorted by what someone skips', async () => {
  const has = {
    red: ['Filet mignon', 'Tri-tip', 'Prime rib', 'Short ribs', 'Oxtail', 'Barbacoa', 'Kielbasa', 'Big Mac', 'Whopper', 'Quarter Pounder with cheese', 'Moussaka', 'Stuffed cabbage roll', 'Stuffed grape leaves', 'Taco Bell crunchy taco', 'Reuben sandwich', 'French dip sandwich', 'Elk, ground', 'Bibimbap', 'Subway Club sub', 'Chicken fried steak'],
    pork: ['Spam', 'Kielbasa', 'Liverwurst', 'Lard', 'Wonton soup', 'Potstickers, frozen', 'Shumai', 'Pork bao bun', 'Cuban sandwich', 'Club sandwich', 'Italian sub', 'Pozole', 'Filipino adobo, with rice', 'Italian wedding soup', 'Antipasto', 'Ramen bowl, restaurant', 'Biscuit with gravy', 'Eggs Benedict', 'Chicken cordon bleu', 'Hot and sour soup'],
    chicken: ['Moo goo gai pan', 'Matzo ball soup', 'White chili', 'Filipino adobo, with rice', 'Bone broth', 'Club sandwich', 'Subway Club sub', 'Quail'],
    fish: ['Flounder or sole', 'Haddock', 'Pollock', 'Perch', 'Mackerel', 'Herring, pickled', 'Sea bass', 'Grouper', 'Snapper', 'Oysters', 'Oyster sauce', 'Fried calamari', 'Squid', 'Octopus', 'Eel', 'Ceviche', 'Caviar', 'Worcestershire sauce', 'Fresh spring roll', 'Salmon nigiri', 'Anchovies, canned'],
    dairy: ['Kefir', 'Eggnog', 'Gouda', 'Gruyere', 'Queso fresco', 'Velveeta', 'Whipped topping', 'Ghee', 'Paneer', 'Halloumi', 'Labneh', 'Skyr, plain', 'Gelato', 'Custard', 'Flan', 'Tiramisu', 'Rice pudding', 'Chocolate mousse', 'Cannoli', "M&M's", 'Twix', 'White chocolate', 'Fudge', 'Toffee', 'Ranch dressing, light', 'Hollandaise sauce', 'Tzatziki', 'Spinach and artichoke dip', 'French onion dip', 'Layered dip', 'Vodka sauce', 'Lobster bisque', 'Risotto', 'Baked ziti', 'Manicotti', 'Stuffed shells', 'Caprese salad', 'Spanakopita', 'Greek salad, no dressing', 'Reuben sandwich', 'Big Mac', 'Chile relleno', 'French onion soup', 'Potato soup', 'Macchiato, sweetened', 'Bubble tea', 'Horchata', 'White Russian', 'Chicken tikka masala sauce', 'Korma sauce', 'Brioche', 'Croissant, chocolate', 'Quest bar', 'Protein water', 'Crab rangoon', 'Tuna melt', 'Goldfish crackers', 'Italian sub', 'Banana split', 'Taco Bell soft taco', 'Protein chips', 'Keto bar', 'Caramel sauce', 'Frosting', 'Broccoli salad', 'Green bean casserole'],
    eggs: ['Thousand Island dressing', 'Broccoli salad', 'Caesar dressing', 'Eggnog', 'Custard', 'Flan', 'Tiramisu', 'Hollandaise sauce', 'Lemon meringue pie', 'Huevos rancheros', 'Brioche', 'Challah', 'Garlic aioli', 'Angel food cake', 'Matzo ball soup', 'Chilaquiles', 'RXBAR', 'Quail egg'],
    nuts: ['Keto bar', 'Baklava', 'Butterfinger', 'Clif bar', 'KIND bar', 'Luna bar', 'RXBAR', 'Quest bar', 'Chestnuts', 'Pesto', 'Muesli', 'Snickers bar', "Reese's Peanut Butter Cups"],
    gluten: ['Lavash', 'Green bean casserole', 'Focaccia', 'Brioche', 'Challah', 'Croutons', 'Scone', 'Hush puppies', 'Matzo', 'Crepe, plain', 'Popover', 'Chapati or roti', 'Paratha', 'Injera', 'Croissant, chocolate', 'Wheat germ', 'Flour, all-purpose', 'Vegetable tempura', 'Gnocchi, potato', 'Cannoli', 'Baklava', 'Churro', 'Beignet', 'Apple strudel', 'Jelly doughnut', 'Eclair or cream puff', 'Vanilla wafers', 'Fig bar', 'Snickerdoodle', 'Biscotti', 'Lemon bar', 'Blondie', "S'more", 'Fruit cobbler', 'Fruit crisp', 'Tiramisu', 'Twix', 'Licorice', 'Calzone, with meat', 'Beef empanada', 'Beef chimichanga', 'Pierogi', 'Potato knish', 'Wonton soup', 'Potstickers, frozen', 'Shumai', 'Samosa', 'Baked ziti', 'Manicotti', 'Stuffed shells', 'Cheese tortellini, no sauce', 'Turkey tetrazzini', 'Chicken chow mein', 'Lo mein', 'Chicken teriyaki', 'Soy sauce', 'Hoisin sauce', 'Bruschetta', 'Spanakopita', 'Tabbouleh', 'Apple turnover', 'Sopaipilla, with honey', 'Gordita, with beef', 'Big Mac', 'Whopper', 'McChicken', 'Quarter Pounder with cheese', 'Tuna melt', 'Farro, dry', 'Muesli', 'Fettuccine alfredo', 'Chicken cordon bleu', 'Chicken parmesan', 'Veal parmesan', 'Breaded pork chop', 'KFC chicken strips', 'Chicken tenders', 'Fried chicken thigh', 'Popcorn chicken', 'Chicken fried steak', 'Fish sticks', 'Onion rings', 'Taco Bell soft taco', 'Eggs Benedict', 'Sesame chicken', 'Orange chicken', 'Matzo ball soup', 'Crab rangoon', 'Steak fajita', 'Fried catfish', 'French onion soup']
  };
  const free = {
    red: ['Goat milk', 'Steak sauce', 'Turkey, dark meat', 'Whole chicken, meat only', 'Turkey hot dog, no bun', 'Meatless hot dog', 'Vegetable broth', 'Plant-based sausage'],
    pork: ['Beef hot dog, no bun', 'Turkey hot dog, no bun', 'Meatless hot dog', 'Turkey pepperoni', 'Short ribs'],
    chicken: ['Chicken fried steak', 'Plant-based chicken nuggets', 'Chickpea pasta'],
    fish: ['Sushi rice', 'Vegetable sushi roll', 'Avocado sushi roll', 'Goldfish crackers', 'Oyster crackers', 'Vegetable spring roll, frozen'],
    dairy: ['Soy yogurt', 'Coconut yogurt', 'Dairy-free cheese slice', 'Cream soda', 'Sunflower seed butter', 'Cashew milk, unsweetened', 'Coconut milk, canned', 'Chocolate almond milk', 'Apple butter'],
    eggs: ['Vegan mayonnaise', 'Eggplant parmesan'],
    nuts: ['Water chestnuts', 'Butternut squash soup', 'Nutritional yeast', 'Doughnut holes', 'Coconut milk, canned'],
    gluten: ['Spaghetti squash', 'Chickpea pasta', 'Hearts of palm pasta', 'Glass noodles', 'Shirataki noodles', 'Burrito bowl, chicken with rice', 'Beef hot dog, no bun', 'Pancake syrup, sugar free', 'Almond flour', 'Coconut flour', 'Gluten-free pasta', 'Buckwheat', 'Corn tortilla', 'Basmati rice']
  };
  const listed = new Set(FOODS.map((f) => f.name));
  const wrong = [];
  for (const [lists, ok] of [[has, false], [free, true]]) for (const [id, names] of Object.entries(lists)) for (const name of names) {
    if (!listed.has(name)) wrong.push(`${name} is not in the list`);
    else if (eats(name, [id]) !== ok) wrong.push(`${name} / ${id}`);
  }
  expect(wrong).toEqual([]);
});

test('there is always something to suggest, whatever someone skips', async () => {
  const all = SKIPS.map((s) => s.id);
  const pick = (skips, extra = {}) => afterFood({ logs: [], today: '2026-05-05', since: '2026-05-05T10:00:00Z', skips, avoid: [], calLeft: 2000, long: false, ...extra });
  for (const long of [false, true]) {
    expect(pick(all, { long }).food.label).toBeTruthy();
    for (const id of all) {
      const { food } = pick([id], { long });
      expect(eats(food.label, [id]), `${food.label} / ${id}`).toBe(true);
      expect(food.protein).toBeGreaterThanOrEqual(15);
      if (long) expect(food.carbs).toBeGreaterThanOrEqual(30);
    }
  }
  // Every listed ingredient is one that can be skipped
  for (const f of AFTER_FOODS) for (const h of f.has) expect(all).toContain(h);
  // It fits the calories that are left when something can
  expect(pick([], { calLeft: 300 }).food.calories).toBeLessThanOrEqual(300);
});

test('the numbers on every suggested food add up from the USDA food list', async () => {
  // What each one is made of: food, serving, how many
  const made = {
    'Protein Shake (1 oz whey, 1 cup skim milk)': [['Whey protein powder', '1 oz', 1], ['Skim milk', '1 cup', 1]],
    'Yogurt Bowl (6 oz Greek yogurt, 1/2 cup blueberries, 1/4 cup granola)': [['Greek yogurt, nonfat plain', '6 oz container', 1], ['Blueberries', '1 cup', 0.5], ['Granola', '1/2 cup', 0.5]],
    'Chicken & Rice (4 oz chicken, 1 cup rice)': [['Chicken breast', '4 oz cooked', 1], ['White rice', '1 cup cooked', 1]],
    'Eggs & Toast (2 scrambled eggs, 2 slices)': [['Scrambled eggs or omelet', '2 eggs', 1], ['Whole wheat bread', '1 slice', 2]],
    'Salmon (4 oz cooked)': [['Salmon', '4 oz cooked', 1]],
    'Sirloin steak (4 oz cooked)': [['Sirloin steak', '4 oz cooked', 1]],
    'Lentils (1 cup cooked)': [['Lentils', '1/2 cup cooked', 2]],
    'Tofu, firm (1/2 cup)': [['Tofu, firm', '1/2 cup', 1]],
    'Edamame (1 cup shelled)': [['Edamame', '1/2 cup shelled', 2]]
  };
  for (const f of [...STARTER_FOODS, ...AFTER_FOODS]) {
    expect(made[f.label], f.label).toBeTruthy();
    for (const key of ['calories', 'protein', 'carbs', 'fat']) {
      const sum = made[f.label].reduce((n, [name, serving, times]) => n + times * FOODS.find((x) => x.name === name && x.serving === serving)[key], 0);
      expect(Math.abs(f[key] - sum), `${f.label} ${key}: ${sum}`).toBeLessThanOrEqual(0.6);
    }
  }
});

test('carbs only come up after more than 90 minutes of running or riding', async () => {
  const w = (name, minutes) => isLong({ type: 'cardio', name, durationSec: minutes * 60 });
  expect([w('Run', 75), w('Run', 90), w('Run', 91), w('Bike', 120), w('Walk', 120)]).toEqual([false, false, true, true, false]);
});

test('after a workout, one food and three stretches, done in two taps', async ({ page, app }) => {
  const uid = await app.signIn(person('food'));
  await meal(uid, 'Turkey chili', 400, 35);
  await meal(uid, 'Turkey chili', 400, 35, 10, daysAgo(3));
  await meal(uid, 'Apple', 95, 0);
  await expect(card(page)).toBeHidden();
  await app.add('leg press');
  await app.check();
  await app.finish();
  const box = page.locator('#summary-after');
  await expect(box).toContainText('Good after leg day');
  await expect(box).toContainText('Turkey chili');
  await expect(box).toContainText('Has 35g protein. You have 150g left today.');
  await expect(box).toContainText('3 easy leg stretches');
  await box.locator('[data-after-food]').click();
  await expect(box).toContainText('Added to your food today');
  await expect(box.locator('[data-after-food]')).toHaveCount(0);
  await expect.poll(async () => (await saved('nutritionLogs', uid)).filter((m) => m.label === 'Turkey chili').length).toBe(3);
  await page.click('#summary-dialog form .btn');
  // It stays on Today, without a character
  await expect(card(page)).toContainText('1 of 2 done');
  await expect(card(page).locator('svg')).toHaveCount(0);
  await card(page).locator('[data-after-stretch]').click();
  await expect(page.locator('#stretch-title')).toHaveText('Stretch 1 of 3');
  while (await page.locator('#stretch-dialog').isVisible()) await page.click('#stretch-done');
  await page.click('#tab-today');
  await expect(card(page)).toContainText('2 of 2 done');
  // Taking the food out of the log brings the suggestion back
  await page.click('#tab-food');
  await page.locator('[data-del-meal]').click();
  await page.click('#tab-today');
  await expect(card(page)).toContainText('1 of 2 done');
  await expect(card(page).locator('[data-after-food]')).toBeVisible();
});

test('the food goes on today, even while an older day is open', async ({ page, app }) => {
  const uid = await app.signIn(person('older'));
  await app.tab('food');
  await page.fill('#nutrition-day-input', '2026-01-05');
  await cardio(page, 'Walk', 20);
  await card(page).locator('[data-after-food]').click();
  await expect(card(page)).toContainText('Added to your food today');
  await expect.poll(async () => (await saved('nutritionLogs', uid)).map((m) => m.day)).toEqual([new Date().toLocaleDateString('en-CA')]);
});

test('someone who already hit their protein is told so and nothing more', async ({ page, app }) => {
  const uid = await app.signIn(person('hit'));
  await meal(uid, 'Huge steak', 900, 160, 0, daysAgo(0));
  await lift(uid, [['bench', [100, 5]], ['squat', [100, 5]]], daysAgo(0));
  await app.tab('today');
  await expect(card(page)).toContainText('Good after this workout');
  await expect(card(page)).toContainText('You hit your protein goal today');
  await expect(card(page).locator('[data-after-food]')).toHaveCount(0);
});

test('yesterday\'s workout and a logged stretch do not bring up the card', async ({ page, app }) => {
  const uid = await app.signIn(person('quiet'));
  await lift(uid, [['bench', [100, 5]]], daysAgo(1));
  await cardio(page, 'Stretch', 10);
  await expect(page.locator('#week-count-text')).toBeVisible();
  await expect(card(page)).toBeHidden();
  await app.tab('recovery');
  await expect(page.locator('[data-part=legs]')).toContainText('Not yet');
});

test('a run fills in the legs on the body chart, with leg stretches', async ({ page, app }) => {
  await app.signIn(person('run'));
  await cardio(page, 'Run', 100);
  await expect(card(page)).toContainText('Good after your run');
  await expect(card(page)).toContainText(/Has \d+g carbs to refill your energy/);
  await app.tab('recovery');
  await expect(page.locator('[data-part=legs]')).toContainText('Today · Run');
  await expect(page.locator('[data-part=chest]')).toContainText('Not yet');
  await expect(page.locator('#body-map [data-body=legs]').first()).toHaveAttribute('data-ago', '1');
  await expect(page.locator('#stretch-list .muted').first()).toContainText('calf');
  await expect(page.locator('#recovery-note')).not.toContainText('Log a workout');
});

test('foods I don\'t eat are never suggested, and red meat covers pork', async ({ page, app }) => {
  const uid = await app.signIn(person('skip'));
  for (const n of [2, 3, 4]) await meal(uid, 'Beef chili', 450, 38, 20, daysAgo(n));
  await meal(uid, 'Chicken wrap', 420, 32, 40);
  await cardio(page, 'Bike', 30);
  await expect(card(page)).toContainText('Beef chili');
  await page.click('#settings-btn');
  await page.click('[data-skip=red]');
  await expect(page.locator('[data-skip=pork]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-skip=pork]');
  await expect(page.locator('[data-skip=red]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#settings-dialog .icon-close');
  await expect(card(page)).toContainText('Chicken wrap');
  await skip(page, 'chicken', 'gluten');
  await expect(card(page)).not.toContainText(/chicken|beef|toast/i);
  // Kept after reopening, and quick add on the Food page follows it for someone new
  await page.reload();
  await expect(card(page)).not.toContainText(/chicken|beef|toast/i);
  await app.signOut();
  await skip(page, 'chicken', 'dairy');
  await app.tab('food');
  await expect(page.locator('#usual-list > div')).toHaveCount(4);
  await expect(page.locator('#usual-list')).not.toContainText(/chicken|yogurt|shake/i);
});

test('the choices of a guest move to their account and to nobody else', async ({ page, app }) => {
  await skip(page, 'fish');
  await app.signIn(person('mine'));
  await page.click('#settings-btn');
  await expect(page.locator('[data-skip=fish]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#settings-dialog .icon-close');
  await app.signOut();
  await page.click('#settings-btn');
  await expect(page.locator('[data-skip=fish]')).toHaveAttribute('aria-pressed', 'false');
});

test('a food name with code in it is shown as text', async ({ page, app }) => {
  const uid = await app.signIn(person('code'));
  await meal(uid, '<img src=x onerror=alert(1)> stew', 400, 30);
  await cardio(page, 'Run', 20);
  await expect(card(page)).toContainText('<img src=x');
  await expect(card(page).locator('img')).toHaveCount(0);
});

for (const [width, scheme] of [[360, 'light'], [360, 'dark'], [430, 'light']]) {
  test(`the card, the summary and the food choices fit at ${width} wide in ${scheme}`, async ({ page, app }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.emulateMedia({ colorScheme: scheme });
    const uid = await app.signIn(person('fit'));
    await meal(uid, 'Grandma’s extra special slow cooked turkey and vegetable casserole', 400, 35, 60);
    const check = async (box) => expect(await page.locator(box).evaluate((el) => ({
      wide: document.documentElement.scrollWidth > innerWidth || el.scrollWidth > el.clientWidth + 1,
      small: [...el.querySelectorAll('button')].filter((b) => b.offsetParent && (b.getBoundingClientRect().height < 43.5 || b.scrollWidth > b.clientWidth + 1)).map((b) => b.textContent.trim())
    })), box).toEqual({ wide: false, small: [] });
    await app.add('leg press');
    await app.check();
    await app.finish();
    await check('#summary-dialog');
    // Otis has his own green, and the two numbers share a row
    expect(await page.locator('#summary-after .g-skull').first().evaluate((el) => getComputedStyle(el).fill)).not.toBe('rgb(0, 0, 0)');
    const tops = await page.locator('#summary-stats .kpi').evaluateAll((l) => l.map((k) => Math.round(k.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    await page.click('#summary-dialog form .btn');
    await check('#after-card');
    await cardio(page, 'Walk', 60);
    await expect(card(page)).toContainText('Good after your walk');
    await check('#after-card');
    await app.tab('recovery');
    await expect(page.locator('[data-part=legs]')).toContainText('Today · Walk');
    await check('#panel-recovery');
    await page.click('#settings-btn');
    await check('#settings-dialog');
  });
}
