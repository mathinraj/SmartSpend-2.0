import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DraggableList, moveKey } from '@/components/ui/draggable-list';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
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

/**
 * Home's layout options in a half-height sheet over Home, so each change shows behind it straight away.
 * Render it only while open: it reads the saved order when it opens.
 */
export function HomeCustomizer({ settings }: { settings: Settings }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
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
    <Modal transparent visible animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={closeHomeCustomizer}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={closeHomeCustomizer} accessibilityLabel={t('Close')} />
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + Spacing.md }]}>
          <View style={[styles.grab, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <Text variant="heading" style={styles.flex}>
              {t('Customize home')}
            </Text>
            <Pressable accessibilityRole="button" onPress={closeHomeCustomizer} hitSlop={12}>
              <Text variant="bodyStrong" tone="primary">
                {t('Done')}
              </Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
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
            <View style={[styles.group, { borderColor: colors.border }]}>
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

            <Text variant="label" tone="secondary" style={styles.sectionsLabel}>
              {t('Sections · hold ≡ to reorder')}
            </Text>
            <View style={[styles.group, { borderColor: colors.border }]}>
              <DraggableList
                flush
                items={order}
                keyOf={(s) => s}
                labelOf={(s) => t(SECTION_TEXT[s].title)}
                onReorder={reorder}
                renderItem={(section, i, handle) => (
                  <View style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
                    <SwitchRow
                      leading={handle}
                      title={t(SECTION_TEXT[section].title)}
                      subtitle={t(SECTION_TEXT[section].subtitle)}
                      value={homeSectionVisible(settings, section)}
                      onValueChange={(visible) => setVisible(section, visible)}
                    />
                    {section === 'shortcuts' && homeSectionVisible(settings, 'shortcuts') ? (
                      <View style={styles.subRow}>
                        <SwitchRow
                          divider
                          title={t('Split money card')}
                          subtitle={t('Who owes whom, next to Planned')}
                          value={settings.showSplitOnHome}
                          onValueChange={(showSplitOnHome) => updateSettings(db, { showSplitOnHome })}
                        />
                      </View>
                    ) : null}
                  </View>
                )}
              />
            </View>
            <Text variant="caption" tone="secondary">
              {t('Changes are saved as you make them.')}
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 16, 60, 0.08)',
  },
  sheet: {
    maxHeight: '62%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderCurve: 'continuous',
    paddingTop: Spacing.sm,
    boxShadow: '0 -10px 32px rgba(0, 0, 0, 0.18)',
  },
  grab: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  // Lines the Split money switch up under its section's title, past the ≡ handle (36) and the row gap.
  subRow: {
    paddingLeft: 36 + Spacing.md,
  },
  sectionsLabel: {
    marginTop: Spacing.md,
  },
  group: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    marginTop: Spacing.xs,
  },
});
