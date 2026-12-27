# Kinetik — App Store & Google Play Submission Guide

Because Kinetik uses **Capacitor** with `server.url` set to **`https://kinetik-app.cloud.run`**, every web patch/update you redeploy to Cloud Run shows up inside the installed iOS and Android apps automatically — no store re-review needed for UI or feature updates!

## Ready-to-Use Assets Already in This Repo
- **App ID / Bundle ID:** `run.cloud.kinetik.app`
- **Privacy Policy URL:** `https://kinetik-app.cloud.run/privacy.html`
- **App Icons:** `public/icons/`
  - `icon-192.png` (192×192 PWA / Android)
  - `icon-512.png` (512×512 PWA / Google Play)
  - `icon-512-maskable.png` (512×512 Android adaptive icon)
  - `icon-1024.png` (1024×1024 opaque square for Apple App Store)
  - `apple-touch-icon.png` (180×180 iOS home screen)

---

## Option A: Google Play Store (Android — \$25 one-time)

1. Clone this repo on a computer with **Android Studio**:
   ```bash
   git clone https://github.com/gunnarmakizz/kinetik-fitness.git
   cd kinetik-fitness
   npm install
   npm run build
   npx cap sync android
   npx cap open android
   ```
2. In **Android Studio**:
   - **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**.
   - Create/save your upload keystore securely.
3. In **Google Play Console**:
   - Create a new app (`Kinetik`).
   - Upload the signed `.aab` to **Internal testing** first, then Production.
   - Set Privacy Policy URL to `https://kinetik-app.cloud.run/privacy.html`.
   - Upload `public/icons/icon-512.png` and 2–4 phone screenshots.

*(Alternative shortcut: paste `https://kinetik-app.cloud.run` into [PWABuilder](https://www.pwabuilder.com) to download a signed Android `.aab` directly in your browser.)*

---

## Option B: Apple App Store (iOS — \$99/year)

1. Clone this repo on a **Mac with Xcode** (or connect it to **Xcode Cloud / Codemagic**):
   ```bash
   git clone https://github.com/gunnarmakizz/kinetik-fitness.git
   cd kinetik-fitness
   npm install
   npm run build
   npx cap sync ios
   npx cap open ios
   ```
2. In **Xcode**:
   - Select the `App` target → **Signing & Capabilities** → pick your Apple Developer Team.
   - Drop `public/icons/icon-1024.png` into `App/Assets.xcassets/AppIcon`.
   - **Product → Archive → Distribute App → App Store Connect**.
3. In **App Store Connect**:
   - Add Privacy Policy URL: `https://kinetik-app.cloud.run/privacy.html`.
   - Add screenshots, description, and submit for TestFlight / App Store Review.

> **Important for Google Sign-In in native WebViews:** For App Store review, note that native iOS `WKWebView` may prefer either in-app browser auth (e.g. `@capacitor-firebase/authentication`) or Apple Sign-In if Google Sign-In is required inside the native binary.
