import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { FormScreen } from '@/components/ui/form-screen';
import { Screen } from '@/components/ui/screen';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { getSmsMessage } from '@/db/sms';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { feedbackAvailable, sendFeedback } from '@/lib/feedback';
import { SmsReader } from '@/lib/sms/native';
import { SMS_PARSER_VERSION } from '@/lib/sms/parser';
import { redactNotification, redactSms } from '@/lib/sms/redact';
import { router } from '@/lib/router';

/** "Report a message we got wrong": a redacted copy, shown and editable before anything is sent. */
export default function SmsReportScreen() {
  const t = useT();
  const colors = useTheme();
  // `error`: opened from "Couldn't add this transaction", to send what failed along with the message.
  const { id, error } = useLocalSearchParams<{ id: string; error?: string }>();
  const message = useDbQuery(getSmsMessage, [], id);
  const [masked, setMasked] = useState<string | null>(null);
  const [full, setFull] = useState('');
  const [mode, setMode] = useState<'masked' | 'full'>('full');
  const [note, setNote] = useState(() => (error ? t('Adding this message failed.') : ''));
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!message) return;
    let active = true;
    // The text isn't kept for ignored or handled messages; read it from the inbox again.
    const load = message.body ? Promise.resolve(message.body) : message.smsId !== null && SmsReader ? SmsReader.readMessage(message.smsId) : Promise.resolve(null);
    load
      .catch(() => null)
      .then((body) => {
        if (!active) return;
        setMasked(body ? (message.source === 'notification' ? body.split('\n').map(redactNotification).join('\n') : redactSms(body)) : '');
        setFull(body ?? '');
      });
    return () => {
      active = false;
    };
  }, [message]);

  if (message === undefined || masked === null) return null;
  const text = mode === 'full' ? full : masked;
  const setText = mode === 'full' ? setFull : setMasked;

  if (!feedbackAvailable) {
    return (
      <Screen variant="stack">
        <EmptyState emoji="✉️" title={t("Reporting isn't set up")} message={t("This build doesn't include the keys needed to send reports.")} />
      </Screen>
    );
  }
  if (!message || full === '') {
    return (
      <Screen variant="stack">
        <EmptyState emoji="📭" title={t('Message not available')} message={t("The message is no longer on this phone, so it can't be reported.")} />
      </Screen>
    );
  }

  const outcome = message.parsed
    ? `Read as: ${message.parsed.kind}, ${(message.parsed.amountMinor / 100).toFixed(2)}, merchant ${message.parsed.merchant ?? '-'}, account ${message.parsed.accountHint ? 'yes' : 'no'}`
    : `Result: ${message.result}${message.reason ? ` (${message.reason})` : ''}`;
  const problem = !text.trim() ? t('The message is empty') : !note.trim() ? t('Say what went wrong') : null;

  async function send() {
    if (problem || sending) return;
    setSending(true);
    try {
      const report = [
        error ? 'SMS add failed report' : 'SMS format report',
        `Sender: ${message!.senderCode ?? 'unknown'}${message!.source === 'notification' ? ' (notification)' : ''}`,
        outcome,
        `Status: ${message!.status}${message!.transactionId ? ' (has transaction)' : ''}`,
        ...(error ? [`Error: ${error}`] : []),
        `Parser version: ${SMS_PARSER_VERSION}`,
        `Text: ${mode === 'full' ? 'FULL, delete once fixed' : 'masked'}`,
        `What went wrong: ${note.trim()}`,
        '',
        text.trim(),
      ].join('\n');
      await sendFeedback('bug', report, '');
      showDialog(t('Thank you!'), t('The report was sent. Fixes come with app updates.'));
      router.back();
    } catch (error) {
      setSending(false);
      showDialog(t('Could not send'), error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <FormScreen
      footer={<Button label={problem ?? (sending ? t('Sending…') : t('Send report'))} icon={problem ? undefined : 'flag'} disabled={!!problem || sending} onPress={send} />}>
      <TextField
        label={mode === 'full' ? t('Message (full)') : t('Message (redacted)')}
        value={text}
        onChangeText={setText}
        multiline
        style={{ minHeight: 140, textAlignVertical: 'top' }}
        maxLength={1000}
      />
      <TextField
        label={t('What went wrong?')}
        value={note}
        onChangeText={setNote}
        placeholder={t("e.g. It was a refund, not a payment · wrong amount · it's not a transaction")}
        multiline
        style={{ minHeight: 80, textAlignVertical: 'top' }}
        maxLength={500}
      />
      <Card flush>
        <SwitchRow
          leading={<Icon name="eyeOff" color={colors.primary} />}
          title={t('Hide personal details')}
          subtitle={t('Send a masked copy instead of the full message')}
          value={mode === 'masked'}
          onValueChange={(masked) => setMode(masked ? 'masked' : 'full')}
        />
      </Card>
      <Text variant="caption" tone="secondary">
        {mode === 'full'
          ? t(
              'The full message makes it much easier to fix how your bank’s messages are read. It goes only to the developer, is used only to improve SpendTrak, and is deleted as soon as the fix is made. It is never shared or used for anything else. Only this text, the sender code ({sender}) and your note are sent.',
              { sender: message.senderCode ?? t('unknown') }
            )
          : t(
              'Amounts, account numbers, references, dates, UPI IDs and payee names are replaced with placeholders like {amount}. Check the message above and remove anything else personal before sending. Only this text, the sender code ({sender}) and your note are sent.',
              { sender: message.senderCode ?? t('unknown') }
            )}
      </Text>
    </FormScreen>
  );
}
