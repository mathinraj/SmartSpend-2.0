import { useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tKey, useT } from '@/i18n';
import { track } from '@/lib/analytics';
import { smsImportAvailable } from '@/lib/sms/scan';

interface Slide {
  key: string;
  icon: IconName;
  color: string;
  title: string;
  text: string;
  points: string[];
}

const SLIDES: Slide[] = [
  {
    key: 'log',
    icon: 'add',
    color: '#6C5CE7',
    title: tKey('Log money in seconds'),
    text: tKey('Tap + to add an expense, income or transfer, with a category, note and date.'),
    points: [
      tKey('Add from your home screen with widgets'),
      tKey('Touch and hold the app icon for shortcuts'),
    ],
  },
  {
    key: 'accounts',
    icon: 'wallet',
    color: '#00B894',
    title: tKey('All your accounts in one place'),
    text: tKey('Bank accounts, cards, cash and wallets, each with its own balance.'),
    points: [tKey('Credit card limits and bill payments'), tKey('Transfers between your accounts')],
  },
  {
    key: 'sms',
    icon: 'sms',
    color: '#0984E3',
    title: tKey('Bank SMS import'),
    text: tKey('SpendTrak can read payment messages from your bank on this phone and turn them into entries you review.'),
    points: [tKey('Personal messages are never read'), tKey('Nothing leaves your phone'), tKey('Turn it on anytime in Settings')],
  },
  {
    key: 'plan',
    icon: 'chart',
    color: '#E17055',
    title: tKey('Budgets, bills and insights'),
    text: tKey('Set monthly limits, keep track of bills and EMIs, and see where your money goes.'),
    points: [tKey('A heads-up before you go over a budget'), tKey('Reminders when a payment is due')],
  },
  {
    key: 'split',
    icon: 'people',
    color: '#00A8A8',
    title: tKey('Split with friends'),
    text: tKey('Share a bill and SpendTrak keeps track of who owes whom until it’s settled.'),
    points: [tKey('Equal or custom shares'), tKey('Record settle-ups in one tap')],
  },
  {
    key: 'private',
    icon: 'lock',
    color: '#2D3436',
    title: tKey('Private by design'),
    text: tKey('No sign-up and no ads. Your money data stays on this phone.'),
    points: [tKey('Back up to your own Google Drive'), tKey('Lock the app with a PIN or fingerprint'), tKey('Use the same data on the web')],
  },
];

export interface FeatureTourProps {
  /** Label of the button on the last page, e.g. "Start tracking". */
  doneLabel: string;
  onDone: () => void;
  /** Shown above the pages, e.g. onboarding's progress bar. */
  header?: ReactNode;
  /** Where the tour was opened, for analytics. */
  from: 'onboarding' | 'settings';
}

/** Swipeable pages that introduce SpendTrak's main features. */
export function FeatureTour({ doneLabel, onDone, header, from }: FeatureTourProps) {
  const colors = useTheme();
  const t = useT();
  const { width } = useWindowDimensions();
  const scroll = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const slides = SLIDES.filter((s) => s.key !== 'sms' || smsImportAvailable);
  const last = page === slides.length - 1;

  function goTo(index: number) {
    scroll.current?.scrollTo({ x: index * width, animated: true });
    setPage(index);
  }

  function finish(skipped: boolean) {
    track('feature_tour', { from, page: slides[page].key, skipped });
    onDone();
  }

  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <View style={styles.flex}>{header}</View>
        {last ? null : (
          <Pressable accessibilityRole="button" onPress={() => finish(true)} hitSlop={12}>
            <Text variant="bodyStrong" tone="secondary">
              {t('Skip')}
            </Text>
          </Pressable>
        )}
      </View>
      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={styles.flex}>
        {slides.map((s) => (
          <ScrollView key={s.key} style={{ width }} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
            <View style={[styles.iconWrap, { backgroundColor: `${s.color}1F` }]}>
              <View style={[styles.iconInner, { backgroundColor: s.color }]}>
                <Icon name={s.icon} size={40} color="#FFFFFF" />
              </View>
            </View>
            <Text variant="title" style={styles.center}>
              {t(s.title)}
            </Text>
            <Text tone="secondary" style={[styles.center, styles.text]}>
              {t(s.text)}
            </Text>
            <View style={[styles.points, { backgroundColor: colors.card, boxShadow: colors.shadow }]}>
              {s.points.map((p) => (
                <View key={p} style={styles.point}>
                  <View style={[styles.check, { backgroundColor: `${s.color}1F` }]}>
                    <Icon name="check" size={14} color={s.color === '#2D3436' ? colors.text : s.color} />
                  </View>
                  <Text style={styles.flex}>{t(p)}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        ))}
      </ScrollView>
      <View style={styles.bottom}>
        <View style={styles.dots} accessible accessibilityLabel={t('Page {page} of {total}', { page: page + 1, total: slides.length })}>
          {slides.map((s, i) => (
            <Pressable key={s.key} onPress={() => goTo(i)} hitSlop={6}>
              <View style={[styles.dot, { backgroundColor: i === page ? colors.primary : colors.border }, i === page && styles.dotActive]} />
            </Pressable>
          ))}
        </View>
        <Button label={last ? doneLabel : t('Next')} icon={last ? 'check' : 'arrowForward'} onPress={() => (last ? finish(false) : goTo(page + 1))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    minHeight: 44,
  },
  page: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xl,
    gap: Spacing.md,
  },
  iconWrap: {
    width: 128,
    height: 128,
    borderRadius: 64,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  iconInner: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    lineHeight: 22,
    maxWidth: 420,
  },
  points: {
    alignSelf: 'stretch',
    maxWidth: 420,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
  point: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    gap: Spacing.lg,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 22,
  },
});
