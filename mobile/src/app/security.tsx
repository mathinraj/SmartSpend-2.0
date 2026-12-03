import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { Card } from '@/components/ui/card';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SwitchRow } from '@/components/ui/switch-row';
import { Field } from '@/components/ui/text-field';
import { updateSettings } from '@/db/settings';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { tKey, useT } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { track } from '@/lib/analytics';
import { authenticateWithBiometrics, biometricsAvailable } from '@/lib/lock';
import { router } from '@/lib/router';

const TIMEOUTS = [
  { seconds: 0, label: tKey('Immediately') },
  { seconds: 30, label: tKey('30 seconds') },
  { seconds: 60, label: tKey('1 minute') },
  { seconds: 300, label: tKey('5 minutes') },
];

export default function SecurityScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const [hasBiometrics, setHasBiometrics] = useState(false);

  useEffect(() => {
    biometricsAvailable().then(setHasBiometrics);
  }, []);

  if (!settings) return null;

  const isPassword = settings.lockType === 'password';

  function setUp(type: 'pin' | 'password') {
    router.push({ pathname: '/pin-setup', params: { type } });
  }

  function toggleLock(enabled: boolean) {
    if (enabled) {
      showDialog(
        t('Lock SpendTrak with'),
        t('A PIN is quicker to enter; a password can be longer.'),
        [
          { text: t('Cancel'), style: 'cancel' },
          { text: t('Password'), onPress: () => setUp('password') },
          { text: t('4-digit PIN'), onPress: () => setUp('pin') },
        ],
        { icon: 'lock' }
      );
      return;
    }
    showDialog(
      t('Turn off app lock?'),
      isPassword
        ? t("Anyone with your phone will be able to open SpendTrak. You'll need to enter your password first.")
        : t("Anyone with your phone will be able to open SpendTrak. You'll need to enter your PIN first."),
      [
        { text: t('Cancel'), style: 'cancel' },
        { text: t('Turn off'), style: 'destructive', onPress: () => router.push('/lock-verify') },
      ]
    );
  }

  async function toggleBiometric(enabled: boolean) {
    // Confirm the user can actually pass the prompt before relying on it.
    if (enabled && !(await authenticateWithBiometrics())) return;
    await updateSettings(db, { lockBiometric: enabled });
    if (enabled) track('fingerprint_enabled');
  }

  return (
    <Screen variant="stack">
      <Card flush>
        <SwitchRow
          leading={<Icon name="lock" color={colors.primary} />}
          title={t('App lock')}
          subtitle={
            settings.lockEnabled
              ? isPassword
                ? t('Ask for your password when opening SpendTrak')
                : t('Ask for your PIN when opening SpendTrak')
              : t('Ask for a PIN or password when opening SpendTrak')
          }
          value={settings.lockEnabled}
          onValueChange={toggleLock}
        />
        {settings.lockEnabled ? (
          <>
            <SwitchRow
              divider
              leading={<Icon name="fingerprint" color={colors.primary} />}
              title={t('Unlock with fingerprint')}
              subtitle={
                hasBiometrics
                  ? isPassword
                    ? t('Use your fingerprint or face instead of the password')
                    : t('Use your fingerprint or face instead of the PIN')
                  : t('No fingerprint or face set up on this phone')
              }
              value={settings.lockBiometric}
              onValueChange={toggleBiometric}
              disabled={!hasBiometrics}
            />
            <ListRow
              divider
              leading={<Icon name="edit" color={colors.primary} />}
              title={isPassword ? t('Change password') : t('Change PIN')}
              onPress={() => setUp(settings.lockType)}
            />
            <ListRow
              divider
              leading={<Icon name="key" color={colors.primary} />}
              title={isPassword ? t('Use a PIN instead') : t('Use a password instead')}
              subtitle={isPassword ? t('4 digits, quicker to enter') : t('Letters, numbers, and symbols')}
              onPress={() => setUp(isPassword ? 'pin' : 'password')}
            />
          </>
        ) : null}
      </Card>

      {settings.lockEnabled ? (
        <Field label={t('Lock after leaving the app')}>
          <ChipGroup>
            {TIMEOUTS.map((timeout) => (
              <Chip
                key={timeout.seconds}
                label={t(timeout.label)}
                selected={settings.lockTimeout === timeout.seconds}
                onPress={() => updateSettings(db, { lockTimeout: timeout.seconds })}
              />
            ))}
          </ChipGroup>
        </Field>
      ) : null}
    </Screen>
  );
}
