'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import ApkDownloadMenu from './ApkDownloadMenu';
import { ANDROID_PLAY_URL } from '../utils/androidApp';
import './SmsImportPromo.css';

const POINTS = [
  { icon: 'fa-solid fa-wand-magic-sparkles', text: 'Bank and card SMS become transactions, with the account and category filled in.' },
  { icon: 'fa-solid fa-shield-halved', text: 'Messages are read on your phone only. Nothing is uploaded.' },
  { icon: 'fa-solid fa-arrows-rotate', text: 'What you add shows up here through Google Drive sync.' },
];

/**
 * "Bank SMS import" from the sidebar: it's an Android-only feature (a browser can't read SMS), so this
 * explains it and offers the app, or, for someone who already uses the app, where to find it.
 */
export default function SmsImportPromo({ hasAndroid, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay sms-promo-overlay" onClick={onClose}>
      <div className="modal-content sms-promo" role="dialog" aria-modal="true" aria-labelledby="sms-promo-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 id="sms-promo-title" className="modal-title">
            <i className="fa-solid fa-comment-sms sms-promo-title-icon" /> Bank SMS import
          </h3>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <p className="sms-promo-lead">
          {hasAndroid
            ? 'SMS import runs in the SpendTrak app on your phone. Open it and go to Settings → Bank SMS import.'
            : 'Stop typing in every payment. SMS import is in the SpendTrak Android app, because a browser can’t read your messages.'}
        </p>
        <ul className="sms-promo-points">
          {POINTS.map((p) => (
            <li key={p.text}>
              <i className={p.icon} aria-hidden="true" />
              <span>{p.text}</span>
            </li>
          ))}
        </ul>

        {hasAndroid ? (
          <div className="sms-promo-actions">
            <button className="btn btn-primary" onClick={onClose}>Got it</button>
          </div>
        ) : (
          <div className="sms-promo-actions">
            <a className="btn btn-primary" href={ANDROID_PLAY_URL} target="_blank" rel="noopener noreferrer">
              <i className="fa-brands fa-google-play" /> Get it on Google Play
            </a>
            <ApkDownloadMenu summaryClassName="btn btn-ghost" />
            <Link href="/android" className="sms-promo-more" onClick={onClose}>
              More about the app
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
