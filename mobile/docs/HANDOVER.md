# SpendTrak mobile: handover and troubleshooting

How to build, release and test the Android app, and what to do when the toolchain breaks. App
features and code conventions are in `../AGENTS.md`; this file is only about the machine and the
release process.

## Where things live

| What | Where |
| --- | --- |
| App version and build number | `app.json` → `expo.version` and `expo.android.versionCode` (the only place to edit) |
| Release keystore and passwords | `~/.gradle/gradle.properties` (`SPENDTRAK_RELEASE_*`), outside the repo. Back the keystore up; losing it means no more updates on Play or GitHub |
| Corporate trust store settings | `~/.gradle/gradle.properties` (`systemProp.javax.net.ssl.trustStore*`) |
| Sentry upload token | `mobile/.env.sentry.local` (gitignored): `SENTRY_AUTH_TOKEN`, `SENTRY_PROJECT` |
| Sentry DSN and other public env | `mobile/.env.local` (`EXPO_PUBLIC_SENTRY_DSN`) |
| Built releases | `mobile/releases/<version>/` (gitignored), with `SHA256SUMS.txt` |
| Play Store texts | `mobile/fastlane/metadata/android/en-US/` (`changelogs/<versionCode>.txt` is "What's new", 500 characters max) |
| Remote announcements | `promotions/announcements.json` in the `mathinraj/mathinraj` GitHub repo. Format in `src/lib/announcements-core.ts`, example in `docs/announcements.example.json` |
| Generated native project | `mobile/android/` (gitignored, made by `expo prebuild`; don't edit by hand except in an emergency) |

## Releasing

1. Bump `version` and `versionCode` in `app.json`. The build number must go up for every upload to Play,
   including uploads that never went live.
2. Write `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt` and the GitHub release notes.
3. From a **plain macOS Terminal** (not Cursor's agent shell, see below):
   ```sh
   cd mobile && npm run release:android
   ```
   This regenerates `android/` if needed, then builds three files into `releases/<version>/`:
   - `SpendTrak-<v>-arm64-v8a.apk`: GitHub, most phones. The in-app updater picks it by this name; don't rename it.
   - `SpendTrak-<v>-universal.apk`: GitHub, any phone.
   - `SpendTrak-<v>-play.aab`: Google Play. It has no GitHub update check and no Contribute links (`PLAY_BUILD`).
4. GitHub: tag `v<version>`, create a release, attach both APKs and `SHA256SUMS.txt`.
5. Play Console: upload the `.aab`, paste "What's new", and check **App content** for new declarations (see below).
6. Commit and push.

One package only: `bash scripts/build-one.sh play` or `bash scripts/build-one.sh github [arm64-v8a|all]`.

## Build problems and fixes

| Symptom | Cause | Fix |
| --- | --- | --- |
| `No release keystore in ~/.gradle/gradle.properties; refusing to build a debug-signed release.` | The `SPENDTRAK_RELEASE_*` lines are missing, or Gradle is reading a different Gradle home | Add the lines to `~/.gradle/gradle.properties`. Check `echo $GRADLE_USER_HOME`; if it's set to something other than `~/.gradle`, run `export GRADLE_USER_HOME="$HOME/.gradle"` |
| `android/ is version X (N) but app.json says Y (M)` | The version guard (`plugins/with-version-guard.js`): `android/` is older than `app.json` | Build through `npm run release:android` or `scripts/build-one.sh`, which regenerate it. Or run `bash scripts/sync-native.sh` first |
| `PKIX path building failed` / `unable to find valid certification path` while downloading Gradle or dependencies | The corporate network intercepts TLS and the JDK doesn't trust its certificate | Point Gradle at a trust store that has the corporate root certificate: `systemProp.javax.net.ssl.trustStore=<path>` and `systemProp.javax.net.ssl.trustStorePassword=<password>` in `~/.gradle/gradle.properties`. Or build off the corporate network/VPN |
| Native compile dies with no error, often in `react-native-worklets`; clang shows "killed" or exit 137 | Running inside Cursor's agent shell (it kills long compiler command lines after about 13 s), or the machine ran out of memory | Build from a plain Terminal. `build-one.sh` already retries with `--max-workers=1`. Also quit Metro/Expo and run `cd android && ./gradlew --stop` |
| Linker errors or "file not found" in C++ after upgrading a library | Stale CMake caches in `node_modules/*/android/.cxx` | `bash scripts/sync-native.sh --force` (clears them and regenerates `android/`) |
| New native module, permission or plugin doesn't show up in the app | `android/` wasn't regenerated | `sync-native.sh` regenerates when `app.json`, `package.json`, `plugins/` or `modules/` are newer than `android/app/build.gradle`. If in doubt, `--force` |
| `package.json` scripts changed after a build | `expo prebuild` rewrote them | `sync-native.sh` restores them automatically. If a run was interrupted, restore from `.package.json.prebuild-backup` or git |
| Play build acts like the GitHub build (or the reverse) | A reused JS bundle | The scripts rerun the bundle task for each store. Don't run plain `./gradlew` for store builds; use the scripts |
| `SENTRY_AUTH_TOKEN not set: skipping the source map upload` | No `.env.sentry.local` | Harmless: the build works, but crash stack traces in Sentry are minified |
| Gradle download or build very slow the first time | Gradle distribution and dependencies are being downloaded into `~/.gradle` | Let it finish once; later builds use the cache |

**Cursor's agent shell:** fine for `npm test`, `npx tsc --noEmit`, `npm run lint` and *incremental*
Gradle builds where the C++ is already compiled. It isn't fine for anything that rebuilds native code
from scratch (prebuild, `sync-native.sh --force`, first build after a library upgrade). Run those in
Terminal.

**JDK:** builds need JDK 21. Check with `java -version`. If several JDKs are installed, set
`JAVA_HOME` to the 21 one for the build (for example `export JAVA_HOME=$(/usr/libexec/java_home -v 21)`).

## Everyday checks (before committing)

```sh
cd mobile
npx tsc --noEmit        # types
npm run lint            # ESLint, including React Compiler rules
npm test                # node:test suites, including the translations test
```

- **Translations test fails:** every new `t('…')` string needs a Hindi and Tamil entry in the matching
  file under `src/i18n/strings/`.
- **Typecheck says a route like `/privacy` doesn't exist:** Expo Router's typed routes are generated.
  Start the dev server once to refresh `.expo/types/router.d.ts`, then stop it:
  `CI=1 npx expo start --offline --port 8099`, wait about 20 s, then press Ctrl+C.

## Testing on the emulator

```sh
adb devices                                              # find the emulator, e.g. emulator-5554
adb -s emulator-5554 install -r releases/<v>/SpendTrak-<v>-arm64-v8a.apk
adb emu sms send VM-HDFCBK-S 'Rs.450.00 debited from a/c XX1234 …'   # fake bank SMS
adb shell cmd statusbar expand-notifications             # open the notification shade
adb shell am start -a android.intent.action.VIEW -d 'spendtrak://bank'   # open a screen by link
adb exec-out screencap -p > /tmp/screen.png              # screenshot
```

- **Payment app notifications:** in SpendTrak's own Developer options screen (`src/app/dev-options.tsx`),
  turn on "Accept adb test notifications", then for example:
  `adb shell cmd notification post -S bigtext -t 'Karthik paid you ₹40.00' com.google.android.apps.nbu.paisa.user 'Tap to view.'`
  The tag (the package name) tells SpendTrak which app the notification is "from".
- **Notification access on the emulator:**
  `adb shell cmd notification allow_listener com.mathinraj.spendtrak/expo.modules.notificationreader.NotificationCaptureService`
- **Restricted settings:** Android 15+ blocks SMS and notification access for APKs installed from a
  browser or file manager until the user opens App info → ⋮ → "Allow restricted settings". `adb install`
  isn't affected, so test that path on a real phone with a browser-installed APK.
- Leave the emulator as you found it (turn SMS import off, clear test notifications).

## Google Play declarations

Play checks these when you upload a bundle; the Console shows an alert under **App content** if
something is missing. You can't publish anything, even listing changes, until it's resolved.

- **SMS permissions (`READ_SMS`, `RECEIVE_SMS`):** declared under "SMS-based money management". If the
  way SMS is used changes, or the screens a reviewer follows change, resubmit the Permissions
  Declaration Form with new instructions and a new demo video. Since 2.8.0 the feature is the **Traky**
  tab, not "Bank SMS import".
- **Notification access (`NotificationListenerService`, since 2.8.0):** not a runtime permission; the user
  turns it on in system settings. If the Console asks about it (App content → sensitive permissions),
  describe it as: reads payment alerts from the UPI, bank and card apps the user picks, to add
  transactions; processed and kept only on the phone (up to 7 days); never uploaded.
- **Prominent disclosure:** the dialog right before the system settings screen must say what is read and
  why (`askNotificationAccess` in `src/components/sms/traky-settings.tsx`). Keep it that way when
  editing the flow.
- **Data safety form:** SMS and notification contents never leave the phone, so they don't count as
  "collected". Update the form if that ever changes (for example, uploading reports). Analytics
  (PostHog) and crash reports (Sentry) are the data that does leave the phone, so they must be on the
  form. The announcements download sends no user data.
- **`QUERY_ALL_PACKAGES`:** not used. Installed-app detection uses a `<queries>` launcher intent in
  `modules/notification-reader`, which needs no declaration. Adding `QUERY_ALL_PACKAGES` would.
- **Store listing:** the description must mention the features that use sensitive access (bank SMS,
  payment app notifications). Keep `full_description.txt` in step.
- Permission reviews can take days to weeks. An urgent fix can't skip that review unless the sensitive
  permissions are removed.

To see exactly which permissions a build requests:
`rg -o 'android.permission.[A-Z_]+' android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml | sort -u`

## Remote announcements

Edit `promotions/announcements.json` in the `mathinraj/mathinraj` repo and commit; phones pick it up
within about 6 hours of their next app open (GitHub caches the file for about 5 minutes).

- Each `id` is shown once per phone. To show something again, use a new id.
- Check the JSON is valid before committing (`python3 -m json.tool announcements.json`); a broken file is
  ignored, and the app keeps its last good copy.
- Timed notifications (`notifyAt`) are scheduled when the app next opens, so publish well before the time.
- The app only checks while it's open; phones that don't open it won't see the announcement.
