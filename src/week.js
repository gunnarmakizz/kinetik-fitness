import { EX_MAP } from './data.js';

// "My week": the workouts Kinetik sets up from a goal, the days a week and the place someone trains.
// m: main lift    a: lift that supports it    c: calves, belly and other small moves
const WORKOUTS = {
  gym: {
    full: ['Full Body', 'm:squat m:bench a:row a:lat_raise c:plank', 'm:rdl m:ohp a:lat_pull a:leg_press c:cable_crunch', 'm:hack_squat m:incline_db a:cable_row a:leg_curl c:calf_raise'],
    upper: ['Upper Body', 'm:bench m:row a:db_ohp a:lat_pull a:curl', 'm:incline_bench m:cable_row a:lat_raise a:face_pull a:tricep_push'],
    lower: ['Lower Body', 'm:squat m:rdl a:leg_press a:leg_curl c:calf_raise', 'm:deadlift m:split_squat a:leg_extension a:hip_thrust c:plank'],
    push: ['Chest, Shoulders & Triceps', 'm:bench m:ohp a:incline_db a:lat_raise a:tricep_push', 'm:incline_bench m:db_ohp a:machine_press a:cable_lat_raise a:rope_pushdown'],
    pull: ['Back & Biceps', 'm:row m:lat_pull a:face_pull a:curl c:back_extension', 'm:cable_row m:close_pulldown a:db_row a:rear_delt a:hammer_curl'],
    legs: ['Legs & Core', 'm:squat m:rdl a:leg_press c:calf_raise c:plank', 'm:hack_squat m:hip_thrust a:leg_curl a:leg_extension c:seated_calf']
  },
  bw: {
    full: ['Full Body', 'm:bw_squat m:pushup a:glute_bridge a:superman c:plank', 'm:reverse_lunge m:pike_pushup a:single_bridge a:bird_dog c:side_plank', 'm:split_squat m:incline_pushup a:sliding_curl c:shoulder_tap c:dead_bug'],
    upper: ['Upper Body', 'm:pushup m:pike_pushup a:superman a:diamond_pushup c:shoulder_tap', 'm:decline_pushup a:bench_dip a:superman c:shoulder_tap c:side_plank'],
    lower: ['Lower Body', 'm:bw_squat m:glute_bridge a:reverse_lunge c:single_calf c:wall_sit', 'm:split_squat a:sliding_curl a:lateral_lunge c:side_leg_raise c:single_calf'],
    core: ['Core', 'c:plank c:dead_bug c:bicycle_crunch c:leg_raise c:bird_dog', 'c:side_plank c:reverse_crunch c:russian_twist c:flutter_kick c:hollow_hold']
  }
};
const SPLITS = {
  gym: { 2: 'full full', 3: 'full full full', 4: 'upper lower upper lower', 5: 'upper lower push pull legs', 6: 'push pull legs push pull legs' },
  bw: { 2: 'full full', 3: 'full full full', 4: 'upper lower upper lower', 5: 'upper lower core upper lower', 6: 'upper lower core upper lower core' }
};
// Sets and reps for each goal. hold: seconds. last: a move that raises the heart rate at the end.
const GOALS = {
  muscle: { m: [4, 8], a: [3, 10], c: [3, 15], body: [3, 12], hold: 30 },
  lose: { m: [3, 12], a: [3, 12], c: [3, 15], body: [3, 12], hold: 30, last: 30 },
  strength: { m: [4, 5], a: [3, 8], c: [3, 12], body: [4, 8], hold: 40 },
  endurance: { m: [3, 15], a: [2, 15], c: [2, 20], body: [3, 20], hold: 45, last: 40 }
};
const LAST_MOVES = ['mountain_climber', 'jumping_jack', 'high_knees'];
// Lighter lifts for high reps, and harder ones when few reps are the point and there is no weight to add
const SWAPS = {
  gym: { lose: { squat: 'goblet', deadlift: 'db_rdl' }, endurance: { squat: 'goblet', deadlift: 'db_rdl' } },
  bw: { strength: { pushup: 'decline_pushup', bw_squat: 'split_squat', glute_bridge: 'single_bridge' } }
};

export const WEEK_DAYS = [2, 3, 4, 5, 6];
export const weekDays = (n) => Math.min(6, Math.max(2, Math.round(Number(n)) || 4));

// Two goals can be mixed. The heavier one sets the main lifts, and the other one shapes the rest.
// Building muscle while losing fat: https://pubmed.ncbi.nlm.nih.gov/43007655/
// Lifting and cardio work together: https://pubmed.ncbi.nlm.nih.gov/34757594/
const HEAVIEST_FIRST = ['strength', 'muscle', 'lose', 'endurance'];
export const sortGoals = (goals) => HEAVIEST_FIRST.filter((g) => goals.includes(g));
const MAIN_IS_FOR = { strength: ' to get stronger', muscle: ' to build muscle', lose: ' first' };
export function aboutMix(a, b, place) {
  const [first, second] = sortGoals([a, b]);
  const role = place === 'bw' ? 'body' : null;
  const more = GOALS[second][role || 'a'][1] > GOALS[first][role || 'm'][1];
  const last = GOALS[second].last;
  return `Main ${role ? 'moves' : 'lifts'}${MAIN_IS_FOR[first]}${more ? `${last ? ',' : ', and'} higher reps on the rest` : ''}${last ? `${more ? ',' : ''} and a move at the end to get your heart going` : ''}.`;
}

export function makeWeek(goal, days, place, also) {
  const equip = place === 'bw' ? 'bw' : 'gym';
  const [first = 'muscle', second = first] = sortGoals([goal, also]);
  const plan = GOALS[second];
  const kinds = SPLITS[equip][weekDays(days)].split(' ');
  return kinds.map((kind, i) => {
    const [title, ...versions] = WORKOUTS[equip][kind];
    const nth = kinds.slice(0, i).filter((k) => k === kind).length;
    const items = versions[nth].split(' ').map((part) => {
      const [role, planned] = part.split(':');
      const from = role === 'm' ? first : second;
      const id = SWAPS[equip][from]?.[planned] || planned;
      const ex = EX_MAP[id];
      const [sets, reps] = ex.equip === 'bw' && role !== 'c' ? GOALS[from].body : GOALS[from][role];
      return { id, sets, reps: ex.name.includes('(seconds)') ? plan.hold : reps };
    });
    if (plan.last) items.push({ id: LAST_MOVES[i % LAST_MOVES.length], sets: 2, reps: plan.last });
    return { id: `week-${i}`, week: i, name: kinds.filter((k) => k === kind).length > 1 ? `${title} ${nth + 1}` : title, equip, items };
  });
}
