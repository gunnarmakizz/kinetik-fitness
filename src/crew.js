// Otis looks after Recovery, and Blaze belongs to Plus Ultra. Bell and Ace live in guide.js.
import { skeleton, at, xy, line, disc, move, glasses, HEADS, BEARD } from './guide.js';

// Otis's head from the front, and from behind
const LOOK = HEADS.otis[0] + [-6, 6].map((x) => `<circle class="g-cheek" cx="${x * 1.65}" cy="5" r="2.1"/>${glasses(x, Math.sign(x))}`).join('');
export const OTIS_FACE = `${LOOK}<path class="g-o-smile" d="M-4.5 7q4.5 4.5 9 0"/>`;
export const OTIS_SKULL = HEADS.otis[0].replace(BEARD, '');

// Otis has one piece of shell for each stretch of the day. A piece lights up when a stretch is done.
export function otisSvg(done, total) {
  const edge = (deg) => [50 + 40 * Math.cos(deg * Math.PI / 180), 80 - 66 * Math.sin(deg * Math.PI / 180)];
  const pieces = Array.from({ length: total }, (_, i) => {
    const [from, to] = [180 - (i * 180) / total, 180 - ((i + 1) * 180) / total];
    const rim = Array.from({ length: 9 }, (_, k) => edge(from + ((to - from) * k) / 8));
    const lit = i < done ? ` g-o-lit${i === done - 1 ? ' g-o-new' : ''}` : '';
    return `<path class="g-o-piece${lit}" d="M50 80L${rim.map(xy).join('L')}Z"/>`;
  });
  const face = done >= total ? LOOK + '<path class="g-o-ink" d="M-6 6.5h12a6 6 0 0 1-12 0Z"/>' : OTIS_FACE;
  return `<svg viewBox="0 0 100 86" aria-hidden="true"><g>${pieces.join('')}<g transform="translate(50 51) scale(1.35)">${face}</g></g></svg>`;
}

// Sprout knows about supplements
export const sproutSvg = () => `<svg class="sprout" viewBox="0 0 100 100" aria-hidden="true"><g class="sprout-leaves"><path class="g-p-stem" d="M50 40Q48 26 50 17"/><path class="g-p-leaf" d="M50 23Q30 25 24 7Q46 3 50 23Z"/><path class="g-p-leaf-far" d="M50 21Q52 1 76 5Q74 25 50 21Z"/></g><circle class="g-p-body" cx="50" cy="66" r="30"/>${[-1, 1].map((n) => `<circle class="g-p-ink" cx="${50 + n * 10}" cy="64" r="3.4"/><circle class="g-cheek" cx="${50 + n * 18}" cy="72" r="4"/>`).join('')}<path class="g-p-smile" d="M41 73q9 9 18 0"/></svg>`;

// Something calm from Otis, a new one each day
export const SAYINGS = [
  'Slow is still forward.', 'Rest is part of the work.', 'No shell was built in a day.', 'A calm breath goes a long way.',
  'Small steps still cross the beach.', 'Let today be the easy day.', 'The strong also sit down.', 'Breathe first. Then reach.',
  'There is no rush on this path.', 'Loosen up. Tomorrow can wait.', 'Good things take their time.', 'Be kind to tired legs.'
];
export const sayingFor = (day) => SAYINGS[Math.round(Date.parse(day) / 86400000) % SAYINGS.length];

// How tall Blaze's flame is: it grows with every Strong day, fastest at first, up to 30 days
export const flameSize = (days) => 1 + 0.9 * Math.sqrt(Math.min(1, Math.max(0, days - 4) / 26));

// Hands on his hips, then both arms up
const POWER = { v: 'f', p: [
  { h: [100, 104], t: 180, l: [12, 4], a: [54, -50] },
  { h: [100, 108], t: 180, l: [24, 8], a: [98, 188] }
] };
const SPARKS = [[-60, -30], [58, -38], [-64, 12], [64, 8], [-48, 46], [50, 44]];

// Blaze, with `power` from 0 (standing) to 1 (going all out)
export function drawBlaze(days, power) {
  const { p, top, head, hipR, hipL, armR, armL, leg, legFar, arm, armFar, toe, toeFar } = skeleton(POWER, power);
  const size = flameSize(days);
  const grow = 1 + power * 0.18;
  const [x, y] = [p.h[0], (p.h[1] + top[1]) / 2 - 8];
  const glow = Math.max(0, (power - 0.3) / 0.7);
  const sparks = glow ? SPARKS.map(([dx, dy], i) => `<path class="g-b-spark" opacity="${glow.toFixed(2)}" d="M0 -9Q1 -2 7 0Q1 2 0 9Q-1 2 -7 0Q-1 -2 0 -9Z" transform="translate(${xy([x + dx * (0.8 + 0.2 * power), y + dy])}) scale(${0.6 + 0.2 * (i % 3)})"/>`).join('') : '';
  const limbs = (from, l, tip) => line('b-leg', from, l.joint, l.end) + line('b-boot', l.end, tip);
  const arms = (from, l) => line('b-arm', from, l.joint, l.end) + disc('b-glove', l.end, 6.5);
  const chest = move(top, 0, 17);
  const flame = `<g transform="translate(0 10) scale(${(1 + (size - 1) * 0.3).toFixed(3)} ${(size * grow).toFixed(3)}) translate(0 -10)"><g class="g-b-flicker"><path class="g-b-flame" d="M0 17C-15 17 -21 7 -18 -5C-17 -10 -14 -14 -14 -20C-9 -17 -8 -14 -7 -12C-6 -22 -3 -31 5 -39C4 -29 9 -25 11 -19C13 -21 13 -24 13 -27C20 -19 21 -9 19 -1C18 10 11 17 0 17Z"/></g></g>`;
  const grin = power > 0.5
    ? '<path class="g-b-teeth" d="M-7 5H7Q6 12.5 0 12.5Q-6 12.5 -7 5Z"/>'
    : '<path class="g-b-line" d="M-5 7.5Q2 9.5 6.5 4.5"/>';
  const face = `<path class="g-b-face" d="M0 16C-11 16 -15 9 -13 0C-11 -7 -5 -8 -3 -16C4 -11 13 -7 13 2C13 11 8 16 0 16Z"/><path class="g-b-line" d="M-10.5 -7.5L-3.5 -4.5M10.5 -7.5L3.5 -4.5"/><circle class="g-b-ink" cx="-6" cy="-0.5" r="2.4"/><circle class="g-b-ink" cx="6" cy="-0.5" r="2.4"/>${grin}`;
  return sparks + limbs(hipL, legFar, toeFar) + limbs(hipR, leg, toe)
    + `<path class="g-b-suit" d="M${[move(top, -18, 0), move(top, 18, 0), move(p.h, 10, 0), move(p.h, -10, 0)].map(xy).join('L')}Z"/>`
    + `<path class="g-b-glove" transform="translate(${xy(chest)})" d="M0 -9q9 8 6 15q-2 5 -6 5q-5 0 -6.5 -5q-1 -5 3 -8q0 3 2 4q3 -4 1.5 -11z"/>`
    + `<g class="g-b-head" transform="translate(${xy(head)})">${flame}${face}</g>` + arms(armL, armFar) + arms(armR, arm);
}
export const blazeSvg = (days, power, box) => `<svg viewBox="${box}" aria-hidden="true"><g>${drawBlaze(days, power)}</g></svg>`;
