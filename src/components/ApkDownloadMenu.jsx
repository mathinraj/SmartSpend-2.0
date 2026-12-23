'use client';

import { useEffect, useRef } from 'react';
import { ANDROID_APK_UNIVERSAL_URL, ANDROID_APK_URL } from '../utils/androidApp';
import './ApkDownloadMenu.css';

const OPTIONS = [
  { href: ANDROID_APK_URL, name: 'arm64-v8a', hint: 'Most phones from 2017 on. Smaller download.' },
  { href: ANDROID_APK_UNIVERSAL_URL, name: 'Universal', hint: 'Works on every phone. Bigger download.' },
];

/** "Download the APK" with a choice of build. `summaryClassName` styles the toggle like the link or button it replaces. */
export default function ApkDownloadMenu({ label = 'Download the APK', className = '', summaryClassName = '', align = 'start' }) {
  const ref = useRef(null);

  useEffect(() => {
    const close = (event) => {
      const el = ref.current;
      if (!el?.open) return;
      if (event.type === 'keydown' ? event.key === 'Escape' : !el.contains(event.target)) el.open = false;
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', close);
    };
  }, []);

  return (
    <details ref={ref} className={`apk-menu apk-menu--${align} ${className}`}>
      <summary className={summaryClassName}>
        {label} <i className="fa-solid fa-chevron-down apk-menu-chevron" aria-hidden="true" />
      </summary>
      <div className="apk-menu-list">
        {OPTIONS.map((o) => (
          <a key={o.name} href={o.href} className="apk-menu-item" onClick={() => ref.current && (ref.current.open = false)}>
            <span className="apk-menu-name">
              <i className="fa-solid fa-download" aria-hidden="true" /> {o.name}
            </span>
            <span className="apk-menu-hint">{o.hint}</span>
          </a>
        ))}
      </div>
    </details>
  );
}
