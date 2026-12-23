import { t } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { router } from '@/lib/router';

/**
 * Adding a bank message failed: a plain message instead of the database error, with Report, which sends
 * the error and the message that caused it (on the report screen, where the user sees it first).
 */
export function showSmsAddFailed(messageId: string, error: unknown, title = t('Couldn’t add this transaction')) {
  const detail = error instanceof Error ? error.message : String(error);
  showDialog(
    title,
    t('Please try again. If it keeps happening, send a report so it can be fixed.'),
    [
      { text: t('Report'), onPress: () => router.push({ pathname: '/sms/report', params: { id: messageId, error: detail } }) },
      { text: t('OK'), style: 'cancel' },
    ],
    { icon: 'warning' }
  );
}
