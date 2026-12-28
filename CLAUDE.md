# Kinetik

Ultra-simple, timer-free, rep-first fitness PWA with Capacitor Android/iOS shells. Vanilla JS, Vite, Express, Firebase.

## Product rules (strict)
- Simple, calm, fast, mobile-first: usable at 360-430px, tap targets at least 44px.
- ZERO timers: no rest timer, countdown, audio chime or elapsed workout clock.
- Logging is Set | Weight | Reps | Done. Nothing more.
- WCAG AA contrast in light and dark, global `:focus-visible` rings, `[hidden] { display: none !important; }`.
- Escape user-generated text with `esc()`. Neutralize CSV formula injection.
- Every personal Firestore collection is single-owner (`ownerId == request.auth.uid`), default deny, no public reads.
- Day logic uses local `dayKey()`, never UTC date strings.
- Plus Ultra stays `[hidden]` until 4 consecutive local days of "Strong" check-ins. The Today card may hint at "a secret" but does not name it before then.

## Verify
`npm run build && node --check server.js`

## Team
User -> pm-director -> graphics-department, design-systems-lead, bug-fixer, coder.
On demand: firestore-rules-author (the only agent that edits `firestore.rules`) and firebase-rules-auditor (read-only).

## File ownership
Only one agent writes a file at a time. pm-director assigns files per task; these are the defaults.

| Files | Default owner |
| --- | --- |
| `src/styles.css` | design-systems-lead (graphics-department only when assigned, e.g. Plus Ultra styling) |
| `public/icon.svg`, `public/icons/`, Android `mipmap-*`, iOS AppIcon, splash screens | graphics-department |
| `src/main.js`, `index.html` | coder (bug-fixer for fixes, graphics-department for SVG charts, when assigned) |
| `src/data.js`, `src/firebase.js`, `server.js`, `vite.config.js`, `capacitor.config.json`, `public/manifest.webmanifest`, `.github/workflows/`, docs | coder |
| `public/sw.js` | coder for logic, pm-director for `CACHE_NAME` |
| `package.json` | coder for dependencies, pm-director for version |
| `firestore.rules` | firestore-rules-author only |
| `firebase-blueprint.json` | firestore-rules-author, together with rules changes |

## Releases
1. Bump the `package.json` version and `public/sw.js` `CACHE_NAME`.
2. Pass the verify command.
3. If `firestore.rules` changed, firebase-rules-auditor must score it at least 4/5 before rules are deployed.
4. Pushing to `main` runs CI and republishes Kinetik.apk, so treat it as a release and get the user's explicit approval.
5. Deploying to Cloud Run or deploying rules needs its own explicit user approval.

Never force-push or delete cloud resources without explicit user approval.
