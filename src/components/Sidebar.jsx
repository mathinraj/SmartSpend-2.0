'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '../context/AppContext';
import { usesAndroidApp } from '../utils/driveSync';
import { hasSampleData } from '../utils/sampleData';
import SmsImportPromo from './SmsImportPromo';
import './Sidebar.css';

const FEEDBACK_LABELS = [
  { icon: 'fa-solid fa-comment-dots', label: 'Feedback' },
  { icon: 'fa-solid fa-lightbulb', label: 'Suggestions' },
  { icon: 'fa-solid fa-bug', label: 'Report Bug' },
];

const baseNavItems = [
  { path: '/', icon: 'fa-solid fa-house', label: 'Dashboard' },
  { path: '/add', icon: 'fa-solid fa-plus-circle', label: 'Add Transaction' },
  { path: '/transactions', icon: 'fa-solid fa-clock-rotate-left', label: 'History' },
  { path: '/budgets', icon: 'fa-solid fa-bullseye', label: 'Budgets' },
  { path: '/planned', icon: 'fa-solid fa-calendar-check', label: 'Planned Payments', requiresPlanned: true },
  { path: '/splits', icon: 'fa-solid fa-people-arrows', label: 'Split Tracker', requiresSplit: true },
  { path: '/accounts', icon: 'fa-solid fa-wallet', label: 'Accounts' },
  { path: '/analytics', icon: 'fa-solid fa-chart-pie', label: 'Analytics' },
];

export default function Sidebar() {
  const { state, dispatch } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const sampleLoaded = hasSampleData(state.accounts);
  const [showCoindrop, setShowCoindrop] = useState(false);
  const [showSmsPromo, setShowSmsPromo] = useState(false);
  // Read after mount: it comes from localStorage, which the server render can't see.
  const [hasAndroid, setHasAndroid] = useState(false);
  useEffect(() => setHasAndroid(usesAndroidApp()), [state.settings]);

  const feedbackLabel = useMemo(() => {
    const idx = Math.floor(Date.now() / 86400000) % FEEDBACK_LABELS.length;
    return FEEDBACK_LABELS[idx];
  }, []);

  const dueCount = useMemo(() => {
    if (!state.settings.plannedEnabled || !state.plannedPayments) return 0;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return state.plannedPayments.filter((p) => {
      if (!p.enabled) return false;
      const d = new Date(p.nextDate);
      d.setHours(0, 0, 0, 0);
      return d <= now;
    }).length;
  }, [state.plannedPayments, state.settings.plannedEnabled]);

  function handleRemoveSample() {
    if (window.confirm('Remove all sample data? Your own data will be kept.')) {
      dispatch({ type: 'REMOVE_SAMPLE_DATA' });
    }
  }

  function isActive(path) {
    if (path === '/') return pathname === '/';
    return pathname === path;
  }

  function handleNav(e, path) {
    e.preventDefault();
    if (path === pathname) return;
    if (path === '/' || pathname === '/') {
      router.push(path);
    } else {
      router.replace(path);
    }
  }

  return (
    <aside className="sidebar">
      <Link href="/" className="sidebar-brand">
        <img src="/logo-icon.svg" alt="" className="sidebar-logo" />
        <h2 className="sidebar-title">SpendTrak</h2>
      </Link>

      <nav className="sidebar-nav">
        {baseNavItems.filter((item) => {
          if (item.requiresSplit && !state.settings.splitEnabled) return false;
          if (item.requiresPlanned && !state.settings.plannedEnabled) return false;
          return true;
        }).map((item) => (
          <a
            key={item.path}
            href={item.path}
            className={`sidebar-link ${isActive(item.path) ? 'active' : ''}`}
            onClick={(e) => handleNav(e, item.path)}
          >
            <i className={`${item.icon} sidebar-link-icon`} />
            <span className="sidebar-link-label">{item.label}</span>
            {item.path === '/planned' && dueCount > 0 && <span className="sidebar-badge">{dueCount}</span>}
          </a>
        ))}
        <button type="button" className="sidebar-link sidebar-link-button" onClick={() => setShowSmsPromo(true)}>
          <i className="fa-solid fa-comment-sms sidebar-link-icon" />
          <span className="sidebar-link-label">SMS import</span>
          <span className="sidebar-tag">Android</span>
        </button>
      </nav>

      {!hasAndroid && (
        <Link href="/android" className="sidebar-link sidebar-android-link">
          <i className="fa-brands fa-android sidebar-link-icon" />
          <span className="sidebar-link-label">Get the Android app</span>
        </Link>
      )}

      {sampleLoaded && (
        <button className="sidebar-remove-sample" onClick={handleRemoveSample}>
          <i className="fa-solid fa-flask-vial" />
          <span>Remove Sample Data</span>
        </button>
      )}

      <a
        href="/feedback"
        className={`sidebar-link sidebar-prefs-link ${isActive('/feedback') ? 'active' : ''}`}
        onClick={(e) => handleNav(e, '/feedback')}
      >
        <i className={`${feedbackLabel.icon} sidebar-link-icon`} />
        <span className="sidebar-link-label">{feedbackLabel.label}</span>
      </a>

      <a
        href="/preferences"
        className={`sidebar-link sidebar-prefs-link ${isActive('/preferences') ? 'active' : ''}`}
        onClick={(e) => handleNav(e, '/preferences')}
      >
        <i className="fa-solid fa-gear sidebar-link-icon" />
        <span className="sidebar-link-label">Preferences</span>
      </a>

      <div className="sidebar-footer">
        <p className="sidebar-footer-text">
          SpendTrak v2.1.0
          {hasAndroid && (
            <Link href="/android" className="sidebar-android-icon" title="You also use SpendTrak for Android" aria-label="SpendTrak for Android">
              <i className="fa-brands fa-android" />
            </Link>
          )}
        </p>
        <p className="sidebar-footer-sub">Data stored locally</p>
        <p className="sidebar-footer-sub sidebar-footer-credit">Free, private, ad-free 💚</p>
        <button className="sidebar-coffee-btn" onClick={() => setShowCoindrop(true)}>
          <img src={`https://cdn.brandfetch.io/buymeacoffee.com/w/64/h/64/theme/light/fallback/lettermark/type/icon?c=${process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID || ''}`} alt="" className="bmc-logo-sm" /> Buy me a coffee
        </button>
      </div>

      {showSmsPromo && <SmsImportPromo hasAndroid={hasAndroid} onClose={() => setShowSmsPromo(false)} />}

      {showCoindrop && (
        <div className="coindrop-overlay" onClick={() => setShowCoindrop(false)}>
          <div className="coindrop-popup" onClick={(e) => e.stopPropagation()}>
            <div className="coindrop-header">
              <h3 className="coindrop-title"><img src={`https://cdn.brandfetch.io/buymeacoffee.com/w/64/h/64/theme/light/fallback/lettermark/type/icon?c=${process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID || ''}`} alt="" className="bmc-logo-sm" /> Support SpendTrak</h3>
              <button className="coindrop-close" onClick={() => setShowCoindrop(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <iframe
              src="https://coindrop.to/mathinraj"
              className="coindrop-iframe"
              title="Support SpendTrak on Coindrop"
            />
          </div>
        </div>
      )}
    </aside>
  );
}
