// What Sprout says about each supplement. Every line comes from the source linked with it.
// They are facts, never advice to take something, and a number is only here if its source gives it.
// `names` spots a name someone typed. `find` adds words to search by.
const NIH = 'NIH Office of Dietary Supplements';
const NCCIH = 'NIH complementary health center';
const MEDLINE = 'MedlinePlus (NIH)';
// The ones most people take, shown first
export const COMMON = ['creatine', 'protein', 'preworkout', 'caffeine', 'multivitamin', 'vitamin_d', 'fish_oil', 'magnesium', 'electrolytes', 'collagen'];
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
    steps: ['Whole foods can cover it too, like meat, eggs, dairy, beans and soy.', 'About 1.4 to 2 grams a day for each kilogram (2.2 pounds) you weigh is enough for most people who work out.', 'Copy the calories and protein from your label, and each check adds them to your day.'],
    watch: 'a lot of protein can be hard on your kidneys, above all if you already have kidney problems. Ask your doctor first if that is you.',
    source: ['Sports nutrition research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/'], also: ['Kidney research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7460905/']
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
    name: 'Magnesium', about: 'For muscles and nerves', hint: '1 tablet', names: /magnesium/, find: 'zma sleep',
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
    name: 'Caffeine', about: 'In pre-workout, coffee and tea', hint: '1 cup', names: /caffeine/, find: 'energy pre-workout preworkout',
    lead: 'Can help you feel awake.', rest: 'It can be in powders, bars and gum, not just coffee and tea.',
    steps: ['For most adults, up to 400 milligrams a day is not linked to bad effects. That is about two or three 12-ounce coffees.', 'Count all of it: coffee, tea, energy drinks and powders.', 'A racing heart, the jitters or poor sleep can mean you had too much.'],
    watch: 'never use pure caffeine powder. Less than half a teaspoon can cause seizures. Ask your doctor first if you are pregnant, trying to be or breastfeeding, take medicine or are under 18.',
    source: ['FDA', 'https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much']
  },
  // Everything below is shown in order by name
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
    steps: ['Milk, yogurt and cheese are where most people get it.', 'Your body takes it in best at 500 milligrams or less at a time.', 'It can cause gas, bloating and constipation.'],
    watch: 'ask your doctor first if you take medicine or have had kidney stones.',
    source: [MEDLINE, 'https://medlineplus.gov/calcium.html']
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
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/866.html'], also: ['MedlinePlus on fiber', 'https://medlineplus.gov/dietaryfiber.html']
  },
  glucosamine: {
    name: 'Glucosamine & chondroitin', about: 'For worn knees, often with MSM', hint: '1 tablet', names: /glucosamine|chondroitin|msm/, find: 'joints',
    lead: 'Both may ease some pain', rest: 'from worn joints (osteoarthritis), mostly in the knee.',
    steps: ['In studies, glucosamine sulfate took at least 4 weeks to help.', 'MSM, often in the same pill, may help a little too.', 'They can cause bloating, nausea, diarrhea or constipation.'],
    watch: 'they do not mix with warfarin, a blood thinner. Ask your doctor first if you have asthma, glaucoma, a shellfish allergy or have had prostate cancer.',
    source: ['MedlinePlus on glucosamine', 'https://medlineplus.gov/druginfo/natural/807.html'], also: ['MedlinePlus on chondroitin', 'https://medlineplus.gov/druginfo/natural/744.html']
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
    lead: 'Helps your blood carry oxygen', rest: 'to your muscles and the rest of your body.',
    steps: ['Most people get enough. Teenage girls and women who are pregnant or have periods are more likely to run low.', 'Meat, seafood, beans, lentils and spinach have it too.', 'Vitamin C helps your body take in the iron from plants.'],
    watch: 'keep it away from children, because too much can be deadly for them. Some people’s bodies store too much iron, so ask your doctor before you start.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/Iron-Consumer/'], also: [MEDLINE, 'https://medlineplus.gov/iron.html']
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
    lead: 'Keeps your blood and nerves healthy.', rest: 'Running low can leave you tired and weak.',
    steps: ['It is found in animal foods, so vegetarians and vegans may not get enough.', 'After 50, many people take in less of it from food.', 'Most multivitamins have it too.'],
    watch: 'it is not known to cause harm, but feeling tired has many causes. Your doctor can check if you are really low.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/VitaminB12-Consumer/'], also: [MEDLINE, 'https://medlineplus.gov/definitions/vitaminsdefinitions.html']
  },
  vitamin_c: {
    name: 'Vitamin C', about: 'For healing', hint: '1 tablet', names: /vitamin c/, find: 'immune colds',
    lead: 'Helps your body heal', rest: 'and take in iron.',
    steps: ['It doesn’t keep most people from catching colds, but taking it every day may make them a little shorter.', 'Oranges, peppers, tomatoes and broccoli are good sources.', 'Your body doesn’t store much of it and flushes out the extra.'],
    watch: 'more than 2,000 milligrams a day can cause diarrhea, nausea and cramps. It can be harmful if your body stores too much iron.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/VitaminC-Consumer/'], also: ['Research review on colds', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8078152/']
  },
  preworkout: {
    name: 'Pre-workout', about: 'Mixes, mostly with caffeine', hint: '1 scoop', names: /pre.?workout/, find: 'preworkout energy pump',
    lead: 'A mix of many ingredients,', rest: 'most often beta-alanine, caffeine and citrulline.',
    steps: ['A study of 100 of them found 86 had caffeine, about 250 milligrams a scoop on average.', 'They may help you train a bit harder. Most safety studies lasted less than 8 weeks.', 'Nearly half of the ingredients were in blends that don’t say how much is inside.'],
    watch: 'the caffeine adds up with your coffee and energy drinks. Some mixes have things that are banned in sports. Ask your doctor first if you have heart or blood pressure problems.',
    source: ['Study of 100 pre-workouts', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6413194/'], also: ['Safety review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6083567/']
  },
  citrulline: {
    name: 'Citrulline', about: 'In many pre-workouts', hint: '1 scoop', names: /citrulline/, find: 'pump preworkout pre-workout nitric oxide',
    lead: 'May help you get a few more reps.', rest: 'The boost in studies was small.',
    steps: ['Eight small studies together showed about 3 more reps, spread over a whole lift.', 'They used 6 to 8 grams of citrulline malate, 40 to 60 minutes before lifting.', 'Many pre-workouts have less than that.'],
    watch: 'those studies were short and in healthy adults. Ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Research review', 'https://pubmed.ncbi.nlm.nih.gov/34010809/'], also: ['Study of 100 pre-workouts', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6413194/']
  },
  taurine: {
    name: 'Taurine', about: 'In energy drinks and pre-workouts', hint: '1 scoop', names: /taurine/, find: 'energy preworkout pre-workout',
    lead: 'May help a little with endurance,', rest: 'like longer runs or rides.',
    steps: ['Ten small studies together showed a small boost.', 'It did not matter if people took it once or for up to 2 weeks.', 'It often comes mixed with caffeine, so check your label.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Research review', 'https://pubmed.ncbi.nlm.nih.gov/29546641/']
  },
  tyrosine: {
    name: 'Tyrosine', about: 'In many pre-workouts', hint: '1 capsule', names: /l.?tyrosine|tyrosine/, find: 'focus preworkout pre-workout',
    lead: 'Sold for focus and energy.', rest: 'It doesn’t seem to help you last longer.',
    steps: ['Eight studies together found no boost for endurance.', 'It is one of the building blocks of protein.', 'About 6 in 10 pre-workouts have it.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Research review', 'https://pubmed.ncbi.nlm.nih.gov/38290812/'], also: ['Study of 100 pre-workouts', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6413194/']
  },
  betaine: {
    name: 'Betaine', about: 'In some pre-workouts', hint: '1 scoop', names: /betaine/, find: 'strength preworkout pre-workout',
    lead: 'May help a little with strength,', rest: 'mostly in your legs.',
    steps: ['That took at least 7 days of taking it in studies.', 'It did not help upper body strength or muscle endurance.', 'The studies were small, with 317 people in all.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Research review', 'https://pubmed.ncbi.nlm.nih.gov/39514262/']
  },
  eaa: {
    name: 'Essential amino acids', about: 'Often sold as EAAs', hint: '1 scoop', food: 'maybe', names: /eaas?|essential amino acids?|amino acids?/, find: 'amino',
    lead: 'The building blocks of protein', rest: 'that your body can’t make on its own.',
    steps: ['They help start building muscle, even in small amounts.', 'Meat, eggs, dairy and other complete proteins already have all of them.', 'They have the ones in BCAAs, plus the rest.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Sports nutrition research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10561576/'], also: ['MedlinePlus on protein', 'https://medlineplus.gov/dietaryproteins.html']
  },
  glutamine: {
    name: 'Glutamine', about: 'Sold for recovery', hint: '1 scoop', names: /l.?glutamine|glutamine/, find: 'recovery immune',
    lead: 'Sold for recovery,', rest: 'but it doesn’t seem to do much for athletes.',
    steps: ['A review of 25 studies found no change in muscle or body fat.', 'It found no boost for endurance or the immune system either.', 'People did lose a little body weight with it.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Research review', 'https://pubmed.ncbi.nlm.nih.gov/29784526/']
  },
  hmb: {
    name: 'HMB', about: 'Made from a part of protein', hint: '1 capsule', names: /hmb/, find: 'recovery',
    lead: 'May help with muscle soreness', rest: 'and recovery.',
    steps: ['It may help beginners get stronger. Results in trained people are mixed.', 'Your body makes some on its own from leucine, a part of protein.', 'Studies found it safe for up to a year.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Sports nutrition research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11740297/']
  },
  carnitine: {
    name: 'L-carnitine', about: 'Sold for fat burning and energy', hint: '1 capsule', names: /carnitine/, find: 'fat burner weight loss energy',
    lead: 'May help with very hard efforts.', rest: 'It did not help with easy or medium ones.',
    steps: ['In studies, it took 9 to 24 weeks of daily use, or a dose 60 to 90 minutes before.', 'It did not make healthy older women stronger.', 'It raises something in your blood that may be linked to clogged arteries.'],
    watch: 'more long-term research is needed on what it does to your heart. Ask your doctor first if you have heart problems.',
    source: ['Research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8704793/'], also: ['Safety review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7507632/']
  },
  cla: {
    name: 'CLA', about: 'Sold for fat loss', hint: '1 softgel', names: /cla|conjugated linoleic acid/, find: 'weight loss fat burner',
    lead: 'A fat sold to help you lose fat.', rest: 'The change in studies was tiny.',
    steps: ['On average, people lost less than 1 pound more than those without it.', 'The best studies found no drop in body fat.', 'Researchers said the change may be too small to matter.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Research review', 'https://pubmed.ncbi.nlm.nih.gov/37671495/']
  },
  beetroot: {
    name: 'Beetroot', about: 'Nitrates for endurance', hint: '1 scoop', names: /beet ?root|beets?|nitrates?/, find: 'pump nitric oxide preworkout pre-workout',
    lead: 'May give a small boost to endurance.', rest: 'It comes from the nitrates in beets.',
    steps: ['It worked best 2 to 3 hours before exercise.', 'People who are not athletes saw more of an endurance boost.', 'The effect was small in most studies.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12195723/']
  },
  electrolytes: {
    name: 'Electrolytes', about: 'Sodium, potassium and more', hint: '1 scoop', food: 'maybe', names: /electrolytes?|hydration/, find: 'hydration salt sweat sodium',
    lead: 'Minerals that help balance your water', rest: 'and keep your muscles and nerves working.',
    steps: ['You lose some of them when you sweat a lot.', 'You also get them from the food you eat and what you drink.', 'Drinking too little, or far too much plain water, can throw them off.'],
    watch: 'ask your doctor first if you have heart, kidney or blood pressure problems, because of the salt and potassium in them.',
    source: [MEDLINE, 'https://medlineplus.gov/fluidandelectrolytebalance.html'], also: ['Research review on hydration', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8001428/']
  },
  gainer: {
    name: 'Mass gainer', about: 'Protein plus a lot of calories', hint: '1 scoop', food: true, names: /(mass|weight) gainers?|gainer/, find: 'protein bulk',
    lead: 'A shake with protein and lots of calories.', rest: 'It counts as food.',
    steps: ['Food can do the same job. A shake is just quicker.', 'Most people who work out do well on 1.4 to 2 grams of protein a day for each kilogram (2.2 pounds) they weigh.', 'Copy the calories and protein from your label, and each check adds them to your day.'],
    watch: 'a lot of protein can be hard on your kidneys, above all if you already have kidney problems. Ask your doctor first if that is you.',
    source: ['Sports nutrition research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/'], also: ['Kidney research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7460905/']
  },
  fat_burner: {
    name: 'Fat burners', about: 'Mixes sold for weight loss', hint: '1 capsule', names: /fat burners?|thermogenics?/, find: 'weight loss',
    lead: 'None have been shown to work', rest: 'for losing weight.',
    steps: ['Many have a lot of caffeine, or herbs that contain it.', 'What is inside is sometimes different from the label.', 'Many have not been tested for safety.'],
    watch: 'the FDA keeps finding weight loss pills with medicine hidden inside, even one that was taken off the market. Ask your doctor before you start.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/weight-control'], also: ['Study of FDA warnings', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6324457/']
  },
  yohimbe: {
    name: 'Yohimbe', about: 'In some fat burners', hint: '1 capsule', names: /yohimb(e|ine)/, find: 'weight loss fat burner testosterone libido',
    lead: 'A bark sold for fat loss and sex drive.', rest: 'There is not enough research to say it helps.',
    steps: ['Most labels don’t say how much of the active part is inside.', 'It can cause a fast heartbeat, anxiety and an upset stomach.', 'Many countries limit or ban it.'],
    watch: 'it has been linked to heart attacks and seizures. It does not mix with some medicines for depression. Ask your doctor before you start.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/yohimbe']
  },
  shilajit: {
    name: 'Shilajit', about: 'A tar-like resin from rocks', hint: '1 capsule', names: /shilajit/, find: 'testosterone energy',
    lead: 'A sticky resin sold for energy', rest: 'and testosterone.',
    steps: ['One 90-day study in men aged 45 to 55 saw testosterone go up.', 'A newer study saw gains in strength, but had no group without it to compare.', 'Bigger and better studies are still needed.'],
    watch: 'it has mostly been tested in small, short studies, so long-term safety is not known. Ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Study in men 45 to 55', 'https://pubmed.ncbi.nlm.nih.gov/26395129/'], also: ['28-day study', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12848467/']
  },
  tribulus: {
    name: 'Tribulus', about: 'Sold for testosterone', hint: '1 capsule', names: /tribulus/, find: 'testosterone libido',
    lead: 'A plant sold to raise testosterone.', rest: 'There is no strong proof that it does.',
    steps: ['8 of 10 studies found no real change in testosterone.', 'The 2 that saw a small rise were in men who started out low.', 'Half of the studies were low quality.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Research review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11990417/']
  },
  boron: {
    name: 'Boron', about: 'In some testosterone mixes', hint: '1 capsule', names: /boron/, find: 'testosterone',
    lead: 'A mineral sold for testosterone.', rest: 'It didn’t raise it in male bodybuilders.',
    steps: ['It didn’t add muscle in those studies either.', 'Up to 20 milligrams a day is likely safe for adults.', 'Large amounts can poison you.'],
    watch: 'more than 20 milligrams a day might cause fertility problems in men.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/894.html']
  },
  horny_goat: {
    name: 'Horny goat weed', about: 'Sold for sex drive', hint: '1 capsule', names: /horny goat( weed)?|epimedium/, find: 'testosterone libido',
    lead: 'An herb sold for sex drive.', rest: 'There is not enough research to say it helps.',
    steps: ['It might act like estrogen in your body.', 'It might slow blood clotting.', 'It might lower blood pressure.'],
    watch: 'some kinds have been linked to serious breathing problems. It might harm a baby during pregnancy. Ask your doctor first if you take blood thinners or blood pressure medicine.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/699.html']
  },
  biotin: {
    name: 'Biotin', about: 'Sold for hair, skin and nails', hint: '1 tablet', names: /biotin|hair,? skin (and|&|,)? ?nails/, find: 'hair skin nails',
    lead: 'A vitamin sold for hair and nails.', rest: 'Running low can thin your hair.',
    steps: ['There is not enough research to say it helps if you already get enough.', 'Eggs, milk and bananas have it too.', 'It is likely safe for most people.'],
    watch: 'tell your doctor you take it before a blood test, and ask first if you are on kidney dialysis.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/313.html']
  },
  acv: {
    name: 'Apple cider vinegar', about: 'Gummies, pills or liquid', hint: '1 tablet', names: /apple cider( vinegar)?|acv/, find: 'weight loss gut',
    lead: 'Fermented apple juice.', rest: 'There is not enough research to say what it helps.',
    steps: ['Amounts you would get in food are likely safe.', 'Large amounts for a long time may be unsafe.', 'They can leave you low in potassium.'],
    watch: 'ask your doctor first if you take insulin or digoxin, a heart medicine. Don’t put it on your skin, because it can burn.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/816.html']
  },
  coq10: {
    name: 'CoQ10', about: 'Sold for heart and energy', hint: '1 softgel', names: /co.?q.?10|coenzyme q.?10|ubiquinol/, find: 'heart energy statin',
    lead: 'Something your body already makes.', rest: 'It is not clear yet if pills help your heart.',
    steps: ['It doesn’t seem to ease muscle pain from cholesterol medicine (statins).', 'It probably doesn’t change blood pressure much.', 'It can cause trouble sleeping or an upset stomach.'],
    watch: 'it may not mix with warfarin, insulin and some cancer treatments. Ask your doctor first.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/coenzyme-q10']
  },
  elderberry: {
    name: 'Elderberry', about: 'Sold for colds and flu', hint: '1 tablet', names: /elderberry|sambucus/, find: 'immune colds',
    lead: 'A berry that may ease', rest: 'cold and flu symptoms.',
    steps: ['That comes from early research, so it is not certain.', 'There is not enough research to say it helps with anything else.', 'Little is known about using it while pregnant or breastfeeding.'],
    watch: 'raw or unripe berries, leaves and stems are poisonous. Ask your doctor first if you take medicine.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/elderberry']
  },
  echinacea: {
    name: 'Echinacea', about: 'Sold for colds', hint: '1 capsule', names: /echinacea/, find: 'immune colds',
    lead: 'May slightly lower your chance', rest: 'of catching a cold.',
    steps: ['It is not clear if it makes a cold shorter.', 'It is likely safe for most adults for a short time.', 'It can cause stomach pain and nausea.'],
    watch: 'some people have serious allergic reactions to it. Talk to a doctor before giving it to a child.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/echinacea']
  },
  garlic: {
    name: 'Garlic', about: 'Sold for heart health', hint: '1 capsule', names: /garlic/, find: 'heart cholesterol immune',
    lead: 'May lower cholesterol a little', rest: 'in people whose level is high.',
    steps: ['It may also lower high blood pressure a little.', 'There is very little research on garlic and the immune system.', 'It can cause bad breath, gas and an upset stomach.'],
    watch: 'it may make you bleed more easily. Tell your doctor if you take blood thinners or aspirin, or have surgery coming up.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/garlic']
  },
  ginger: {
    name: 'Ginger', about: 'For an upset stomach', hint: '1 capsule', names: /ginger/, find: 'nausea gut',
    lead: 'May help with nausea', rest: 'during pregnancy.',
    steps: ['Most studies found no help for motion sickness.', 'It may ease menstrual cramps.', 'It can cause heartburn, diarrhea and an upset stomach.'],
    watch: 'ask your doctor first if you are pregnant, breastfeeding or take medicine.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/ginger']
  },
  ginkgo: {
    name: 'Ginkgo', about: 'Sold for memory', hint: '1 tablet', names: /ginkgo( biloba)?/, find: 'focus memory brain',
    lead: 'A tree leaf sold for memory.', rest: 'No strong proof says it helps.',
    steps: ['Large studies found it did not prevent dementia.', 'It is likely safe for most adults.', 'It can cause headaches, dizziness and an upset stomach.'],
    watch: 'it may raise the risk of bleeding if you take a blood thinner. Never eat fresh ginkgo seeds, because they are poisonous.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/ginkgo']
  },
  ginseng: {
    name: 'Ginseng', about: 'Asian (Panax) ginseng', hint: '1 capsule', names: /(asian |panax |korean |red )*ginseng/, find: 'energy focus testosterone',
    lead: 'May help a little with tiredness.', rest: 'Not all studies agree.',
    steps: ['Taking it for up to 6 months appears to be safe for most people.', 'Trouble sleeping is the most common side effect.', 'It might lower your blood sugar.'],
    watch: 'some experts say to avoid it while pregnant or breastfeeding. Ask your doctor first if you have diabetes or an autoimmune problem, or take a blood thinner.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/asian-ginseng']
  },
  rhodiola: {
    name: 'Rhodiola', about: 'Sold for energy and stress', hint: '1 capsule', names: /rhodiola/, find: 'energy stress',
    lead: 'A root sold for energy and stress.', rest: 'There is not enough research to say it helps.',
    steps: ['It is possibly safe for up to 12 weeks.', 'It can cause dizziness, headaches and trouble sleeping.', 'Little is known about using it while pregnant or breastfeeding.'],
    watch: 'it can affect losartan, a blood pressure medicine. Ask your doctor first if you take any medicine.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/rhodiola']
  },
  theanine: {
    name: 'L-theanine', about: 'Found in tea', hint: '1 capsule', names: /theanine/, find: 'focus sleep stress calm',
    lead: 'May help you stay focused.', rest: 'It is found in tea.',
    steps: ['It is not clear if mixing it with caffeine works better.', 'Up to 900 milligrams a day has been used safely for 8 weeks.', 'It might cause a headache or make you sleepy.'],
    watch: 'it might lower your blood pressure. Ask your doctor first if you take blood pressure medicine, or are pregnant or breastfeeding.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/1053.html']
  },
  valerian: {
    name: 'Valerian', about: 'Sold for sleep', hint: '1 capsule', names: /valerian/, find: 'sleep',
    lead: 'A root sold for sleep.', rest: 'Studies don’t agree on whether it helps.',
    steps: ['Sleep doctors advise against it for long-term trouble sleeping.', 'It seems safe for most adults for up to 6 weeks.', 'It can cause headaches, an upset stomach and vivid dreams.'],
    watch: 'stopping suddenly after long use can cause anxiety and trouble sleeping. Ask your doctor first if you take anything that makes you sleepy.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/valerian']
  },
  five_htp: {
    name: '5-HTP', about: 'Sold for mood and sleep', hint: '1 capsule', names: /5.?htp/, find: 'sleep mood',
    lead: 'Your body turns it into serotonin,', rest: 'which affects mood and sleep.',
    steps: ['It might ease depression in some people.', 'There is less proof that it helps with sleep or anxiety.', 'It can cause heartburn, nausea, diarrhea and sleepiness.'],
    watch: 'it can be dangerous with medicines for depression. Ask your doctor before you start.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/794.html']
  },
  st_johns: {
    name: 'St. John’s wort', about: 'Sold for mood', hint: '1 capsule', names: /st\.? john.?s? ?wort/, find: 'mood',
    lead: 'May help with mild depression.', rest: 'It also changes how many medicines work.',
    steps: ['It is not clear if it helps with serious depression, or past 12 weeks.', 'It can make your skin react badly to the sun.', 'It can cause diarrhea, dizziness and trouble sleeping.'],
    watch: 'it can make important medicines weaker, including birth control pills. Ask your doctor or pharmacist before you start.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/st-johns-wort']
  },
  cbd: {
    name: 'CBD', about: 'From the hemp plant', hint: '1 softgel', names: /cbd|cannabidiol/, find: 'sleep pain calm',
    lead: 'A chemical from the hemp plant.', rest: 'There is not enough research to say it helps with most things.',
    steps: ['One prescription kind is approved for some types of seizures.', 'It can cause a dry mouth, low blood pressure and sleepiness.', 'Up to 200 milligrams a day has been used safely for up to 13 weeks.'],
    watch: 'high doses have shown signs of hurting the liver. It can change how other medicines work, so ask your doctor first.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/1439.html']
  },
  nac: {
    name: 'NAC', about: 'N-acetyl cysteine', hint: '1 capsule', names: /nac|n.?acetyl.?(l.?)?cysteine/, find: 'liver recovery',
    lead: 'Doctors use it as a medicine', rest: 'for Tylenol poisoning.',
    steps: ['Store-bought pills are not the same as treatment from a doctor.', 'It can cause a dry mouth, nausea, vomiting and diarrhea.', 'It has a bad smell that some people can’t stand.'],
    watch: 'it does not mix with nitroglycerin, a heart medicine. If you ever take too much Tylenol, get emergency help right away.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/1018.html']
  },
  milk_thistle: {
    name: 'Milk thistle', about: 'Sold for the liver', hint: '1 capsule', names: /milk thistle|silymarin/, find: 'liver',
    lead: 'An herb sold for the liver.', rest: 'Studies don’t agree on whether it helps.',
    steps: ['It may help control blood sugar in people with type 2 diabetes.', 'Some products had a different amount than the label said, or had mold or pesticides.', 'It can cause bloating, gas and nausea.'],
    watch: 'it can cause an allergic reaction if you are allergic to ragweed or daisies. Ask your doctor first if you take medicine.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/milk-thistle']
  },
  saw_palmetto: {
    name: 'Saw palmetto', about: 'Sold for the prostate', hint: '1 softgel', names: /saw palmetto/, find: 'prostate hair testosterone',
    lead: 'Sold for prostate problems.', rest: 'Alone, it gives little or no help.',
    steps: ['A review of 27 studies looked at men with an enlarged prostate.', 'It has been used safely in studies for up to 3 years.', 'It can cause an upset stomach, dizziness and headaches.'],
    watch: 'trouble peeing has many causes, so let a doctor check it. It may be unsafe while pregnant or breastfeeding.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/saw-palmetto']
  },
  garcinia: {
    name: 'Garcinia cambogia', about: 'Sold for weight loss', hint: '1 capsule', names: /garcinia( cambogia)?/, find: 'weight loss fat burner',
    lead: 'A fruit sold for weight loss.', rest: 'It is not clear that it helps.',
    steps: ['Some studies saw a small effect and others saw none.', 'It can cause headaches, nausea and diarrhea.', 'It can clash with some medicines for the liver or for depression.'],
    watch: 'it has been linked to liver damage, sometimes severe. Ask your doctor before you start.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/garcinia-cambogia']
  },
  cranberry: {
    name: 'Cranberry', about: 'Sold for the bladder', hint: '1 capsule', names: /cranberry/, find: 'bladder',
    lead: 'May help prevent bladder infections', rest: 'that keep coming back in some women.',
    steps: ['It does not work as a treatment once you have one.', 'Studies don’t all agree.', 'Very large amounts can upset your stomach.'],
    watch: 'see a doctor if you think you have an infection. Ask first if you take warfarin, a blood thinner.',
    source: [NCCIH, 'https://www.nccih.nih.gov/health/cranberry']
  },
  black_seed: {
    name: 'Black seed oil', about: 'Also called Nigella sativa', hint: '1 softgel', names: /black (seed|cumin)( oil)?|nigella( sativa)?/, find: 'immune',
    lead: 'An oil that may help with hay fever', rest: 'and with blood sugar in people with diabetes.',
    steps: ['Larger amounts are possibly safe for up to 3 months.', 'It can cause a rash, vomiting or constipation.', 'It might make you bleed more easily.'],
    watch: 'amounts larger than in food are likely unsafe while pregnant. Ask your doctor first if you take blood thinners or blood pressure medicine.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/901.html']
  },
  spirulina: {
    name: 'Spirulina', about: 'Blue-green algae', hint: '1 scoop', food: 'maybe', names: /spirulina|chlorella spirulina|blue.?green algae/, find: 'greens protein',
    lead: 'Algae with protein and iron.', rest: 'It has no more protein than meat or milk.',
    steps: ['It may lower high blood pressure in some people.', 'Clean products are possibly safe for a few months.', 'It can cause nausea, diarrhea, headaches and dizziness.'],
    watch: 'dirty batches can badly hurt your liver, so look for one tested for toxins called microcystins.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/923.html']
  },
  greens: {
    name: 'Greens powder', about: 'Dried vegetables and fruit', hint: '1 scoop', food: 'maybe', names: /greens?( powder)?|super ?greens|ag1|athletic greens/, find: 'vegetables',
    lead: 'Dried vegetables and fruit in a scoop.', rest: 'There is not much research yet.',
    steps: ['One 6-month study of a fruit and vegetable powder found it safe, and vitamin C went up.', 'The researchers said that needs more proof.', 'Mixes differ a lot, so your label knows best.'],
    watch: 'leafy greens have vitamin K, which matters if you take a blood thinner like warfarin. Ask your doctor first.',
    source: ['6-month study', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13567050/'], also: ['MedlinePlus on vitamin K', 'https://medlineplus.gov/vitamink.html']
  },
  lions_mane: {
    name: 'Lion’s mane', about: 'A mushroom sold for focus', hint: '1 capsule', names: /lion.?s mane|hericium/, find: 'focus memory brain mushroom',
    lead: 'A mushroom that may help with focus.', rest: 'The studies so far are small.',
    steps: ['In one, 41 young adults did one quick test faster after a dose. Other tests did not improve.', 'In another, adults 40 to 75 did a bit better after 8 weeks.', 'Researchers say bigger studies are needed.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Study in young adults', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10675414/'], also: ['Study in adults 40 to 75', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13876495/']
  },
  cordyceps: {
    name: 'Cordyceps', about: 'A mushroom sold for stamina', hint: '1 capsule', names: /cordyceps/, find: 'energy endurance mushroom',
    lead: 'A mushroom sold for stamina.', rest: 'Studies don’t agree on whether it helps.',
    steps: ['Five weeks of it did not help trained cyclists.', 'A small study of adults 50 to 75 saw some improvement after 12 weeks.', 'There are only a few small studies.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Study in cyclists', 'https://pubmed.ncbi.nlm.nih.gov/15118196/'], also: ['Study in older adults', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3110835/']
  },
  sea_moss: {
    name: 'Sea moss', about: 'A seaweed gel or pill', hint: '1 capsule', names: /sea ?moss|irish moss|kelp|iodine/, find: 'thyroid iodine',
    lead: 'A seaweed, so it can have iodine.', rest: 'Your thyroid needs some iodine to work.',
    steps: ['Too much seaweed can upset your thyroid, making it run too slow or too fast.', 'Most people handle some extra iodine just fine.', 'The amount can differ, so check the label.'],
    watch: 'ask your doctor first if you have a thyroid problem, take thyroid medicine, or are pregnant.',
    source: ['Research review on iodine', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5661998/'], also: [MEDLINE, 'https://medlineplus.gov/definitions/mineralsdefinitions.html']
  },
  nmn: {
    name: 'NMN', about: 'Sold for healthy aging', hint: '1 capsule', names: /nmn|nad\+?|nicotinamide mononucleotide/, find: 'energy aging',
    lead: 'Sold for healthy aging.', rest: 'The research is new and mixed.',
    steps: ['Eight studies together found no change in blood sugar or cholesterol.', 'Another review found older adults walked a little faster with it.', 'Most studies lasted 12 weeks or less.'],
    watch: 'long-term safety is not known. Ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Review on blood sugar', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11557618/'], also: ['Review on muscle', 'https://pubmed.ncbi.nlm.nih.gov/39185644/']
  },
  quercetin: {
    name: 'Quercetin', about: 'Found in onions and apples', hint: '1 capsule', names: /quercetin/, find: 'immune endurance',
    lead: 'Found in onions, apples and berries.', rest: 'Taking it before exercise doesn’t seem to help.',
    steps: ['Studies found no less tiredness and no better workouts.', 'Up to 1 gram a day has been used safely for 12 weeks.', 'Longer use has not been studied enough.'],
    watch: 'it might make kidney problems worse. Ask your doctor first if you take antibiotics or other medicine.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/294.html']
  },
  hyaluronic: {
    name: 'Hyaluronic acid', about: 'Sold for skin', hint: '1 capsule', names: /hyaluronic( acid)?/, find: 'skin joints',
    lead: 'May help dry skin', rest: 'and make wrinkles a little less deep.',
    steps: ['That comes from 7 small studies.', 'It did not make skin clearly firmer.', 'Your skin has it naturally.'],
    watch: 'ask your doctor first if you have a health problem, take medicine, or are pregnant or breastfeeding.',
    source: ['Research review', 'https://pubmed.ncbi.nlm.nih.gov/40911749/']
  },
  folic_acid: {
    name: 'Folic acid', about: 'Also called folate or B9', hint: '1 tablet', names: /fol(ic acid|ate)|b9/, find: 'pregnancy prenatal',
    lead: 'Helps your body make new cells.', rest: 'It lowers the risk of some birth defects.',
    steps: ['It matters most before and early in pregnancy.', 'Many breads, cereals and pastas have it added.', 'Up to 1 milligram a day is likely safe for most people.'],
    watch: 'too much can hide low vitamin B12. If you are pregnant or trying to be, ask your doctor how much you need.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/1017.html'], also: [NIH, 'https://ods.od.nih.gov/factsheets/Folate-Consumer/']
  },
  b_complex: {
    name: 'B complex', about: 'Many B vitamins in one', hint: '1 tablet', names: /b.?complex|b vitamins|vitamin b6|b6/, find: 'energy',
    lead: 'B vitamins help your body get energy', rest: 'from the food you eat.',
    steps: ['Fish, meat, eggs, dairy, beans and leafy greens have them too.', 'Low B12 or B6 can cause anemia.', 'The daily limit for B6 is 100 milligrams for adults.'],
    watch: 'high amounts of B6 for a year or more can badly hurt your nerves. Check the label, and count your other pills too.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/VitaminB6-Consumer/'], also: [MEDLINE, 'https://medlineplus.gov/bvitamins.html']
  },
  potassium: {
    name: 'Potassium', about: 'For muscles and your heartbeat', hint: '1 tablet', names: /potassium/, find: 'electrolytes cramps',
    lead: 'Helps your muscles work', rest: 'and keeps your heartbeat steady.',
    steps: ['Many people get all they need from food and drinks.', 'Leafy greens, potatoes, carrots and oranges are good sources.', 'It helps balance out some of the harm from too much salt.'],
    watch: 'too much can build up if you have kidney disease or take some blood pressure medicines. Ask your doctor before you start.',
    source: [MEDLINE, 'https://medlineplus.gov/potassium.html']
  },
  selenium: {
    name: 'Selenium', about: 'For your thyroid', hint: '1 tablet', names: /selenium/, find: 'thyroid immune',
    lead: 'Helps your thyroid work', rest: 'and protects your cells.',
    steps: ['Many foods have it, and Brazil nuts have a lot.', 'About 6 Brazil nuts in a day can pass the daily limit of 400 micrograms for adults.', 'Most multivitamins have it too, so it adds up.'],
    watch: 'too much over time can make your hair fall out and your nails break.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/Selenium-Consumer/'], also: [MEDLINE, 'https://medlineplus.gov/definitions/mineralsdefinitions.html']
  },
  vitamin_a: {
    name: 'Vitamin A', about: 'For your eyes', hint: '1 softgel', names: /vitamin a|retinol/, find: 'eyes skin immune',
    lead: 'Helps your eyes', rest: 'and your immune system.',
    steps: ['Colorful fruits and vegetables, liver and whole milk have it.', 'Adults should stay at or under 3,000 micrograms a day of the ready-made kind (retinol).', 'Your body stores it, so extra can build up.'],
    watch: 'too much of the ready-made kind can cause birth defects. Ask your doctor first if you are pregnant or could be.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/VitaminA-Consumer/'], also: [MEDLINE, 'https://medlineplus.gov/vitamina.html']
  },
  vitamin_e: {
    name: 'Vitamin E', about: 'For your immune system', hint: '1 softgel', names: /vitamin e/, find: 'skin immune',
    lead: 'Helps your immune system.', rest: 'Most people get enough from food.',
    steps: ['Nuts, seeds, vegetable oils and leafy greens have it.', 'It is added to many cereals too.', 'People with some liver or gut diseases may need extra.'],
    watch: 'it can be harmful with blood thinners and some other medicines. Ask your doctor first if you take any.',
    source: [MEDLINE, 'https://medlineplus.gov/vitamine.html']
  },
  vitamin_k: {
    name: 'Vitamin K', about: 'Often sold as K2', hint: '1 softgel', names: /vitamin k[12]?|k2|mk.?7/, find: 'bones',
    lead: 'Helps your blood clot', rest: 'and your bones stay healthy.',
    steps: ['Green vegetables and dark berries have it.', 'Germs in your gut make a little too.', 'It is often sold together with vitamin D.'],
    watch: 'it can change how blood thinners like warfarin work. Ask your doctor first if you take one.',
    source: [MEDLINE, 'https://medlineplus.gov/vitamink.html']
  },
  lutein: {
    name: 'Lutein', about: 'For your eyes', hint: '1 softgel', names: /lutein/, find: 'eyes',
    lead: 'Found in your eyes.', rest: 'It may ease some symptoms of an eye disease of older age.',
    steps: ['It doesn’t seem to stop that disease from getting worse.', 'Up to 20 milligrams a day, food included, appears to be safe.', 'People who eat more of it tend to get fewer cataracts.'],
    watch: 'changes in how you see need an eye doctor, not a pill.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/754.html']
  },
  alpha_lipoic: {
    name: 'Alpha-lipoic acid', about: 'Sold for blood sugar and nerves', hint: '1 capsule', names: /alpha.?lipoic( acid)?|ala/, find: 'weight loss',
    lead: 'May ease nerve pain', rest: 'in people with diabetes.',
    steps: ['It might lower weight slightly in adults who are overweight.', 'Red meat, spinach, broccoli and potatoes have some.', 'It can cause headaches, heartburn and nausea.'],
    watch: 'ask your doctor first if you take medicine for cancer, or are breastfeeding.',
    source: [MEDLINE, 'https://medlineplus.gov/druginfo/natural/767.html']
  },
  zinc: {
    name: 'Zinc', about: 'For healing and fighting germs', hint: '1 tablet', names: /zinc/, find: 'testosterone immune colds zma',
    lead: 'Helps your body fight germs', rest: 'and heal wounds.',
    steps: ['Too little zinc can lower testosterone in men. How much a pill does depends on how low you start.', 'The daily limit for adults is 40 milligrams, counting food.', 'Most multivitamins have it too, so it adds up.'],
    watch: 'too much can cause nausea, cramps and diarrhea, and over time can leave you low in copper. It can also get in the way of some antibiotics.',
    source: [NIH, 'https://ods.od.nih.gov/factsheets/Zinc-Consumer/'], also: ['Zinc and testosterone review', 'https://pubmed.ncbi.nlm.nih.gov/36577241/']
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
