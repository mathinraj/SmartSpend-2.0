import type { Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { getGuideProgress, type GuideProgress } from '@/db/guide';
import { updateSettings } from '@/db/settings';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { tKey, useT } from '@/i18n';
import { loadSample, track } from '@/lib/analytics';
import { confirmRemoveSample } from '@/lib/sample-data-actions';
import { router } from '@/lib/router';
import { autoCaptureOn, smsImportAvailable } from '@/lib/sms/scan';
import type { Settings } from '@/types/models';

interface Step {
  key: keyof GuideProgress | 'sms';
  icon: IconName;
  title: string;
  hint: string;
  href: Href;
}

const STEPS: Step[] = [
  { key: 'account', icon: 'wallet', title: tKey('Add the account you spend from'), hint: tKey('A bank account, card, cash or wallet'), href: '/account/new' },
  { key: 'transaction', icon: 'add', title: tKey('Log your first expense'), hint: tKey('Tap + any time to add one'), href: '/transaction/new' },
  { key: 'sms', icon: 'sms', title: tKey('Turn on Auto-capture'), hint: tKey('Let SpendTrak fill in payments for you'), href: '/sms/settings' },
  { key: 'budget', icon: 'target', title: tKey('Set a monthly budget'), hint: tKey('Get a heads-up before you overspend'), href: '/budgets' },
  { key: 'planned', icon: 'repeat', title: tKey('Add a bill or subscription'), hint: tKey('Never miss a payment again'), href: '/planned/new' },
  { key: 'backup', icon: 'cloud', title: tKey('Back up your data'), hint: tKey('To your own Google Drive or a file'), href: '/drive' },
];

const TABLES = ['accounts', 'transactions', 'budgets', 'planned_payments', 'sync_state', 'settings'] as const;

/**
 * A checklist on Home for a new user's first steps. Hidden once every step is done, or when closed.
 * `collapsed`: starts folded to its header (while sample data is being explored); a tap opens it.
 */
export function GettingStarted({ settings, collapsed = false }: { settings: Settings; collapsed?: boolean }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const progress = useDbQuery(getGuideProgress, TABLES);
  // Null follows `collapsed`, until the user opens or folds it.
  const [openChoice, setOpenChoice] = useState<boolean | null>(null);
  if (!progress) return null;
  const open = openChoice ?? !collapsed;

  const steps = STEPS.filter((s) => s.key !== 'sms' || smsImportAvailable);
  const isDone = (s: Step) => (s.key === 'sms' ? autoCaptureOn(settings) : progress[s.key]);
  const doneCount = steps.filter(isDone).length;
  if (doneCount === steps.length) return null;
  const next = steps.find((s) => !isDone(s));

  function close() {
    track('getting_started', { action: 'closed', done: doneCount });
    void updateSettings(db, { guideDismissed: true });
  }

  return (
    <Card flush>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpenChoice(!open)}
          hitSlop={8}
          style={[styles.flex, styles.toggle]}>
          <View style={styles.flex}>
            <Text variant="heading">{t('Get started')}</Text>
            <Text variant="caption" tone="secondary">
              {t('{done} of {total} done', { done: doneCount, total: steps.length })}
            </Text>
          </View>
          <Icon name={open ? 'chevronUp' : 'chevronDown'} size={22} color={colors.textSecondary} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Hide the guide')} onPress={close} hitSlop={12}>
          <Icon name="close" size={20} color={colors.textSecondary} />
        </Pressable>
      </View>
      <View style={[styles.track, { backgroundColor: colors.cardMuted }, !open && styles.trackFolded]}>
        <View style={[styles.fill, { backgroundColor: colors.success, width: `${(doneCount / steps.length) * 100}%` }]} />
      </View>
      {open ? steps.map((s) => {
        const done = isDone(s);
        const highlighted = s === next;
        return (
          <Pressable
            key={s.key}
            accessibilityRole="button"
            accessibilityState={{ checked: done }}
            onPress={() => {
              track('getting_started', { action: 'step', step: s.key });
              router.push(s.href);
            }}
            android_ripple={{ color: colors.border }}
            style={[styles.step, { borderTopColor: colors.border }]}>
            <View style={[styles.stepIcon, { backgroundColor: done ? `${colors.success}22` : `${colors.primary}1A` }]}>
              <Icon name={done ? 'check' : s.icon} size={18} color={done ? colors.success : colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong" tone={done ? 'muted' : 'default'} style={done && styles.doneText}>
                {t(s.title)}
              </Text>
              {done ? null : (
                <Text variant="caption" tone="secondary">
                  {t(s.hint)}
                </Text>
              )}
            </View>
            {done ? null : <Icon name="chevronRight" size={20} color={highlighted ? colors.primary : colors.textMuted} />}
          </Pressable>
        );
      }) : null}
    </Card>
  );
}

/** Shown on Home while sample data is loaded, so it's one tap to remove instead of a trip to Settings. */
export function SampleDataBanner() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  return (
    <View style={[styles.hint, { backgroundColor: `${colors.warning}1F`, borderColor: `${colors.warning}66` }]}>
      <Icon name="sparkles" size={20} color={colors.text} />
      <Text variant="caption" style={styles.flex}>
        {t('You’re looking at sample data. Remove it when you’re ready to add your own.')}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => confirmRemoveSample(db, 'home')}
        hitSlop={6}
        style={({ pressed }) => [styles.hintButton, { backgroundColor: colors.card, borderColor: colors.border }, styles.outlined, pressed && styles.pressed]}>
        <Text variant="caption" style={styles.bold}>
          {t('Remove')}
        </Text>
      </Pressable>
    </View>
  );
}

/** A short note under Home's top card telling a new user, before they add anything, that sample data is there to explore. */
export function SampleDataHint() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  return (
    <View style={[styles.hint, { backgroundColor: `${colors.primary}12`, borderColor: `${colors.primary}33` }]}>
      <Icon name="sparkles" size={20} color={colors.primary} />
      <Text variant="caption" style={styles.flex}>
        {t('New here? Explore SpendTrak with sample data first. You can remove it anytime.')}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => loadSample(db, 'guide')}
        hitSlop={6}
        style={({ pressed }) => [styles.hintButton, { backgroundColor: colors.primary }, pressed && styles.pressed]}>
        <Text variant="caption" tone="onPrimary" style={styles.bold}>
          {t('Try it')}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Close')}
        onPress={() => {
          track('sample_hint', { action: 'closed' });
          void updateSettings(db, { sampleHintDismissed: true });
        }}
        hitSlop={10}>
        <Icon name="close" size={18} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  track: {
    height: 6,
    borderRadius: Radius.pill,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  trackFolded: {
    marginBottom: Spacing.lg,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  fill: {
    height: 6,
    borderRadius: Radius.pill,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stepIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    textDecorationLine: 'line-through',
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  hintButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
  },
  bold: {
    fontWeight: '700',
  },
  outlined: {
    borderWidth: 1,
  },
  pressed: {
    opacity: 0.7,
  },
});
