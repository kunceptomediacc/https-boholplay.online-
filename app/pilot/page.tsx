import type { Metadata } from 'next';
import { Banknote, CalendarCheck, Check, CircleDollarSign, CreditCard, Gauge, QrCode, ShieldCheck, Smartphone, Trophy, Users } from 'lucide-react';
import { PilotApplicationDialog } from '@/components/pilot-application-dialog';
import { PilotMotion } from '@/components/pilot-motion';
import { PilotShowcase } from '@/components/pilot-showcase';

export const metadata: Metadata = {
  title: 'BoholPlay Pilot | Run your court bookings in one place',
  description: 'Join the free 30-day BoholPlay pilot for pickleball and sports venues.',
};

const features = [
  { icon: CalendarCheck, title: 'Conflict-free booking', copy: 'Live court availability, automatic assignment, walk-ins, and booking controls in one schedule.' },
  { icon: CircleDollarSign, title: 'Payments you can track', copy: 'Accept PayMongo online payments or mark counter payments, with clear paid and unpaid status.' },
  { icon: QrCode, title: 'Faster arrivals', copy: 'Every reservation includes a QR code so staff can verify and check in customers quickly.' },
  { icon: Gauge, title: 'Live operations', copy: 'See who is playing, who is next, time remaining, daily activity, and expected earnings.' },
  { icon: Trophy, title: 'Tournament-ready', copy: 'Publish tournaments, register players, arrange courts, manage brackets, and track results.' },
  { icon: Users, title: 'Customer self-service', copy: 'Customers can book, pay, receive updates, cancel when allowed, and review completed sessions.' },
];

export default function PilotPage() {
  return (
    <main className="pilot-page">
      <PilotMotion />
      <header className="pilot-nav">
        <a href="/" className="pilot-logo" aria-label="BoholPlay home"><img src="/boholplay-logo-clean.png" alt="BoholPlay" /></a>
        <nav aria-label="Pilot navigation">
          <a href="#features">Features</a>
          <a href="#payments">Payments</a>
          <a href="/docs">Setup guide</a>
          <a href="/demo">Customer demo</a>
          <a href="/owner/login">Owner dashboard</a>
          <PilotApplicationDialog label="Join the pilot" />
        </nav>
      </header>

      <section className="pilot-hero">
        <div className="pilot-hero-copy">
          <p className="pilot-kicker"><span /> Now inviting one pilot venue</p>
          <h1>Less booking chaos.<br /><em>More time on court.</em></h1>
          <p className="pilot-lead">Run reservations, payments, walk-ins, check-ins, tournaments, and daily reports from one clear venue dashboard.</p>
          <div className="pilot-actions">
            <PilotApplicationDialog label="Test BoholPlay free for 30 days" primary />
            <a className="pilot-secondary" href="/docs">See how setup works</a>
          </div>
          <p className="pilot-fine"><Check size={15} /> No software fee during the pilot. Guided setup included. No long-term commitment.</p>
        </div>

        <PilotShowcase />
      </section>

      <section className="pilot-proof" aria-label="Pilot benefits">
        <span><b>30 days</b> free pilot</span><span><b>1 dashboard</b> for daily operations</span><span><b>PC or tablet</b> recommended</span><span><b>Real support</b> during testing</span>
      </section>

      <section className="pilot-section" id="features">
        <div className="pilot-section-head"><p className="eyebrow">Built for busy venues</p><h2>From “Is Court 2 free?” to a confirmed booking.</h2><p>BoholPlay keeps the customer journey simple and gives owners the operational detail they need.</p></div>
        <div className="pilot-feature-grid">
          {features.map(({ icon: Icon, title, copy }) => <article key={title}><Icon size={22} /><h3>{title}</h3><p>{copy}</p></article>)}
        </div>
      </section>

      <section className="pilot-payments" id="payments">
        <div className="pilot-payments-copy">
          <p className="eyebrow">Flexible payment options</p>
          <h2>Let customers pay the way that works for your venue.</h2>
          <p>PayMongo online checkout is available for testing. More payment services and direct QR payment options are planned for a later release.</p>
          <span className="pilot-planned"><Check size={15} /> Your dashboard keeps paid and unpaid bookings easy to identify.</span>
        </div>
        <div className="pilot-payment-grid">
          <article><CreditCard size={22} /><div><strong>PayMongo</strong><span>Online checkout · test integration available</span></div><b className="pilot-status-live">Test ready</b></article>
          <article><QrCode size={22} /><div><strong>QR payments</strong><span>GCash, Maya, and participating bank apps</span></div><b>Planned</b></article>
          <article><Smartphone size={22} /><div><strong>Other payment services</strong><span>Additional e-wallet and online payment providers</span></div><b>Planned</b></article>
          <article><Banknote size={22} /><div><strong>Pay at the counter</strong><span>Staff can record and confirm an in-person payment</span></div><b className="pilot-status-live">Available</b></article>
        </div>
      </section>

      <section className="pilot-flow">
        <div><p className="eyebrow">A practical pilot</p><h2>Test it with real bookings, without a software bill.</h2></div>
        <ol>
          <li><b>01</b><span><strong>We configure your venue</strong>Courts, opening hours, price, payments, branding, and owner access.</span></li>
          <li><b>02</b><span><strong>Your team runs it for 30 days</strong>Use the customer booking page and owner dashboard during normal operations.</span></li>
          <li><b>03</b><span><strong>We review what worked</strong>Share staff and customer feedback, then decide whether BoholPlay fits your venue.</span></li>
        </ol>
      </section>

      <section className="pilot-audience">
        <div><p className="eyebrow">A good pilot venue</p><h2>You manage bookable courts and want a clearer daily flow.</h2></div>
        <ul><li><Check /> Pickleball, badminton, tennis, or multi-court sports venue</li><li><Check /> At least one staff member with a PC or tablet</li><li><Check /> Willing to use the system for real bookings and share feedback</li><li><Check /> Interested in online payments, QR check-in, or tournament tools</li></ul>
      </section>

      <section className="pilot-final" id="pilot">
        <ShieldCheck size={34} />
        <p className="eyebrow">30-day pilot · no software fee</p>
        <h2>Let your next booking run through BoholPlay.</h2>
        <p>Tell us about your venue. We’ll confirm whether it is a good pilot fit and guide the setup.</p>
        <PilotApplicationDialog label="Apply for the free pilot" primary />
      </section>

      <footer className="pilot-footer"><a href="/" className="pilot-logo" aria-label="BoholPlay home"><img src="/boholplay-logo-clean.png" alt="BoholPlay" /></a><p>Reservation and venue operations for active courts.</p><div><a href="/demo">Customer demo</a><a href="/owner/login">Owner dashboard</a><a href="/docs">Documentation</a></div><a className="pilot-powered" href="https://joma.kuncepto-portfolio.workers.dev/" target="_blank" rel="noreferrer" aria-label="Powered by Kuncepto"><span>Powered by</span><img src="/kuncepto-logo.webp" alt="Kuncepto" /></a></footer>
    </main>
  );
}
