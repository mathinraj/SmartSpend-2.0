This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint, typecheck, and `npm test` before declaring any task done. Tests use Node's built-in test runner (no extra packages): `*.test.ts` files next to the code, with `node:sqlite` standing in for expo-sqlite in database tests (see `src/db/sync.test.ts`).

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

---

# SpendTrak (project-specific)

Android-first native port of the SpendTrak web app (the Next.js app in the repo root). Offline, private, no backend: all data lives in on-device SQLite. Feature reference for parity is the root `README.md`; reuse its behavior and category/currency data, not its code.

## Layout

```
src/
  app/                 Routes only
    _layout.tsx        Providers + root stack; `Stack.Protected` shows onboarding until `settings.onboarded`
    onboarding.tsx     First run: welcome → name → currency
    (tabs)/            Native bottom tabs: index (Home), history, accounts, analytics
    transaction/       new (modal), [id] (detail), edit/[id] (modal)
    account/           new (modal), [id] (edit modal), pay-bill (credit card payment as a transfer)
    planned/           index (list), new, [id] (modals)
    splits/            index (people), person/[name], add-person, entry, settle (modals)
    settings.tsx       Pushed screen; customize (theme, Home layout, balances, default type), security, reminders likewise
    categories/        index (list), new, [id] (modals)
    profile.tsx, currency.tsx, pin-setup.tsx  Modals
  components/
    ui/                Design-system primitives (Text, Card, Screen, FormScreen, Button, Chip, Field, SwitchRow, ...)
    charts/            DonutChart (react-native-svg), MonthBars, BarChart, CategoryBreakdown (plain Views)
    analytics/         One component per Analytics tab (overview, categories, cards, accounts, trends); each takes an `AnalyticsScope`
    lock-gate.tsx      PIN overlay shown at launch and after the lock timeout
    *.tsx              Feature components (transaction-form, account-form, planned-form, pin-pad, rows)
  constants/           theme tokens, default categories, currencies
  db/                  The only place that runs SQL: migrations + one module per table
  hooks/               use-db-query, use-settings, use-theme
  lib/                 Pure helpers (formatting, ids, account display); lib/sms/ is SMS import (parser, import, review)
  types/models.ts      Domain types shared by db, hooks, and UI
```

## Data layer rules

