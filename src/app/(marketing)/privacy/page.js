import Link from 'next/link';
import Breadcrumbs from '../../../components/Breadcrumbs';

const SITE_URL = 'https://spendtrak.vercel.app';
const UPDATED = '1 January 2027';
// Keep in step with what the apps send (src/utils/analytics.js, mobile/src/lib/analytics.ts,
// mobile/src/lib/crash-reports.ts).

export const metadata = {
  title: 'Privacy policy',
  description: 'What SpendTrak stores, what it sends, and to whom. Your money data stays on your device; optional features and anonymous usage stats are explained in full.',
  alternates: { canonical: `${SITE_URL}/privacy` },
};

export default function PrivacyPage() {
  return (
    <main>
      <Breadcrumbs items={[
        { label: 'Home', href: '/' },
        { label: 'Privacy policy' },
      ]} />

      <header className="mkt-page-header">
        <p className="mkt-page-label">Privacy</p>
        <h1 className="mkt-page-title">Privacy policy</h1>
        <p className="mkt-page-subtitle">
          For the SpendTrak web app and the SpendTrak Android app. Last updated {UPDATED}.
        </p>
      </header>

      <article className="mkt-privacy">
        <section className="mkt-about-section">
          <h2>The short version</h2>
          <ul>
            <li>Your accounts, transactions, categories and balances are stored on your device. The developer cannot see them.</li>
            <li>There is no SpendTrak account and no SpendTrak server holding your data.</li>
            <li>A few optional features talk to outside services. Each one is listed below with exactly what it sends.</li>
            <li>Anonymous usage stats (which features get used) never include amounts, names, notes, merchants or messages, and you can turn them off anytime.</li>
            <li>Nothing is sold, and there are no ads.</li>
          </ul>
        </section>

        <section className="mkt-about-section">
          <h2>Data stored on your device</h2>
          <p className="mkt-about-text">
            Everything you enter (accounts, transactions, categories, planned payments, split entries, your name, currency and settings) is kept on your device: in your browser&apos;s storage on the web, and in the app&apos;s private database on Android. The app lock PIN or password stays on the device as well, in the browser&apos;s storage or Android&apos;s secure storage. Android&apos;s automatic cloud backup is set to leave this data out. If you add a SpendTrak widget to your phone&apos;s home screen, it shows this month&apos;s spending there, unless app lock or Hide balances is on.
          </p>
        </section>

        <section className="mkt-about-section">
          <h2>Google Drive sync (optional)</h2>
          <p className="mkt-about-text">
            If you connect Google Drive, SpendTrak saves a copy of your data to a hidden app folder in <strong>your own</strong> Google Drive (the <code>drive.appdata</code> permission), so your devices can sync. SpendTrak cannot see your other Drive files. The web app also reads your Google name, email and photo to show which account is connected. Sign-in tokens stay on your device. To remove the copy, open Google Drive, Settings, Manage apps, find SpendTrak and choose &quot;Delete hidden app data&quot;.
          </p>
        </section>

        <section className="mkt-about-section">
          <h2>Bank SMS import (Android, optional)</h2>
          <p className="mkt-about-text">
            When you turn on Bank SMS import and grant the SMS permission, the app reads messages from banks, cards and payment apps to suggest transactions. This happens entirely on your phone:
          </p>
          <ul>
            <li>Personal messages (from contacts and phone numbers) are skipped and not stored.</li>
            <li>For bank messages, the app keeps the details it extracted (amount, date, merchant, last digits of the account) and a reference to the message, on the phone. The message text is kept only while it waits for your review (at most 30 days for messages it couldn&apos;t read), then cleared.</li>
            <li>Message text is never sent anywhere, except when you choose <strong>Report a message</strong>. That sends a copy with numbers, names and codes removed, which you can review and edit before sending. You can instead choose to send the full message; it is used only to fix how that bank&apos;s messages are read and is deleted once the fix is made.</li>
            <li>For a card spend in a foreign currency, you can tap <strong>Use the rate</strong> for the day the message arrived. The app then asks a free exchange-rate service for that day&apos;s rate: api.frankfurter.dev (European Central Bank rates) or, for other currencies, cdn.jsdelivr.net, falling back to open.er-api.com for today&apos;s rate. Only the two currency codes (for example USD and INR) and the date are sent, never the amount or the message.</li>
          </ul>
          <p className="mkt-about-text">You can turn SMS import off and revoke the permission at any time in the app&apos;s settings.</p>
        </section>

        <section className="mkt-about-section">
          <h2>Payment app notifications (Android, optional)</h2>
          <p className="mkt-about-text">
            If you turn on <strong>Read payment app notifications</strong> and give SpendTrak notification access, the app reads notifications from the payment and bank apps you choose (such as Google Pay, Paytm, Amazon and JioFinance) to suggest transactions, the same way as bank SMS:
          </p>
          <ul>
            <li>Notifications from every other app are ignored on arrival and never stored.</li>
            <li>Notifications from the chosen apps are kept in a private file on the phone for up to 7 days (at most 200), left out of Android&apos;s cloud backup, so ones that arrive while the app is closed aren&apos;t lost. After that the app keeps only what it extracted, like SMS, and the text while an item waits for your review.</li>
            <li>Notification text is never sent anywhere, except when you choose to report one, as with SMS.</li>
          </ul>
          <p className="mkt-about-text">You can turn this off in the app, or remove notification access in Android&apos;s settings, at any time. Clearing SMS import data also deletes the kept notifications.</p>
        </section>

        <section className="mkt-about-section">
          <h2>Anonymous usage stats (you can turn them off)</h2>
          <p className="mkt-about-text">
            When you first open SpendTrak, it tells you that it shares anonymous usage and that you can turn it off in Settings (Preferences on the web). Nothing is sent before you&apos;ve seen that notice. Unless you turn it off, it then sends events to PostHog, hosted in the EU, to show which features are used. Each event has:
          </p>
          <ul>
            <li>an event name and screen name, such as &quot;transaction added&quot; or &quot;analytics&quot;</li>
            <li>fixed labels, such as transaction type (expense, income or transfer) or export format</li>
            <li>counts rounded into ranges, such as &quot;11 to 50 transactions&quot;</li>
            <li>app version, platform, Android version or device type (phone or desktop), and language</li>
            <li>a random ID created on your device. If you use Drive sync, the ID is shared between your devices through your Drive file so they count as one person</li>
          </ul>
          <p className="mkt-about-text">
            Usage stats never include amounts, balances, names, notes, merchants, account names or message text. There are no advertising IDs, no cookies and no session recordings, and IP addresses are not stored. You can turn usage stats off anytime in Settings (Android) or Preferences (web); anything not yet sent is deleted. On the web, these requests go through SpendTrak&apos;s own address.
          </p>
        </section>

        <section className="mkt-about-section">
          <h2>Crash reports (Android, same switch)</h2>
          <p className="mkt-about-text">
            If the Android app crashes or hits an error, and usage sharing is on, it sends a crash report to Sentry, hosted in the EU. A report has the error message, where in the app&apos;s code it happened, the app version, Android version and phone model. It has no record of what you did or typed beforehand, no screenshots, nothing identifying you, and no amounts, names, notes or messages. Turning off usage sharing turns off crash reports too.
          </p>
        </section>

        <section className="mkt-about-section">
          <h2>Other services</h2>
          <ul>
            <li><strong>Feedback</strong>: if you send feedback or report a message, the text and the email you enter (optional) are delivered to the developer&apos;s inbox through EmailJS.</li>
            <li><strong>Bank and card logos</strong>: when you search for a logo, the name you type is sent to Brandfetch, and logo images load from Brandfetch.</li>
            <li><strong>Web page views</strong>: the website counts page views with Vercel Web Analytics, which uses no cookies and does not identify you.</li>
            <li><strong>Icons</strong>: the website loads its icons from Font Awesome.</li>
            <li><strong>Updates</strong>: the Android app from Google Play updates through Google Play. The APK downloaded from this website checks for new versions with GitHub, which hosts the download.</li>
            <li><strong>Announcements</strong>: the Android app downloads a short list of announcements (like a holiday greeting or an important notice) from GitHub every few hours. Nothing about you or your data is sent; the app decides on the phone whether an announcement applies to you, by app version, language and similar settings.</li>
            <li><strong>Reminders</strong> are scheduled on your device; no notification server is involved.</li>
          </ul>
          <p className="mkt-about-text">
            Like any website or online service, these services receive your IP address when your device connects to them, under their own privacy policies.
          </p>
        </section>

        <section className="mkt-about-section">
          <h2>Children</h2>
          <p className="mkt-about-text">SpendTrak is meant for people aged 18 and over and is not directed at children.</p>
        </section>

        <section className="mkt-about-section">
          <h2>Deleting your data</h2>
          <ul>
            <li>On Android: Settings, Reset everything, or uninstall the app.</li>
            <li>On the web: Preferences, Reset everything, or clear this site&apos;s data in your browser.</li>
            <li>Google Drive copy: see &quot;Google Drive sync&quot; above.</li>
            <li>Usage stats: turn them off. To delete stats already sent, ask through the contact options below; the developer can delete them by your random ID, which is shown under the usage stats setting.</li>
          </ul>
        </section>

        <section className="mkt-about-section">
          <h2>Contact and changes</h2>
          <p className="mkt-about-text">
            SpendTrak is made by Mathinraj. For questions or requests, use Send feedback in the app (Settings on Android, Feedback on the web), or email <a href="mailto:mathinspm@yahoo.com">mathinspm@yahoo.com</a>. If this policy changes, the date at the top changes too, and significant changes are mentioned in <Link href="/changelog">What&apos;s new</Link>.
          </p>
        </section>
      </article>
    </main>
  );
}
