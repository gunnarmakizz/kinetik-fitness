// What Sprout says about each food. The numbers come from the USDA and every line from the source linked with it.
// They are facts, never advice to eat something. A food with nothing solid to say has no card.
import { FOODS } from './foods.js';

const MEDLINE = 'MedlinePlus (NIH)';
const USDA = ['USDA food data', 'https://fdc.nal.usda.gov/'];
const DAILY = ['FDA daily values', 'https://www.fda.gov/food/nutrition-facts-label/daily-value-nutrition-and-supplement-facts-labels'];
const SAFE = ['FDA safe cooking', 'https://www.fda.gov/food/buy-store-serve-safe-food/safe-food-handling'];
const FISH = ['FDA advice about fish', 'https://www.fda.gov/food/consumers/advice-about-eating-fish'];
const CAFFEINE = ['FDA on caffeine', 'https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much'];
const SALT = ['FDA on sodium', 'https://www.fda.gov/food/nutrition-education-resources-materials/sodium-your-diet'];
const SUGAR = ['FDA on added sugars', 'https://www.fda.gov/food/nutrition-facts-label/added-sugars-nutrition-facts-label'];
const OMEGA = ['NIH complementary health center', 'https://www.nccih.nih.gov/health/omega3-supplements-what-you-need-to-know'];
const PROTEIN = [`${MEDLINE}: protein`, 'https://medlineplus.gov/dietaryproteins.html'];
const CARBS = [`${MEDLINE}: carbs`, 'https://medlineplus.gov/carbohydrates.html'];
const FATS = [`${MEDLINE}: fats`, 'https://medlineplus.gov/dietaryfats.html'];
const MINERALS = [`${MEDLINE}: minerals`, 'https://medlineplus.gov/definitions/mineralsdefinitions.html'];
const VITAMINS = [`${MEDLINE}: vitamins`, 'https://medlineplus.gov/definitions/vitaminsdefinitions.html'];
const page = (name, id) => [`${MEDLINE}: ${name}`, `https://medlineplus.gov/${id}.html`];

export const NUTRIENTS = {
  fiber: { name: 'fiber', does: 'It helps digestion and makes you feel full faster.', source: page('fiber', 'dietaryfiber') },
  calcium: { name: 'calcium', does: 'It builds strong bones and helps your muscles move.', source: page('calcium', 'calcium') },
  iron: { name: 'iron', does: 'It helps your blood carry oxygen around your body.', source: page('iron', 'iron') },
  magnesium: { name: 'magnesium', does: 'It helps your muscles and nerves work.', source: MINERALS },
  potassium: { name: 'potassium', does: 'It helps your muscles contract and keeps your heartbeat regular.', source: page('potassium', 'potassium') },
  zinc: { name: 'zinc', does: 'It helps your body fight off germs and make protein.', source: MINERALS },
  selenium: { name: 'selenium', does: 'It helps your thyroid work and protects your cells from damage.', source: MINERALS },
  vitA: { name: 'vitamin A', does: 'It plays a part in your eyesight and immune system.', source: page('vitamin A', 'vitamina') },
  vitC: { name: 'vitamin C', does: 'It helps your body heal and take in iron.', source: page('vitamin C', 'vitaminc') },
  vitD: { name: 'vitamin D', does: 'It helps your body take in calcium, and your muscles need it to move.', source: page('vitamin D', 'vitamind') },
  vitE: { name: 'vitamin E', does: 'It plays a part in your immune system.', source: page('vitamin E', 'vitamine') },
  vitK: { name: 'vitamin K', does: 'It helps your blood clot and keeps bones healthy.', source: page('vitamin K', 'vitamink') },
  B6: { name: 'vitamin B6', does: 'It helps your body turn food into energy.', source: page('B vitamins', 'bvitamins') },
  B12: { name: 'vitamin B12', does: 'It keeps your nerves and blood cells healthy.', source: VITAMINS },
  niacin: { name: 'niacin', does: 'It’s a B vitamin that helps your body turn food into energy.', source: page('B vitamins', 'bvitamins') },
  folate: { name: 'folate', does: 'It’s a B vitamin your body needs to make new cells.', source: page('folic acid', 'folicacid') }
};

const MIX = 'Many plant proteins are low in some of the parts your body can’t make. Eating different plants through the day covers them all.';
const ADDED = 'Brands add different amounts of vitamins and minerals, so your label has the exact numbers.';
const WHOLE = 'Meat and most other animal foods have every part of protein your body can’t make itself.';
const STARCH = 'Your body turns its starch into glucose, the main fuel for your cells. Your muscles can store some for later.';
const FRUIT = 'The sugar in whole fruit is natural. The FDA doesn’t count it as added sugar.';
const UNSATURATED = 'Most of its fat is unsaturated, the kind that may help lower cholesterol when it takes the place of saturated fat.';
const flake = 'cook it to 145°F, or until it’s no longer see-through and flakes with a fork.';
const mercury = 'if you’re pregnant, breastfeeding or feeding a child, the FDA has a chart of how often to eat each fish, because of mercury.';

