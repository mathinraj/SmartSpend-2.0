#!/usr/bin/env bash
# Builds one signed release package. To build them all, use scripts/build-releases.sh.
#   scripts/build-one.sh play               Google Play bundle (.aab, every processor type; Play
#                                           serves each phone its own). No GitHub update check and
#                                           no Contribute link (see src/lib/distribution.ts).
#   scripts/build-one.sh github [abis]      GitHub release APK, arm64-v8a unless abis are given
#                                           (for example "armeabi-v7a", or "all" for the universal APK).
# Needs JDK 21 and the SPENDTRAK_RELEASE_* keystore properties in ~/.gradle/gradle.properties.
set -euo pipefail

target="${1:-}"
abis="${2:-arm64-v8a}"
case "$target" in play | github) ;; *)
  echo "usage: $0 play | github [abis|all]" >&2
  exit 64
  ;;
esac

"$(dirname "$0")/sync-native.sh"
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
esac

# Sentry source map upload (readable crash stack traces): SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT
# and SENTRY_URL, from the environment or the gitignored ../.env.sentry.local.
if [ -f ../.env.sentry.local ]; then
  set -a
  # shellcheck disable=SC1091
  . ../.env.sentry.local
  set +a
fi
if [ -z "${SENTRY_AUTH_TOKEN:-}" ]; then
  export SENTRY_DISABLE_AUTO_UPLOAD=true
  echo "SENTRY_AUTH_TOKEN not set: skipping the source map upload, so crash stack traces won't be readable." >&2
elif [ -z "${SENTRY_PROJECT:-}" ]; then
  # Fail now rather than after the native build, which is where the upload runs.
  echo "SENTRY_AUTH_TOKEN is set but SENTRY_PROJECT isn't (in ../.env.sentry.local)." >&2
  exit 1
fi

if ! grep -q '^SPENDTRAK_RELEASE_STORE_FILE=' "${GRADLE_USER_HOME:-$HOME/.gradle}/gradle.properties" 2>/dev/null; then
  echo "No release keystore in ~/.gradle/gradle.properties; refusing to build a debug-signed release." >&2
  exit 1
fi

# Gradle doesn't treat EXPO_PUBLIC_* as an input of the JS bundle task, so switching between
# store builds would reuse the other store's bundle. --rerun rebuilds just that task.
build() {
  ./gradlew :app:createBundleReleaseJsAndAssets --rerun ":app:$task" ${arch_flag[@]+"${arch_flag[@]}"} "$@"
}
if ! build --max-workers=3; then
  # Native compiles (precompiled headers especially) get killed without a message when memory runs
  # short. Gradle resumes where it stopped, so retrying one task at a time only redoes the failed part.
  echo "Build failed; retrying with one worker in case the native compiler ran out of memory…" >&2
  ./gradlew --stop >/dev/null 2>&1 || true
  build --max-workers=1
fi

echo "Built $(pwd)/$out"
