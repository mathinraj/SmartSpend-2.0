import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  interpolate,
  interpolateColor,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  cancelAnimation,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useAppActive } from '@/hooks/use-app-active';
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
    icon: 'traky',
    color: '#0984E3',
    title: tKey('Meet Traky'),
    text: tKey('Traky reads payment SMS from your bank and notifications from payment apps on this phone, and turns them into entries you review.'),
    points: [tKey('Personal messages are never read'), tKey('Nothing leaves your phone'), tKey('Turn it on or off anytime in Settings')],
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

/** The backdrop colour while the intro page shows. */
const INTRO_COLOR = '#6C5CE7';

export interface FeatureTourProps {
  /** Label of the button on the last page, e.g. "Get started". */
  doneLabel: string;
  onDone: () => void;
  /** A page shown before the features, e.g. onboarding's welcome. */
  intro?: ReactNode;
  /** Where the tour was opened, for analytics. */
  from: 'onboarding' | 'settings';
  /** Only these pages (by key), e.g. a short tour during onboarding. */
  only?: string[];
}

/** Swipeable, animated pages that introduce SpendTrak's main features. */
export function FeatureTour({ doneLabel, onDone, intro, from, only }: FeatureTourProps) {
  const t = useT();
  const { width } = useWindowDimensions();
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(0);
  const [page, setPage] = useState(0);
  const slides = SLIDES.filter((s) => (s.key !== 'sms' || smsImportAvailable) && (!only || only.includes(s.key)));
  const keys = [...(intro ? ['welcome'] : []), ...slides.map((s) => s.key)];
  const backdrop = [...(intro ? [INTRO_COLOR] : []), ...slides.map((s) => s.color)];
  const last = page === keys.length - 1;

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });
  useAnimatedReaction(
    () => Math.round(scrollX.value / width),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(setPage, current);
    }
  );

  function goTo(index: number) {
    scheduleOnUI(() => {
      scrollTo(scroll, index * width, 0, true);
    });
  }

  function finish(skipped: boolean) {
    onDone();
    track('feature_tour', { from, page: keys[page], skipped });
  }

  const backdropStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      scrollX.value,
      backdrop.map((_, i) => i * width),
      backdrop
    ),
  }));

  return (
    <View style={styles.root}>
      <Animated.View pointerEvents="none" style={[styles.blob, styles.blobTop, backdropStyle]} />
      <Animated.View pointerEvents="none" style={[styles.blob, styles.blobBottom, backdropStyle]} />
      <View style={styles.top}>
        {last ? null : (
          <Pressable accessibilityRole="button" onPress={() => finish(true)} hitSlop={12}>
            <Text variant="bodyStrong" tone="secondary">
              {t('Skip')}
            </Text>
          </Pressable>
        )}
      </View>
      <Animated.ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.flex}>
        {intro ? (
          <Page index={0} width={width} scrollX={scrollX}>
            {intro}
          </Page>
        ) : null}
        {slides.map((s, i) => (
          <TourSlide key={s.key} slide={s} index={i + (intro ? 1 : 0)} width={width} scrollX={scrollX} />
        ))}
      </Animated.ScrollView>
      <View style={styles.bottom}>
        <View style={styles.dots} accessible accessibilityLabel={t('Page {page} of {total}', { page: page + 1, total: keys.length })}>
          {keys.map((key, i) => (
            <Pressable key={key} onPress={() => goTo(i)} hitSlop={6}>
              <Dot index={i} width={width} scrollX={scrollX} />
            </Pressable>
          ))}
        </View>
        <Button
          label={last ? doneLabel : t('Next')}
          icon={last ? 'check' : 'arrowForward'}
          onPress={() => (last ? finish(false) : goTo(page + 1))}
        />
      </View>
    </View>
  );
}

interface PageProps {
  index: number;
  width: number;
  scrollX: SharedValue<number>;
}

/** How far page `index` is from the centre: -1 one page to the left, 0 centred, 1 one page to the right. */
function pageOffset(scrollX: number, index: number, width: number) {
  'worklet';
  return (scrollX - index * width) / width;
}

/**
 * Part of a page that slides sideways at its own `speed` (a fraction of the page width) and fades as the
 * page is swiped, so each page settles in layers.
 */
