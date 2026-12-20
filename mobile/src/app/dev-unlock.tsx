import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PinPad } from '@/components/pin-pad';
import { Spacing } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { checkDeveloperPin } from '@/lib/developer';
import { router } from '@/lib/router';

/** The PIN asked after tapping the version in Settings 7 times; unlocks the developer options. */
export default function DevUnlockScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const [error, setError] = useState<string | null>(null);

  async function check(pin: string) {
    if (!(await checkDeveloperPin(pin))) {
      setError(t('Wrong PIN. Try again.'));
      return;
    }
    await updateSettings(db, { developerMode: true });
    router.replace('/dev-options');
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <PinPad title={t('Developer PIN')} subtitle={t('For fixing SpendTrak. Not needed for everyday use.')} error={error} onComplete={check} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: Spacing.xxl,
  },
});
