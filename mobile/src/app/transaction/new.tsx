import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { TransactionForm } from '@/components/transaction-form';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useT } from '@/i18n';
import { finishSmsDraft, smsDraft } from '@/lib/sms/review';
import type { TransactionType } from '@/types/models';

const TYPES: TransactionType[] = ['expense', 'income', 'transfer'];

export default function NewTransactionScreen() {
  const { type, sms } = useLocalSearchParams<{ type?: string; sms?: string }>();
  const settings = useSettings();
  if (!settings) return null;
  if (sms) return <SmsTransactionForm smsId={sms} />;
  const defaultType = TYPES.find((t) => t === type) ?? settings.defaultTxnType;
  return <TransactionForm defaultType={defaultType} />;
}

/** "Edit" from the SMS review list: the full form, prefilled from the message. */
function SmsTransactionForm({ smsId }: { smsId: string }) {
  const t = useT();
  const db = useSQLiteContext();
  // Loaded once: the form keeps its own state, so it must not re-render with a new draft.
  const loaded = useDbQuery(smsDraft, [], smsId);
  if (loaded === undefined) return null;
  if (loaded === null) {
    return (
      <Screen variant="stack">
        <EmptyState emoji="✉️" title={t('Message not found')} message={t('It may have been added or dismissed already.')} />
      </Screen>
    );
  }
  const { message } = loaded;
  return (
    <TransactionForm
      draft={loaded.draft}
      sourceMessage={message.body ? { sender: message.senderCode ?? message.sender, body: message.body, receivedAt: message.receivedAt } : undefined}
      onSaved={(id) => finishSmsDraft(db, message, id)}
    />
  );
}
