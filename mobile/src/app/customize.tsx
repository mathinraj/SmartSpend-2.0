import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { requestPinWidget } from 'react-native-android-widget';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { Icon, type IconName } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { Input } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { t, tKey, useT } from '@/i18n';
import { track } from '@/lib/analytics';
import { MASKED_AMOUNT } from '@/lib/balance-privacy';
import { showDialog } from '@/lib/dialog';
import { openHomeCustomizer } from '@/lib/home-customizer';
import { pickDate } from '@/lib/pickers';
import { router } from '@/lib/router';
import {
  ADD_BUTTONS_WIDGET,
  BUDGETS_WIDGET,
  PAYMENTS_DUE_WIDGET,
  QUICK_ADD_WIDGET,
  THIS_MONTH_WIDGET,
} from '@/widgets/widgets';

const WIDGETS: { name: string; title: string; subtitle: string; icon: IconName }[] = [
  { name: THIS_MONTH_WIDGET, title: tKey('This month'), subtitle: tKey("What you've spent and your budget, with an Add button"), icon: 'chart' },
  { name: QUICK_ADD_WIDGET, title: tKey('Quick add'), subtitle: tKey('Add an expense in one tap'), icon: 'add' },
  { name: ADD_BUTTONS_WIDGET, title: tKey('Add buttons'), subtitle: tKey('Expense, income and transfer, one tap each'), icon: 'apps' },
  { name: PAYMENTS_DUE_WIDGET, title: tKey('Payments due'), subtitle: tKey('Your next bills, EMIs and subscriptions'), icon: 'repeat' },
  { name: BUDGETS_WIDGET, title: tKey('Budgets'), subtitle: tKey('How close each category is to its monthly budget'), icon: 'target' },
];

async function addWidget(name: string) {
  const asked = await requestPinWidget({ widgetName: name }).catch(() => false);
  track('widget_pin_requested', { widget: name, supported: asked });
  if (!asked) {
    showDialog(
      t('Add it from your home screen'),
      t('Touch and hold an empty spot on your home screen, tap Widgets, find SpendTrak, and drag the widget into place.')
    );
  }
}

