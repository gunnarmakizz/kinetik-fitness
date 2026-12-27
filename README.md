# Kinetik (v1.3.0)

Adaptive strength, cardio, nutrition, and recovery tracker — installable as an app on iOS, Android, and desktop with zero paywalls.

- **Permanent App Link:** https://kinetik-app.cloud.run *(backup: https://kinetik-fitness-205856415089.us-east1.run.app)*
- **Android APK Download:** https://github.com/gunnarmakizz/kinetik-fitness/releases/download/latest/Kinetik.apk
- **Privacy Policy:** https://kinetik-app.cloud.run/privacy.html

## Features

- **Today** — Flexible weekly consistency ring, 3-tap Daily Readiness Check-in (Sleep, Energy, Soreness) that scales target weights/sets, equipment switcher (`Full Gym` / `Dumbbells` / `Bodyweight`), and 1-tap cardio/mobility logging.
- **Train** — Fast live workout logger with inline `Prev` performance, smart progressive overload target chips, sticky drift-free rest timer with audio chime, Quick-Note parser (`Bench Press 185x5, 190x5`), 1-tap **Plate Calculator**, double-tap confirmation on destructive actions, searchable exercise picker, and live PR detection.
- **Plans** — Built-in **PPL**, **5/3/1 Boring But Big**, **GZCLP**, **Marathon Prep (Runner Strength)**, **Dumbbell Full Body**, and **Bodyweight Express**, plus unlimited custom routines.
- **Nutrition** — MacroFactor-style daily calorie/protein/carb/fat tracking, 1-tap meal presets, clickable **Past 7 days** history, and adaptive target calculator.
- **Progress** — Estimated 1RM trend charts (Epley formula), rolling 30-day volume, per-muscle recovery readiness bars, movement pattern balance, workout history, 1-click **CSV / JSON export**, and in-app **Delete account & data**.
- **Cloud Sync** — Google Sign-In with owner-scoped Cloud Firestore persistence (`workouts`, `routines`, `nutritionLogs`, `userSettings`).

## Install as an App

- **Android (Direct APK):** Download [Kinetik.apk](https://github.com/gunnarmakizz/kinetik-fitness/releases/download/latest/Kinetik.apk) (sign into GitHub first on private repo) and install.
- **iPhone / iPad (Safari):** Open https://kinetik-app.cloud.run → tap **Share** → **Add to Home Screen**.
- **Android / Desktop (Chrome / Edge):** Open https://kinetik-app.cloud.run → click **Install App** in the header.

## Development & Updates

```bash
npm install
npm run dev       # Local Vite dev server
npm run build     # Production build into dist/
npm start         # Express server serving dist/ on PORT (default 8080)
```

Push to `main` to run CI and automatically rebuild & publish **`Kinetik.apk`** to GitHub Releases. Redeploy Cloud Run to ship live web updates immediately to all installed PWA and APK users.