// One kind of food per entry. `facts` and `watch` are true for every food in it
export const KINDS = {
  groundBeef: { foods: ['Ground beef, 80% lean', 'Ground beef, 85% lean', 'Ground beef, 90% lean', 'Ground beef, 93% lean', 'Bison, ground', 'Ground lamb', 'Ground pork', 'Ground beef, 70% lean', 'Ground beef, 95% lean'], facts: [[WHOLE, PROTEIN]], watch: ['cook ground meat to 160°F in the middle.', SAFE] },
  redMeat: { foods: ['Sirloin steak', 'Ribeye steak', 'Flank steak', 'Brisket', 'Roast beef', 'Lamb chop', 'Venison', 'Pork chop', 'Pork tenderloin', 'Filet mignon', 'New York strip steak', 'T-bone steak', 'Skirt steak', 'Tri-tip', 'Round steak', 'Prime rib', 'Pot roast', 'Short ribs', 'Beef stew meat', 'Oxtail', 'Veal', 'Pork loin roast', 'Pork shoulder, roasted', 'Pork belly'], facts: [[WHOLE, PROTEIN]], watch: ['cook it to 145°F, then let it rest for 3 minutes.', SAFE] },
  liver: { foods: ['Beef liver', 'Chicken liver'], facts: [[WHOLE, PROTEIN]], watch: ['people who are pregnant are generally told to have little or no liver, because it has so much vitamin A.', ['Study of vitamin A in liver', 'https://pubmed.ncbi.nlm.nih.gov/16028634/']] },
  poultry: { foods: ['Chicken breast', 'Chicken thigh, no skin', 'Chicken wings, with skin', 'Chicken drumstick, with skin', 'Ground chicken', 'Ground turkey', 'Turkey breast, roasted', 'Duck, with skin', 'Chicken breast, with skin', 'Chicken thigh, with skin', 'Whole chicken, meat only', 'Turkey leg', 'Turkey, dark meat'], facts: [[WHOLE, PROTEIN]], watch: ['cook it to 165°F in the middle.', SAFE] },
  readyMeat: { foods: ['Rotisserie chicken breast, no skin', 'Rotisserie chicken thigh, with skin', 'Canned chicken', 'Ham', 'Canadian bacon', 'Turkey, deli sliced', 'Ham, deli sliced', 'Roast beef, deli sliced', 'Chicken, deli sliced', 'Beef jerky', 'Corned beef', 'Prosciutto', 'Pastrami'], facts: [[WHOLE, PROTEIN]] },
  oilyFish: { foods: ['Salmon', 'Trout'], facts: [['It has the omega-3 fats found in seafood. Eating seafood is linked to a moderately lower risk of stroke.', OMEGA]], watch: [flake, SAFE] },
  readyFish: { foods: ['Canned salmon', 'Smoked salmon', 'Sardines, canned', 'Herring, pickled'], facts: [['It has the omega-3 fats found in seafood. Eating seafood is linked to a moderately lower risk of stroke.', OMEGA]] },
  leanFish: { foods: ['Cod', 'Tilapia', 'Catfish', 'Flounder or sole', 'Haddock', 'Pollock', 'Perch'], facts: [['It’s on the FDA’s “best choices” list, the fish lowest in mercury.', FISH]], watch: [flake, SAFE] },
  tuna: { foods: ['Tuna, canned in water', 'Tuna steak', 'Halibut', 'Mahi mahi', 'Tuna, canned in oil', 'Tuna, canned white', 'Sea bass', 'Snapper', 'Grouper'], facts: [[WHOLE, PROTEIN]], watch: [mercury, FISH] },
  shellfish: { foods: ['Shrimp', 'Crab', 'Lobster', 'Scallops', 'Clams', 'Crawfish', 'Squid'], facts: [['It’s on the FDA’s “best choices” list, the seafood lowest in mercury.', FISH]] },
  mussels: { foods: ['Mussels'], facts: [[WHOLE, PROTEIN]] },
  eggs: { foods: ['Egg', 'Hard-boiled egg', 'Fried egg', 'Scrambled eggs or omelet', 'Poached egg'], facts: [[WHOLE, PROTEIN], ['The yolk is one of the few foods that has vitamin D naturally.', NUTRIENTS.vitD.source]], watch: ['cook eggs until the white and the yolk are firm.', SAFE] },
  soy: { foods: ['Tofu, firm', 'Edamame', 'Soy nuts', 'Tofu, extra firm', 'Tofu, silken', 'Soybeans'], facts: [['Eating soy protein in place of other proteins may lower cholesterol a little.', ['NIH complementary health center', 'https://www.nccih.nih.gov/health/soy']]] },
  beans: { foods: ['Black beans', 'Kidney beans', 'Chickpeas', 'Lentils', 'Pinto beans', 'White beans', 'Black-eyed peas', 'Lima beans', 'Navy beans', 'Great northern beans', 'Mung beans', 'Adzuki beans', 'Split peas'], facts: [[MIX, PROTEIN], ['Rinsing canned beans takes away some of the salt.', SALT]] },
  readyBeans: { foods: ['Refried beans', 'Baked beans'], facts: [[MIX, PROTEIN]] },
  milk: { foods: ['Whole milk', '2% milk', '1% milk', 'Skim milk'], facts: [[WHOLE, PROTEIN]], watch: ['milk can upset your stomach if you have trouble with lactose, the sugar in it.', page('lactose', 'lactoseintolerance')] },
  chocolateMilk: { foods: ['Chocolate milk'], facts: [[WHOLE, PROTEIN], ['Some of its sugar comes from the milk. Your label shows how much was added.', SUGAR]], watch: ['milk can upset your stomach if you have trouble with lactose, the sugar in it.', page('lactose', 'lactoseintolerance')] },
  otherMilk: { foods: ['Lactose-free milk, 2%', 'Goat milk', 'Buttermilk'], facts: [[WHOLE, PROTEIN]] },
  plantMilk: { foods: ['Almond milk, unsweetened', 'Soy milk', 'Oat milk', 'Rice milk', 'Coconut milk drink'], facts: [[ADDED, DAILY]] },
  yogurt: { foods: ['Greek yogurt, nonfat plain', 'Greek yogurt, whole milk plain', 'Yogurt, low fat plain', 'Cottage cheese, 2%', 'Yogurt, whole milk plain', 'Greek yogurt, low fat plain', 'Cottage cheese, 4%', 'Cottage cheese, 1%', 'Cottage cheese, fat free'], facts: [[WHOLE, PROTEIN]] },
  fruitYogurt: { foods: ['Yogurt, low fat with fruit', 'Greek yogurt, nonfat with fruit', 'Cottage cheese, low fat with fruit', 'Yogurt, whole milk with fruit', 'Greek yogurt, whole milk with fruit'], facts: [[WHOLE, PROTEIN], ['Some of its sugar comes from the milk and fruit. Your label shows how much was added.', SUGAR]] },
  cheese: { foods: ['Cheddar cheese', 'Mozzarella, part skim', 'Swiss cheese', 'Provolone cheese', 'Feta cheese', 'Goat cheese', 'Monterey Jack cheese', 'Colby Jack cheese', 'Blue cheese', 'Brie cheese', 'Gouda', 'Gruyere', 'Muenster cheese', 'Pepper Jack cheese', 'Queso fresco', 'String cheese', 'Mozzarella, fresh or whole milk', 'Mexican blend cheese'], facts: [['Milk, yogurt and cheese are where most people get their calcium.', NUTRIENTS.calcium.source]] },
  oats: { foods: ['Oats, dry', 'Oatmeal, made with water'], facts: [['In 28 studies, 3 grams a day of beta-glucan, a fiber in oats, lowered cholesterol.', ['Review of 28 oat studies', 'https://pubmed.ncbi.nlm.nih.gov/25411276/']], [STARCH, CARBS]] },
  grains: { foods: ['White rice', 'Brown rice', 'Wild rice', 'Quinoa', 'Pasta', 'Whole wheat pasta', 'Couscous', 'Barley', 'Bulgur', 'Egg noodles', 'Rice noodles', 'Basmati rice', 'Jasmine rice', 'Sticky rice', 'Sushi rice', 'Millet', 'Buckwheat', 'Amaranth', 'Polenta', 'Soba noodles'], facts: [[STARCH, CARBS]] },
  bread: { foods: ['Bagel, plain', 'Whole wheat bagel', 'White bread', 'Whole wheat bread', 'Multigrain bread', 'Sourdough bread', 'Rye bread', 'English muffin', 'Pita bread', 'Whole wheat tortilla', 'Corn tortilla', 'Oatmeal bread', 'Pumpernickel bread', 'Ciabatta or Italian bread', 'Raisin bagel', 'Matzo', 'Chapati or roti', 'Injera'], facts: [[STARCH, CARBS]] },
  cereal: { foods: ['Corn flakes', 'Oat ring cereal', 'Bran flakes', 'Shredded wheat', 'Crispy rice cereal', 'Cream of wheat'], facts: [[ADDED, DAILY]] },
  potatoes: { foods: ['Baked potato, with skin', 'Corn', 'Peas', 'Boiled potatoes', 'Red potatoes', 'Corn on the cob', 'Cassava', 'Yam', 'Taro'], facts: [[STARCH, CARBS]] },
  sweetPotato: { foods: ['Sweet potato', 'Carrot', 'Butternut squash', 'Pumpkin, canned', 'Carrots, cooked', 'Baby carrots'], facts: [['Vitamin A from plants comes from colorful fruits and vegetables.', NUTRIENTS.vitA.source]] },
  greens: { foods: ['Spinach, raw', 'Spinach, cooked', 'Kale, raw', 'Collard greens', 'Romaine lettuce', 'Bok choy', 'Cabbage, raw', 'Broccoli', 'Brussels sprouts', 'Asparagus', 'Green beans', 'Cauliflower', 'Bell pepper', 'Zucchini', 'Okra', 'Beets', 'Mixed vegetables', 'Arugula', 'Mixed salad greens', 'Swiss chard', 'Kale, cooked', 'Mustard greens', 'Turnip greens', 'Cabbage, cooked', 'Red cabbage', 'Broccoli, raw', 'Red bell pepper', 'Snow peas or snap peas', 'Artichoke', 'Watercress', 'Endive', 'Cherry tomatoes'], facts: [['Diets with lots of vegetables and fruit are linked to a lower risk of some diseases.', page('antioxidants', 'antioxidants')]] },
  fruit: { foods: ['Banana', 'Orange', 'Strawberries', 'Blueberries', 'Raspberries', 'Blackberries', 'Pineapple', 'Mango', 'Kiwi', 'Papaya', 'Cantaloupe', 'Honeydew melon', 'Tangerine', 'Pear', 'Apple', 'Grapes', 'Peach', 'Watermelon', 'Cherries', 'Plum', 'Nectarine', 'Guava', 'Dragon fruit', 'Lychee', 'Persimmon', 'Passion fruit', 'Jackfruit', 'Asian pear', 'Mixed berries', 'Cranberries', 'Mulberries', 'Prickly pear'], facts: [[FRUIT, SUGAR]] },
  grapefruit: { foods: ['Grapefruit'], facts: [[FRUIT, SUGAR]], watch: ['grapefruit can change how some medicines work, including some for cholesterol. Your pharmacist can tell you about yours.', ['FDA on grapefruit and medicine', 'https://www.fda.gov/consumers/consumer-updates/grapefruit-juice-and-some-drugs-dont-mix']] },
  avocado: { foods: ['Avocado'], facts: [['In a small study, adding avocado to salad or salsa helped people take in more beta-carotene from the vegetables.', ['Avocado study', 'https://pubmed.ncbi.nlm.nih.gov/15735074/']], [UNSATURATED, FATS]] },
  nuts: { foods: ['Almonds', 'Cashews', 'Walnuts', 'Peanuts', 'Mixed nuts', 'Pistachios', 'Pecans', 'Macadamia nuts', 'Hazelnuts', 'Pine nuts'], facts: [['People who eat nuts are less likely to die of heart disease. These studies can’t prove the nuts are the reason.', ['Review of 18 nut studies', 'https://pubmed.ncbi.nlm.nih.gov/28875220/']], [UNSATURATED, FATS]] },
  nutButter: { foods: ['Peanut butter', 'Almond butter', 'Cashew butter', 'Sunflower seed butter'], facts: [[UNSATURATED, FATS]] },
  seeds: { foods: ['Sunflower seeds', 'Pumpkin seeds', 'Sesame seeds'], facts: [[UNSATURATED, FATS]] },
  omegaSeeds: { foods: ['Chia seeds', 'Flax seeds', 'Hemp seeds'], facts: [['It has the plant kind of omega-3 fat. Fish have different kinds.', OMEGA]] },
  oils: { lead: 'A plant oil', foods: ['Olive oil', 'Canola oil', 'Avocado oil', 'Sesame oil', 'Peanut oil', 'Vegetable oil'], facts: [[UNSATURATED, FATS], ['Fat helps your body take in some vitamins.', FATS]] },
  butter: { lead: 'Fat gives you energy', foods: ['Butter', 'Coconut oil', 'Ghee'], facts: [['Fat helps your body take in some vitamins.', FATS]] },
  juice: { foods: ['Orange juice'], facts: [['A cup has under 1 gram of fiber. A whole orange has about 3.', USDA]] },
  coffee: { lead: 'A natural source of caffeine', foods: ['Coffee, black'], facts: [['A cup has about 95 milligrams of caffeine, which can make you feel more awake.', page('caffeine', 'caffeine')], ['For most adults, up to 400 milligrams of caffeine a day isn’t linked to problems.', CAFFEINE]] },
  tea: { lead: 'A natural source of caffeine', foods: ['Tea, hot'], facts: [['A cup has about 48 milligrams of caffeine, around half of what coffee has.', page('caffeine', 'caffeine')], ['For most adults, up to 400 milligrams of caffeine a day isn’t linked to problems.', CAFFEINE]] }
};
// The same amount of similar foods, side by side
const SETS = [
  ['Ground beef, 80% lean', 'Ground beef, 85% lean', 'Ground beef, 90% lean', 'Ground beef, 93% lean'], ['Sirloin steak', 'Flank steak', 'Ribeye steak'],
  ['Chicken breast', 'Chicken thigh, no skin', 'Chicken wings, with skin'], ['Pork tenderloin', 'Pork chop', 'Ground pork'], ['Ground turkey', 'Ground chicken'],
  ['Salmon', 'Trout', 'Tilapia', 'Cod'], ['Whole milk', '2% milk', '1% milk', 'Skim milk'], ['Soy milk', 'Almond milk, unsweetened', 'Oat milk', 'Rice milk'],
  ['Cheddar cheese', 'Swiss cheese', 'Mozzarella, part skim', 'Feta cheese'], ['White rice', 'Brown rice', 'Quinoa'], ['Pasta', 'Whole wheat pasta'],
  ['Black beans', 'Kidney beans', 'Chickpeas', 'Lentils'], ['Almonds', 'Cashews', 'Peanuts', 'Walnuts'], ['Yogurt, low fat plain', 'Greek yogurt, whole milk plain']
];
const shortName = (name) => name.replace(/^Ground beef, /, '');

