// "Show me": Bell or Ace acts out each built-in exercise, with three steps and one warning.
//
// A pose lists where the body is. x runs 0-200 and y 0-190 with the floor at 184.
//   h: hips [x, y]    t: angle of the back    n: angle of the head, when it differs from the back
//   l, L: near and far leg    a, A: near and far arm (the far one copies the near one if left out)
//   toe: angle of the foot (Toe when the far one differs)    len: length of the back    hd: how much lower the head sits
// A limb is [upper angle, lower angle], or [x, y, bend] for where the hand or foot goes, or
// [x, y, bend, 1] for a hand measured from the shoulder, or [x, y, 0, elbow x, elbow y] for an arm
// that points toward us and so looks shorter. Angles: 0 down, 90 right, 180 up, 270 left.
// Side views face right. With v: 'f' he faces us and the left side mirrors the right.
// up: extra room above him. view: words under the picture. face: 1 when his body is sideways but he looks at us.
// arch: how far his back rounds. turn: -1 to 1 when he turns his chest and face to one side.
// flat: true when he lies on his shell, so it tucks in and his back rests on the floor.
// loop: the last pose is the first one again, so he keeps walking. hop: how high he jumps between poses.
// slide: 1 when his feet really do slide.
// b, f, near: equipment behind him, in front of him, and in front of his arms too.
// over: 1 when his arms go past his head, so they pass behind it.

import { EXERCISES } from './data.js';

const BACK = 44, LEG = 35, ARM = 25;
export const at = ([x, y], deg, len) => [x + len * Math.sin(deg * Math.PI / 180), y + len * Math.cos(deg * Math.PI / 180)];
const angleOf = (dx, dy) => Math.atan2(dx, dy) * 180 / Math.PI;
export const xy = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

// Joint and end of a limb. Bones never stretch: a target out of reach just straightens the limb.
function limb(from, spec, bone, back) {
  if (spec.length === 2) {
    const joint = at(from, spec[0], bone);
    return { joint, end: at(joint, spec[1], bone), low: spec[1] };
  }
  if (spec.length === 5) {
    const [x, y, , ...joint] = spec;
    return { joint, end: [x, y], low: angleOf(x - joint[0], y - joint[1]) };
  }
  const [x, y, bend, held] = spec;
  let [dx, dy] = held ? at([0, 0], angleOf(x, y) + back - 180, Math.hypot(x, y)) : [x - from[0], y - from[1]];
  const d = Math.min(Math.max(Math.hypot(dx, dy), 1), bone * 2 - 0.1);
  const joint = at(from, angleOf(dx, dy) + bend * Math.acos(d / (2 * bone)) * 180 / Math.PI, bone);
  const end = at(from, angleOf(dx, dy), d);
  return { joint, end, low: angleOf(end[0] - joint[0], end[1] - joint[1]) };
}

const mirror = (s) => (s.length === 5 ? [200 - s[0], s[1], 0, 200 - s[3], s[4]] : s.length === 2 ? [-s[0], -s[1]] : s[3] ? [-s[0], s[1], -s[2], 1] : [200 - s[0], s[1], -s[2]]);
export const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : a + (b - a) * k);
const between = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key] ?? a[key], k)]));

/* Equipment. Each one gets the figure's joints and returns a drawing. */
export const line = (cls, ...pts) => `<path class="g-${cls}" d="M${pts.map(xy).join('L')}"/>`;
export const disc = (cls, [x, y], r) => `<circle class="g-${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>`;
export const move = ([x, y], dx, dy) => [x + dx, y + dy];
const bar = (r = 14) => (c) => disc('plate', c.h, r) + disc('hub', c.h, 3);
const hipBar = (c) => disc('plate', move(c.hip, 0, -14), 14) + disc('hub', move(c.hip, 0, -14), 3);
const frontBar = (half = 72, plate = 13) => (c) => {
  const y = c.h[1];
  const ends = plate ? [100 - half, 100 + half].map((x) => line('weight', [x, y - plate], [x, y + plate])).join('') : '';
  return line('bar', [100 - half - 6, y], [100 + half + 6, y]) + ends;
};
const bell = (p, deg) => line('bar', at(p, deg, 9), at(p, deg + 180, 9)) + [0, 180].map((d) => line('weight', at(at(p, deg + d, 9), deg + 90, 4), at(at(p, deg + d, 9), deg - 90, 4))).join('');
const bells = (deg = 90) => (c) => bell(c.h, deg) + (c.front ? bell(c.H, -deg) : '');
// A dumbbell seen from its end, and one held upright by both hands
const endOn = (c) => disc('plate', c.h, 8) + disc('hub', c.h, 3);
const upright = (c) => bell(at(c.h, c.lowArm, 9), c.lowArm);
const kettle = (c) => disc('plate', at(c.h, c.lowArm, 12), 9) + line('bar', c.h, at(c.h, c.lowArm, 5));
const cable = (x, y) => (c) => line('frame', [x, 6], [x, 180]) + line('cable', [x, y], c.h) + disc('hub', [x, y], 3);
const cables = (x, y) => (c) => line('cable', [x, y], c.h) + line('cable', [200 - x, y], c.H) + line('frame', [x, 6], [x, 180]) + line('frame', [200 - x, 6], [200 - x, 180]);
// A pad along his back, from hips to head, drawn where it is in the first pose
const pad = (more = 34, legs = true) => (c) => {
  const { hip, t } = c.start;
  const under = (len) => at(at(hip, t, len), t + 90, 14);
  const [a, b] = [under(-8), under(BACK + more)];
  return (legs ? line('frame', mix(a, b, 0.12), [mix(a, b, 0.12)[0], 180]) + line('frame', mix(a, b, 0.8), [mix(a, b, 0.8)[0], 180]) : '') + line('pad', a, b);
};
const seat = (x1, x2, y) => () => line('frame', [(x1 + x2) / 2, y], [(x1 + x2) / 2, 180]) + line('pad', [x1, y], [x2, y]);
const post = (...pts) => () => line('frame', ...pts);
const solid = (x1, x2, y) => () => `<rect class="g-box" x="${x1}" y="${y}" width="${x2 - x1}" height="${180 - y}" rx="4"/>`;
const chair = [seat(56, 90, 148), pad(6, false)];
const frontSeat = seat(72, 128, 140);
const roller = (c) => disc('pad-end', at(c.f, c.lowLeg + 90, 8), 6);
const handle = (c) => line('bar', move(c.h, 0, -7), move(c.h, 0, 7));

/* Poses used more than once */
const STAND = { h: [95, 107], t: 180, l: [95, 176, 1], L: [88, 176, 1] };
const FRONT = { h: [100, 104], t: 180, l: [6, 2] };
const FRONT_SIT = { h: [100, 124], t: 180, l: [62, -18] };
const LIE = { h: [95, 118], t: 270, l: [126, 176, 1], L: [118, 176, 1] };
const LEAN = { h: [95, 138], t: 230, l: [130, 176, 1], L: [122, 176, 1] };
const SIT = { h: [75, 132], t: 187, l: [115, 176, 1], L: [107, 176, 1] };
const LOW = { h: [72, 140], t: 150, l: [95, 176, 1], L: [88, 176, 1] };
const HINGE = { h: [70, 112], t: 105, l: [92, 176, 1], L: [85, 176, 1] };
const BENT = { h: [70, 112], t: 114, l: [92, 176, 1], L: [85, 176, 1] };
const FLOOR = { h: [92, 166], t: 270, l: [136, 174, 1], L: [128, 174, 1] };
const PLANK = { h: [96, 143], t: 110, l: [28, 168, 1], toe: 0, a: [138, 178, -1] };
const DOWN = { h: [97, 161], t: 95, l: [28, 168, 1], toe: 0, a: [138, 178, -1] };
const arm = (pose, a, more) => ({ ...pose, a, ...more });
const two = (pose, a, b) => [arm(pose, a), arm(pose, b)];
const ON_BACK = [-10, 3, 1, 1];
const benchMove = { p: two(LIE, [55, 68, -1], [64, 107, -1]) };

