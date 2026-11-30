'use client';

import { setAnalyticsConsent } from '../utils/analytics';
import './AnalyticsChoice.css';

/** Asks once whether to share anonymous usage. Both answers carry equal weight. */
export default function AnalyticsChoice({ from }) {
  return (
    <div className="analytics-choice" role="group" aria-labelledby="analytics-choice-title">
      <strong id="analytics-choice-title">Help improve SpendTrak?</strong>
      <span>
        Share anonymous feature usage, like which pages get used. Never amounts, names, notes or messages. You can
        change this anytime in Preferences.
      </span>
      <div className="analytics-choice-buttons">
        <button type="button" onClick={() => setAnalyticsConsent(true, from)}>Share</button>
        <button type="button" onClick={() => setAnalyticsConsent(false, from)}>Don&apos;t share</button>
      </div>
    </div>
  );
}
