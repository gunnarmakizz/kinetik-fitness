// Recovery: a map of what was trained, and gentle stretches acted out by Sunny.
// Most stretches follow patient guides from Mayo Clinic, Columbia Doctors, Harvard Health, University of
// Michigan Health, Cleveland Clinic, CommonSpirit and UMass Memorial. The belly and seated hip stretches
// follow general fitness guides.
import { line, disc, move, figureSvg, drawFigure, positionAt } from './guide.js';

export const PARTS = [
  { id: 'chest', name: 'Chest', title: 'Chest stretches', muscles: ['Chest'] },
  { id: 'shoulders', name: 'Shoulders', title: 'Shoulder stretches', muscles: ['Shoulders'] },
  { id: 'arms', name: 'Arms', title: 'Arm stretches', muscles: ['Arms'] },
  { id: 'core', name: 'Core', title: 'Core stretches', muscles: ['Core'] },
  { id: 'back', name: 'Back', title: 'Back stretches', muscles: ['Back'] },
  { id: 'legs', name: 'Legs', title: 'Leg stretches', muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves'] }
];
export const partOf = (muscle) => PARTS.find((p) => p.muscles.includes(muscle))?.id;

const post = (...pts) => () => line('frame', ...pts);
const STAND = { h: [92, 107], t: 180, l: [92, 176, 1], L: [85, 176, 1] };
const FRONT = { h: [100, 104], t: 180, l: [6, 2] };
const CROSSED = { h: [100, 124], t: 180, l: [95, 137, 0, 131, 134], L: [84, 174, 0, 82, 141], toe: -70 };

// Two poses each, in the same form as the exercises in guide.js. The first part listed is the main one.
export const STRETCHES = {
  doorway: { name: 'Doorway Stretch', feel: 'Chest and shoulders', parts: ['chest', 'shoulders'],
    how: 'Rest your forearm on the door frame, then step forward until your chest opens. Do both sides.',
    b: [post([108, 14], [108, 180])], over: 1,
    p: [{ ...STAND, h: [88, 107], a: [108, 36, 0, 108, 61], A: [8, 14] }, { ...STAND, h: [126, 108], l: [146, 176, 1], L: [102, 176, 1], a: [108, 36, 0, 108, 61], A: [4, 12] }] },
  cross_arm: { name: 'Cross-Body Stretch', feel: 'Back of the shoulders', parts: ['shoulders', 'chest', 'arms'],
    how: 'Bring one arm across your chest and gently pull it closer with the other arm. Do both sides.',
    v: 'f', p: [{ ...FRONT, a: [16, 8], A: [-16, -8] }, { ...FRONT, a: [-80, -80], A: [-22, 130] }] },
  overhead: { name: 'Overhead Arm Stretch', feel: 'Back of the arms', parts: ['arms', 'shoulders'],
    how: 'Reach one hand down behind your head, then gently pull that elbow with your other hand. Do both sides.',
    v: 'f', up: 24, over: 1, p: [{ ...FRONT, a: [150, 172], A: [210, 188] }, { ...FRONT, a: [158, 252], A: [168, 92] }] },
  wrist: { name: 'Wrist Stretch', feel: 'Forearms', parts: ['arms'],
    how: 'Hold one arm out straight with your fingers up, then gently pull the fingers back toward you. Do both sides.',
    f: [(c) => line('far-arm', c.H, move(c.H, 0, -11))],
    p: [{ ...STAND, a: [20, 40], A: [84, 84] }, { ...STAND, a: [46, 112], A: [88, 88] }] },
  side_bend: { name: 'Side Bend', feel: 'Sides and back', parts: ['core', 'back'],
    how: 'Stand tall, reach one arm over your head and lean to the other side. Don’t twist. Do both sides.',
    v: 'f', up: 34, over: 1, p: [{ ...FRONT, a: [28, -52], A: [188, 180] }, { ...FRONT, t: 158, a: [28, -52], A: [176, 148] }] },
  cobra: { name: 'Belly Stretch', feel: 'Front of your body', parts: ['core'],
    how: 'Lie on your front and prop yourself up on your forearms. Keep your hips on the floor.',
    p: [{ h: [90, 170], t: 96, n: 104, hd: -5, l: [270, 271], toe: 270, a: [80, 88] }, { h: [90, 170], t: 124, n: 158, l: [270, 271], toe: 270, a: [2, 88] }] },
  child: { name: 'Child’s Pose', feel: 'Back and shoulders', parts: ['back', 'shoulders'],
    how: 'Kneel, sit back toward your heels and reach your arms forward along the floor.',
    p: [{ h: [70, 154], t: 172, l: [66, 176, 1], toe: 270, a: [24, 60] }, { h: [70, 155], t: 98, n: 82, hd: 6, l: [66, 176, 1], toe: 270, a: [74, 80] }] },
  toe_reach: { name: 'Toe Reach', feel: 'Back of the legs', parts: ['legs', 'back'],
    how: 'Sit with your legs out and lean forward from your hips until you feel a gentle stretch.',
    p: [{ h: [58, 170], t: 176, l: [88, 90], toe: 170, a: [60, 80] }, { h: [58, 170], t: 128, n: 120, l: [88, 90], toe: 170, a: [72, 84] }] },
  quad: { name: 'Standing Leg Stretch', feel: 'Front of the legs', parts: ['legs'],
    how: 'Hold on to a wall, bend one knee and gently pull your heel up behind you. Do both sides.',
    b: [post([142, 14], [142, 180])],
    p: [{ ...STAND, l: [2, -4], a: [90, 111, -1], A: [136, 74, 1] }, { ...STAND, l: [-4, -146], a: [71, 113, -1], A: [136, 74, 1] }] },
  calf: { name: 'Wall Calf Stretch', feel: 'Calves', parts: ['legs'],
    how: 'Hands on a wall, one foot back with the heel down. Bend your front knee. Do both sides.',
    b: [post([158, 14], [158, 180])],
    p: [{ h: [88, 107], t: 172, l: [110, 176, 1], L: [58, 176, 1], a: [152, 78, -1] }, { h: [97, 112], t: 160, l: [114, 176, 1], L: [66, 176, 1], a: [152, 80, -1] }] },
  figure_four: { name: 'Seated Hip Stretch', feel: 'Hips and backside', parts: ['legs'],
    how: 'Sit on a chair, rest one ankle just above your other knee and lean forward a little. Do both sides.',
    v: 'f', b: [post([72, 140], [128, 140]), post([76, 140], [76, 180]), post([124, 140], [124, 180])],
    p: [{ ...CROSSED, a: [20, -30], A: [-20, 30] }, { ...CROSSED, len: 31, hd: 9, a: [28, -34], A: [-28, 34] }] }
};

export const stretchesFor = (part) => Object.keys(STRETCHES).filter((id) => STRETCHES[id].parts.includes(part))
  .sort((a, b) => STRETCHES[a].parts.indexOf(part) - STRETCHES[b].parts.indexOf(part)).slice(0, 4);

// Three stretches for what was trained last, or three that suit anyone
export function pickStretches(parts) {
  const lists = parts.map(stretchesFor);
  const found = lists.length ? [0, 1, 2, 3].flatMap((i) => lists.map((l) => l[i])) : [];
  return [...new Set([...found.filter(Boolean), 'side_bend', 'doorway', 'toe_reach'])].slice(0, 3);
}

// Slower than an exercise, with a long rest in the stretch
export const stretchFrame = (id, ms) => drawFigure(STRETCHES[id], 'sunny', positionAt(1, ms, 1800, 2400));
export const stretchSvg = (id, pos, label) => figureSvg(STRETCHES[id], 'sunny', pos, label);

/* The body map. `ago` gives the days since each part was trained. */
const shade = (days) => (days === undefined ? 'none' : String(Math.min(4, Math.max(1, days))));
const block = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const SIDE = {
  shoulders: block(18, 48, 17, 20, 8.5) + block(85, 48, 17, 20, 8.5),
  arms: block(17, 71, 14, 52, 7) + block(89, 71, 14, 52, 7)
};
const SHINS = block(40, 177, 16.5, 42, 8) + block(63.5, 177, 16.5, 42, 8);
const FRONT_BODY = { ...SIDE,
  chest: block(38, 48, 20.5, 28, 8) + block(61.5, 48, 20.5, 28, 8),
  core: block(39, 79, 42, 43, 9),
  legs: block(38, 126, 20.5, 48, 9) + block(61.5, 126, 20.5, 48, 9) + SHINS };
const BACK_BODY = { ...SIDE,
  back: block(38, 48, 44, 50, 10),
  legs: block(38, 101, 44, 24, 11) + block(38, 128, 20.5, 46, 9) + block(61.5, 128, 20.5, 46, 9) + SHINS };
const FACE = `${disc('m-ink', [54, 23], 2)}${disc('m-ink', [66, 23], 2)}<path class="g-m-smile" d="M55 29q5 5 10 0"/>`;
const body = (blocks, ago, picked, face = '') => `<svg viewBox="12 2 96 232"><g class="m-rest"><circle cx="60" cy="24" r="17"/>${block(38, 222, 19, 10, 5)}${block(63, 222, 19, 10, 5)}</g>${face}${
  Object.entries(blocks).map(([id, art]) => `<g data-body="${id}" data-ago="${shade(ago[id])}"${id === picked ? ' class="on"' : ''}>${art}</g>`).join('')}</svg>`;
export const bodyMap = (ago, picked) => body(FRONT_BODY, ago, picked, FACE) + body(BACK_BODY, ago, picked);
export const agoShade = shade;
