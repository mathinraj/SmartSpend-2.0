import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useEffectEvent, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { BetaBadge } from '@/components/sms/beta-badge';
import { TrakySays, TrakyStep, YouSay } from '@/components/sms/traky';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon, type IconName } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { clearSmsData, countPendingSms, deleteAccountHint, listAccountHints } from '@/db/sms';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { tKey, useT } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { ensureNotificationPermission } from '@/lib/notifications';
import { autoAddReady } from '@/lib/sms/ingest';
import { SmsReader } from '@/lib/sms/native';
import { CAPTURE_APPS, type NotificationAppKind } from '@/lib/sms/notification-parser';
import { NotificationReader } from '@/lib/sms/notification-reader';
import { autoCaptureOn, disableSmsImport, enableSmsImport, hasSmsPermission, requestSmsPermission, scanSmsInbox, smsImportAvailable } from '@/lib/sms/scan';
import { router } from '@/lib/router';

type HistoryDays = '7' | '30' | '90';

const HISTORY_OPTIONS: { value: HistoryDays; label: string }[] = [
  { value: '7', label: tKey('7 days') },
  { value: '30', label: tKey('30 days') },
  { value: '90', label: tKey('90 days') },
];

const APP_GROUPS: [NotificationAppKind, string][] = [
  ['upi', tKey('UPI and wallet apps')],
  ['bank', tKey('Bank apps')],
  ['card', tKey('Credit card apps')],
];

/** The supported payment and bank apps installed on this phone. */
function installedApps(): Set<string> {
  return new Set(NotificationReader?.installedApps(CAPTURE_APPS.map((a) => a.pkg)) ?? []);
}

const PROMISES: [IconName, string][] = [
  ['sms', tKey('Reads only messages from banks and other business senders, and notifications from the payment apps you choose. Messages from people are never read.')],
  ['verified', tKey('Everything is read on this phone. Messages are never uploaded or shared, unless you choose to report one (with personal details removed).')],
  ['check', tKey('Nothing is added without you: each transaction waits for your OK (unless you turn on automatic adding).')],
  ['delete', tKey('Message text is deleted once you act on it. Turn this off and clear the data any time.')],
];

export interface TrakySettingsProps {
  /** Inside the Traky tab, under its greeting: only the setup chat, with no screen around it. */
  embedded?: boolean;
  /** The setup chat's Continue. */
  onContinue?: () => void;
}