// Percent of a day's worth in one serving, from the USDA numbers and the FDA daily values. Only 10% or more is listed,
// and a number is left out when other USDA entries for the same food don't back it up.
export const HIGH = {
  'Ground beef, 80% lean|4 oz cooked': { B12: 128, zinc: 64, selenium: 44, satfat: 38, niacin: 36, B6: 24, iron: 15 },
  'Ground beef, 80% lean|4 oz raw': { B12: 100, zinc: 42, satfat: 42, selenium: 30, niacin: 29, B6: 21, iron: 12 },
  'Ground beef, 85% lean|4 oz cooked': { B12: 124, zinc: 64, selenium: 44, niacin: 38, satfat: 33, B6: 25, iron: 16 },
  'Ground beef, 85% lean|4 oz raw': { B12: 102, zinc: 46, niacin: 32, selenium: 32, satfat: 32, B6: 23, iron: 13 },
  'Ground beef, 90% lean|4 oz cooked': { B12: 120, zinc: 65, selenium: 44, niacin: 40, B6: 26, satfat: 26, iron: 17 },
  'Ground beef, 90% lean|4 oz raw': { B12: 104, zinc: 49, niacin: 35, selenium: 34, B6: 24, satfat: 22, iron: 14 },
  'Ground beef, 93% lean|4 oz cooked': { B12: 118, zinc: 65, selenium: 44, niacin: 41, B6: 27, satfat: 20, iron: 17 },
  'Ground beef, 93% lean|4 oz raw': { B12: 105, zinc: 51, niacin: 37, selenium: 35, B6: 25, iron: 14 },
  'Sirloin steak|4 oz cooked': { B12: 89, selenium: 72, niacin: 63, zinc: 59, B6: 41, iron: 13 },
  'Ribeye steak|4 oz cooked': { B12: 103, zinc: 65, selenium: 65, satfat: 47, niacin: 36, B6: 33, iron: 15 },
  'Chicken breast|4 oz cooked': { niacin: 96, selenium: 56, B6: 39, B12: 16, zinc: 10 },
  'Chicken breast|4 oz raw': { niacin: 67, B6: 53, selenium: 46 },
  'Chicken thigh, no skin|4 oz cooked': { selenium: 55, niacin: 43, B6: 30, B12: 19, zinc: 19 },
  'Chicken wings, with skin|4 oz cooked, no bone': { selenium: 52, niacin: 44, B6: 37, satfat: 28, zinc: 16, B12: 16 },
  'Ground chicken|4 oz cooked': { niacin: 50, B6: 35, selenium: 29, B12: 24, zinc: 19, potassium: 16 },
  'Ground turkey|4 oz cooked': { B12: 63, selenium: 63, niacin: 61, B6: 42, zinc: 31 },
  'Ground turkey|4 oz raw': { niacin: 47, B12: 47, selenium: 45, B6: 37, zinc: 24 },
  'Turkey breast, roasted|4 oz cooked': { niacin: 83, selenium: 62, B6: 53, B12: 18, zinc: 17 },
  'Turkey, deli sliced|2 oz': { niacin: 25, sodium: 22, selenium: 13, B6: 13 },
  'Ham, deli sliced|2 oz': { selenium: 21, sodium: 20, B6: 11, B12: 10, niacin: 10 },
  'Pork chop|4 oz cooked': { selenium: 86, niacin: 72, B6: 37, B12: 31, zinc: 24 },
  'Beef jerky|1 oz': { sodium: 21, zinc: 20, B12: 11 },
  'Salmon|4 oz cooked': { B12: 131, selenium: 85, vitD: 74, niacin: 56, B6: 43 },
  'Tilapia|4 oz cooked': { selenium: 111, B12: 87, niacin: 33, vitD: 20 },
  'Cod|4 oz cooked': { selenium: 77, B12: 49, B6: 18, niacin: 17, magnesium: 11 },
  'Tuna, canned in water|1 can, drained': { selenium: 241, B12: 205, niacin: 136, B6: 34, iron: 14, zinc: 11, magnesium: 10 },
  'Shrimp|4 oz cooked': { selenium: 101, B12: 78, sodium: 46, niacin: 18, vitE: 16, B6: 16, zinc: 16, vitA: 11, magnesium: 10 },
  'Egg|1 large': { selenium: 27, B12: 18 },
  'Hard-boiled egg|1 large': { selenium: 28, B12: 23 },
  'Tofu, firm|1/2 cup': { calcium: 66, selenium: 39, iron: 18, zinc: 18, magnesium: 17, fiber: 10 },
  'Black beans|1/2 cup cooked': { folate: 32, fiber: 26, magnesium: 14, iron: 10 },
  'Kidney beans|1/2 cup cooked': { folate: 28, fiber: 20, iron: 10 },
  'Chickpeas|1/2 cup cooked': { folate: 35, fiber: 22, iron: 13, zinc: 11 },
  'Lentils|1/2 cup cooked': { folate: 44, fiber: 27, iron: 18, zinc: 11, B6: 10 },
  'Refried beans|1/2 cup': { fiber: 15, selenium: 12 },
  'Edamame|1/2 cup shelled': { folate: 60, vitK: 17, fiber: 14, magnesium: 11 },
  'Whole milk|1 cup': { B12: 45, satfat: 22, calcium: 21, selenium: 16, vitD: 15, vitA: 12 },
  '2% milk|1 cup': { B12: 53, calcium: 22, vitA: 14, vitD: 14, selenium: 11, zinc: 10 },
  'Skim milk|1 cup': { B12: 51, calcium: 23, vitA: 16, vitD: 14, selenium: 13 },
  'Almond milk, unsweetened|1 cup': { vitE: 110, calcium: 37, vitD: 13 },
  'Soy milk|1 cup': { magnesium: 14, B6: 11, folate: 10 },
  'Greek yogurt, nonfat plain|6 oz container': { B12: 53, selenium: 30, calcium: 14 },
  'Greek yogurt, whole milk plain|6 oz': { B12: 53, selenium: 30, satfat: 20, calcium: 13 },
  'Cottage cheese, 2%|1/2 cup': { selenium: 24, B12: 22 },
  'Cheddar cheese|1 oz': { satfat: 26, calcium: 15, selenium: 14, B12: 12, vitA: 10 },
  'Mozzarella, part skim|1 oz': { B12: 19, calcium: 15, selenium: 14 },
  'Butter|1 tbsp': { satfat: 36, vitA: 10 },
  'White rice|1 cup cooked': { folate: 38, selenium: 21, niacin: 14, iron: 10 },
  'Brown rice|1 cup cooked': { niacin: 32, selenium: 21, magnesium: 18, B6: 14, zinc: 13, fiber: 11 },
  'Quinoa|1 cup cooked': { magnesium: 28, folate: 19, fiber: 18, zinc: 18, iron: 15, B6: 13 },
  'Pasta|1 cup cooked': { selenium: 59, folate: 36, niacin: 13 },
  'Oats, dry|1/2 cup': { selenium: 21, fiber: 14, magnesium: 13, zinc: 13 },
  'Oatmeal, made with water|1 cup cooked': { selenium: 23, zinc: 21, magnesium: 15, fiber: 14, iron: 11 },
  'White bread|1 slice': { folate: 12, selenium: 11 },
  'Whole wheat bread|1 slice': { selenium: 15 },
  'Bagel, plain|1 bagel': { folate: 42, selenium: 41, niacin: 29, iron: 20, calcium: 17 },
  'Baked potato, with skin|1 medium': { B6: 31, potassium: 19, vitC: 18, niacin: 15, fiber: 13, folate: 12, magnesium: 11, iron: 10 },
  'Sweet potato|1 medium': { vitA: 121, vitC: 24, B6: 19, fiber: 13, potassium: 11, niacin: 10 },
  'Corn|1 cup': { niacin: 15, B6: 12, fiber: 12 },
  'Broccoli|1 cup cooked': { vitK: 183, vitC: 112, folate: 42, B6: 18, fiber: 18, vitE: 15, vitA: 13 },
  'Green beans|1 cup cooked': { vitK: 49, fiber: 14, vitC: 13, folate: 10 },
  'Asparagus|1/2 cup cooked': { vitK: 38, folate: 33, selenium: 10 },
  'Cauliflower|1 cup cooked': { vitC: 61, vitK: 14, folate: 13, B6: 12, fiber: 10 },
  'Peas|1/2 cup cooked': { vitK: 16, fiber: 12, folate: 11 },
  'Spinach, raw|1 cup': { vitK: 120, vitA: 15, folate: 14 },
  'Romaine lettuce|1 cup shredded': { vitK: 40, vitA: 22, folate: 16 },
  'Carrot|1 medium': { vitA: 56 },
  'Bell pepper|1 medium': { vitC: 168, vitA: 20, B6: 20, folate: 13, vitE: 12 },
  'Avocado|1/2 avocado': { fiber: 23, folate: 20, vitK: 17, B6: 15, vitE: 13, vitC: 11, niacin: 10, potassium: 10 },
  'Banana|1 medium': { B6: 25, vitC: 11, fiber: 11 },
  'Apple|1 medium': { fiber: 15 },
  'Orange|1 medium': { vitC: 77, fiber: 11 },
  'Strawberries|1 cup': { vitC: 94, fiber: 10 },
  'Blueberries|1 cup': { vitK: 23, vitC: 16, fiber: 12 },
  'Grapes|1 cup': { vitK: 18 },
  'Watermelon|1 cup diced': { vitC: 13 },
  'Pineapple|1 cup chunks': { vitC: 87, B6: 10 },
  'Mango|1 cup pieces': { vitC: 66, folate: 17, B6: 11 },
  'Peach|1 medium': { vitC: 11 },
  'Peanut butter|2 tbsp': { niacin: 26, vitE: 19, magnesium: 12 },
  'Almonds|1 oz': { vitE: 47, magnesium: 18, fiber: 12 },
  'Cashews|1 oz': { magnesium: 17, zinc: 14 },
  'Walnuts|1 oz': { magnesium: 10 },
  'Peanuts|1 oz': { niacin: 25, magnesium: 11 },
  'Mixed nuts|1 oz': { vitE: 20, magnesium: 15 },
  'Chia seeds|1 oz': { fiber: 34, selenium: 28, magnesium: 22, niacin: 15, calcium: 13, iron: 12, zinc: 11 },
  'Olive oil|1 tbsp': { vitE: 13 },
  'Canola oil|1 tbsp': { vitE: 16 },
  'Orange juice|1 cup': { vitC: 137, folate: 18, potassium: 10 },
  'Chicken drumstick, with skin|1 drumstick': { selenium: 28, niacin: 22, zinc: 13, B12: 12 },
  'Rotisserie chicken breast, no skin|4 oz': { niacin: 68, selenium: 47, B6: 20, B12: 12 },
  'Rotisserie chicken thigh, with skin|1 thigh': { selenium: 32, niacin: 28, B12: 15, zinc: 12 },
  'Canned chicken|1/2 cup': { B12: 42, selenium: 34, zinc: 23, sodium: 21, niacin: 15, B6: 11 },
  'Brisket|4 oz cooked': { B12: 121, zinc: 72, selenium: 56, satfat: 26, niacin: 26, B6: 23, iron: 17 },
  'Flank steak|4 oz cooked': { B12: 136, zinc: 82, selenium: 68, niacin: 44, B6: 32, satfat: 28, iron: 15 },
  'Roast beef|4 oz cooked': { B12: 122, zinc: 75, selenium: 61, niacin: 41, B6: 36, satfat: 21, iron: 18 },
  'Corned beef|3 oz': { B12: 57, selenium: 50, sodium: 36, zinc: 35, satfat: 27, niacin: 16, B6: 11 },
  'Roast beef, deli sliced|2 oz': { B12: 48, sodium: 21, niacin: 19, zinc: 16, B6: 15, selenium: 15 },
  'Chicken, deli sliced|2 oz': { niacin: 32, sodium: 25, B6: 14, selenium: 13 },
  'Pork tenderloin|4 oz cooked': { selenium: 82, niacin: 52, B6: 46, B12: 25, zinc: 23, potassium: 11 },
  'Ground pork|4 oz cooked': { selenium: 89, niacin: 60, B12: 45, satfat: 41, B6: 35, zinc: 26 },
  'Ham|3 oz': { selenium: 52, sodium: 42, niacin: 32, B6: 20, B12: 14, zinc: 14 },
  'Canadian bacon|2 slices': { selenium: 42, niacin: 28 },
  'Lamb chop|4 oz cooked': { B12: 117, selenium: 61, niacin: 49, zinc: 39, satfat: 37, iron: 11 },
  'Ground lamb|4 oz cooked': { B12: 122, selenium: 56, zinc: 47, niacin: 47, satfat: 45, iron: 11 },
  'Venison|4 oz cooked': { B12: 97, niacin: 70, zinc: 45, B6: 40, selenium: 24, iron: 23 },
  'Bison, ground|4 oz cooked': { B12: 115, selenium: 64, zinc: 55, niacin: 42, B6: 26, iron: 20 },
  'Duck, with skin|4 oz cooked': { satfat: 54, selenium: 41, niacin: 34, zinc: 19, iron: 16, B12: 14, B6: 11 },
  'Beef liver|4 oz cooked': { B12: 3896, vitA: 968, niacin: 122, folate: 73, B6: 68, selenium: 67, zinc: 53, iron: 38 },
  'Crab|4 oz cooked': { B12: 157, selenium: 88, zinc: 39, niacin: 19, folate: 14, vitE: 13, B6: 10 },
  'Lobster|4 oz cooked': { selenium: 166, B12: 63, zinc: 46, sodium: 26, niacin: 13, magnesium: 13 },
  'Scallops|4 oz cooked': { B12: 71, selenium: 33, sodium: 20, zinc: 11 },
  'Clams|3 oz cooked': { B12: 3504, selenium: 99, sodium: 44, niacin: 17, vitA: 16, iron: 13, potassium: 11 },
  'Mussels|3 oz cooked': { B12: 457, selenium: 87, iron: 23, zinc: 15, niacin: 10 },
  'Catfish|4 oz cooked': { B12: 155, selenium: 21, niacin: 18, B6: 12, vitE: 10 },
  'Trout|4 oz cooked': { B12: 232, vitD: 114, selenium: 61, niacin: 50, B6: 26, vitE: 25, vitA: 12, potassium: 11 },
  'Halibut|4 oz cooked': { selenium: 114, B12: 60, niacin: 56, B6: 42, vitD: 32, potassium: 12 },
  'Mahi mahi|4 oz cooked': { selenium: 96, niacin: 52, B12: 32, B6: 30, potassium: 12, magnesium: 10 },
  'Tuna steak|4 oz cooked': { selenium: 232, niacin: 162, B12: 110, B6: 71, potassium: 13, vitD: 12, magnesium: 11 },
  'Smoked salmon|2 oz': { B12: 77, vitD: 48, selenium: 33, niacin: 16 },
  'Canned salmon|3 oz': { B12: 175, selenium: 61, vitD: 60, niacin: 39 },
  'Sardines, canned|1 can': { B12: 279, selenium: 71, niacin: 24, calcium: 22, vitD: 18, iron: 12, vitE: 10 },
  'Scrambled eggs or omelet|2 eggs': { selenium: 58, B12: 34, satfat: 24, vitA: 23, vitD: 13, folate: 13, vitE: 13, zinc: 11 },
  'Fried egg|1 large': { selenium: 29, B12: 17, vitA: 13 },
  'Soy nuts|1 oz': { fiber: 17, folate: 15, vitK: 11 },
  'Pinto beans|1/2 cup cooked': { folate: 36, fiber: 27, B6: 11, magnesium: 10 },
  'White beans|1/2 cup cooked': { fiber: 20, folate: 18, iron: 18, magnesium: 13, zinc: 11, potassium: 10 },
  'Baked beans|1/2 cup': { sodium: 22, fiber: 20, selenium: 11, iron: 10 },
  'Black-eyed peas|1/2 cup cooked': { folate: 44, fiber: 19, iron: 11, zinc: 10, magnesium: 10 },
  'Lima beans|1/2 cup cooked': { fiber: 23, folate: 19, iron: 12, potassium: 10 },
  '1% milk|1 cup': { B12: 62, calcium: 23, vitA: 15, vitD: 13 },
  'Lactose-free milk, 2%|1 cup': { B12: 55, calcium: 23, vitA: 22, vitD: 13 },
  'Chocolate milk|1 cup': { B12: 25, calcium: 24, vitA: 15, vitD: 13 },
  'Oat milk|1 cup': { B12: 50, calcium: 29, vitD: 20 },
  'Coconut milk drink|1 cup': { B12: 64, calcium: 35, satfat: 25, vitA: 17, vitD: 12 },
  'Rice milk|1 cup': { B12: 64, calcium: 22, vitA: 17, vitD: 12 },
  'Yogurt, low fat plain|6 oz': { B12: 39, calcium: 23, zinc: 13, vitD: 10, selenium: 10 },
  'Yogurt, low fat with fruit|6 oz': { B12: 34, calcium: 20, zinc: 11, vitD: 10 },
  'Greek yogurt, nonfat with fruit|5.3 oz container': { B12: 38, selenium: 24, calcium: 11 },
  'Swiss cheese|1 oz': { B12: 35, satfat: 25, calcium: 19, selenium: 15, zinc: 11 },
  'Provolone cheese|1 oz': { satfat: 23, B12: 17, calcium: 16, zinc: 10 },
  'Feta cheese|1 oz': { B12: 20 },
  'Goat cheese|1 oz': { satfat: 29, vitA: 12 },
  'Monterey Jack cheese|1 oz': { satfat: 27, calcium: 15 },
  'Colby Jack cheese|1 oz': { satfat: 27, calcium: 15 },
  'Blue cheese|1 oz': { satfat: 26, B12: 14, calcium: 11 },
  'Brie cheese|1 oz': { satfat: 24, B12: 19 },
  'Cottage cheese, low fat with fruit|1/2 cup': { selenium: 25, B12: 17 },
  'English muffin|1 muffin': { selenium: 23, folate: 19, niacin: 14, iron: 12 },
  'Pita bread|1 medium': { selenium: 28, folate: 23, niacin: 16 },
  'Sourdough bread|1 slice': { selenium: 16, folate: 14 },
  'Rye bread|1 slice': { selenium: 18, folate: 12 },
  'Multigrain bread|1 slice': { selenium: 21 },
  'Whole wheat tortilla|1 medium': { selenium: 30, fiber: 15, niacin: 12, folate: 10 },
  'Whole wheat bagel|1 bagel': { selenium: 54, folate: 28, niacin: 22, sodium: 20, iron: 16, fiber: 15, magnesium: 12, zinc: 10 },
  'Corn flakes|1 cup': { iron: 46, folate: 40, B6: 25, niacin: 24, B12: 22 },
  'Oat ring cereal|1 cup': { iron: 51, folate: 17, selenium: 14, niacin: 13, B6: 12, fiber: 11, B12: 11 },
  'Crispy rice cereal|1 cup': { folate: 62, iron: 37, niacin: 20, B6: 19, B12: 18 },
  'Bran flakes|1 cup': { iron: 78, folate: 66, niacin: 41, B6: 39, B12: 37, fiber: 36, selenium: 14, vitC: 12, vitD: 12 },
  'Shredded wheat|1 cup': { fiber: 20, selenium: 16 },
  'Cream of wheat|1 cup cooked': { iron: 49, calcium: 15, selenium: 11, folate: 10 },
  'Egg noodles|1 cup cooked': { selenium: 69, folate: 54, niacin: 20, iron: 13 },
  'Rice noodles|1 cup cooked': { selenium: 14 },
  'Whole wheat pasta|1 cup cooked': { selenium: 91, niacin: 27, fiber: 19, magnesium: 18, zinc: 16, iron: 13 },
  'Couscous|1 cup cooked': { selenium: 79 },
  'Barley|1 cup cooked': { selenium: 24, fiber: 21, niacin: 20, iron: 11, zinc: 11, B6: 10 },
  'Bulgur|1 cup cooked': { fiber: 29, magnesium: 13, niacin: 11 },
  'Wild rice|1 cup cooked': { zinc: 20, niacin: 13, B6: 13, magnesium: 12, fiber: 10, folate: 10 },
  'Kale, raw|1 cup': { vitK: 81, vitC: 25 },
  'Spinach, cooked|1/2 cup': { vitK: 424, vitA: 34, vitC: 24, magnesium: 23, folate: 22, vitE: 14, B6: 12, potassium: 10 },
  'Cabbage, raw|1 cup': { vitK: 44, vitC: 40 },
  'Brussels sprouts|1 cup cooked': { vitK: 237, vitC: 129, fiber: 21, folate: 20, B6: 18, potassium: 13, iron: 12 },
  'Zucchini|1 cup cooked': { vitC: 37, B6: 14, potassium: 10 },
  'Butternut squash|1 cup cooked': { vitA: 65, vitC: 24, fiber: 22, B6: 21, folate: 11, potassium: 11 },
  'Beets|1/2 cup': { folate: 20 },
  'Collard greens|1 cup cooked': { vitK: 507, vitC: 38, vitA: 37, folate: 33, calcium: 24, vitE: 21, fiber: 20, B6: 12 },
  'Bok choy|1 cup cooked': { vitC: 75, vitK: 67, vitA: 41, folate: 24, B6: 18, calcium: 14 },
  'Okra|1/2 cup cooked': { vitK: 22, vitC: 18, folate: 11, magnesium: 11 },
  'Mixed vegetables|1/2 cup cooked': { vitA: 21, vitK: 17, fiber: 14 },
  'Pear|1 medium': { fiber: 19 },
  'Cherries|1 cup': { vitC: 17, fiber: 11 },
  'Raspberries|1 cup': { vitC: 38, fiber: 34 },
  'Blackberries|1 cup': { vitC: 35, fiber: 28, vitK: 24, vitE: 11 },
  'Kiwi|1 kiwi': { vitC: 62, vitK: 25 },
  'Grapefruit|1/2 grapefruit': { vitC: 53 },
  'Cantaloupe|1 cup': { vitA: 40, vitC: 18 },
  'Honeydew melon|1 cup': { vitC: 31 },
  'Papaya|1 cup': { vitC: 111, folate: 15, fiber: 10 },
  'Tangerine|1 medium': { vitC: 32 },
  'Almond butter|2 tbsp': { vitE: 35, magnesium: 20, fiber: 11 },
  'Sunflower seeds|1 oz': { vitE: 49, selenium: 40, folate: 16, zinc: 13, B6: 13, niacin: 12, fiber: 11 },
  'Pumpkin seeds|1 oz': { magnesium: 37, zinc: 19, iron: 12 },
  'Pistachios|1 oz': { B6: 18, fiber: 10 },
  'Pecans|1 oz': { zinc: 10 },
  'Coconut oil|1 tbsp': { satfat: 57 },
  'Basmati rice|1 cup cooked': { folate: 37, selenium: 21, niacin: 14, iron: 10 },
  'Jasmine rice|1 cup cooked': { folate: 37, selenium: 21, niacin: 14, iron: 10 },
  'Sticky rice|1 cup cooked': { selenium: 17 },
  'Sushi rice|1 cup cooked': { folate: 46, selenium: 25, niacin: 17, iron: 15 },
  'Millet|1 cup cooked': { magnesium: 17, zinc: 14, niacin: 14, B6: 10 },
  'Amaranth|1 cup cooked': { magnesium: 38, iron: 28, selenium: 24, zinc: 19, fiber: 18, B6: 16 },
  'Polenta|1 cup cooked': { folate: 22, niacin: 10 },
  'Ciabatta or Italian bread|1 slice': { folate: 12 },
  'Pumpernickel bread|1 slice': { selenium: 14, folate: 10 },
  'Oatmeal bread|1 slice': { selenium: 12 },
  'Matzo|1 sheet': { selenium: 18 },
  'Chapati or roti|1 medium': { selenium: 66, niacin: 28, fiber: 11, iron: 11, B6: 10, magnesium: 10 },
  'Injera|1 piece, 12 in': { magnesium: 13, fiber: 12 },
  'Raisin bagel|1 bagel': { selenium: 49, folate: 25, niacin: 20, iron: 15, fiber: 15, magnesium: 12 },
  'Filet mignon|4 oz cooked': { B12: 214, selenium: 57, B6: 50, zinc: 47, niacin: 43, iron: 22 },
  'New York strip steak|4 oz cooked': { B12: 79, selenium: 57, niacin: 50, zinc: 48, B6: 40, satfat: 30, iron: 12 },
  'T-bone steak|4 oz cooked': { B12: 97, selenium: 53, zinc: 44, B6: 42, niacin: 40, satfat: 35, iron: 19 },
  'Skirt steak|4 oz cooked': { B12: 139, zinc: 84, selenium: 70, niacin: 45, B6: 32, satfat: 24, iron: 15 },
  'Tri-tip|4 oz cooked': { B12: 72, selenium: 63, niacin: 54, zinc: 50, B6: 38, iron: 10 },
  'Round steak|4 oz cooked': { B12: 106, selenium: 62, niacin: 62, B6: 58, zinc: 52, iron: 20, potassium: 10 },
  'Prime rib|4 oz cooked': { B12: 121, satfat: 64, zinc: 56, selenium: 45, niacin: 24, B6: 15, iron: 14 },
  'Pot roast|4 oz cooked': { B12: 119, zinc: 85, selenium: 73, niacin: 35, B6: 22, iron: 18 },
  'Short ribs|4 oz cooked, no bone': { B12: 123, satfat: 100, zinc: 50, selenium: 42, niacin: 17, B6: 14, iron: 14 },
  'Beef stew meat|4 oz cooked': { B12: 150, zinc: 104, selenium: 67, satfat: 34, niacin: 26, B6: 20, iron: 18 },
  'Oxtail|4 oz cooked, no bone': { B12: 85, selenium: 57, zinc: 52, niacin: 38, satfat: 38, B6: 31, iron: 13 },
  'Ground beef, 95% lean|4 oz cooked': { B12: 116, zinc: 66, selenium: 44, niacin: 42, B6: 27, iron: 17 },
  'Ground beef, 95% lean|4 oz raw': { B12: 105, zinc: 52, niacin: 38, selenium: 35, B6: 26, iron: 15 },
  'Pastrami|2 oz': { B12: 44, sodium: 26, zinc: 25, selenium: 18, niacin: 15 },
  'Prosciutto|1 oz': { sodium: 33, selenium: 13, B12: 10 },
  'Pork belly|4 oz cooked': { selenium: 77, satfat: 66, niacin: 63, B12: 42, zinc: 36, B6: 32, sodium: 22 },
  'Pork shoulder, roasted|4 oz cooked': { selenium: 68, satfat: 44, zinc: 38, B12: 37, niacin: 28, B6: 19 },
  'Pork loin roast|4 oz cooked': { selenium: 72, niacin: 41, B6: 36, B12: 34, zinc: 26, potassium: 10 },
  'Veal|4 oz cooked': { B12: 135, niacin: 55, selenium: 53, B6: 45, zinc: 18 },
  'Turkey leg|4 oz cooked, no bone': { selenium: 77, zinc: 44, niacin: 25, B6: 22, B12: 17, iron: 14 },
  'Turkey, dark meat|4 oz cooked': { B12: 77, selenium: 64, niacin: 47, zinc: 35, B6: 28, sodium: 22 },
  'Chicken breast, with skin|4 oz cooked': { niacin: 90, selenium: 50, B6: 37, B12: 15, zinc: 10 },
  'Chicken thigh, with skin|4 oz cooked': { selenium: 52, niacin: 41, B6: 27, satfat: 23, B12: 20, zinc: 17 },
  'Chicken thigh, no skin|4 oz raw': { selenium: 47, niacin: 39, B6: 30, B12: 28, zinc: 16 },
  'Whole chicken, meat only|4 oz cooked': { niacin: 65, selenium: 45, B6: 31, zinc: 21, B12: 15 },
  'Chicken liver|4 oz cooked': { B12: 712, vitA: 353, folate: 164, selenium: 130, niacin: 65, iron: 63, B6: 39, zinc: 31, sodium: 22, vitC: 20 },
  'Flounder or sole|4 oz cooked': { selenium: 67, B12: 61, vitD: 19 },
  'Haddock|4 oz cooked': { B12: 100, selenium: 65, niacin: 29, B6: 21 },
  'Pollock|4 oz cooked': { B12: 172, selenium: 90, niacin: 28, magnesium: 21, B6: 21, sodium: 20, potassium: 10 },
  'Perch|4 oz cooked': { B12: 104, selenium: 33, zinc: 14, niacin: 13, magnesium: 10 },
  'Herring, pickled|2 oz': { B12: 100, selenium: 60, sodium: 21, vitA: 16, niacin: 11 },
  'Sea bass|4 oz cooked': { selenium: 96, B6: 30, B12: 14, magnesium: 14, niacin: 13 },
  'Grouper|4 oz cooked': { selenium: 96, B12: 32, B6: 23, potassium: 11, magnesium: 10 },
  'Tuna, canned in oil|3 oz, drained': { selenium: 117, B12: 78, niacin: 66, vitK: 31, vitD: 28 },
  'Tuna, canned white|3 oz, drained': { selenium: 101, B12: 41, niacin: 30, B6: 10 },
  'Squid|3 oz cooked': { selenium: 86, B12: 48, zinc: 14, niacin: 13, vitE: 12 },
  'Crawfish|3 oz cooked': { B12: 76, selenium: 61, vitE: 20, niacin: 14, zinc: 12 },
  'Poached egg|1 large': { selenium: 28, B12: 17, vitA: 10 },
  'Buttermilk|1 cup': { calcium: 22, B12: 22 },
  'Goat milk|1 cup': { satfat: 32, calcium: 25, vitD: 15, vitA: 15, potassium: 10 },
  'Yogurt, whole milk plain|6 oz': { B12: 26, calcium: 16, vitD: 10 },
  'Yogurt, whole milk with fruit|6 oz': { B12: 22, calcium: 14, vitD: 10 },
  'Greek yogurt, low fat plain|6 oz': { B12: 48, selenium: 30, calcium: 14 },
  'Greek yogurt, whole milk with fruit|6 oz': { B12: 47, selenium: 27, calcium: 13 },
  'Cottage cheese, 4%|1/2 cup': { B12: 20, selenium: 19 },
  'Cottage cheese, 1%|1/2 cup': { B12: 29, selenium: 18 },
  'Cottage cheese, fat free|1/2 cup': { B12: 21, selenium: 19 },
  'String cheese|1 stick': { B12: 19, calcium: 15, selenium: 14 },
  'Mozzarella, fresh or whole milk|1 oz': { B12: 27, calcium: 11 },
  'Gouda|1 oz': { satfat: 25, B12: 18, calcium: 15, zinc: 10 },
  'Gruyere|1 oz': { satfat: 26, calcium: 22, B12: 18, zinc: 10 },
  'Muenster cheese|1 oz': { satfat: 27, B12: 17, calcium: 15 },
  'Pepper Jack cheese|1 oz': { satfat: 27, calcium: 15 },
  'Mexican blend cheese|1/4 cup': { satfat: 24, calcium: 14, B12: 14, selenium: 10 },
  'Queso fresco|1 oz': { B12: 19, calcium: 13, selenium: 10 },
  'Ghee|1 tbsp': { satfat: 39 },
  'Navy beans|1/2 cup cooked': { fiber: 34, folate: 31, iron: 11, magnesium: 11 },
  'Great northern beans|1/2 cup cooked': { folate: 22, fiber: 22, iron: 10, magnesium: 10 },
  'Adzuki beans|1/2 cup cooked': { folate: 34, fiber: 30, zinc: 18, magnesium: 14, potassium: 13, iron: 12 },
  'Split peas|1/2 cup cooked': { fiber: 29, folate: 15 },
  'Soybeans|1/2 cup cooked': { iron: 24, fiber: 18, magnesium: 17, vitK: 13, folate: 11, B6: 11, selenium: 11 },
  'Tofu, extra firm|3 oz': { selenium: 20, calcium: 18 },
  'Artichoke|1 medium': { folate: 26, fiber: 24, vitK: 14, magnesium: 12 },
  'Arugula|1 cup': { vitK: 18 },
  'Mixed salad greens|1 cup': { vitK: 45, vitA: 11 },
  'Swiss chard|1 cup cooked': { vitK: 477, vitA: 59, magnesium: 35, vitC: 35, iron: 22, vitE: 22, potassium: 20, fiber: 13 },
  'Kale, cooked|1 cup cooked': { vitK: 411, vitC: 23, folate: 19, vitA: 19, fiber: 16, calcium: 13, vitE: 12 },
  'Mustard greens|1 cup cooked': { vitK: 691, vitA: 96, vitC: 39, vitE: 16, calcium: 12, fiber: 10 },
  'Turnip greens|1 cup cooked': { vitK: 441, vitA: 61, vitC: 43, folate: 42, fiber: 18, vitE: 18, B6: 15, calcium: 15 },
  'Snow peas or snap peas|1 cup': { vitC: 42, vitK: 13 },
  'Pumpkin, canned|1/2 cup': { vitA: 105, vitK: 16, fiber: 12 },
  'Cherry tomatoes|1 cup': { vitC: 22 },
  'Red bell pepper|1 medium': { vitC: 168, vitA: 20, B6: 20, folate: 13, vitE: 12 },
  'Watercress|1 cup': { vitK: 70, vitC: 16 },
  'Endive|1 cup': { vitK: 96, folate: 17 },
  'Cassava|1 cup cooked': { vitC: 32, fiber: 10 },
  'Yam|1 cup cooked': { potassium: 19, vitC: 18, fiber: 18, B6: 18 },
  'Corn on the cob|1 ear': { niacin: 10 },
  'Boiled potatoes|1 cup': { B6: 24, niacin: 12, vitC: 12, potassium: 10, fiber: 10 },
  'Red potatoes|1 medium': { vitC: 24, B6: 21, potassium: 20, niacin: 17, fiber: 11, magnesium: 11, folate: 11 },
  'Cabbage, cooked|1 cup cooked': { vitK: 135, vitC: 62, folate: 11, fiber: 10 },
  'Red cabbage|1 cup': { vitC: 56, vitK: 28, B6: 10 },
  'Broccoli, raw|1 cup': { vitC: 90, vitK: 77, folate: 14 },
  'Carrots, cooked|1/2 cup cooked': { vitA: 73 },
  'Baby carrots|3 oz': { vitA: 65 },
  'Cranberries|1 cup': { vitC: 15, fiber: 12 },
  'Guava|1 fruit': { vitC: 139, fiber: 10 },
  'Dragon fruit|1 cup': { vitC: 39, fiber: 11, B6: 10 },
  'Lychee|1 cup': { vitC: 150, B6: 11 },
  'Persimmon|1 fruit': { fiber: 21, vitA: 15, vitC: 14, B6: 10 },
  'Jackfruit|1 cup': { B6: 31, vitC: 25, potassium: 15, magnesium: 11 },
  'Asian pear|1 medium': { fiber: 15 },
  'Mixed berries|1 cup': { vitC: 29, fiber: 22, vitK: 14 },
  'Hazelnuts|1 oz': { vitE: 28, magnesium: 11 },
  'Pine nuts|1 oz': { vitE: 17, magnesium: 17, zinc: 16, vitK: 12 },
  'Hemp seeds|3 tbsp': { magnesium: 50, zinc: 27, niacin: 17, iron: 13, B6: 10 },
  'Sunflower seed butter|2 tbsp': { selenium: 60, vitE: 48, magnesium: 23, folate: 19, zinc: 14, niacin: 13, B6: 10 },
  'Cashew butter|2 tbsp': { magnesium: 19, zinc: 15 },
  'Vegetable oil|1 tbsp': { vitE: 17, vitK: 11 },
  'Peanut oil|1 tbsp': { vitE: 14 },
  'Ground beef, 70% lean|4 oz cooked': { B12: 137, zinc: 63, selenium: 44, satfat: 41, niacin: 32, B6: 22, iron: 14 },
  'Ground beef, 70% lean|4 oz raw': { B12: 97, satfat: 66, zinc: 36, selenium: 27, niacin: 24, B6: 18, iron: 10 },
  'Snapper|4 oz cooked': { B12: 165, selenium: 101, B6: 30, potassium: 12, magnesium: 10 },
  'Mung beans|1/2 cup cooked': { folate: 40, fiber: 27, magnesium: 11 },
  'Buckwheat|1 cup cooked': { magnesium: 20, fiber: 16 },
  'Taro|1 cup cooked': { B6: 25, vitE: 25, fiber: 24, potassium: 13 },
  'Prickly pear|1 cup': { magnesium: 30, vitC: 23, fiber: 19 },
  'Mulberries|1 cup': { vitC: 56, iron: 14 }
};

