'use client';

import { useEffect, useState } from 'react';

const slides = [
  { label: 'Live dashboard', eyebrow: 'Slide 1 of 3' },
  { label: 'Book from anywhere', eyebrow: 'Slide 2 of 3' },
  { label: 'Less waiting, more playing', eyebrow: 'Slide 3 of 3' },
];

export function PilotShowcase() {
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setReady(true), reduced ? 350 : 1900);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready || paused) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 5200);
    return () => window.clearInterval(timer);
  }, [ready, paused]);

  return (
    <div
      className="pilot-showcase"
      aria-roledescription="carousel"
      aria-label="BoholPlay product tour"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="pilot-showcase-stage" aria-live="polite">
        <section className={`pilot-showcase-slide ${active === 0 ? 'is-active' : ''}`} aria-hidden={active !== 0}>
          <div className="pilot-product" aria-label="BoholPlay venue dashboard preview">
            <div className="pilot-product-top"><span>BoholPlay</span><small>LIVE VENUE STATUS</small><b>OPEN</b></div>
            <div className="pilot-product-stats">
              <article><small>BOOKINGS TODAY</small><strong>12</strong><span>Across 5 courts</span></article>
              <article><small>EXPECTED TODAY</small><strong>₱4,250</strong><span>8 paid · 4 counter</span></article>
            </div>
            <div className="pilot-product-courts">
              <article><small>COURT 1</small><strong>Playing now</strong><span>6:00–7:00 PM</span><i>34 min remaining</i></article>
              <article><small>COURT 2</small><strong>Up next</strong><span>7:00–8:00 PM</span><i className="lime">Paid · Checked in</i></article>
              <article><small>COURT 3</small><strong>Available</strong><span>Until 8:00 PM</span><i className="available">Book now</i></article>
            </div>
          </div>
        </section>

        <section className={`pilot-showcase-slide ${active === 1 ? 'is-active' : ''}`} aria-hidden={active !== 1}>
          <figure className="pilot-photo-slide">
            <img src="/pilot-player-app.png" alt="Pickleball player showing the BoholPlay booking app on her phone" />
            <figcaption><small>BOOK FROM ANYWHERE</small><strong>Your next court is only a few taps away.</strong></figcaption>
          </figure>
        </section>

        <section className={`pilot-showcase-slide ${active === 2 ? 'is-active' : ''}`} aria-hidden={active !== 2}>
          <figure className="pilot-photo-slide">
            <img src="/pilot-player-waiting.png" alt="Pickleball player waiting for an available court" />
            <figcaption><small>LESS WAITING</small><strong>See availability before you arrive.</strong></figcaption>
          </figure>
        </section>
      </div>

    </div>
  );
}
