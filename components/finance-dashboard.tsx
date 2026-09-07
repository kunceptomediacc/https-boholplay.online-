'use client';

import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BarChart3, Wallet } from 'lucide-react';

type Booking = {
  id: string;
  bookingDate: string;
  startTime: string;
  durationHours: number;
  totalCentavos: number;
  status: string;
  paymentStatus: 'paid' | 'unpaid';
  playerEmail: string;
};
type Range = 'today' | 'week' | 'month';
const money = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
});
const reportDate = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'Asia/Manila',
});
const manilaNow = () => new Date(Date.now() + 8 * 60 * 60 * 1000);
const manilaToday = () => manilaNow().toISOString().slice(0, 10);
const dayKey = (date: Date) =>
  new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
const startMinute = (booking: Booking) => {
  const [hour, minute] = booking.startTime.split(':').map(Number);
  return hour * 60 + minute;
};

export function FinanceDashboard({ bookings }: { bookings: Booking[] }) {
  const [range, setRange] = useState<Range>('week');
  const today = manilaToday();
  const current = manilaNow();
  const currentMinutes = current.getUTCHours() * 60 + current.getUTCMinutes();
  const paid = useMemo(
    () =>
      bookings.filter(
        (booking) =>
          booking.paymentStatus === 'paid' &&
          ['confirmed', 'checked_in', 'completed'].includes(booking.status) &&
          booking.playerEmail !== 'Venue maintenance',
      ),
    [bookings],
  );
  const points = useMemo(() => {
    if (range === 'today')
      return Array.from({ length: 24 }, (_, hour) => ({
        label: `${hour > 12 ? hour - 12 || 12 : hour || 12}${hour >= 12 ? 'p' : 'a'}`,
        value: paid
          .filter(
            (item) =>
              item.bookingDate === today &&
              Number(item.startTime.slice(0, 2)) === hour,
          )
          .reduce((sum, item) => sum + item.totalCentavos, 0),
      }));
    const days = range === 'week' ? 7 : 30;
    return Array.from({ length: days }, (_, index) => {
      const date = new Date(Date.now() - (days - 1 - index) * 86400000),
        key = dayKey(date);
      return {
        label:
          range === 'week'
            ? new Intl.DateTimeFormat('en-PH', {
                weekday: 'short',
                timeZone: 'Asia/Manila',
              }).format(date)
            : String(Number(key.slice(-2))),
        value: paid
          .filter((item) => item.bookingDate === key)
          .reduce((sum, item) => sum + item.totalCentavos, 0),
      };
    });
  }, [paid, range, today]);
  const total = points.reduce((sum, point) => sum + point.value, 0),
    peak = Math.max(1, ...points.map((point) => point.value));
  const positive = points.filter((point) => point.value > 0);
  const strongest = positive.reduce(
    (best, point) => (point.value > best.value ? point : best),
    positive[0] ?? { label: 'None', value: 0 },
  );
  const weakest = positive.reduce(
    (best, point) => (point.value < best.value ? point : best),
    positive[0] ?? { label: 'None', value: 0 },
  );
  const closeoutReports = useMemo(() => {
    const dates = [...new Set(bookings.map((booking) => booking.bookingDate))]
      .filter((date) => date <= today)
      .sort()
      .reverse();
    return dates
      .map((date) => {
        const dayBookings = bookings.filter(
          (booking) =>
            booking.bookingDate === date &&
            booking.playerEmail !== 'Venue maintenance',
        );
        const open = dayBookings.some(
          (booking) =>
            ['confirmed', 'checked_in'].includes(booking.status) &&
            date === today &&
            startMinute(booking) + booking.durationHours * 60 > currentMinutes,
        );
        return {
          date,
          ready: !open,
          reservations: dayBookings.length,
          completed: dayBookings.filter(
            (booking) =>
              booking.status === 'completed' ||
              date < today ||
              startMinute(booking) + booking.durationHours * 60 <=
                currentMinutes,
          ).length,
          exceptions: dayBookings.filter((booking) =>
            ['cancelled', 'no_show'].includes(booking.status),
          ).length,
          unpaid: dayBookings.filter(
            (booking) => booking.paymentStatus === 'unpaid',
          ).length,
          paidTotal: dayBookings
            .filter((booking) => booking.paymentStatus === 'paid')
            .reduce((sum, booking) => sum + booking.totalCentavos, 0),
        };
      })
      .slice(0, 14);
  }, [bookings, currentMinutes, today]);

  return (
    <main className="finance-shell">
      <header>
        <div>
          <a className="wordmark" href="/owner">
            Bohol<span>Play</span>
          </a>
          <p className="eyebrow">Owner finance</p>
          <h1>Earnings overview</h1>
          <p>Paid court bookings only · Tagbilaran time</p>
        </div>
        <a className="finance-back" href="/owner">
          Return to dashboard
        </a>
      </header>
      <div className="finance-range">
        {(['today', 'week', 'month'] as Range[]).map((item) => (
          <button
            className={range === item ? 'active' : ''}
            onClick={() => setRange(item)}
            key={item}
          >
            {item[0].toUpperCase() + item.slice(1)}
          </button>
        ))}
      </div>
      <section className="finance-stats">
        <article>
          <Wallet />
          <span>{range} earnings</span>
          <strong>{money.format(total / 100)}</strong>
        </article>
        <article className="strong">
          <ArrowUpRight />
          <span>Strongest period</span>
          <strong>{strongest.label}</strong>
          <small>{money.format(strongest.value / 100)}</small>
        </article>
        <article className="weak">
          <ArrowDownRight />
          <span>Weakest earning period</span>
          <strong>{weakest.label}</strong>
          <small>{money.format(weakest.value / 100)}</small>
        </article>
      </section>
      <section className="finance-chart-card">
        <div>
          <BarChart3 />
          <div>
            <p className="eyebrow">Revenue graph</p>
            <h2>
              {range === 'today'
                ? 'Hourly'
                : range === 'week'
                  ? 'Daily this week'
                  : 'Daily this month'}{' '}
              earnings
            </h2>
          </div>
        </div>
        <div className={`finance-chart ${range}`}>
          {points.map((point) => (
            <div
              className="finance-bar-column"
              key={point.label}
              title={`${point.label}: ${money.format(point.value / 100)}`}
            >
              <span>{point.value ? money.format(point.value / 100) : ''}</span>
              <div className="finance-bar-track">
                <i
                  style={{
                    height: `${Math.max(point.value ? 8 : 0, (point.value / peak) * 100)}%`,
                  }}
                />
              </div>
              <b>{point.label}</b>
            </div>
          ))}
        </div>
      </section>
      <section className="finance-closeout-card">
        <div>
          <p className="eyebrow">Daily closeout</p>
          <h2>Completed-day reports</h2>
          <p>
            Reports become ready after every reservation for the day has
            finished.
          </p>
        </div>
        <div className="finance-closeout-list">
          {closeoutReports.map((report) => (
            <article
              className={report.ready ? 'ready' : 'pending'}
              key={report.date}
            >
              <div>
                <strong>
                  {reportDate.format(new Date(`${report.date}T12:00:00+08:00`))}
                </strong>
                <span>
                  {report.ready ? 'Report ready' : 'Sessions still active'}
                </span>
              </div>
              <dl>
                <div>
                  <dt>Bookings</dt>
                  <dd>{report.reservations}</dd>
                </div>
                <div>
                  <dt>Completed</dt>
                  <dd>{report.completed}</dd>
                </div>
                <div>
                  <dt>Cancelled / no-show</dt>
                  <dd>{report.exceptions}</dd>
                </div>
                <div>
                  <dt>Unpaid records</dt>
                  <dd>{report.unpaid}</dd>
                </div>
                <div>
                  <dt>Collected</dt>
                  <dd>{money.format(report.paidTotal / 100)}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