const G = {
  // Chest
  bench: { ...benchMove, b: [pad()], f: [bar()],
    s: ['Lie down with your eyes under the bar and your feet flat.', 'Lower the bar slowly to the middle of your chest.', 'Press it back up until your arms are straight.'],
    w: 'don’t bounce the bar off your chest. Use the safety bars or ask someone to watch.' },
  incline_db: { p: two(LEAN, [64, 60, -1], [76, 100, -1]), b: [pad()], f: [endOn],
    s: ['Set the bench to a low slope and hold the weights over your chest.', 'Lower them slowly to the sides of your upper chest.', 'Press up until your arms are straight.'],
    w: 'a steep bench turns this into a shoulder exercise. Keep the slope low.' },
  pushup: { p: [PLANK, DOWN],
    s: ['Hands just wider than your shoulders, body in one straight line.', 'Lower slowly until your chest is close to the floor.', 'Push the floor away until your arms are straight.'],
    w: 'don’t let your hips sag. Too hard? Put your knees down or your hands on a bench.' },
  incline_bench: { p: two(LEAN, [64, 60, -1], [76, 100, -1]), b: [pad()], f: [bar()],
    s: ['Set the bench to a low slope and plant your feet.', 'Lower the bar slowly to your upper chest.', 'Press it back up until your arms are straight.'],
    w: 'keep your backside on the seat. Use the safety bars or ask someone to watch.' },
  db_bench: { ...benchMove, b: [pad()], f: [endOn],
    s: ['Lie down and hold the weights over your chest.', 'Lower them slowly to the sides of your chest.', 'Press up until your arms are straight.'],
    w: 'don’t flare your elbows straight out. Keep them a little closer to your sides.' },
  machine_press: { p: two(SIT, [86, 100, -1], [117, 90, -1]), b: [...chair, (c) => line('frame', [160, 20], [160, 180]) + line('frame', [160, 40], [c.h[0] + 4, 40], c.h)], f: [handle],
    s: ['Set the seat so the handles are level with the middle of your chest.', 'Push the handles forward until your arms are straight.', 'Let them come back slowly.'],
    w: 'keep your back on the pad the whole time.' },
  cable_fly: { v: 'f', p: two(FRONT, [162, 72, 0, 141, 65], [107, 80, 0, 131, 75]), b: [cables(190, 26)],
    s: ['Stand between the cables with your arms open and elbows slightly bent.', 'Bring your hands together in front of your chest, like a big hug.', 'Open back up slowly until your chest feels a stretch.'],
    w: 'keep the same small bend in your elbows. Don’t turn it into a press.' },
  pec_deck: { v: 'f', p: two(FRONT_SIT, [162, 90, 0, 141, 84], [107, 97, 0, 131, 93]), b: [frontSeat, post([100, 30], [100, 140])], f: [(c) => handle(c) + line('bar', move(c.H, 0, -7), move(c.H, 0, 7))],
    s: ['Sit tall with your back on the pad and hold the handles.', 'Squeeze the handles together in front of your chest.', 'Open slowly until your chest feels a stretch.'],
    w: 'don’t let the weight pull your arms far behind you.' },
  dip: { p: [{ h: [98, 106], t: 178, l: [12, -65], a: [100, 111, -1] }, { h: [92, 130], t: 160, l: [12, -65], a: [100, 111, -1] }], b: [post([70, 114], [140, 114]), post([134, 114], [134, 180])],
    s: ['Hold yourself up on the bars with straight arms.', 'Lean forward a little and bend your elbows to lower yourself.', 'Push back up until your arms are straight.'],
    w: 'stop when your upper arms are level with the floor. Going lower can be hard on your shoulders.' },
  close_bench: { ...benchMove, b: [pad()], f: [bar()],
    s: ['Lie down and hold the bar with your hands about shoulder width apart.', 'Lower it slowly to your lower chest with your elbows close to your sides.', 'Press up until your arms are straight.'],
    w: 'don’t put your hands too close together. Use the safety bars or ask someone to watch.' },

  // Shoulders
  ohp: { v: 'f', up: 10, p: two(FRONT, [125, 61, -1], [123, 11, -1]), f: [frontBar()],
    s: ['Hold the bar at your shoulders, hands just wider than them.', 'Squeeze your belly and backside, then press straight up.', 'Lock your arms overhead, then lower it slowly.'],
    w: 'don’t lean back to finish a rep. Use less weight instead.' },
  db_ohp: { v: 'f', p: two(FRONT_SIT, [134, 72, -1], [122, 32, -1]), b: [frontSeat], f: [bells(90)],
    s: ['Sit tall and hold the weights beside your shoulders.', 'Press them up until your arms are straight.', 'Lower them slowly back to your shoulders.'],
    w: 'don’t arch your lower back. Keep your belly tight.' },
  pike_pushup: { p: [{ h: [92, 112], t: 55, n: 55, l: [56, 171, 1], toe: 35, a: [152, 174, 1] }, { h: [100, 117], t: 45, n: 62, l: [56, 171, 1], toe: 35, a: [152, 174, 1] }],
    s: ['Start in a push-up, then walk your feet in and lift your hips high.', 'Bend your elbows and lower your head toward the floor.', 'Push back up until your arms are straight.'],
    w: 'keep your hips high. If they drop, it becomes a normal push-up.' },
  lat_raise: { v: 'f', p: two(FRONT, [8, 10], [86, 84]), f: [bells(90)],
    s: ['Stand tall with a light weight in each hand.', 'Lift your arms out to the sides, elbows slightly bent.', 'Stop at shoulder height, then lower slowly.'],
    w: 'don’t swing. If you have to, the weight is too heavy.' },
  machine_ohp: { v: 'f', p: two(FRONT_SIT, [136, 72, -1], [124, 32, -1]), b: [frontSeat, (c) => line('frame', [160, 180], [160, c.h[1]], c.h) + line('frame', [40, 180], [40, c.H[1]], c.H)],
    s: ['Set the seat so the handles are level with your shoulders.', 'Press up until your arms are straight.', 'Lower slowly without letting the weights touch down.'],
    w: 'keep your back on the pad and don’t shrug your shoulders up.' },
  arnold_press: { v: 'f', p: two(FRONT_SIT, [10, 194], [166, 184]), b: [frontSeat], f: [bells(90)],
    s: ['Hold the weights in front of your shoulders, palms facing you.', 'Press up while turning your palms to face forward.', 'Turn them back as you lower slowly.'],
    w: 'turn smoothly the whole way up, not all at once.' },
  front_raise: { p: two(STAND, [6, 10], [88, 88]), f: [endOn],
    s: ['Stand tall with the weights in front of your legs.', 'Lift them forward with nearly straight arms.', 'Stop at shoulder height, then lower slowly.'],
    w: 'don’t lean back or swing to get the weight up.' },
  rear_delt: { v: 'f', p: two({ ...FRONT, len: 22, hd: 22 }, [4, 2], [84, 78]), f: [bells(90)],
    s: ['Bend forward at your hips with a flat back, arms hanging.', 'Lift your arms out to the sides, elbows slightly bent.', 'Lower slowly.'],
    w: 'go light. You should feel it behind your shoulders, not in your neck.' },
  face_pull: { p: two(STAND, [140, 56, 1], [106, 46, 1]), b: [cable(186, 48)],
    s: ['Set the cable at face height and hold the rope with both hands.', 'Pull the rope toward your face, elbows high and wide.', 'Pause, then let it go back slowly.'],
    w: 'don’t lean back. Use a light weight and stand still.' },
  upright_row: { v: 'f', p: two(FRONT, [119, 113, 1], [121, 74, 1]), f: [frontBar(50, 11)],
    s: ['Hold the bar in front of your legs, hands shoulder width apart.', 'Pull it straight up along your body, leading with your elbows.', 'Stop at chest height, then lower slowly.'],
    w: 'don’t lift your elbows above your shoulders. Stop if your shoulders pinch.' },

  // Back
  row: { p: two(BENT, [112, 143, -1], [94, 116, -1]), f: [bar()],
    s: ['Bend forward at your hips with a flat back, bar hanging.', 'Pull the bar to your belly, elbows going back.', 'Lower it slowly until your arms are straight.'],
    w: 'don’t round your back or stand up to help the pull.' },
  db_row: { p: [{ h: [75, 112], t: 101, l: [80, 176, 1], L: [60, 176, 1], a: [116, 152, -1], A: [130, 146, -1] }, { h: [75, 112], t: 101, l: [80, 176, 1], L: [60, 176, 1], a: [92, 117, -1], A: [130, 146, -1] }], b: [seat(106, 176, 152)], f: [bells(90)],
    s: ['Put one hand on a bench and keep your back flat.', 'Pull the weight up to your hip.', 'Lower it slowly until your arm is straight. Do both sides.'],
    w: 'don’t twist your body to lift the weight.' },
  pullup: { v: 'f', up: 32, p: [{ h: [100, 95], t: 180, l: [4, -6], a: [134, 2, -1] }, { h: [100, 56], t: 180, l: [4, -6], a: [134, 2, -1] }], b: [post([30, 2], [170, 2])],
    s: ['Hang from the bar with your palms facing away.', 'Pull your elbows down until your chin is over the bar.', 'Lower yourself slowly until your arms are straight.'],
    w: 'don’t kick or swing. Too hard? Use a band or the assist machine.' },
  lat_pull: { v: 'f', p: two(FRONT_SIT, [138, 37, -1], [136, 74, -1]), b: [frontSeat, (c) => line('cable', [100, 6], [100, c.h[1]])], f: [frontBar(46, 0)],
    s: ['Sit with your legs under the pad and hold the bar wide.', 'Pull the bar down to your upper chest, elbows pointing down.', 'Let it rise slowly until your arms are straight.'],
    w: 'don’t pull the bar behind your neck or lean far back.' },
  shrug: { v: 'f', p: [arm(FRONT, [8, 6], { len: 42 }), arm(FRONT, [8, 6], { len: 51, hd: 5 })], f: [bells(90)],
    s: ['Stand tall with a weight in each hand.', 'Lift your shoulders straight up toward your ears.', 'Pause at the top, then lower slowly.'],
    w: 'don’t roll your shoulders. Just go up and down.' },
  cable_row: { p: [{ h: [66, 136], t: 166, l: [130, 150, 1], a: [125, 112, -1] }, { h: [66, 136], t: 184, l: [130, 150, 1], a: [84, 116, -1] }], b: [seat(40, 92, 152), cable(180, 114), post([138, 132], [138, 180])], f: [handle],
    s: ['Sit tall with your feet on the plate and knees slightly bent.', 'Pull the handle to your belly and squeeze your shoulder blades.', 'Let it go back slowly until your arms are straight.'],
    w: 'don’t rock back and forth. Only your arms should do the moving.' },
  machine_row: { p: two({ ...SIT, t: 174 }, [128, 94, -1], [97, 106, -1]), b: [seat(56, 90, 148), post([102, 92], [102, 180]), () => line('pad', [100, 84], [100, 118]), (c) => line('frame', [165, 180], [165, 60], [c.h[0], 60], c.h)], f: [handle],
    s: ['Sit with your chest on the pad and hold the handles.', 'Pull your elbows back and squeeze your shoulder blades.', 'Let the handles go forward slowly.'],
    w: 'keep your chest on the pad the whole time.' },
  tbar_row: { p: two(BENT, [114, 143, -1], [96, 118, -1]), f: [(c) => { const end = mix([22, 176], c.h, 1.12); return line('bar', [22, 176], end) + disc('plate', end, 13); }],
    s: ['Stand over the bar, bend at your hips and keep your back flat.', 'Pull the handle to your chest, elbows going back.', 'Lower it slowly until your arms are straight.'],
    w: 'don’t round your back. Use less weight if it does.' },
  chinup: { v: 'f', up: 32, p: [{ h: [100, 95], t: 180, l: [4, -6], a: [126, 2, -1] }, { h: [100, 56], t: 180, l: [4, -6], a: [126, 2, -1] }], b: [post([30, 2], [170, 2])],
    s: ['Hang from the bar with your palms facing you.', 'Pull up until your chin is over the bar.', 'Lower yourself slowly until your arms are straight.'],
    w: 'don’t cut it short. Go all the way down each time.' },
  inverted_row: { p: [{ h: [101, 157], t: 258, l: [168, 172, 1], toe: 170, a: [64, 100, -1] }, { h: [108, 139], t: 241, l: [168, 172, 1], toe: 170, a: [64, 100, -1] }], b: [post([64, 40], [64, 180])], f: [(c) => disc('hub', c.h, 5)],
    s: ['Hang under a low bar with your body straight and heels down.', 'Pull your chest up to the bar.', 'Lower yourself slowly until your arms are straight.'],
    w: 'don’t let your hips sag. Bend your knees to make it easier.' },
  back_extension: { p: [{ h: [92, 108], t: 58, l: [48, 160, 1], toe: 60, a: [9, 10, -1, 1] }, { h: [92, 108], t: 138, l: [48, 160, 1], toe: 60, a: [9, 10, -1, 1] }], b: [() => line('pad', [84, 134], [104, 112]) + line('frame', [94, 124], [94, 180]) + line('frame', [30, 180], [150, 180]), post([38, 164], [94, 180])],
    s: ['Set the pad just below your hips and cross your arms.', 'Bend forward at your hips with a flat back.', 'Squeeze your backside to come up until your body is straight.'],
    w: 'stop when you are straight. Don’t bend backward at the top.' },

  // Front of the legs
  squat: { p: [arm(STAND, ON_BACK), arm(LOW, ON_BACK)], f: [bar(12)],
    s: ['Rest the bar on your upper back, feet shoulder width apart.', 'Sit down and back with your chest up.', 'Push through your whole foot to stand up.'],
    w: 'don’t let your knees fall inward or your heels lift. Set the safety bars before you start.' },
  goblet: { p: [arm(STAND, [16, 12, -1, 1]), arm({ ...LOW, t: 160 }, [16, 12, -1, 1])], f: [bells(0)],
    s: ['Hold one weight against your chest with both hands.', 'Sit down between your knees with your chest up.', 'Push through your whole foot to stand up.'],
    w: 'don’t let the weight pull you forward. Keep it close.' },
  split_squat: { p: [{ h: [88, 110], t: 175, l: [116, 176, 1], L: [44, 146, 1], toe: 90, a: [2, 2] }, { h: [84, 138], t: 168, l: [116, 176, 1], L: [44, 146, 1], toe: 90, a: [2, 2] }], b: [seat(14, 54, 156)],
    s: ['Put the top of your back foot on a bench behind you.', 'Lower straight down until your front thigh is about level.', 'Push through your front foot to stand up. Do both sides.'],
    w: 'if you wobble, step your front foot out a little to the side.' },
  leg_press: { up: 10, p: [{ h: [70, 150], t: 230, n: 215, l: [120, 106, 1], toe: 215, a: [80, 158, -1] }, { h: [70, 150], t: 230, n: 215, l: [97, 126, 1], toe: 215, a: [80, 158, -1] }], b: [pad(30), (c) => line('frame', [78, 176], [176, 90])], f: [(c) => line('pad', move(c.f, -10, -24), move(c.f, 14, 14))],
    s: ['Sit back with your feet shoulder width apart on the plate.', 'Lower the plate slowly until your knees are well bent.', 'Push back up through your whole foot.'],
    w: 'don’t snap your knees straight, and don’t let your backside lift off the seat.' },
  front_squat: { p: [arm(STAND, [80, 256]), arm({ ...LOW, t: 162 }, [80, 256])], f: [bar(11)],
    s: ['Rest the bar on the front of your shoulders, elbows high.', 'Sit straight down with your chest up.', 'Push through your whole foot to stand up.'],
    w: 'don’t let your elbows drop. The bar will roll forward.' },
  hack_squat: { p: [{ h: [82, 110], t: 200, l: [112, 172, 1], a: [10, -2, -1, 1] }, { h: [100, 146], t: 200, l: [112, 172, 1], a: [10, -2, -1, 1] }], b: [() => line('frame', [44, 26], [120, 180]), (c) => line('pad', at(at(c.hip, 200, 0), 290, 13), at(at(c.hip, 200, 60), 290, 13))],
    s: ['Lean back on the pad with your feet shoulder width apart.', 'Lower slowly until your thighs are about level.', 'Push through your whole foot to stand back up.'],
    w: 'keep your lower back on the pad at the bottom.' },
  smith_squat: { p: [arm({ ...STAND, l: [104, 176, 1], L: [97, 176, 1] }, ON_BACK), arm({ h: [82, 142], t: 166, l: [104, 176, 1], L: [97, 176, 1] }, ON_BACK)], b: [post([85, 6], [85, 180])], f: [bar(12)],
    s: ['Rest the bar on your upper back, feet slightly in front of you.', 'Sit straight down until your thighs are about level.', 'Push through your whole foot to stand up.'],
    w: 'set the safety stops just below your lowest point before you start.' },
  bw_squat: { p: [arm(STAND, [6, 12]), arm(LOW, [84, 88])],
    s: ['Stand with your feet shoulder width apart.', 'Sit down and back, arms forward for balance.', 'Push through your whole foot to stand up.'],
    w: 'don’t let your heels lift. Go only as low as you can with them down.' },
  leg_extension: { p: [{ h: [72, 128], t: 192, l: [90, 5], a: [80, 134, -1] }, { h: [72, 128], t: 192, l: [90, 84], a: [80, 134, -1] }], b: [seat(54, 100, 145), pad(6, false)], f: [roller],
    s: ['Sit with your knees at the edge of the seat and the pad on your shins.', 'Straighten your legs.', 'Pause, then lower slowly.'],
    w: 'don’t kick the weight up. Go slow and use less.' },
  lunge: { p: [{ h: [54, 107], t: 180, l: [55, 176, 1], L: [48, 176, 1], a: [2, 4] }, { h: [96, 136], t: 178, l: [128, 176, 1], L: [48, 168, 1], a: [2, 4] }],
    s: ['Stand tall, then take a big step forward.', 'Lower until your back knee almost touches the floor.', 'Push through your front foot and step into the next one.'],
    w: 'don’t take tiny steps. Your front heel should stay down.' },
  step_up: { p: [{ h: [84, 110], t: 170, l: [122, 152, 1], L: [80, 176, 1], a: [2, 6] }, { h: [120, 84], t: 180, l: [122, 152, 1], L: [114, 152, 1], a: [2, 6] }], b: [solid(100, 170, 157)],
    s: ['Put your whole foot on a sturdy box or bench.', 'Push through that foot to stand up on it.', 'Step down slowly. Do both sides.'],
    w: 'don’t bounce off your back foot. Let the top leg do the work.' },

  // Back of the legs
  deadlift: { p: [{ h: [68, 132], t: 120, l: [92, 176, 1], L: [87, 176, 1], a: [101, 159, -1] }, { h: [92, 107], t: 180, l: [92, 176, 1], L: [87, 176, 1], a: [98, 112, -1] }], f: [bar(17)],
    s: ['Stand with the bar over the middle of your feet, then bend down and hold it.', 'Flat back, chest up, then push the floor away to stand.', 'Lower it the same way, close to your legs.'],
    w: 'don’t round your back or jerk the bar off the floor.' },
  rdl: { p: [arm({ ...STAND, h: [92, 107], l: [92, 176, 1], L: [85, 176, 1] }, [98, 112, -1]), arm(HINGE, [101, 148, -1])], f: [bar()],
    s: ['Stand tall holding the bar, knees slightly bent.', 'Push your hips back and slide the bar down your legs.', 'When the backs of your legs feel tight, stand back up.'],
    w: 'don’t round your back to reach lower. Stop at the stretch.' },
  db_rdl: { p: [arm({ ...STAND, h: [92, 107], l: [92, 176, 1], L: [85, 176, 1] }, [98, 112, -1]), arm(HINGE, [101, 148, -1])], f: [endOn],
    s: ['Stand tall with the weights in front of your legs.', 'Push your hips back and lower the weights close to your legs.', 'When the backs of your legs feel tight, stand back up.'],
    w: 'this is not a squat. Your hips go back, not down.' },
  leg_curl: { p: [{ h: [88, 122], t: 90, l: [-90, -90], a: [142, 146, -1] }, { h: [88, 122], t: 90, l: [-90, -178], a: [142, 146, -1] }], b: [() => line('frame', [70, 137], [70, 180]) + line('frame', [128, 137], [128, 180]) + line('pad', [56, 137], [150, 137])], f: [(c) => disc('pad-end', at(c.f, c.lowLeg - 90, 8), 6)],
    s: ['Set the pad just above your heels. Some machines have you sit instead.', 'Bend your knees to pull the pad toward your backside.', 'Let it go back slowly.'],
    w: 'don’t let your hips lift to help. Use less weight.' },
  sumo_deadlift: { v: 'f', p: [{ h: [100, 141], t: 180, len: 30, hd: 4, l: [150, 176, 1], a: [111, 158, -1] }, { h: [100, 118], t: 180, len: 44, l: [150, 176, 1], a: [111, 124, -1] }], f: [frontBar(76, 16)],
    s: ['Stand wide with your toes turned out and hold the bar between your legs.', 'Chest up, push your knees out and stand up.', 'Lower the bar slowly the same way.'],
    w: 'don’t let your knees fall inward. Push them out over your toes.' },
  good_morning: { p: [arm({ ...STAND, h: [92, 107], l: [92, 176, 1], L: [85, 176, 1] }, ON_BACK), arm({ ...HINGE, t: 112 }, ON_BACK)], f: [bar(12)],
    s: ['Rest a light bar on your upper back, knees slightly bent.', 'Push your hips back and lean forward with a flat back.', 'When the backs of your legs feel tight, stand back up.'],
    w: 'start with an empty bar and never round your back. Set the safety bars first.' },

  // Backside
  hip_thrust: { p: [{ h: [91, 160], t: 233, n: 236, l: [135, 176, 1], a: [91, 147, -1] }, { h: [98, 131], t: 267, n: 246, l: [135, 176, 1], a: [98, 118, -1] }], b: [() => line('pad', [24, 146], [60, 146]) + line('frame', [42, 148], [42, 180])], f: [hipBar],
    s: ['Rest your upper back on a bench with the bar over your hips.', 'Push through your heels and lift your hips.', 'Squeeze at the top until your body is level, then lower slowly.'],
    w: 'don’t arch your lower back. Keep your chin tucked. Use a pad under the bar.' },
  glute_bridge: { p: [{ h: [88, 167], t: 270, n: 270, l: [126, 174, 1], a: [88, 88] }, { h: [84, 142], t: 300, n: 270, l: [126, 174, 1], a: [70, 88] }],
    s: ['Lie on your back with your knees bent and feet flat.', 'Push through your heels and lift your hips.', 'Squeeze at the top, then lower slowly.'],
    w: 'don’t arch your lower back. Stop when your body is straight.' },
  kb_swing: { p: [arm(HINGE, [-34, -34]), arm({ ...STAND, h: [92, 107], l: [92, 176, 1], L: [85, 176, 1] }, [84, 84])], f: [kettle],
    s: ['Push your hips back and swing the weight between your legs.', 'Snap your hips forward to stand up tall.', 'Let the weight float to chest height, then guide it back down.'],
    w: 'your hips do the work, not your arms. Keep your back flat and don’t squat.' },
  hip_abduction: { v: 'f', p: [{ h: [100, 107], t: 180, l: [22, -6], a: [128, 113, 1] }, { h: [100, 107], t: 180, l: [62, 8], a: [128, 113, 1] }], b: [seat(74, 126, 123)], f: [(c) => disc('pad-end', move(c.k, 8, -2), 7) + disc('pad-end', move(c.K, -8, -2), 7)],
    s: ['Sit tall with the pads on the outside of your knees.', 'Push your knees apart.', 'Pause, then close them slowly.'],
    w: 'don’t let the weights slam together between reps.' },
  kickback: { p: [{ h: [92, 110], t: 155, l: [18, -12], L: [88, 176, 1], a: [148, 90, -1] }, { h: [92, 110], t: 150, l: [-38, -44], L: [88, 176, 1], a: [148, 90, -1] }], b: [post([176, 6], [176, 180]), post([148, 92], [176, 92]), (c) => line('cable', [176, 172], c.f)],
    s: ['Strap the cable to your ankle and hold the machine.', 'Push your leg back and squeeze your backside.', 'Bring it back slowly. Do both sides.'],
    w: 'don’t arch your back to kick higher. A small move is enough.' },

  // Arms
  curl: { p: two(STAND, [0, 12], [8, 150]), f: [endOn],
    s: ['Stand tall with a weight in each hand, palms forward.', 'Curl the weights up without moving your elbows.', 'Lower slowly until your arms are straight.'],
    w: 'don’t swing your body to lift the weight.' },
  tricep_push: { p: two({ ...STAND, t: 172 }, [4, 112], [2, 8]), b: [cable(136, 10)], f: [handle],
    s: ['Stand close to the cable with your elbows at your sides.', 'Push down until your arms are straight.', 'Let it come up slowly to chest height.'],
    w: 'keep your elbows still. Only your lower arms should move.' },
  barbell_curl: { p: two(STAND, [0, 12], [8, 150]), f: [bar(12)],
    s: ['Stand tall and hold the bar with your palms forward.', 'Curl it up without moving your elbows.', 'Lower slowly until your arms are straight.'],
    w: 'don’t lean back. If you have to, use less weight.' },
  hammer_curl: { p: two(STAND, [0, 12], [8, 150]), f: [(c) => bell(c.h, c.lowArm + 90)],
    s: ['Hold the weights with your palms facing each other.', 'Curl them up, keeping your thumbs on top.', 'Lower slowly until your arms are straight.'],
    w: 'keep your elbows by your sides. Don’t swing.' },
  preacher_curl: { p: two({ ...SIT, t: 168 }, [48, 52], [48, 160]), b: [seat(56, 90, 148), () => line('pad', [92, 104], [122, 131]) + line('frame', [112, 124], [112, 180])], f: [bar(11)],
    s: ['Sit with the backs of your arms flat on the pad.', 'Curl the weight up toward your shoulders.', 'Lower slowly until your arms are almost straight.'],
    w: 'don’t drop the weight at the bottom. That can strain your elbows.' },
  cable_curl: { p: two(STAND, [0, 22], [8, 145]), b: [cable(170, 170)], f: [handle],
    s: ['Set the cable low and stand tall with your elbows at your sides.', 'Curl the handle up toward your shoulders.', 'Lower it slowly until your arms are straight.'],
    w: 'don’t let the cable pull your elbows forward.' },
  skull_crusher: { p: two(LIE, [182, 180], [188, 282]), b: [pad()], f: [bar(10)],
    s: ['Lie down and hold the bar over your chest with straight arms.', 'Bend only your elbows to lower it toward your forehead.', 'Straighten your arms to press it back up.'],
    w: 'go slow and light, the bar is over your face. Keep your elbows pointing up, not out.' },
  tricep_ext: { over: 1, up: 16, p: two(STAND, [176, 180], [172, 308]), f: [upright],
    s: ['Hold one weight over your head with both hands.', 'Bend your elbows to lower it behind your head.', 'Straighten your arms to lift it back up.'],
    w: 'don’t arch your back. Keep your belly tight and elbows close.' },
  wrist_curl: { p: [{ h: [72, 134], t: 152, l: [112, 176, 1], L: [106, 176, 1], a: [111, 130, -1], tilt: 25 }, { h: [72, 134], t: 152, l: [112, 176, 1], L: [106, 176, 1], a: [111, 130, -1], tilt: 150 }], b: [seat(52, 86, 150)], f: [(c) => line('fist', c.h, at(c.h, c.tilt, 9)) + bell(at(c.h, c.tilt, 11), c.tilt + 90)],
    s: ['Sit and rest your lower arms on your thighs, palms up.', 'Curl only your wrists up.', 'Lower slowly and let your wrists open.'],
    w: 'keep your arms still on your legs. This one needs very little weight.' },

  // Lower legs
  calf_raise: { p: [arm({ ...STAND, toe: 90 }, [3, 5]), arm({ h: [95, 95], t: 180, l: [95, 164, 1], L: [88, 164, 1], toe: 40 }, [3, 5])],
    s: ['Stand tall with your feet hip width apart.', 'Push up onto your toes as high as you can.', 'Pause, then lower your heels slowly.'],
    w: 'don’t bounce. Pause at the top so your calves do the work.' },
  seated_calf: { p: [{ h: [68, 134], t: 180, l: [104, 173, 1], L: [98, 173, 1], toe: 90, a: [99, 126, -1] }, { h: [68, 134], t: 180, l: [104, 162, 1], L: [98, 162, 1], toe: 40, a: [99, 118, -1] }], b: [seat(48, 84, 150)], f: [(c) => line('pad', move(c.k, -9, -10), move(c.k, 9, -10)) + disc('plate', move(c.k, 20, -14), 10)],
    s: ['Sit with the pad on your thighs and the balls of your feet on the step.', 'Push your heels up as high as you can.', 'Lower slowly until you feel a stretch.'],
    w: 'don’t bounce at the bottom.' },

  // Belly
  plank: { hold: 1, p: [{ h: [92, 153], t: 100, l: [22, 167, 1], toe: 0, a: [0, 90] }],
    s: ['Rest on your lower arms with your elbows under your shoulders.', 'Make one straight line from head to heels and hold still.', 'Type the seconds you held in the Reps box.'],
    w: 'don’t let your hips sag or hold your breath.' },
  hanging_leg: { over: 1, up: 10, p: [{ h: [95, 97], t: 180, l: [2, -6], a: [180, 180] }, { h: [97, 97], t: 184, l: [108, 8], a: [178, 180] }], b: [(c) => line('frame', [95, 3], [95, -7]) + disc('hub', [95, 3], 5)],
    s: ['Hang from the bar with straight arms.', 'Lift your knees up toward your chest.', 'Lower them slowly without swinging.'],
    w: 'don’t swing. Stop fully at the bottom before the next rep.' },
  crunch: { p: [arm(FLOOR, [2, -17, -1, 1]), arm({ ...FLOOR, t: 246 }, [2, -17, -1, 1])],
    s: ['Lie on your back with your knees bent, hands by your ears.', 'Lift your shoulders off the floor by tightening your belly.', 'Lower slowly.'],
    w: 'don’t pull on your head. Leave space under your chin.' },
  situp: { p: [arm(FLOOR, [9, 10, -1, 1]), arm({ ...FLOOR, t: 192 }, [9, 10, -1, 1])],
    s: ['Lie on your back with your knees bent and arms crossed.', 'Tighten your belly and sit all the way up.', 'Lower yourself slowly.'],
    w: 'don’t throw your arms or jerk your neck to get up.' },
  cable_crunch: { p: [{ h: [82, 138], t: 168, l: [10, -90], toe: -90, a: [10, -16, -1, 1] }, { h: [80, 138], t: 112, l: [6, -90], toe: -90, a: [10, -16, -1, 1] }], b: [cable(160, 12)],
    s: ['Kneel under the cable and hold the rope beside your head.', 'Curl your chest down toward your knees.', 'Come back up slowly.'],
    w: 'don’t sit back on your heels. Your hips stay still.' },
  russian_twist: { v: 'f', p: [{ h: [100, 137], t: 180, turn: 0.9, len: 40, l: [76, -36], a: [126, 127, 1], A: [120, 131, -1] }, { h: [100, 137], t: 180, turn: -0.9, len: 40, l: [76, -36], a: [80, 131, 1], A: [74, 127, -1] }], f: [(c) => disc('plate', mix(c.h, c.H, 0.5), 9)],
    s: ['Sit with your knees bent and lean back a little.', 'Turn your chest and hands to one side.', 'Turn to the other side. Left and right is one rep.'],
    w: 'don’t round your back. Turn your chest, not only your arms.' },
  leg_raise: { p: [{ h: [98, 166], t: 270, l: [90, 90], a: [88, 90] }, { h: [98, 166], t: 270, l: [172, 176], a: [88, 90] }],
    s: ['Lie on your back with your legs straight and arms by your sides.', 'Lift your legs until they point up.', 'Lower them slowly without touching the floor.'],
    w: 'don’t let your lower back lift. Bend your knees if it does.' },
  ab_wheel: { p: [{ h: [72, 139], t: 112, l: [-20, -90], toe: -90, a: [118, 168, -1] }, { h: [91, 155], t: 95, l: [-62, -90], toe: -90, a: [183, 168, -1] }], f: [(c) => disc('plate', c.h, 10) + disc('hub', c.h, 3)],
    s: ['Kneel and hold the wheel under your shoulders.', 'Roll forward slowly, keeping your belly tight.', 'Pull the wheel back to where you started.'],
    w: 'don’t let your back sag. Roll only as far as you can control.' },
  burpee: { over: 1, p: [{ h: [95, 100], t: 180, l: [95, 168, 1], toe: 40, a: [100, 7, -1] }, { h: [78, 146], t: 122, l: [96, 176, 1], toe: 90, a: [126, 172, -1] }, { ...PLANK, a: [134, 178, -1] }],
    s: ['Squat down and put your hands on the floor.', 'Jump or step your feet back into a push-up position.', 'Jump your feet in, stand up and jump with your arms up.'],
    w: 'don’t rush it. Step your feet instead of jumping to make it easier.' },
  farmer_carry: { loop: 1, p: [{ h: [95, 109], t: 180, l: [112, 176, 1], L: [76, 175, 1], a: [3, 3] }, { h: [95, 109], t: 180, l: [78, 175, 1], L: [110, 176, 1], a: [3, 3] }, { h: [95, 109], t: 180, l: [112, 176, 1], L: [76, 175, 1], a: [3, 3] }], f: [bells(90)],
    s: ['Pick up a heavy weight in each hand and stand tall.', 'Walk with short, steady steps.', 'Type the steps you walked in the Reps box.'],
    w: 'don’t lean or shrug. Keep your shoulders down and your belly tight.' },

  // More chest and shoulders
  decline_bench: { p: two({ h: [102, 108], t: 288, l: [98, 22] }, [62, 72, -1], [80, 101, -1]), b: [pad()], f: [(c) => disc('pad-end', at(c.f, c.lowLeg + 90, 8), 6), bar()],
    s: ['Hook your legs in, then lie back with your head lower than your hips.', 'Lower the bar slowly to your lower chest.', 'Press it back up until your arms are straight.'],
    w: 'a missed rep is hard to escape here. Use the safety bars or ask someone to watch.' },
  db_fly: { v: 'f', view: 'Seen from above', p: two({ h: [100, 108], t: 180, l: [124, 146, 0, 117, 134] }, [108, 72, 0, 121, 71], [164, 72, 0, 142, 66]), b: [() => `<rect class="g-box" x="82" y="22" width="36" height="112" rx="8"/>`], f: [bells(0)],
    s: ['Lie down with light weights over your chest, palms facing each other.', 'Open your arms wide with a small bend in your elbows.', 'Bring them back together, like a big hug.'],
    w: 'stop when your chest feels a stretch. Going lower can strain your shoulders.' },
  incline_pushup: { p: [{ h: [95, 124], t: 132, l: [43, 172, 1], toe: 50, a: [142, 141, -1] }, { h: [106, 140], t: 115, l: [43, 172, 1], toe: 50, a: [142, 141, -1] }], b: [solid(130, 182, 146)],
    s: ['Put your hands on a sturdy bench or table, body in one straight line.', 'Lower your chest slowly toward the edge.', 'Push away until your arms are straight.'],
    w: 'don’t let your hips sag. The higher your hands, the easier it is.' },
  knee_pushup: { p: [{ h: [88, 151], t: 122, l: [-58, -112], toe: -112, a: [128, 178, -1] }, { h: [91, 164], t: 101, l: [-79, -112], toe: -112, a: [128, 178, -1] }],
    s: ['Kneel with your hands just wider than your shoulders.', 'Lower your chest slowly, straight from knees to head.', 'Push the floor away until your arms are straight.'],
    w: 'don’t bend at your hips. Your whole body moves together.' },
  push_press: { v: 'f', up: 10, p: [{ h: [100, 104], t: 180, l: [111, 174, 1], a: [125, 58, -1] }, { h: [100, 111], t: 180, l: [111, 174, 1], a: [125, 64, -1] }, { h: [100, 104], t: 180, l: [111, 174, 1], a: [123, 12, -1] }], f: [frontBar()],
    s: ['Hold the bar at your shoulders with your belly tight.', 'Bend your knees a little, straight down, with your chest up.', 'Stand up fast and press the bar overhead in one move.'],
    w: 'don’t lean forward when you dip. Keep it short and straight down.' },
  cable_lat_raise: { v: 'f', p: [arm(FRONT, [-14, -10], { A: [-38, 40] }), arm(FRONT, [86, 84], { A: [-38, 40] })], b: [cable(22, 168)], f: [handle],
    s: ['Set the cable low and hold it with the hand farther away.', 'Lift your arm out to the side, elbow slightly bent.', 'Stop at shoulder height, then lower slowly. Do both sides.'],
    w: 'don’t lean away from the cable to help.' },

  // More back
  straight_arm: { p: two({ ...STAND, h: [86, 108], t: 163 }, [122, 126], [14, 18]), b: [cable(180, 14)], f: [handle],
    s: ['Stand facing the cable, lean forward a little and reach up to the bar.', 'Pull it down to your thighs with nearly straight arms.', 'Let it rise slowly to about eye level.'],
    w: 'don’t bend your elbows to finish. Use less weight instead.' },
  chest_row: { p: two({ h: [78, 126], t: 128, l: [36, 173, 1], toe: 60 }, [115, 148, -1], [93, 122, -1]), b: [() => line('frame', [104, 124], [104, 180]) + line('pad', [84, 140], [128, 105])], f: [bells(90)],
    s: ['Lie with your chest on a sloped bench, arms hanging.', 'Pull the weights up beside your ribs, elbows going back.', 'Lower slowly until your arms are straight.'],
    w: 'don’t lift your chest off the bench to help.' },
  superman: { over: 1, p: [{ h: [97, 167], t: 90, l: [-90, -90], toe: -90, a: [90, 90] }, { h: [97, 167], t: 104, n: 98, l: [-102, -104], toe: -100, a: [106, 108] }],
    s: ['Lie on your belly with your arms and legs straight out.', 'Lift your arms, chest and legs a little off the floor.', 'Pause, then lower slowly.'],
    w: 'don’t throw your head back. Keep looking at the floor.' },

  // More legs
  reverse_lunge: { p: [{ h: [98, 107], t: 180, l: [102, 176, 1], L: [94, 176, 1], a: [2, 4] }, { h: [74, 136], t: 176, l: [102, 176, 1], L: [26, 168, 1], a: [2, 4] }],
    s: ['Stand tall, then take a big step back.', 'Lower until your back knee almost touches the floor.', 'Push through your front foot to stand up. Do both sides.'],
    w: 'don’t push off your back foot. Keep your front heel down.' },
  wall_sit: { hold: 1, p: [{ h: [64, 141], t: 180, l: [90, 0], a: [88, 133, -1] }], b: [solid(30, 50, 24)],
    s: ['Lean your back flat against a wall and step your feet out.', 'Slide down until your thighs are level and hold still.', 'Type the seconds you held in the Reps box.'],
    w: 'don’t push on your legs with your hands or hold your breath.' },
  single_rdl: { p: [{ h: [92, 107], t: 180, l: [2, -8], L: [90, 176, 1], a: [4, 6] }, { h: [84, 110], t: 101, l: [-80, -82], L: [90, 176, 1], a: [2, 0] }], f: [endOn],
    s: ['Stand on one leg with your knee slightly bent.', 'Lean forward at your hips while your other leg goes back.', 'Squeeze your backside to stand back up. Do both sides.'],
    w: 'don’t let your hips twist open. Touch a wall if you wobble.' },
  hex_deadlift: { p: [{ h: [68, 137], t: 138, l: [90, 176, 1], L: [85, 176, 1], a: [92, 153, -1] }, { h: [90, 107], t: 180, l: [90, 176, 1], L: [85, 176, 1], a: [92, 112, -1] }], f: [(c) => disc('plate', move(c.h, 0, 9), 16) + line('bar', move(c.h, -6, 0), move(c.h, 6, 0))],
    s: ['Stand in the middle of the bar, bend down and hold the handles.', 'Flat back, chest up, then push the floor away to stand.', 'Lower it slowly the same way.'],
    w: 'don’t round your back or let your knees fall inward.' },
  pull_through: { p: [arm({ ...HINGE, h: [84, 112], l: [106, 176, 1], L: [99, 176, 1] }, [-42, -42]), arm({ ...STAND, h: [106, 107], l: [106, 176, 1], L: [99, 176, 1] }, [6, 8])], b: [cable(16, 160)],
    s: ['Face away from a low cable and hold the rope between your legs.', 'Push your hips back with a flat back and soft knees.', 'Squeeze your backside to stand up tall.'],
    w: 'don’t pull with your arms. Your hips do the work.' },
  single_bridge: { p: [{ h: [88, 167], t: 270, n: 270, l: [118, 116], L: [126, 174, 1], a: [88, 88] }, { h: [84, 142], t: 300, n: 270, l: [120, 118], L: [126, 174, 1], a: [70, 88] }],
    s: ['Lie on your back with one foot flat and the other leg straight.', 'Push through your heel and lift your hips.', 'Squeeze at the top, then lower slowly. Do both sides.'],
    w: 'don’t let one hip drop. If it does, use both legs.' },
  hip_adduction: { v: 'f', p: [{ h: [100, 107], t: 180, l: [62, 8], a: [128, 113, 1] }, { h: [100, 107], t: 180, l: [24, -6], a: [128, 113, 1] }], b: [seat(74, 126, 123)], f: [(c) => disc('pad-end', move(c.k, -9, 5), 6) + disc('pad-end', move(c.K, 9, 5), 6)],
    s: ['Sit tall with the pads on the inside of your knees.', 'Squeeze your knees together.', 'Pause, then open slowly.'],
    w: 'don’t start wider than feels comfortable.' },

  // More arms
  concentration_curl: { p: two({ h: [70, 134], t: 146, l: [116, 176, 1], L: [108, 176, 1], A: [112, 138, -1] }, [22, 12], [22, 152]), b: [seat(52, 86, 150)], f: [endOn],
    s: ['Sit and rest the back of one arm on the inside of your thigh.', 'Curl the weight up toward your shoulder.', 'Lower slowly until your arm is straight. Do both sides.'],
    w: 'don’t lean back or let your arm leave your leg.' },
  incline_curl: { p: two({ h: [88, 138], t: 216, l: [126, 176, 1], L: [118, 176, 1] }, [0, 8], [4, 146]), b: [pad()], f: [endOn],
    s: ['Lie back on a sloped bench and let your arms hang, palms forward.', 'Curl the weights up without moving your elbows.', 'Lower slowly until your arms are straight.'],
    w: 'go lighter than your normal curl. Don’t let your shoulders roll forward.' },
  tri_kickback: { p: two({ h: [75, 112], t: 101, l: [80, 176, 1], L: [60, 176, 1], A: [130, 146, -1] }, [-82, 4], [-82, -84]), b: [seat(106, 176, 152)], f: [(c) => bell(c.h, c.lowArm + 90)],
    s: ['Put one hand on a bench, back flat, elbow up by your side.', 'Straighten your arm behind you.', 'Bend it back slowly, moving only your lower arm. Do both sides.'],
    w: 'don’t swing the weight or let your elbow drop.' },
  bench_dip: { p: [{ h: [90, 127], t: 184, l: [142, 173, 1], toe: 130, a: [72, 128, -1] }, { h: [92, 149], t: 180, l: [142, 173, 1], toe: 130, a: [72, 128, -1] }], b: [solid(30, 76, 133)],
    s: ['Hold the edge of a sturdy bench behind you, hips just in front of it.', 'Bend your elbows straight back to lower yourself.', 'Push back up until your arms are straight.'],
    w: 'stop when your upper arms are level with the floor. Stop if your shoulders pinch.' },

  // More belly and whole body
  side_plank: { hold: 1, face: 1, p: [{ h: [92, 152], t: 106, l: [26, 169, 1], toe: 0, a: [142, 176, 0, 134, 164], A: [178, 180] }],
    s: ['Lie on your side and rest on one lower arm, elbow under your shoulder.', 'Lift your hips into one straight line and hold still.', 'Type the seconds you held in the Reps box. Do both sides.'],
    w: 'don’t let your hips drop. Too hard? Put your lower knee down.' },
  mountain_climber: { p: [{ ...PLANK, L: [112, 166, 1] }, { ...PLANK, l: [112, 166, 1], L: [28, 168, 1] }],
    s: ['Start at the top of a push-up.', 'Bring one knee toward your chest.', 'Switch legs. Left and right is one rep.'],
    w: 'don’t bounce your hips up. Slow down if they lift.' },
  bicycle_crunch: { p: [{ h: [98, 166], t: 248, l: [192, 96], L: [102, 100], a: [2, -17, -1, 1] }, { h: [98, 166], t: 248, l: [102, 100], L: [192, 96], a: [2, -17, -1, 1] }],
    s: ['Lie on your back, hands by your ears, shoulders off the floor.', 'Bring one knee in and turn your opposite elbow toward it.', 'Switch sides slowly. Left and right is one rep.'],
    w: 'don’t pull on your neck or rush. Slow makes your abs do more of the work.' },
  dead_bug: { p: [{ h: [102, 167], t: 270, l: [98, 94], L: [180, 90], a: [180, 180], A: [262, 262] }, { h: [102, 167], t: 270, l: [180, 90], L: [180, 90], a: [180, 180], A: [180, 180] }, { h: [102, 167], t: 270, l: [180, 90], L: [98, 94], a: [262, 262], A: [180, 180] }],
    s: ['Lie on your back with your arms up and knees over your hips.', 'Lower one arm and the opposite leg toward the floor.', 'Bring them back and switch. Left and right is one rep.'],
    w: 'keep your lower back flat on the floor. If it lifts, don’t reach as far.' },
  bird_dog: { p: [{ h: [93, 136], t: 99, l: [0, -90], L: [-86, -88], toe: -90, a: [96, 98], A: [2, 4] }, { h: [93, 136], t: 99, l: [0, -90], L: [0, -90], toe: -90, a: [2, 4], A: [2, 4] }, { h: [93, 136], t: 99, l: [-86, -88], L: [0, -90], toe: -90, a: [2, 4], A: [96, 98] }],
    s: ['Start on your hands and knees with a flat back.', 'Reach one arm forward and the opposite leg back.', 'Bring them in and switch. Left and right is one rep.'],
    w: 'don’t arch your back or lift your leg higher than your body.' },
  jumping_jack: { v: 'f', up: 6, hop: 13, p: [{ h: [100, 105], t: 180, l: [4, 1], a: [8, 6] }, { h: [100, 108], t: 180, l: [24, 22], a: [148, 162] }],
    s: ['Stand tall with your arms by your sides.', 'Jump your feet apart and swing your arms overhead.', 'Jump back to where you started.'],
    w: 'land softly on bent knees. To make it easier, step instead of jump.' },

  // More for every level: chest, shoulders and back
  wall_pushup: { p: [{ h: [78, 108], t: 165, l: [60, 176, 1], a: [137, 78, -1] }, { h: [92, 114], t: 153, l: [60, 176, 1], a: [137, 78, -1] }], b: [solid(141, 162, 14)],
    s: ['Stand an arm’s length from a wall, hands flat at chest height.', 'Bend your elbows and bring your chest toward the wall.', 'Push away until your arms are straight.'],
    w: 'keep your body in one straight line. Step your feet back to make it harder.' },
  decline_pushup: { p: [{ h: [100, 131], t: 91, l: [30, 132, 1], L: [27, 132, 1], toe: 0, a: [144, 178, -1] }, { h: [98.5, 146], t: 78, l: [30, 132, 1], L: [27, 132, 1], toe: 0, a: [144, 178, -1] }], b: [solid(8, 46, 149)],
    s: ['Put your feet on a bench and your hands on the floor, body straight.', 'Lower slowly until your chest is close to the floor.', 'Push the floor away until your arms are straight.'],
    w: 'don’t let your hips sag. Learn the normal push-up first.' },
  floor_press: { p: two(FLOOR, [50, 117, 0, 49, 142], [60, 147, 0, 60, 171]), f: [endOn],
    s: ['Lie on the floor with your knees bent, weights over your chest.', 'Lower them slowly until your upper arms touch the floor.', 'Press up until your arms are straight.'],
    w: 'let your arms touch down softly. Don’t bang your elbows on the floor.' },
  pullover: { p: two({ ...LIE, h: [112, 118], l: [147, 176, 1], L: [139, 176, 1] }, [182, 180], [226, 240]), b: [pad()], f: [upright],
    s: ['Lie on a bench and hold one weight over your chest with both hands.', 'Lower it slowly behind your head, elbows slightly bent.', 'Stop when you feel a stretch, then bring it back up.'],
    w: 'start light, and don’t let your back arch to reach further.' },
  landmine_press: { p: two({ h: [38, 107], t: 170, l: [44, 176, 1], L: [28, 176, 1] }, [58, 79, -1], [90, 43, -1]), f: [(c) => line('bar', [192, 176], c.h) + disc('plate', mix([192, 176], c.h, 0.84), 13) + disc('hub', [192, 176], 4)],
    s: ['Hold the end of the bar at your chest with both hands.', 'Press it up and forward until your arms are straight.', 'Lower it slowly back to your chest.'],
    w: 'don’t arch your lower back to finish a rep. Use less weight instead.' },
  thruster: { up: 10, p: [arm(STAND, [40, 190]), arm({ ...LOW, t: 162 }, [40, 190]), arm(STAND, [178, 180])], f: [endOn],
    s: ['Stand with the weights at your shoulders.', 'Sit down into a squat with your chest up.', 'Stand up fast and press the weights overhead in one move.'],
    w: 'don’t lean back as you press. Start light, this one is tiring.' },
  reverse_pec: { v: 'f', p: two(FRONT_SIT, [107, 90, 0, 131, 87], [162, 90, 0, 141, 84]), b: [frontSeat], f: [() => line('frame', [100, 116], [100, 180]) + line('pad', [100, 86], [100, 116]), (c) => handle(c) + line('bar', move(c.H, 0, -7), move(c.H, 0, 7))],
    s: ['Sit facing the pad with your chest against it, holding the handles.', 'Open your arms wide, elbows slightly bent.', 'Let the handles come back together slowly.'],
    w: 'don’t shrug. You should feel it behind your shoulders, not in your neck.' },
  shoulder_tap: { p: [{ ...PLANK, a: [146, 140, 1], A: [138, 178, -1] }, { ...PLANK, a: [138, 178, 1], A: [138, 178, -1] }, { ...PLANK, a: [138, 178, 1], A: [146, 140, -1] }],
    s: ['Start at the top of a push-up with your feet wide.', 'Lift one hand and tap the opposite shoulder.', 'Put it down and do the other side.'],
    w: 'keep your hips still. Too hard? Put your knees down.' },
  handstand: { hold: 1, up: 14, p: [{ h: [102, 84], t: 4, l: [187, 187], toe: 200, a: [1, 1] }], b: [solid(62, 83, -8)],
    s: ['Start in a push-up with your feet against a wall, then walk them up.', 'Walk your hands in only as far as you can control, arms straight.', 'Hold, then walk back down slowly. Write the seconds under Reps.'],
    w: 'come down while you still have strength left. Clear the space around you first.' },
  close_pulldown: { p: two(SIT, [86, 42, -1], [90, 92, -1]), b: [seat(56, 90, 148), post([92, 6], [160, 6], [160, 180]), (c) => line('cable', [92, 6], c.h)], f: [handle],
    s: ['Sit with your legs under the pad and hold the narrow handle.', 'Pull it down to your upper chest, elbows close to your sides.', 'Let it rise slowly until your arms are straight.'],
    w: 'don’t rock back to get the weight moving. Use less weight instead.' },
  rack_pull: { p: [{ h: [70, 118], t: 130, l: [92, 176, 1], L: [87, 176, 1], a: [101, 139, -1] }, { h: [92, 107], t: 180, l: [92, 176, 1], L: [87, 176, 1], a: [98, 112, -1] }], b: [post([124, 30], [124, 180]), post([90, 144], [124, 144])], f: [bar(16)],
    s: ['Set the bar on the rack at about knee height and stand close to it.', 'Keep your back flat and push your hips forward to stand up.', 'Lower the bar slowly back to the rack.'],
    w: 'don’t round your back, and don’t lean back at the top. Just stand tall.' },
  renegade_row: { p: [{ ...PLANK, a: [138, 173, -1], A: [134, 173, -1] }, { ...PLANK, a: [114, 144, -1], A: [134, 173, -1] }], b: [(c) => bell(c.H, 90)], f: [(c) => bell(c.h, 90)],
    s: ['Start at the top of a push-up, holding weights that won’t roll.', 'Pull one weight up to your hip while the other arm holds you.', 'Lower it slowly, then do the other side.'],
    w: 'don’t twist your hips. Set your feet wide and go light.' },
  dead_hang: { v: 'f', up: 32, hold: 1, p: [{ h: [100, 95], t: 180, l: [4, -6], a: [126, 2, -1] }], b: [post([30, 2], [170, 2])],
    s: ['Hold a bar with your hands about shoulder width apart.', 'Hang with straight arms and breathe normally.', 'Step down before your grip gives out. Write the seconds under Reps.'],
    w: 'use a box to get on and off. Don’t jump up or drop down.' },

  // More for every level: legs
  chair_squat: { p: [arm({ ...STAND, l: [98, 176, 1], L: [91, 176, 1] }, [6, 12]), arm({ h: [64, 134], t: 163, l: [98, 176, 1], L: [91, 176, 1] }, [84, 88])], b: [seat(44, 82, 150), () => line('pad', [42, 150], [38, 100])],
    s: ['Stand in front of a sturdy chair, feet shoulder width apart.', 'Reach forward and sit down slowly until you touch the seat.', 'Push through your whole foot to stand up.'],
    w: 'don’t drop onto the chair. Put it against a wall so it can’t slide.' },
  db_lunge: { p: [{ h: [54, 107], t: 180, l: [55, 176, 1], L: [48, 176, 1], a: [2, 4] }, { h: [96, 136], t: 178, l: [128, 176, 1], L: [48, 168, 1], a: [2, 4] }], f: [bells(90)],
    s: ['Stand tall with a weight in each hand.', 'Take a long step forward and lower your back knee toward the floor.', 'Push through your front foot to step back. Do both sides.'],
    w: 'don’t let your front knee fall inward. Keep your chest up.' },
  sumo_squat: { v: 'f', p: [{ h: [100, 115], t: 180, l: [140, 176, 1], a: [104, 118, 1] }, { h: [100, 140], t: 180, l: [140, 176, 1], a: [104, 144, 1] }], f: [(c) => bell(move(mix(c.h, c.H, 0.5), 0, 9), 0)],
    s: ['Stand wide with your toes turned out, holding one weight in front.', 'Sit straight down, knees going out over your toes.', 'Push through your whole foot to stand up.'],
    w: 'don’t let your knees fall inward or your chest drop.' },
  lateral_lunge: { v: 'f', p: [{ h: [76, 104], t: 180, len: 44, hd: 0, l: [89, 174, 0, 87, 139], L: [63, 174, -1], a: [20, -100] }, { h: [122, 129], t: 176, len: 38, hd: 4, l: [146, 174, 0, 154, 145], L: [63, 174, -1], a: [20, -100] }],
    s: ['Stand tall with your feet together.', 'Take a big step to the side and sit back into that leg.', 'Push off that foot to stand up again. Do both sides.'],
    w: 'keep your heel down and your other leg straight. Go only as low as feels good.' },
  jump_squat: { p: [arm({ ...LOW, toe: 90 }, [84, 88]), arm({ h: [95, 88], t: 180, l: [97, 156, 1], L: [89, 154, 1], toe: 30 }, [-14, -6])],
    s: ['Sit down into a squat.', 'Jump straight up as high as you can control.', 'Land softly with bent knees and go into the next one.'],
    w: 'don’t land with stiff legs. Stop when your landings get loud.' },
  box_jump: { up: 16, p: [arm({ h: [40, 136], t: 142, l: [60, 176, 1], L: [54, 176, 1], toe: 90 }, [-38, -30]), arm({ h: [92, 88], t: 160, l: [106, 132, 1], L: [100, 132, 1], toe: 90 }, [110, 130]), arm({ h: [120, 96], t: 155, l: [138, 142, 1], L: [131, 142, 1], toe: 90 }, [70, 90]), arm({ h: [136, 73], t: 180, l: [138, 142, 1], L: [131, 142, 1], toe: 90 }, [4, 8])], b: [solid(114, 184, 149)],
    s: ['Stand in front of a sturdy box, bend your knees and swing your arms.', 'Jump up and land softly with your whole foot on the box.', 'Stand up tall, then step down one foot at a time.'],
    w: 'don’t jump back down. Start with a low box and stop when you get tired.' },
  pistol_squat: { p: [{ h: [92, 107], t: 180, l: [92, 176, 1], L: [30, 26], toe: 90, a: [50, 54] }, { h: [72, 145], t: 147, l: [94, 176, 1], L: [92, 92], toe: 90, a: [84, 88] }],
    s: ['Stand on one leg with the other leg out in front of you.', 'Sit down slowly, arms forward for balance.', 'Push through your whole foot to stand up. Do both sides.'],
    w: 'this one is hard. Hold on to something or sit to a chair first, and keep your heel down.' },
  seated_leg_curl: { p: [{ h: [72, 128], t: 192, l: [90, 80], a: [80, 134, -1] }, { h: [72, 128], t: 192, l: [90, -12], a: [80, 134, -1] }], b: [seat(54, 100, 145), pad(6, false)], f: [(c) => disc('pad-end', at(c.f, c.lowLeg - 90, 9), 6)],
    s: ['Sit back with your knees level with the machine’s hinge.', 'Pull your heels down and under you.', 'Let your legs straighten slowly.'],
    w: 'don’t let the weight snap your legs straight.' },
  db_deadlift: { p: [{ h: [66, 138], t: 122, l: [92, 176, 1], L: [87, 176, 1], a: [101, 163, -1] }, { h: [92, 107], t: 180, l: [92, 176, 1], L: [87, 176, 1], a: [98, 112, -1] }], f: [endOn],
    s: ['Hold the weights in front of your legs, feet hip width apart.', 'Bend your hips and knees to lower them, back flat.', 'Push the floor away and stand up tall.'],
    w: 'don’t round your back. Only go as low as you can keep it flat.' },
  sliding_curl: { slide: 1, p: [{ h: [92, 158], t: 282, n: 270, l: [160, 173, 1], toe: 150, a: [80, 88] }, { h: [84, 142], t: 300, n: 270, l: [126, 173, 1], toe: 150, a: [70, 88] }], f: [(c) => line('pad', move(c.f, -9, 8), move(c.f, 9, 8))],
    s: ['Lie down with your heels on a towel or sliders on a smooth floor.', 'Lift your hips and pull your heels toward you.', 'Slide your legs out slowly, hips off the floor.'],
    w: 'too hard? Only do the slow slide out, then rest your hips and start again.' },
  nordic_curl: { p: [{ h: [70, 138], t: 180, l: [0, -90], toe: -90, a: [14, 14, -1, 1] }, { h: [96, 150], t: 132, l: [-48, -90], toe: -90, a: [20, 8, -1, 1] }], b: [() => line('frame', [38, 158], [20, 158], [20, 180])], f: [() => disc('pad-end', [38, 161], 7)],
    s: ['Kneel on something soft with your feet held down by a pad or a friend.', 'Lean forward as slowly as you can, straight from knees to head.', 'Catch yourself with your hands and push back up.'],
    w: 'don’t bend at your hips. This one is hard, so start with only a few.' },
  db_hip_thrust: { p: [{ h: [91, 160], t: 233, n: 236, l: [135, 176, 1], a: [91, 143, -1] }, { h: [98, 131], t: 267, n: 246, l: [135, 176, 1], a: [98, 114, -1] }], b: [() => line('pad', [24, 146], [60, 146]) + line('frame', [42, 148], [42, 180])], f: [(c) => disc('plate', move(c.hip, 0, -18), 8) + disc('hub', move(c.hip, 0, -18), 3)],
    s: ['Rest your upper back on a bench and hold a weight on your hips.', 'Push through your heels and lift until your body is level.', 'Squeeze your backside, then lower slowly.'],
    w: 'don’t arch your lower back at the top. Keep your chin tucked.' },
  donkey_kick: { p: [{ h: [93, 136], t: 99, l: [0, -90], L: [0, -90], toe: -90, a: [2, 4] }, { h: [93, 136], t: 99, l: [-84, -176], L: [0, -90], toe: -90, a: [2, 4] }],
    s: ['Start on your hands and knees with a flat back.', 'Lift one leg behind you, knee bent, foot toward the ceiling.', 'Squeeze your backside, then lower slowly. Do both sides.'],
    w: 'stop when your thigh is level. Don’t arch your back to go higher.' },
  side_leg_raise: { v: 'f', p: [{ ...FRONT, L: [-6, -2], a: [40, -60], A: [56, 104, -1] }, { ...FRONT, l: [40, 38], L: [-6, -2], a: [40, -60], A: [56, 104, -1] }], b: [post([38, 104], [58, 104]), post([42, 104], [42, 180]), post([54, 104], [54, 180])],
    s: ['Stand tall and hold on to something sturdy.', 'Lift one leg out to the side, knee straight.', 'Lower it slowly. Do both sides.'],
    w: 'don’t lean over to lift higher. A small lift is enough.' },

  // More for every level: lower legs
  db_calf: { p: [arm({ ...STAND, toe: 90 }, [3, 5]), arm({ h: [95, 95], t: 180, l: [95, 164, 1], L: [88, 164, 1], toe: 40 }, [3, 5])], f: [bells(90)],
    s: ['Stand tall with a weight in each hand.', 'Push up onto your toes as high as you can.', 'Pause, then lower slowly.'],
    w: 'don’t bounce. Go slow and all the way up.' },
  press_calf: { up: 10, p: [{ h: [72, 150], t: 230, n: 215, l: [122, 107, 1], toe: 238, tilt: 238, a: [82, 158, -1] }, { h: [72, 150], t: 230, n: 215, l: [122, 107, 1], toe: 176, tilt: 176, a: [82, 158, -1] }], b: [pad(30), () => line('frame', [84, 176], [186, 84])], f: [(c) => { const tip = at(at(c.f, c.tilt, 9), 131, 10); return line('pad', at(tip, 221, 20), at(tip, 41, 20)); }],
    s: ['Sit in the leg press with only the front of your feet on the plate.', 'Keep your legs almost straight and push with your toes.', 'Let the plate come back slowly until your calves stretch.'],
    w: 'don’t lock your knees, and leave the safety stops on.' },
  single_calf: { p: [{ h: [98, 107], t: 180, l: [98, 176, 1], L: [-4, -62], toe: 90, Toe: 28, a: [138, 82, -1] }, { h: [98, 95], t: 180, l: [98, 164, 1], L: [-4, -62], toe: 40, Toe: 28, a: [138, 80, -1] }], b: [solid(142, 162, 14)],
    s: ['Stand on one foot and rest your hands on a wall.', 'Push up onto your toes as high as you can.', 'Pause, then lower slowly. Do both sides.'],
    w: 'don’t push yourself up with your hands. They are only for balance.' },
  jump_rope: { v: 'f', up: 14, p: [{ h: [100, 104], t: 180, l: [4, 1], a: [22, 62], tilt: -98 }, { h: [100, 92], t: 180, l: [4, 1], a: [22, 62], tilt: 262 }], f: [(c) => `<path class="g-cable" fill="none" d="M${xy(c.h)}Q100 ${c.tilt.toFixed(1)} ${xy(c.H)}"/>` + line('bar', c.h, move(c.h, 9, 4)) + line('bar', c.H, move(c.H, -9, 4))],
    s: ['Hold the handles by your hips, elbows close to your sides.', 'Turn the rope with your wrists, not your whole arms.', 'Take small jumps and land softly on the front of your feet.'],
    w: 'don’t jump high. Just enough for the rope to pass. No rope? Pretend you have one.' },

  // More for every level: arms
  diamond_pushup: { p: [{ ...PLANK, a: [130, 178, -1] }, { ...DOWN, a: [130, 178, -1] }],
    s: ['Hands together under your chest, thumbs and first fingers touching.', 'Lower slowly with your elbows close to your sides.', 'Push the floor away until your arms are straight.'],
    w: 'too hard? Put your knees down, or move your hands a little apart.' },
  rope_pushdown: { p: two({ ...STAND, t: 172 }, [4, 112], [2, 8]), b: [cable(136, 10)], f: [(c) => line('bar', move(c.h, 0, -5), move(c.h, 4, 9)) + line('bar', move(c.h, 0, -5), move(c.h, -4, 9))],
    s: ['Hold the rope with your elbows tucked at your sides.', 'Push down until your arms are straight, pulling the ends apart.', 'Let it rise slowly to chest height.'],
    w: 'don’t let your elbows drift forward. Only your lower arms move.' },
  cable_tri_ext: { up: 14, p: two({ h: [92, 108], t: 163, l: [116, 176, 1], L: [70, 174, 1] }, [172, 300], [160, 156]), b: [cable(16, 70)], f: [handle],
    s: ['Face away from the cable and hold the rope behind your head.', 'Straighten your arms up and forward.', 'Bend your elbows slowly to bring it back behind your head.'],
    w: 'keep your upper arms still and don’t arch your back.' },
  reverse_curl: { p: two(STAND, [0, 12], [8, 145]), f: [bar(10)],
    s: ['Stand tall and hold the bar with your palms facing down.', 'Curl it up with your elbows at your sides.', 'Lower it slowly until your arms are straight.'],
    w: 'go lighter than a normal curl, and keep your wrists straight.' },

  // More for every level: belly and whole body
  knee_plank: { hold: 1, p: [{ h: [93, 161], t: 108, l: [-71, -100], toe: -100, a: [0, 90] }],
    s: ['Rest on your forearms and knees, elbows under your shoulders.', 'Squeeze your belly and backside, one line from knees to head.', 'Hold and keep breathing. Write the seconds under Reps.'],
    w: 'don’t let your hips sag or stick up. Stop when you can’t hold the line.' },
  reverse_crunch: { p: [{ h: [98, 166], t: 270, n: 270, l: [178, 92], a: [88, 90] }, { h: [94, 154], t: 286, n: 270, l: [222, 122], a: [76, 90] }],
    s: ['Lie down with your knees over your hips, arms by your sides.', 'Curl your hips off the floor, knees toward your chest.', 'Lower your hips slowly.'],
    w: 'don’t swing your legs. It’s a small, slow lift.' },
  flutter_kick: { p: [{ h: [98, 166], t: 270, l: [120, 118], L: [100, 98], a: [88, 90] }, { h: [98, 166], t: 270, l: [100, 98], L: [120, 118], a: [88, 90] }],
    s: ['Lie down with your legs straight and your hands by your hips.', 'Lift both feet a little off the floor.', 'Kick up and down in small, quick moves.'],
    w: 'keep your lower back on the floor. If it lifts, raise your legs higher.' },
  hollow_hold: { over: 1, hold: 1, p: [{ h: [104, 165], t: 254, l: [108, 104], a: [246, 250] }],
    s: ['Lie down and press your lower back into the floor.', 'Lift your shoulders and legs, arms reaching past your head.', 'Hold and keep breathing. Write the seconds under Reps.'],
    w: 'if your lower back lifts, bend your knees or raise your legs higher.' },
  v_up: { over: 1, p: [{ h: [102, 166], t: 270, l: [94, 93], toe: 150, a: [266, 267] }, { h: [102, 164], t: 214, l: [142, 140], toe: 200, a: [112, 112] }],
    s: ['Lie flat with your arms stretched past your head.', 'Lift your legs and upper body together, reaching for your feet.', 'Lower both slowly.'],
    w: 'don’t throw yourself up. Bend your knees to make it easier.' },
  wood_chop: { v: 'f', p: [{ ...FRONT, turn: 0.9, a: [130, 58, 1], A: [126, 59, -1] }, { ...FRONT, turn: -0.9, a: [76, 100, 1], A: [72, 102, -1] }], b: [post([184, 6], [184, 180])], f: [handle], near: [(c) => line('cable', [184, 14], at(c.h, angleOf(184 - c.h[0], 14 - c.h[1]), 6)) + disc('hub', [184, 14], 3)],
    s: ['Stand sideways to a high cable and hold the handle with both hands.', 'Pull it down across your body, turning your chest with it.', 'Let it go back slowly. Do both sides.'],
    w: 'turn your hips and chest together. Don’t just pull with your arms.' },
  high_knees: { p: [{ h: [95, 104], t: 178, l: [94, 4], L: [-2, -4], a: [-40, 40], A: [30, 130] }, { h: [95, 104], t: 178, l: [-2, -4], L: [94, 4], a: [30, 130], A: [-40, 40] }],
    s: ['Stand tall with your feet hip width apart.', 'Run in place, lifting your knees up to hip height.', 'Swing your arms and land softly on the front of your feet.'],
    w: 'don’t lean back. Too much? March instead of running.' }
};

