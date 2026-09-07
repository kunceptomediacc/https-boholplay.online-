'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';

type Step = { title: string; body: string; target?: string; href?: string };
const tutorials: Record<string, Step[]> = {
  '/owner': [
    {
      title: 'Welcome to the BoholPlay demo',
      body: 'Start with Venue settings. Set the number of courts, opening time, closing time, and hourly price before accepting bookings.',
      href: '/owner/settings',
    },
    {
      title: 'Today’s overview',
      body: 'Monitor customers booked today, court count, expected daily amount, and live venue status.',
      target: '.owner-stats',
    },
    {
      title: 'Walk-in booking',
      body: 'Add customers who arrive without booking online. Occupied courts and overlapping times are blocked automatically.',
      target: '.walkin-card',
    },
    {
      title: 'Activities',
      body: 'See trainer availability, active promotions, and tournament progress in one place.',
      target: '.activities-status',
    },
    {
      title: 'Court availability',
      body: 'Switch between daily and monthly views to see available and occupied schedules.',
      target: '.court-schedule',
    },
    {
      title: 'Playing queue',
      body: 'Manage reminders, calls, messages, payment, check-in, no-show, and completion for each customer.',
      target: '.booking-history-card',
    },
  ],
  '/owner/settings': [
    {
      title: 'Courts and operating hours',
      body: 'Enter how many courts the venue has, then set opening and closing time. Saving updates every booking schedule.',
      target: '.venue-operation-controls',
    },
    {
      title: 'Maintenance',
      body: 'Block one or more courts for a selected date, start time, and duration.',
      target: '.maintenance-settings',
    },
    {
      title: 'Bulk bookings',
      body: 'Reserve several courts for one customer while conflict checks protect existing reservations.',
      target: '.bulk-booking-settings',
    },
    {
      title: 'Pricing',
      body: 'Set the hourly court price used for new bookings and earnings estimates.',
      target: '.venue-price-setting',
    },
    {
      title: 'Trainers',
      body: 'Add trainers, phone numbers, individual available dates, and working times.',
      target: '#trainers',
    },
    {
      title: 'Promotions',
      body: 'Create discount codes, usage limits, expiry dates, and customer restrictions.',
      target: '#promotions',
    },
  ],
  '/owner/general-settings': [
    {
      title: 'Branding',
      body: 'Upload a logo and choose a preset or custom primary and accent colors.',
      target: '.brand-settings-card',
    },
    {
      title: 'System and integrations',
      body: 'Control auto-refresh and test Facebook, PayMongo, API, and webhook connections.',
      target: '.general-settings-card:nth-child(2)',
    },
    {
      title: 'Reports',
      body: 'Submit bugs, payment concerns, booking issues, or feature requests.',
      target: '.general-settings-card:nth-child(3)',
    },
    {
      title: 'Help and licensing',
      body: 'Open FAQs and documentation, then review or activate the venue license.',
      target: '.resource-card',
    },
  ],
  '/owner/tournaments': [
    {
      title: 'Tournament details',
      body: 'Choose tournament type, division, format, entries, schedule, courts, registration, and prizes.',
      target: '.tournament-form',
    },
    {
      title: 'Pot money',
      body: 'Review registration income less court cost and the suggested 1st, 2nd, and 3rd prizes.',
      target: '.pot-card',
    },
    {
      title: 'Bracket controls',
      body: 'Publish the event, manage registrations, and record Winner, Win by default, or Disqualified for every match.',
      target: '.tournament-list',
    },
  ],
  '/owner/finance': [
    {
      title: 'Finance ranges',
      body: 'Switch between today, week, and month to compare venue earnings.',
      target: '.finance-range',
    },
    {
      title: 'Performance',
      body: 'Review total earnings plus the strongest and weakest periods.',
      target: '.finance-stats',
    },
    {
      title: 'Earnings graph',
      body: 'Use the chart to spot busy and quiet periods for pricing and promotions.',
      target: '.finance-chart-card',
    },
  ],
  '/owner/check-in': [
    {
      title: 'QR check-in',
      body: 'Allow camera access, point it at the customer QR, verify the booking, then confirm arrival.',
      target: '.qr-scanner-shell',
    },
  ],
};

export function OwnerTutorial() {
  const pathname = usePathname();
  const steps = useMemo(() => tutorials[pathname] ?? [], [pathname]);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [demoNotice, setDemoNotice] = useState('');
  useEffect(() => {
    if (pathname === '/owner/login') return;
    const key = `boholplay-tutorial-${pathname}`;
    if (!localStorage.getItem(key)) {
      setStep(0);
      setOpen(true);
    }
    if (pathname === '/owner') {
      fetch('/api/owner/demo', { method: 'POST' })
        .then((response) =>
          response.json().then((data) => ({ response, data })),
        )
        .then(({ response, data }) => {
          if (response.ok)
            setDemoNotice(
              data.alreadySeeded
                ? '10 demo customers ready'
                : `${data.created} demo bookings created`,
            );
          else setDemoNotice(data.error ?? 'Demo data needs attention');
        })
        .catch(() => undefined);
    }
  }, [pathname]);
  useEffect(() => {
    if (!open || !steps[step]?.target) return;
    document
      .querySelector(steps[step].target!)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [open, step, steps]);
  if (pathname === '/owner/login' || !steps.length) return null;
  const current = steps[step];
  function close() {
    localStorage.setItem(`boholplay-tutorial-${pathname}`, 'done');
    setOpen(false);
  }
  return (
    <>
      <div className="demo-mode-tools">
        <span>DEMO MODE</span>
        {demoNotice && <small>{demoNotice}</small>}
        <button
          onClick={() => {
            setStep(0);
            setOpen(true);
          }}
        >
          Tutorial
        </button>
      </div>
      {open && (
        <div
          className="tutorial-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Page tutorial"
        >
          <section className="tutorial-card">
            <button
              className="tutorial-close"
              aria-label="Close tutorial"
              onClick={close}
            >
              ×
            </button>
            <p className="eyebrow">
              Tutorial · {step + 1} of {steps.length}
            </p>
            <h2>{current.title}</h2>
            <p>{current.body}</p>
            <div>
              {step > 0 && (
                <button onClick={() => setStep(step - 1)}>Back</button>
              )}
              {current.href && (
                <a href={current.href}>Open Venue settings first</a>
              )}
              {step < steps.length - 1 ? (
                <button onClick={() => setStep(step + 1)}>Next</button>
              ) : (
                <button onClick={close}>Finish</button>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
