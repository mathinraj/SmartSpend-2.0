import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarPicker } from '@/components/avatar-picker';
import { CurrencyChip, CurrencyPickerModal } from '@/components/currency-chip';
import { FeatureTour } from '@/components/feature-tour';
import { RestoreStep } from '@/components/restore-step';
import { Chip } from '@/components/ui/chip';
import { Button } from '@/components/ui/button';
import { FormScreen } from '@/components/ui/form-screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { defaultCurrency } from '@/constants/currencies';
import { Radius, Spacing, contentWidth } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES, currentLanguage, useT } from '@/i18n';
import { AnalyticsChoice } from '@/components/analytics-choice';
import { analyticsAvailable, setAnalyticsConsent, track, useAnalyticsChoice } from '@/lib/analytics';
import { showDialog } from '@/lib/dialog';
import { deleteProfilePhoto, pickProfilePhoto } from '@/lib/profile-photo';

type Step = 'tour' | 'restore' | 'name' | 'avatar';
type AvatarChoice = 'avatar' | 'photo' | null;

/** The Ribbon S on its own (transparent), the same image the launch animation ends on. */
const MARK = require('@/assets/images/splash-icon.png');

const PREVIOUS: Record<Step, Step | null> = { tour: null, restore: 'tour', name: 'restore', avatar: 'name' };

export default function OnboardingScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('tour');
  const [name, setName] = useState('');
  const [avatarId, setAvatarId] = useState<string | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoSelected, setPhotoSelected] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  // Picked from the phone's time zone and region; the chip on the name and avatar steps changes it.
  const [currency, setCurrency] = useState(() => defaultCurrency());
  const [pickingCurrency, setPickingCurrency] = useState(false);

  useEffect(() => {
    const previous = PREVIOUS[step];
    if (!previous) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(previous);
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  function toRestore() {
    // The usage notice is on the tour's first page; moving on from the tour is the go-ahead to share.
    if (analyticsAvailable && analytics === 'undecided') setAnalyticsConsent(true, 'onboarding');
    track('onboarding_step', { step: 'started' });
    setStep('restore');
  }

  // Finishing flips the `onboarded` guard in the root layout, which swaps this screen for the tabs.
  function finish(avatarChoice: AvatarChoice) {
    track('onboarding_step', { step: avatarChoice ? (avatarChoice === 'photo' ? 'own_photo' : 'avatar') : 'avatar_skipped' });
    const keepPhoto = avatarChoice === 'photo' && photoUri ? photoUri : null;
    if (photoUri && !keepPhoto) deleteProfilePhoto(photoUri);
    track('onboarding_done', { currency, currency_changed: currency !== defaultCurrency() });
    updateSettings(db, {
      profileName: name.trim() || null,
      avatarId: avatarChoice === 'avatar' ? avatarId : null,
      profilePhotoUri: keepPhoto,
      currency,
      onboarded: true,
      onboardedAt: new Date().toISOString(),
    });
  }

  async function addPhoto() {
    setPhotoBusy(true);
    try {
      const uri = await pickProfilePhoto();
      if (uri) {
        deleteProfilePhoto(photoUri);
        setPhotoUri(uri);
        setPhotoSelected(true);
      }
    } catch (error) {
      showDialog(t('Could not use that photo'), error instanceof Error ? error.message : String(error));
    } finally {
      setPhotoBusy(false);
    }
  }

  function toAvatar() {
    track('onboarding_step', { step: name.trim() ? 'name' : 'name_skipped' });
    setStep('avatar');
  }

  const analytics = useAnalyticsChoice();
  const t = useT();
  const language = currentLanguage();
  const currencyChip = <CurrencyChip code={currency} onPress={() => setPickingCurrency(true)} />;
  const currencyPicker = pickingCurrency ? (
    <CurrencyPickerModal selected={currency} onSelect={setCurrency} onClose={() => setPickingCurrency(false)} />
  ) : null;

  if (step === 'tour') {
    return (
      <View style={[styles.flex, { paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: colors.background }]}>
        <FeatureTour
          from="onboarding"
          doneLabel={t('Get started')}
          onDone={toRestore}
          intro={
            <View style={[styles.welcome, styles.narrow]}>
              <View style={styles.brand}>
                <Image source={MARK} style={styles.logo} accessibilityIgnoresInvertColors />
                <Text variant="display">SpendTrak</Text>
                <Text tone="secondary" style={styles.center}>
                  {t('The simple way to track spending and take control of your money.')}
                </Text>
              </View>
              <View style={styles.languageGroup}>
                <View style={styles.languages} accessibilityRole="radiogroup">
                  {LANGUAGES.map((l) => (
                    <Chip
                      key={l.code}
                      label={l.native}
                      selected={language === l.code}
                      onPress={() => updateSettings(db, { language: l.code })}
                    />
                  ))}
                </View>
                <Text variant="caption" tone="muted" style={styles.center}>
                  {t('More languages coming soon')}
                </Text>
              </View>
              {analyticsAvailable && analytics === 'undecided' ? <AnalyticsChoice /> : null}
              {analyticsAvailable && analytics === 'denied' ? (
                <Text variant="caption" tone="secondary" style={styles.center}>
                  {t('Usage sharing is off. You can change this in Settings.')}
                </Text>
              ) : null}
            </View>
          }
        />
      </View>
    );
  }

  if (step === 'restore') {
    return (
      <RestoreStep
        onSkip={() => {
          track('onboarding_step', { step: 'restore_skipped' });
          setStep('name');
        }}
      />
    );
  }

  if (step === 'name') {
    return (
      <View style={[styles.flex, { paddingTop: insets.top }]}>
        <FormScreen
          footer={
            <>
              <Button label={t('Continue')} disabled={!name.trim()} onPress={toAvatar} />
              <Pressable accessibilityRole="button" onPress={toAvatar} hitSlop={8} style={styles.skip}>
                <Text variant="bodyStrong" tone="secondary">
                  {t('Skip for now')}
                </Text>
              </Pressable>
            </>
          }>
          <StepHeader
            step={1}
            right={currencyChip}
            emoji="👋"
            title={t('What should we call you?')}
            subtitle={t('Used for your greeting on the Home screen.')}
          />
          <TextField
            label={t('Your name')}
            hint={t('You can change it later in Settings.')}
            value={name}
            onChangeText={setName}
            placeholder={t('Enter your name')}
            autoFocus
            maxLength={40}
            returnKeyType="next"
            onSubmitEditing={() => name.trim() && toAvatar()}
          />
        </FormScreen>
        {currencyPicker}
      </View>
    );
  }

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <FormScreen
        footer={
          <>
            <Button
              label={t('Start tracking')}
              disabled={!avatarId && !photoSelected}
              onPress={() => finish(photoSelected ? 'photo' : 'avatar')}
            />
            <Pressable accessibilityRole="button" onPress={() => finish(null)} hitSlop={8} style={styles.skip}>
              <Text variant="bodyStrong" tone="secondary">
                {t('Skip for now')}
              </Text>
            </Pressable>
          </>
        }>
        <StepHeader
          step={2}
          right={currencyChip}
          emoji="🙂"
          title={t('Pick an avatar')}
          subtitle={t('It’s your profile picture. You can change it, or use a photo, later in Settings.')}
        />
        <AvatarPicker
          selected={avatarId}
          onSelect={(id) => {
            setAvatarId(id);
            setPhotoSelected(false);
          }}
          onAddPhoto={photoUri && !photoSelected ? () => setPhotoSelected(true) : addPhoto}
          photoUri={photoUri}
          photoSelected={photoSelected}
          photoBusy={photoBusy}
        />
      </FormScreen>
      {currencyPicker}
    </View>
  );
}