/* More with dumbbells, machines and cables. Many share a movement with an exercise above, with other equipment. */
const same = (id, gear, s, w, more) => ({ ...G[id], ...gear, s, w, ...more });
const [UP, BOTTOM] = [{ ...STAND, h: [92, 107], l: [92, 176, 1], L: [85, 176, 1] }, { h: [68, 134], t: 124, l: [92, 176, 1], L: [87, 176, 1] }];
const walk = (near, far) => [[112, 176, 76, 175], [78, 175, 110, 176], [112, 176, 76, 175]].map(([x, y, X, Y]) => ({ h: [95, 109], t: 180, l: [x, y, 1], L: [X, Y, 1], a: near, A: far || near }));
const smith = (x) => post([x, 4], [x, 180]);
const smithFront = [post([14, 6], [14, 180]), post([186, 6], [186, 180])];
const nearBell = (deg) => (c) => bell(c.h, deg);
const rope = (c) => line('bar', move(c.h, 0, -5), move(c.h, 4, 9)) + line('bar', move(c.h, 0, -5), move(c.h, -4, 9));
// Lifting from the floor to overhead: hand, then elbow
const [LOWEST, TALL, RACK, TOP] = [[101, 157, 0, 102, 133], [98, 108, 0, 94, 84], [104, 57, 0, 114, 74], [93, 13, 0, 92, 38]];
const SPLIT = (y, a) => ({ h: [76, y], t: 178, l: [108, 176, 1], L: [36, y > 120 ? 168 : 170, 1], a });

