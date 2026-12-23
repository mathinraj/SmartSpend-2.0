import Constants from 'expo-constants';

import { tKey } from '@/i18n';

const SERVICE_ID = process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID ?? '';
const TEMPLATE_ID = process.env.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID ?? '';
const PUBLIC_KEY = process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY ?? '';
const FEEDBACK_URL = 'https://mailrio.vercel.app/api/feedback';

/** False when the EmailJS keys aren't configured; the feedback screen explains that instead of sending. */
export const feedbackAvailable = SERVICE_ID !== '' && TEMPLATE_ID !== '' && PUBLIC_KEY !== '';

export type FeedbackType = 'bug' | 'feature' | 'feedback';

export const FEEDBACK_TYPES: { value: FeedbackType; label: string; emoji: string }[] = [
  { value: 'bug', label: tKey('Bug report'), emoji: '🐞' },
  { value: 'feature', label: tKey('Feature request'), emoji: '💡' },
  { value: 'feedback', label: tKey('General feedback'), emoji: '💬' },
];

export class FeedbackError extends Error {}

/** Sends through the same EmailJS service and template as the web app. */
export async function sendFeedback(type: FeedbackType, message: string, email: string) {
  // Mailr runs alongside EmailJS during the transition; its failures only log.
  fetch(FEEDBACK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      app: 'spendtrak-android',
      type,
      message: `${message}\n\nApp version: ${Constants.expoConfig?.version ?? '?'}`,
      email,
      website: '',
    }),
  }).catch((e) => console.warn('Mailr relay failed', e));
  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: SERVICE_ID,
      template_id: TEMPLATE_ID,
      user_id: PUBLIC_KEY,
      template_params: {
        feedback_type: FEEDBACK_TYPES.find((t) => t.value === type)?.label ?? type,
        message: `${message}\n\nSent from SpendTrak for Android v${Constants.expoConfig?.version ?? '?'}`,
        user_email: email || 'Not provided',
      },
    }),
  });
  if (res.ok) return;
  const detail = (await res.text()).trim();
  if (/non-browser/i.test(detail)) {
    throw new FeedbackError(
      'EmailJS blocks requests from apps by default. Turn on "Allow EmailJS API for non-browser applications" in the EmailJS dashboard (Account → Security).'
    );
  }
  // A private key can't safely ship inside an app (anyone could extract it), so strict mode must be off.
  if (/strict mode|private key/i.test(detail)) {
    throw new FeedbackError(
      'The EmailJS account requires a private key. In the EmailJS dashboard (Account → Security), turn off "Use Private Key (recommended)" and keep "Allow EmailJS API for non-browser applications" on, then try again.'
    );
  }
  throw new FeedbackError(detail || `EmailJS returned ${res.status}.`);
}
