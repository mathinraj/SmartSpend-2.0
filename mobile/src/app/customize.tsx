import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { requestPinWidget } from 'react-native-android-widget';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { Field, Input } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import { MASKED_AMOUNT } from '@/lib/balance-privacy';
import { showDialog } from '@/lib/dialog';
import { QUICK_ADD_WIDGET, THIS_MONTH_WIDGET } from '@/widgets/widgets';

async function addWidget(name: string) {
  const asked = await requestPinWidget({ widgetName: name }).catch(() => false);
  track('widget_pin_requested', { widget: name, supported: asked });
  if (!asked) {
    showDialog(
      'Add it from your home screen',
      'Touch and hold an empty spot on your home screen, tap Widgets, find SpendTrak, and drag the widget into place.'
    );
  }
}

export default function CustomizeScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const settings = useSettings();
  const [newApp, setNewApp] = useState('');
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
    <Screen variant="stack">
      <View style={styles.section}>
        <SectionHeader title="Theme" />
        <SegmentedControl
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          value={settings.theme}
          onChange={(theme) => updateSettings(db, { theme })}
        />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Home screen" />
        <Field label="Top card shows">
          <SegmentedControl
            options={[
              { value: 'balance', label: 'Total balance' },
              { value: 'expenses', label: 'Month’s spending' },
            ]}
            value={settings.homeView}
            onChange={(homeView) => updateSettings(db, { homeView })}
          />
        </Field>
        <Card flush>
          <SwitchRow
            title="Income and spending stats"
            subtitle={
              settings.homeView === 'balance'
                ? 'This month’s income and expenses under the balance'
                : 'This month’s income and your total balance under the spending'
            }
            value={settings.showBalanceStats}
            onValueChange={(showBalanceStats) => updateSettings(db, { showBalanceStats })}
          />
          <SwitchRow
            divider
            title="Accounts"
            subtitle="A row of your accounts and their balances"
            value={settings.showAccountsOnHome}
            onValueChange={(showAccountsOnHome) => updateSettings(db, { showAccountsOnHome })}
          />
          <SwitchRow
            divider
            title="Split money card"
            subtitle="Who owes whom, next to Planned"
            value={settings.showSplitOnHome}
            onValueChange={(showSplitOnHome) => updateSettings(db, { showSplitOnHome })}
          />
        </Card>
      </View>

      {Platform.OS === 'android' ? (
        <View style={styles.section}>
          <SectionHeader title="Phone home screen widgets" />
          <Card flush>
            <ListRow
              title="This month"
              subtitle="What you've spent and your budget, with an Add button"
              trailing={<Icon name="add" color={colors.primary} />}
              onPress={() => addWidget(THIS_MONTH_WIDGET)}
            />
            <ListRow
              divider
              title="Quick add"
              subtitle="Add an expense in one tap"
              trailing={<Icon name="add" color={colors.primary} />}
              onPress={() => addWidget(QUICK_ADD_WIDGET)}
            />
          </Card>
          <Text variant="caption" tone="secondary">
            Amounts are hidden on the widget while app lock or Hide balances is on.
          </Text>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title="Balances" />
        <Card flush>
          <SwitchRow
            title="Hide balances"
            subtitle={`Show ${MASKED_AMOUNT} on Home and Accounts. Tap the eye to see them for a minute.`}
            value={settings.hideBalances}
            onValueChange={(hideBalances) => updateSettings(db, { hideBalances })}
          />
          <SwitchRow
            divider
            title="Leave credit cards out of the total"
            subtitle="Card dues don’t reduce the total balance on Home"
            value={settings.excludeCCFromBalance}
            onValueChange={(excludeCCFromBalance) => updateSettings(db, { excludeCCFromBalance })}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="New transactions" />
        <Field label="Start as" hint="The type selected when you tap + to add a transaction.">
          <SegmentedControl
            options={[
              { value: 'expense', label: 'Expense' },
              { value: 'income', label: 'Income' },
              { value: 'transfer', label: 'Transfer' },
            ]}
            value={settings.defaultTxnType}
            onChange={(defaultTxnType) => updateSettings(db, { defaultTxnType })}
          />
        </Field>
        <Card flush>
          <SwitchRow
            title="Ask how I paid"
            subtitle="Show payment app choices (GPay, Card Swipe, ...) when adding a transaction"
            value={settings.trackPaymentApp}
            onValueChange={(trackPaymentApp) => updateSettings(db, { trackPaymentApp })}
          />
        </Card>
        {settings.trackPaymentApp ? (
          <Field label="Payment apps" hint="Tap an app to remove it from the list. Past transactions keep it.">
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
                placeholder="Add an app"
                maxLength={20}
                accessibilityLabel="New payment app"
              />
              <Button label="Add" icon="add" disabled={!newApp.trim()} onPress={addApp} />
            </View>
          </Field>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