const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
const upper = (text) => text[0].toUpperCase() + text.slice(1);
// Close to 100% is "about", because the same food lands a little over or under it from one test to the next
const share = (percent) => (percent >= 120 ? 'at least a full day’s worth' : percent >= 100 ? 'about a full day’s worth' : `about ${percent}% of a day’s worth`);
const HIGH_LINE = 20; // The FDA calls 20% or more of a day's worth "high"

// Quick add meals. Protein powder and granola differ by brand, so none of their vitamins are counted.
const part = (label, name, serving, count = 1) => [label, name, serving, count];
export const MEALS = {
  'Protein Shake (1 oz whey, 1 cup skim milk)': {
    where: 'in one shake.', note: 'Protein powder differs by brand, so its vitamins aren’t counted here.',
    parts: [part('Whey, 1 oz', 'Whey protein powder', '1 oz'), part('Skim milk, 1 cup', 'Skim milk', '1 cup')]
  },
  'Yogurt Bowl (6 oz Greek yogurt, 1/2 cup blueberries, 1/4 cup granola)': {
    where: 'in one bowl.', note: 'Granola differs by brand, so its vitamins aren’t counted here.',
    parts: [part('Greek yogurt, 6 oz', 'Greek yogurt, nonfat plain', '6 oz container'), part('Blueberries, 1/2 cup', 'Blueberries', '1 cup', 0.5), part('Granola, 1/4 cup', 'Granola', '1/2 cup', 0.5)]
  },
  'Eggs & Toast (2 scrambled eggs, 2 slices)': {
    where: 'in one meal.', limits: { satfat: 27, sodium: 24 }, // from the whole plate, small amounts included
    parts: [part('2 scrambled eggs', 'Scrambled eggs or omelet', '2 eggs'), part('2 slices of toast', 'Whole wheat bread', '1 slice', 2)]
  },
  'Chicken & Rice (4 oz chicken, 1 cup rice)': {
    where: 'in one meal.',
    parts: [part('Chicken breast, 4 oz', 'Chicken breast', '4 oz cooked'), part('White rice, 1 cup', 'White rice', '1 cup cooked')]
  }
};
// Quick add uses a full cup, and the list has half of one
const SAME_FOOD = { 'Lentils (1 cup cooked)': 'Lentils (1/2 cup cooked)', 'Edamame (1 cup shelled)': 'Edamame (1/2 cup shelled)' };
const listed = (name, serving) => FOODS.find((f) => f.name === name && f.serving === serving);
// The food or meal behind a logged name, such as "Salmon (2 × 4 oz cooked)" or "Salmon (4 oz cooked) × 2"
export function foodNamed(label) {
  const once = String(label ?? '').replace(/ × [\d.]+$/, '');
  if (Object.hasOwn(MEALS, once)) {
    const parts = MEALS[once].parts.map(([title, name, serving, count]) => ({ title, count, food: listed(name, serving) }));
    return { ...MEALS[once], name: once.split(' (')[0], parts, protein: parts.reduce((n, p) => n + Math.round(p.food.protein * p.count), 0) };
  }
  const [, name, serving] = (Object.hasOwn(SAME_FOOD, once) ? SAME_FOOD[once] : once).match(/^(.+) \((?:[\d.]+ × )?(.+)\)$/) || [];
  return listed(name, serving) || null;
}
const kindOf = (name) => Object.values(KINDS).find((k) => k.foods.includes(name));
// How much of a day's worth is in a food, or in everything in a meal together
function percents(food) {
  if (!food.parts) return Object.entries(HIGH[`${food.name}|${food.serving}`] || {});
  const sum = {};
  for (const { food: f, count } of food.parts) {
    for (const [key, percent] of Object.entries(HIGH[`${f.name}|${f.serving}`] || {})) if (NUTRIENTS[key]) sum[key] = (sum[key] || 0) + percent * count;
  }
  return [...Object.entries(sum).map(([key, n]) => [key, Math.floor(n)]).filter(([, n]) => n >= 10).sort((a, b) => b[1] - a[1]), ...Object.entries(food.limits || {})];
}

