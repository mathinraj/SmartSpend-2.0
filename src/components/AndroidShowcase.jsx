import Image from 'next/image';
import Link from 'next/link';
import ApkDownloadMenu from './ApkDownloadMenu';
import { ANDROID_HIGHLIGHTS, ANDROID_PLAY_URL, ANDROID_REQUIREMENTS, SHOT_QUALITY } from '../utils/androidApp';
import './SiteTheme.css';
import './AndroidShowcase.css';

/** "SpendTrak for Android" section: the real app, highlights, and the download button. */
export default function AndroidShowcase({ showDetailsLink = false }) {
  return (
    <div className="android-showcase">
      <div className="android-showcase-shots" aria-hidden="true">
        <div className="st-phone android-shot-back">
          <Image src="/screens/android-planned.jpg" alt="" width={576} height={1280} quality={SHOT_QUALITY} sizes="230px" />
        </div>
        <div className="st-phone android-shot-front">
          <Image src="/screens/android-home.jpg" alt="" width={576} height={1280} quality={SHOT_QUALITY} sizes="260px" />
        </div>
      </div>
      <div className="android-showcase-body">
        <span className="android-badge">
          <i className="fa-brands fa-android" /> SpendTrak for Android
        </span>
        <h2 className="android-showcase-title">The same tracker, in your pocket.</h2>
        <p className="android-showcase-desc">
          A native app with every web feature, and it keeps itself in sync with the web app through your Google Drive.
        </p>
        <ul className="android-highlights">
          {ANDROID_HIGHLIGHTS.map((h) => (
            <li key={h.text}>
              <i className={h.icon} aria-hidden="true" />
              <span>{h.text}</span>
            </li>
          ))}
        </ul>
        <div className="android-actions">
          <a className="st-btn st-btn--primary" href={ANDROID_PLAY_URL} target="_blank" rel="noopener noreferrer">
            <i className="fa-brands fa-google-play" aria-hidden="true" /> Get it on Google Play
          </a>
          <ApkDownloadMenu summaryClassName="st-btn st-btn--ghost" />
          {showDetailsLink && (
            <Link href="/android" className="android-details">
              More about the app
            </Link>
          )}
        </div>
        <p className="android-meta">
          {ANDROID_REQUIREMENTS}. The APK comes in two builds: arm64-v8a for most phones, universal for every phone.
        </p>
      </div>
    </div>
  );
}
