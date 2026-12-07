import { useSQLiteContext } from 'expo-sqlite';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { DraggableList, moveKey } from '@/components/ui/draggable-list';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { useTheme } from '@/hooks/use-theme';
import { tKey, useT } from '@/i18n';
import { track } from '@/lib/analytics';
import { closeHomeCustomizer, homeOrder, homeSectionVisible } from '@/lib/home-customizer';
import type { HomeSection, Settings } from '@/types/models';

const SECTION_TEXT: Record<HomeSection, { title: string; subtitle: string }> = {
  accounts: { title: tKey('Accounts'), subtitle: tKey('A row of your accounts and their balances') },
  shortcuts: { title: tKey('Planned & Split money'), subtitle: tKey('Two shortcut cards side by side') },
  due: { title: tKey('Payments due'), subtitle: tKey('Bills due in the next 3 days') },
  budgets: { title: tKey('Budgets'), subtitle: tKey('Overall budget and the closest to their limit') },
  recent: { title: tKey('Recent transactions'), subtitle: tKey('Your last 5 transactions') },
};

/** The top card's options, shown right under it while Home is being customized. */
export function TopCardEditor({ settings }: { settings: Settings }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  return (
    <Animated.View entering={FadeInDown.duration(250)} style={[styles.frame, styles.panel, { borderColor: colors.primary, backgroundColor: colors.card }]}>
      <Text variant="label" tone="secondary">
        {t('Top card shows')}
      </Text>
      <SegmentedControl
        options={[
          { value: 'expenses', label: t('Month’s spending') },
          { value: 'balance', label: t('Total balance') },
        ]}
        value={settings.homeView}
        onChange={(homeView) => updateSettings(db, { homeView })}
      />
      <View style={styles.panelSwitch}>
        <SwitchRow
          title={t('Income and spending stats')}
          subtitle={
            settings.homeView === 'balance'
              ? t('This month’s income and expenses under the balance')
              : t('This month’s income and your total balance under the spending')
          }
          value={settings.showBalanceStats}
          onValueChange={(showBalanceStats) => updateSettings(db, { showBalanceStats })}
        />
      </View>
    </Animated.View>
  );
}

/**
 * Home's sections as they look, each in a frame with a ≡ handle to drag it and a switch to hide it.
 * Mount it when customizing starts: it reads the saved order once and then keeps its own.
 */
export function HomeSectionsEditor({ settings, sections }: { settings: Settings; sections: Record<HomeSection, ReactNode> }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const [order, setOrder] = useState(() => homeOrder(settings));

  function setVisible(section: HomeSection, visible: boolean) {
    track('home_section_toggled', { section, visible });
    if (section === 'accounts') {
      void updateSettings(db, { showAccountsOnHome: visible });
      return;
    }
    const hidden = settings.homeHidden.filter((s) => s !== section);
    void updateSettings(db, { homeHidden: visible ? hidden : [...hidden, section] });
  }

  function reorder(from: number, to: number) {
    const next = moveKey(order, from, to) as HomeSection[];
    setOrder(next);
    void updateSettings(db, { homeOrder: next });
  }

  return (
    <DraggableList
      flush
      items={order}
      keyOf={(s) => s}
      labelOf={(s) => t(SECTION_TEXT[s].title)}
      onReorder={reorder}
      renderItem={(section, _i, handle) => {
        const visible = homeSectionVisible(settings, section);
        const content = sections[section];
        return (
          <View style={[styles.frame, styles.sectionFrame, { borderColor: visible ? colors.primary : colors.border }]}>
            <View style={styles.bar}>
              {handle}
              <Text variant="label" tone={visible ? 'primary' : 'secondary'} style={styles.flex} numberOfLines={1}>
                {t(SECTION_TEXT[section].title)}
              </Text>
              <Switch
                accessibilityLabel={t('Show {section} on Home', { section: t(SECTION_TEXT[section].title) })}
                value={visible}
                onValueChange={(value) => setVisible(section, value)}
                trackColor={{ false: colors.border, true: `${colors.primary}88` }}
                thumbColor={visible ? colors.primary : colors.card}
              />
            </View>
            {!visible ? (
              <Text variant="caption" tone="muted" style={styles.note}>
                {t('Hidden from Home')}
              </Text>
            ) : content ? (
              // Shown as it looks on Home, but taps go to the frame's controls, not into the section.
              <View pointerEvents="none" style={styles.preview}>
                {content}
              </View>
            ) : (
              <Text variant="caption" tone="muted" style={styles.note}>
                {t('{what}. Nothing to show yet, so Home skips it for now.', { what: t(SECTION_TEXT[section].subtitle) })}
              </Text>
            )}
            {section === 'shortcuts' && visible ? (
              <View style={[styles.subRow, { borderTopColor: colors.border }]}>
                <SwitchRow
                  title={t('Split money card')}
                  subtitle={t('Who owes whom, next to Planned')}
                  value={settings.showSplitOnHome}
                  onValueChange={(showSplitOnHome) => updateSettings(db, { showSplitOnHome })}
                />
              </View>
            ) : null}
          </View>
        );
      }}
    />
  );
}

/** Floats over the tab bar while Home is being customized, in place of the + button. */
export function HomeEditBar() {
  const colors = useTheme();
  const t = useT();
  const { width } = useWindowDimensions();
  const side = Math.max(0, (width - MaxContentWidth) / 2) + Spacing.lg;
  return (
    <Animated.View
      entering={FadeInDown.duration(250)}
      exiting={FadeOutDown.duration(200)}
      style={[styles.editBar, { left: side, right: side, backgroundColor: colors.primary }]}>
      <View style={styles.flex}>
        <Text variant="bodyStrong" tone="onPrimary">
          {t('Customizing Home')}
        </Text>
        <Text variant="caption" tone="onPrimary" style={styles.dim}>
          {t('Hold ≡ to move a section. Changes save as you go.')}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={closeHomeCustomizer}
        hitSlop={8}
        style={({ pressed }) => [styles.done, { backgroundColor: colors.onPrimary }, pressed && styles.pressed]}>
        <Text variant="bodyStrong" style={{ color: colors.primary }}>
          {t('Done')}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  frame: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
  },
  panel: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  // SwitchRow brings its own padding; pull it out to the panel's edges.
  panelSwitch: {
    marginHorizontal: -Spacing.md,
    marginBottom: -Spacing.md,
  },
  sectionFrame: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  preview: {
    gap: Spacing.md,
  },
  note: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  subRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.sm,
    marginHorizontal: -Spacing.sm,
    marginBottom: -Spacing.sm,
  },
  editBar: {
    position: 'absolute',
    bottom: BottomTabInset + Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.md,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    boxShadow: '0 8px 24px rgba(108, 92, 231, 0.35)',
  },
  dim: {
    opacity: 0.85,
  },
  done: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.7,
  },
});
