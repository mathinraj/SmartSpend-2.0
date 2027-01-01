import type { SmsFixture } from './fixtures';

/**
 * Real payment and bank app notifications (names, numbers and references changed). `received` is when
 * it was posted. Every notification parser change must keep these passing; add a case for each fix.
 */
export interface NotificationFixture {
  name: string;
  pkg: string;
  title: string;
  text: string;
  received: string;
  expect: SmsFixture['expect'];
}

const GPAY = 'com.google.android.apps.nbu.paisa.user';
const PAYTM = 'net.one97.paytm';
const AMAZON = 'in.amazon.mShop.android.shopping';
const JIOFINANCE = 'in.jfs.jiofinance';

export const NOTIFICATION_FIXTURES: NotificationFixture[] = [
  {
    name: 'Google Pay money received',
    pkg: GPAY,
    title: 'Karthik paid you ₹1.00',
    text: 'Tap to view.',
    received: '2027-01-01T12:51',
    expect: { kind: 'income', direction: 'credit', amount: 1, merchant: 'Karthik', institution: 'Google Pay', date: '2027-01-01', time: '12:51', ready: true },
  },
  {
    name: 'Paytm money received',
    pkg: PAYTM,
    title: 'Received ₹2000 from Karthik',
    text: 'Payment for "Self"',
    received: '2026-12-27T19:37',
    expect: { kind: 'income', amount: 2000, merchant: 'Karthik', institution: 'Paytm', date: '2026-12-27' },
  },
  {
    name: 'Paytm money sent, with an advert after it',
    pkg: PAYTM,
    title: '₹1 sent successfully!',
    text: "₹500 cashback waiting for you! Mrs K Meena isn't on Paytm yet. Invite her",
    received: '2027-01-01T12:54',
    expect: { kind: 'expense', amount: 1, merchant: null, institution: 'Paytm' },
  },
  {
    name: 'Paytm cashback',
    pkg: PAYTM,
    title: '₹20 cashback won!',
    text: 'See other offers & rewards for you',
    received: '2026-12-27T19:39',
    expect: { ignored: 'offer' },
  },
  {
    name: 'Amazon Pay wallet UPI payment',
    pkg: AMAZON,
    title: 'Amazon Pay Wallet UPI transaction was successful!',
    text: 'Your Amazon Pay Wallet has been debited via UPI with INR 1.00 on 01 Jan 2027 at 12:53 and account ka******21@okhdfcbank has been credited. UPI Ref no. 600000000501',
    received: '2027-01-01T12:54',
    expect: { kind: 'expense', amount: 1, reference: '600000000501', institution: 'Amazon Pay', mode: 'upi', date: '2027-01-01', time: '12:53', ready: true },
  },
  {
    name: 'Amazon Pay cashback',
    pkg: AMAZON,
    title: 'Your cashback of Rs.0.01 is here!',
    text: 'Earned as part of Scan Payment. Rate us on the experience.',
    received: '2027-01-01T12:55',
    expect: { ignored: 'offer' },
  },
  {
    name: 'Amazon Pay scratch card',
    pkg: AMAZON,
    title: 'You won a reward for Send Money',
    text: 'Tap to reveal your scratch card!',
    received: '2027-01-01T12:54',
    expect: { ignored: 'offer' },
  },
  {
    name: 'JioFinance credit (the bank SMS text)',
    pkg: JIOFINANCE,
    title: 'Jio Payments Bank Communication',
    text: 'A/c x5310 credited with Rs. 20.00 on 28-Dec-2026. Bal: Rs. 15336.42. - JPBL',
    received: '2026-12-28T17:36',
    expect: { kind: 'income', amount: 20, accountHint: '5310', balanceMinor: 1533642, institution: 'Jio Payments Bank', date: '2026-12-28', ready: true },
  },
  {
    name: 'JioFinance UPI debit',
    pkg: JIOFINANCE,
    title: 'Jio Payments Bank Communication',
    text: 'Rs. 100.00 Sent from x5310 on 01-Jan-2027 Info: UPI/DR/600000000502/ravikumar Not you? Call 18008907070 - JPBL',
    received: '2027-01-01T12:30',
    expect: { kind: 'expense', amount: 100, accountHint: '5310', reference: '600000000502', merchant: 'Ravikumar', date: '2027-01-01', ready: true },
  },
  {
    name: 'JioFinance news is not a transaction',
    pkg: JIOFINANCE,
    title: 'Gold prices are up today',
    text: 'Buy digital gold from Rs. 10 and earn more.',
    received: '2027-01-01T09:00',
    expect: { ignored: 'not-financial' },
  },
  // Synthetic until real samples arrive: apps that push their bank's SMS text, and common UPI wordings.
  {
    name: 'Bank app pushing its SMS text (synthetic)',
    pkg: 'com.snapwork.hdfc',
    title: 'Transaction alert',
    text: 'Sent Rs.450.00 From HDFC Bank A/C *1234 To Nala Bakery On 01/01/27 Ref 600000000601 Not You? Call 18002586161/SMS BLOCK UPI to 7308080808',
    received: '2027-01-01T13:00',
    expect: { kind: 'expense', amount: 450, institution: 'HDFC Bank', accountHint: '1234', reference: '600000000601', ready: true },
  },
  {
    name: 'Bank app with the amount only in the title (synthetic)',
    pkg: 'com.axis.mobile',
    title: 'INR 120.00 debited from A/c XX4821',
    text: 'UPI/P2M/600000000602/Tea Stall. Not you? Call 18604195555',
    received: '2027-01-01T13:05',
    expect: { kind: 'expense', amount: 120, institution: 'Axis Bank', accountHint: '4821', reference: '600000000602' },
  },
  {
    name: 'Bank app offer (synthetic)',
    pkg: 'com.sbi.lotusintouch',
    title: 'Pre-approved offer for you',
    text: 'Get a personal loan of up to Rs. 5,00,000 in minutes.',
    received: '2027-01-01T10:00',
    expect: { ignored: 'offer' },
  },
  {
    name: 'PhonePe payment (synthetic)',
    pkg: 'com.phonepe.app',
    title: 'Paid ₹40 to Nala Bakery',
    text: 'Payment successful',
    received: '2027-01-01T13:10',
    expect: { kind: 'expense', amount: 40, merchant: 'Nala Bakery', institution: 'PhonePe' },
  },
  {
    name: 'Credit card app spend (synthetic)',
    pkg: 'com.ge.capital.konysbiapp',
    title: 'Transaction alert',
    text: 'Rs.999.00 spent on your SBI Credit Card ending 9001 at AMAZON on 01/01/27.',
    received: '2027-01-01T13:15',
    expect: { kind: 'expense', amount: 999, institution: 'SBI Card', accountHint: '9001', accountIsCard: true, merchant: 'Amazon' },
  },
  {
    name: 'Airtel Thanks phone bill is not a bank transaction (synthetic)',
    pkg: 'com.myairtelapp',
    title: 'Bill paid',
    text: 'Payment of Rs. 499 received for your Airtel postpaid number.',
    received: '2027-01-01T11:00',
    expect: { ignored: 'not-financial' },
  },
];
