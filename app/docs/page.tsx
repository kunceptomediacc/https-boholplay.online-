import type { Metadata } from 'next';
import { AlertTriangle, ArrowLeft, CheckCircle2, CreditCard, ExternalLink, Laptop, Settings2, Smartphone, Tablet } from 'lucide-react';

export const metadata: Metadata = {
  title: 'BoholPlay Documentation | Owner and customer guide',
  description: 'Step-by-step setup, booking, operations, and PayMongo guidance for BoholPlay.',
};

const ownerSteps = [
  ['Sign in', 'Open the Owner login page and enter the venue username and password supplied during setup.'],
  ['Configure the venue', 'Open Venue settings. Set the venue name, court count, opening and closing time, price per hour, and booking rules. Save before accepting bookings.'],
  ['Review daily availability', 'Open Overview to see live court status. Use the date selector in the schedule to review another day or switch to the monthly view.'],
  ['Add counter bookings', 'Use Add walk-in, choose the customer, court, date, time, duration, and payment status. The system blocks conflicting court times.'],
  ['Manage arrivals', 'Open Scan QR code and scan the customer’s booking QR with the device camera. Confirm payment before checking the customer in.'],
  ['Run the queue', 'Use the playing queue to see who is playing and who is next. Completed sessions move out of the active queue automatically.'],
  ['Review finance', 'Open Finance to compare daily, weekly, and monthly earnings and review completed daily activity.'],
];

const customerSteps = [
  ['Create an account', 'Open the customer page, complete the registration form, then continue with Google sign-in.'],
  ['Choose a court', 'Tap an available court to see every available start time for the selected date.'],
  ['Confirm details', 'Choose the start time, duration, number of players, and add a valid promo code when available. Review the complete price before submitting.'],
  ['Choose payment', 'Select Pay online to continue to PayMongo, or Pay at the counter when the venue allows it.'],
  ['Track the reservation', 'My bookings shows the assigned court, date, time, payment status, venue messages, and QR code. Tap the QR to enlarge it.'],
  ['Arrive and play', 'Show the QR code to venue staff. Staff verifies the reservation and payment, then checks you in.'],
  ['Rate the experience', 'After the session is completed, open Completed reservations to leave a rating or comment.'],
];

function StepList({ items }: { items: string[][] }) {
  return <ol className="docs-steps">{items.map(([title, copy], index) => <li key={title}><b>{String(index + 1).padStart(2, '0')}</b><div><h3>{title}</h3><p>{copy}</p></div></li>)}</ol>;
}

