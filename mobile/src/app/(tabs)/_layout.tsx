import { NativeTabs } from 'expo-router/native-tabs';

import { countPendingSms } from '@/db/sms';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { autoCaptureOn, smsImportAvailable } from '@/lib/sms/scan';
import { useT } from '@/i18n';
import { useAppShortcuts } from '@/lib/app-shortcuts';

export default function TabsLayout() {
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const smsPending = useDbQuery(countPendingSms, ['sms_messages']);
  // Fixed tabs wherever SMS import exists (Android): Traky stays put, on or off, and Accounts is the
  // wallet button on Home. The Traky tab offers to set it up while it's off.
  const smsTab = smsImportAvailable;
  const smsOn = smsTab && !!settings && autoCaptureOn(settings);
  useAppShortcuts();

  return (
    <NativeTabs
      backgroundColor={colors.card}
      labelVisibilityMode="labeled"
      indicatorColor={`${colors.primary}26`}
      iconColor={{ default: colors.textSecondary, selected: colors.primary }}
      labelStyle={{ default: { color: colors.textSecondary }, selected: { color: colors.primary } }}
      tintColor={colors.primary}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('Home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="bank" hidden={!smsTab}>
        <NativeTabs.Trigger.Label>{t('Traky')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'face.smiling', selected: 'face.smiling.inverse' }} md="smart_toy" />
        {smsOn && smsPending ? <NativeTabs.Trigger.Badge>{smsPending > 99 ? '99+' : String(smsPending)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="history">
        <NativeTabs.Trigger.Label>{t('History')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="clock.arrow.circlepath" md="history" />
      </NativeTabs.Trigger>
      {/* Only where there's no Traky tab; otherwise Accounts is the wallet button on Home. */}
      <NativeTabs.Trigger name="accounts" hidden={smsTab}>
        <NativeTabs.Trigger.Label>{t('Accounts')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'creditcard', selected: 'creditcard.fill' }}
          md="account_balance_wallet"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="analytics">
        <NativeTabs.Trigger.Label>{t('Analytics')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.pie', selected: 'chart.pie.fill' }} md="pie_chart" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
