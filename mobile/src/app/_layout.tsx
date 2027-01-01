import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useLayoutEffect } from 'react';
import { Appearance } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { DialogHost } from '@/components/dialog-host';
import { LaunchAnimation } from '@/components/launch-animation';
import { LockGate } from '@/components/lock-gate';
import { DATABASE_NAME, migrateDbIfNeeded } from '@/db';
import { useAppAnalytics } from '@/hooks/use-app-analytics';
import { useBudgetAlerts } from '@/hooks/use-budget-alerts';
import { useDailyBackup } from '@/hooks/use-daily-backup';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useMonthlySummary } from '@/hooks/use-monthly-summary';
import { useDriveSync } from '@/hooks/use-drive-sync';
import { useAnnouncements } from '@/hooks/use-announcements';
import { useReminderSync } from '@/hooks/use-reminder-sync';
import { useSettings } from '@/hooks/use-settings';
import { useSmsImport } from '@/hooks/use-sms-import';
import { useTheme } from '@/hooks/use-theme';
import { useUpdateCheck } from '@/hooks/use-update-check';
import { useWidgetSync } from '@/hooks/use-widget-sync';
import { startCrashReports } from '@/lib/crash-reports';
import { notifyLanguageChange, setLanguagePreference, useT } from '@/i18n';
import { setMonthStartDay } from '@/lib/format';
import { markAppReady, useIntroStarted } from '@/lib/launch';
import { useBindRouter } from '@/lib/router';
import type { Settings } from '@/types/models';

// A screen opened from a notification, widget or shortcut gets Home underneath it, so back returns to the app.
export const unstable_settings = { initialRouteName: '(tabs)' };

// LaunchAnimation hides the native splash itself, on the frame it takes over.
SplashScreen.preventAutoHideAsync();
startCrashReports();

export default function RootLayout() {
  useBindRouter();
  const scheme = useColorScheme();
  const colors = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      {/* The app draws edge-to-edge on Android; without these flags the system bar insets are applied twice. */}
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
        <SQLiteProvider
          databaseName={DATABASE_NAME}
          onInit={migrateDbIfNeeded}
          options={{ enableChangeListener: true }}>
          <RootNavigator />
        </SQLiteProvider>
        <DialogHost />
      </KeyboardProvider>
      <StatusBar style="auto" />
      <LaunchAnimation />
    </ThemeProvider>
  );
}

function RootNavigator() {
  const settings = useSettings();
  const introStarted = useIntroStarted();
  if (!settings || !introStarted) return null;
  return <AppStack settings={settings} />;
}

