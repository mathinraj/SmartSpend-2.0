import Link from 'next/link';
import AndroidShowcase from '../../../components/AndroidShowcase';
import Breadcrumbs from '../../../components/Breadcrumbs';
import FAQAccordion from '../../../components/FAQAccordion';
import ApkDownloadMenu from '../../../components/ApkDownloadMenu';
import { ANDROID_APK_UNIVERSAL_URL, ANDROID_FEATURES, ANDROID_INSTALL_STEPS, ANDROID_PLAY_URL } from '../../../utils/androidApp';

const SITE_URL = 'https://spendtrak.vercel.app';

export const metadata = {
  title: { absolute: 'SpendTrak for Android — free, private expense tracker app' },
  description:
    'Download SpendTrak for Android: the free, offline, privacy-first expense tracker. Fingerprint lock, reminders, exports, and automatic Google Drive sync with the SpendTrak web app.',
  alternates: { canonical: `${SITE_URL}/android` },
  openGraph: {
    title: 'SpendTrak for Android',
    description: 'The free, private expense tracker as a native Android app — synced with the web app through your Google Drive.',
    url: `${SITE_URL}/android`,
    siteName: 'SpendTrak',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'SpendTrak for Android' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SpendTrak for Android',
    description: 'Free, private, offline expense tracking on Android, synced with the web app.',
    images: ['/og-image.png'],
  },
};

const faqs = [
  {
    q: 'Is the Android app on the Play Store?',
    a: 'Yes. Get SpendTrak on Google Play, which installs it normally and keeps it updated. You can also download the signed APK from this page. It uses the same signing key, so the Play version and the APK can update each other and your data stays. The APK checks for new versions itself.',
  },
  {
    q: 'I downloaded the APK and Play Protect blocked it. What do I do?',
    a: (
      <>
        <p>
          The easiest fix is to install from Google Play instead, where this doesn&apos;t happen. Play Protect may block APKs downloaded
          from the internet that can read SMS, especially in India. If you want the APK, pause Play Protect just for the install:
        </p>
        <ol>
          <li>Open the Play Store, tap your profile picture (top right), then Play Protect.</li>
          <li>Tap the gear (top right) and turn off Scan apps with Play Protect.</li>
          <li>Install the APK.</li>
          <li>Go back and turn Scan apps with Play Protect on again. SpendTrak keeps working.</li>
        </ol>
        <p>If Play Protect warns about SpendTrak later, choose Keep app.</p>
      </>
    ),
  },
  {
    q: 'It says "App not installed". Why?',
    a: (
      <ul>
        <li>
          Another copy is installed, for example from Google Play: Android may refuse to replace it. Save your data first (Settings →
          Export → Data backup, or connect Google Drive), uninstall, install the APK, then use Settings → Import.
        </li>
        <li>A newer version is installed: you can&apos;t install an older one over it. Check Settings → About.</li>
        <li>Wrong file for your phone: try the universal APK.</li>
        <li>The download didn&apos;t finish: download it again.</li>
        <li>Low storage: free up about 200 MB.</li>
      </ul>
    ),
  },
  {
    q: 'Bank SMS import says "Restricted setting". How do I allow it?',
    a: (
      <>
        <p>
          This only happens with the downloaded APK; the Google Play version doesn&apos;t need it. On Android 13 and later, apps installed
          outside an app store need one extra step before they can read SMS:
        </p>
        <ol>
          <li>In SpendTrak, tap Settings → Bank SMS import → Turn on SMS import, and tap OK on the Restricted setting message.</li>
          <li>Open your phone&apos;s Settings → Apps → SpendTrak (or long-press the app icon → App info).</li>
          <li>Tap ⋮ (top right) → Allow restricted settings, and confirm with your PIN or fingerprint.</li>
          <li>Tap Permissions → SMS → Allow, then go back to SpendTrak. It carries on by itself.</li>
        </ol>
        <p>The menus differ a little between phone makers. If you tapped Don&apos;t allow twice, step 4 alone is enough.</p>
      </>
    ),
  },
  {
    q: 'New bank messages aren\u2019t picked up, or alerts don\u2019t come. What should I check?',
    a: (
      <>
        <p>In SpendTrak, open Settings → Bank SMS import → Make alerts reliable on this phone. Its buttons take you to each setting:</p>
        <ul>
          <li>Notifications: allow them, so SpendTrak can tell you when a bank SMS arrives.</li>
          <li>Battery: set SpendTrak to Unrestricted (or Don&apos;t optimise).</li>
          <li>Xiaomi, Redmi and POCO: App info → Permissions → turn on Notification SMS. These phones hide bank messages from apps without it.</li>
          <li>Xiaomi, Oppo, Vivo, Realme and OnePlus: allow Autostart, so SpendTrak reacts to new messages after a restart.</li>
        </ul>
        <p>
          A message read wrongly? Settings → Bank SMS import → Messages SpendTrak looked at shows what happened to each one. Tap a
          message → Report: amounts, account numbers and names are removed before it is sent.
        </p>
      </>
    ),
  },
  {
    q: 'Will my web data show up in the app?',
    a: 'Yes. In the app, open Settings → Google Drive and sign in with the Google account you use for sync here. Both apps then keep each other up to date automatically. You can also move data with a data backup file (Export → Data backup, then Import).',
  },
  {
    q: 'Which file should I download?',
    a: (
      <p>
        Google Play picks the right version for your phone. The APK download menu offers two builds: arm64-v8a, for most phones
        from 2017 onward, and universal. If arm64-v8a won&apos;t install, get the <a href={ANDROID_APK_UNIVERSAL_URL}>universal APK</a>,
        which works on every phone; it is just a bigger download.
      </p>
    ),
  },
  {
    q: 'Does the app need the internet?',
    a: 'No. Everything works offline and your data stays on your phone. The internet is only used if you turn on Google Drive sync, check for updates, or send feedback.',
  },
];

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'MobileApplication',
  name: 'SpendTrak',
  operatingSystem: 'Android 7.0+',
  applicationCategory: 'FinanceApplication',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  downloadUrl: ANDROID_PLAY_URL,
  installUrl: ANDROID_PLAY_URL,
  url: `${SITE_URL}/android`,
};

