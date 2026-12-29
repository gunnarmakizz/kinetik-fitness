// "Show me": a small figure acts out each built-in exercise, with three steps and one warning.
//
// A pose lists where the body is. x runs 0-200 and y 0-190 with the floor at 184.
//   h: hips [x, y]    t: angle of the back    n: angle of the head, when it differs from the back
//   l, L: near and far leg    a, A: near and far arm (the far one copies the near one if left out)
//   toe: angle of the foot    len: length of the back    hd: how much lower the head sits
// A limb is [upper angle, lower angle], or [x, y, bend] for where the hand or foot goes, or
// [x, y, bend, 1] for a hand measured from the shoulder, or [x, y, 0, elbow x, elbow y] for an arm
// that points toward us and so looks shorter. Angles: 0 down, 90 right, 180 up, 270 left.
// Side views face right. With v: 'f' he faces us and the left side mirrors the right.
// up: extra room above him. view: words under the picture. face: 1 when his body is sideways but he looks at us.

const BACK = 44, LEG = 35, ARM = 25, HEAD = 13;
const at = ([x, y], deg, len) => [x + len * Math.sin(deg * Math.PI / 180), y + len * Math.cos(deg * Math.PI / 180)];
const angleOf = (dx, dy) => Math.atan2(dx, dy) * 180 / Math.PI;
const xy = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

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
const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : a + (b - a) * k);
const between = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key] ?? a[key], k)]));