Object.assign(G, {
  // Dumbbells: legs
  db_split_squat: same('split_squat', { f: [bells(90)] },
    ['Hold the weights by your sides, top of your back foot on a bench.', 'Lower straight down until your front thigh is about level.', 'Push through your front foot to stand up. Do both sides.'],
    'learn the balance without weights first. Step your front foot out a little if you wobble.'),
  db_static_lunge: { p: [SPLIT(112, [2, 4]), SPLIT(136, [2, 4])], f: [bells(90)],
    s: ['Take a long step forward and stay there, weights by your sides.', 'Lower straight down until your back knee almost touches the floor.', 'Push through your front foot to stand up. Do both sides.'],
    w: 'don’t let your front knee fall inward. Keep your front heel down.' },
  db_rev_lunge: same('reverse_lunge', { f: [bells(90)] },
    ['Stand tall with a weight in each hand.', 'Step back and lower until your back knee almost touches the floor.', 'Push through your front foot to stand up. Do both sides.'],
    'don’t push off your back foot. Keep your front heel down.'),
  db_walk_lunge: same('lunge', { f: [bells(90)] },
    ['Stand tall with a weight in each hand, then take a big step forward.', 'Lower until your back knee almost touches the floor.', 'Push through your front foot and step into the next one.'],
    'clear the space in front of you first, and don’t let the weights swing.'),
  db_side_lunge: same('lateral_lunge', { f: [(c) => bell(mix(c.h, c.H, 0.5), 0)] },
    ['Hold one weight at your chest with your feet together.', 'Take a big step to the side and sit back into that leg.', 'Push off that foot to stand up again. Do both sides.'],
    'keep your heel down and your chest up. Start light.'),
  db_step_up: same('step_up', { f: [bells(90)] },
    ['Hold the weights by your sides, one whole foot on a sturdy box.', 'Push through that foot to stand up on the box.', 'Step down slowly. Do both sides.'],
    'don’t bounce off your back foot. A lower box is fine.'),
  db_squat: { p: [arm(STAND, [2, 4]), arm({ ...LOW, t: 155 }, [2, 4])], f: [bells(90)],
    s: ['Stand with your feet shoulder width apart, weights by your sides.', 'Sit down and back with your chest up, arms hanging straight.', 'Push through your whole foot to stand up.'],
    w: 'don’t round your back to reach the floor. Go only as low as you can keep it flat.' },
  db_front_squat: { p: [arm(STAND, [40, 190]), arm({ ...LOW, t: 162 }, [40, 190])], f: [endOn],
    s: ['Rest the weights on the front of your shoulders, elbows forward.', 'Sit straight down with your chest up.', 'Push through your whole foot to stand up.'],
    w: 'don’t let your elbows drop or the weights pull you forward.' },

  // Dumbbells: back of the legs, backside and lower legs
  db_sumo_deadlift: { v: 'f', p: [{ h: [100, 141], t: 180, len: 30, hd: 4, l: [150, 176, 1], a: [104, 156, -1] }, { h: [100, 118], t: 180, len: 44, l: [150, 176, 1], a: [104, 124, -1] }], f: [(c) => bell(move(mix(c.h, c.H, 0.5), 0, 9), 0)],
    s: ['Stand wide with your toes turned out and hold one weight between your legs.', 'Chest up, push your knees out and stand up.', 'Lower it slowly the same way.'],
    w: 'don’t round your back. Push your knees out over your toes.' },
  db_stagger_rdl: { p: [arm({ ...UP, L: [66, 170, 1] }, [98, 112, -1]), arm({ ...HINGE, L: [58, 170, 1] }, [101, 148, -1])], f: [endOn],
    s: ['Stand with one foot back, only its toes down for balance.', 'Push your hips back and lower the weights along your front leg.', 'Push through your front foot to stand up. Do both sides.'],
    w: 'don’t round your back or put much weight on the back foot.' },
  db_leg_curl: same('leg_curl', { f: [(c) => bell(at(c.f, c.lowLeg, 9), c.lowLeg + 90)] },
    ['Lie on a bench and hold one light weight between your feet.', 'Bend your knees to lift it, but stop before it points straight up.', 'Lower it slowly until your legs are almost straight.'],
    'squeeze your feet together the whole time and start very light.',
    { p: [{ h: [88, 122], t: 90, l: [-90, -90], a: [142, 146, -1] }, { h: [88, 122], t: 90, l: [-90, -160], a: [142, 146, -1] }] }),
  kb_deadlift: { p: [arm(BOTTOM, [96, 152, -1]), arm(UP, [96, 112, -1])], f: [kettle],
    s: ['Stand over the weight with your feet shoulder width apart.', 'Push your hips back, hold the handle and flatten your back.', 'Push the floor away and stand up tall, then lower it slowly.'],
    w: 'don’t round your back or pull with your arms.' },
  db_bridge: { p: [{ h: [88, 167], t: 270, n: 270, l: [126, 174, 1], a: [90, 148, -1] }, { h: [84, 142], t: 300, n: 270, l: [126, 174, 1], a: [86, 124, -1] }], f: [(c) => disc('plate', move(c.hip, 0, -18), 8) + disc('hub', move(c.hip, 0, -18), 3)],
    s: ['Lie on your back with your knees bent and hold a weight on your hips.', 'Push through your heels and lift your hips.', 'Squeeze at the top, then lower slowly.'],
    w: 'don’t arch your lower back. Hold the weight so it can’t roll.' },
  db_seated_calf: { p: [{ h: [68, 134], t: 180, l: [104, 173, 1], L: [98, 173, 1], toe: 90, a: [99, 122, -1] }, { h: [68, 134], t: 180, l: [104, 162, 1], L: [98, 162, 1], toe: 40, a: [99, 113, -1] }], b: [seat(48, 84, 150)], f: [(c) => disc('plate', move(c.k, -2, -14), 8) + disc('hub', move(c.k, -2, -14), 3)],
    s: ['Sit tall and rest the weights on your thighs, just above your knees.', 'Push your heels up as high as you can.', 'Lower slowly until your heels touch down.'],
    w: 'don’t bounce. Hold the weights so they don’t slide.' },

  // Dumbbells: back and shoulders
  db_bent_row: same('row', { f: [nearBell(90)] },
    ['Bend forward at your hips with a flat back, weights hanging.', 'Pull both weights up beside your belly, elbows going back.', 'Lower them slowly until your arms are straight.'],
    'don’t round your back or stand up to help the pull.'),
  y_raise: { p: two({ h: [78, 126], t: 128, l: [36, 173, 1], toe: 60 }, [4, 4], [128, 128]), b: G.chest_row.b, f: [endOn],
    s: ['Lie with your chest on a sloped bench, arms hanging, thumbs forward.', 'Lift your arms up and out until your body makes a Y.', 'Pause, then lower slowly.'],
    w: 'go very light and don’t shrug your shoulders up to your ears.' },
  db_upright_row: same('upright_row', { f: [bells(90)] },
    ['Hold the weights in front of your legs.', 'Pull them straight up along your body, leading with your elbows.', 'Stop at chest height, then lower slowly.'],
    'don’t lift your elbows above your shoulders. Stop if your shoulders pinch.'),
  db_press: { v: 'f', up: 10, p: two(FRONT, [134, 54, -1], [122, 12, -1]), f: [bells(90)],
    s: ['Stand tall and hold the weights beside your shoulders.', 'Squeeze your belly and backside, then press straight up.', 'Lower them slowly back to your shoulders.'],
    w: 'don’t lean back to finish a rep. Use less weight instead.' },
  db_one_press: { v: 'f', up: 10, p: two({ ...FRONT, A: [-38, 40] }, [134, 54, -1], [122, 12, -1]), f: [nearBell(90)],
    s: ['Stand tall with one weight at your shoulder, other hand on your hip.', 'Press it straight up without leaning.', 'Lower it slowly. Do both sides.'],
    w: 'don’t bend to the side. Squeeze your belly to stay straight.' },
  db_push_press: same('push_press', { f: [bells(90)] },
    ['Hold the weights at your shoulders with your belly tight.', 'Bend your knees a little, straight down, with your chest up.', 'Stand up fast and press the weights overhead in one move.'],
    'don’t lean forward when you dip. Keep it short and straight down.'),
  seated_lat_raise: { v: 'f', p: two(FRONT_SIT, [14, 8], [86, 84]), b: [frontSeat], f: [bells(90)],
    s: ['Sit tall with a light weight in each hand.', 'Lift your arms out to the sides, elbows slightly bent.', 'Stop at shoulder height, then lower slowly.'],
    w: 'go lighter than when you stand. Don’t rock your body.' },
  db_snatch: { over: 1, up: 12, p: [{ ...BOTTOM, a: [100, 158, 0, 102, 134], A: [30, 60] }, { ...UP, h: [92, 105], a: [108, 84, 0, 113, 62], A: [-6, 10] }, { ...UP, a: TOP, A: [-6, 10] }], f: [endOn],
    s: ['Bend down with a flat back and hold one weight between your feet.', 'Stand up fast and pull it up close to your body, elbow high.', 'Punch your hand up to finish with a straight arm. Do both sides.'],
    w: 'learn it light. Your legs lift the weight, not your arm or a round back.' },
  db_clean: { p: [arm(HINGE, [100, 150, 0, 106, 126]), arm({ ...UP, h: [93, 104] }, TALL), arm({ ...UP, h: [86, 116], t: 172 }, [104, 66, 0, 112, 84])], f: [endOn],
    s: ['Push your hips back with the weights hanging by your knees.', 'Stand up fast and let the weights rise close to your body.', 'Turn your elbows under and catch them at your shoulders.'],
    w: 'don’t curl the weights up. The jump of your hips does the work.' },
  db_clean_press: { over: 1, up: 12, p: [arm(HINGE, [100, 150, 0, 106, 126]), arm({ ...UP, h: [93, 104] }, TALL), arm(UP, RACK), arm(UP, TOP)], f: [endOn],
    s: ['Push your hips back with the weights hanging by your knees.', 'Stand up fast and catch the weights at your shoulders.', 'Press them overhead, then bring them back down the same way.'],
    w: 'don’t lean back as you press. Start light until it feels smooth.' },
  devil_press: { over: 1, up: 12, p: [{ ...PLANK, a: [138, 173, 0, 126, 150] }, { h: [72, 124], t: 112, l: [96, 176, 1], L: [90, 176, 1], toe: 90, a: [95, 152, 0, 104, 130] }, { ...UP, a: TOP }], f: [endOn],
    s: ['Hold the weights on the floor in a push-up and lower your chest.', 'Jump or step your feet in, hips back and back flat.', 'Swing the weights between your legs and up overhead in one move.'],
    w: 'very tiring, so start light. Use weights that won’t roll.' },

  // Dumbbells: chest and arms
  db_decline: same('decline_bench', { f: [(c) => disc('pad-end', at(c.f, c.lowLeg + 90, 8), 6), endOn] },
    ['Hook your legs in and lie back with the weights over your chest.', 'Lower them slowly to the sides of your lower chest.', 'Press up until your arms are straight.'],
    'ask someone to hand you the weights. Getting up with them is the hard part.'),
  db_squeeze: { ...benchMove, b: [pad()], f: [endOn],
    s: ['Lie down and press the two weights together over your chest.', 'Lower them slowly to your chest, still squeezing them together.', 'Press up until your arms are straight. Don’t stop squeezing.'],
    w: 'use weights with flat sides so they don’t slip apart.' },
  db_incline_fly: same('db_fly', { },
    ['Lie on a low slope with light weights over your upper chest.', 'Open your arms wide with a small bend in your elbows.', 'Bring them back together, like a big hug.'],
    'stop when your chest feels a stretch. Going lower can strain your shoulders.'),
  db_skull: same('skull_crusher', { f: [endOn] },
    ['Lie down with the weights over your chest, palms facing each other.', 'Bend only your elbows to lower them beside your head.', 'Straighten your arms to press them back up.'],
    'go slow and light, the weights pass your face. Keep your elbows pointing up.'),
  db_preacher: same('preacher_curl', { f: [endOn] },
    ['Sit with the back of one arm flat on the pad.', 'Curl the weight up toward your shoulder.', 'Lower slowly until your arm is almost straight. Do both sides.'],
    'don’t drop the weight at the bottom. That can strain your elbow.', { p: two({ ...SIT, t: 168, A: [48, 52] }, [48, 52], [48, 160]) }),
  seated_curl: { p: two(SIT, [0, 10], [6, 148]), b: chair, f: [endOn],
    s: ['Sit tall with your arms hanging, palms forward.', 'Curl the weights up without moving your elbows.', 'Lower slowly until your arms are straight.'],
    w: 'keep your back on the pad. Don’t rock to lift the weight.' },
  zottman_curl: same('curl', {},
    ['Curl the weights up with your palms facing up.', 'At the top, turn your palms to face down.', 'Lower slowly like that, then turn your palms up again.'],
    'pick a weight you can lower slowly with your palms down.'),
  db_reverse_curl: same('curl', {},
    ['Stand tall with a weight in each hand, palms facing down.', 'Curl them up with your elbows at your sides.', 'Lower slowly until your arms are straight.'],
    'go lighter than a normal curl, and keep your wrists straight.'),
  spider_curl: { p: two({ h: [78, 126], t: 128, l: [36, 173, 1], toe: 60 }, [2, 8], [6, 142]), b: G.chest_row.b, f: [endOn],
    s: ['Lie with your chest on a sloped bench, arms hanging, palms forward.', 'Curl the weights up, moving only your lower arms.', 'Lower slowly until your arms are straight.'],
    w: 'don’t let your elbows swing back. Keep them pointing at the floor.' },
  cross_curl: { v: 'f', p: two({ ...FRONT, A: [-6, -2] }, [121, 109, 0, 119, 85], [97, 78, 0, 120, 86]), f: [(c) => bell(c.h, 30) + bell(c.H, 0)],
    s: ['Stand tall with a weight in each hand, palms facing in.', 'Curl one weight across your body toward the other shoulder.', 'Lower it slowly, then do the other side.'],
    w: 'don’t turn your body to help. Only your arm moves.' },
  reverse_wrist: same('wrist_curl', {},
    ['Sit and rest your lower arms on your thighs, palms down.', 'Lift the backs of your hands up.', 'Lower slowly and let your wrists bend down.'],
    'go lighter than a wrist curl. Keep your arms still on your legs.'),

  // Dumbbells: belly and carries
  suitcase_carry: { loop: 1, p: walk([3, 3], [-14, 14]), f: [nearBell(90)],
    s: ['Pick up one heavy weight, like a suitcase, and stand tall.', 'Walk with short, steady steps without leaning.', 'Type the steps you walked in the Reps box. Do both sides.'],
    w: 'don’t lean away from the weight. Squeeze your belly to stay straight.' },
  overhead_carry: { loop: 1, over: 1, up: 12, p: walk([178, 180]), f: [endOn],
    s: ['Press the weights overhead and lock your arms straight.', 'Walk with short, steady steps, ribs down.', 'Type the steps you walked in the Reps box.'],
    w: 'put the weights down if your back starts to arch.' },
  side_bend: { v: 'f', p: [{ ...FRONT, t: 180, a: [6, 2], A: [-38, 40] }, { ...FRONT, t: 164, a: [2, 0], A: [-38, 40] }], f: [nearBell(90)],
    s: ['Stand tall with one weight by your side.', 'Bend slowly toward the weight, sliding it down your leg.', 'Pull yourself back up straight. Do both sides.'],
    w: 'bend straight to the side, not forward. One weight is enough.' },
  weighted_situp: { p: [arm(FLOOR, [16, 13, -1, 1]), arm({ ...FLOOR, t: 192 }, [16, 13, -1, 1])], f: [endOn],
    s: ['Lie with your knees bent and hold a weight on your chest.', 'Tighten your belly and sit all the way up.', 'Lower yourself slowly.'],
    w: 'master the sit-up without weight first. Keep the weight on your chest.' },
  db_chop: { v: 'f', p: [{ ...FRONT, turn: -0.9, a: [70, 108, 1], A: [64, 110, -1] }, { ...FRONT, turn: 0.9, a: [134, 48, 1], A: [128, 49, -1] }], f: [(c) => bell(mix(c.h, c.H, 0.5), 45)],
    s: ['Hold one weight with both hands beside your hip.', 'Lift it across your body and up over the other shoulder.', 'Bring it back slowly. Do both sides.'],
    w: 'turn your hips and chest together. Go light and don’t swing it.' },

  // Machines and cables: chest
  smith_bench: { p: two(LIE, [60, 68, -1], [60, 107, -1]), b: [smith(60), pad()], f: [bar()],
    s: ['Lie down so the bar comes down to the middle of your chest.', 'Turn the bar to unhook it, then lower it slowly.', 'Press up until your arms are straight. Hook it back when you finish.'],
    w: 'set the safety stops just above your chest before you start.' },
  smith_incline: { p: two(LEAN, [71, 60, -1], [71, 102, -1]), b: [smith(71), pad()], f: [bar()],
    s: ['Set the bench to a low slope so the bar meets your upper chest.', 'Turn the bar to unhook it, then lower it slowly.', 'Press up until your arms are straight.'],
    w: 'set the safety stops just above your chest before you start.' },
  incline_machine: { p: two({ ...SIT, t: 200 }, [82, 90, -1], [102, 62, -1]), b: [seat(56, 90, 148), pad(6, false), (c) => line('frame', [160, 180], [160, 50], c.h)], f: [handle],
    s: ['Set the seat so the handles start at your upper chest.', 'Push up and forward until your arms are straight.', 'Let them come back slowly.'],
    w: 'keep your back on the pad and don’t shrug your shoulders up.' },
  cable_press: { p: two({ h: [88, 108], t: 168, l: [112, 176, 1], L: [66, 174, 1] }, [106, 82, -1], [144, 76, -1]), b: [cable(14, 74)], f: [handle],
    s: ['Face away from the cables, one foot forward, handles at your chest.', 'Push forward until your arms are straight.', 'Let your hands come back slowly.'],
    w: 'don’t let the cables pull you back. Lean in a little and keep your belly tight.' },
  low_cable_fly: { v: 'f', p: two(FRONT, [148, 102, 0, 137, 80], [107, 68, 0, 131, 72]), b: [cables(190, 172)],
    s: ['Set the cables low and stand between them, arms down and open.', 'Lift your hands up and together to chest height.', 'Lower slowly until your chest feels a stretch.'],
    w: 'keep the same small bend in your elbows. Don’t curl the weight up.' },
  high_cable_fly: { v: 'f', p: two(FRONT, [160, 46, 0, 141, 56], [107, 104, 0, 128, 86]), b: [cables(190, 14)],
    s: ['Set the cables high and lean forward a little, arms open.', 'Bring your hands down and together in front of your hips.', 'Open back up slowly until your chest feels a stretch.'],
    w: 'keep the same small bend in your elbows, and don’t round your back.' },
  assisted_dip: { p: [{ h: [98, 106], t: 178, l: [4, -88], toe: -88, a: [100, 111, -1] }, { h: [92, 130], t: 164, l: [4, -88], toe: -88, a: [100, 111, -1] }], b: [post([70, 114], [140, 114]), post([134, 114], [134, 180]), (c) => line('pad', move(c.k, -26, 12), move(c.k, 12, 12))],
    s: ['Pick the help you want. More weight on this machine makes it easier.', 'Kneel on the pad, hold the bars and lower yourself slowly.', 'Push back up until your arms are straight.'],
    w: 'stop when your upper arms are level with the floor. Step off carefully, the pad moves up.' },

  // Machines and cables: shoulders
  smith_ohp: { v: 'f', p: two(FRONT_SIT, [125, 76, -1], [124, 32, -1]), b: [...smithFront, frontSeat], f: [frontBar()],
    s: ['Set the seat so the bar comes down just in front of your face.', 'Turn the bar to unhook it, then press straight up.', 'Lower it slowly to about chin height.'],
    w: 'set the safety stops first, and don’t arch your lower back.' },
  seated_ohp: { v: 'f', p: two(FRONT_SIT, [125, 79, -1], [124, 32, -1]), b: [frontSeat], f: [frontBar()],
    s: ['Sit tall with your back on the pad and the bar at your shoulders.', 'Press straight up until your arms are straight.', 'Lower it slowly to your upper chest.'],
    w: 'don’t arch your lower back. Use a rack with safety bars.' },
  machine_lat_raise: { v: 'f', p: two(FRONT_SIT, [10, 60], [84, 80]), b: [frontSeat], f: [(c) => line('pad', move(c.h, -14, -10), move(c.h, -24, -10)) + line('pad', move(c.H, 14, -10), move(c.H, 24, -10))],
    s: ['Sit tall with the pads against the outside of your arms.', 'Push your elbows out and up to shoulder height.', 'Lower slowly.'],
    w: 'don’t shrug. Lead with your elbows, not your hands.' },
  cable_front_raise: { p: two({ ...STAND, h: [92, 107] }, [10, 12], [86, 88]), b: [cable(20, 170)], f: [handle],
    s: ['Face away from a low cable and hold it by your leg.', 'Lift it forward with a nearly straight arm.', 'Stop at shoulder height, then lower slowly. Do both sides.'],
    w: 'don’t lean back or swing to get it up.' },
  cable_rear_fly: { v: 'f', p: two(FRONT, [84, 64, 0, 104, 72], [160, 62, 0, 141, 62]), b: [(c) => line('frame', [10, 6], [10, 180]) + line('frame', [190, 6], [190, 180])], near: [(c) => line('cable', [10, 40], c.h) + line('cable', [190, 40], c.H)],
    s: ['Cross the cables: left one in your right hand, right one in your left.', 'Open your arms wide at shoulder height.', 'Let them come back together slowly.'],
    w: 'go light. You should feel it behind your shoulders, not in your neck.' },
  cable_rotation: { v: 'f', p: two({ ...FRONT, A: [-38, 40] }, [96, 90, 0, 119, 85], [143, 88, 0, 119, 85]), b: [() => line('frame', [14, 6], [14, 180])], near: [(c) => line('cable', [14, 88], c.h) + handle(c)],
    s: ['Stand sideways to the cable, elbow bent and tucked at your side.', 'Turn your hand out, away from your belly.', 'Let it come back slowly. Do both sides.'],
    w: 'very light. Your elbow stays at your side the whole time.' },

  // Whole body power
  power_clean: { p: [arm(BOTTOM, LOWEST), arm({ ...UP, h: [93, 104] }, TALL), arm({ ...UP, h: [84, 118], t: 168 }, [104, 70, 0, 117, 80])], f: [bar(16)],
    s: ['Bend down and hold the bar, back flat and chest up.', 'Push the floor away, then stand up fast so the bar flies up.', 'Drop under it and catch it on the front of your shoulders.'],
    w: 'a hard one to learn alone. Start with an empty bar and ask a coach to watch.' },
  clean_press: { over: 1, up: 12, p: [arm(BOTTOM, LOWEST), arm({ ...UP, h: [93, 104] }, TALL), arm(UP, RACK), arm(UP, TOP)], f: [bar(16)],
    s: ['Bend down with a flat back, then stand up fast with the bar close.', 'Catch the bar on the front of your shoulders.', 'Press it overhead, then lower it in two steps.'],
    w: 'a hard one to learn alone. Start with an empty bar and ask a coach to watch.' },
  wall_ball: { over: 1, up: 10, p: [arm({ h: [68, 140], t: 156, l: [92, 176, 1], L: [85, 176, 1] }, [44, 170]), arm({ ...STAND, h: [92, 107], l: [92, 176, 1], L: [85, 176, 1] }, [158, 160])], b: [solid(160, 180, -12)], f: [(c) => disc('plate', move(c.h, 5, -4), 12)],
    s: ['Face a wall with the ball at your chest and sit into a squat.', 'Stand up fast and throw the ball up at the wall.', 'Catch it softly and go straight into the next squat.'],
    w: 'watch the ball the whole time. Start light and aim low.' },
  ball_slam: { over: 1, up: 12, p: [arm(UP, TOP), arm({ h: [70, 126], t: 124, l: [92, 176, 1], L: [87, 176, 1] }, [114, 148, 0, 112, 125])], f: [(c) => disc('plate', at(c.h, c.lowArm, 9), 12)],
    s: ['Stand tall and lift the ball over your head.', 'Throw it down hard in front of your feet, bending your hips.', 'Bend your knees to pick it up again.'],
    w: 'use a soft slam ball. A bouncy one can hit you in the face.' },

  // Machines and cables: back
  pendlay_row: { p: two({ h: [68, 114], t: 101, l: [92, 176, 1], L: [87, 176, 1] }, [112, 152, -1], [100, 124, -1]), f: [bar(24)],
    s: ['Bend forward until your back is nearly level, bar on the floor.', 'Pull it fast to your lower chest.', 'Put it all the way down on the floor before the next one.'],
    w: 'don’t round your back or stand up to help the pull.' },
  smith_row: { p: two(BENT, [106, 143, -1], [106, 118, -1]), b: [smith(106)], f: [bar()],
    s: ['Stand close to the bar and bend forward with a flat back.', 'Pull the bar to your belly, elbows going back.', 'Lower it slowly until your arms are straight.'],
    w: 'don’t round your back or stand up to help the pull.' },
  single_cable_row: same('cable_row', {},
    ['Sit tall with your feet on the plate and hold the handle in one hand.', 'Pull it to your side and squeeze your shoulder blade.', 'Let it go back slowly until your arm is straight. Do both sides.'],
    'don’t twist to get more. Your chest keeps facing forward.',
    { p: [{ h: [66, 136], t: 172, l: [130, 150, 1], a: [122, 112, -1], A: [102, 134, -1] }, { h: [66, 136], t: 180, l: [130, 150, 1], a: [82, 116, -1], A: [102, 134, -1] }] }),
  high_row: { p: two({ ...SIT, t: 172 }, [118, 54, -1], [98, 96, -1]), b: [seat(56, 90, 148), post([104, 96], [104, 180]), () => line('pad', [102, 92], [102, 124]), (c) => line('frame', [165, 180], [165, 20], c.h)], f: [handle],
    s: ['Sit with your chest on the pad and reach up to the handles.', 'Pull your elbows down and back.', 'Let your arms go up slowly until they are straight.'],
    w: 'keep your chest on the pad and don’t shrug.' },
  under_pulldown: { v: 'f', p: two(FRONT_SIT, [116, 34, 0, 122, 57], [114, 84, 0, 125, 101]), b: [frontSeat, (c) => line('cable', [100, 6], [100, c.h[1]])], f: [frontBar(38, 0)],
    s: ['Hold the bar shoulder width apart with your palms facing you.', 'Pull it down to your upper chest, elbows close to your sides.', 'Let it rise slowly until your arms are straight.'],
    w: 'don’t lean far back or rock to move the weight.' },
  barbell_shrug: { v: 'f', p: [arm(FRONT, [8, 2], { len: 42 }), arm(FRONT, [8, 2], { len: 51, hd: 5 })], f: [frontBar(72, 15)],
    s: ['Stand tall with the bar in front of your legs.', 'Lift your shoulders straight up toward your ears.', 'Pause at the top, then lower slowly.'],
    w: 'don’t roll your shoulders or bend your elbows. Just go up and down.' },

  // Barbell and machines: legs
  box_squat: { p: [arm({ ...STAND, l: [98, 176, 1], L: [91, 176, 1] }, ON_BACK), arm({ h: [64, 138], t: 152, l: [98, 176, 1], L: [91, 176, 1] }, ON_BACK)], b: [solid(40, 78, 154)], f: [bar(12)],
    s: ['Stand in front of a sturdy box with the bar on your upper back.', 'Sit back slowly until you touch the box.', 'Stay tight and push through your whole foot to stand up.'],
    w: 'don’t drop onto the box. Set the safety bars before you start.' },
  overhead_squat: { over: 1, up: 12, p: [arm(STAND, [178, 180]), arm({ ...LOW, t: 164 }, [176, 180])], f: [bar(12)],
    s: ['Hold the bar overhead with wide hands and straight arms.', 'Sit straight down, keeping the bar over the middle of your feet.', 'Push through your whole foot to stand up.'],
    w: 'start with a stick or an empty bar. Let go and step away if it falls.' },
  landmine_squat: { p: [arm({ ...STAND, h: [75, 107], l: [75, 176, 1], L: [68, 176, 1] }, [96, 80, -1]), arm({ h: [52, 140], t: 156, l: [75, 176, 1], L: [68, 176, 1] }, [88, 112, -1])], f: [(c) => line('bar', [192, 176], c.h) + disc('plate', mix([192, 176], c.h, 0.84), 13) + disc('hub', [192, 176], 4)],
    s: ['Hold the end of the bar at your chest with both hands.', 'Sit down between your knees with your chest up.', 'Push through your whole foot to stand up.'],
    w: 'keep the bar close to your chest. Don’t let it pull you forward.' },
  belt_squat: { p: [arm({ ...STAND, h: [95, 99], l: [95, 168, 1], L: [88, 168, 1] }, [124, 92, -1]), arm({ ...LOW, h: [74, 132], t: 160, l: [95, 168, 1], L: [88, 168, 1] }, [124, 92, -1])], b: [solid(70, 114, 173), post([126, 92], [126, 180])], f: [(c) => line('cable', c.hip, [c.hip[0] + 4, 168]) + disc('hub', c.hip, 4)],
    s: ['Put the belt low on your hips and hold the handles for balance.', 'Sit down and back with your chest up.', 'Push through your whole foot to stand up.'],
    w: 'don’t pull yourself up with your hands. Set the stops before you start.' },
  smith_split: { p: [{ ...SPLIT(112, ON_BACK), t: 180 }, { ...SPLIT(136, ON_BACK), t: 180 }], b: [smith(69)], f: [bar(12)],
    s: ['Rest the bar on your upper back, one foot forward and one back.', 'Lower straight down until your back knee almost touches the floor.', 'Push through your front foot to stand up. Do both sides.'],
    w: 'set the safety stops just below your lowest point before you start.' },
  single_leg_press: same('leg_press', {},
    ['Sit back with one foot in the middle of the plate, the other down.', 'Lower the plate slowly until your knee is well bent.', 'Push back up through your whole foot. Do both sides.'],
    'start with much less than half your normal weight. Don’t snap your knee straight.',
    { p: [[120, 106], [97, 126]].map(([x, y]) => ({ h: [70, 150], t: 230, n: 215, l: [x, y, 1], L: [116, 174, 1], toe: 215, Toe: 90, a: [80, 158, -1] })) }),
  single_leg_ext: same('leg_extension', {},
    ['Sit with the pad on your shins, but use only one leg.', 'Straighten that leg.', 'Pause, then lower slowly. Do both sides.'],
    'don’t kick the weight up. Use less than half of your normal weight.',
    { p: [5, 84].map((low) => ({ h: [72, 128], t: 192, l: [90, low], L: [88, -6], a: [80, 134, -1] })) }),
  sled_push: { loop: 1, p: [[88, 176, 30, 172], [32, 172, 86, 176], [88, 176, 30, 172]].map(([x, y, X, Y]) => ({ h: [66, 122], t: 128, l: [x, y, 1], L: [X, Y, 1], a: [142, 104, -1] })), f: [() => line('frame', [144, 84], [144, 176]) + line('pad', [132, 177], [184, 177]) + line('frame', [168, 176], [168, 130]) + `<rect class="g-box" x="154" y="146" width="28" height="24" rx="4"/>`],
    s: ['Hold the poles and lean in with a flat back.', 'Push with short, strong steps.', 'Type the steps you took in the Reps box.'],
    w: 'don’t round your back. Start light to learn how the floor feels.' },
  standing_leg_curl: { p: [0, -96].map((low) => ({ h: [92, 108], t: 160, l: [2, low - 6], L: [90, 176, 1], a: [140, 92, -1] })), b: [post([146, 60], [146, 180]), post([138, 92], [146, 92])], f: [(c) => disc('pad-end', at(c.f, c.lowLeg - 90, 8), 6)],
    s: ['Stand on one leg and hold the machine, pad behind your other ankle.', 'Pull your heel up toward your backside.', 'Lower it slowly. Do both sides.'],
    w: 'don’t let your knee move forward or your back arch.' },
  smith_hip_thrust: same('hip_thrust', { b: [smith(98), ...G.hip_thrust.b], f: [(c) => disc('plate', [98, c.hip[1] - 14], 14) + disc('hub', [98, c.hip[1] - 14], 3)] },
    ['Rest your upper back on a bench with the bar over your hips.', 'Turn the bar to unhook it, then push your hips up.', 'Squeeze at the top until your body is level, then lower slowly.'],
    'use a thick pad under the bar, and keep your chin tucked.',
    { p: [{ h: [91, 160], t: 233, n: 236, l: [135, 176, 1], a: [98, 147, -1] }, { h: [98, 131], t: 267, n: 246, l: [135, 176, 1], a: [98, 118, -1] }] }),
  hip_thrust_machine: same('hip_thrust', { f: [(c) => line('pad', move(c.hip, -10, -13), move(c.hip, 10, -13)) + line('frame', move(c.hip, 0, -18), [170, 120], [170, 180])] },
    ['Sit with your back on the pad and the belt or pad over your hips.', 'Push through your heels and lift your hips.', 'Squeeze at the top, then lower slowly.'],
    'don’t arch your lower back. Keep your chin tucked.'),
  cable_abduction: same('side_leg_raise', { b: [...G.side_leg_raise.b, post([10, 6], [10, 180]), (c) => line('cable', [10, 172], c.f)] },
    ['Strap the cable to your far ankle and hold on to something.', 'Lift that leg out to the side, knee straight.', 'Lower it slowly. Do both sides.'],
    'don’t lean over to lift higher. A small lift is enough.'),
  machine_calf: { p: [arm({ ...STAND, toe: 90 }, [106, 62, -1]), arm({ h: [95, 95], t: 180, l: [95, 164, 1], L: [88, 164, 1], toe: 40 }, [106, 50, -1])], b: [post([40, 6], [40, 180])], f: [(c) => line('frame', [40, c.hip[1] - 51], [104, c.hip[1] - 51]) + line('pad', [86, c.hip[1] - 49], [104, c.hip[1] - 49])],
    s: ['Stand with your shoulders under the pads, feet hip width apart.', 'Push up onto your toes as high as you can.', 'Pause, then lower your heels slowly.'],
    w: 'don’t bounce, and keep your knees almost straight.' },

  // Cables and machines: arms and belly
  rope_hammer: same('cable_curl', { f: [rope] },
    ['Set the cable low and hold the rope with your palms facing in.', 'Curl it up with your elbows at your sides.', 'Lower it slowly until your arms are straight.'],
    'don’t lean back or let the cable pull your elbows forward.'),
  bayesian_curl: { p: two({ h: [98, 108], t: 176, l: [118, 176, 1], L: [78, 174, 1], A: [4, 10] }, [-26, -18], [-8, 140]), b: [cable(20, 168)], f: [handle],
    s: ['Face away from a low cable, one foot forward, arm behind you.', 'Curl the handle up without moving your elbow forward.', 'Lower it slowly until you feel a stretch. Do both sides.'],
    w: 'go light. Don’t let your shoulder roll forward.' },
  high_cable_curl: { v: 'f', p: two(FRONT, [164, 56, 0, 141, 58], [126, 42, 0, 141, 58]), b: [cables(192, 50)],
    s: ['Stand between two high cables with your arms out, palms up.', 'Curl your hands in toward your ears.', 'Open your arms slowly until they are straight.'],
    w: 'keep your elbows at shoulder height. Only your lower arms move.' },
  one_pushdown: same('tricep_push', {},
    ['Hold the handle in one hand with your elbow at your side.', 'Push down until your arm is straight.', 'Let it come up slowly to chest height. Do both sides.'],
    'keep your elbow still. Don’t lean on the weight.', { p: two({ ...STAND, t: 172, A: [-20, 50] }, [4, 112], [2, 8]) }),
  dip_machine: { p: two(SIT, [90, 100, -1], [88, 134, -1]), b: [...chair, (c) => line('frame', [150, 180], [150, c.h[1] - 8], c.h)], f: [handle],
    s: ['Sit tall and hold the handles beside your chest.', 'Push down until your arms are straight.', 'Let them come up slowly.'],
    w: 'keep your shoulders down, away from your ears.' },
  crunch_machine: { p: [188, 150].map((t) => ({ ...SIT, t, a: [16, 10, -1, 1] })), b: [seat(56, 90, 148)], f: [(c) => line('bar', move(c.h, -6, 0), move(c.h, 6, 0))],
    s: ['Sit tall and hold the handles or the pad at your chest.', 'Curl your chest down toward your hips.', 'Come back up slowly.'],
    w: 'don’t pull with your arms. Your belly does the work.' },
  decline_situp: { p: [284, 214].map((t) => ({ h: [102, 118], t, l: [98, 22], a: [9, 10, -1, 1] })), b: [pad()], f: [(c) => disc('pad-end', at(c.f, c.lowLeg + 90, 8), 6)],
    s: ['Hook your legs in and lie back with your arms crossed.', 'Tighten your belly and curl up.', 'Lower yourself slowly.'],
    w: 'don’t pull on your head or drop back fast. Start with a small slope.' },
  captains_knee: { p: [{ h: [95, 104], t: 180, l: [2, -4], a: [4, 90] }, { h: [95, 104], t: 176, l: [102, 4], a: [4, 90] }], b: [post([70, 20], [70, 180]), () => line('pad', [76, 52], [76, 106])], f: [() => line('pad', [92, 93], [128, 93])],
    s: ['Rest your lower arms on the pads with your back against the wall pad.', 'Lift your knees up toward your chest.', 'Lower them slowly without swinging.'],
    w: 'don’t sink into your shoulders. Push down into the pads.' },

  // No equipment, and bands
  split_squat_bw: { p: [SPLIT(112, [2, 4]), SPLIT(136, [2, 4])],
    s: ['Take a long step forward and stay there.', 'Lower straight down until your back knee almost touches the floor.', 'Push through your front foot to stand up. Do both sides.'],
    w: 'hold on to a chair or wall if you wobble.' },
  curtsy_lunge: { v: 'f', p: [{ ...FRONT, l: [110, 174, 1], L: [90, 174, -1], a: [20, -100] }, { h: [104, 126], t: 180, len: 42, l: [112, 174, 1], L: [150, 170, -1], a: [20, -100] }],
    s: ['Stand tall with your feet hip width apart.', 'Step one foot back and across behind you, then bend both knees.', 'Push through your front foot to stand up. Do both sides.'],
    w: 'don’t let your front knee twist inward. A small step is fine.' },
  jump_lunge: { hop: 16, p: [{ h: [76, 134], t: 176, l: [108, 176, 1], L: [36, 168, 1], a: [-30, 50], A: [30, 110] }, { h: [76, 134], t: 176, l: [36, 168, 1], L: [108, 176, 1], a: [30, 110], A: [-30, 50] }],
    s: ['Start low in a lunge with one foot forward.', 'Jump up and switch your legs in the air.', 'Land softly in a lunge on the other side.'],
    w: 'don’t land with stiff legs. Too hard? Step instead of jump.' },
  butt_kick: { p: [{ h: [95, 104], t: 176, l: [4, -128], L: [-2, -4], a: [-40, 40], A: [30, 130] }, { h: [95, 104], t: 176, l: [-2, -4], L: [4, -128], a: [30, 130], A: [-40, 40] }],
    s: ['Stand tall with your feet hip width apart.', 'Run in place, kicking your heels up toward your backside.', 'Swing your arms and land softly on the front of your feet.'],
    w: 'don’t lean forward. Too much? Lift one heel at a time.' },
  tibialis_raise: { p: [90, 138].map((toe) => ({ h: [66, 109], t: 184, l: [92, 174, 1], L: [85, 174, 1], toe, a: [4, 6] })), b: [solid(28, 48, 14)],
    s: ['Lean your back on a wall with your feet a step in front of you.', 'Keep your knees straight and lift your toes as high as you can.', 'Lower them slowly.'],
    w: 'don’t rush. Step your feet closer to the wall to make it easier.' },
  inchworm: { p: [{ h: [60, 107], t: 180, l: [60, 176, 1], a: [4, 6] }, { h: [56, 110], t: 52, n: 44, l: [60, 176, 1], L: [55, 176, 1], a: [104, 176, 1] }, { ...PLANK, h: [102, 143], l: [34, 168, 1], L: [34, 168, 1], a: [144, 178, 1] }],
    s: ['Stand tall, then bend down and put your hands on the floor.', 'Walk your hands forward until you are in a push-up.', 'Walk your hands back to your feet and stand up.'],
    w: 'bend your knees if the backs of your legs feel tight.' },
  toe_touch: { over: 1, p: [{ h: [98, 166], t: 270, l: [176, 178], a: [206, 200] }, { h: [98, 166], t: 246, l: [176, 178], a: [164, 158] }],
    s: ['Lie on your back with your legs pointing up.', 'Lift your shoulders and reach for your toes.', 'Lower slowly.'],
    w: 'don’t pull your chin down. Lift with your belly.' },
  hanging_straight: same('hanging_leg', { p: [{ h: [95, 97], t: 180, l: [2, -4], a: [180, 180] }, { h: [97, 97], t: 184, l: [92, 88], a: [178, 180] }] },
    ['Hang from the bar with straight arms and legs.', 'Lift your legs in front of you until they are about level.', 'Lower them slowly without swinging.'],
    'too hard? Bend your knees. Stop fully at the bottom before the next rep.'),
  band_row: { p: [{ h: [64, 166], t: 176, l: [132, 166, 0.2], toe: 170, a: [110, 142, -1] }, { h: [64, 166], t: 182, l: [132, 166, 0.2], toe: 170, a: [74, 146, -1] }], f: [(c) => line('cable', c.h, move(c.f, 6, -4))],
    s: ['Sit tall on the floor with the band around your feet.', 'Pull your hands to your sides and squeeze your shoulder blades.', 'Let your arms go forward slowly.'],
    w: 'check the band for cracks first, and make sure it can’t slip off your feet.' },
  band_apart: { v: 'f', p: two(FRONT, [112, 66, 0, 130, 76], [164, 62, 0, 142, 61]), near: [(c) => line('cable', c.H, c.h)],
    s: ['Hold the band in front of your chest with straight arms.', 'Pull your hands apart until the band touches your chest.', 'Let it come back together slowly.'],
    w: 'don’t shrug. Hold the band wider to make it easier.' },
  band_curl: { p: two(STAND, [0, 12], [8, 145]), f: [(c) => line('cable', c.h, [97, 180])],
    s: ['Stand on the middle of the band and hold the ends.', 'Curl your hands up with your elbows at your sides.', 'Lower slowly until your arms are straight.'],
    w: 'check the band for cracks first, and keep your feet flat on it.' }
});