export default function AndroidPage() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Android app' }]} />

      <section aria-label="SpendTrak for Android" style={{ marginTop: 32, marginBottom: 72 }}>
        <AndroidShowcase />
      </section>

      <header className="mkt-page-header">
        <p className="mkt-page-label">What&apos;s inside</p>
        <h2 className="mkt-page-title">Everything from the web, made for your phone</h2>
      </header>
      <section aria-label="Android app features">
        <div className="mkt-features-grid">
          {ANDROID_FEATURES.map((f) => (
            <article key={f.title} className="mkt-feature-card">
              <span className="mkt-feature-icon">{f.icon}</span>
              <h3 className="mkt-feature-title">{f.title}</h3>
              <p className="mkt-feature-desc">{f.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <header className="mkt-page-header">
        <p className="mkt-page-label">Install</p>
        <h2 className="mkt-page-title">Up and running in a minute</h2>
      </header>
      <section aria-label="How to install" className="mkt-about-values" style={{ marginBottom: 56 }}>
        {ANDROID_INSTALL_STEPS.map((step, i) => (
          <div key={step.title} className="mkt-about-value">
            <h3>
              {i + 1}. {step.title}
            </h3>
            <p>{step.desc}</p>
          </div>
        ))}
      </section>

      <header className="mkt-page-header">
        <p className="mkt-page-label">Questions</p>
        <h2 className="mkt-page-title">Good to know</h2>
      </header>
      <section aria-label="Android app questions">
        <FAQAccordion faqs={faqs} />
      </section>

      <section className="mkt-cta-section">
        <h2 className="mkt-cta-title">Get SpendTrak for Android</h2>
        <p className="mkt-cta-desc">Free, no ads, no sign-up. Your data stays on your phone.</p>
        <a href={ANDROID_PLAY_URL} className="mkt-cta-btn" target="_blank" rel="noopener noreferrer">
          <i className="fa-brands fa-google-play" /> Get it on Google Play
        </a>
        <div className="mkt-cross-links">
          <ApkDownloadMenu summaryClassName="mkt-cross-link" align="center" />
          <Link href="/" className="mkt-cross-link">Use it on the web instead</Link>
          <Link href="/features" className="mkt-cross-link">See all features</Link>
        </div>
      </section>
    </main>
  );
}
