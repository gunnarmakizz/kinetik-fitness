import { test, expect } from './helpers.js';
import { EXERCISES } from '../src/data.js';
import { FOODS } from '../src/foods.js';

test('what people type finds the exercise, dumbbells first', async ({ page, app }) => {
  await page.click('#own-workout-btn');
  const names = page.locator('#picker-list strong');
  const finds = {
    // Already in Kinetik, but the word dumbbell hid them
    'dumbbell lateral raise': 'Lateral Raise', 'dumbbell hammer curl': 'Hammer Curl', 'dumbbell shrug': 'Shrug', 'dumbbell front raise': 'Front Raise',
    'dumbbell rear delt fly': 'Rear Delt Fly', 'dumbbell overhead tricep extension': 'Overhead Tricep Extension', 'dumbbell farmers walk': "Farmer's Carry (steps)",
    'db row': 'One-Arm Dumbbell Row', 'dumbbells arnold': 'Arnold Press', 'dumbbell wrist curl': 'Wrist Curl', 'incline dumbbell bench press': 'Incline Dumbbell Press',
    // New ones with dumbbells
    'dumbbell bulgarian split squat': 'Dumbbell Bulgarian Split Squat', 'dumbbell step up': 'Dumbbell Step-Up', 'dumbbell reverse lunge': 'Dumbbell Reverse Lunge',
    'dumbbell walking lunge': 'Dumbbell Walking Lunge', 'dumbbell bent over row': 'Bent-Over Dumbbell Row', 'standing dumbbell press': 'Standing Dumbbell Press',
    'dumbbell skull crusher': 'Dumbbell Skull Crusher', 'dumbbell incline fly': 'Incline Dumbbell Fly', 'dumbbell snatch': 'Dumbbell Snatch', 'dumbbell clean and press': 'Dumbbell Clean and Press',
    'dumbbell side bend': 'Dumbbell Side Bend', 'zottman': 'Zottman Curl', 'dumbbell hamstring curl': 'Dumbbell Leg Curl', 'hex press': 'Dumbbell Squeeze Press',
    // At the gym
    'smith bench press': 'Smith Machine Bench Press', 'smith hip thrust': 'Smith Machine Hip Thrust', 'power clean': 'Power Clean', 'assisted dip': 'Assisted Dip Machine',
    'sled push': 'Sled Push (steps)', 'pendlay row': 'Pendlay Row', 'captains chair': 'Captain’s Chair Knee Raise', 'single leg press': 'Single-Leg Press', 'pendulum squat': 'Hack Squat',
    'weighted pull up': 'Pull-Up / Assisted Pull-Up', 'wide grip lat pulldown': 'Lat Pulldown', 'band pull apart': 'Band Pull-Apart', 'curtsy lunge': 'Curtsy Lunge'
  };
  const missed = [];
  for (const [typed, name] of Object.entries(finds)) {
    await page.fill('#picker-search', typed);
    const first = await names.first().textContent({ timeout: 1000 }).catch(() => 'nothing');
    if (first !== name) missed.push(`${typed}: ${first}`);
  }
  expect(missed).toEqual([]);
  expect(EXERCISES.length).toBeGreaterThan(230);
});

test('everyday dishes, takeout and drinks are in the food search', async ({ page, app }) => {
  await app.tab('food');
  const names = page.locator('#food-matches strong');
  const missed = [];
  for (const typed of ['carbonara', 'chicken katsu', 'green curry', 'fish and chips', 'onigiri', 'udon', 'matcha latte', 'lobster roll', 'jerk chicken', 'chicken stir fry', 'protein coffee', 'overnight oats', 'curly fries', 'potato wedges', 'seaweed salad', 'turkey meatballs', 'baby back ribs', 'mochi', 'celsius', 'chimichurri', 'personal pizza', 'egg foo young', 'havarti', 'kohlrabi', 'chef salad', 'avocado toast']) {
    await page.fill('#meal-label', typed);
    if (!(await names.first().isVisible({ timeout: 1000 }).catch(() => false))) missed.push(typed);
  }
  expect(missed).toEqual([]);
  expect(FOODS.length).toBeGreaterThan(1450);
});

test('simple things people mix at home are in the food search, with each kind of milk', async ({ page, app }) => {
  await app.tab('food');
  const names = page.locator('#food-matches strong');
  const missed = [];
  const finds = {
    'protein shake': 'Protein shake, with whole milk',
    'protein shake with whole milk': 'Protein shake, with whole milk', 'whey and 2% milk': 'Protein shake, with 2% milk', 'protein shake skim': 'Protein shake, with skim milk',
    'protein shake almond milk': 'Protein shake, with almond milk', 'protein shake oat milk': 'Protein shake, with oat milk', 'protein shake soy milk': 'Protein shake, with soy milk',
    'protein shake lactose free': 'Protein shake, with lactose-free milk', 'protein shake water': 'Protein shake, with water',
    'oatmeal with whole milk': 'Oatmeal, made with whole milk', 'coffee with cream': 'Coffee, with half and half', 'cereal with milk': 'Oat ring cereal, with whole milk',
    'steak and rice': 'Steak and rice', 'chicken rice and broccoli': 'Chicken, rice and broccoli', 'toast with jam': 'Toast with jam', 'apple with peanut butter': 'Apple with peanut butter'
  };
  for (const [typed, name] of Object.entries(finds)) {
    await page.fill('#meal-label', typed);
    const first = await names.first().textContent({ timeout: 1000 }).catch(() => 'nothing');
    if (first !== name) missed.push(`${typed}: ${first}`);
  }
  expect(missed).toEqual([]);
});
