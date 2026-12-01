'use client';

import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { AVATAR_IDS, avatarUrl } from '../utils/avatars';
import { defaultCurrency } from '../utils/currencies';
import { track } from '../utils/analytics';
import './NameSetup.css';
import './AvatarSetup.css';

/** Last onboarding step: pick a profile avatar. The currency is set from the device and can be changed in Preferences. */
export default function AvatarSetup() {
  const { state, dispatch } = useApp();
  const [selected, setSelected] = useState(null);

  function finish(avatarId) {
    track('onboarding_step', { step: avatarId ? 'avatar' : 'avatar_skipped' });
    if (avatarId) dispatch({ type: 'UPDATE_SETTINGS', payload: { avatarId } });
    dispatch({ type: 'SET_CURRENCY', payload: state.settings.currency || defaultCurrency() });
  }

  return (
    <div className="name-page">
      <div className="name-page-content avatar-page-content">
        <div className="name-header">
          <h1 className="name-page-title">
            {state.settings.profileName ? `Pick an avatar, ${state.settings.profileName}` : 'Pick an avatar'}
          </h1>
          <p className="name-page-subtitle">
            It&apos;s your profile picture. You can change it, or use your own photo, later in Preferences.
          </p>
        </div>

        <div className="avatar-grid" role="radiogroup" aria-label="Avatars">
          {AVATAR_IDS.map((id, i) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected === id}
              aria-label={`Avatar ${i + 1}`}
              className={`avatar-option ${selected === id ? 'selected' : ''}`}
              onClick={() => setSelected(id)}
            >
              <img src={avatarUrl(id)} alt="" width={72} height={72} />
            </button>
          ))}
        </div>

        <div className="name-actions">
          <button className="name-continue-btn" onClick={() => finish(selected)} disabled={!selected}>
            Start tracking
            <span className="name-btn-arrow">→</span>
          </button>
          <button className="name-skip-btn" onClick={() => finish(null)}>
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
