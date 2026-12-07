import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarPicker } from '@/components/avatar-picker';
import { CurrencyChip, CurrencyPickerModal } from '@/components/currency-chip';
import { FeatureTour } from '@/components/feature-tour';
import { Chip } from '@/components/ui/chip';
import { Icon, type IconName } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormScreen } from '@/components/ui/form-screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { defaultCurrency } from '@/constants/currencies';
import { Radius, Spacing, contentWidth } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES, currentLanguage, tKey, useT } from '@/i18n';
import { AnalyticsChoice } from '@/components/analytics-choice';
import { analyticsAvailable, setAnalyticsConsent, track, useAnalyticsChoice } from '@/lib/analytics';
import { showDialog } from '@/lib/dialog';
import { deleteProfilePhoto, pickProfilePhoto } from '@/lib/profile-photo';

type Step = 'welcome' | 'name' | 'avatar' | 'tour';
type AvatarChoice = 'avatar' | 'photo' | null;

/** The Ribbon S on its own (transparent), the same image the launch animation ends on. */
const MARK = require('@/assets/images/splash-icon.png');

const PREVIOUS: Record<Step, Step | null> = { welcome: null, name: 'welcome', avatar: 'name', tour: 'avatar' };

const FEATURES: { icon: IconName; color: string; title: string; text: string }[] = [
  { icon: 'receipt', color: '#6C5CE7', title: tKey('Track every expense'), text: tKey('Expenses, income, and transfers across all your accounts.') },
  { icon: 'chart', color: '#00B894', title: tKey('See where it goes'), text: tKey('Category breakdowns and monthly summaries.') },
  { icon: 'lock', color: '#0984E3', title: tKey('Private by design'), text: tKey('No sign-up. Your money data stays on this phone.') },
];

export default function OnboardingScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [avatarId, setAvatarId] = useState<string | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoSelected, setPhotoSelected] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [avatarChoice, setAvatarChoice] = useState<AvatarChoice>(null);
  // Picked from the phone's time zone and region; the chip on each step lets a new user change it.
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

  function toTour(choice: AvatarChoice) {
    track('onboarding_step', { step: choice ? (choice === 'photo' ? 'own_photo' : 'avatar') : 'avatar_skipped' });
    setAvatarChoice(choice);
    setStep('tour');
  }

  // Finishing flips the `onboarded` guard in the root layout, which swaps this screen for the tabs.
  function finish() {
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

  if (step === 'welcome') {
    return (
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[
          styles.welcome,
          styles.narrow,
          { paddingTop: insets.top + Spacing.xxl, paddingBottom: insets.bottom + Spacing.xl },
        ]}>
        <View style={styles.topRow}>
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
        <View style={styles.hero}>
          <View style={styles.brand}>
            <Image source={MARK} style={styles.logo} accessibilityIgnoresInvertColors />
            <Text variant="display">SpendTrak</Text>
            <Text tone="secondary" style={styles.center}>
              {t('The simple way to track spending and take control of your money.')}
            </Text>
            <View style={styles.currencyRow}>
              <Text variant="caption" tone="secondary">
                {t('Your currency')}
              </Text>
              {currencyChip}
            </View>
          </View>
          <Card style={styles.features}>
            {FEATURES.map((f) => (
              <View key={f.title} style={styles.feature}>
                <View style={[styles.featureIcon, { backgroundColor: `${f.color}1F` }]}>
                  <Icon name={f.icon} size={22} color={f.color} />
                </View>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{t(f.title)}</Text>
                  <Text variant="caption" tone="secondary">
                    {t(f.text)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </View>
        <View style={styles.start}>
          {analyticsAvailable && analytics === 'undecided' ? <AnalyticsChoice /> : null}
          <Button
            label={t('Get started')}
            onPress={() => {
              // Continuing past the notice is the go-ahead to share.
              if (analyticsAvailable && analytics === 'undecided') setAnalyticsConsent(true, 'onboarding');
              track('onboarding_step', { step: 'started' });
              setStep('name');
            }}
          />
          {analyticsAvailable && analytics === 'denied' ? (
            <Text variant="caption" tone="secondary" style={styles.center}>
              {t('Usage sharing is off. You can change this in Settings.')}
            </Text>
          ) : null}
        </View>
        {currencyPicker}
      </ScrollView>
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

  if (step === 'tour') {
    return (
      <View style={[styles.flex, { paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: colors.background }]}>
        <FeatureTour
          from="onboarding"
          doneLabel={t('Start tracking')}
          onDone={finish}
          header={
            <View style={styles.tourHeader}>
              <Progress step={3} />
              {currencyChip}
            </View>
          }
        />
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
              label={t('Continue')}
              disabled={!avatarId && !photoSelected}
              onPress={() => toTour(photoSelected ? 'photo' : 'avatar')}
            />
            <Pressable accessibilityRole="button" onPress={() => toTour(null)} hitSlop={8} style={styles.skip}>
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

const STEPS = 3;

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
  start: {
    gap: Spacing.md,
  },
  welcome: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xl,
  },
  narrow: {
    ...contentWidth,
    maxWidth: 520,
  },
  // Logo, name and features stay together, centred in the space above the button.
  languages: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  hero: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.xxl,
  },
  brand: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  logo: {
    width: 56,
    height: (56 * 616) / 488,
    marginBottom: Spacing.sm,
  },
  features: {
    gap: Spacing.lg,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: {
    gap: Spacing.sm,
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  stepTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  tourHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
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
