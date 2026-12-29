export const EXERCISES = [
  { id: 'bench', name: 'Barbell Bench Press', muscle: 'Chest', pattern: 'Push', equip: 'gym', barbell: true, inc: 5, rest: 150 },
  { id: 'incline_db', name: 'Incline Dumbbell Press', muscle: 'Chest', pattern: 'Push', equip: 'db', barbell: false, inc: 5, rest: 90 },
  { id: 'pushup', name: 'Weighted / Tempo Push-Up', muscle: 'Chest', pattern: 'Push', equip: 'bw', barbell: false, inc: 0, rest: 60, also: 'pushup' },
  { id: 'ohp', name: 'Overhead Press', muscle: 'Shoulders', pattern: 'Push', equip: 'gym', barbell: true, inc: 2.5, rest: 120, also: 'ohp military barbell shoulder' },
  { id: 'db_ohp', name: 'Seated Dumbbell Shoulder Press', muscle: 'Shoulders', pattern: 'Push', equip: 'db', barbell: false, inc: 2.5, rest: 90 },
  { id: 'pike_pushup', name: 'Pike Push-Up', muscle: 'Shoulders', pattern: 'Push', equip: 'bw', barbell: false, inc: 0, rest: 75, also: 'pushup' },
  { id: 'lat_raise', name: 'Lateral Raise', muscle: 'Shoulders', pattern: 'Push', equip: 'db', barbell: false, inc: 2.5, rest: 60 },
  { id: 'row', name: 'Barbell Bent-Over Row', muscle: 'Back', pattern: 'Pull', equip: 'gym', barbell: true, inc: 5, rest: 120, also: 'barbell' },
  { id: 'db_row', name: 'One-Arm Dumbbell Row', muscle: 'Back', pattern: 'Pull', equip: 'db', barbell: false, inc: 5, rest: 90 },
  { id: 'pullup', name: 'Pull-Up / Assisted Pull-Up', muscle: 'Back', pattern: 'Pull', equip: 'bw', barbell: false, inc: 2.5, rest: 120, also: 'pullup' },
  { id: 'lat_pull', name: 'Lat Pulldown', muscle: 'Back', pattern: 'Pull', equip: 'gym', barbell: false, inc: 5, rest: 90 },
  { id: 'squat', name: 'Back Squat', muscle: 'Quads', pattern: 'Squat', equip: 'gym', barbell: true, inc: 5, rest: 180, also: 'barbell' },
  { id: 'goblet', name: 'Goblet Squat', muscle: 'Quads', pattern: 'Squat', equip: 'db', barbell: false, inc: 5, rest: 90 },
  { id: 'split_squat', name: 'Bulgarian Split Squat', muscle: 'Quads', pattern: 'Squat', equip: 'bw', barbell: false, inc: 5, rest: 90, also: 'lunge' },
  { id: 'deadlift', name: 'Conventional Deadlift', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'gym', barbell: true, inc: 5, rest: 180, also: 'barbell' },
  { id: 'rdl', name: 'Romanian Deadlift', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'gym', barbell: true, inc: 5, rest: 150, also: 'rdl barbell' },
  { id: 'db_rdl', name: 'Dumbbell Romanian Deadlift', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'db', barbell: false, inc: 5, rest: 90, also: 'rdl' },
  { id: 'hip_thrust', name: 'Barbell Hip Thrust', muscle: 'Glutes', pattern: 'Hinge', equip: 'gym', barbell: true, inc: 5, rest: 120 },
  { id: 'curl', name: 'Dumbbell Bicep Curl', muscle: 'Arms', pattern: 'Pull', equip: 'db', barbell: false, inc: 2.5, rest: 60, also: 'biceps' },
  { id: 'tricep_push', name: 'Cable Tricep Pushdown', muscle: 'Arms', pattern: 'Push', equip: 'gym', barbell: false, inc: 2.5, rest: 60, also: 'triceps' },
  { id: 'calf_raise', name: 'Standing Calf Raise', muscle: 'Calves', pattern: 'Squat', equip: 'bw', barbell: false, inc: 5, rest: 60 },
  { id: 'plank', name: 'Weighted Plank (seconds)', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 60, also: 'abs' },
  { id: 'hanging_leg', name: 'Hanging Knee Raise', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 60, also: 'abs' },
  { id: 'incline_bench', name: 'Incline Barbell Bench Press', muscle: 'Chest', pattern: 'Push', equip: 'gym', barbell: true, inc: 5, rest: 90 },
  { id: 'db_bench', name: 'Dumbbell Bench Press', muscle: 'Chest', pattern: 'Push', equip: 'db', barbell: false, inc: 5, rest: 90 },
  { id: 'machine_press', name: 'Machine Chest Press', muscle: 'Chest', pattern: 'Push', equip: 'gym', barbell: false, inc: 5, rest: 90 },
  { id: 'cable_fly', name: 'Cable Chest Fly', muscle: 'Chest', pattern: 'Push', equip: 'gym', barbell: false, inc: 2.5, rest: 90, also: 'flye crossover' },
  { id: 'pec_deck', name: 'Machine Chest Fly', muscle: 'Chest', pattern: 'Push', equip: 'gym', barbell: false, inc: 5, rest: 90, also: 'pec deck flye' },
  { id: 'dip', name: 'Dip', muscle: 'Chest', pattern: 'Push', equip: 'bw', barbell: false, inc: 2.5, rest: 90, also: 'triceps' },
  { id: 'machine_ohp', name: 'Machine Shoulder Press', muscle: 'Shoulders', pattern: 'Push', equip: 'gym', barbell: false, inc: 5, rest: 90 },
  { id: 'arnold_press', name: 'Arnold Press', muscle: 'Shoulders', pattern: 'Push', equip: 'db', barbell: false, inc: 2.5, rest: 90, also: 'dumbbell' },
  { id: 'front_raise', name: 'Front Raise', muscle: 'Shoulders', pattern: 'Push', equip: 'db', barbell: false, inc: 2.5, rest: 90 },
  { id: 'rear_delt', name: 'Rear Delt Fly', muscle: 'Shoulders', pattern: 'Pull', equip: 'db', barbell: false, inc: 2.5, rest: 90, also: 'reverse' },
  { id: 'face_pull', name: 'Face Pull', muscle: 'Shoulders', pattern: 'Pull', equip: 'gym', barbell: false, inc: 2.5, rest: 90, also: 'cable' },
  { id: 'upright_row', name: 'Upright Row', muscle: 'Shoulders', pattern: 'Pull', equip: 'gym', barbell: false, inc: 2.5, rest: 90 },
  { id: 'shrug', name: 'Shrug', muscle: 'Back', pattern: 'Pull', equip: 'db', barbell: false, inc: 5, rest: 90, also: 'traps' },
  { id: 'cable_row', name: 'Seated Cable Row', muscle: 'Back', pattern: 'Pull', equip: 'gym', barbell: false, inc: 5, rest: 90 },
  { id: 'machine_row', name: 'Machine Row', muscle: 'Back', pattern: 'Pull', equip: 'gym', barbell: false, inc: 5, rest: 90 },
  { id: 'tbar_row', name: 'T-Bar Row', muscle: 'Back', pattern: 'Pull', equip: 'gym', barbell: false, inc: 5, rest: 90, also: 'tbar' },
  { id: 'chinup', name: 'Chin-Up', muscle: 'Back', pattern: 'Pull', equip: 'bw', barbell: false, inc: 2.5, rest: 90, also: 'chinup' },
  { id: 'inverted_row', name: 'Inverted Row', muscle: 'Back', pattern: 'Pull', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'bodyweight' },
  { id: 'back_extension', name: 'Back Extension', muscle: 'Back', pattern: 'Hinge', equip: 'bw', barbell: false, inc: 5, rest: 90, also: 'hyperextension' },
  { id: 'leg_press', name: 'Leg Press', muscle: 'Quads', pattern: 'Squat', equip: 'gym', barbell: false, inc: 10, rest: 90, also: 'machine' },
  { id: 'front_squat', name: 'Front Squat', muscle: 'Quads', pattern: 'Squat', equip: 'gym', barbell: true, inc: 5, rest: 90 },
  { id: 'hack_squat', name: 'Hack Squat', muscle: 'Quads', pattern: 'Squat', equip: 'gym', barbell: false, inc: 10, rest: 90, also: 'machine' },
  { id: 'smith_squat', name: 'Smith Machine Squat', muscle: 'Quads', pattern: 'Squat', equip: 'gym', barbell: false, inc: 5, rest: 90 },
  { id: 'bw_squat', name: 'Bodyweight Squat', muscle: 'Quads', pattern: 'Squat', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'air' },
  { id: 'leg_extension', name: 'Leg Extension', muscle: 'Quads', pattern: 'Squat', equip: 'gym', barbell: false, inc: 5, rest: 90, also: 'machine' },
  { id: 'lunge', name: 'Walking Lunge', muscle: 'Quads', pattern: 'Squat', equip: 'bw', barbell: false, inc: 5, rest: 90 },
  { id: 'step_up', name: 'Step-Up', muscle: 'Quads', pattern: 'Squat', equip: 'bw', barbell: false, inc: 5, rest: 90, also: 'stepup' },
  { id: 'leg_curl', name: 'Leg Curl', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'gym', barbell: false, inc: 5, rest: 90, also: 'hamstring machine' },
  { id: 'sumo_deadlift', name: 'Sumo Deadlift', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'gym', barbell: true, inc: 5, rest: 90 },
  { id: 'good_morning', name: 'Good Morning', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'gym', barbell: true, inc: 5, rest: 90 },
  { id: 'glute_bridge', name: 'Glute Bridge', muscle: 'Glutes', pattern: 'Hinge', equip: 'bw', barbell: false, inc: 5, rest: 90 },
  { id: 'kb_swing', name: 'Kettlebell Swing', muscle: 'Glutes', pattern: 'Hinge', equip: 'db', barbell: false, inc: 5, rest: 90 },
  { id: 'hip_abduction', name: 'Hip Abduction', muscle: 'Glutes', pattern: 'Hinge', equip: 'gym', barbell: false, inc: 5, rest: 90, also: 'machine' },
  { id: 'kickback', name: 'Cable Glute Kickback', muscle: 'Glutes', pattern: 'Hinge', equip: 'gym', barbell: false, inc: 2.5, rest: 90 },
  { id: 'barbell_curl', name: 'Barbell Curl', muscle: 'Arms', pattern: 'Pull', equip: 'gym', barbell: true, inc: 2.5, rest: 90, also: 'biceps' },
  { id: 'hammer_curl', name: 'Hammer Curl', muscle: 'Arms', pattern: 'Pull', equip: 'db', barbell: false, inc: 2.5, rest: 90, also: 'biceps' },
  { id: 'preacher_curl', name: 'Preacher Curl', muscle: 'Arms', pattern: 'Pull', equip: 'gym', barbell: false, inc: 2.5, rest: 90, also: 'biceps' },
  { id: 'cable_curl', name: 'Cable Curl', muscle: 'Arms', pattern: 'Pull', equip: 'gym', barbell: false, inc: 2.5, rest: 90, also: 'biceps' },
  { id: 'skull_crusher', name: 'Skull Crusher', muscle: 'Arms', pattern: 'Push', equip: 'gym', barbell: false, inc: 2.5, rest: 90, also: 'triceps' },
  { id: 'tricep_ext', name: 'Overhead Tricep Extension', muscle: 'Arms', pattern: 'Push', equip: 'db', barbell: false, inc: 2.5, rest: 90, also: 'triceps' },
  { id: 'close_bench', name: 'Close-Grip Bench Press', muscle: 'Arms', pattern: 'Push', equip: 'gym', barbell: true, inc: 5, rest: 90, also: 'triceps' },
  { id: 'wrist_curl', name: 'Wrist Curl', muscle: 'Arms', pattern: 'Pull', equip: 'db', barbell: false, inc: 2.5, rest: 90, also: 'forearms' },
  { id: 'seated_calf', name: 'Seated Calf Raise', muscle: 'Calves', pattern: 'Squat', equip: 'gym', barbell: false, inc: 5, rest: 90 },
  { id: 'crunch', name: 'Crunch', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'abs' },
  { id: 'situp', name: 'Sit-Up', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'situp abs' },
  { id: 'cable_crunch', name: 'Cable Crunch', muscle: 'Core', pattern: 'Core', equip: 'gym', barbell: false, inc: 5, rest: 90, also: 'abs' },
  { id: 'russian_twist', name: 'Russian Twist', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 2.5, rest: 90, also: 'abs obliques' },
  { id: 'leg_raise', name: 'Lying Leg Raise', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'abs' },
  { id: 'ab_wheel', name: 'Ab Wheel Rollout', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'abs' },
  { id: 'burpee', name: 'Burpee', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'cardio full body' },
  { id: 'farmer_carry', name: "Farmer's Carry (steps)", muscle: 'Core', pattern: 'Core', equip: 'db', barbell: false, inc: 5, rest: 90, also: 'farmers walk' },
  { id: 'decline_bench', name: 'Decline Bench Press', muscle: 'Chest', pattern: 'Push', equip: 'gym', barbell: true, inc: 5, rest: 90, also: 'barbell' },
  { id: 'db_fly', name: 'Dumbbell Chest Fly', muscle: 'Chest', pattern: 'Push', equip: 'db', barbell: false, inc: 2.5, rest: 90, also: 'flye' },
  { id: 'incline_pushup', name: 'Incline Push-Up', muscle: 'Chest', pattern: 'Push', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'pushup easier' },
  { id: 'knee_pushup', name: 'Knee Push-Up', muscle: 'Chest', pattern: 'Push', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'pushup easier' },
  { id: 'push_press', name: 'Push Press', muscle: 'Shoulders', pattern: 'Push', equip: 'gym', barbell: true, inc: 2.5, rest: 90, also: 'barbell' },
  { id: 'cable_lat_raise', name: 'Cable Lateral Raise', muscle: 'Shoulders', pattern: 'Push', equip: 'gym', barbell: false, inc: 2.5, rest: 90 },
  { id: 'straight_arm', name: 'Straight-Arm Pulldown', muscle: 'Back', pattern: 'Pull', equip: 'gym', barbell: false, inc: 2.5, rest: 90, also: 'cable lat pullover' },
  { id: 'chest_row', name: 'Chest-Supported Dumbbell Row', muscle: 'Back', pattern: 'Pull', equip: 'db', barbell: false, inc: 5, rest: 90, also: 'incline' },
  { id: 'superman', name: 'Superman', muscle: 'Back', pattern: 'Hinge', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'lower back' },
  { id: 'reverse_lunge', name: 'Reverse Lunge', muscle: 'Quads', pattern: 'Squat', equip: 'bw', barbell: false, inc: 5, rest: 90, also: 'backward' },
  { id: 'wall_sit', name: 'Wall Sit (seconds)', muscle: 'Quads', pattern: 'Squat', equip: 'bw', barbell: false, inc: 0, rest: 90 },
  { id: 'single_rdl', name: 'Single-Leg Romanian Deadlift', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'db', barbell: false, inc: 5, rest: 90, also: 'rdl one dumbbell' },
  { id: 'hex_deadlift', name: 'Hex Bar Deadlift', muscle: 'Hamstrings', pattern: 'Hinge', equip: 'gym', barbell: false, inc: 5, rest: 90, also: 'trap' },
  { id: 'pull_through', name: 'Cable Pull-Through', muscle: 'Glutes', pattern: 'Hinge', equip: 'gym', barbell: false, inc: 5, rest: 90, also: 'pullthrough' },
  { id: 'single_bridge', name: 'Single-Leg Glute Bridge', muscle: 'Glutes', pattern: 'Hinge', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'one' },
  { id: 'hip_adduction', name: 'Hip Adduction', muscle: 'Glutes', pattern: 'Hinge', equip: 'gym', barbell: false, inc: 5, rest: 90, also: 'inner thigh machine' },
  { id: 'concentration_curl', name: 'Concentration Curl', muscle: 'Arms', pattern: 'Pull', equip: 'db', barbell: false, inc: 2.5, rest: 90, also: 'biceps dumbbell' },
  { id: 'incline_curl', name: 'Incline Dumbbell Curl', muscle: 'Arms', pattern: 'Pull', equip: 'db', barbell: false, inc: 2.5, rest: 90, also: 'biceps' },
  { id: 'tri_kickback', name: 'Dumbbell Tricep Kickback', muscle: 'Arms', pattern: 'Push', equip: 'db', barbell: false, inc: 2.5, rest: 90, also: 'triceps' },
  { id: 'bench_dip', name: 'Bench Dip', muscle: 'Arms', pattern: 'Push', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'triceps chair' },
  { id: 'side_plank', name: 'Side Plank (seconds)', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'abs obliques' },
  { id: 'mountain_climber', name: 'Mountain Climber', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'abs cardio' },
  { id: 'bicycle_crunch', name: 'Bicycle Crunch', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'abs obliques' },
  { id: 'dead_bug', name: 'Dead Bug', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'abs' },
  { id: 'bird_dog', name: 'Bird Dog', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'abs lower back' },
  { id: 'jumping_jack', name: 'Jumping Jack', muscle: 'Core', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 90, also: 'cardio full body jacks' }
];

// Plus Ultra finisher. Kept out of EXERCISES so it stays out of the exercise pickers.
export const BONUS_REPS = { id: 'bonus_reps', name: '100 Bonus Reps', muscle: 'Full body', pattern: 'Core', equip: 'bw', barbell: false, inc: 0, rest: 0 };
// No prototype, so an exercise someone names "constructor" is not mistaken for a built-in
export const EX_MAP = Object.assign(Object.create(null), Object.fromEntries([...EXERCISES, BONUS_REPS].map((e) => [e.id, e])));
export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Arms', 'Core'];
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
