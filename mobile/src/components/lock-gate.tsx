import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AppState, BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PinPad } from '@/components/pin-pad';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { useTheme } from '@/hooks/use-theme';
import { t, useT } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { useLaunchPlaying } from '@/lib/launch';
import { authenticateWithBiometrics, biometricsAvailable, hasPin, isLockSuppressed, verifyPin } from '@/lib/lock';
import type { Settings } from '@/types/models';

export interface LockGateProps {
  settings: Settings;
  children: ReactNode;
}

/**
 * Covers the app with the PIN screen at launch and after it has been in the background for
 * `lockTimeout` seconds. The app stays mounted underneath so navigation state survives.
 */
export function LockGate({ settings, children }: LockGateProps) {
  const db = useSQLiteContext();
  const [locked, setLocked] = useState(settings.lockEnabled);
  const backgroundedAt = useRef<number | null>(null);

  // Restored data can have the lock on without a PIN to unlock it; turn it off rather than lock the user out.
  useEffect(() => {
    if (!settings.lockEnabled) return;
    let active = true;
    hasPin().then((saved) => {
      if (saved || !active) return;
      setLocked(false);
      void updateSettings(db, { lockEnabled: false, lockBiometric: false });
      showDialog(
        t('App lock is off'),
        t('Your data was restored, but the PIN stays on the phone where it was set. Set a new one in Settings → App lock.'),
        undefined,
        { icon: 'lock' }
      );
    });
    return () => {
      active = false;
    };
  }, [db, settings.lockEnabled]);

  const onAppStateChange = useEffectEvent((state: string) => {
    if (state === 'background') {
      backgroundedAt.current = isLockSuppressed() ? null : Date.now();
      return;
    }
    if (state !== 'active') return;
    const since = backgroundedAt.current;
    backgroundedAt.current = null;
    if (settings.lockEnabled && since !== null && Date.now() - since >= settings.lockTimeout * 1000) {
      setLocked(true);
    }
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', onAppStateChange);
    return () => subscription.remove();
  }, []);

  return (
    <>
      {children}
      {locked && settings.lockEnabled ? (
        <LockScreen biometric={settings.lockBiometric} password={settings.lockType === 'password'} onUnlock={() => setLocked(false)} />
      ) : null}
    </>
  );
}

function LockScreen({ biometric, password, onUnlock }: { biometric: boolean; password: boolean; onUnlock: () => void }) {
  const colors = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [error, setError] = useState<string | null>(null);
  const [canUseBiometrics, setCanUseBiometrics] = useState(false);
  const [typed, setTyped] = useState('');
  // The fingerprint prompt would otherwise pop up over the launch animation.
  const launchPlaying = useLaunchPlaying();

  async function promptBiometrics() {
    if (await authenticateWithBiometrics(password ? t('Use password') : t('Use PIN'))) onUnlock();
  }

  const autoPrompt = useEffectEvent(() => {
    promptBiometrics();
  });

  useEffect(() => {
    if (!biometric || launchPlaying) return;
    let active = true;
    biometricsAvailable().then((available) => {
      if (!active || !available) return;
      setCanUseBiometrics(true);
      autoPrompt();
    });
    return () => {
      active = false;
    };
  }, [biometric, launchPlaying]);

  // While locked, the back button must not reach the screens underneath.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, []);

  async function check(secret: string) {
    if (await verifyPin(secret)) {
      onUnlock();
      return;
    }
    setTyped('');
    setError(password ? t('Wrong password. Try again.') : t('Wrong PIN. Try again.'));
  }

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.overlay,
        { backgroundColor: colors.background, paddingTop: insets.top + Spacing.xxl, paddingBottom: insets.bottom },
      ]}>
      {password ? (
        <View style={styles.passwordBox}>
          <Text variant="title" style={styles.center}>
            {t('SpendTrak is locked')}
          </Text>
          <Input
            value={typed}
            onChangeText={(text) => {
              setTyped(text);
              setError(null);
            }}
            placeholder={t('Password')}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            returnKeyType="go"
            onSubmitEditing={() => check(typed)}
            accessibilityLabel={t('Password')}
          />
          {error ? (
            <Text tone="danger" style={styles.center}>
              {error}
            </Text>
          ) : null}
          <Button label={t('Unlock')} icon="lock" disabled={!typed} onPress={() => check(typed)} />
          {canUseBiometrics ? (
            <Button label={t('Use fingerprint')} icon="fingerprint" variant="secondary" onPress={promptBiometrics} />
          ) : null}
        </View>
      ) : (
        <PinPad
          title={t('SpendTrak is locked')}
          subtitle={t('Enter your PIN')}
          error={error}
          onComplete={check}
          onBiometric={canUseBiometrics ? promptBiometrics : undefined}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 100,
    elevation: 100,
    justifyContent: 'center',
  },
  passwordBox: {
    gap: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
  center: {
    textAlign: 'center',
  },
});
