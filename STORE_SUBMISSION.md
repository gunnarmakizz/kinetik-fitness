# Kinetik — App Store & Google Play Submission Guide

Because Kinetik uses **Capacitor** with `server.url` set to **`https://kinetik-app.cloud.run`**, every web patch/update you redeploy to Cloud Run shows up inside the installed iOS and Android apps automatically — no store re-review needed for UI or feature updates!

## Ready-to-Use Assets Already in This Repo
- **App ID / Bundle ID:** `run.cloud.kinetik.app`
- **Privacy Policy URL:** `https://kinetik-app.cloud.run/privacy.html`
- **In-App Account & Data Deletion:** Available under **Progress → Delete account & data** (required by both Apple App Store and Google Play for apps with sign-in).
- **App Icons:** `public/icons/` (`icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, `icon-1024.png`, `apple-touch-icon.png`)
- **Sideload Android APK (for personal testing only):** [Latest Kinetik.apk](https://github.com/gunnarmakizz/kinetik-fitness/releases/download/latest/Kinetik.apk) — *Google Play requires a signed `.aab` keystore below.*

---

## Data Safety & App Store Privacy Nutrition Label Checklist

| Data Type | Collected | Linked to User | Used For | Shared / Sold |
|---|---|---|---|---|
| Email & Name (Google Sign-In, optional) | Yes (only on sign-in) | Yes | Authentication & cloud sync | No |
| Fitness & Health Logs (workouts, reps, weights, body weight, macros) | Yes (user-entered) | Yes | Core app functionality | No |
| Advertising / Tracking IDs | No | No | — | No |

- **Encryption in transit:** Yes (HTTPS enforced).
- **User can delete data/account:** Yes (in-app **Progress → Delete account & data** wipes `workouts`, `routines`, `nutritionLogs`, `userSettings`, and deletes the Firebase Auth account).
- **Screenshot specs:** Phone `1080×2400` (Play Store, 2–8 PNGs) / `1290×2796` (iPhone 6.7", 3–10 PNGs).

---

## Option A: Google Play Store (Android — \$25 one-time)

1. Clone this repo on a computer with **Android Studio**:
   ```bash
   git clone https://github.com/gunnarmakizz/kinetik-fitness.git
   cd kinetik-fitness
   npm install && npm run build
   npx cap sync android && npx cap open android
   ```
2. **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**. Save your upload keystore securely.
3. In **Google Play Console**, upload `.aab` to Internal testing, complete the Data Safety form using the table above, set Privacy Policy to `https://kinetik-app.cloud.run/privacy.html`, and attach `public/icons/icon-512.png` + screenshots.

---

## Option B: Apple App Store (iOS — \$99/year)

1. Clone on a **Mac with Xcode** (or connect to Xcode Cloud / Codemagic):
   ```bash
   git clone https://github.com/gunnarmakizz/kinetik-fitness.git
   cd kinetik-fitness
   npm install && npm run build
   npx cap sync ios && npx cap open ios
   ```
2. In **Xcode**, set your Signing Team on `App`, confirm `AppIcon` uses `public/icons/icon-1024.png`, then **Product → Archive → Distribute App → App Store Connect**.
3. Complete App Privacy using the table above and set Privacy Policy URL to `https://kinetik-app.cloud.run/privacy.html`.

> **Native iOS OAuth note:** App Store review for native `WKWebView` apps using Google Sign-In may require adding `@capacitor-firebase/authentication` or Sign in with Apple before public review.
