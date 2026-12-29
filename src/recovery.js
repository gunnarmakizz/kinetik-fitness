// Recovery: a map of what was trained, and gentle stretches acted out by Otis.
// Steps, where each one is felt, and the warnings were checked against patient guides from Mayo Clinic,
// OrthoInfo (AAOS), Columbia Doctors, Harvard Health, Kaiser Permanente, University of Michigan Health,
// Cleveland Clinic, MedlinePlus, Merck Manual, Saint Luke's, UMass Memorial and CommonSpirit. Butterfly, Side Lunge,
// Belly Stretch, Thread the Needle, Wall Arm Stretch and the two hip stretches follow general fitness guides.
import { line, disc, move, at, xy, mix, skeleton, figureSvg, drawFigure, positionAt } from './guide.js';
import { OTIS_FACE, OTIS_SKULL } from './crew.js';

export const PARTS = [
  { id: 'chest', name: 'Chest', word: 'chest', muscles: ['Chest'] },
  { id: 'shoulders', name: 'Shoulders', word: 'shoulder', muscles: ['Shoulders'] },
  { id: 'arms', name: 'Arms', word: 'arm', muscles: ['Arms'] },
  { id: 'core', name: 'Core', word: 'core', muscles: ['Core'] },
  { id: 'back', name: 'Back', word: 'back', muscles: ['Back'] },
  { id: 'legs', name: 'Legs', word: 'leg', muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves'] }
];
export const partOf = (muscle) => PARTS.find((p) => p.muscles.includes(muscle))?.id;

const post = (...pts) => () => line('frame', ...pts);
const STAND = { h: [92, 107], t: 180, l: [92, 176, 1], L: [85, 176, 1] };
const FRONT = { h: [100, 104], t: 180, l: [6, 2] };
const CROSSED = { h: [100, 124], t: 180, l: [95, 137, 0, 131, 134], L: [84, 174, 0, 82, 141], toe: -70 };
const ON_BACK = { h: [92, 166], t: 270 };
const ALL_FOURS = { h: [74, 136], t: 101, l: [0, -90], toe: 270 };
const CHAIR = [post([72, 140], [128, 140]), post([76, 140], [76, 180]), post([124, 140], [124, 180])];
const WALL = (x) => post([x, 14], [x, 180]);

// The warm spot: from a to b, moved `side` to the right of that line (minus for the left)
const spot = (a, b, from, to, side = 0) => {
  const turn = Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI - 90;
  return [at(mix(a, b, from), turn, side), at(mix(a, b, to), turn, side)];
};
const frontOfThigh = (s) => [spot(s.hipR, s.leg.joint, 0.2, 0.85, -2.5)];
const backOfThigh = (s) => [spot(s.hipR, s.leg.joint, 0.3, 1, 2.5)];
const sideOfBody = (s) => [[move(s.armL, 4, 14), move(s.p.h, -10, -6)]];
const alongBack = (from, to) => (s) => {
  const point = (k) => at(mix(s.p.h, s.top, k), s.p.t + 90, 5 + (s.p.arch || 0) * 4 * k * (1 - k));
  return [[0, 0.25, 0.5, 0.75, 1].map((k) => point(from + (to - from) * k))];
};

// Two poses each, in the same form as the exercises in guide.js. `muscles` starts with the main one.
// `sides` means it is done once on each side. `glow` gives the spot on his body where it is felt.
export const STRETCHES = {
  // Chest
  doorway: { name: 'Doorway Stretch', feel: 'the front of your chest and shoulder', muscles: ['Chest', 'Shoulders'], sides: 1,
    steps: ['Stand beside a door frame and rest your forearm on it.', 'Step forward and turn your chest away a little.', 'Stop when your chest opens. Take 5 slow breaths.'],
    watch: 'keep your shoulder low. Don’t let it creep up to your ear.',
    glow: (s) => [[move(s.top, 5, 8), move(s.top, 6, 21)]], b: [WALL(108)], over: 1,
    p: [{ ...STAND, h: [88, 107], a: [108, 36, 0, 108, 61], A: [8, 14] }, { ...STAND, h: [126, 108], l: [146, 176, 1], L: [102, 176, 1], a: [108, 36, 0, 108, 61], A: [4, 12] }] },
  chest_open: { name: 'Chest Opener', feel: 'the front of your chest and shoulders', muscles: ['Chest', 'Shoulders'],
    steps: ['Stand tall and join your hands behind your back.', 'Pull your shoulder blades together and lift your chest.', 'Raise your hands a little. Take 5 slow breaths.'],
    watch: 'don’t lean forward. Can’t reach? Hold a towel between your hands.',
    glow: (s) => [[move(s.top, 6, 6), move(s.top, 7, 22)]],
    p: [{ ...STAND, a: [-20, -8] }, { ...STAND, t: 184, a: [-46, -44] }] },
  // Shoulders
  cross_arm: { name: 'Cross-Body Stretch', feel: 'the back of your shoulder', muscles: ['Shoulders'], sides: 1,
    steps: ['Bring one arm straight across your chest.', 'Hold it above the elbow with your other hand.', 'Gently pull it closer. Take 5 slow breaths.'],
    watch: 'keep that shoulder down, and don’t pull on the elbow itself.',
    glow: (s) => [spot(s.armR, s.arm.joint, 0, 0.75, -2)],
    v: 'f', p: [{ ...FRONT, a: [16, 8], A: [-16, -8] }, { ...FRONT, a: [-80, -80], A: [-22, 130] }] },
  neck: { name: 'Neck Tilt', feel: 'the side of your neck', muscles: ['Shoulders', 'Back'], sides: 1,
    steps: ['Stand or sit tall and let your shoulders drop.', 'Tip your ear slowly toward one shoulder.', 'Keep the other shoulder down. Take 5 slow breaths.'],
    watch: 'don’t pull on your head or roll it around. Let its weight do the work.',
    glow: (s) => [[move(s.top, -7, -7), move(s.top, -15, 0)]],
    v: 'f', p: [{ ...FRONT, n: 180, a: [10, 4] }, { ...FRONT, n: 150, a: [10, 4] }] },
  // Arms
  overhead: { name: 'Overhead Arm Stretch', feel: 'the back of your upper arm', muscles: ['Arms', 'Shoulders'], sides: 1,
    steps: ['Reach one arm up, then drop that hand behind your head.', 'Hold the elbow with your other hand.', 'Gently guide it toward your head. Take 5 slow breaths.'],
    watch: 'stand tall. Don’t arch your back or push your head forward.',
    glow: (s) => [spot(s.armR, s.arm.joint, 0.1, 0.95, 2)],
    v: 'f', up: 24, over: 1, p: [{ ...FRONT, a: [150, 172], A: [210, 188] }, { ...FRONT, a: [158, 252], A: [168, 92] }] },
  wall_arm: { name: 'Wall Arm Stretch', feel: 'the front of your arm and chest', muscles: ['Arms', 'Chest'], sides: 1,
    steps: ['Put one palm flat on a wall behind you, at shoulder height.', 'Straighten that arm.', 'Slowly turn your body away. Take 5 slow breaths.'],
    watch: 'turn only until you feel a pull. Too much? Put your hand lower.',
    glow: (s) => [spot(s.armR, s.arm.joint, 0.2, 1, 0)], b: [WALL(38)],
    p: [{ ...STAND, h: [86, 107], l: [88, 176, 1], L: [78, 176, 1], a: [44, 88, 1], A: [6, 12] }, { ...STAND, h: [93, 107], l: [102, 176, 1], L: [78, 176, 1], a: [44, 64, 1], A: [6, 12] }] },
  wrist: { name: 'Wrist Stretch, Fingers Up', feel: 'the underside of your forearm', muscles: ['Arms'], sides: 1,
    steps: ['Hold one arm out straight, palm facing away from you.', 'Point your fingers up.', 'Gently pull them back toward you. Take 5 slow breaths.'],
    watch: 'ease off if your hand tingles or goes numb.',
    glow: (s) => [spot(s.armFar.joint, s.armFar.end, 0, 0.8, 1.5)], f: [(c) => line('far-arm', c.H, move(c.H, 0, -11))],
    p: [{ ...STAND, a: [20, 40], A: [84, 84] }, { ...STAND, a: [46, 112], A: [88, 88] }] },
  wrist_down: { name: 'Wrist Stretch, Fingers Down', feel: 'the top of your forearm', muscles: ['Arms'], sides: 1,
    steps: ['Hold one arm out straight, palm facing you.', 'Let your fingers point to the floor.', 'Gently press the back of that hand toward you. Take 5 slow breaths.'],
    watch: 'ease off if your hand tingles or goes numb.',
    glow: (s) => [spot(s.armFar.joint, s.armFar.end, 0, 0.8, -1.5)], f: [(c) => line('far-arm', c.H, move(c.H, -1, 11))],
    p: [{ ...STAND, a: [20, 40], A: [84, 84] }, { ...STAND, a: [34, 104], A: [92, 92] }] },
  // Core
  side_bend: { name: 'Side Bend', feel: 'the side of your body', muscles: ['Core', 'Back'], sides: 1,
    steps: ['Stand tall with your feet as wide as your shoulders.', 'Reach one arm up and over your head.', 'Lean to the other side. Take 5 slow breaths.'],
    watch: 'face straight ahead. Don’t twist, and don’t lean forward or back.',
    glow: sideOfBody, v: 'f', up: 34, over: 1, p: [{ ...FRONT, a: [28, -52], A: [188, 180] }, { ...FRONT, t: 158, a: [28, -52], A: [176, 148] }] },
  cobra: { name: 'Belly Stretch', feel: 'the front of your belly', muscles: ['Core'],
    steps: ['Lie on your front with your elbows under your shoulders.', 'Press into your forearms and lift your chest.', 'Keep your hips on the floor. Take 5 slow breaths.'],
    watch: 'lift only as high as feels easy. Stop if your lower back pinches.',
    glow: (s) => [spot(s.p.h, s.top, 0.15, 0.7, 6)],
    p: [{ h: [90, 170], t: 96, n: 104, hd: -5, l: [270, 271], toe: 270, a: [80, 88] }, { h: [90, 170], t: 124, n: 158, l: [270, 271], toe: 270, a: [2, 88] }] },
  twist: { name: 'Seated Twist', feel: 'the sides of your waist and back', muscles: ['Core', 'Back'], sides: 1,
    steps: ['Sit tall on a sturdy chair with both feet flat.', 'Turn from your waist and hold the side of the chair.', 'Let your head turn last. Take 5 slow breaths.'],
    watch: 'don’t yank yourself around with your arms. Keep both hips on the seat.',
    glow: (s) => [[move(s.armR, -1, 16), move(s.p.h, 10, -8)]], v: 'f', b: CHAIR,
    p: [{ h: [100, 124], t: 180, turn: 0, l: [62, -18], a: [122, 128, 1], A: [78, 128, -1] }, { h: [100, 124], t: 180, turn: -1, l: [62, -18], a: [80, 120, 1], A: [64, 132, -1] }] },
  // Back
  child: { name: 'Child’s Pose', feel: 'the length of your back', muscles: ['Back', 'Shoulders'],
    steps: ['Kneel and sit back toward your heels.', 'Fold forward and slide your arms out along the floor.', 'Rest your forehead down. Take 5 slow breaths.'],
    watch: 'don’t force your hips to your heels. If your knees hurt, skip this one.',
    glow: alongBack(0.1, 0.9),
    p: [{ h: [70, 154], t: 172, l: [66, 176, 1], toe: 270, a: [24, 60] }, { h: [70, 155], t: 98, n: 82, hd: 6, l: [66, 176, 1], toe: 270, a: [74, 80] }] },
  cat: { name: 'Cat Stretch', feel: 'the middle of your back', muscles: ['Back', 'Core'],
    steps: ['Get on your hands and knees, back flat.', 'Round your back up toward the ceiling and drop your head.', 'Let it flatten again. Do it slowly for 5 slow breaths.'],
    watch: 'move slowly, and only as far as feels easy.',
    glow: alongBack(0.1, 0.9),
    p: [{ ...ALL_FOURS, arch: 0, n: 104, a: [118, 177, -1] }, { ...ALL_FOURS, arch: 13, n: 52, a: [118, 177, -1] }] },
  upper_back: { name: 'Upper Back Reach', feel: 'the space between your shoulder blades', muscles: ['Back', 'Shoulders'],
    steps: ['Clasp your hands in front of you at shoulder height.', 'Tuck your chin and reach your hands forward.', 'Let your upper back round. Take 5 slow breaths.'],
    watch: 'only your upper back rounds. Don’t bend forward at your hips.',
    glow: alongBack(0.5, 1),
    p: [{ ...STAND, arch: 0, n: 180, a: [70, 108] }, { ...STAND, t: 176, arch: 7, n: 150, a: [90, 90] }] },
  thread: { name: 'Thread the Needle', feel: 'the back of your shoulder and upper back', muscles: ['Back', 'Shoulders'], sides: 1,
    steps: ['Get on your hands and knees.', 'Slide one arm under your chest, palm up.', 'Lower that shoulder toward the floor. Take 5 slow breaths.'],
    watch: 'rest on your shoulder, not on your neck.',
    glow: alongBack(0.65, 1.05),
    p: [{ ...ALL_FOURS, n: 100, a: [119, 176, 1], A: [119, 176, 1] }, { ...ALL_FOURS, t: 68, n: 82, a: [84, 174, 1], A: [146, 176, 1] }] },
  lying_twist: { name: 'Lying Twist', feel: 'the side of your lower back', muscles: ['Back', 'Core'], sides: 1, view: 'Seen from above',
    steps: ['Lie on your back with your knees bent.', 'Let both knees drop slowly to one side.', 'Turn your head the other way. Take 5 slow breaths.'],
    watch: 'keep both shoulders on the floor, even if your knees don’t reach it.',
    glow: (s) => [[move(s.armL, 5, 20), move(s.p.h, -9, -2)]], v: 'f',
    p: [{ h: [100, 108], t: 180, turn: 0, l: [108, 146, 0, 109, 124], L: [92, 146, 0, 91, 124], a: [82, 88] }, { h: [100, 108], t: 180, turn: -0.8, l: [132, 148, 0, 140, 118], L: [114, 154, 0, 123, 126], a: [82, 88] }] },
  knee_chest: { name: 'Knee to Chest', feel: 'the bottom of your back', flat: true, muscles: ['Back', 'Glutes'], sides: 1,
    steps: ['Lie on your back with your knees bent and feet flat.', 'Hold one knee with both hands.', 'Gently pull it toward your chest. Take 5 slow breaths.'],
    watch: 'keep your head and shoulders resting on the floor.',
    glow: alongBack(-0.05, 0.4),
    p: [{ ...ON_BACK, l: [140, 15], L: [128, 174, 1], a: [84, 146, -1] }, { ...ON_BACK, l: [208, 105], L: [128, 174, 1], a: [80, 134, -1] }] },
  // Legs: front of the thigh
  quad: { name: 'Standing Leg Stretch', feel: 'the front of your thigh', muscles: ['Quads'], sides: 1,
    steps: ['Stand tall and hold on to a wall.', 'Bend one knee and hold that foot behind you.', 'Gently draw your heel up. Take 5 slow breaths.'],
    watch: 'don’t arch your back or yank your heel in. Skip it if your knee hurts.',
    glow: frontOfThigh, b: [WALL(142)],
    p: [{ ...STAND, l: [2, -4], a: [90, 111, -1], A: [136, 74, -1] }, { ...STAND, l: [-4, -146], a: [71, 113, -1], A: [136, 74, -1] }] },
  hip_flexor: { name: 'Kneeling Hip Stretch', feel: 'the front of your hip', muscles: ['Quads', 'Glutes'], sides: 1,
    steps: ['Kneel on one knee with your other foot in front.', 'Tuck your hips under and stay tall.', 'Shift forward a little. Take 5 slow breaths.'],
    watch: 'don’t arch your lower back. Put a towel under your knee if it is sore.',
    glow: (s) => [[at(at(s.p.h, s.p.t, 9), 90, 6), at(mix(s.hipR, s.leg.joint, 0.5), 90, 3)]],
    p: [{ h: [90, 140], t: 180, l: [0, -90], L: [124, 176, 1], toe: 270, Toe: 90, a: [112, 134, -1] }, { h: [105, 143], t: 180, l: [-25, -90], L: [124, 176, 1], toe: 270, Toe: 90, a: [124, 138, -1] }] },
  side_quad: { name: 'Side-Lying Leg Stretch', feel: 'the front of your thigh', muscles: ['Quads'], sides: 1, view: 'Seen from above',
    steps: ['Lie on your side with your legs together.', 'Bend your top knee and hold that ankle.', 'Gently draw your heel back. Take 5 slow breaths.'],
    watch: 'don’t arch your back. Stop if you feel it in your knee.',
    glow: frontOfThigh,
    p: [{ h: [94, 104], t: 270, l: [90, 88], L: [96, 80], a: [98, 112, 1], A: [250, 214] }, { h: [94, 104], t: 270, l: [84, -56], L: [96, 80], a: [96, 124, 1], A: [250, 214] }] },
  // Legs: back of the thigh
  toe_reach: { name: 'Toe Reach', feel: 'the back of your thighs', muscles: ['Hamstrings'],
    steps: ['Sit tall with your legs out in front of you.', 'Lean forward from your hips and reach.', 'Stop at a gentle pull. Take 5 slow breaths.'],
    watch: 'don’t bounce, and don’t round your back just to reach further.',
    glow: backOfThigh,
    p: [{ h: [58, 170], t: 176, l: [88, 90], toe: 170, a: [60, 80] }, { h: [58, 170], t: 128, n: 120, l: [88, 90], toe: 170, a: [72, 84] }] },
  heel_out: { name: 'Standing Heel Reach', feel: 'the back of your thigh', muscles: ['Hamstrings'], sides: 1,
    steps: ['Put one heel out in front of you, toes up.', 'Bend your other knee a little.', 'Push your hips back and lean forward. Take 5 slow breaths.'],
    watch: 'bend at your hips and keep your back flat.',
    glow: backOfThigh,
    p: [{ h: [84, 108], t: 178, l: [118, 172, 1], L: [80, 176, 1], toe: 160, Toe: 90, a: [96, 112, -1] }, { h: [72, 114], t: 138, l: [118, 172, 1], L: [80, 176, 1], toe: 160, Toe: 90, a: [97, 130, -1] }] },
  towel: { name: 'Towel Leg Raise', feel: 'the back of your thigh', flat: true, muscles: ['Hamstrings'], sides: 1,
    steps: ['Lie on your back and loop a towel around one foot.', 'Raise that leg and straighten it as far as is comfortable.', 'Gently pull it toward you. Take 5 slow breaths.'],
    watch: 'a small bend in your knee is fine. Don’t press your neck into the floor.',
    glow: backOfThigh, f: [(c) => line('towel', c.h, c.f)],
    p: [{ ...ON_BACK, l: [152, 110], L: [128, 174, 1], a: [82, 138, -1] }, { ...ON_BACK, l: [166, 168], L: [128, 174, 1], a: [80, 130, -1] }] },
  // Legs: hips and inner thigh
  figure_four: { name: 'Seated Hip Stretch', feel: 'the side of your hip and backside', muscles: ['Glutes'], sides: 1,
    steps: ['Sit on a chair and rest one ankle just above your other knee.', 'Sit up tall.', 'Lean forward from your hips. Take 5 slow breaths.'],
    watch: 'don’t push your knee down. Ease off if your knee hurts.',
    glow: (s) => [[move(s.p.h, 13, -4), move(s.p.h, 22, 6)]], v: 'f', b: CHAIR,
    p: [{ ...CROSSED, a: [20, -30], A: [-20, 30] }, { ...CROSSED, len: 31, hd: 9, a: [28, -34], A: [-28, 34] }] },
  lying_four: { name: 'Lying Hip Stretch', feel: 'the side of your hip and backside', flat: true, muscles: ['Glutes'], sides: 1,
    steps: ['Lie on your back and rest one ankle on your other knee.', 'Hold behind the thigh of the leg underneath.', 'Gently pull it toward you. Take 5 slow breaths.'],
    watch: 'keep your head and shoulders down. Ease off if your knee hurts.',
    glow: (s) => [[move(s.p.h, 0, 5), move(s.p.h, 16, 0)]],
    p: [{ ...ON_BACK, l: [107, 134, 0, 119, 152], L: [150, 20], a: [80, 150, -1] }, { ...ON_BACK, l: [94, 129, 0, 110, 147], L: [174, 78], a: [84, 144, -1] }] },
  butterfly: { name: 'Butterfly Stretch', feel: 'the inside of your thighs', muscles: ['Glutes', 'Quads'],
    steps: ['Sit on the floor with the soles of your feet together.', 'Hold your ankles and sit up tall.', 'Let your knees sink. Take 5 slow breaths.'],
    watch: 'don’t push your knees down or bounce them.',
    glow: (s) => [spot(s.hipR, s.leg.joint, 0.2, 0.85, 2), spot(s.hipL, s.legFar.joint, 0.2, 0.85, -2)], v: 'f',
    p: [{ h: [100, 156], t: 180, l: [106, 174, 0, 134, 152], toe: -72, Toe: 72, a: [114, 161, 1] }, { h: [100, 156], t: 180, l: [106, 174, 0, 141, 167], toe: -72, Toe: 72, a: [113, 161, 1] }] },
  side_lunge: { name: 'Side Lunge Stretch', feel: 'the inside of your straight leg', muscles: ['Glutes', 'Quads'], sides: 1,
    steps: ['Stand with your feet wide apart.', 'Bend one knee and shift over it.', 'Keep the other leg straight, foot flat. Take 5 slow breaths.'],
    watch: 'keep your bent knee in line with your toes.',
    glow: (s) => [spot(s.hipL, s.legFar.joint, 0.2, 1, -2.5)], v: 'f',
    p: [{ h: [104, 111], t: 180, l: [148, 176, 1], L: [62, 176, -1], a: [122, 112, 1], A: [86, 112, -1] }, { h: [122, 130], t: 174, l: [148, 176, 1], L: [62, 176, -1], a: [146, 134, 1], A: [122, 136, -1] }] },
  // Legs: calves
  calf: { name: 'Wall Calf Stretch', feel: 'the upper part of your back calf', muscles: ['Calves'], sides: 1,
    steps: ['Put your hands on a wall and step one foot back.', 'Keep your back leg straight and that heel down.', 'Bend your front knee. Take 5 slow breaths.'],
    watch: 'don’t let your back heel lift or your back knee bend.',
    glow: (s) => [spot(s.legFar.joint, s.legFar.end, 0, 0.5, 2)], b: [WALL(158)],
    p: [{ h: [96, 109], t: 170, l: [114, 176, 1], L: [66, 176, 1], a: [152, 78, -1] }, { h: [97, 112], t: 160, l: [114, 176, 1], L: [66, 176, 1], a: [152, 80, -1] }] },
  low_calf: { name: 'Bent-Knee Calf Stretch', feel: 'the lower part of your back calf', muscles: ['Calves'], sides: 1,
    steps: ['Put your hands on a wall with one foot a short step back.', 'Keep both heels flat on the floor.', 'Bend both knees slowly. Take 5 slow breaths.'],
    watch: 'don’t let your heels lift. Bend only as far as they stay down.',
    glow: (s) => [spot(s.legFar.joint, s.legFar.end, 0.5, 0.95, 2)], b: [WALL(150)],
    p: [{ h: [92, 108], t: 174, l: [108, 176, 1], L: [76, 176, 1], a: [144, 80, -1] }, { h: [97, 122], t: 172, l: [108, 176, 1], L: [76, 176, 1], a: [144, 90, -1] }] }
};

const ALL = Object.keys(STRETCHES);
// Everything for these muscles, taking turns between them, their own stretches first
function forMuscles(muscles) {
  const turns = (main) => {
    const lists = muscles.map((m) => ALL.filter((id) => (main ? STRETCHES[id].muscles[0] === m : STRETCHES[id].muscles.slice(1).includes(m))));
    return ALL.flatMap((_, i) => lists.map((l) => l[i])).filter(Boolean);
  };
  return [...new Set([...turns(true), ...turns(false)])];
}
// For one body part, starting with the muscle trained last
export const stretchesFor = (part, ago = {}) => forMuscles([...PARTS.find((p) => p.id === part).muscles].sort((a, b) => (ago[a] ?? 999) - (ago[b] ?? 999)));
// Three for the muscles just trained, or three that suit anyone
export const pickStretches = (muscles) => [...new Set([...forMuscles(muscles), 'side_bend', 'doorway', 'toe_reach'])].slice(0, 3);
export const everyStretch = () => ALL;

// The spot warms up as he moves into the stretch
function draw(id, pos) {
  const s = STRETCHES[id];
  const heat = Math.max(0, (pos - 0.35) / 0.65);
  const glow = heat ? s.glow(skeleton(s, pos)).map((pts) => `<g class="g-glow" opacity="${heat.toFixed(2)}"><path class="g-warm" d="M${pts.map(xy).join('L')}"/><path class="g-hot" d="M${pts.map(xy).join('L')}"/></g>`).join('') : '';
  return drawFigure(s, 'otis', pos) + glow;
}
// Slower than an exercise, with a long rest in the stretch
export const stretchFrame = (id, ms) => draw(id, positionAt(1, ms, 1800, 2400));
export const stretchSvg = (id, pos, label, flip = false) => figureSvg(STRETCHES[id], 'otis', pos, label, draw(id, pos), flip ? ' transform="translate(200 0) scale(-1 1)"' : '');

/* The body map. `ago` gives the days since each part was trained. */
const shade = (days) => (days === undefined ? 'none' : String(Math.min(4, Math.max(1, days))));
const block = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const oval = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
// The same shape on his left and his right
const pair = (x, y, w, h, r) => block(x, y, w, h, r) + block(120 - x - w, y, w, h, r);
const LIMBS = {
  shoulders: pair(17.5, 50, 15.5, 19, 7.7),
  arms: pair(18, 73, 12.5, 40, 6.2),
  legs: pair(40, 132, 16, 40, 7.5) + pair(41.5, 179, 13, 34, 6.5)
};
const FRONT_BODY = { ...LIMBS, chest: pair(40.5, 54, 18, 24, 7), core: block(41, 82, 38, 36, 9) };
// Otis from the front and from behind, where his shell shows his back
const SKIN = `<g class="m-skin">${pair(15, 47, 20.5, 80, 10.2)}${pair(37, 118, 22, 100, 10)}${oval(46, 221, 12.5, 7.5)}${oval(74, 221, 12.5, 7.5)}</g>`;
const PLATES = '<path class="m-plates" d="M60 60L74 69V91L60 100L46 91V69ZM60 60V49M74 69L83 62M74 91L83 104M60 100V121M46 91L37 104M46 69L37 62"/>';
const head = (art) => `<g transform="translate(60 27) scale(1.22)">${art}</g>`;
const otis = (art) => `<svg viewBox="10 -1 100 234">${art}</svg>`;
export function bodyMap(ago, picked) {
  const part = (id, art) => `<g data-body="${id}" data-ago="${shade(ago[id])}"${id === picked ? ' class="on"' : ''}>${art}</g>`;
  const parts = (list) => Object.entries(list).map(([id, art]) => part(id, art)).join('');
  return otis(`<g class="m-shell">${oval(60, 86, 38, 47)}</g>${SKIN}<g class="m-belly">${block(35, 46, 50, 80, 15)}</g>${parts(FRONT_BODY)}${head(OTIS_FACE)}`)
    + otis(`${SKIN}${parts(LIMBS)}${head(OTIS_SKULL)}<g class="m-shell">${oval(60, 85, 33, 43)}</g>${part('back', oval(60, 85, 26.5, 36.5))}${PLATES}`);
}
export const agoShade = shade;