export default function DocsPage() {
  return (
    <main className="docs-page">
      <header className="docs-header"><a href="/"><ArrowLeft size={17} /> Back to home</a><span className="wordmark">Bohol<span>Play</span></span><a href="mailto:jomaechavez@gmail.com?subject=BoholPlay%20setup%20help">Get setup help</a></header>
      <div className="docs-shell">
        <aside className="docs-nav"><p>DOCUMENTATION</p><a href="#start">Start here</a><a href="#owner">Owner guide</a><a href="#customer">Customer guide</a><a href="#devices">System needed</a><a href="#paymongo">PayMongo setup</a><a href="#launch">Launch checklist</a></aside>
        <article className="docs-content">
          <section className="docs-intro" id="start"><p className="eyebrow">BoholPlay handbook</p><h1>From venue setup to the first checked-in player.</h1><p>This guide covers the everyday flow for owners and customers. Complete the launch checklist before accepting live payments.</p><div className="docs-callout"><CheckCircle2 /><span><strong>Recommended order</strong>Configure venue → test a booking → test payment → test QR check-in → invite customers.</span></div></section>

          <section id="owner"><p className="eyebrow">For venue staff</p><h2>Owner step-by-step</h2><StepList items={ownerSteps} /></section>
          <section id="customer"><p className="eyebrow">For players</p><h2>Customer step-by-step</h2><StepList items={customerSteps} /></section>

          <section id="devices"><p className="eyebrow">System needed</p><h2>A PC or tablet works best at the counter.</h2><div className="device-grid">
            <article><Laptop /><h3>PC or laptop</h3><p>Best for the full owner dashboard, schedules, finance, tournament setup, and reports.</p></article>
            <article><Tablet /><h3>Tablet</h3><p>Recommended for the reception counter. Large enough for the dashboard and easy to carry for QR scanning.</p></article>
            <article><Smartphone /><h3>Phone</h3><p>Good for quick queue checks and QR scanning. Use a larger screen for configuration and reports.</p></article>
          </div><div className="docs-requirements"><h3>Minimum practical setup</h3><ul><li>Stable internet connection</li><li>Current Chrome, Edge, Safari, or Firefox browser</li><li>Camera permission on the device used for QR check-in</li><li>Separate staff login credentials</li><li>Printer is optional—customers can show the QR on their phone</li></ul></div></section>

          <section id="paymongo"><p className="eyebrow">Online payments</p><h2>Configure PayMongo safely</h2><div className="docs-warning"><AlertTriangle /><p><strong>Start in Test Mode.</strong> Never paste a secret key into a public page, chat, source file, or browser console. Store it only as a protected Cloudflare Worker secret.</p></div><StepList items={[
            ['Create and verify the venue account', 'The venue receiving the money should own and complete verification for its PayMongo account. Do not use another venue’s account.'],
            ['Copy the test secret key', 'In PayMongo Dashboard, open Developers and copy the Test Mode secret key. Test keys begin with sk_test_.'],
            ['Save the Worker secret', 'In Cloudflare, save the key as PAYMONGO_SECRET_KEY for the BoholPlay Worker. Never place it in visible app settings or commit it to Git.'],
            ['Set the webhook', 'In PayMongo Developers → Webhooks, add https://boholplay.online/api/payments/webhook and select the successful-payment events used by your account.'],
            ['Save webhook verification', 'Copy the webhook signing secret and save it in Cloudflare as PAYMONGO_WEBHOOK_SECRET. Webhook verification prevents forged payment updates.'],
            ['Run a complete test', 'Book a court, choose Pay online, complete a PayMongo test payment, then confirm the reservation changes to PAID in both customer and owner views.'],
            ['Move to Live Mode', 'Only after venue verification and successful testing, replace the test key with the venue’s live secret key and create a live webhook. Run one small real transaction and reconcile it in PayMongo.'],
          ]} /><div className="docs-link-row"><a href="https://docs.paymongo.com/docs/payment-channels-hosted-checkout-quick-start" target="_blank" rel="noreferrer">PayMongo Hosted Checkout guide <ExternalLink size={15} /></a><a href="https://docs.paymongo.com/docs/payment-channels-testing" target="_blank" rel="noreferrer">PayMongo testing guide <ExternalLink size={15} /></a></div></section>

          <section id="launch"><p className="eyebrow">Before inviting customers</p><h2>Launch checklist</h2><ul className="launch-list"><li><CheckCircle2 /> Venue name, courts, hours, price, and timezone are correct</li><li><CheckCircle2 /> Owner credentials are private and tested</li><li><CheckCircle2 /> Google sign-in works on the production domain</li><li><CheckCircle2 /> Test booking cannot double-book a court</li><li><CheckCircle2 /> PayMongo test payment becomes PAID through the webhook</li><li><CheckCircle2 /> Counter-payment and QR check-in flows are tested</li><li><CheckCircle2 /> Cancellation, notification, and completed-session flows are checked</li><li><CheckCircle2 /> Staff knows where to view the queue and daily finance report</li></ul><div className="docs-final"><Settings2 /><div><h3>Need guided setup?</h3><p>The 30-day pilot includes help configuring the first venue and testing the complete customer journey.</p></div><a href="mailto:jomaechavez@gmail.com?subject=BoholPlay%20pilot%20setup">Request pilot setup</a></div></section>
        </article>
      </div>
    </main>
  );
}