/* Equipment. Each one gets the figure's joints and returns a drawing. */
const line = (cls, ...pts) => `<path class="g-${cls}" d="M${pts.map(xy).join('L')}"/>`;
const disc = (cls, [x, y], r) => `<circle class="g-${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>`;
const move = ([x, y], dx, dy) => [x + dx, y + dy];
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
    w: 'stop when your upper arms are level with the floor. Going lower is hard on your shoulders.' },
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
  pike_pushup: { p: [{ h: [92, 112], t: 55, l: [56, 171, 1], toe: 35, a: [152, 174, 1] }, { h: [100, 117], t: 45, l: [56, 171, 1], toe: 35, a: [152, 174, 1] }],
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
  pullup: { v: 'f', up: 22, p: [{ h: [100, 106], t: 180, l: [4, -6], a: [134, 13, -1] }, { h: [100, 67], t: 180, l: [4, -6], a: [134, 13, -1] }], b: [post([30, 13], [170, 13])],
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
  chinup: { v: 'f', up: 22, p: [{ h: [100, 106], t: 180, l: [4, -6], a: [126, 13, -1] }, { h: [100, 67], t: 180, l: [4, -6], a: [126, 13, -1] }], b: [post([30, 13], [170, 13])],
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
  leg_press: { p: [{ h: [70, 150], t: 230, n: 215, l: [120, 106, 1], toe: 215, a: [80, 158, -1] }, { h: [70, 150], t: 230, n: 215, l: [97, 126, 1], toe: 215, a: [80, 158, -1] }], b: [pad(30), (c) => line('frame', [78, 176], [176, 90])], f: [(c) => line('pad', move(c.f, -10, -24), move(c.f, 14, 14))],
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
  lunge: { p: [{ h: [80, 107], t: 180, l: [82, 176, 1], L: [76, 176, 1], a: [2, 4] }, { h: [96, 136], t: 178, l: [128, 176, 1], L: [48, 168, 1], a: [2, 4] }],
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
    w: 'don’t drop the weight at the bottom. That is where elbows get hurt.' },
  cable_curl: { p: two(STAND, [0, 22], [8, 145]), b: [cable(170, 170)], f: [handle],
    s: ['Set the cable low and stand tall with your elbows at your sides.', 'Curl the handle up toward your shoulders.', 'Lower it slowly until your arms are straight.'],
    w: 'don’t let the cable pull your elbows forward.' },
  skull_crusher: { p: two(LIE, [182, 180], [188, 282]), b: [pad()], f: [bar(10)],
    s: ['Lie down and hold the bar over your chest with straight arms.', 'Bend only your elbows to lower it toward your forehead.', 'Straighten your arms to press it back up.'],
    w: 'go slow and light, the bar is over your face. Keep your elbows pointing up, not out.' },
  tricep_ext: { up: 16, p: two(STAND, [176, 180], [172, 308]), f: [upright],
    s: ['Hold one weight over your head with both hands.', 'Bend your elbows to lower it behind your head.', 'Straighten your arms to lift it back up.'],
    w: 'don’t arch your back. Keep your belly tight and elbows close.' },
  wrist_curl: { p: [{ h: [72, 134], t: 152, l: [112, 176, 1], L: [106, 176, 1], a: [111, 130, -1], tilt: 25 }, { h: [72, 134], t: 152, l: [112, 176, 1], L: [106, 176, 1], a: [111, 130, -1], tilt: 150 }], b: [seat(52, 86, 150)], f: [(c) => line('fist', c.h, at(c.h, c.tilt, 9)) + bell(at(c.h, c.tilt, 11), c.tilt + 90)],
    s: ['Sit and rest your lower arms on your thighs, palms up.', 'Curl only your wrists up.', 'Lower slowly and let your wrists open.'],
    w: 'keep your arms still on your legs. This one needs very little weight.' },

  // Lower legs
  calf_raise: { p: [arm({ ...STAND, toe: 90 }, [3, 5]), arm({ h: [95, 95], t: 180, l: [95, 164, 1], L: [88, 164, 1], toe: 40 }, [3, 5])],
    s: ['Stand tall with your feet hip width apart.', 'Push up onto your toes as high as you can.', 'Pause, then lower your heels slowly.'],
    w: 'don’t bounce. The pause at the top is what makes it work.' },
  seated_calf: { p: [{ h: [68, 134], t: 180, l: [104, 173, 1], L: [98, 173, 1], toe: 90, a: [99, 126, -1] }, { h: [68, 134], t: 180, l: [104, 162, 1], L: [98, 162, 1], toe: 40, a: [99, 118, -1] }], b: [seat(48, 84, 150)], f: [(c) => line('pad', move(c.k, -9, -10), move(c.k, 9, -10)) + disc('plate', move(c.k, 20, -14), 10)],
    s: ['Sit with the pad on your thighs and the balls of your feet on the step.', 'Push your heels up as high as you can.', 'Lower slowly until you feel a stretch.'],
    w: 'don’t bounce at the bottom.' },

  // Belly
  plank: { hold: 1, p: [{ h: [92, 153], t: 100, l: [22, 167, 1], toe: 0, a: [0, 90] }],
    s: ['Rest on your lower arms with your elbows under your shoulders.', 'Make one straight line from head to heels and hold still.', 'Type the seconds you held in the Reps box.'],
    w: 'don’t let your hips sag or hold your breath.' },
  hanging_leg: { p: [{ h: [95, 108], t: 180, l: [2, -6], a: [180, 180] }, { h: [97, 108], t: 184, l: [108, 8], a: [178, 180] }], b: [(c) => line('frame', [95, 14], [95, 4]) + disc('hub', [95, 14], 5)],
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
  russian_twist: { v: 'f', p: [{ h: [100, 137], t: 180, len: 40, l: [76, -36], a: [126, 127, 1], A: [120, 131, -1] }, { h: [100, 137], t: 180, len: 40, l: [76, -36], a: [80, 131, 1], A: [74, 127, -1] }], f: [(c) => disc('plate', mix(c.h, c.H, 0.5), 9)],
    s: ['Sit with your knees bent and lean back a little.', 'Turn your chest and hands to one side.', 'Turn to the other side. Left and right is one rep.'],
    w: 'don’t round your back. Turn your chest, not only your arms.' },
  leg_raise: { p: [{ h: [98, 166], t: 270, l: [90, 90], a: [88, 90] }, { h: [98, 166], t: 270, l: [172, 176], a: [88, 90] }],
    s: ['Lie on your back with your legs straight and arms by your sides.', 'Lift your legs until they point up.', 'Lower them slowly without touching the floor.'],
    w: 'don’t let your lower back lift. Bend your knees if it does.' },
  ab_wheel: { p: [{ h: [72, 139], t: 112, l: [-20, -90], toe: -90, a: [118, 168, -1] }, { h: [91, 155], t: 95, l: [-62, -90], toe: -90, a: [183, 168, -1] }], f: [(c) => disc('plate', c.h, 10) + disc('hub', c.h, 3)],
    s: ['Kneel and hold the wheel under your shoulders.', 'Roll forward slowly, keeping your belly tight.', 'Pull the wheel back to where you started.'],
    w: 'don’t let your back sag. Roll only as far as you can control.' },
  burpee: { p: [{ h: [95, 100], t: 180, l: [95, 168, 1], toe: 40, a: [100, 7, -1] }, { h: [78, 146], t: 122, l: [96, 176, 1], toe: 90, a: [126, 172, -1] }, { ...PLANK, a: [134, 178, -1] }],
    s: ['Squat down and put your hands on the floor.', 'Jump or step your feet back into a push-up position.', 'Jump your feet in, stand up and jump with your arms up.'],
    w: 'don’t rush it. Step your feet instead of jumping to make it easier.' },
  farmer_carry: { p: [{ h: [95, 109], t: 180, l: [24, 8], L: [-16, -36], a: [3, 3] }, { h: [95, 109], t: 180, l: [-16, -36], L: [24, 8], a: [3, 3] }], f: [bells(90)],
    s: ['Pick up a heavy weight in each hand and stand tall.', 'Walk with short, steady steps.', 'Type the steps you walked in the Reps box.'],
    w: 'don’t lean or shrug. Keep your shoulders down and your belly tight.' },

  // More chest and shoulders
  decline_bench: { p: two({ h: [102, 108], t: 288, l: [98, 22] }, [62, 72, -1], [80, 101, -1]), b: [pad()], f: [(c) => disc('pad-end', at(c.f, c.lowLeg + 90, 8), 6), bar()],
    s: ['Hook your legs in, then lie back with your head lower than your hips.', 'Lower the bar slowly to your lower chest.', 'Press it back up until your arms are straight.'],
    w: 'a missed rep is hard to escape here. Use the safety bars or ask someone to watch.' },
  db_fly: { v: 'f', view: 'Seen from above', p: two({ h: [100, 108], t: 180, l: [124, 146, 0, 117, 134] }, [108, 72, 0, 121, 71], [164, 72, 0, 142, 66]), b: [() => `<rect class="g-box" x="82" y="22" width="36" height="112" rx="8"/>`], f: [bells(0)],
    s: ['Lie down with light weights over your chest, palms facing each other.', 'Open your arms wide with a small bend in your elbows.', 'Bring them back together, like a big hug.'],
    w: 'stop when your chest feels a stretch. Going lower strains your shoulders.' },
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
  superman: { p: [{ h: [97, 167], t: 90, l: [-90, -90], toe: -90, a: [90, 90] }, { h: [97, 167], t: 104, n: 98, l: [-102, -104], toe: -100, a: [106, 108] }],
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
    w: 'don’t pull on your neck or rush. Slow is harder and better.' },
  dead_bug: { p: [{ h: [102, 167], t: 270, l: [98, 94], L: [180, 90], a: [180, 180], A: [262, 262] }, { h: [102, 167], t: 270, l: [180, 90], L: [180, 90], a: [180, 180], A: [180, 180] }, { h: [102, 167], t: 270, l: [180, 90], L: [98, 94], a: [262, 262], A: [180, 180] }],
    s: ['Lie on your back with your arms up and knees over your hips.', 'Lower one arm and the opposite leg toward the floor.', 'Bring them back and switch. Left and right is one rep.'],
    w: 'keep your lower back flat on the floor. If it lifts, don’t reach as far.' },
  bird_dog: { p: [{ h: [93, 136], t: 99, l: [0, -90], L: [-86, -88], toe: -90, a: [96, 98], A: [2, 4] }, { h: [93, 136], t: 99, l: [0, -90], L: [0, -90], toe: -90, a: [2, 4], A: [2, 4] }, { h: [93, 136], t: 99, l: [-86, -88], L: [0, -90], toe: -90, a: [2, 4], A: [96, 98] }],
    s: ['Start on your hands and knees with a flat back.', 'Reach one arm forward and the opposite leg back.', 'Bring them in and switch. Left and right is one rep.'],
    w: 'don’t arch your back or lift your leg higher than your body.' },
  jumping_jack: { v: 'f', up: 6, p: [{ h: [100, 105], t: 180, l: [4, 1], a: [8, 6] }, { h: [100, 108], t: 180, l: [24, 22], a: [148, 162] }],
    s: ['Stand tall with your arms by your sides.', 'Jump your feet apart and swing your arms overhead.', 'Jump back to where you started.'],
    w: 'land softly on bent knees. To make it easier, step instead of jump.' }
};

export const hasGuide = (id) => Object.hasOwn(G, id);
export const guideText = (id) => ({ steps: G[id].s, watch: G[id].w, still: !!G[id].hold });

// One frame. `at` runs from 0 (first pose) to the last pose's number.
export function drawGuide(id, pos) {
  const ex = G[id];
  const i = Math.min(Math.floor(pos), Math.max(ex.p.length - 2, 0));
  const p = between(ex.p[i], ex.p[i + 1] || ex.p[i], pos - i);
  const front = ex.v === 'f';
  const top = at(p.h, p.t, p.len ?? BACK);
  const headAngle = p.n ?? p.t;
  const head = move(at(top, headAngle, 20), 0, p.hd ?? 0);

  const [hipR, hipL] = front ? [move(p.h, 9, 0), move(p.h, -9, 0)] : [p.h, move(p.h, -3, 0)];
  const [armR, armL] = front ? [move(top, 17, 0), move(top, -17, 0)] : [top, move(top, -2, 0)];
  const leg = limb(hipR, p.l, LEG, p.t);
  const legFar = limb(hipL, p.L ?? (front ? mirror(p.l) : p.l), LEG, p.t);
  const arm1 = limb(armR, p.a, ARM, p.t);
  const armFar = limb(armL, p.A ?? (front ? mirror(p.a) : p.a), ARM, p.t);
  const c = {
    front, h: arm1.end, H: armFar.end, f: leg.end, F: legFar.end, k: leg.joint, K: legFar.joint,
    hip: p.h, lowArm: arm1.low, lowLeg: leg.low, tilt: p.tilt, start: { hip: ex.p[0].h, t: ex.p[0].t }
  };

  const foot = (l, side) => {
    const flat = l.end[1] > 160 ? 90 : l.low + 90;
    return at(l.end, front ? side * 55 : p.toe ?? flat, front ? 7 : 11);
  };
  const part = (cls, from, l, tip) => line(cls, from, l.joint, l.end, ...(tip ? [tip] : []));
  const body = front
    ? `<path class="g-body" d="M${[move(top, -17, 0), move(top, 17, 0), move(p.h, 11, 0), move(p.h, -11, 0)].map(xy).join('L')}Z"/>`
    : line('back', p.h, top);
  const turn = 180 - headAngle;
  const face = front || ex.face
    ? '<circle cx="-5" cy="-2" r="1.9"/><circle cx="5" cy="-2" r="1.9"/><path d="M-5 4q5 4.500 10 0"/>'
    : '<circle cx="2" cy="-2" r="1.9"/><circle cx="9" cy="-2" r="1.9"/><path d="M2 4q4 3.500 7.500 0"/>';
  const props = (list) => (list || []).map((draw) => draw(c)).join('');

  return props(ex.b)
    + part(front ? 'leg' : 'far-leg', hipL, legFar, foot(legFar, -1)) + (front ? '' : part('far-arm', armL, armFar))
    + part('leg', hipR, leg, foot(leg, 1)) + body
    + `<g class="g-head" transform="translate(${xy(head)}) rotate(${turn.toFixed(1)})"><circle class="g-skull" r="${HEAD}"/>${face}</g>`
    + props(ex.f)
    + (front ? part('arm', armL, armFar) : '') + part('arm', armR, arm1);
}

const viewBox = (up = 0) => `${-up / 2} ${-up} ${200 + up} ${190 + up}`;
export const guideSvg = (id, pos, label) => `<svg viewBox="${viewBox(G[id].up)}" role="img" aria-label="${label}">${G[id].view ? `<text class="g-view" x="100" y="184">${G[id].view}</text>` : '<path class="g-floor" d="M8 184H192"/>'}<g>${drawGuide(id, pos)}</g></svg>`;
export const guideEnd = (id) => G[id].p.length - 1;

// Where he is after `ms`: rest at each pose, ease between them, then come back the same way
const MOVE = 1100, REST = 450;
export function guidePosition(id, ms) {
  const last = guideEnd(id);
  if (!last) return 0;
  const step = ms / (MOVE + REST);
  const n = Math.floor(step) % (last * 2);
  const k = Math.min(1, ((step % 1) * (MOVE + REST)) / MOVE);
  const eased = (1 - Math.cos(Math.PI * k)) / 2;
  return n < last ? n + eased : last * 2 - n - eased;
}
