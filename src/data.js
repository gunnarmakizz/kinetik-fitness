export const EXERCISES = [
  { id: 'bench', name: 'Barbell Bench Press', muscle: 'Chest', pattern: 'Push', equip: 'gym', barbell: true, inc: 5, rest: 150 },
  { id: 'incline_db', name: 'Incline Dumbbell Press', muscle: 'Chest', pattern: 'Push', equip: 'db', barbell: false, inc: 5, rest: 90 },
  { id: 'pushup', name: 'Weighted / Tempo Push-Up', muscle: 'Chest', pattern: 'Push', equip: 'bw', barbell: false, inc: 0, rest: 60 },
  { id: 'ohp', name: 'Overhead Press', muscle: 'Shoulders', pattern: 'Push', equip: 'gym', barbell: true, inc: 2.5, rest: 120 },
  { id: 'db_ohp', name: 'Seated Dumbbell Shoulder Press', muscle: 'Shoulders', pattern: 'Push', equip: 'db', barbell: false, inc: 2.5, rest: 90 },
  { id: 'pike_pushup', name: 'Pike Push-Up', muscle: 'Shoulders', pattern: 'Push', equip: 'bw', barbell: false, inc: 0, rest: 75 },
  { id: 'lat_raise', name: 'Lateral Raise', muscle: 'Shoulders', pattern: 'Push', equip: 'db', barbell: false, inc: 2.5, rest: 60 },
  { id: 'row', name: 'Barbell Bent-Over Row', muscle: 'Back', pattern: 'Pull', equip: 'gym', barbell: true, inc: 5, rest: 120 },
  { id: 'db_row', name: 'One-Arm Dumbbell Row', muscle: 'Back', pattern: 'Pull', equip: 'db', barbell: false, inc: 5, rest: 90 },
  { id: 'pullup', name: 'Pull-Up / Assisted Pull-Up', muscle: 'Back', pattern: 'Pull', equip: 'bw', barbell: false, inc: 2.5, rest: 120 },
  { id: 'lat_pull', name: 'Lat Pulldown', muscle: 'Back', pattern: 'Pull', equip: 'gym', barbell: false, inc: 5, rest: 90 },
  { id: 'squat', name: 'Back Squat', muscle: 'Quads', pattern: 'Squat', equip: 'gym', barbell: true, inc: 5, rest: 180 },
  { id: 'goblet', name: 'Goblet Squat', muscle: 'Quads', pattern: 'Squat', equip: 'db', barbell: false, inc: 5, rest: 90 },
  { id: 'split_squat', name: 'Bulgarian Split Squat', muscle: 'Quads', pattern: 'Squat', equip: 'bw', barbell: false, inc: 5, rest: 90 },
  { id: 'deadlift', name: 'Conventional Deadlift', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'gym', barbell: true, inc: 5, rest: 180 },
  { id: 'rdl', name: 'Romanian Deadlift', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'gym', barbell: true, inc: 5, rest: 150 },
  { id: 'db_rdl', name: 'Dumbbell Romanian Deadlift', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'db', barbell: false, inc: 5, rest: 90 },
  { id: 'hip_thrust', name: 'Barbell Hip Thrust', muscle: 'Glutes', pattern: 'Hinge', equip: 'gym', barbell: true, inc: 5, rest: 120 },
  { id: 'curl', name: 'Dumbbell Bicep Curl', muscle: 'Arms', pattern: 'Pull', equip: 'db', barbell: false, inc: 2.5, rest: 60 },
  { id: 'tricep_push', name: 'Cable Tricep Pushdown', muscle: 'Arms', pattern: 'Push', equip: 'gym', barbell: false, inc: 2.5, rest: 60 },
  { id: 'calf_raise', name: 'Standing Calf Raise', muscle: 'Calves', pattern: 'Squat', equip: 'bw', barbell: false, inc: 5, rest: 60 },
  { id: 'plank', name: 'Weighted Plank (seconds)', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 60 },
  { id: 'hanging_leg', name: 'Hanging Knee Raise', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 60 }
];

// Plus Ultra finisher. Kept out of EXERCISES so it stays out of the exercise pickers.
export const BONUS_REPS = { id: 'bonus_reps', name: '100 Bonus Reps', muscle: 'Full body', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 0 };
export const EX_MAP = Object.fromEntries([...EXERCISES, BONUS_REPS].map((e) => [e.id, e]));
export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes', 'Arms', 'Core'];
export const PATTERNS = ['Push', 'Pull', 'Squat', 'Hinge', 'Core'];

export const PLAN_GOALS = [
  { id: 'muscle', name: 'Build muscle', about: 'Moderate weight, enough sets to grow.' },
  { id: 'lose', name: 'Lose weight', about: 'Full body, higher reps. Pair it with your calorie goal in Food.' },
  { id: 'strength', name: 'Get stronger', about: 'Heavy main lifts, fewer reps.' },
  { id: 'endurance', name: 'Endurance', about: 'Strength work that supports running.' }
];

