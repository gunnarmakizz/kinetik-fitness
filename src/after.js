// What fits after a workout: one food and three stretches.
// Protein after training helps build muscle: https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/
// Long, hard sessions use up the most stored carbs: https://pmc.ncbi.nlm.nih.gov/articles/PMC5596471/
export const SKIPS = [
  { id: 'red', name: 'Red meat', words: /beef|steak(?! sauce)|burger|lamb|mutton|gyro|veal|venison|bison|\belk\b|goat(?! cheese| milk)|brisket|meatball|meatloaf|\bmeat\b|^chili\b|sirloin|ribeye|filet mignon|tri-tip|prime rib|short ribs|oxtail|barbacoa|jerky|pastrami|reuben|french dip|sloppy joe|bolognese|stroganoff|shepherd|hot dog|corn dog|pot roast|kielbasa|summer sausage|moussaka|stuffed cabbage|grape leaves|big mac|whopper|quarter pounder|taco bell|subway club|gordita|bibimbap/ },
  { id: 'pork', name: 'Pork', words: /pork|bacon|\bham\b|sausage|pepperoni|salami|prosciutto|chorizo|bratwurst|kielbasa|liverwurst|\bspam\b|\blard\b|carnitas|bologna|hot dog|corn dog|spare ?ribs|(?<!short )\bribs\b|dumpling|potsticker|shumai|gyoza|wonton|egg roll|\bbao\b|hot and sour|ramen bowl|jambalaya|gumbo|pozole|adobo|wedding soup|antipasto|club sandwich|cuban sandwich|italian sub|subway club|with gravy|benedict|cordon bleu|broccoli salad/ },
  { id: 'chicken', name: 'Chicken & turkey', words: /chicken|turkey|\bduck\b|\bquail\b(?! egg)|poultry|\bwings\b|moo goo|matzo ball|white chili|adobo|bone broth|club sandwich|subway club/ },
  { id: 'fish', name: 'Fish', words: /fish|salmon|\blox\b|tuna|tilapia|\bcod\b|trout|halibut|mahi|sardine|anchov|flounder|\bsole\b|haddock|pollock|\bperch\b|mackerel|herring|\bbass\b|grouper|snapper|sushi(?! rice)|nigiri|sashimi|shrimp|prawn|crab|lobster|scallops?\b|clam|mussel|oyster(?! cracker| mushroom)|calamari|squid|octopus|\beel\b|ceviche|caviar|worcestershire|fresh spring roll|seafood|paella|jambalaya|gumbo/ },
  { id: 'dairy', name: 'Dairy', words: /milk|cheese|yogurt|yoghurt|butter|cream|whey|casein|latte|cappuccino|mocha|macchiato|bubble tea|horchata|white russian|kefir|eggnog|skyr|labneh|ghee|gouda|gruyere|queso|velveeta|paneer|halloumi|whipped topping|pizza|quesadilla|lasagna|alfredo|\bziti\b|manicotti|stuffed shells|risotto|parmesan|mozzarella|cheddar|ricotta|feta|caprese|greek salad|spanakopita|moussaka|chile relleno|reuben|italian sub|cuban sandwich|cordon bleu|big mac|taco bell|tuna melt|rangoon|antipasto|french onion|potato soup|bisque|tikka masala|korma|ranch|hollandaise|benedict|tzatziki|artichoke dip|layered dip|vodka sauce|gelato|banana split|custard|\bflan\b|tiramisu|pudding|mousse|cannoli|brioche|croissant|white chocolate|\bfudge\b|toffee|truffles|m&m|\btwix\b|protein shake|protein water|protein chips|quest bar|keto bar|caramel|frosting|caesar|broccoli salad|green bean casserole|toast/ },
  { id: 'eggs', name: 'Eggs', words: /\beggs?\b|omelet|frittata|quiche|mayo|thousand island|caesar|broccoli salad|apple salad|aioli|hollandaise|french toast|huevos|chilaquiles|eggnog|custard|\bflan\b|tiramisu|meringue|angel food|brioche|challah|matzo ball|rxbar/ },
  { id: 'nuts', name: 'Nuts', words: /\bnuts?\b|almond|peanut|cashew|walnut|pecan|pistachio|macadamia|hazelnut|(?<!water )chestnuts?\b|granola|muesli|trail mix|pad thai|satay|pesto|baklava|butterfinger|snickers|reese|clif bar|kind bar|luna bar|rxbar|quest bar|keto bar/ },
  { id: 'gluten', name: 'Gluten', words: /bread|toast|pasta|spaghetti|noodle|ramen|macaroni|lasagna|ravioli|\bziti\b|manicotti|stuffed shells|tortellini|fettuccine|tetrazzini|gnocchi|chow mein|lo mein|bagel|\bbuns?\b|\brolls?\b|wrap|tortilla|sandwich|\bsub\b|soft taco|gordita|fajita|empanada|chimichanga|calzone|pizza|cereal|\boat|\bwheat|lavash|green bean casserole|\bflour\b|farro|muesli|granola|waffle|pancake|burger|big mac|whopper|quarter pounder|mcchicken|tuna melt|reuben|benedict|burrito|quesadilla|cracker|cookie|cake|muffin|biscuit|biscotti|pretzel|\bpie\b|pastry|croissant|scone|strudel|turnover|cobbler|fruit crisp|doughnut|donut|eclair|cream puff|cannoli|baklava|churro|beignet|sopaipilla|wafer|fig bar|lemon bar|blondie|brownie|snickerdoodle|s'more|tiramisu|\btwix\b|licorice|barley|couscous|bulgur|tabbouleh|seitan|focaccia|brioche|challah|crouton|hush pupp|matzo|crepe|popover|chapati|\broti\b|paratha|injera|naan|pita|bruschetta|spanakopita|pierogi|knish|samosa|beer|dumpling|potsticker|gyoza|wonton|shumai|rangoon|tempura|teriyaki|soy sauce|hoisin|french onion soup|sesame chicken|orange chicken|general tso|sweet and sour (?!sauce)|breaded|\bfried (chicken|fish|catfish|shrimp|calamari|pork)\b|popcorn chicken|chicken (strips|tenders)|tenders|cordon bleu|(chicken|veal|eggplant) parmesan|fish sticks|onion rings|nuggets/ }
];
// Names that only sound like something else
const NOT_REALLY = [
  [/chicken[ -]fried steak/g, () => 'breaded steak'],
  [/grilled chicken strips/g, () => 'chicken'],
  [/(turkey|chicken), (dark )?meat( only)?/g, () => '$1'],
  [/, no bun/g, () => ''],
  [/(beef|turkey|chicken) hot dog/g, () => '$1'],
  [/(meatless|veggie|vegan|plant[ -]based) (chicken nuggets|nuggets|hot dog|sausage)/g, (id) => (id === 'gluten' ? '$2' : '$1')],
  [/vegan mayo\w*/g, () => ''],
  [/(turkey|chicken|salmon|tuna|fish|veggie|vegetable|vegan|plant|bean|cauliflower|portobello|mushroom)([ -]based)? (burger|steak|meatball|sausage|bacon|pepperoni|jerky|ham)s?/g, (id) => (id === 'gluten' ? '$1 $3' : '$1')],
  [/(peanut|almond|cashew|nut|apple|seed) butter(?!finger)/g, () => '$1'],
  [/\b(almond|soy|oat|coconut|rice|cashew) ?(milk( drink)?|yogurt)/g, () => '$1'],
  [/butternut/g, () => ''],
  [/buttermilk/g, () => 'milk'],
  [/cream soda/g, () => 'soda'],
  [/dairy[ -]free [\w ]+/g, (id) => (id === 'dairy' ? '' : '$&')],
  [/gluten[ -]free [\w ]+/g, (id) => (id === 'gluten' ? '' : '$&')],
  [/goldfish cracker/g, () => 'cheese cracker'],
  [/(vegetable|avocado) sushi roll/g, () => '$1 roll'],
  [/corn tortilla/g, () => 'corn'],
  [/(rice|glass|shirataki) noodle/g, () => '$1'],
  [/spaghetti squash/g, () => 'squash'],
  [/(chickpea|lentil|hearts of palm) pasta/g, () => '$1'],
  [/(almond|coconut) flour(?! cracker)/g, () => '$1'],
  [/burrito bowl/g, () => 'bowl'],
  [/pancake syrup/g, () => 'syrup']
];
export const eats = (name, skips) => skips.every((id) => {
  const skip = SKIPS.find((s) => s.id === id);
  const clean = NOT_REALLY.reduce((text, [from, to]) => text.replace(from, to(id)), String(name).toLowerCase());
  return !skip?.words.test(clean);
});

// Common foods for someone who has not logged much yet. Every number adds up from the USDA foods in foods.js.
// `has` lists what someone may not eat.
const YOGURT = { label: 'Yogurt Bowl (6 oz Greek yogurt, 1/2 cup blueberries, 1/4 cup granola)', calories: 291, protein: 22, carbs: 33, fat: 8, has: ['dairy', 'nuts', 'gluten'] };
const CHICKEN = { label: 'Chicken & Rice (4 oz chicken, 1 cup rice)', calories: 392, protein: 39, carbs: 45, fat: 4, has: ['chicken'] };
const EGGS = { label: 'Eggs & Toast (2 scrambled eggs, 2 slices)', calories: 366, protein: 21, carbs: 28, fat: 19, has: ['eggs', 'gluten', 'dairy'] };
export const STARTER_FOODS = [
  { label: 'Protein Shake (1 oz whey, 1 cup skim milk)', calories: 183, protein: 30, carbs: 14, fat: 1, has: ['dairy'] },
  YOGURT, CHICKEN, EGGS
];
export const AFTER_FOODS = [
  CHICKEN,
  EGGS,
  { label: 'Salmon (4 oz cooked)', calories: 234, protein: 25, carbs: 0, fat: 14, has: ['fish'] },
  YOGURT,
  { label: 'Sirloin steak (4 oz cooked)', calories: 213, protein: 34, carbs: 0, fat: 7, has: ['red'] },
  { label: 'Lentils (1 cup cooked)', calories: 230, protein: 18, carbs: 40, fat: 1, has: [] },
  { label: 'Tofu, firm (1/2 cup)', calories: 181, protein: 22, carbs: 4, fat: 11, has: [] },
  { label: 'Edamame (1 cup shelled)', calories: 188, protein: 18, carbs: 14, fat: 8, has: [] }
];
export const suits = (food, skips) => eats(food.label, skips) && !food.has?.some((id) => skips.includes(id));

const LONG_CARDIO = 90 * 60;
export const isLong = (w) => w.type === 'cardio' && w.name !== 'Walk' && Number(w.durationSec) > LONG_CARDIO;

// The food to suggest, or the one logged since the workout. Someone's own usual foods come first.
export function afterFood({ logs, today, since, skips, avoid, calLeft, long }) {
  const enough = (f) => Number(f.protein) >= 15 && (!long || Number(f.carbs) >= 30);
  const now = logs.filter((m) => m.day === today);
  const added = now.filter((m) => enough(m) && String(m.createdAt || '') >= since).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))[0];
  if (added) return { food: added, added: true };
  const key = (m) => String(m.label || '').trim().toLowerCase();
  const mine = new Map();
  logs.filter((m) => m.day < today && key(m)).sort((a, b) => b.day.localeCompare(a.day)).forEach((m) => {
    if (mine.has(key(m))) mine.get(key(m)).times++;
    else mine.set(key(m), { times: 1, food: m });
  });
  const usual = [...mine.values()].sort((a, b) => b.times - a.times).map((x) => x.food);
  const eaten = now.map(key);
  const fitting = [...usual, ...AFTER_FOODS].filter((f) => enough(f) && suits(f, skips) && !avoid.some((name) => key(f).startsWith(name.toLowerCase())));
  const fresh = fitting.filter((f) => !eaten.includes(key(f)));
  const list = fresh.length ? fresh : fitting;
  return { food: list.find((f) => Number(f.calories) <= calLeft) || [...list].sort((a, b) => a.calories - b.calories)[0], added: false };
}

// The leg muscles each kind of cardio works
export const CARDIO_MUSCLES = {
  Run: ['Calves', 'Quads', 'Hamstrings'],
  Walk: ['Calves', 'Hamstrings', 'Quads'],
  Bike: ['Quads', 'Glutes', 'Hamstrings']
};
