'use client';

import { useEffect, useState } from 'react';

export function PilotMotion() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const page = document.querySelector<HTMLElement>('.pilot-page');
    if (!page) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loadTimer = window.setTimeout(() => setLoading(false), reduced ? 350 : 1650);
    if (reduced) return () => window.clearTimeout(loadTimer);

    const selectors = [
      '.pilot-nav > *', '.pilot-hero-copy > *', '.pilot-showcase', '.pilot-proof > *',
      '.pilot-section-head > *', '.pilot-feature-grid > *', '.pilot-payments > *',
      '.pilot-flow > *', '.pilot-audience > *', '.pilot-final > *', '.pilot-footer > *',
    ];
    const pieces = Array.from(page.querySelectorAll<HTMLElement>(selectors.join(',')));
    pieces.forEach((piece, index) => {
      piece.dataset.pilotFall = '';
      piece.style.setProperty('--fall-delay', `${Math.min(index * 12, 210)}ms`);
      piece.style.setProperty('--wrong-x', `${((index % 5) - 2) * 34}px`);
      piece.style.setProperty('--wrong-y', `${20 + (index % 4) * 13}px`);
      piece.style.setProperty('--wrong-r', `${((index % 7) - 3) * 3.5}deg`);
      piece.style.setProperty('--shuffle-x', `${((index % 3) - 1) * 17}px`);
      piece.style.setProperty('--shuffle-r', `${((index % 5) - 2) * 1.8}deg`);
    });

    let played = false;
    const tumble = () => {
      if (played || loading || document.querySelector('[data-slot="dialog-content"]')) return;
      played = true;
      page.classList.add('pilot-gravity-joke');
      window.setTimeout(() => page.classList.add('pilot-wrong-place'), 820);
      window.setTimeout(() => page.classList.add('pilot-shuffling'), 1550);
      window.setTimeout(() => page.classList.add('pilot-all-fixed'), 2250);
      window.setTimeout(() => page.classList.remove('pilot-gravity-joke', 'pilot-wrong-place', 'pilot-shuffling', 'pilot-all-fixed'), 3100);
      window.removeEventListener('scroll', tumble);
    };
    window.addEventListener('scroll', tumble, { passive: true });
    return () => { window.clearTimeout(loadTimer); window.removeEventListener('scroll', tumble); };
  }, [loading]);

  return <>
    {loading && <div className="pilot-preloader" role="status" aria-live="polite">
      <div className="pilot-preloader-banner">
        <img src="/boholplay-logo-clean.png" alt="BoholPlay" />
        <p>Less booking chaos. More time on court.</p>
        <span><i /> Warming up the courts…</span>
      </div>
    </div>}
    <div className="pilot-oops" aria-hidden="true"><span className="oops-fall">Gravity check!</span><span className="oops-wrong">Nope, not there…</span><span className="oops-shuffle">Everybody shuffle!</span><span className="oops-fixed">Perfect. Act natural.</span></div>
  </>;
}
