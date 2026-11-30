#!/usr/bin/env bash
# Builds every release package into releases/<version>/ (gitignored):
#   SpendTrak-<version>-arm64-v8a.apk   GitHub release for most phones
#   SpendTrak-<version>-universal.apk   GitHub release for every processor type
#                                       (arm64-v8a, armeabi-v7a, x86, x86_64)
#   SpendTrak-<version>-play.aab        Google Play upload
#   SHA256SUMS.txt                      file hashes (VirusTotal and Play Protect appeals ask for them)
# The in-app updater picks a GitHub APK by the processor type or "universal" in its name, so keep
# these names. Needs what scripts/build-android.sh needs (JDK 21, the release keystore).
set -euo pipefail

scripts="$(cd "$(dirname "$0")" && pwd)"
mobile="$(dirname "$scripts")"
cd "$mobile"

version="$(node -p "require('./app.json').expo.version")"
code="$(node -p "require('./app.json').expo.android.versionCode")"

# android/ is generated from app.json by prebuild, so changes to app.json (version, plugins, widget
# sizes) only reach the build after regenerating it. Only then, because the next build starts cold.
if [ ! -f android/app/build.gradle ] || [ app.json -nt android/app/build.gradle ] || ! grep -q "versionName \"$version\"" android/app/build.gradle || ! grep -q "versionCode $code\$" android/app/build.gradle; then
  echo "Regenerating android/ for $version ($code)…"
  cp package.json .package.json.prebuild-backup
  npx expo prebuild --platform android --no-install
  # Prebuild rewrites the run scripts in package.json; keep ours.
  mv .package.json.prebuild-backup package.json
  touch android/app/build.gradle
  # Native libraries keep CMake build caches in node_modules, outside android/; stale ones fail to link.
  find node_modules -maxdepth 4 -type d -path '*/android/.cxx' -prune -exec rm -r {} +
  (cd android && ./gradlew --stop >/dev/null 2>&1 || true)
fi

out="releases/$version"
mkdir -p "$out"
apk=android/app/build/outputs/apk/release/app-release.apk
aab=android/app/build/outputs/bundle/release/app-release.aab

rm -f "$apk"
"$scripts/build-android.sh" github arm64-v8a
cp "$apk" "$out/SpendTrak-$version-arm64-v8a.apk"

rm -f "$apk"
"$scripts/build-android.sh" github all
cp "$apk" "$out/SpendTrak-$version-universal.apk"

rm -f "$aab"
"$scripts/build-android.sh" play
cp "$aab" "$out/SpendTrak-$version-play.aab"

cd "$out"
shasum -a 256 "SpendTrak-$version-arm64-v8a.apk" "SpendTrak-$version-universal.apk" "SpendTrak-$version-play.aab" | tee SHA256SUMS.txt
echo "Release $version ($code) is in $mobile/$out"