export default function CustomizeScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const [newApp, setNewApp] = useState('');
  // `?section=payment-apps` (from the pencil next to "Paid with") opens scrolled to the payment apps.
  const { section } = useLocalSearchParams<{ section?: string }>();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrolled = useRef(false);
  if (!settings) return null;

  function addApp() {
    const name = newApp.trim();
    if (!name || !settings) return;
    if (!settings.paymentApps.some((a) => a.toLowerCase() === name.toLowerCase())) {
      updateSettings(db, { paymentApps: [...settings.paymentApps, name] });
    }
    setNewApp('');
  }

  return (
    <Screen variant="stack" scrollRef={scrollRef}>
      <View style={styles.section}>
        <SectionHeader title={t('Appearance')} />
        <Card flush>
          <ControlRow label={t('Theme')}>
            <SegmentedControl
              options={[
                { value: 'system', label: t('System') },
                { value: 'light', label: t('Light') },
                { value: 'dark', label: t('Dark') },
              ]}
              value={settings.theme}
              onChange={(theme) => updateSettings(db, { theme })}
            />
          </ControlRow>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('Home screen')} />
        <Card flush>
          <ListRow
            leading={
              <View style={[styles.widgetIcon, { backgroundColor: `${colors.primary}1F` }]}>
                <Icon name="edit" size={20} color={colors.primary} />
              </View>
            }
            title={t('Customize home')}
            subtitle={t('Top card, sections and their order, edited on Home so you see each change')}
            onPress={() => {
              openHomeCustomizer();
              router.navigate('/');
            }}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('Balances & privacy')} />
        <Card flush>
          <SwitchRow
            title={t('Hide balances')}
            subtitle={t('Show {masked} on Home and Accounts. Tap the eye to see them for a minute.', { masked: MASKED_AMOUNT })}
            value={settings.hideBalances}
            onValueChange={(hideBalances) => updateSettings(db, { hideBalances })}
          />
          <SwitchRow
            divider
            title={t('Leave credit cards out of the total')}
            subtitle={t('Card dues don’t reduce the total balance on Home')}
            value={settings.excludeCCFromBalance}
            onValueChange={(excludeCCFromBalance) => updateSettings(db, { excludeCCFromBalance })}
          />
          <SwitchRow
            divider
            title={t('Leave savings accounts out of the total')}
            subtitle={t('Only spending accounts count toward the total balance on Home')}
            value={settings.excludeSavingsFromBalance}
            onValueChange={(excludeSavingsFromBalance) => updateSettings(db, { excludeSavingsFromBalance })}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <Card flush>
          <ListRow
            leading={<Icon name="calendar" color={colors.primary} />}
            title={t('Month starts on')}
            subtitle={settings.monthStartDay === 1 ? t('1st (calendar month)') : t('Day {day} of each month, e.g. your payday', { day: settings.monthStartDay })}
            onPress={() => {
              const now = new Date();
              pickDate(new Date(now.getFullYear(), now.getMonth(), settings.monthStartDay), (date) => {
                const day = date.getDate();
                if (day > 28) showDialog(t('Pick a day up to the 28th'), t('Not every month has day {day}, so months can start on the 1st to the 28th.', { day }));
                else void updateSettings(db, { monthStartDay: day });
              });
            }}
          />
        </Card>
      </View>

      <View
        style={styles.section}
        onLayout={(e) => {
          if (section !== 'payment-apps' || scrolled.current) return;
          scrolled.current = true;
          scrollRef.current?.scrollTo({ y: e.nativeEvent.layout.y - Spacing.lg, animated: false });
        }}>
        <SectionHeader title={t('Adding transactions')} />
        <Card flush>
          <ControlRow label={t('Start as')} hint={t('The type selected when you tap + to add a transaction.')}>
            <SegmentedControl
              options={[
                { value: 'expense', label: t('Expense') },
                { value: 'income', label: t('Income') },
                { value: 'transfer', label: t('Transfer') },
              ]}
              value={settings.defaultTxnType}
              onChange={(defaultTxnType) => updateSettings(db, { defaultTxnType })}
            />
          </ControlRow>
          <SwitchRow
            divider
            title={t('Ask how I paid')}
            subtitle={t('Show payment app choices (GPay, Card Swipe, ...) when adding a transaction')}
            value={settings.trackPaymentApp}
            onValueChange={(trackPaymentApp) => updateSettings(db, { trackPaymentApp })}
          />
          {settings.trackPaymentApp ? (
            <ControlRow label={t('Payment apps')} hint={t('Tap an app to remove it from the list. Past transactions keep it.')} divider>
              <ChipGroup>
                {settings.paymentApps.map((app) => (
                  <Chip
                    key={app}
                    label={app}
                    removable
                    onPress={() => updateSettings(db, { paymentApps: settings.paymentApps.filter((a) => a !== app) })}
                  />
                ))}
              </ChipGroup>
              <View style={styles.row}>
                <Input
                  style={styles.flex}
                  value={newApp}
                  onChangeText={setNewApp}
                  onSubmitEditing={addApp}
                  returnKeyType="done"
                  placeholder={t('Add an app')}
                  maxLength={20}
                  accessibilityLabel={t('New payment app')}
                />
                <Button label={t('Add')} icon="add" disabled={!newApp.trim()} onPress={addApp} />
              </View>
            </ControlRow>
          ) : null}
        </Card>
      </View>

      {Platform.OS === 'android' ? (
        <View style={styles.section}>
          <SectionHeader title={t('Home screen widgets')} />
          <Card flush>
            {WIDGETS.map((w, i) => (
              <ListRow
                key={w.name}
                divider={i > 0}
                leading={
                  <View style={[styles.widgetIcon, { backgroundColor: `${colors.primary}1F` }]}>
                    <Icon name={w.icon} size={20} color={colors.primary} />
                  </View>
                }
                title={t(w.title)}
                subtitle={t(w.subtitle)}
                trailing={<Text variant="bodyStrong" tone="primary">{t('Add')}</Text>}
                onPress={() => addWidget(w.name)}
              />
            ))}
          </Card>
          <Text variant="caption" tone="secondary">
            {t(
              'You can also touch and hold your home screen, tap Widgets and find SpendTrak. Amounts are hidden on widgets while app lock or Hide balances is on.'
            )}
          </Text>
        </View>
      ) : null}
    </Screen>
  );
}

/** A labelled control (segmented buttons, chips) inside a flush card, lined up with the switch rows. */
function ControlRow({ label, hint, divider, children }: { label: string; hint?: string; divider?: boolean; children: ReactNode }) {
  const colors = useTheme();
  return (
    <View style={[styles.control, divider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
      <Text variant="bodyStrong">{label}</Text>
      {children}
      {hint ? (
        <Text variant="caption" tone="secondary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.lg,
  },
  control: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  widgetIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
