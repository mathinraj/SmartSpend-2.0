'use client';

import { useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../components/Toast';
import { AVATAR_IDS, avatarUrl, photoToDataUrl, saveProfilePhoto } from '../utils/avatars';
import { defaultCurrency } from '../utils/currencies';
import { track } from '../utils/analytics';
import './NameSetup.css';
import './AvatarSetup.css';

/**
 * Last onboarding step: pick a profile avatar, or add your own photo with the "+" tile. The currency is
 * set from the device and can be changed in Preferences.
 */
export default function AvatarSetup() {
  const { state, dispatch } = useApp();
  const toast = useToast();
  const [selected, setSelected] = useState(null);
  const [photo, setPhoto] = useState(null);
  const fileRef = useRef(null);

  async function handlePhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPhoto(await photoToDataUrl(file));
      setSelected('photo');
    } catch (err) {
      toast(err.message || 'Could not use that photo', 'error');
    }
  }

  function finish(choice) {
    track('onboarding_step', { step: choice ? (choice === 'photo' ? 'own_photo' : 'avatar') : 'avatar_skipped' });
    if (choice === 'photo' && photo) {
      saveProfilePhoto(photo);
      dispatch({ type: 'UPDATE_SETTINGS', payload: { hasProfilePhoto: true, avatarId: null } });
    } else if (choice) {
      dispatch({ type: 'UPDATE_SETTINGS', payload: { avatarId: choice } });
    }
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
            It&apos;s your profile picture. Choose one, or tap + to use your own photo. You can change it later in Preferences.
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
          <button
            type="button"
            role="radio"
            aria-checked={selected === 'photo'}
            aria-label={photo ? 'Your photo' : 'Add your own photo'}
            className={`avatar-option avatar-add ${selected === 'photo' ? 'selected' : ''}`}
            onClick={() => (photo && selected !== 'photo' ? setSelected('photo') : fileRef.current?.click())}
          >
            {photo ? (
              <img src={photo} alt="" width={72} height={72} />
            ) : (
              <span className="avatar-add-icon">
                <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </span>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handlePhoto} />
        </div>
        <p className="avatar-credit">Toon avatars by Johan Melin (CC BY 4.0). Others by DiceBear, Zoish and Lisa Wischofsky (CC0).</p>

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