const STEPS = 2;

function Progress({ step }: { step: number }) {
  const colors = useTheme();
  const t = useT();
  return (
    <View style={styles.progress} accessible accessibilityLabel={t('Step {step} of {total}', { step, total: STEPS })}>
      {Array.from({ length: STEPS }, (_, i) => (
        <View key={i} style={[styles.progressStep, { backgroundColor: i < step ? colors.primary : colors.border }]} />
      ))}
    </View>
  );
}

function StepHeader({ step, right, emoji, title, subtitle }: { step: number; right: ReactNode; emoji: string; title: string; subtitle: string }) {
  const colors = useTheme();
  return (
    <View style={styles.stepHeader}>
      <View style={styles.stepTop}>
        <Progress step={step} />
        {right}
      </View>
      <View style={[styles.stepEmoji, { backgroundColor: `${colors.primary}1A` }]}>
        <Text style={styles.stepEmojiText}>{emoji}</Text>
      </View>
      <Text variant="title">{title}</Text>
      <Text tone="secondary">{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
  welcome: {
    alignSelf: 'stretch',
    gap: Spacing.xxl,
  },
  narrow: {
    ...contentWidth,
    maxWidth: 520,
  },
  brand: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  logo: {
    width: 64,
    height: (64 * 616) / 488,
    marginBottom: Spacing.sm,
  },
  languageGroup: {
    gap: Spacing.sm,
  },
  languages: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  stepTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  stepHeader: {
    gap: Spacing.xs,
  },
  progress: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  progressStep: {
    flex: 1,
    height: 4,
    borderRadius: Radius.pill,
  },
  stepEmoji: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  stepEmojiText: {
    fontSize: 28,
    lineHeight: 34,
  },
  skip: {
    alignSelf: 'center',
    paddingVertical: Spacing.xs,
  },
});
