# Kinetik

Simple, fast, timer-free strength and nutrition tracker — installable as an app on iOS, Android, and desktop with zero paywalls.

- **Permanent App Link:** https://kinetik-app.cloud.run *(backup: https://kinetik-fitness-205856415089.us-east1.run.app)*
- **Android APK Download:** [Kinetik.apk](https://github.com/gunnarmakizz/kinetik-fitness/releases/download/latest/Kinetik.apk)
- **Privacy Policy:** https://kinetik-app.cloud.run/privacy.html

## Features (5 Tabs)

- **Today** — Your next workout first, a one-tap check-in, and the week at a glance.
- **Workout** — Fast, timer-free live logger with pure **Set | Weight | Reps | Done** rows, searchable exercises, a tap-in "Show me" guide for every built-in exercise, a start without a plan, and new-best alerts.
- **Plans** — Ready-to-use training templates plus a search-based builder for your own plans.
- **Food** — Simple daily calorie and macro tracking with search first and your usual foods one tap away.
- **Recovery** — A body map of what you trained and when, with easy stretches Otis walks you through. Five slow breaths each, no timers.
- **Progress** (opens from Today) — A 4 week calendar, how far each lift has come, and recent workouts. **Spreadsheet export** and account controls are in Settings.
- **Cloud Sync** — Google Sign-In with owner-scoped Cloud Firestore persistence (`workouts`, `routines`, `nutritionLogs`, `userSettings`).

## Install as an App

- **Android (Direct APK):** Download [Kinetik.apk](https://github.com/gunnarmakizz/kinetik-fitness/releases/download/latest/Kinetik.apk) (sign into GitHub first on private repo) and install.
- **iPhone / iPad (Safari):** Open https://kinetik-app.cloud.run → tap **Share** → **Add to Home Screen**.
- **Android / Desktop (Chrome / Edge):** Open https://kinetik-app.cloud.run → open **Settings** (the gear) → **Install Kinetik**.

## Development & Updates

```bash
npm install
npm run dev       # Local Vite dev server
npm run build     # Production build into dist/
npm start         # Express server serving dist/ on PORT (default 8080)
npm test          # Browser tests against a throwaway local database (first run: npm ci --prefix tests; needs Java 21)
```

Pushing to `main` runs the tests and, only if they pass, rebuilds and publishes **`Kinetik.apk`** to GitHub Releases. Redeploy Cloud Run to ship live web updates immediately to all installed PWA and APK users.

The APK is signed with the permanent Kinetik key, stored as the Actions secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. Keep a private backup of that key: without it, installed apps cannot be updated. Running the workflow by hand on another branch builds a test APK without publishing it.