/** Traky's settings (`/sms/settings`), and its setup chat while nothing is on yet or when `embedded`. */
export function TrakySettings({ embedded = false, onContinue }: TrakySettingsProps) {
  const t = useT();
  const db = useSQLiteContext();
  const colors = useTheme();
  const settings = useSettings();
  const pending = useDbQuery(countPendingSms, ['sms_messages']);
  const hints = useDbQuery(listAccountHints, ['sms_account_hints', 'accounts']);
  const [days, setDays] = useState<HistoryDays>('30');
  const [guide, setGuide] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [permission, setPermission] = useState(hasSmsPermission);
  const [notificationAccess, setNotificationAccess] = useState(() => NotificationReader?.hasAccess() ?? false);
  const [installed, setInstalled] = useState(installedApps);
  const [busy, setBusy] = useState(false);
  // The chat-style setup stays until the user taps Continue, even after turning something on.
  const [inSetup, setInSetup] = useState<boolean | null>(null);
  if (settings && inSetup === null) setInSetup(embedded || !autoCaptureOn(settings));

  async function finishEnable() {
    setGuide(false);
    setDeclined(false);
    setPermission(true);
    await enableSmsImport(db, Number(days));
    if (settings?.smsNotify) await ensureNotificationPermission();
    await scanSmsInbox(db);
    if (!inSetup) router.replace('/sms');
  }

  // Back from App info: carry on by itself if the user allowed SMS access there.
  const onReturn = useEffectEvent(() => {
    const granted = hasSmsPermission();
    setPermission(granted);
    setNotificationAccess(NotificationReader?.hasAccess() ?? false);
    setInstalled(installedApps());
    if (granted && guide) void finishEnable();
  });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') onReturn();
    });
    return () => subscription.remove();
  }, []);

  if (!settings) return null;

  if (!smsImportAvailable) {
    return (
      <Screen variant="stack">
        <EmptyState emoji="✉️" title={t('Not available here')} message={t("SMS import needs the SpendTrak Android app (iPhones don't let apps read messages).")} />
      </Screen>
    );
  }

  async function turnOn() {
    if (busy) return;
    setBusy(true);
    try {
      const outcome = hasSmsPermission() ? 'granted' : await requestSmsPermission();
      if (outcome === 'granted') await finishEnable();
      // "Don't allow" in the prompt: the user can simply ask again. Only a blocked prompt needs App info.
      else if (outcome === 'denied') setDeclined(true);
      else setGuide(true);
    } finally {
      setBusy(false);
    }
  }

  function confirmTurnOff() {
    showDialog(t('Turn off SMS import?'), t('SpendTrak stops reading bank messages. Items waiting for review stay until you clear the data.'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Turn off'), style: 'destructive', onPress: () => void disableSmsImport(db) },
    ]);
  }

  function confirmClear() {
    showDialog(
      t('Clear SMS import data?'),
      t('Deletes the waiting items, the list of messages SpendTrak looked at, and the accounts and categories it learned. Transactions you added stay.'),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Clear'),
          style: 'destructive',
          onPress: async () => {
            await clearSmsData(db);
            NotificationReader?.clearQueue();
          },
        },
      ]
    );
  }

  async function setNotify(value: boolean) {
    await updateSettings(db, { smsNotify: value });
    if (value) await ensureNotificationPermission();
  }

  async function setCapture(on: boolean) {
    // First time on: every app SpendTrak can read; apps that aren't installed post nothing.
    const apps = on && settings!.notifyApps.length === 0 ? { notifyApps: CAPTURE_APPS.map((a) => a.pkg) } : {};
    await updateSettings(db, { notifyCaptureEnabled: on, ...apps });
    if (on && !NotificationReader?.hasAccess()) askNotificationAccess();
  }

  function askNotificationAccess() {
    showDialog(
      t('Allow notification access'),
      // Play's prominent-disclosure rule: say what is read and why right before the system screen.
      `${t('SpendTrak reads notifications only from the payment, bank and card apps you choose, to find payments and offer them as transactions. They stay on this phone for up to 7 days and are never uploaded.')}\n\n${t('Turn on SpendTrak in the list that opens. If its switch is greyed out, open App info, tap ⋮ and choose “Allow restricted settings” first.')}`,
      [
        { text: t('Not now'), style: 'cancel' },
        { text: t('Open settings'), onPress: () => NotificationReader?.openAccessSettings() },
      ],
      { icon: 'bell' }
    );
  }

  const restrictedGuide = (
    <Card style={styles.guide}>
      <View style={styles.row}>
        <Icon name="lock" color={colors.warning} />
        <Text variant="bodyStrong" style={styles.flex}>
          {t('Allow SMS access in App info')}
        </Text>
      </View>
      <Text variant="caption" tone="secondary">
        {t("Android didn't let SpendTrak ask. On Android 15 and later, apps installed outside the Play Store need one extra step first.")}
      </Text>
      {[
        t('Tap Open App info below.'),
        t('Tap ⋮ (top right), then Allow restricted settings, and confirm.'),
        t('Tap Permissions → SMS → Allow.'),
        t('Come back here. SpendTrak carries on by itself.'),
      ].map((step, i) => (
        <View key={step} style={styles.row}>
          <View style={[styles.step, { backgroundColor: `${colors.primary}1F` }]}>
            <Text variant="caption" tone="primary">
              {i + 1}
            </Text>
          </View>
          <Text variant="body" style={styles.flex}>
            {step}
          </Text>
        </View>
      ))}
      <Text variant="caption" tone="secondary">
        {t('If you tapped Deny earlier, step 3 is enough. The menus differ slightly between phone makers.')}
      </Text>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button label={t('Open App info')} icon="openInNew" onPress={() => SmsReader?.openSettings('app')} />
        </View>
        <Button label={t('Try again')} variant="secondary" onPress={turnOn} />
      </View>
    </Card>
  );

  const on = autoCaptureOn(settings);
  const shownApps = CAPTURE_APPS.filter((a) => installed.has(a.pkg));
  const toggleApp = (pkg: string, value: boolean) =>
    void updateSettings(db, { notifyApps: value ? [...settings.notifyApps, pkg] : settings.notifyApps.filter((p) => p !== pkg) });

  const smsFeature = settings.smsImportEnabled ? (
    <>
      {!permission ? (
        <>
          <Card style={[styles.warning, { borderColor: colors.warning }]}>
            <Text variant="bodyStrong">{t('SMS access is off')}</Text>
            <Text variant="caption" tone="secondary">
              {t("SpendTrak can't read new bank messages until you allow SMS access again.")}
            </Text>
          </Card>
          {restrictedGuide}
        </>
      ) : null}
      <Card flush>
        <SwitchRow title={t('SMS import')} subtitle={t('Read bank messages and offer them as transactions')} value onValueChange={confirmTurnOff} leading={<Icon name="sms" color={colors.primary} />} />
        <SwitchRow divider title={t('Notify me when a bank SMS arrives')} value={settings.smsNotify} onValueChange={setNotify} leading={<Icon name="bell" color={colors.primary} />} />
      </Card>
    </>
  ) : (
    <>
      <Card style={styles.guide}>
        <FeatureTitle icon="sms" title={t('Bank SMS')} />
        <Text variant="body" tone="secondary">
          {t('When your bank texts you about a payment, SpendTrak reads the amount, account and merchant and offers it as a transaction.')}
        </Text>
        <Text variant="caption" tone="secondary">
          {t('Start with messages from the last')}
        </Text>
        <SegmentedControl options={HISTORY_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))} value={days} onChange={setDays} />
        {declined && !guide ? (
          <>
            <Text variant="bodyStrong">{t('SMS access not allowed')}</Text>
            <Text variant="caption" tone="secondary">
              {t("That's fine. SpendTrak works without it, and you can still add transactions yourself. Tap the button below whenever you want to try again.")}
            </Text>
          </>
        ) : null}
        {guide ? null : <Button label={busy ? t('Setting up…') : t('Turn on SMS import')} icon="sms" disabled={busy} onPress={turnOn} />}
        <Text variant="caption" tone="secondary">
          {t(
            'Android\'s prompt says "send and view SMS messages", its name for all SMS access. SpendTrak never sends a message. It\'s a beta: some banks\' messages may be read wrongly, and you can report those from the review list.'
          )}
        </Text>
      </Card>
      {guide ? restrictedGuide : null}
    </>
  );

  const keptNote = (
    <Text variant="caption" tone="secondary">
      {t('Only notifications from the apps chosen here are kept, on this phone, for up to 7 days. Other notifications are never read.')}
    </Text>
  );
  const notificationFeature = !NotificationReader ? null : settings.notifyCaptureEnabled ? (
    <>
      <Card flush>
        <SwitchRow
          title={t('Read payment app notifications')}
          subtitle={t('UPI, bank and credit card apps. Catches small UPI payments that banks no longer send SMS for.')}
          value
          onValueChange={(value) => void setCapture(value)}
          leading={<Icon name="bell" color={colors.primary} />}
        />
        {!notificationAccess ? (
          <ListRow
            divider
            leading={<Icon name="warning" color={colors.warning} />}
            title={t('Allow notification access')}
            subtitle={t('Nothing is read until SpendTrak is allowed.')}
            onPress={askNotificationAccess}
          />
        ) : null}
      </Card>
      {shownApps.length === 0 ? (
        <Text variant="caption" tone="secondary">
          {t('None of the {count} apps SpendTrak reads are installed on this phone. Ones you install later are read too.', { count: CAPTURE_APPS.length })}
        </Text>
      ) : null}
      {APP_GROUPS.map(([kind, label]) => {
        const apps = shownApps.filter((a) => a.kind === kind);
        if (apps.length === 0) return null;
        return (
          <View key={kind} style={styles.group}>
            <Text variant="caption" tone="secondary">
              {t(label)}
            </Text>
            <Card flush>
              {apps.map((a, i) => (
                <SwitchRow key={a.pkg} divider={i > 0} title={a.label} value={settings.notifyApps.includes(a.pkg)} onValueChange={(value) => toggleApp(a.pkg, value)} />
              ))}
            </Card>
          </View>
        );
      })}
      {keptNote}
    </>
  ) : (
    <Card style={styles.guide}>
      <FeatureTitle icon="bell" title={t('Payment app notifications')} />
      <Text variant="body" tone="secondary">
        {t('When Google Pay, PhonePe, your bank’s app or your card’s app tells you about a payment, SpendTrak reads it too. This catches the small UPI payments banks no longer send SMS for.')}
      </Text>
      <Button label={t('Turn on notification access')} icon="bell" onPress={() => void setCapture(true)} />
      {keptNote}
    </Card>
  );

  // In the setup chat a feature that's on just shows a tick, so both can be turned on without leaving the page.
  const smsSetup = settings.smsImportEnabled ? (
    <Card style={styles.guide}>
      <FeatureTitle icon="sms" title={t('Bank SMS')} done />
      <Text variant="caption" tone="secondary">
        {t('On. New bank messages will show up in Traky.')}
      </Text>
    </Card>
  ) : (
    smsFeature
  );
  const notificationSetup = !NotificationReader ? null : !settings.notifyCaptureEnabled ? (
    notificationFeature
  ) : notificationAccess ? (
    <Card style={styles.guide}>
      <FeatureTitle icon="bell" title={t('Payment app notifications')} done />
      <Text variant="caption" tone="secondary">
        {t('On. Notifications from your payment, bank and card apps will show up in Traky.')}
      </Text>
    </Card>
  ) : (
    <Card style={styles.guide}>
      <FeatureTitle icon="bell" title={t('Payment app notifications')} />
      <Text variant="body" tone="secondary">
        {t('One more step: Android needs you to allow notification access for SpendTrak.')}
      </Text>
      <Button label={t('Allow notification access')} icon="bell" onPress={askNotificationAccess} />
    </Card>
  );

  const body = (
    <>
      {!inSetup ? (
        <>
          <SectionHeader title={t('What Traky reads')} />
          {smsFeature}
          {notificationFeature}
        </>
      ) : (
        <>
          {embedded ? (
            <>
              <YouSay>{t('Set me up')}</YouSay>
              <TrakySays step={1}>{t('Great! I can read two things on this phone. Turn on one or both.')}</TrakySays>
            </>
          ) : (
            <>
              <TrakySays step={0}>{t('Hi, I’m Traky 👋')}</TrakySays>
              <TrakySays step={1} avatar={false}>
                {t('I add your payments to SpendTrak for you, so you don’t have to type them in. I can read two things on this phone. Turn on one or both.')}
              </TrakySays>
            </>
          )}
          <TrakyStep step={2}>{smsSetup}</TrakyStep>
          <TrakyStep step={3}>{notificationSetup}</TrakyStep>
          {on ? (
            <>
              <TrakySays>{settings.smsImportEnabled && settings.notifyCaptureEnabled ? t('All set! Tap Continue to see your settings.') : t('Turn on the other one too, or continue with just this.')}</TrakySays>
              <TrakyStep step={0}>
                <Button
                  label={t('Continue')}
                  icon="check"
                  onPress={() => {
                    setInSetup(false);
                    onContinue?.();
                  }}
                />
              </TrakyStep>
            </>
          ) : null}
          <TrakySays step={4}>{t('My promises to you:')}</TrakySays>
          <TrakyStep step={5}>
            <Card style={styles.promises}>
              {PROMISES.map(([icon, text]) => (
                <View key={text} style={styles.row}>
                  <Icon name={icon} size={20} color={colors.primary} />
                  <Text variant="body" style={styles.flex}>
                    {t(text)}
                  </Text>
                </View>
              ))}
            </Card>
          </TrakyStep>
        </>
      )}

      {on && !inSetup ? (
        <>
          <SectionHeader title={t('For both')} />
          <Card flush>
            <SwitchRow
              title={t('Add confident ones automatically')}
              subtitle={t('When the account and category are known. They stay in the list for a day, with Undo.')}
              value={settings.smsAutoAdd}
              onValueChange={async (value) => {
                await updateSettings(db, { smsAutoAdd: value });
                if (value) await autoAddReady(db);
              }}
              leading={<Icon name="sparkles" color={colors.primary} />}
            />
          </Card>

          <Card flush>
            <ListRow
              leading={<Icon name="receipt" color={colors.primary} />}
              title={t('Review bank transactions')}
              subtitle={pending ? t('{count} waiting', { count: pending }) : t('Nothing waiting')}
              onPress={() => router.push('/sms')}
            />
            <ListRow
              divider
              leading={<Icon name="history" color={colors.primary} />}
              title={t('Messages SpendTrak looked at')}
              subtitle={t('What was added, ignored, and why')}
              onPress={() => router.push('/sms/messages')}
            />
            <ListRow
              divider
              leading={<Icon name="battery" color={colors.primary} />}
              title={t('Make alerts reliable on this phone')}
              subtitle={t('Battery and autostart settings some phones need')}
              onPress={() => router.push('/sms/reliable')}
            />
            <ListRow
              divider
              leading={<Icon name="category" color={colors.primary} />}
              title={t('Auto-categorize')}
              subtitle={
                settings.smsAutoCategorize
                  ? settings.smsCategoryRules.length === 1
                    ? t('On · 1 rule of your own')
                    : t('On · {count} rules of your own', { count: settings.smsCategoryRules.length })
                  : t('Off')
              }
              onPress={() => router.push('/sms/rules')}
            />
          </Card>

          {hints && hints.length > 0 ? (
            <>
              <SectionHeader title={t('Accounts SpendTrak learned')} />
              <Card flush>
                {hints.map((h, i) => (
                  <ListRow
                    key={`${h.institution}-${h.digits}`}
                    divider={i > 0}
                    title={`${h.institution} ••${h.digits}`}
                    subtitle={`→ ${h.accountName ?? t('Deleted account')}`}
                    showChevron={false}
                    onPress={() =>
                      showDialog(t('Forget this account?'), t('Messages about {account} will ask for the account again.', { account: `${h.institution} ••${h.digits}` }), [
                        { text: t('Cancel'), style: 'cancel' },
                        { text: t('Forget'), style: 'destructive', onPress: () => void deleteAccountHint(db, h.institution, h.digits) },
                      ])
                    }
                  />
                ))}
              </Card>
            </>
          ) : null}

          {settings.smsIgnoredSenders.length > 0 ? (
            <>
              <SectionHeader title={t('Ignored senders')} />
              <Card flush>
                {settings.smsIgnoredSenders.map((code, i) => (
                  <ListRow
                    key={code}
                    divider={i > 0}
                    title={code}
                    subtitle={t('Tap to read its messages again')}
                    showChevron={false}
                    onPress={() => updateSettings(db, { smsIgnoredSenders: settings.smsIgnoredSenders.filter((c) => c !== code) })}
                  />
                ))}
              </Card>
            </>
          ) : null}

          <Card flush>
            <ListRow leading={<Icon name="delete" color={colors.danger} />} title={t('Clear SMS import data')} subtitle={t('Waiting items, the message list, and what was learned')} onPress={confirmClear} />
          </Card>

          <View style={styles.row}>
            <Text variant="caption" tone="secondary" style={styles.flex}>
              {t('Messages are read on this phone only. Nothing is uploaded.')}
            </Text>
            <BetaBadge />
          </View>
        </>
      ) : null}
    </>
  );
  return embedded ? <View style={styles.embedded}>{body}</View> : <Screen variant="stack">{body}</Screen>;
}

function FeatureTitle({ icon, title, done = false }: { icon: IconName; title: string; done?: boolean }) {
  const colors = useTheme();
  const tint = done ? colors.success : colors.primary;
  return (
    <View style={styles.row}>
      <View style={[styles.featureIcon, { backgroundColor: `${tint}1F` }]}>
        <Icon name={icon} size={20} color={tint} />
      </View>
      <Text variant="bodyStrong" style={styles.flex}>
        {title}
      </Text>
      {done ? (
        <View style={[styles.featureIcon, { backgroundColor: colors.success }]}>
          <Icon name="check" size={20} color={colors.onPrimary} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  embedded: {
    gap: Spacing.lg,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  promises: {
    gap: Spacing.md,
  },
  guide: {
    gap: Spacing.md,
  },
  step: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warning: {
    gap: Spacing.xs,
    borderWidth: 1,
  },
  group: {
    gap: Spacing.xs,
  },
});