export const hasGuide = (id) => Object.hasOwn(G, id);
export const guideText = (id) => ({ steps: G[id].s, watch: G[id].w, still: !!G[id].hold });

// Where every joint is at one moment. `pos` runs from 0 (first pose) to the last pose's number.
export function skeleton(ex, pos) {
  const i = Math.min(Math.floor(pos), Math.max(ex.p.length - 2, 0));
  const next = ex.p[i + 1] || ex.p[i];
  const p = between(ex.p[i], next, pos - i);
  const up = Math.sin(Math.PI * (pos - i));
  // A foot that steps goes up and over instead of sliding. When walking, only the one going forward lifts.
  for (const k of ex.slide ? [] : ['l', 'L']) {
    const [a, b] = [ex.p[i][k], next[k]];
    if (!a || !b || a.length === 2 || a.length === 4) continue;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    if (a[1] < 165 || Math.abs(dy) > 30 || (ex.loop ? dx : Math.abs(dx)) < 20) continue;
    const lift = (9 + Math.abs(dy) * 0.4) * up;
    p[k] = p[k].map((v, n) => (n === 1 || n === 4 ? v - lift : v));
  }
  if (ex.hop) p.h = move(p.h, 0, -ex.hop * up);
  const front = ex.v === 'f';
  const top = at(p.h, p.t, p.len ?? BACK);
  const headAngle = p.n ?? p.t;
  const head = move(at(top, headAngle, 20), 0, p.hd ?? 0);

  const turned = Math.abs(p.turn || 0) * 5;
  const [hipR, hipL] = front ? [move(p.h, 9, 0), move(p.h, -9, 0)] : [p.h, move(p.h, -3, 0)];
  const [armR, armL] = front ? [move(top, 17 - turned, 0), move(top, turned - 17, 0)] : [top, move(top, -2, 0)];
  const leg = limb(hipR, p.l, LEG, p.t);
  const legFar = limb(hipL, p.L ?? (front ? mirror(p.l) : p.l), LEG, p.t);
  const arm = limb(armR, p.a, ARM, p.t);
  const armFar = limb(armL, p.A ?? (front ? mirror(p.a) : p.a), ARM, p.t);
  const foot = (l, side, toe = p.toe) => {
    const flat = l.end[1] > 160 ? 90 : l.low + 90;
    return at(l.end, front ? toe ?? side * 55 : toe ?? flat, front ? 7 : 11);
  };
  return { p, front, top, head, headAngle, hipR, hipL, armR, armL, leg, legFar, arm, armFar, toe: foot(leg, 1), toeFar: foot(legFar, -1, p.Toe ?? (front ? null : undefined)) };
}