export const BUILT_IN_ROUTINES = [
  {
    id: 'ppl_push',
    name: 'Chest, Shoulders & Triceps',
    goal: 'muscle',
    equip: 'gym',
    estMin: 50,
    items: [
      { id: 'bench', sets: 4, reps: 6 },
      { id: 'ohp', sets: 3, reps: 8 },
      { id: 'incline_db', sets: 3, reps: 10 },
      { id: 'lat_raise', sets: 3, reps: 15 },
      { id: 'tricep_push', sets: 3, reps: 12 }
    ]
  },
  {
    id: 'ppl_pull',
    name: 'Back & Biceps',
    goal: 'muscle',
    equip: 'gym',
    estMin: 50,
    items: [
      { id: 'row', sets: 4, reps: 8 },
      { id: 'pullup', sets: 3, reps: 8 },
      { id: 'lat_pull', sets: 3, reps: 10 },
      { id: 'db_row', sets: 3, reps: 10 },
      { id: 'curl', sets: 3, reps: 12 }
    ]
  },
  {
    id: 'ppl_legs',
    name: 'Legs, Glutes & Core',
    goal: 'muscle',
    equip: 'gym',
    estMin: 55,
    items: [
      { id: 'squat', sets: 4, reps: 5 },
      { id: 'rdl', sets: 3, reps: 8 },
      { id: 'hip_thrust', sets: 3, reps: 10 },
      { id: 'split_squat', sets: 2, reps: 10 },
      { id: 'hanging_leg', sets: 3, reps: 12 }
    ]
  },
  {
    id: '531_bbb',
    name: 'Squat & Bench Strength Day',
    goal: 'strength',
    equip: 'gym',
    estMin: 55,
    items: [
      { id: 'squat', sets: 3, reps: 5 },
      { id: 'bench', sets: 5, reps: 10 },
      { id: 'row', sets: 3, reps: 10 },
      { id: 'hanging_leg', sets: 3, reps: 12 }
    ]
  },
  {
    id: 'gzclp_a',
    name: 'Squat Strength Day',
    goal: 'strength',
    equip: 'gym',
    estMin: 50,
    items: [
      { id: 'squat', sets: 5, reps: 3 },
      { id: 'bench', sets: 3, reps: 10 },
      { id: 'lat_pull', sets: 3, reps: 15 },
      { id: 'plank', sets: 2, reps: 45 }
    ]
  },
  {
    id: 'gzclp_b',
    name: 'Overhead Press Strength Day',
    goal: 'strength',
    equip: 'gym',
    estMin: 50,
    items: [
      { id: 'ohp', sets: 5, reps: 3 },
      { id: 'deadlift', sets: 3, reps: 10 },
      { id: 'db_row', sets: 3, reps: 15 },
      { id: 'calf_raise', sets: 2, reps: 15 }
    ]
  },
  {
    id: 'marathon_strength',
    name: 'Runner Strength',
    goal: 'endurance',
    equip: 'gym',
    estMin: 40,
    items: [
      { id: 'split_squat', sets: 3, reps: 10 },
      { id: 'rdl', sets: 3, reps: 8 },
      { id: 'hip_thrust', sets: 3, reps: 10 },
      { id: 'calf_raise', sets: 3, reps: 15 },
      { id: 'plank', sets: 3, reps: 60 }
    ]
  },
  {
    id: 'db_full',
    name: 'Dumbbell Full Body',
    goal: 'muscle',
    equip: 'db',
    estMin: 40,
    items: [
      { id: 'goblet', sets: 3, reps: 10 },
      { id: 'incline_db', sets: 3, reps: 10 },
      { id: 'db_row', sets: 3, reps: 10 },
      { id: 'db_rdl', sets: 3, reps: 10 },
      { id: 'db_ohp', sets: 2, reps: 10 },
      { id: 'curl', sets: 2, reps: 12 }
    ]
  },
  {
    id: 'bw_flow',
    name: 'Bodyweight Express',
    goal: 'lose',
    equip: 'bw',
    estMin: 30,
    items: [
      { id: 'split_squat', sets: 3, reps: 10 },
      { id: 'pushup', sets: 3, reps: 12 },
      { id: 'pullup', sets: 3, reps: 8 },
      { id: 'pike_pushup', sets: 2, reps: 10 },
      { id: 'plank', sets: 3, reps: 45 }
    ]
  },
  {
    id: 'lean_gym',
    name: 'Lean Full Body',
    goal: 'lose',
    equip: 'gym',
    estMin: 40,
    items: [
      { id: 'squat', sets: 3, reps: 12 },
      { id: 'bench', sets: 3, reps: 12 },
      { id: 'lat_pull', sets: 3, reps: 12 },
      { id: 'rdl', sets: 3, reps: 12 },
      { id: 'plank', sets: 3, reps: 40 }
    ]
  },
  {
    id: 'lean_db',
    name: 'Lean Full Body',
    goal: 'lose',
    equip: 'db',
    estMin: 35,
    items: [
      { id: 'goblet', sets: 3, reps: 15 },
      { id: 'db_row', sets: 3, reps: 12 },
      { id: 'db_ohp', sets: 3, reps: 12 },
      { id: 'db_rdl', sets: 3, reps: 15 },
      { id: 'pushup', sets: 3, reps: 12 }
    ]
  }
];
