// Makes the website in website/dist. It only reads the app's files, so the art and counts always match the app.
// Run: node website/build.mjs   (set SITE_URL=https://... once the address is known, for link previews)
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { drawFigure, guideSvg, drawGuide } from '../src/guide.js';
import { sproutSvg } from '../src/crew.js';
import { EXERCISES, BUILT_IN_ROUTINES } from '../src/data.js';
import { FOODS } from '../src/foods.js';
import { SUPPLEMENTS } from '../src/supplements.js';

const here = import.meta.dirname;
const out = path.join(here, 'dist');
const APP = 'https://kinetik-app.cloud.run';
const APK = 'https://github.com/gunnarmakizz/kinetik-fitness/releases/download/latest/Kinetik.apk';
const SITE = (process.env.SITE_URL || '').replace(/\/$/, '');
// Set this before launch and a Contact link appears in the footer
const CONTACT_EMAIL = '';
const TITLE = 'Kinetik: a simple workout log';
const ABOUT = 'A simple workout log with plans, food and recovery. No timers, no ads, free.';
const count = (n) => n.toLocaleString('en-US');

const mark = '<svg class="mark" viewBox="0 0 192 192" aria-hidden="true"><g fill="currentColor"><rect x="24" y="112" width="144" height="16" rx="8"/><rect x="36" y="92" width="24" height="56" rx="10"/><rect x="132" y="92" width="24" height="56" rx="10"/><path d="M68 104a28 28 0 0 1 56 0z"/></g><path class="mark-rays" d="M96 36v20M51 64l15 13M141 64l-15 13"/></svg>';

const HIPS = [[54, -50], [-54, 50]];
const WAVE_RIGHT = [[150, 185], [-20, -8]];
const WAVE_LEFT = [[20, 8], [-150, -185]];
const character = (name, [a, A]) => `<div class="figure-art stand stand-${name}"><svg viewBox="46 0 108 184" aria-hidden="true"><g class="${name}">${drawFigure({ v: 'f', p: [{ h: [100, 104], t: 180, l: [12, 4], a, A }] }, name, 0)}</g></svg></div>`;
const bell = character('bell', HIPS);
const ace = character('ace', WAVE_RIGHT);
const otis = character('otis', WAVE_LEFT);
const sprout = `<div class="stand stand-sprout">${sproutSvg().replace('0 0 100 100', '0 0 100 96')}</div>`;

const phone = (name, alt) => `<div class="phone"><img src="images/${name}.webp" width="540" height="1169" alt="${alt}" loading="lazy" decoding="async"></div>`;
const duo = (who, screen) => `<div class="duo">${who}${screen}</div>`;
const band = (cls, title, text, who, art) => `
  <section class="band ${cls}"><div class="wrap">
    <div class="words"><h2>${title}</h2><p>${text}</p>${who ? `<p class="who">${who}</p>` : ''}</div>
    ${art}
  </div></section>`;