// The card for one food from the list or one quick add meal, or null when there is nothing solid to say
export function foodFacts(food) {
  const kinds = food ? (food.parts ? food.parts.map((p) => p.food.name) : [food.name]).map(kindOf).filter(Boolean) : [];
  if (!kinds.length) return null;
  const facts = kinds.flatMap((k) => k.facts).filter(([text], i, every) => every.findIndex((x) => x[0] === text) === i);
  const all = percents(food);
  const inside = all.filter(([key]) => NUTRIENTS[key]);
  const high = inside.filter(([, percent]) => percent >= HIGH_LINE);
  const named = (high.length ? high : inside).slice(0, 3);
  const protein = Math.round(food.protein);
  const names = list(named.map(([key]) => NUTRIENTS[key].name));
  const lead = high.length ? `High in ${names}` : protein >= 10 ? `${protein} grams of protein` : names ? `Has some ${names}` : kinds[0].lead;
  if (!lead) return null;
  const limits = all.filter(([key, percent]) => !NUTRIENTS[key] && percent >= HIGH_LINE)
    .map(([key, percent]) => `${key === 'sodium' ? 'Sodium (salt)' : 'Saturated fat'}: about ${percent}% of the daily limit`);
  const steps = [
    ...(protein >= 10 ? [[`Protein, ${protein} grams`, 'Your body uses it to build and keep muscle, bone and skin.']] : []),
    ...inside.slice(0, 3).map(([key, percent]) => [`${upper(NUTRIENTS[key].name)}, ${share(percent)}`, NUTRIENTS[key].does]),
    ...facts.map(([text]) => ['', text])
  ];
  const has = (key) => inside.some(([k, percent]) => k === key && percent >= HIGH_LINE);
  const watch = [
    ...kinds.map((k) => k.watch),
    has('vitK') && ['vitamin K can affect blood thinners. If you take one, ask your doctor how much is right for you.', NUTRIENTS.vitK.source],
    has('potassium') && ['some people with kidney disease need to limit potassium. Your doctor can tell you.', NUTRIENTS.potassium.source]
  ].filter(Boolean);
  const sources = [USDA, ...(all.length ? [DAILY] : []), ...(protein >= 10 ? [PROTEIN] : []), ...inside.slice(0, 3).map(([key]) => NUTRIENTS[key].source), ...facts.map(([, source]) => source), ...watch.map(([, source]) => source)];
  const similar = food.parts ? [] : (SETS.find((set) => set.includes(food.name)) || []).map((name) => FOODS.find((f) => f.name === name && f.serving === food.serving)).filter(Boolean);
  return {
    lead, rest: lead === kinds[0].lead ? '' : food.where || `in ${food.serving}.`, high, steps, limits,
    watch: watch.map(([text], i) => (i ? upper(text) : text)).join(' ').replace(/^cook it/, food.parts ? 'cook the chicken' : '$&'),
    note: food.note || '',
    compare: food.parts ? food.parts.map((p) => ({ label: p.title, calories: Math.round(p.food.calories * p.count), protein: Math.round(p.food.protein * p.count), mine: false })) : similar.length > 1 ? similar.map((f) => ({ label: shortName(f.name), calories: f.calories, protein: Math.round(f.protein), mine: f.name === food.name })) : [],
    sources: sources.filter(([, url], i) => sources.findIndex((x) => x[1] === url) === i)
  };
}
