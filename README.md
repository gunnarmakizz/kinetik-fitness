# Kinetik

Adaptive strength, cardio, nutrition, and recovery tracker — installable as an app on iOS, Android, and desktop with zero paywalls.

**Permanent App Link:** https://kinetik-app.cloud.run  
*(Backup URL: https://kinetik-fitness-205856415089.us-east1.run.app)*

## Features

- **Today** — Flexible weekly consistency ring, 3-tap Daily Readiness Check-in (Sleep, Energy, Soreness) that scales target weights/sets, equipment switcher (`Full Gym` / `Dumbbells` / `Bodyweight`), and 1-tap cardio/mobility logging.
- **Train** — Fast live workout logger with inline `Prev` performance, smart progressive overload target chips, built-in rest timer with audio chime, Quick-Note parser (`Bench Press 185x5, 190x5`), 1-tap **Plate Calculator**, searchable exercise picker, and live PR detection.
- **Plans** — Built-in **PPL**, **5/3/1 Boring But Big**, **GZCLP**, **Marathon Prep (Runner Strength)**, **Dumbbell Full Body**, and **Bodyweight Express**, plus unlimited custom routines.
- **Nutrition** — MacroFactor-style daily calorie/protein/carb/fat tracking, 1-tap meal presets, and adaptive target calculator.
- **Progress** — Estimated 1RM trend charts (Epley formula), per-muscle recovery readiness bars, push/pull/squat/hinge/core movement balance, workout history, and 1-click **CSV / JSON export**.
- **Cloud Sync** — Google Sign-In with owner-scoped Cloud Firestore persistence (`workouts`, `routines`, `nutritionLogs`, `userSettings`).

## Install as an App (PWA)

- **iPhone / iPad (Safari):** Open https://kinetik-app.cloud.run → tap **Share** → **Add to Home Screen**.
- **Android (Chrome):** Open https://kinetik-app.cloud.run → tap **Install App** in the header (or browser menu → **Install app**).
- **Desktop (Chrome / Edge):** Click **Install App** in the header or the install icon in the address bar.

## Development

```bash
npm install
npm run dev       # Local Vite dev server
npm run build     # Production build into dist/
npm start         # Express server serving dist/ on PORT (default 8080)
```

## Shipping Updates & Patches

1. Make changes and bump `CACHE_NAME` in `public/sw.js` if shell assets changed.
2. Push to `main` (CI builds and checks `server.js` automatically).
3. Redeploy to Cloud Run:
   ```bash
   npm run build
   CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy kinetik-fitness \
     --project="brilliant-text-14flp" \
     --source . --no-build --base-image=nodejs22 --run-upload \
     --region=us-east1 --max=1 --no-cpu-boost --allow-unauthenticated \
     --labels=managed-by=antigravity --quiet
   ```
   The permanent link `https://kinetik-app.cloud.run` automatically routes to the latest revision, and installed apps receive an update notification on reload.