- All SQL lives in `src/db/`. Screens never call `db.runAsync` directly; they call a function from `src/db/*` and read with `useDbQuery(fn, watchedTables, ...args)`, which re-runs automatically when a watched table changes. Don't add global state stores for database data.
- Schema changes: append a new function to `MIGRATIONS` in `src/db/migrations.ts`. Never edit a shipped migration.
- Change tracking (for Drive sync) is done by SQLite triggers: rows get `updated_at` when a tracked column changes, and deletes leave a row in `deleted_records`. Plain SQL writes are tracked automatically; to apply data from elsewhere, use `mergeIntoDb` (it writes with explicit `updated_at` so rows aren't re-stamped). An account's balance changing isn't an edit; `updateAccount` stamps manual corrections itself. A new synced table or column needs: triggers in a new migration, `SYNC_COLUMNS` and the file mapping in `src/lib/sync-format.ts`, and the same change in the web app's `src/utils/syncFormat.js`.
- History's running balance (`getRunningBalances`) is derived the other way round: it starts from stored balances and undoes `balanceDeltas` newest-first, so it stays correct only while every balance change goes through those deltas.
- Account balances are stored, not derived. Only `addTransaction` / `deleteTransaction` (or a new function that uses the same `applyBalance` logic inside `withTransactionAsync`) may change them. Editing a transaction = reverse the old effect, apply the new one, in one SQL transaction.
- Never write `DELETE FROM table` without a `WHERE`: SQLite then truncates the table in one step and skips the change events `useDbQuery` relies on, so screens show stale data. Use `DELETE FROM table WHERE 1` to clear a table.
- `withTransactionAsync` cannot be nested. Functions meant to be composed inside another transaction (like `insertTransaction`) must not open their own. On the main connection transactions are queued (`queueTransactions`, applied in `migrateDbIfNeeded`), so two started at once wait their turn instead of failing with "cannot start a transaction within a transaction"; a nested one would now hang rather than throw.
- Month ranges come from `monthRange` / `monthKeyRange` / `monthKeyOf` in `src/lib/format.ts`, which follow `settings.monthStartDay` (1–28, device-only; the root layout sets it during render and remounts the stack when it changes, like the language). Totals grouped by calendar month in SQL (12-month trends, History's calendar) use `calendarMonthRange`. `excludeSavingsFromBalance` (device-only) leaves bank accounts with sub-type `savings` out of Home's total.
- Dates are local `YYYY-MM-DD` strings; use `toDateKey` / `parseDateKey` from `src/lib/format.ts`, never `new Date('YYYY-MM-DD')` (parses as UTC).
- Category IDs match the web app so web JSON backups can be imported later.
- Custom account types live in `settings.customAccountTypes` (web format); accounts point at one with `custom_type_id` and copy its emoji into `icon`, so `accountEmoji` needs no type lookup. Account order is `sort_order`, shown within each type group on the Accounts tab.
- `src/db/backup.ts` reads and writes the web app's JSON backup format (web field names like `billingDate`, `splitLedger`). When adding a table or column, add it to both `buildBackup` and `importBackup` so backups stay round-trippable between the two apps.
- Split balances: positive = they owe you. `split_paid` and `settlement`/`paid` raise it; `split_owed` and `settlement`/`received` lower it (same as the web app). Shares created from an expense carry its `transaction_id` and are deleted with it.
- Split expenses: `split_amount` is the total of the other people's shares. `deduct_my_share` (set from `splitBankDeduction` when the expense is created, never recomputed) makes `applyBalance` take only `amount - split_amount` from the account. Spending totals (`getPeriodSummary`, `getCategoryTotals`, `getMonthlyTotals`) take a `SplitAmountMode` and count only your share when it is `my_share` (the default, like the web app). They also take an optional `accountIds` list (empty = all accounts) that filters on `account_id`; transfers never count toward these totals. Analytics date ranges come from `periodRange` in `src/lib/analytics-period.ts`; aggregate queries that aren't about a single table live in `src/db/analytics.ts`.

## App size

- Release builds use R8 code shrinking, resource shrinking, and compressed native libraries (`useLegacyPackaging`), set through the `expo-build-properties` plugin in `app.json` (mirrored in `android/gradle.properties`, which is regenerated by prebuild). Build with `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a` (about 19 MB). If the native compile fails without a clear error (clang processes killed), stop Metro and the Gradle daemon and add `--max-workers=3`.
- Release signing: `plugins/with-release-signing.js` signs release builds with the keystore named by the `SPENDTRAK_RELEASE_*` properties in `~/.gradle/gradle.properties` (outside the repo; never commit the keystore or passwords). Without them the build falls back to the public debug key and logs a warning; never publish such an APK. Every published version must use the same keystore, or users can't update.
- Build and release troubleshooting (keystore, trust store, version guard, emulator commands, Play declarations) is in `docs/HANDOVER.md`.
- Run release builds from a plain terminal, not Cursor's agent shell: there, native compiles (`react-native-worklets` first) are killed after about 13 s with no error, and the shell's `GRADLE_USER_HOME` skips `~/.gradle/gradle.properties` (keystore and corporate trust store).
- `npm run release:android` (`scripts/build-releases.sh`) builds all release packages into the gitignored `releases/<version>/`, with their SHA-256 hashes: the arm64-v8a APK, the universal APK and the Play bundle. Every build script first runs `scripts/sync-native.sh`, which regenerates `android/` with prebuild (keeping `package.json` as is, and clearing the native libraries' CMake caches in `node_modules/*/android/.cxx`) when its version differs from `app.json` or when `app.json`, `package.json`, `plugins/` or `modules/` changed since; `--force` always regenerates. Bumping the version means editing `app.json` only. A direct `./gradlew` build of an out-of-date `android/` fails on purpose (`plugins/with-version-guard.js`). `build-one.sh` retries a failed build with one worker, because native compiles (precompiled headers especially) are killed without a message when memory runs short.
- Two store builds, both through `scripts/build-one.sh`:
  - `play` builds the Google Play bundle (`.aab`, all processor types) with `EXPO_PUBLIC_DISTRIBUTION=play`.
  - `github [abis|all]` builds a GitHub release APK: `github` (arm64-v8a) or `github all` (universal). GitHub releases ship those two; the updater gives other phones the universal one. Each build overwrites `app-release.apk`, which `build-releases.sh` copies out after each.
  - `PLAY_BUILD` (`src/lib/distribution.ts`) removes what Play forbids: the GitHub update check (Settings shows a Google Play link instead) and the Contribute links. Anything new that downloads APKs or links to outside payments must also check `PLAY_BUILD`.
  - The script reruns the JS bundle task each time, because Gradle doesn't see `EXPO_PUBLIC_*` changes.
- Upload to Play with the same release keystore as the GitHub APKs, and choose "use existing app signing key" when enrolling in Play App Signing, so GitHub installs can update from Play. A Play upload needs a `versionCode` higher than any published APK.
- `app.json` blocks `SYSTEM_ALERT_WINDOW` and the legacy storage permissions (`android.blockedPermissions`); files go through the Storage Access Framework pickers, which need no permission.
- `expo-image-picker` is configured in `app.json` with camera and microphone permissions off; the app only reads the photo library.
- Don't add native packages the app doesn't import; each one adds native libraries and code. After adding any native module, test the release APK, not just Expo Go: R8 can strip code a library loads by reflection, which only fails in release builds (fix with keep rules in `android/app/proguard-rules.pro`).

## Device features

- PDF and Excel exports share one `buildReport` (`src/db/reports.ts`); `src/lib/report-files.ts` renders it as HTML for `expo-print` and as .xlsx. Request the PDF as base64 and write it yourself: in Expo Go the printed file's own URI can't be read back. Android's print engine fails on CSS `@page` margins, so pad the body instead.
- Anything that opens system UI the app goes to the background for (share sheet, file picker, biometric prompt) must run inside `withLockSuppressed` from `src/lib/lock.ts`, or the app lock will trigger on return.
- The lock PIN or password (`settings.lockType`) is stored only as a salted SHA-256 hash in `expo-secure-store`, never in SQLite or backups.
- Logos (Brandfetch) and feedback (EmailJS) read `EXPO_PUBLIC_BRANDFETCH_CLIENT_ID` and `EXPO_PUBLIC_EMAILJS_*` from the gitignored `mobile/.env.local` (same public keys as the web app's `.env.local`); without them the logo picker hides and feedback explains it isn't set up. EAS cloud builds need these as EAS environment variables. EmailJS rejects app requests unless "Allow EmailJS API for non-browser applications" is on in its dashboard, and "Use Private Key" must stay off (a private key can't be kept secret inside an app).
- Exports go through `exportWithPrompt` in `src/lib/backup-actions.ts`: "Save to Files" writes into a `spendtrak-backup` folder in Downloads through the Storage Access Framework (Android doesn't allow picking the Downloads root itself, so the user picks or creates the subfolder once; its URI is remembered in `settings.backupFolderUri`), "Share to an app" opens the share sheet. Only the JSON data backup can be imported; reports (Excel, PDF, CSV) are read-only.
- Google Drive sync (`src/lib/drive-sync.ts`, screen `src/app/drive.tsx`): one gzip JSON file, `spendtrak-sync.json.gz`, in the hidden Drive app folder, shared with the web app (`src/utils/driveSync.js` and `syncFormat.js` in the repo root, which must stay in step with `src/lib/sync-format.ts` / `sync-merge.ts`). Merges are record by record: newer `updatedAt` wins, newer deletions remove, balances are recomputed (`mergeSnapshots`). Automatic mode syncs 5 s after a change, on launch, on return to the app, and on leaving it; manual mode only on Back up now. Daily copies (7) stay in Drive and the last 3 pre-merge copies on the phone, for Restore an earlier version. Sample data (`sample_` IDs) never syncs. Sign-in is `@react-native-google-signin/google-signin` with the `drive.appdata` scope; it needs no config plugin on Android (the OAuth client is matched by package name and signing-key SHA-1 in the web app's Google Cloud project, so phone and web share one app folder). Sync progress lives in the device-only `sync_state` table.
- Update checks (`src/lib/updates.ts`) read the latest GitHub release of `mathinraj/SmartSpend-2.0`: the tag (`v1.9.0`) is the version, the first paragraph of the notes is the summary, and the APK whose name contains the phone's processor type (`expo-device`) is the download, else the universal one. So every release must be tagged `vX.Y.Z` with the APKs from `releases/<version>/` attached under their names. Play builds skip the check entirely. Checks run quietly 5 s after launch and on returning to the app (at most every 6 hours) and from Settings → Check for updates; an available update shows a card in Settings and a dot on the Home gear.
- Logo (the "Ribbon S"): SVG sources are in the repo's `branding/` folder (full icon, full-bleed square, transparent mark, adaptive foreground/background/monochrome, notification silhouette); `branding/spendtrak-logo.html` previews them. PNGs in `assets/images/` (and the web app's `public/` and `src/app/` icons) are exported from those SVGs with headless Chrome via `branding/export.html`; edit the SVG, re-export, then run prebuild so Android picks up the new launcher, splash, and notification icons.
- Launch animation: the native splash is deliberately blank (`splash-blank.png` on `#1C1245`) so the logo only ever appears animated. `src/components/launch-animation.tsx` takes over on the same frame (keep its background equal to the splash `backgroundColor`), draws the Ribbon S, then leaves once the intro has played and `AppStack` has called `markAppReady()`. It replays when the app returns after at least 30 seconds in the background (`REPLAY_AFTER_MS`), except after system UI opened through `withLockSuppressed()` (pickers, share sheet, sign-in, biometric and permission prompts), so wrap any new call like that too. The lock screen holds its fingerprint prompt while `useLaunchPlaying()` is true. At cold start `RootNavigator` renders nothing until `useIntroStarted()` (or a 1.5 s fallback), so rendering the app can't hold the plain splash on screen; keep heavy work out of the root layout's first render for the same reason.
- Usage analytics (PostHog EU; plan in `../docs/roadmap.md`, "Feature usage analytics"): call `track()` from `@/lib/analytics` after an action succeeds. Properties are fixed labels, booleans and `bucket()` counts only, never amounts, names, notes, merchants, account names, IDs from the data or message text. Don't import `@/lib/analytics` from `src/db/**` or other modules the Node tests load (it needs Expo modules); pure helpers belong in `@/lib/analytics-core`. Debug builds only log events; release builds send them when `EXPO_PUBLIC_POSTHOG_KEY` is set at build time.
  - Sharing is opt-out, but nothing is sent before the user has seen the notice (`AnalyticsChoice`, which says it can be turned off in Settings). The notice is on the welcome screen, where "Get started" acknowledges it, and on Home for anyone who hasn't seen it, where the close button or "Turn off in Settings" does. The Settings switch turns it off. The state is `analyticsChoice()`: granted, denied, or undecided (notice not seen yet).
  - While undecided, events wait in memory only and are sent once the notice is acknowledged. Turning it off drops anything unsent and sends nothing more, not even an opt-out event.
  - The web app (`src/utils/analytics.js`) follows the same rules.
  - Crash reports (Sentry, `src/lib/crash-reports.ts`) follow the same switch: started from the root layout, only while sharing is on. Keep breadcrumbs, screenshots, view hierarchy, tracing and user data off; they would capture screen text and typed values.
  - Crash reports need `EXPO_PUBLIC_SENTRY_DSN` in `.env.local`. Readable stack traces need `SENTRY_AUTH_TOKEN` (an organization token, which also names the org and Sentry address, so no `SENTRY_URL`) and `SENTRY_PROJECT` (the slug or the numeric project ID from the issues URL) at build time (`scripts/build-one.sh` reads the gitignored `.env.sentry.local`; without a token it skips the upload, and with a token but no project it stops before building). Uploads are artifact bundles matched to crashes by debug ID, so they don't show up under Releases. `metro.config.js` adds Sentry's debug IDs so the uploaded source maps match.
- Budgets (`src/db/budgets.ts`, screens `src/app/budgets/`): monthly limits, overall (`category_id` NULL) or per expense category, counted like Analytics (`spentSql` with `splitExpenseRecord`).
  - IDs come from the target (`budget_<categoryId>`, `budget_overall`), so the same budget set on two devices before they sync merges as one record. The web app (`src/utils/budgets.js`) uses the same IDs and rule.
  - Synced and backed up like other records (`budgets` in the sync file). Deleting a category deletes its budget.
  - Alerts (`src/lib/budget-alerts.ts`, run by `useBudgetAlerts` after transaction changes) fire once per budget and month at 80% and 100%. The record of what's been alerted is a device-only file. Setting a budget, and the first check on a phone, only record the current state, without notifying.
- Monthly summary (`src/lib/monthly-summary.ts`, text in `src/lib/summary-text.ts`): one notification at 9:30 on the 1st for the month before. It's rescheduled by `useMonthlySummary` after every transaction or settings change, so it carries the final numbers. Setting `monthlySummary`, under Reminders.
- Home-screen widgets (`react-native-android-widget`, declared in `app.json`): "QuickAdd" opens `spendtrak://transaction/new`; "ThisMonth" shows the month's spending and the overall budget.
  - The app computes the numbers (`src/lib/widget-data.ts`), saves them to a file and redraws widgets (`useWidgetSync`, after transaction, budget or settings changes). The background handler (`src/widgets/task-handler.tsx`, registered in the root `index.ts`, which is the app's `main`) only reads that file, so it never opens the database.
  - Amounts are hidden while app lock or Hide balances is on.
  - Customize has buttons that ask the launcher to pin each widget.
  - Changing widget names or sizes in `app.json` needs a prebuild (every build script does it when `app.json` is newer than `android/`).
  - Both widgets resize from 1×1 up; `src/widgets/widgets.tsx` picks a layout from the size the launcher reports (`NARROW`, `SHORT`, `TINY` in dp). One row reports up to about 110dp tall. Check new layouts at 1×1, 2×1, 2×2 and 4×1.
- Review prompt (`src/lib/review-prompt.ts`): Play builds only, after saving a new transaction, once there are 10 or more of the user's own, at most every 120 days. Don't add prompts during a task or behind a dialog.
  - Keep the privacy policy (`src/app/(marketing)/privacy/page.js` in the repo root) in step with what's sent.
- SMS import (beta, Android only; plan and prior art in `docs/sms-import-plan.md`):
  - **Native:** the local Expo module `modules/sms-reader` (autolinked from `modules/`; needs prebuild) declares `READ_SMS`/`RECEIVE_SMS` and a manifest `SmsReceiver`. The receiver only posts a "₹450.00 debited · HDFCBK" notification (channel `bank-messages`) and stores nothing. Its tap opens `spendtrak://sms/quick?sender=…&body=…` (one PendingIntent per message): `src/app/sms/quick.tsx`, a transparent sheet over the current screen that scans the inbox, finds that message (`loadQuickItem`) and shows its review card, closing once it's added or ignored. `readInbox` returns business-sender messages only (`SmsFilter.kt`), so personal SMS never reach JS. Never log message text.
  - **Parsing** (`src/lib/sms/parser.ts`, pure TS): sender (`senders.ts`, DLT headers), the hard-evidence override (registered sender + 12-digit ref + settlement word), rejection rules, amount nearest the verb, extraction, confidence. Results are parsed / ignored (reason) / unparsed. Every fix needs a case in `fixtures.ts` (anonymised; the repo is public) and a `SMS_PARSER_VERSION` bump so stored unparsed messages are re-read.
  - **Import** (`src/lib/sms/ingest.ts`, `scan.ts`): scans on launch and on return to the app (`useSmsImport`), from the last scan minus a day. Message keys come from the reference or the normalised text, never the sender (banks send one alert from several sender IDs). Duplicates are scored (`dedup.ts`): merge at ≥ 0.75, ask from 0.5. Card bill payments become transfers into the card, ATM withdrawals transfers to cash. Learned account digits (`sms_account_hints`) and merchant categories (`merchant_categories`) fill later suggestions.
  - **Data:** tables `sms_messages`, `sms_account_hints`, `merchant_categories`, `sms_state` are device-only (no change triggers, not in backups or Drive sync). Android Auto Backup doesn't include databases (the secure-store backup rules include only shared preferences). Raw text is kept only while an item waits (30 days for unparsed); `pruneSms` clears the rest. `sms*` settings aren't in `SYNCED_SETTING_KEYS`.
  - **Review list:** `SmsReviewList` (`src/components/sms/sms-review-list.tsx`), a virtualized `FlatList`, shown as the "Bank SMS" tab (`(tabs)/bank`, always there on Android, offering setup while import is off; Accounts is the wallet button on Home, and its tab exists only where SMS import doesn't) and at `/sms`. Suggestions come from `suggestWith` with one `loadSuggestContext` per load; never query per message. Account/category picks are saved on the message (`pick_*` columns, `setSmsPicks`) so they survive until it's added.
  - **Foreign currency:** card spends in another currency stay unparsed (`foreign-currency`); the card offers "Use the rate" for the day the message arrived, which fetches one rate (`src/lib/fx.ts`: Frankfurter/ECB, then the jsDelivr currency-api, then today's from open.er-api.com; only the currency codes and date are sent) and opens `transaction/new` with `amount`/`note`/`date` params. It's the app's only network call for SMS import; keep the privacy policy in step.
  - **Screens:** `src/app/sms/`: review list (`index`, also the notification's deep link `spendtrak://sms`), settings with the explanation and restricted-settings guide, the "messages looked at" log, report (redacted via `redact.ts`, sent through EmailJS), and the phone-maker checklist. "Edit" opens `transaction/new?sms=<id>` (the form's `draft`/`onSaved` props).
  - **Restricted settings:** Android 15+ blocks the SMS permission for APKs installed from a browser or file manager until the user allows restricted settings in App info. `adb install` isn't affected, so test that path on a phone with a browser-installed APK.
  - **Emulator testing:** `adb emu sms send VM-HDFCBK-S '<text>'` delivers an SMS with an alphanumeric sender.
  - With "Put the rest in Uncategorized" on, ready items that fall back to Uncategorized are added straight away even without automatic adding (`tryAutoAdd` with `all` false); the Traky list shows a chip linking to them in History.
  - **Traky** is the user-facing name (tab, "Traky · Auto-capture" Settings row, `/sms/settings` title): an assistant persona for the two sources, Bank SMS and payment app notifications. Its mark is an owl (`branding/traky/`, `src/constants/traky.ts`): the full-colour avatar in the chat, `Icon name="traky"` (one colour) elsewhere, and `assets/images/traky-tab.png` on the tab. Its settings are `TrakySettings` (`src/components/sms/traky-settings.tsx`), rendered by `/sms/settings` and, with `embedded`, inside the tab after "Set me up". While both sources are off, both places show a scripted chat (which stays, with a tick on each source turned on, until Continue) (`src/components/sms/traky.tsx`: `TrakySays` bubbles and `TrakyStep` fade-ins) with a feature card for each source; once either is on, the settings screen is a plain list. Either source can be on alone; `autoCaptureOn(settings)` in `scan.ts` is what "the feature is on" means (review tab, Home card, shortcuts), `smsImportEnabled` only gates the SMS side. Routes (`/bank`, `/sms`), tables and `sms*` settings keep their names.
  - **Notification capture (phase 1 of `docs/auto-capture-plan.md`):** the local module `modules/notification-reader` has a `NotificationListenerService` that keeps notifications only from the packages in `settings.notifyApps` (pushed to native SharedPreferences by `useSmsImport`, so it works while the app is closed), in a JSON queue in `noBackupFilesDir` (200 entries / 7 days). Each scan reads queue entries newer than `sms_state.notificationsReadUntil`, and `ingestNotifications` skips any already stored (package + post time); the queue isn't emptied, so the Developer options export still has them. Device-only like all of it. The module's manifest queries launcher apps so settings can list only installed ones (`installedApps`); `fetchActive` reads what's on screen now (Developer options → Fetch notifications on screen).
    - Parsing (`notification-parser.ts`): apps in `CAPTURE_APPS` (UPI, bank and card apps, package names from Play listings; real samples in `notification-fixtures.ts` for Google Pay, Paytm, Amazon and JioFinance, the rest synthetic). Bank and card apps pass their body to `parseSms` with their bank's SMS header (same keys and learned accounts as the SMS), falling back to title + body; UPI apps read title + body. Titles about cashback/rewards/offers/pending/failed/requests are ignored, wordings the SMS parser reads backwards are rephrased ("X paid you ₹N"), and texts that aren't the bank's SMS get the posting minute in their body key (`@minute`, with the minutes either side checked for re-posts).
    - Rows are `sms_messages` with `source = 'notification'`, `sms_id` NULL, `sender` = package, `sender_code` = app name, `body` = title + newline + text. Transactions made from them keep `source = 'sms'`. Duplicate scoring skips the same-institution penalty across channels.
    - Testing: turn on Developer options → "Accept adb test notifications", then `adb shell cmd notification post -S bigtext -t 'Karthik paid you ₹40.00' com.google.android.apps.nbu.paisa.user 'Tap to view.'`. The shell's notifications count only while that's on, and a tag that is a package name stands in for that app. Grant access with `adb shell cmd notification allow_listener com.mathinraj.spendtrak/expo.modules.notificationreader.NotificationCaptureService`.
- Developer page (`src/app/developer.tsx`) content lives in `src/constants/developer.ts` (bio, projects, links, contribute URL); images are in `assets/images/developer/`.
- Settings → About links to the web app (`spendtrak.vercel.app`, opened in the browser with `Linking`). The two apps don't sync; data moves between them only through the JSON data backup.
- Built-in avatars (`src/constants/avatars.ts`, same IDs and files as the web app's `public/avatars`) are DiceBear SVGs. Some carry CSS keyframe animation, which `react-native-svg` ignores, so `AvatarSvg` plays those in a `react-native-webview` (JavaScript off) over the still drawing. Each one is a WebView: animate a handful at a time (the profile picture, one picker group), never a whole grid.
- Profile photos (`src/lib/profile-photo.ts`) come from the system photo picker, or the file picker where it's missing, and are centre-cropped and saved as a 512 px JPEG in the app's documents folder. `profilePhotoUri` and `backupFolderUri` are device-only settings and are not part of backups.
- Custom reminders: daily/weekly ones use repeating triggers; repeating (interval) ones are scheduled as individual dates for the next 24 hours, skipping Do Not Disturb, and are topped up whenever `syncReminders` runs (app launch, settings changes). Expo Go may fail to update the notification channel; `ensureChannel` tolerates that.
- Notifications are scheduled only by `syncReminders` in `src/lib/notifications.ts`, which `useReminderSync` re-runs whenever settings or planned payments change. Don't schedule notifications elsewhere; extend `syncReminders`.
- Announcements: `src/lib/announcements.ts` fetches a JSON list from GitHub (`ANNOUNCEMENTS_URL`, at most every 6 h, nothing sent) and `useAnnouncements` shows each matching popup once. Criteria are checked on the phone (`announcements-core.ts`, tested; format in its header, example in `docs/announcements.example.json`). Timed notifications go through `syncReminders`; links are limited to app routes and https.
- The daily "Log expenses" reminder (21:00) is on by default for new installs (onboarding asks for notification permission at the end); migration 21 keeps it off for people set up before. Custom reminders carry `data.reminder`; opening the app from one shows a bell on Home (`useReminderShortcut`) linking to Reminders until the app is closed.
- Usage and crash report sharing lives in Settings → Privacy (`src/app/privacy.tsx`), not Experimental features. Onboarding is the welcome page plus two tour pages (Traky, Private by design; `FeatureTour only`), restore, and one profile page (name and avatar, with "Explore with sample data first").
- Local notifications work in Expo Go; push notifications don't (and aren't used).

## UI rules

- Use theme tokens from `src/constants/theme.ts` via `useTheme()`; no hard-coded colors except brand-tinted shadows/overlays. The `theme` setting is applied once in `_layout.tsx` with `Appearance.setColorScheme`, so `useColorScheme`/`useTheme` already reflect it.
- Account balances (not transaction amounts) shown on screen go through `useBalancePrivacy(settings.hideBalances).formatBalance` so "Hide balances" masks them; offer a `PeekButton` where they appear.
- Use `Text` (variants + tones) instead of raw `react-native` `Text`. Amounts use `numeric` and `formatCurrency`.
- Icons go through `Icon` and its `ICONS` map (Material Symbols on Android). Category and account icons are emojis, as in the web app.
- Tab screens use `<Screen>` (or a list with the same insets) and keep the ScrollView/list as the first child; wrap with `<View collapsable={false}>` when adding a `Fab`.
- Forms use `<FormScreen footer={<Button .../>}>`: it keeps the focused input and the footer above the keyboard (react-native-keyboard-controller). Disable the primary button and use its label to say what's missing (e.g. "Choose a category") instead of showing error alerts.
- Date/time selection goes through `pickDate` / `pickTime` in `src/lib/pickers.ts` (Android system dialogs).
- Confirmations and messages use `showDialog` from `src/lib/dialog.ts` (same arguments as `Alert.alert`, plus an optional icon), rendered by `DialogHost` in `_layout.tsx`. Don't use `Alert.alert`; it ignores the app theme.
- Choosing a month (year + month grid, future months disabled) goes through `MonthPicker` (`src/components/month-picker.tsx`); render it only while open.
- Reorderable lists use `DraggableList` (`src/components/ui/draggable-list.tsx`): hold the handle, drag, release. It also exposes increment/decrement accessibility actions.
- Forms initialize state from props once, so route screens load the record first and render the form only when it exists.
- Verify UI changes on the Android emulator, light and dark mode.
- The app rotates and runs on foldables and tablets. `Screen`, `FormScreen`, History and the currency list center their content at `MaxContentWidth` (720dp) with `contentWidth` from `src/constants/theme.ts`; use it for any new scroll container. Don't assume a tall window: full-screen layouts that don't scroll need a landscape arrangement (see `PinPad`). Check landscape with `adb shell settings put system user_rotation 1` and a foldable with `adb shell wm size 2208x1840` (reset with `wm size reset`).

## Languages (English, Hindi, Tamil)

- Every user-visible string goes through `t('English text')` from `src/i18n`. The English text is the key; `{name}` placeholders take `vars`. In components use `const t = useT()`: it returns a different function per language, which is what makes the React Compiler recompute cached text.
- Add the Hindi and Tamil text to a part in `src/i18n/strings/` (later parts win on duplicate keys, so reuse an existing key when the meaning is the same). `src/i18n/strings.test.ts` fails if a literal `t(...)` / `tKey(...)` key is missing a translation or its placeholders differ.
- Strings defined in constants are marked with `tKey('…')` and translated with `t()` where shown. Stored built-in names (categories, subcategories, account types) are shown with `translateBuiltIn(name)`; names the user typed stay as typed.
- Dates and numbers format with `localeTag()` (`hi-IN` / `ta-IN`; English keeps the phone's locale).
- The `language` setting is per phone (not synced or backed up). `_layout.tsx` applies it during render and remounts the stack on change.
- Tamil is the longest; check new layouts in Tamil and let long labels wrap or truncate.

## Roadmap

1. Phase 1 (done): scaffold, navigation, theme, SQLite schema, read-only screens, sample data, currency setting.
2. Phase 2 (done, v1.1.0): add/edit/delete transactions, transaction detail, account add/edit/delete, first-run onboarding, profile name. Not yet: category management, split expenses.
3. Phase 3 (done, v1.2.0): analytics charts with month switching, planned payments (mark paid logs an expense), split tracker (people, entries, settle up, split from the expense form), app lock (PIN + biometrics), daily and due-date reminders, JSON backup export/import compatible with the web app, CSV export. Not yet: category management, uneven splits, PDF/Excel export, Google Drive sync.
4. Phase 4 (beta, v2.0.0): SMS import of bank transactions, phase 1 of `docs/sms-import-plan.md` (see "SMS import" under Device features). Not yet: UPI app notifications as a second source, own-account transfer pairing, balance check, notification actions, teach-a-format, downloadable templates.
5. Phase 5 (done, v1.3.0, web parity: daily-use gaps). Each step is one task:
   1. (done) History: search (all / note / category / amount / account), type tabs (all / expense / income / transfer), filter screen (multiple categories, multiple accounts, date range, amount range) with removable filter chips and a result count.
   2. (done) Category management: add / edit / delete categories and subcategories (name, emoji, color), reorder with up/down arrows, reachable from Settings and from the transaction form's category chips. Keep web category IDs for defaults; new ones get generated IDs.
   3. (done) Splits: settings for bank deduction (full amount / only my share) and expense recording (my share / full amount, default my share like the web app) and make analytics respect it; uneven (custom per-person) splits in the expense form; edit split entries; optional account on "They paid for me".
   4. (done) Settings: theme (system / light / dark), hide balances with a temporary peek, dashboard toggles (balance vs monthly-expenses card, income/expense stats, accounts strip, split card), exclude credit cards from total, default transaction type.
6. Phase 6 (done, v1.4.0, analytics and accounts):
   1. (done) Analytics period presets (this month, last month, this year, 30 days, 90 days, custom) and a multi-account filter; data functions take an account ID list.
   2. (done) Analytics sections: overview (avg daily spend, savings rate, transaction count, daily chart, spending by weekday, top 5 expenses), category month-vs-month comparison, credit cards (utilization, spend per card, bill payments), per-account analytics, 12-month trend.
   3. (done) Accounts: custom account types, reorder, credit card "Pay bill" (records a transfer), link to that account's analytics.
   4. (done) History: calendar view (dots and counts per day, tap to filter) and running balance toggle.
7. Phase 7 (done, v1.5.0 and v1.8.0, data and sync):
   1. (done) Migration adding `payment_app` to transactions and `logo_url` to accounts; round-trip them in `buildBackup` / `importBackup` so web backups lose nothing.
   2. (done) PDF export (`expo-print`) and Excel export (own minimal .xlsx writer on `fflate`; the npm `xlsx`/SheetJS build has known CVEs), shared through `withLockSuppressed`.
   3. (done, v1.8.0) Google Drive sync with the web app: automatic (default) or manual, record-level merge with deletions, gzip file, daily copies and restore, delete Drive data, disconnect.
   4. (done) Backup reminder (every 7 days, via `syncReminders`) and "Reset everything".
8. Phase 8 (done, v1.6.0, polish): multiple custom reminders (daily / weekly / repeating) with Do Not Disturb hours, profile photo (a default avatar for now; show the Google account photo through `ProfileAvatar`'s `photoUri` once Google sign-in exists), payment app / UPI field, bank logos (Brandfetch), feedback (EmailJS), optional password lock.
9. v1.7.0 (done, tweaks): profile photo from the gallery, custom emoji category icons, drag-to-reorder subcategories, themed dialogs, PIN check before turning off the app lock, Export screen (data backup, Excel, PDF, CSV; save to Downloads or share) and Import, richer sample data (splits, planned payments, payment apps).
