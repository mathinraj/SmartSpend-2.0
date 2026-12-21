# SpendTrak for Android

Native Android app for SpendTrak, built with Expo (React Native). It lives alongside the Next.js web app in the repo root and shares no runtime code with it. All data is stored on the device in SQLite.

Install it from [Google Play](https://play.google.com/store/apps/details?id=com.mathinraj.spendtrak), or get the APK from [GitHub releases](https://github.com/mathinraj/SmartSpend-2.0/releases/latest). Both are signed with the same key, so one can update the other.

<a href="https://play.google.com/store/apps/details?id=com.mathinraj.spendtrak"><img alt="Get it on Google Play" src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" height="80"></a>

## Run it

Requirements: Node.js 20+, Android Studio with an emulator (or a USB-connected phone), and `adb` on your `PATH`.

```bash
cd mobile
npm install
npm run android        # starts Metro and opens the app in Expo Go on the emulator
```

Press `r` in the terminal to reload, `m` for the dev menu. In the app, Home or Settings has **Load sample data** to explore with demo accounts and transactions.

## Checks

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Working on it with AI agents

`AGENTS.md` holds the project conventions (folder layout, data-layer rules, UI rules, roadmap). Point agents at it before asking for changes.