function Layer({ index, width, scrollX, speed, delay, style, children }: PageProps & { speed: number; delay: number; style?: object; children: ReactNode }) {
  const animated = useAnimatedStyle(() => {
    const p = pageOffset(scrollX.value, index, width);
    return {
      opacity: interpolate(p, [-0.7, 0, 0.7], [0, 1, 0], 'clamp'),
      transform: [{ translateX: interpolate(p, [-1, 0, 1], [-width * speed, 0, width * speed], 'clamp') }],
    };
  });
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(500)} style={[style, animated]}>
      {children}
    </Animated.View>
  );
}

function Page({ index, width, scrollX, children }: PageProps & { children: ReactNode }) {
  return (
    <ScrollView style={{ width }} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <Layer index={index} width={width} scrollX={scrollX} speed={0.35} delay={0} style={styles.pageInner}>
        {children}
      </Layer>
    </ScrollView>
  );
}

function TourSlide({ slide, index, width, scrollX }: PageProps & { slide: Slide }) {
  const colors = useTheme();
  const t = useT();
  const reduceMotion = useReducedMotion();
  const active = useAppActive();
  const bob = useSharedValue(0);
  const layer = { index, width, scrollX };

  useEffect(() => {
    if (reduceMotion || !active) return;
    bob.value = withRepeat(
      withSequence(withTiming(-6, { duration: 1400, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) })),
      -1
    );
    return () => cancelAnimation(bob);
  }, [bob, reduceMotion, active]);

  // The icon spins and grows into place as its page arrives, inside a ring that shrinks onto it.
  const iconStyle = useAnimatedStyle(() => {
    const p = pageOffset(scrollX.value, index, width);
    return {
      opacity: interpolate(p, [-0.8, 0, 0.8], [0, 1, 0], 'clamp'),
      transform: [
        { translateY: bob.value },
        { scale: interpolate(p, [-1, 0, 1], [0.3, 1, 0.3], 'clamp') },
        { rotate: `${interpolate(p, [-1, 0, 1], [-35, 0, 35], 'clamp')}deg` },
      ],
    };
  });
  const ringStyle = useAnimatedStyle(() => {
    const p = pageOffset(scrollX.value, index, width);
    return {
      opacity: interpolate(p, [-1, 0, 1], [0, 1, 0], 'clamp'),
      transform: [{ scale: interpolate(p, [-1, 0, 1], [1.6, 1, 1.6], 'clamp') }],
    };
  });

  return (
    <ScrollView style={{ width }} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <Animated.View entering={FadeInDown.duration(500)} style={[styles.iconWrap, { backgroundColor: `${slide.color}1F` }, ringStyle]}>
        <Animated.View style={[styles.iconInner, { backgroundColor: slide.color, boxShadow: `0 10px 24px ${slide.color}55` }, iconStyle]}>
          <Icon name={slide.icon} size={40} color="#FFFFFF" />
        </Animated.View>
      </Animated.View>
      <Layer {...layer} speed={0.25} delay={120}>
        <Text variant="title" style={styles.center}>
          {t(slide.title)}
        </Text>
      </Layer>
      <Layer {...layer} speed={0.45} delay={200}>
        <Text tone="secondary" style={[styles.center, styles.text]}>
          {t(slide.text)}
        </Text>
      </Layer>
      <View style={[styles.points, { backgroundColor: colors.card, boxShadow: colors.shadow }]}>
        {slide.points.map((p, i) => (
          <Layer key={p} {...layer} speed={0.6 + i * 0.2} delay={280 + i * 80} style={styles.point}>
            <View style={[styles.check, { backgroundColor: `${slide.color}1F` }]}>
              <Icon name="check" size={14} color={slide.color === '#2D3436' ? colors.text : slide.color} />
            </View>
            <Text style={styles.flex}>{t(p)}</Text>
          </Layer>
        ))}
      </View>
    </ScrollView>
  );
}

function Dot({ index, width, scrollX }: PageProps) {
  const colors = useTheme();
  const style = useAnimatedStyle(() => {
    const distance = Math.min(Math.abs(pageOffset(scrollX.value, index, width)), 1);
    return {
      width: interpolate(distance, [0, 1], [22, 8]),
      backgroundColor: interpolateColor(distance, [0, 1], [colors.primary, colors.textMuted]),
    };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
  // Two soft circles of the current page's colour behind everything.
  blob: {
    position: 'absolute',
    width: 420,
    height: 420,
    borderRadius: 210,
    opacity: 0.1,
  },
  blobTop: {
    top: -220,
    right: -160,
  },
  blobBottom: {
    bottom: -260,
    left: -200,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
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
  pageInner: {
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  iconWrap: {
    width: 136,
    height: 136,
    borderRadius: 68,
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
    height: 8,
    borderRadius: 4,
  },
});
