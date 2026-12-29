// What Sprout says about each supplement. Every line comes from the source linked with it.
// They are facts, never advice to take something, and a number is only here if its source gives it.
// `names` spots a name someone typed. `find` adds words to search by.
const NIH = 'NIH Office of Dietary Supplements';
const NCCIH = 'NIH complementary health center';
const MEDLINE = 'MedlinePlus (NIH)';
export const SUPPLEMENTS = {
  creatine: {
    name: 'Creatine', about: 'For short, hard efforts', hint: '5 grams', names: /creatine/,
    lead: 'Fuel for short, hard efforts', rest: 'like lifting and sprints. Along with lifting, it may help you get stronger.',
    steps: ['Most healthy adults who take it need only 3 to 5 grams a day.', 'Go by the grams on the label, because scoops come in different sizes.', 'More is unlikely to help, and it may upset your stomach.'],
    watch: 'talk to your doctor first if you have kidney problems, diabetes or high blood pressure, take medicine, are pregnant or breastfeeding, or are under 18.',
    source: ['Scripps Health', 'https://www.scripps.org/news_items/8225-is-creatine-safe-for-your-kidneys']
  },
  protein: {
    name: 'Protein powder', about: 'Counts toward your food', hint: '1 scoop', food: true, names: /protein|whey|casein/,
    lead: 'One way to get protein,', rest: 'which helps your muscles grow and repair.',
    steps: ['Food is the healthier way to get it, like eggs, fish, chicken, beans and nuts.', 'More than your body needs won’t help you perform better.', 'Copy the calories and protein from your label, and each check adds them to your day.'],
    watch: 'too much protein can put extra strain on your kidneys. Ask your doctor first if you have kidney problems.',
    source: [MEDLINE, 'https://medlineplus.gov/ency/article/002458.htm']
  },
  vitamin_d: {
    name: 'Vitamin D', about: 'For bones and muscles', hint: '1 tablet', names: /vitamin d3?|d3/,
    lead: 'Helps your body take in calcium', rest: 'for your bones. Your muscles need it to move, too.',
    steps: ['The right amount depends on your age. Your doctor can tell you if you need more.', 'Count all of it: food, drinks and pills add up.', 'Too much almost always comes from taking too many pills.'],
    watch: 'extremely high levels can cause kidney failure and an uneven heartbeat, and can even be deadly. Don’t take more than your label says.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/VitaminD-Consumer/']
  },
  fish_oil: {
    name: 'Fish oil', about: 'Omega-3 fats', hint: '1 softgel', names: /fish oil|omega.?3s?/,
    lead: 'Gives you omega-3 fats,', rest: 'which your heart, blood vessels and lungs use.',
    steps: ['Fatty fish has them too, and eating it is linked to a healthy heart.', 'Heart experts don’t suggest the pills for people without a high risk of heart disease.', 'Stay at or under 5 grams a day of EPA and DHA together. Those are the omega-3s on the label.'],
    watch: 'high amounts may cause bleeding problems if you take a blood thinner like warfarin. Ask your doctor first.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/Omega3FattyAcids-Consumer/']
  },
  magnesium: {
    name: 'Magnesium', about: 'For muscles and nerves', hint: '1 tablet', names: /magnesium/,
    lead: 'Helps your muscles and nerves work.', rest: 'It also has a part in blood sugar and blood pressure.',
    steps: ['Beans, nuts, seeds and whole grains have it too.', 'The daily limit from pills is 350 milligrams for adults. Food doesn’t count toward it.', 'Too much from pills can cause diarrhea, nausea and cramps.'],
    watch: 'it can get in the way of some medicines, like certain antibiotics and bone medicines. Ask your doctor or pharmacist first.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/Magnesium-Consumer/']
  },
  multivitamin: {
    name: 'Multivitamin', about: 'Many vitamins in one', hint: '1 tablet', names: /multi.?vitamins?/,
    lead: 'Vitamins and minerals in one pill.', rest: 'What is inside is different for each brand, so read the label.',
    steps: ['Add it up with your other supplements, so you don’t get too much of one thing.', 'Foods with added vitamins count toward that too.', 'If you are pregnant, ask your doctor about one made for pregnancy.'],
    watch: 'if you smoke, or used to, avoid ones with a lot of vitamin A or beta-carotene.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/MVMS-Consumer/']
  },
  caffeine: {
    name: 'Caffeine', about: 'In pre-workout, coffee and tea', hint: '1 cup', names: /caffeine|pre.?workout/, find: 'energy preworkout',
    lead: 'Can help you feel awake.', rest: 'It can be in powders, bars and gum, not just coffee and tea.',
    steps: ['For most adults, up to 400 milligrams a day is not linked to bad effects. That is about two or three 12-ounce coffees.', 'Count all of it: coffee, tea, energy drinks and powders.', 'A racing heart, the jitters or poor sleep can mean you had too much.'],
    watch: 'never use pure caffeine powder. Less than half a teaspoon can cause seizures. Ask your doctor first if you are pregnant, trying to be or breastfeeding, take medicine or are under 18.',
    source: ['FDA', 'https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much']
  },
  // Everything below is in order by name
  ashwagandha: {
    name: 'Ashwagandha', about: 'An herb for stress and sleep', hint: '1 capsule', names: /ashwagandha|ksm.?66|withania/, find: 'testosterone',
    lead: 'An herb sold for stress and sleep.', rest: 'Some kinds may help with both.',
    steps: ['There is limited proof that it may raise testosterone over 2 to 4 months.', 'It may be safe for up to 3 months. Longer than that is not known yet.', 'Large amounts can cause an upset stomach, diarrhea and vomiting.'],
    watch: 'in rare cases it has caused serious liver injury. It is best avoided if you are pregnant or breastfeeding, or have a liver, thyroid or autoimmune problem. Ask your doctor first if you take medicine.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/ashwagandha'], also: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/953.html']
  },
  bcaa: {
    name: 'BCAAs', about: 'Branched-chain amino acids', hint: '1 scoop', names: /bcaas?|branched.chain( amino acids?)?/,
    lead: 'Three of the building blocks of protein.', rest: 'Taken alone, they have not been shown to build muscle.',
    steps: ['Your body needs other building blocks too before it can make new muscle.', 'Whey protein already has them.', 'A 2017 review found no study in people that had measured muscle building from BCAA powder or pills alone.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Sports nutrition research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5568273/'], also: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/833.html']
  },
  berberine: {
    name: 'Berberine', about: 'From plants like barberry', hint: '1 capsule', names: /berberine/, find: 'blood sugar weight',
    lead: 'A plant chemical that may lower blood sugar', rest: 'a little in people with diabetes.',
    steps: ['It might also help lower cholesterol.', 'It can cause diarrhea, constipation, gas and an upset stomach.', 'It has been used safely for up to 6 months.'],
    watch: 'it can harm a baby, so it is not safe while pregnant or breastfeeding. Ask your doctor first if you take any medicine, above all for diabetes.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/1126.html']
  },
  beta_alanine: {
    name: 'Beta-alanine', about: 'The one that can make you tingle', hint: '1 scoop', names: /beta.?alanine/, find: 'pre-workout preworkout',
    lead: 'May help with hard efforts', rest: 'that last about 1 to 4 minutes.',
    steps: ['In studies, it took at least 2 to 4 weeks of daily use to help.', 'More research is needed on whether it helps with strength.', 'It can make your skin tingle. Smaller amounts spread through the day can cut that down.'],
    watch: 'it has been studied in healthy people. Ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Sports nutrition research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4501114/']
  },
  calcium: {
    name: 'Calcium', about: 'For bones and teeth', hint: '1 tablet', names: /calcium/,
    lead: 'Builds strong bones and teeth.', rest: 'Your muscles use it too.',
    steps: ['Milk, yogurt and cheese are the best sources.', 'Your body takes it in best at 500 milligrams or less at a time.', 'Your body needs vitamin D to use it.'],
    watch: 'a lot of it over a long time can raise the risk of kidney stones in some people. Ask your doctor first if you have had one.',
    source: [MEDLINE, 'https://medlineplus.gov/ency/article/002412.htm']
  },
  collagen: {
    name: 'Collagen', about: 'For skin', hint: '1 scoop', food: 'maybe', names: /collagen/, find: 'joints protein',
    lead: 'Small pieces of animal protein.', rest: 'It may help dry or aging skin.',
    steps: ['It doesn’t seem to make your legs stronger.', 'It might help wrinkles, but maybe not enough to notice.', 'Up to 10 grams a day has been used safely for up to 6 months.'],
    watch: 'there is not enough research to know if it is safe while pregnant or breastfeeding.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/1606.html']
  },
  dhea: {
    name: 'DHEA', about: 'A hormone banned in many sports', hint: '1 capsule', names: /dhea/, find: 'testosterone',
    lead: 'A hormone your body turns into', rest: 'testosterone and estrogen.',
    steps: ['It doesn’t seem to make adults stronger.', 'College sports and the Olympics ban it.', 'It can cause acne and an upset stomach.'],
    watch: 'high amounts or long use can raise the risk of serious problems, including cancer. It is not for anyone who is pregnant or breastfeeding, or has liver problems or a hormone-related cancer.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/331.html']
  },
  fenugreek: {
    name: 'Fenugreek', about: 'An herb and a spice', hint: '1 capsule', names: /fenugreek/, find: 'testosterone',
    lead: 'An herb that is also a cooking spice.', rest: 'There is too little research to say much about what it does.',
    steps: ['It may help lower blood sugar in people with type 2 diabetes, but many of the studies were weak.', 'Large amounts may drop your blood sugar too low.', 'It can cause diarrhea and nausea.'],
    watch: 'more than you would get in food is not safe while pregnant, because it is linked to birth defects. It can also cause serious allergic reactions.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/fenugreek']
  },
  fiber: {
    name: 'Fiber powder', about: 'Psyllium, like Metamucil', hint: '1 scoop', names: /fib(er|re)|psyllium|metamucil/,
    lead: 'Helps keep you regular.', rest: 'Psyllium can also lower bad cholesterol.',
    steps: ['Starting small and going up slowly means less gas and stomach pain.', 'Fruits, vegetables, beans and whole grains have fiber too.', 'It can get in the way of medicines, so it goes 30 to 60 minutes after them.'],
    watch: 'without enough water it can make you choke or block your gut. Drink at least 8 ounces for every 3 to 5 grams.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/866.html'], also: ['MedlinePlus on fiber', 'https://medlineplus.gov/ency/article/002470.htm']
  },
  glucosamine: {
    name: 'Glucosamine', about: 'For worn knees', hint: '1 tablet', names: /glucosamine/, find: 'joints',
    lead: 'The sulfate kind can ease some pain', rest: 'from worn knee joints (osteoarthritis).',
    steps: ['In studies, it took at least 4 weeks to help.', 'There is no good proof that it helps other joint pain.', 'It can cause bloating, nausea, diarrhea or constipation.'],
    watch: 'it does not mix with warfarin, a blood thinner. Ask your doctor first if you have a shellfish allergy, asthma or glaucoma.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/807.html']
  },
  green_tea: {
    name: 'Green tea extract', about: 'In many fat burners', hint: '1 capsule', names: /green tea|egcg/, find: 'weight loss',
    lead: 'A strong form of green tea.', rest: 'It may have a small effect on weight.',
    steps: ['How well it works can depend on the product and how active you are.', 'Green tea has caffeine, so it counts with your coffee.', 'The pills can cause nausea and raise blood pressure. Drinking the tea has no reported safety problems for adults.'],
    watch: 'the pills have caused liver injury in some people, though it is not common. They can also change how some medicines work, so ask your doctor first.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/green-tea']
  },
  iron: {
    name: 'Iron', about: 'For your blood', hint: '1 tablet', names: /iron/, find: 'energy',
    lead: 'Helps your blood carry oxygen.', rest: 'Running low can leave you tired and short of breath.',
    steps: ['Long-distance runners and people with heavy periods are more likely to run low.', 'Red meat, beans, eggs and spinach have it too.', 'Vitamin C helps your body take it in. Black tea gets in the way.'],
    watch: 'keep it away from children, because too many pills can poison them. Some people’s bodies store too much iron, so ask your doctor before you start.',
    source: [MEDLINE, 'https://medlineplus.gov/ency/article/002422.htm']
  },
  arginine: {
    name: 'L-arginine', about: 'Sold for blood flow', hint: '1 capsule', names: /arginine/, find: 'pump pre-workout preworkout nitric oxide',
    lead: 'Helps your blood vessels open wider.', rest: 'Red meat, poultry, fish and dairy have it too.',
    steps: ['It can lower your blood pressure.', 'There is no good proof for many of the other things it is sold for.', 'It can cause stomach pain, bloating and diarrhea.'],
    watch: 'it may be dangerous after a recent heart attack. Ask your doctor first if you have kidney disease or take blood pressure medicine.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/875.html']
  },
  maca: {
    name: 'Maca', about: 'A root from the Andes', hint: '1 capsule', names: /maca/, find: 'testosterone libido',
    lead: 'A root from the Andes mountains.', rest: 'There is not enough research to say what it helps.',
    steps: ['People take it for sex drive and fertility, but there is no good proof that it works.', 'It is also eaten as a vegetable.', 'Up to 3 grams a day seems to be safe for up to 4 months.'],
    watch: 'the extract might act like estrogen. It is best avoided if you have a condition that estrogen can make worse, like breast cancer.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/555.html']
  },
  melatonin: {
    name: 'Melatonin', about: 'For falling asleep', hint: '1 tablet', names: /melatonin/, find: 'sleep',
    lead: 'A sleep hormone your body makes.', rest: 'Pills may help you fall asleep a little sooner.',
    steps: ['For people who have trouble sleeping, that was only about 7 to 12 minutes sooner.', 'It may also help with some of the effects of jet lag.', 'It can cause headaches, dizziness, nausea and sleepiness.'],
    watch: 'don’t drive for 4 to 5 hours after taking it. Ask your doctor first if you are pregnant or trying to be, take medicine, or it is for a child.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/940.html']
  },
  probiotics: {
    name: 'Probiotics', about: 'Live, helpful germs', hint: '1 capsule', names: /probiotics?/, find: 'gut stomach',
    lead: 'Live germs that are meant to help you,', rest: 'like the ones in yogurt.',
    steps: ['They may help prevent diarrhea from antibiotics.', 'Each kind may do something different.', 'Yogurt and other fermented foods can have them too.'],
    watch: 'they can cause infections in people who are very sick or have a weak immune system. Ask your doctor first if that is you.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/probiotics-usefulness-and-safety']
  },
  testosterone: {
    name: 'Testosterone boosters', about: 'Mixes of many ingredients', hint: '1 capsule', names: /testosterone|test boosters?/,
    lead: 'Most don’t have proof behind them.', rest: 'Researchers checked 50 of these mixes.',
    steps: ['Nine in ten said they raise testosterone. Only about one in four had studies to back that up.', 'About one in ten had something that may lower it instead.', 'Some had more zinc, magnesium or vitamin B3 than the safe daily limit.'],
    watch: 'the FDA has found bodybuilding products with steroids hidden inside. Those can badly hurt your liver, kidneys and heart.',
    source: ['Study of 50 products', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6920068/'], also: ['FDA', 'https://www.fda.gov/consumers/consumer-updates/caution-bodybuilding-products-can-be-risky']
  },
  tongkat_ali: {
    name: 'Tongkat ali', about: 'Also called Long Jack', hint: '1 capsule', names: /tongkat( ali)?|long ?jack|eurycoma/, find: 'testosterone',
    lead: 'An herb sold to raise testosterone.', rest: 'The proof so far is small and mixed.',
    steps: ['A few small studies saw a rise, mostly in men who started out low.', 'In a small one-week study of young rugby players, testosterone did not change.', 'Europe’s food safety experts could not say any amount is safe, because lab and animal tests showed signs of DNA damage.'],
    watch: 'there are reports of liver injury in bodybuilders who took it. Yellow skin or eyes and dark urine are warning signs, so call your doctor right away. Ask your doctor before you start.',
    source: ['NIH LiverTox', 'https://www.ncbi.nlm.nih.gov/books/NBK609015/'], also: ['European Food Safety Authority', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8693240/']
  },
  turmeric: {
    name: 'Turmeric', about: 'Also called curcumin', hint: '1 capsule', names: /turmeric|curcumin/, find: 'joints',
    lead: 'The yellow spice, in a pill.', rest: 'It is not clear yet if it helps with anything.',
    steps: ['Early studies on worn, sore knees look good, but better ones are needed.', 'Kinds made to be absorbed better have been linked to liver damage.', 'It can cause nausea, an upset stomach, diarrhea or constipation.'],
    watch: 'stop and call your doctor if your skin turns yellow, your urine turns dark or you lose your appetite. It may not be safe while pregnant.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/turmeric']
  },
  b12: {
    name: 'Vitamin B12', about: 'For blood and nerves', hint: '1 tablet', names: /b.?12/, find: 'energy',
    lead: 'Helps make red blood cells', rest: 'and keeps your nerves working.',
    steps: ['Meat, fish, eggs and dairy have it. Plants don’t, unless it is added.', 'People over 50, vegetarians and vegans are more likely to run low.', 'Almost all multivitamins have it too.'],
    watch: 'numbness, tingling, weakness or poor balance can be signs that you are low. Your doctor can find out why.',
    source: [MEDLINE, 'https://medlineplus.gov/ency/article/002403.htm']
  },
  vitamin_c: {
    name: 'Vitamin C', about: 'For healing', hint: '1 tablet', names: /vitamin c/, find: 'immune colds',
    lead: 'Helps your body heal', rest: 'and take in iron.',
    steps: ['It doesn’t keep most people from catching colds, but taking it regularly may make them a little shorter.', 'Oranges, strawberries, peppers and broccoli have plenty.', 'Your body doesn’t store it.'],
    watch: 'more than 2,000 milligrams a day is not recommended. It can cause an upset stomach, diarrhea and, rarely, kidney stones. Large amounts are not recommended while pregnant.',
    source: [MEDLINE, 'https://medlineplus.gov/ency/article/002404.htm']
  },
  zinc: {
    name: 'Zinc', about: 'For healing and fighting germs', hint: '1 tablet', names: /zinc/, find: 'testosterone immune colds',
    lead: 'Helps your body fight germs', rest: 'and heal wounds.',
    steps: ['Meat and other animal proteins are good sources, so vegetarian diets tend to have less.', 'Too little zinc can cause low testosterone in men. That doesn’t mean extra zinc raises it.', 'Most multivitamins have it too, so it adds up.'],
    watch: 'large amounts can cause diarrhea, cramps and vomiting. Too much for a long time can leave you low in copper and iron.',
    source: [MEDLINE, 'https://medlineplus.gov/ency/article/002416.htm']
  }
};

