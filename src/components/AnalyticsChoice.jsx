'use client';

import './AnalyticsChoice.css';

/**
 * Tells the user that anonymous usage is shared and where to turn it off. Shown only during setup, where
 * Continue or Skip acknowledges it; nothing is sent until then.
 */
export default function AnalyticsChoice() {
  return (
    <div className="analytics-choice" role="group" aria-labelledby="analytics-choice-title">
      <div className="analytics-choice-header">
        <strong id="analytics-choice-title">Help improve SpendTrak</strong>
      </div>
      <span>
        SpendTrak shares anonymous usage, like which features get used. Never amounts, names, notes or messages. You
        can turn this off anytime in Preferences → Data → Experimental features.
      </span>
    </div>
  );
}
