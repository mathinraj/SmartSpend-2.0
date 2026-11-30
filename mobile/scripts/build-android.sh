#!/usr/bin/env bash
# Builds a signed release for one store:
#   scripts/build-android.sh play           Google Play bundle (.aab, every processor type; Play
#                                           serves each phone its own). No GitHub update check and
#                                           no Contribute link (see src/lib/distribution.ts).
#   scripts/build-android.sh github [abis]  GitHub release APK, arm64-v8a unless abis are given
#                                           (for example "armeabi-v7a", or "all" for the universal APK).
# Needs JDK 21 and the SPENDTRAK_RELEASE_* keystore properties in ~/.gradle/gradle.properties.
set -euo pipefail

target="${1:-}"
abis="${2:-arm64-v8a}"
cd "$(dirname "$0")/../android"

case "$target" in
  play)
    export EXPO_PUBLIC_DISTRIBUTION=play
    task=bundleRelease
    arch_flag=()
    out=app/build/outputs/bundle/release/app-release.aab
    ;;
  github)
    export EXPO_PUBLIC_DISTRIBUTION=github
    task=assembleRelease
    if [ "$abis" = "all" ]; then arch_flag=(); else arch_flag=("-PreactNativeArchitectures=$abis"); fi
    out=app/build/outputs/apk/release/app-release.apk
    ;;
  *)
    echo "usage: $0 play | github [abis|all]" >&2
    exit 64
    ;;
esac

if ! grep -q '^SPENDTRAK_RELEASE_STORE_FILE=' "${GRADLE_USER_HOME:-$HOME/.gradle}/gradle.properties" 2>/dev/null; then
  echo "No release keystore in ~/.gradle/gradle.properties; refusing to build a debug-signed release." >&2
  exit 1
fi

# Gradle doesn't treat EXPO_PUBLIC_* as an input of the JS bundle task, so switching between
# store builds would reuse the other store's bundle. --rerun rebuilds just that task.
./gradlew :app:createBundleReleaseJsAndAssets --rerun ":app:$task" ${arch_flag[@]+"${arch_flag[@]}"} --max-workers=3

echo "Built $(pwd)/$out"