export const BEARD = '<path class="g-beard" d="M-9 11Q-8 24 1 29Q0 25 4 24Q9 20 9 11Z"/>';
export const HEADS = {
  // A kettlebell
  bell: ['<path class="g-grip" d="M-9 -12Q-14 -27 0 -27Q14 -27 9 -12"/><path class="g-skull" d="M-11 13Q-17.5 8 -17.5 0A17.5 17.5 0 0 1 17.5 0Q17.5 8 11 13Z"/>', ''],
  // An old turtle: spots on top and a small beard
  otis: [`${BEARD}<circle class="g-skull" cx="0" cy="0" r="16"/>${[[-7, -11.5, 2.2], [0, -13.5, 1.8], [6.5, -11.5, 1.6]].map(([x, y, r]) => disc('spot', [x, y], r)).join('')}`, ''],
  // Hair under the face, a headband over it
  ace: ['<path class="g-hair" d="M-15 -8Q-13 -24 3 -22Q16 -20 16 -7Z"/><path class="g-hair" d="M-4 -20q-3 -6 4 -8q-1 4 6 5q4 1 3 5z"/><circle class="g-skull" cx="0" cy="0" r="16"/>',
    '<path class="g-band" d="M-16 -6Q0 -12 16 -6L16 -11Q0 -18 -15.5 -11.5Z"/>']
};