// For anything Sprout has no facts about
export const OWN_SUPPLEMENT = {
  name: 'Something else', about: 'Type in your own', hint: '1 tablet', food: 'maybe',
  lead: 'I don’t know this one,', rest: 'so your label and your pharmacist know best.',
  steps: ['Ask your doctor or pharmacist before you start.', 'Some supplements don’t mix with medicines or with each other.', 'Only add calories and protein if the label lists them.'],
  watch: 'don’t take more than the label says.',
  source: ['FDA', 'https://www.fda.gov/food/information-consumers-using-dietary-supplements/questions-and-answers-dietary-supplements']
};
// A name typed by hand only gets facts when it clearly means one supplement
export function factsFor(id, name = '') {
  if (Object.hasOwn(SUPPLEMENTS, id)) return SUPPLEMENTS[id];
  const typed = String(name).toLowerCase();
  const hits = Object.values(SUPPLEMENTS).filter((s) => new RegExp(`(^|[^a-z0-9])(${s.names.source})($|[^a-z0-9])`).test(typed));
  return hits.length === 1 && !/\bfree\b/.test(typed) ? hits[0] : OWN_SUPPLEMENT;
}
export function findSupplements(text) {
  const q = String(text).trim().toLowerCase();
  return Object.entries(SUPPLEMENTS).filter(([, s]) => `${s.name} ${s.about} ${s.find || ''}`.toLowerCase().includes(q) || (q && factsFor('', q) === s));
}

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
