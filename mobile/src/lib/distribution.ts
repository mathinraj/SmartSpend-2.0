/**
 * Which store this build is for, set when bundling: `EXPO_PUBLIC_DISTRIBUTION=play` for the Google Play
 * bundle (see `scripts/build-android.sh`); anything else is the APK published on GitHub releases.
 * Play builds must not update themselves or link to outside payments, so they leave out the GitHub
 * update check and the Contribute link.
 */
export const PLAY_BUILD = process.env.EXPO_PUBLIC_DISTRIBUTION === 'play';

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.mathinraj.spendtrak';