const KNOT = '<path class="g-band" d="M-15.5 -9l-8.5 -3l2 5l-4.5 3l10.5 1z"/>';

// Bell coaches the gym lifts and Ace the ones that need no equipment
const NO_GEAR = new Set(EXERCISES.filter((ex) => ex.equip === 'bw').map((ex) => ex.id));
export const coachOf = (id) => (NO_GEAR.has(id) ? 'ace' : 'bell');

// Otis: a calm, half-closed eye behind a round lens, with a bushy brow
export const glasses = (x, out) => `<circle class="g-lens" cx="${x}" cy="-1.6" r="4.7"/><path class="g-lid" d="M${x - 2.5} -1.8q2.5 2.5 5 0"/><path class="g-brow" d="M${x - out * 3} -9.2Q${x + out * 1.5} -11.6 ${x + out * 6.5} -6.6"/>`;
// His shell sits on his back
function shell(front, hip, top, t, arch = 0, flat = false) {
  const mid = at(mix(hip, top, 0.5), t + 90, arch);
  if (front) return `<g transform="translate(${xy(mid)}) rotate(${(180 - t).toFixed(1)})"><ellipse class="g-shell" cx="0" cy="1" rx="27" ry="29"/></g>`;
  return `<g transform="translate(${xy(at(mid, t + 90, 9))}) rotate(${(180 - t).toFixed(1)})${flat ? ' scale(.4 1)' : ''}"><path class="g-shell" d="M8 -28Q-22 -25 -22 0Q-22 25 8 28Z"/><path class="g-shell-line" d="M-20 -9L6 -11M-20 9L6 11"/></g>`;
}

