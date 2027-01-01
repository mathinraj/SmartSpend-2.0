
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { listSmsLog, type SmsMessage } from '@/db/sms';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { t, tKey, useT } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { formatCurrency, formatShortDate } from '@/lib/format';
import { SmsReader } from '@/lib/sms/native';
import { smsSourceLabel } from '@/lib/sms/review';
import { router } from '@/lib/router';

const REASONS: Record<string, string> = {
  promotion: tKey('promotion'),
  'not-financial': tKey('not from a bank'),
  otp: 'OTP',
  scam: tKey('looks like a scam'),
  request: tKey('payment request'),
  failed: tKey('failed payment'),
  'future-debit': tKey('upcoming debit'),
  'mandate-setup': tKey('AutoPay set up'),
  blocked: tKey('amount blocked'),
  statement: tKey('statement or bill'),
  offer: tKey('offer'),
  balance: tKey('balance only'),
  'not-transaction': tKey('not a transaction'),
  'ignored-sender': tKey('sender ignored'),
};

const KIND_LABEL: Record<string, string> = {
  expense: tKey('Expense'),
  income: tKey('Income'),
  'card-payment': tKey('Card bill payment'),
  atm: tKey('ATM withdrawal'),
};

function statusText(m: SmsMessage): string {
  switch (m.status) {
    case 'added':
      return t('Added');
    case 'auto_added':
      return t('Added automatically');
    case 'pending':
      return m.result === 'unparsed' ? t("Couldn't read · waiting") : t('Waiting for review');
    case 'dismissed':
      return t('Dismissed');
    case 'duplicate':
      return t('Same as another message');
    case 'ignored':
      return t('Ignored: {reason}', { reason: REASONS[m.reason ?? ''] ? t(REASONS[m.reason ?? '']) : (m.reason ?? t('not a transaction')) });
  }
}

/** Every bank message SpendTrak read, and what it did with it. */
export default function SmsMessagesScreen() {
  const t = useT();
  const settings = useSettings();
  const log = useDbQuery(listSmsLog, ['sms_messages']);
  if (!settings || !log) return null;

  if (log.length === 0) {
    return (
      <Screen variant="stack">
        <EmptyState emoji="📭" title={t('No messages yet')} message={t('Bank messages SpendTrak reads will be listed here, with what it did with each one.')} />
      </Screen>
    );
  }

  async function open(m: SmsMessage) {
    // SpendTrak keeps the text only while an item waits; otherwise it's read from the inbox again.
    let body = m.body;
    if (!body && m.smsId !== null && SmsReader) body = await SmsReader.readMessage(m.smsId).catch(() => null);
    const parts = [
      body ?? (m.source === 'notification' ? t('SpendTrak no longer keeps the text of this notification.') : t('This message is no longer in your inbox.')),
      `${statusText(m)}${m.parsed ? ` · ${formatCurrency(m.parsed.amountMinor / 100, settings!.currency)} · ${m.parsed.merchant ?? (KIND_LABEL[m.parsed.kind] ? t(KIND_LABEL[m.parsed.kind]) : m.parsed.kind)}` : ''}`,
    ];
    showDialog(`${smsSourceLabel(m, t)} · ${formatShortDate(dateKey(m.receivedAt))}`, parts.join('\n\n'), [
      { text: t('Close'), style: 'cancel' },
      ...(body ? [{ text: t('Report a problem'), onPress: () => router.push({ pathname: '/sms/report', params: { id: m.id } }) }] : []),
    ]);
  }

  return (
    <Screen variant="stack">
      <Text variant="caption" tone="secondary">
        {t('The last {count} bank messages. Tap one if SpendTrak got it wrong.', { count: log.length })}
      </Text>
      <Card flush>
        {log.map((m, i) => (
          <ListRow
            key={m.id}
            divider={i > 0}
            title={m.parsed ? `${formatCurrency(m.parsed.amountMinor / 100, settings.currency)} · ${m.parsed.merchant ?? m.parsed.institution ?? m.senderCode}` : (m.senderCode ?? m.sender)}
            subtitle={`${statusText(m)} · ${smsSourceLabel(m, t)} · ${formatShortDate(dateKey(m.receivedAt))}`}
            onPress={() => void open(m)}
          />
        ))}
      </Card>
    </Screen>
  );
}

function dateKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}