function AppStack({ settings }: { settings: Settings }) {
  useReminderSync(settings);
  useBudgetAlerts();
  useMonthlySummary();
  useWidgetSync();
  useDriveSync();
  useDailyBackup();
  useUpdateCheck();
  useAnnouncements(settings);
  useSmsImport(settings);
  useAppAnalytics(settings);

  useEffect(() => {
    Appearance.setColorScheme(settings.theme === 'system' ? 'auto' : settings.theme);
  }, [settings.theme]);

  // Set during render so the first frame is already in the chosen language. The screens remount on a
  // change because the React Compiler keeps translated text (names, dates) cached until its inputs change.
  setLanguagePreference(settings.language, { notify: false });
  useLayoutEffect(notifyLanguageChange, [settings.language]);
  // Month ranges are cached the same way, so a new month start day remounts the screens too.
  setMonthStartDay(settings.monthStartDay);
  const t = useT();

  useEffect(markAppReady, []);

  return (
    <LockGate settings={settings}>
      <Stack key={`${settings.language}-${settings.monthStartDay}`} screenOptions={{ headerShadowVisible: false }}>
        <Stack.Protected guard={settings.onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="transaction/new" options={{ title: t('Add transaction'), presentation: 'modal' }} />
          <Stack.Screen name="transaction/[id]" options={{ title: t('Transaction') }} />
          <Stack.Screen name="transaction/edit/[id]" options={{ title: t('Edit transaction'), presentation: 'modal' }} />
          <Stack.Screen name="history-filters" options={{ title: t('Filter transactions'), presentation: 'modal' }} />
          <Stack.Screen name="account/index" options={{ title: t('Accounts') }} />
          <Stack.Screen name="account/new" options={{ title: t('Add account'), presentation: 'modal' }} />
          <Stack.Screen name="account/[id]" options={{ title: t('Edit account'), presentation: 'modal' }} />
          <Stack.Screen name="account/pay-bill" options={{ title: t('Pay card bill'), presentation: 'modal' }} />
          <Stack.Screen name="settings" options={{ title: t('Settings') }} />
          <Stack.Screen name="experimental" options={{ title: t('Experimental features') }} />
          <Stack.Screen name="dev-unlock" options={{ title: t('Developer options'), presentation: 'modal' }} />
          <Stack.Screen name="dev-options" options={{ title: t('Developer options') }} />
          <Stack.Screen name="customize" options={{ title: t('Customize') }} />
          <Stack.Screen name="feedback" options={{ title: t('Send feedback'), presentation: 'modal' }} />
          <Stack.Screen name="more-apps" options={{ title: t('More apps') }} />
          <Stack.Screen name="tour" options={{ title: t('App tour') }} />
          <Stack.Screen name="backup" options={{ title: t('Backup & restore') }} />
          <Stack.Screen name="drive" options={{ title: t('Google Drive sync') }} />
          <Stack.Screen name="drive-restore" options={{ title: t('Restore an earlier version'), presentation: 'modal' }} />
          <Stack.Screen name="categories/index" options={{ title: t('Categories') }} />
          <Stack.Screen name="categories/new" options={{ title: t('Add category'), presentation: 'modal' }} />
          <Stack.Screen name="categories/[id]" options={{ title: t('Edit category'), presentation: 'modal' }} />
          <Stack.Screen name="profile" options={{ title: t('Profile'), presentation: 'modal' }} />
          <Stack.Screen name="currency" options={{ title: t('Currency'), presentation: 'modal' }} />
          <Stack.Screen name="language" options={{ title: t('Language'), presentation: 'modal' }} />
          <Stack.Screen name="budgets/index" options={{ title: t('Budgets') }} />
          <Stack.Screen name="budgets/edit" options={{ title: t('Budget'), presentation: 'modal' }} />
          <Stack.Screen name="planned/index" options={{ title: t('Planned payments') }} />
          <Stack.Screen name="planned/new" options={{ title: t('Add planned payment'), presentation: 'modal' }} />
          <Stack.Screen name="planned/[id]" options={{ title: t('Edit planned payment'), presentation: 'modal' }} />
          <Stack.Screen name="splits/index" options={{ title: t('Split money') }} />
          <Stack.Screen name="splits/person/[name]" options={{ title: '' }} />
          <Stack.Screen name="splits/add-person" options={{ title: t('Add person'), presentation: 'modal' }} />
          <Stack.Screen name="splits/entry" options={{ title: t('Entry'), presentation: 'modal' }} />
          <Stack.Screen name="splits/settle" options={{ title: t('Settle up'), presentation: 'modal' }} />
          <Stack.Screen name="security" options={{ title: t('App lock') }} />
          <Stack.Screen name="privacy" options={{ title: t('Privacy') }} />
          <Stack.Screen name="pin-setup" options={{ title: t('App lock'), presentation: 'modal' }} />
          <Stack.Screen name="lock-verify" options={{ title: t('Turn off app lock'), presentation: 'modal' }} />
          <Stack.Screen name="reminders" options={{ title: t('Reminders') }} />
          <Stack.Screen name="reminder" options={{ title: t('Reminder'), presentation: 'modal' }} />
          <Stack.Screen name="sms/index" options={{ title: t('Traky') }} />
          <Stack.Screen name="sms/settings" options={{ title: t('Traky') }} />
          <Stack.Screen name="sms/quick" options={{ presentation: 'transparentModal', headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="sms/messages" options={{ title: t('Messages looked at') }} />
          <Stack.Screen name="sms/report" options={{ title: t('Report a message'), presentation: 'modal' }} />
          <Stack.Screen name="sms/reliable" options={{ title: t('Reliable alerts') }} />
          <Stack.Screen name="sms/rules" options={{ title: t('Auto-categorize') }} />
        </Stack.Protected>
        <Stack.Protected guard={!settings.onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </LockGate>
  );
}