// One frame
export function drawFigure(ex, coach, pos) {
  const { p, front, top, head, headAngle, hipR, hipL, armR, armL, leg, legFar, arm, armFar, toe, toeFar } = skeleton(ex, pos);
  const c = {
    front, h: arm.end, H: armFar.end, f: leg.end, F: legFar.end, k: leg.joint, K: legFar.joint,
    hip: p.h, lowArm: arm.low, lowLeg: leg.low, tilt: p.tilt, start: { hip: ex.p[0].h, t: ex.p[0].t }
  };
  const part = (cls, from, l) => line(cls, from, l.joint, l.end);
  const legs = (from, l, tip, far = '') => part(`${far}leg`, from, l) + line(`${far}shorts`, from, mix(from, l.joint, 0.62)) + line(`${far}shoe`, l.end, tip);
  const thin = coach !== 'bell';
  const arms = (from, l, far = '') => part(`${far}arm`, from, l)
    + (coach === 'otis' ? line(`${far}sleeve`, from, mix(from, l.joint, 0.5)) : '')
    + (coach === 'ace' ? line(`${far}wrist`, mix(l.joint, l.end, 0.66), mix(l.joint, l.end, 0.78)) : '') + disc(`${far}hand`, l.end, thin ? 5.5 : 6);
  const waist = front ? [move(p.h, -11, 1), move(p.h, 11, 1)] : [p.h, mix(p.h, top, 0.12)];
  const body = (front
    ? `<path class="g-body" d="M${[armL, armR, move(p.h, 11, 0), move(p.h, -11, 0)].map(xy).join('L')}Z"/>`
    : p.arch ? `<path class="g-back" d="M${xy(p.h)}Q${xy(at(mix(p.h, top, 0.5), p.t + 90, p.arch * 2))} ${xy(top)}"/>` : line('back', p.h, top)) + line(front ? 'waist' : 'side-waist', ...waist);
  // He smiles, then tries hard on the hard part. Otis never strains.
  const hard = coach !== 'otis' && (ex.hold || Math.abs(pos - 1) < 0.24);
  const eyes = front || ex.face ? [-6 + (p.turn || 0) * 5, 6 + (p.turn || 0) * 5] : [-1, 8];
  const mouth = (eyes[0] + eyes[1]) / 2;
  // Lying on the back of his head, the ends of his headband are tucked under it
  const onHead = !front && at(head, headAngle + 90, 26)[1] > 182;
  const face = eyes.map((x, n) => {
    const out = n ? 1 : -1;
    return (coach === 'otis' ? '' : hard ? `<path class="g-face" d="M${x + out * 2.6} -4.6L${x - out * 1.8} -2L${x + out * 2.6} 0.6"/>` : `<circle class="g-eye" cx="${x}" cy="-2" r="2.1"/>`)
      + `<circle class="g-cheek" cx="${x + out * 3.2}" cy="4.6" r="2.1"/>`
      + (coach === 'otis' ? glasses(x, out) : '');
  }).join('') + (hard
    ? `<rect class="g-teeth" x="${mouth - 4.5}" y="5" width="9" height="4.6" rx="2.3"/><path class="g-sweat" d="M${onHead ? 24 : -24} -3q-4 6 0 7.5q4 -1.5 0 -7.5z"/>`
    : `<path class="g-face" d="M${mouth - 4.5} 5.5q4.5 5 9 0"/>`);
  const [under, band] = HEADS[coach];
  const over = band + (coach === 'ace' && !onHead ? KNOT : '');
  const headArt = `<g class="g-head" transform="translate(${xy(head)}) rotate(${(180 - headAngle).toFixed(1)})">${under}${face}${over}</g>`;
  const props = (list) => (list || []).map((draw) => draw(c)).join('');

  return props(ex.b) + (coach === 'otis' ? shell(front, p.h, top, p.t, p.arch, ex.flat) : '')
    + legs(hipL, legFar, toeFar, front ? '' : 'far-') + (front ? '' : arms(armL, armFar, 'far-'))
    + legs(hipR, leg, toe) + body + (ex.over ? '' : headArt)
    + props(ex.f)
    + (front ? arms(armL, armFar) : '') + arms(armR, arm) + props(ex.near) + (ex.over ? headArt : '');
}

const viewBox = (up = 0) => `${-up / 2 - 8} ${-up - 8} ${216 + up} ${202 + up}`;
export const figureSvg = (ex, coach, pos, label, art = drawFigure(ex, coach, pos), place = '') => `<svg viewBox="${viewBox(ex.up)}" role="img" aria-label="${label}">${ex.view ? `<text class="g-view" x="100" y="184">${ex.view}</text>` : '<path class="g-floor" d="M8 184H192"/>'}<g class="${coach}"${place}>${art}</g></svg>`;
export const drawGuide = (id, pos) => drawFigure(G[id], coachOf(id), pos);
export const guideSvg = (id, pos, label) => figureSvg(G[id], coachOf(id), pos, label);
export const guidePose = (id, pos) => skeleton(G[id], pos);
export const guideEnd = (id) => (G[id].loop ? 1 : G[id].p.length - 1);

// Where the figure is after `ms`: rest at each pose, ease between them, then come back the same way
export function positionAt(last, ms, moving = 1100, rest = 450, loop = 0) {
  if (!last) return 0;
  const step = ms / (moving + rest);
  if (loop) return step % loop;
  const n = Math.floor(step) % (last * 2);
  const k = Math.min(1, ((step % 1) * (moving + rest)) / moving);
  const eased = (1 - Math.cos(Math.PI * k)) / 2;
  return n < last ? n + eased : last * 2 - n - eased;
}
export const guidePosition = (id, ms) => (G[id].loop ? positionAt(1, ms, 800, 0, G[id].p.length - 1) : positionAt(guideEnd(id), ms));
