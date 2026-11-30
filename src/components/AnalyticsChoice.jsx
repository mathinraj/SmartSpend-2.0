'use client';

import { useRouter } from 'next/navigation';
import { setAnalyticsConsent } from '../utils/analytics';
import './AnalyticsChoice.css';

/**
 * Tells the user that anonymous usage is shared and where to turn it off. Nothing is sent until they've
 * seen it: in setup, Continue or Skip acknowledges it; on Home, the close button or the Preferences link does.
 */
export default function AnalyticsChoice({ from }) {
  const router = useRouter();
  return (
    <div className="analytics-choice" role="group" aria-labelledby="analytics-choice-title">
      <div className="analytics-choice-header">
        <strong id="analytics-choice-title">Help improve SpendTrak</strong>
        {from === 'home' && (
          <button
            type="button"
            className="analytics-choice-close"
            onClick={() => setAnalyticsConsent(true, from)}
            aria-label="OK, share anonymous usage"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        )}
      </div>
      <span>
        SpendTrak shares anonymous usage, like which features get used. Never amounts, names, notes or messages. You
        can turn this off anytime in Preferences.
      </span>
      {from === 'home' && (
        <button
          type="button"
          className="analytics-choice-link"
          onClick={() => {
            setAnalyticsConsent(true, from);
            router.push('/preferences#security');
          }}
        >
          Turn off in Preferences
        </button>
      )}
    </div>
  );
}
