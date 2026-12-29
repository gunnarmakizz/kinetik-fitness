// What Sprout says about each supplement. Every line comes from the source linked with it.
// They are facts, never advice to take something, and a number is only here if its source gives it.
const NIH = 'NIH Office of Dietary Supplements';
export const SUPPLEMENTS = {
  creatine: {
    name: 'Creatine', about: 'For short, hard efforts', hint: '5 grams',
    lead: 'Fuel for short, hard efforts', rest: 'like lifting and sprints. Along with lifting, it may help you get stronger.',
    steps: ['Most healthy adults who take it need only 3 to 5 grams a day.', 'Go by the grams on the label, because scoops come in different sizes.', 'More is unlikely to help, and it may upset your stomach.'],
    watch: 'talk to your doctor first if you have kidney problems, diabetes or high blood pressure, take medicine, are pregnant or breastfeeding, or are under 18.',
    source: ['Scripps Health', 'https://www.scripps.org/news_items/8225-is-creatine-safe-for-your-kidneys']
  },
  protein: {
    name: 'Protein powder', about: 'Counts toward your food', hint: '1 scoop', food: true,
    lead: 'A quick way to add protein', rest: 'when you are on the go or have no time to cook.',
    steps: ['If you already eat well, you likely don’t need it.', 'Beans, lentils, soy and seafood are good ways to get more protein too.', 'Copy the calories and protein from your label, and each check adds them to your day.'],
    watch: 'extra protein can be hard on your kidneys if you are at risk for kidney disease. Ask your doctor first.',
    source: ['Mayo Clinic', 'https://newsnetwork.mayoclinic.org/discussion/are-you-getting-too-much-protein/']
  },
  vitamin_d: {
    name: 'Vitamin D', about: 'For bones and muscles', hint: '1 tablet',
    lead: 'Helps your body take in calcium', rest: 'for your bones. Your muscles need it to move, too.',
    steps: ['The right amount depends on your age. Your doctor can tell you if you need more.', 'Count all of it: food, drinks and pills add up.', 'Too much almost always comes from taking too many pills.'],
    watch: 'extremely high levels can cause kidney failure and an uneven heartbeat, and can even be deadly. Don’t take more than your label says.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/VitaminD-Consumer/']
  },
  fish_oil: {
    name: 'Fish oil', about: 'Omega-3 fats', hint: '1 softgel',
    lead: 'Gives you omega-3 fats,', rest: 'which your heart, blood vessels and lungs use.',
    steps: ['Fatty fish has them too, and eating it is linked to a healthy heart.', 'Heart experts don’t suggest the pills for people without a high risk of heart disease.', 'Stay at or under 5 grams a day of EPA and DHA together. Those are the omega-3s on the label.'],
    watch: 'high amounts may cause bleeding problems if you take a blood thinner like warfarin. Ask your doctor first.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/Omega3FattyAcids-Consumer/']
  },
  magnesium: {
    name: 'Magnesium', about: 'For muscles and nerves', hint: '200 milligrams',
    lead: 'Helps your muscles and nerves work.', rest: 'It also has a part in blood sugar and blood pressure.',
    steps: ['Beans, nuts, seeds and whole grains have it too.', 'The daily limit from pills is 350 milligrams for adults. Food doesn’t count toward it.', 'Too much from pills can cause diarrhea, nausea and cramps.'],
    watch: 'it can get in the way of some medicines, like certain antibiotics and bone medicines. Ask your doctor or pharmacist first.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/Magnesium-Consumer/']
  },
  multivitamin: {
    name: 'Multivitamin', about: 'Many vitamins in one', hint: '1 tablet',
    lead: 'Vitamins and minerals in one pill.', rest: 'What is inside is different for each brand, so read the label.',
    steps: ['Add it up with your other supplements, so you don’t get too much of one thing.', 'Foods with added vitamins count toward that too.', 'If you are pregnant, ask your doctor about one made for pregnancy.'],
    watch: 'if you smoke, or used to, avoid ones with a lot of vitamin A or beta-carotene.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/MVMS-Consumer/']
  },
  caffeine: {
    name: 'Caffeine', about: 'In pre-workout, coffee and tea', hint: '100 milligrams',
    lead: 'Can help you feel awake.', rest: 'It can be in powders, bars and gum, not just coffee and tea.',
    steps: ['For most adults, up to 400 milligrams a day is not linked to bad effects. That is about two or three 12-ounce coffees.', 'Count all of it: coffee, tea, energy drinks and powders.', 'A racing heart, the jitters or poor sleep can mean you had too much.'],
    watch: 'never use pure caffeine powder. Less than half a teaspoon can cause seizures. Ask your doctor first if you are pregnant or breastfeeding, take medicine or are under 18.',
    source: ['FDA', 'https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much']
  }
};

// For anything Sprout has no facts about
export const OWN_SUPPLEMENT = {
  name: 'Something else', about: 'Type in your own', hint: '1 tablet', food: true,
  lead: 'I don’t know this one,', rest: 'so your label and your pharmacist know best.',
  steps: ['Ask your doctor or pharmacist before you start.', 'Some supplements don’t mix with medicines or with each other.', 'Only add calories and protein if the label lists them.'],
  watch: 'don’t take more than the label says.',
  source: ['FDA', 'https://www.fda.gov/food/information-consumers-using-dietary-supplements/questions-and-answers-dietary-supplements']
};
export const factsFor = (id) => (Object.hasOwn(SUPPLEMENTS, id) ? SUPPLEMENTS[id] : OWN_SUPPLEMENT);

const words = (v, max) => String(v ?? '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
const number = (v, max) => Math.round(Math.min(max, Math.max(0, Number(v) || 0)));
export const cleanSupplement = (s) => ({
  id: String(s.id), name: words(s.name, 40), amount: words(s.amount, 30),
  calories: number(s.calories, 5000), protein: number(s.protein, 500)
});
export const isFood = (s) => s.calories > 0 || s.protein > 0;
export const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

// Whatever was saved on the phone, without anything broken: { list, taken: { day: [ids] } }
export function readSupplements(raw) {
  const list = (Array.isArray(raw?.list) ? raw.list : [])
    .filter((s) => s && typeof s === 'object' && /^[\w-]{1,40}$/.test(s.id))
    .map(cleanSupplement).filter((s) => s.name).slice(0, 30);
  const taken = {};
  for (const [day, ids] of Object.entries(raw?.taken || {})) {
    if (/^\d{4}-\d\d-\d\d$/.test(day) && Array.isArray(ids)) taken[day] = ids.map(String);
  }
  return { list, taken };
}

// Bring a guest's list along when they sign in. The account's own list comes first.
export function mergeSupplements(own, guest) {
  const list = [...own.list, ...guest.list.filter((g) => !own.list.some((s) => s.id === g.id || sameName(s.name, g.name)))];
  const taken = { ...own.taken };
  for (const [day, ids] of Object.entries(guest.taken)) taken[day] = [...new Set([...(taken[day] || []), ...ids])];
  return { list, taken };
}

// Only the last two months of checks are kept
export const packSupplements = ({ list, taken }) => JSON.stringify({
  list, taken: Object.fromEntries(Object.entries(taken).filter(([, ids]) => ids.length).sort().slice(-60))
});
