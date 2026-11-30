// Expo's default Metro config, plus Sentry's debug IDs in release bundles so crash stack traces can be
// matched to the uploaded source maps.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