const way = (name, steps, href, label) => `
      <div><h3>${name}</h3><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol><a class="btn" href="${href}">${label}</a></div>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${TITLE}</title>
<meta name="description" content="${ABOUT}">
<meta name="theme-color" content="#afccb2">
<meta property="og:type" content="website">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${ABOUT}">${SITE ? `
<meta property="og:url" content="${SITE}/">
<meta property="og:image" content="${SITE}/images/share.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${SITE}/">` : ''}
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preload" href="fonts/gabarito.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="styles.css">
<script src="squat.js" defer></script>
</head>
<body>
<header class="hero">
  <nav aria-label="Main"><span class="brand">${mark}Kinetik</span><a href="#get">Get the app</a></nav>
  <h1>You lift. Kinetik keeps track.</h1>
  <p class="sub">A simple workout log with plans, food and recovery. No timers.</p>
  <a class="btn" href="${APP}">Open Kinetik</a>
  <div class="lineup" role="img" aria-label="The Kinetik characters: Bell the kettlebell, Otis the turtle, Sprout and Ace">${bell}${otis}${sprout}${ace}</div>
</header>
<main>${band('band-log', 'Set, weight, reps, done', 'That’s the whole workout screen. Your last numbers are already there, so most sets take one tap.', 'Bell shows you the gym lifts.', duo(bell, phone('workout', 'The workout screen: a bench press with a weight, reps and a check mark for each set')))}
${band('band-show', 'Not sure how? Tap “Show me”', `All ${count(EXERCISES.length)} exercises have a picture, three short steps and one thing to watch for.`, 'Ace shows the bodyweight moves.', `<div class="show">
      <div class="pair" id="squat-pair"><figure class="figure-art">${guideSvg('bw_squat', 0, 'Ace standing tall')}<figcaption>Start</figcaption></figure><figure class="figure-art">${guideSvg('bw_squat', 1, 'Ace low in a squat')}<figcaption>Finish</figcaption></figure></div>
      <div class="moving" id="squat-moving" hidden><div class="figure-art">${guideSvg('bw_squat', 0, 'Ace doing a bodyweight squat')}</div><button type="button" class="pause">Pause</button></div>
    </div>`)}
${band('band-plans', 'Pick a plan or skip it', `There are ${count(BUILT_IN_ROUTINES.length)} ready plans for the gym or at home. You can build your own, or just start lifting.`, '', duo(ace, phone('plans', 'The plans screen, with gym and bodyweight plans')))}
${band('band-food', 'Simple food tracking', `Search ${count(FOODS.length)} foods. The ones you eat often wait at the top, one tap away.`, `Sprout also explains ${count(Object.keys(SUPPLEMENTS).length)} supplements, with links to the sources.`, duo(sprout, phone('food', 'The food screen: calories left today and a list of usual foods')))}
${band('band-rest', 'Rest days have a guide too', 'See what you trained and when, then follow easy stretches. Five slow breaths each.', 'Otis shows you each stretch.', duo(otis, phone('recovery', 'The recovery screen: a body map of recent training and a list of stretches')))}
  <section class="free"><div class="wrap">
    <h2>Free, with no ads</h2>
    <p>Nothing is locked behind a payment. You can download your workouts or delete your account any time.</p>
    <p class="secret">4 Strong days unlock a secret</p>
  </div></section>
  <section class="get" id="get"><div class="wrap">
    <h2>Put it on your phone</h2>
    <div class="ways">${way('iPhone', ['Open Kinetik in Safari.', 'Tap Share. If you don’t see it, tap the three dots first.', 'Tap Add to Home Screen.'], APP, 'Open Kinetik')}${way('Android', ['Download the app file.', 'Open it.', 'Allow the install when asked.'], APK, 'Download for Android')}${way('Computer', ['Open Kinetik in your browser.', 'Sign in with Google to see the same workouts everywhere.'], APP, 'Open Kinetik')}
    </div>
  </div></section>
</main>
<footer><div class="wrap"><span class="brand">${mark}Kinetik</span><span class="links"><a href="${APP}/privacy.html">Privacy</a>${CONTACT_EMAIL ? `<a href="mailto:${CONTACT_EMAIL}">Contact</a>` : ''}</span></div></footer>
</body>
</html>
`;

// The squat, drawn ahead of time so the page doesn't need the app's code. Timing matches the app: move, rest, come back.
const STEPS = 24;
const frames = Array.from({ length: STEPS + 1 }, (_, i) => drawGuide('bw_squat', i / STEPS));
const squat = `// Made by build.mjs
(() => {
  const frames = ${JSON.stringify(frames)};
  const [MOVE, REST] = [1100, 450];
  const moving = document.getElementById('squat-moving');
  const pair = document.getElementById('squat-pair');
  const figure = moving.querySelector('g.ace');
  const button = moving.querySelector('button');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let [paused, visible, spent, last, shown, request] = [false, false, 0, 0, -1, 0];
  function draw(now) {
    spent += last ? Math.min(100, now - last) : 0;
    last = now;
    const step = spent / (MOVE + REST);
    const eased = (1 - Math.cos(Math.PI * Math.min(1, ((step % 1) * (MOVE + REST)) / MOVE))) / 2;
    const n = Math.round((Math.floor(step) % 2 ? 1 - eased : eased) * (frames.length - 1));
    if (n !== shown) figure.innerHTML = frames[shown = n];
    request = requestAnimationFrame(draw);
  }
  function update() {
    moving.hidden = calm.matches;
    pair.hidden = !calm.matches;
    cancelAnimationFrame(request);
    last = 0;
    if (!calm.matches && !paused && visible) request = requestAnimationFrame(draw);
  }
  button.addEventListener('click', () => { paused = !paused; button.textContent = paused ? 'Play' : 'Pause'; update(); });
  calm.addEventListener('change', update);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(moving.parentElement);
  update();
})();
`;

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
cpSync(path.join(here, 'static'), out, { recursive: true });
writeFileSync(path.join(out, 'index.html'), html);
writeFileSync(path.join(out, 'squat.js'), squat);
console.log('Website ready in website/dist');
