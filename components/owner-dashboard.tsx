'use client';
import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CircleDollarSign, LogOut, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Booking = {
  id: string;
  playerName: string | null;
  playerEmail: string;
  playerMobile: string | null;
  bookingDate: string;
  startTime: string;
  durationHours: number;
  totalCentavos: number;
  courtNumber: number | null;
  preferredCourtNumber: number | null;
  status: string;
  paymentStatus: 'paid' | 'unpaid';
  createdAt: string;
};
type BookingMessage = {
  id: string;
  bookingId: string;
  sender: 'owner' | 'customer';
  body: string;
  category?: 'day_before' | 'two_hours' | null;
  createdAt: string;
  playerName: string;
};
const money = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
});
const dateTime = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
});
const scheduleDateLabel = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
const monthLabel = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  month: 'long',
  year: 'numeric',
});
const todayManila = (offsetDays = 0) =>
  new Date(Date.now() + 8 * 60 * 60 * 1000 + offsetDays * 86400000)
    .toISOString()
    .slice(0, 10);
const manilaMinutes = () => {
  const date = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return date.getUTCHours() * 60 + date.getUTCMinutes();
};
const startMinutes = (b: Booking) =>
  Number(b.startTime.slice(0, 2)) * 60 + Number(b.startTime.slice(3, 5));
function endTime(b: Booking) {
  return `${String(Math.floor((startMinutes(b) + b.durationHours * 60) / 60)).padStart(2, '0')}:00`;
}
function formatMinutes(value: number) {
  const hours = Math.floor(value / 60),
    minutes = value % 60;
  return hours ? `${hours}h${minutes ? ` ${minutes}m` : ''}` : `${minutes}m`;
}
function countdown(b: Booking, now: number) {
  const start = startMinutes(b),
    end = start + b.durationHours * 60;
  if (now < start) return `Starts in ${formatMinutes(start - now)}`;
  if (now < end) return `${formatMinutes(end - now)} remaining`;
  return 'Booking time ended';
}
function hourLabel(hour: number) {
  const start = hour > 12 ? hour - 12 : hour,
    end = hour + 1 > 12 ? hour + 1 - 12 : hour + 1;
  return `${start}:00–${end}:00 PM`;
}
function shiftMonth(date: string, amount: number) {
  const [year, month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + amount, 1))
    .toISOString()
    .slice(0, 10);
}
const initialScheduleDate = () =>
  manilaMinutes() >= 22 * 60 ? todayManila(1) : todayManila();

export function OwnerDashboard({ userEmail }: { userEmail: string }) {
  const [bookings, setBookings] = useState<Booking[]>([]),
    [courtCount, setCourtCount] = useState(1),
    [now, setNow] = useState(manilaMinutes()),
    [clock, setClock] = useState(Date.now());
  const [messages, setMessages] = useState<BookingMessage[]>([]);
  const [contactDialog, setContactDialog] = useState<{
      mode: 'remind' | 'call' | 'message';
      booking: Booking;
      body: string;
    } | null>(null),
    [sendingContact, setSendingContact] = useState(false);
  const [saved, setSaved] = useState(false),
    [notice, setNotice] = useState(''),
    [loading, setLoading] = useState(true);
  const [scheduleDate, setScheduleDate] = useState(initialScheduleDate);
  const [scheduleMode, setScheduleMode] = useState<'daily' | 'monthly'>(
      'daily',
    ),
    [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [queueDate, setQueueDate] = useState(todayManila);
  const [operations, setOperations] = useState({
    opensAt: '17:00',
    closesAt: '22:00',
  });
  const [pricePesos, setPricePesos] = useState(250);
  const [maintenance, setMaintenance] = useState({
      bookingDate: todayManila(),
      startTime: '17:00',
      courtCount: 1,
      durationHours: 1,
    }),
    [savingMaintenance, setSavingMaintenance] = useState(false);
  const [bulk, setBulk] = useState({
      playerName: '',
      bookingDate: todayManila(),
      startTime: '17:00',
      courtCount: 1,
      durationHours: 1,
      paymentStatus: 'unpaid' as 'paid' | 'unpaid',
    }),
    [savingBulk, setSavingBulk] = useState(false);
  const [walkIn, setWalkIn] = useState({
      playerName: '',
      bookingDate: initialScheduleDate(),
      courtNumber: 1,
      startTime: '17:00',
      durationHours: 1,
      paymentStatus: 'unpaid' as 'paid' | 'unpaid',
    }),
    [addingWalkIn, setAddingWalkIn] = useState(false);
  const load = useCallback(async () => {
    const [bookingResponse, messageResponse] = await Promise.all([
      fetch('/api/owner/bookings', { cache: 'no-store' }),
      fetch('/api/messages', { cache: 'no-store' }),
    ]);
    const data = await bookingResponse.json(),
      messageData = await messageResponse.json();
    setBookings(data.bookings ?? []);
    setMessages(messageData.messages ?? []);
    setCourtCount(data.venue?.courtCount ?? 1);
    if (data.venue) {
      setOperations({
        opensAt: data.venue.opensAt,
        closesAt: data.venue.closesAt,
      });
      setPricePesos(data.venue.priceCentavos / 100);
    }
    setLoading(false);
  }, []);
  useEffect(() => {
    load();
    const refresh = setInterval(load, 30000);
    const clockTimer = setInterval(() => {
      setNow(manilaMinutes());
      setClock(Date.now());
    }, 1000);
    return () => {
      clearInterval(refresh);
      clearInterval(clockTimer);
    };
  }, [load]);
  async function decide(
    id: string,
    status: 'confirmed' | 'rejected' | 'checked_in' | 'completed' | 'no_show',
  ) {
    setNotice('');
    const response = await fetch('/api/owner/bookings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error ?? 'Unable to update booking.');
      return;
    }
    const messages = {
      confirmed: `Booking assigned to Court ${data.courtNumber}.`,
      rejected: 'Booking rejected.',
      checked_in: 'Customer checked in.',
      completed: 'Booking completed.',
      no_show: 'Booking marked as a no-show.',
    };
    setNotice(messages[status]);
    await load();
  }
  async function changePayment(id: string, paymentStatus: 'paid' | 'unpaid') {
    setNotice('');
    const response = await fetch('/api/owner/bookings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, paymentStatus }),
    });
    const data = await response.json();
    setNotice(
      response.ok
        ? `Payment marked ${paymentStatus}.`
        : (data.error ?? 'Unable to update payment.'),
    );
    await load();
  }
  async function saveCourtCount() {
    setSaved(false);
    setNotice('');
    const response = await fetch('/api/owner/bookings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ courtCount }),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error ?? 'Unable to save court count.');
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  }
  async function saveOperations() {
    setSaved(false);
    setNotice('');
    const response = await fetch('/api/owner/bookings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(operations),
    });
    const data = await response.json();
    if (!response.ok) {
      setNotice(data.error ?? 'Unable to save operating hours.');
      return;
    }
    setNotice(
      'Operating hours saved. Booking schedules updated automatically.',
    );
    setSaved(true);
    await load();
    setTimeout(() => setSaved(false), 2200);
  }
  async function savePrice() {
    setNotice('');
    const response = await fetch('/api/owner/bookings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ priceCentavos: Math.round(pricePesos * 100) }),
    });
    const data = await response.json();
    setNotice(
      response.ok
        ? `Hourly price saved at ${money.format(pricePesos)}.`
        : (data.error ?? 'Unable to save hourly price.'),
    );
    if (response.ok) await load();
  }
  async function addWalkIn() {
    setAddingWalkIn(true);
    setNotice('');
    const response = await fetch('/api/owner/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(walkIn),
    });
    const data = await response.json();
    setAddingWalkIn(false);
    if (!response.ok) {
      setNotice(data.error ?? 'Unable to add walk-in.');
      return;
    }
    setNotice(`Walk-in added to Court ${data.courtNumber}.`);
    setWalkIn((current) => ({ ...current, playerName: '' }));
    await load();
  }
  async function scheduleMaintenance() {
    setSavingMaintenance(true);
    setNotice('');
    const response = await fetch('/api/owner/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'maintenance', ...maintenance }),
    });
    const data = await response.json();
    setSavingMaintenance(false);
    if (!response.ok) {
      setNotice(data.error ?? 'Unable to schedule maintenance.');
      return;
    }
    setNotice(
      `Maintenance scheduled on Courts ${data.courtNumbers.join(', ')}.`,
    );
    setScheduleDate(maintenance.bookingDate);
    await load();
  }
  async function createBulk() {
    setSavingBulk(true);
    setNotice('');
    const response = await fetch('/api/owner/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'bulk', ...bulk }),
    });
    const data = await response.json();
    setSavingBulk(false);
    if (!response.ok) {
      setNotice(data.error ?? 'Unable to create bulk booking.');
      return;
    }
    setNotice(
      `Bulk booking confirmed on Courts ${data.courtNumbers.join(', ')} for ${money.format(data.totalCentavos / 100)}.`,
    );
    setScheduleDate(bulk.bookingDate);
    setBulk((current) => ({ ...current, playerName: '' }));
    await load();
  }
  function openContact(booking: Booking, mode: 'remind' | 'call' | 'message') {
    const body =
      mode === 'remind'
        ? `Reminder: Your Court ${booking.courtNumber} booking is on ${booking.bookingDate} at ${booking.startTime}. Please arrive before your schedule.`
        : mode === 'message'
          ? `Follow-up: Your game on Court ${booking.courtNumber} starts in 30 minutes at ${booking.startTime}. Please let us know if you are on the way.`
          : '';
    setContactDialog({ mode, booking, body });
  }
  async function sendContact() {
    if (
      !contactDialog ||
      contactDialog.mode === 'call' ||
      !contactDialog.body.trim()
    )
      return;
    setSendingContact(true);
    const response = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        bookingId: contactDialog.booking.id,
        body: contactDialog.body.trim(),
      }),
    });
    const data = await response.json();
    setSendingContact(false);
    setNotice(
      response.ok
        ? contactDialog.mode === 'remind'
          ? 'Reminder sent to customer inbox.'
          : 'Message sent to customer inbox.'
        : (data.error ?? 'Unable to send message.'),
    );
    if (response.ok) setContactDialog(null);
    await load();
  }
  const active = bookings.filter((b) =>
    ['confirmed', 'checked_in'].includes(b.status),
  );
  const courts = Array.from({ length: courtCount }, (_, index) => index + 1),
    today = todayManila();
  const openingMinutes = Number(operations.opensAt.slice(0, 2)) * 60,
    closingMinutes = Number(operations.closesAt.slice(0, 2)) * 60;
  const venueClosed = now < openingMinutes || now >= closingMinutes;
  const displayedScheduleDate = scheduleDateLabel.format(
    new Date(`${scheduleDate}T12:00:00+08:00`),
  );
  const scheduleBookings = bookings.filter(
    (b) =>
      b.bookingDate === scheduleDate &&
      b.courtNumber &&
      ['confirmed', 'checked_in', 'completed'].includes(b.status),
  );
  const scheduleHours = Array.from(
    { length: Math.max(0, (closingMinutes - openingMinutes) / 60) },
    (_, index) => openingMinutes / 60 + index,
  );
  const [calendarYear, calendarMonth] = scheduleDate.split('-').map(Number),
    daysInMonth = new Date(
      Date.UTC(calendarYear, calendarMonth, 0),
    ).getUTCDate(),
    firstWeekday = new Date(
      Date.UTC(calendarYear, calendarMonth - 1, 1),
    ).getUTCDay();
  const calendarDays = Array.from(
    { length: daysInMonth },
    (_, index) =>
      `${scheduleDate.slice(0, 7)}-${String(index + 1).padStart(2, '0')}`,
  );
  const dailyCapacity = courtCount * scheduleHours.length;
  const bookedHours = (date: string) =>
    bookings
      .filter(
        (b) =>
          b.bookingDate === date &&
          b.courtNumber &&
          ['confirmed', 'checked_in', 'completed'].includes(b.status),
      )
      .reduce((total, b) => total + b.durationHours, 0);
  const bookingsForDate = (date: string) =>
    bookings.filter(
      (b) =>
        b.bookingDate === date &&
        b.courtNumber &&
        ['confirmed', 'checked_in', 'completed'].includes(b.status),
    );
  const queue = bookings
    .filter(
      (b) =>
        b.bookingDate === queueDate &&
        b.playerEmail !== 'Venue maintenance' &&
        ['confirmed', 'checked_in'].includes(b.status),
    )
    .sort(
      (a, b) =>
        startMinutes(a) - startMinutes(b) ||
        (a.courtNumber ?? 99) - (b.courtNumber ?? 99),
    );
  const notificationStage = (bookingId: string) =>
    messages.some(
      (message) =>
        message.bookingId === bookingId && message.category === 'two_hours',
    )
      ? 'two-hours'
      : messages.some(
            (message) =>
              message.bookingId === bookingId &&
              message.category === 'day_before',
          )
        ? 'day-before'
        : 'waiting';
  const operationOptions = Array.from(
    { length: 19 },
    (_, index) => `${String(index + 5).padStart(2, '0')}:00`,
  );
  const maximumBookingDate = todayManila(30);
  const expected = bookings
    .filter(
      (b) =>
        b.bookingDate === today &&
        ['confirmed', 'checked_in', 'completed'].includes(b.status),
    )
    .reduce((sum, b) => sum + b.totalCentavos, 0);
  const customersBookedToday = new Set(
    bookings
      .filter(
        (b) =>
          b.bookingDate === today &&
          b.playerEmail !== 'Venue maintenance' &&
          ['confirmed', 'checked_in', 'completed'].includes(b.status),
      )
      .map((b) => b.playerEmail),
  ).size;
  const liveDate = now >= closingMinutes ? todayManila(1) : today;
  const displayedLiveDate = scheduleDateLabel.format(
    new Date(`${liveDate}T12:00:00+08:00`),
  );
  const courtBooking = (number: number) =>
    active
      .filter(
        (b) =>
          b.courtNumber === number &&
          b.bookingDate === liveDate &&
          (liveDate !== today || startMinutes(b) + b.durationHours * 60 > now),
      )
      .sort((a, b) => startMinutes(a) - startMinutes(b))[0];
  return (
    <main className="owner-shell">
      <aside className="owner-sidebar">
        <a className="wordmark light" href="/">
          Bohol<span>Play</span>
        </a>
        <p>Tagbilaran Pickleball Court</p>
        <nav>
          <a className="active" href="#overview">
            Overview
          </a>
          <a href="#venue-settings">Venue settings</a>
          <a href="#schedule">Court schedule</a>
          <a href="#queue">Playing queue</a>
          <a href="/owner/tournaments">Tournament</a>
          <a href="/owner/tournaments#brackets">↳ Brackets</a>
          <a href="/owner/finance" target="_blank" rel="noreferrer">
            Finance ↗
          </a>
        </nav>
        <a className="owner-signout" href="/api/owner/logout">
          <LogOut /> Sign out
        </a>
      </aside>
      <section className="owner-content">
        <header id="overview">
          <div>
            <p className="eyebrow">Venue owner dashboard</p>
            <h1>Today’s overview</h1>
            <time
              className="owner-live-time"
              dateTime={new Date(clock).toISOString()}
            >
              {dateTime.format(clock)} · Tagbilaran time
            </time>
          </div>
          <span className="owner-email">{userEmail}</span>
        </header>
        <div className="owner-stats">
          <article>
            <CalendarClock />
            <strong>{customersBookedToday}</strong>
            <span>Customers booked today</span>
          </article>
          <article>
            <MapPin />
            <strong>{courtCount}</strong>
            <span>Pickleball courts</span>
          </article>
          <article>
            <CircleDollarSign />
            <strong>{money.format(expected / 100)}</strong>
            <span>Today’s expected amount</span>
          </article>
        </div>
        {notice && (
          <div className="owner-notice" role="status">
            {notice}
          </div>
        )}
        <section className="owner-card owner-live-courts" id="schedule">
          <div className="owner-live-heading">
            <div>
              <p className="eyebrow">Live court status</p>
              <h2>{venueClosed ? 'Next court schedule' : 'Today’s courts'}</h2>
              <time dateTime={liveDate}>{displayedLiveDate}</time>
            </div>
            <span>
              {now < openingMinutes
                ? `Venue opens at ${operations.opensAt}`
                : now >= closingMinutes
                  ? `Today closed · Showing ${liveDate}`
                  : `Open until ${operations.closesAt} · Updates automatically`}
            </span>
          </div>
          <div className="owner-live-grid">
            {courts.map((number) => {
              const booking = courtBooking(number);
              const playing =
                !venueClosed && booking && now >= startMinutes(booking);
              return (
                <article
                  className={booking ? 'occupied' : 'available'}
                  key={number}
                >
                  <div className="live-court-title">
                    <span>Court</span>
                    <strong>{number}</strong>
                    <b>
                      {booking
                        ? playing
                          ? 'Playing now'
                          : 'Confirmed'
                        : 'Available'}
                    </b>
                  </div>
                  {booking ? (
                    <div className="live-booking-detail">
                      <strong>
                        {booking.playerName ?? booking.playerEmail}
                      </strong>
                      <span>
                        {booking.startTime}–{endTime(booking)} ·{' '}
                        {booking.durationHours}{' '}
                        {booking.durationHours === 1 ? 'hour' : 'hours'}
                      </span>
                      <em>
                        {liveDate === today
                          ? countdown(booking, now)
                          : 'Scheduled tomorrow'}
                      </em>
                      <button
                        className={`payment-chip ${booking.paymentStatus}`}
                        onClick={() =>
                          changePayment(
                            booking.id,
                            booking.paymentStatus === 'paid'
                              ? 'unpaid'
                              : 'paid',
                          )
                        }
                      >
                        {booking.paymentStatus === 'paid'
                          ? 'Paid ✓'
                          : 'Unpaid · Mark paid'}
                      </button>
                    </div>
                  ) : (
                    <p>
                      Open during {operations.opensAt}–{operations.closesAt}.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
        <section className="owner-card walkin-card">
          <div>
            <p className="eyebrow">Front desk</p>
            <h2>Add a walk-in</h2>
            <p>
              Creates a confirmed booking only when the selected court and
              schedule are free.
            </p>
          </div>
          <div className="walkin-form">
            <label>
              Customer name
              <Input
                value={walkIn.playerName}
                maxLength={80}
                placeholder="e.g. Juan Dela Cruz"
                onChange={(event) =>
                  setWalkIn({ ...walkIn, playerName: event.target.value })
                }
              />
            </label>
            <label>
              Date
              <Input
                type="date"
                min={today}
                value={walkIn.bookingDate}
                onChange={(event) => {
                  setWalkIn({ ...walkIn, bookingDate: event.target.value });
                  setScheduleDate(event.target.value);
                }}
              />
            </label>
            <label>
              Court
              <select
                value={walkIn.courtNumber}
                onChange={(event) =>
                  setWalkIn({
                    ...walkIn,
                    courtNumber: Number(event.target.value),
                  })
                }
              >
                {courts.map((number) => (
                  <option key={number} value={number}>
                    Court {number}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Start time
              <select
                value={walkIn.startTime}
                onChange={(event) =>
                  setWalkIn({ ...walkIn, startTime: event.target.value })
                }
              >
                {['17:00', '18:00', '19:00', '20:00', '21:00'].map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Duration
              <select
                value={walkIn.durationHours}
                onChange={(event) =>
                  setWalkIn({
                    ...walkIn,
                    durationHours: Number(event.target.value),
                  })
                }
              >
                {[1, 2, 3].map((hours) => (
                  <option key={hours} value={hours}>
                    {hours} {hours === 1 ? 'hour' : 'hours'}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Payment
              <select
                value={walkIn.paymentStatus}
                onChange={(event) =>
                  setWalkIn({
                    ...walkIn,
                    paymentStatus: event.target.value as 'paid' | 'unpaid',
                  })
                }
              >
                <option value="unpaid">Unpaid</option>
                <option value="paid">Paid</option>
              </select>
            </label>
            <Button
              disabled={!walkIn.playerName.trim() || addingWalkIn}
              onClick={addWalkIn}
            >
              {addingWalkIn ? 'Checking schedule…' : 'Add walk-in'}
            </Button>
          </div>
        </section>
        <section
          className="owner-card venue-settings venue-settings-group"
          id="venue-settings"
        >
          <div className="venue-settings-intro">
            <p className="eyebrow">Venue settings & operations</p>
            <h2>Manage the venue</h2>
            <p>
              Configure courts, operating hours, maintenance, and bulk
              reservations in one place.
            </p>
          </div>
          <div className="venue-settings-sections">
            <section>
              <h3>Courts and operating hours</h3>
              <div className="venue-operation-controls">
                <div className="court-count-control">
                  <label htmlFor="court-count">Total courts</label>
                  <Input
                    id="court-count"
                    type="number"
                    min={1}
                    max={20}
                    value={courtCount}
                    onChange={(event) =>
                      setCourtCount(
                        Math.min(
                          20,
                          Math.max(1, Number(event.target.value) || 1),
                        ),
                      )
                    }
                  />
                  <Button onClick={saveCourtCount}>Save courts</Button>
                </div>
                <div className="operation-time-control">
                  <label>
                    Opening time
                    <select
                      value={operations.opensAt}
                      onChange={(event) =>
                        setOperations({
                          ...operations,
                          opensAt: event.target.value,
                        })
                      }
                    >
                      {operationOptions.slice(0, -1).map((time) => (
                        <option key={time} value={time}>
                          {time}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Closing time
                    <select
                      value={operations.closesAt}
                      onChange={(event) =>
                        setOperations({
                          ...operations,
                          closesAt: event.target.value,
                        })
                      }
                    >
                      {operationOptions.slice(1).map((time) => (
                        <option key={time} value={time}>
                          {time}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button onClick={saveOperations}>
                    {saved ? 'Saved ✓' : 'Save operations'}
                  </Button>
                </div>
              </div>
            </section>
            <section id="maintenance">
              <h3>Scheduled maintenance</h3>
              <p>
                Block courts from customer booking and automatic assignment.
              </p>
              <div className="maintenance-form">
                <label>
                  Date
                  <Input
                    type="date"
                    min={today}
                    value={maintenance.bookingDate}
                    onChange={(event) =>
                      setMaintenance({
                        ...maintenance,
                        bookingDate: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Start time
                  <select
                    value={maintenance.startTime}
                    onChange={(event) =>
                      setMaintenance({
                        ...maintenance,
                        startTime: event.target.value,
                      })
                    }
                  >
                    {scheduleHours.map((hour) => {
                      const time = `${String(hour).padStart(2, '0')}:00`;
                      return (
                        <option value={time} key={time}>
                          {time}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <label>
                  Courts to work on
                  <Input
                    type="number"
                    min={1}
                    max={courtCount}
                    value={maintenance.courtCount}
                    onChange={(event) =>
                      setMaintenance({
                        ...maintenance,
                        courtCount: Math.min(
                          courtCount,
                          Math.max(1, Number(event.target.value) || 1),
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  Hours needed
                  <select
                    value={maintenance.durationHours}
                    onChange={(event) =>
                      setMaintenance({
                        ...maintenance,
                        durationHours: Number(event.target.value),
                      })
                    }
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((hours) => (
                      <option value={hours} key={hours}>
                        {hours} {hours === 1 ? 'hour' : 'hours'}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  disabled={savingMaintenance}
                  onClick={scheduleMaintenance}
                >
                  {savingMaintenance
                    ? 'Checking courts…'
                    : 'Schedule maintenance'}
                </Button>
              </div>
            </section>
            <section id="bulk-booking">
              <h3>Bulk court booking</h3>
              <p>
                Reserve several or all courts for one customer, up to 30 days
                ahead.
              </p>
              <div className="bulk-booking-form">
                <label>
                  Customer name
                  <Input
                    value={bulk.playerName}
                    maxLength={80}
                    placeholder="Customer or group name"
                    onChange={(event) =>
                      setBulk({ ...bulk, playerName: event.target.value })
                    }
                  />
                </label>
                <label>
                  Date
                  <Input
                    type="date"
                    min={today}
                    max={maximumBookingDate}
                    value={bulk.bookingDate}
                    onChange={(event) =>
                      setBulk({ ...bulk, bookingDate: event.target.value })
                    }
                  />
                </label>
                <label>
                  Start time
                  <select
                    value={bulk.startTime}
                    onChange={(event) =>
                      setBulk({ ...bulk, startTime: event.target.value })
                    }
                  >
                    {scheduleHours.map((hour) => {
                      const time = `${String(hour).padStart(2, '0')}:00`;
                      return (
                        <option value={time} key={time}>
                          {time}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <label>
                  Number of courts
                  <Input
                    type="number"
                    min={1}
                    max={courtCount}
                    value={bulk.courtCount}
                    onChange={(event) =>
                      setBulk({
                        ...bulk,
                        courtCount: Math.min(
                          courtCount,
                          Math.max(1, Number(event.target.value) || 1),
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  Hours
                  <select
                    value={bulk.durationHours}
                    onChange={(event) =>
                      setBulk({
                        ...bulk,
                        durationHours: Number(event.target.value),
                      })
                    }
                  >
                    {[1, 2, 3].map((hours) => (
                      <option value={hours} key={hours}>
                        {hours} {hours === 1 ? 'hour' : 'hours'}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Payment
                  <select
                    value={bulk.paymentStatus}
                    onChange={(event) =>
                      setBulk({
                        ...bulk,
                        paymentStatus: event.target.value as 'paid' | 'unpaid',
                      })
                    }
                  >
                    <option value="unpaid">Unpaid</option>
                    <option value="paid">Paid</option>
                  </select>
                </label>
                <Button
                  disabled={savingBulk || !bulk.playerName.trim()}
                  onClick={createBulk}
                >
                  {savingBulk ? 'Checking courts…' : 'Confirm bulk booking'}
                </Button>
              </div>
            </section>
          </div>
        </section>
        <section className="owner-card venue-price-setting">
          <div>
            <p className="eyebrow">Venue settings · Pricing</p>
            <h3>Price per court per hour</h3>
            <p>
              The saved rate is used automatically for customer, walk-in, and
              bulk-booking totals.
            </p>
          </div>
          <div className="venue-price-control">
            <label>
              Hourly price (₱)
              <Input
                type="number"
                min={10}
                max={10000}
                step={10}
                value={pricePesos}
                onChange={(event) =>
                  setPricePesos(Math.max(10, Number(event.target.value) || 10))
                }
              />
            </label>
            <Button onClick={savePrice}>Save price</Button>
          </div>
        </section>
        <section className="owner-card auto-booking-status">
          <span>✓</span>
          <div>
            <p className="eyebrow">Automatic booking active</p>
            <h2>No approval queue needed</h2>
            <p>
              Available courts are assigned and confirmed immediately. Conflict
              checks prevent the same court and time from being booked twice.
            </p>
          </div>
        </section>
        <section className="owner-card court-schedule">
          <div className="dated-schedule-heading">
            <div>
              <p className="eyebrow">Automatic assignment</p>
              <h2>
                {scheduleMode === 'daily'
                  ? 'Daily availability'
                  : 'Monthly availability'}
              </h2>
            </div>
            <div className="schedule-view-controls">
              <div className="schedule-mode-toggle">
                <button
                  className={scheduleMode === 'daily' ? 'active' : ''}
                  onClick={() => setScheduleMode('daily')}
                >
                  Daily
                </button>
                <button
                  className={scheduleMode === 'monthly' ? 'active' : ''}
                  onClick={() => setScheduleMode('monthly')}
                >
                  Monthly
                </button>
              </div>
              <label className="schedule-date-control">
                Selected date
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={(event) => setScheduleDate(event.target.value)}
                />
              </label>
            </div>
          </div>
          {scheduleMode === 'monthly' ? (
            <div className="month-calendar">
              <div className="month-calendar-nav">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => setScheduleDate(shiftMonth(scheduleDate, -1))}
                >
                  ‹
                </button>
                <strong>
                  {monthLabel.format(
                    new Date(`${scheduleDate.slice(0, 7)}-01T12:00:00+08:00`),
                  )}
                </strong>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => setScheduleDate(shiftMonth(scheduleDate, 1))}
                >
                  ›
                </button>
              </div>
              <div className="month-weekdays">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(
                  (day) => (
                    <span key={day}>{day}</span>
                  ),
                )}
              </div>
              <div className="month-days">
                {Array.from({ length: firstWeekday }, (_, index) => (
                  <span className="calendar-blank" key={`blank-${index}`} />
                ))}
                {calendarDays.map((date) => {
                  const used = bookedHours(date),
                    available = used < dailyCapacity;
                  return (
                    <button
                      type="button"
                      key={date}
                      className={`${date === scheduleDate ? 'selected ' : ''}${available ? 'available' : 'full'}`}
                      onMouseEnter={() => setHoveredDate(date)}
                      onFocus={() => setHoveredDate(date)}
                      onClick={() => setScheduleDate(date)}
                    >
                      <b>{Number(date.slice(-2))}</b>
                      <small>
                        {available
                          ? `${dailyCapacity - used} slots open`
                          : 'Fully booked'}
                      </small>
                    </button>
                  );
                })}
              </div>
              <div className="calendar-legend">
                <span>
                  <i className="available" />
                  Available
                </span>
                <span>
                  <i className="full" />
                  Fully booked
                </span>
              </div>
              {hoveredDate && (
                <div className="month-hover-preview">
                  <div>
                    <strong>
                      {scheduleDateLabel.format(
                        new Date(`${hoveredDate}T12:00:00+08:00`),
                      )}
                    </strong>
                    <small>Daily court availability</small>
                  </div>
                  <div className="preview-courts">
                    {courts.map((number) => {
                      const dayBookings = bookingsForDate(hoveredDate);
                      return (
                        <article key={number}>
                          <b>Court {number}</b>
                          {scheduleHours.map((hour) => {
                            const booking = dayBookings.find(
                              (item) =>
                                item.courtNumber === number &&
                                hour * 60 >= startMinutes(item) &&
                                hour * 60 <
                                  startMinutes(item) + item.durationHours * 60,
                            );
                            return (
                              <span
                                className={booking ? 'booked' : 'available'}
                                key={hour}
                              >
                                <time>{hourLabel(hour)}</time>
                                <strong>
                                  {booking
                                    ? (booking.playerName ??
                                      booking.playerEmail)
                                    : 'Available'}
                                </strong>
                              </span>
                            );
                          })}
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="daily-timetable-heading">
                <time className="schedule-date-caption" dateTime={scheduleDate}>
                  {displayedScheduleDate}
                </time>
              </div>
              <div className="court-grid timetable-grid">
                {courts.map((number) => (
                  <article key={number}>
                    <strong>Court {number}</strong>
                    {scheduleHours.map((hour) => {
                      const booking = scheduleBookings.find(
                        (b) =>
                          b.courtNumber === number &&
                          hour * 60 >= startMinutes(b) &&
                          hour * 60 < startMinutes(b) + b.durationHours * 60,
                      );
                      return (
                        <div
                          className={`court-slot ${booking ? 'booked' : 'available'}`}
                          key={hour}
                        >
                          <time>{hourLabel(hour)}</time>
                          <div>
                            {booking ? (
                              <>
                                <b>
                                  {booking.playerName ?? booking.playerEmail}
                                </b>
                                <small>
                                  {booking.status === 'checked_in'
                                    ? 'Playing'
                                    : booking.status === 'completed'
                                      ? 'Completed'
                                      : 'Confirmed'}{' '}
                                  · {booking.paymentStatus}
                                </small>
                              </>
                            ) : (
                              <b>Available</b>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
        <section className="owner-card booking-history-card" id="queue">
          <div className="dated-schedule-heading">
            <div>
              <p className="eyebrow">Next to play</p>
              <h2>Customer playing queue</h2>
            </div>
            <label className="schedule-date-control">
              Queue date
              <input
                type="date"
                value={queueDate}
                onChange={(event) => setQueueDate(event.target.value)}
              />
            </label>
          </div>
          <div className="booking-history queue-list">
            {queue.length === 0 ? (
              <div className="owner-empty">
                No customers are queued for this date.
              </div>
            ) : (
              queue.map((b, index) => (
                <article key={b.id}>
                  <div className="queue-position">
                    <b>
                      {b.status === 'checked_in' ? 'Playing' : `#${index + 1}`}
                    </b>
                    <strong>{b.playerName ?? b.playerEmail}</strong>
                    <span>
                      {b.startTime}–{endTime(b)} · {b.durationHours}{' '}
                      {b.durationHours === 1 ? 'hour' : 'hours'}
                    </span>
                    <small
                      className={`notification-stage ${notificationStage(b.id)}`}
                    >
                      {notificationStage(b.id) === 'two-hours'
                        ? '2-hour notification sent'
                        : notificationStage(b.id) === 'day-before'
                          ? 'Day-before notification sent'
                          : 'Notification pending'}
                    </small>
                    <div className="queue-communication">
                      <button onClick={() => openContact(b, 'remind')}>
                        Remind
                      </button>
                      <button onClick={() => openContact(b, 'call')}>
                        Call
                      </button>
                      <button onClick={() => openContact(b, 'message')}>
                        Message
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className={`status-pill status-${b.status}`}>
                      {b.status.replace('_', ' ')}
                    </span>
                    <strong>Court {b.courtNumber}</strong>
                    <small className={`history-payment ${b.paymentStatus}`}>
                      {b.paymentStatus}
                    </small>
                  </div>
                  <div className="status-actions">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        changePayment(
                          b.id,
                          b.paymentStatus === 'paid' ? 'unpaid' : 'paid',
                        )
                      }
                    >
                      Mark {b.paymentStatus === 'paid' ? 'unpaid' : 'paid'}
                    </Button>
                    {b.status === 'confirmed' && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => decide(b.id, 'checked_in')}
                        >
                          Check in
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => decide(b.id, 'no_show')}
                        >
                          No-show
                        </Button>
                      </>
                    )}
                    {b.status === 'checked_in' && (
                      <Button
                        size="sm"
                        onClick={() => decide(b.id, 'completed')}
                      >
                        Complete
                      </Button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
        <section className="owner-card owner-inbox" id="inbox">
          <div>
            <p className="eyebrow">Customer replies</p>
            <h2>Inbox</h2>
          </div>
          {messages.filter((message) => message.sender === 'customer')
            .length === 0 ? (
            <div className="owner-empty">No customer replies yet.</div>
          ) : (
            <div className="inbox-list">
              {messages
                .filter((message) => message.sender === 'customer')
                .map((message) => (
                  <article key={message.id}>
                    <div>
                      <strong>{message.playerName}</strong>
                      <span>{message.bookingId}</span>
                    </div>
                    <p>{message.body}</p>
                    <time>
                      {new Date(message.createdAt).toLocaleString('en-PH')}
                    </time>
                  </article>
                ))}
            </div>
          )}
        </section>
        {contactDialog && (
          <div
            className="contact-dialog-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setContactDialog(null);
            }}
          >
            <section
              className="contact-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="contact-dialog-title"
            >
              <button
                className="contact-dialog-close"
                aria-label="Close"
                onClick={() => setContactDialog(null)}
              >
                ×
              </button>
              <p className="eyebrow">
                {contactDialog.mode === 'call'
                  ? 'Customer contact'
                  : contactDialog.mode === 'remind'
                    ? 'Booking reminder'
                    : 'Customer follow-up'}
              </p>
              <h2 id="contact-dialog-title">
                {contactDialog.booking.playerName ??
                  contactDialog.booking.playerEmail}
              </h2>
              <div className="contact-booking-summary">
                <span>Court {contactDialog.booking.courtNumber}</span>
                <span>{contactDialog.booking.bookingDate}</span>
                <span>
                  {contactDialog.booking.startTime}–
                  {endTime(contactDialog.booking)}
                </span>
              </div>
              {contactDialog.mode === 'call' ? (
                <div className="contact-phone">
                  <span>Registered phone number</span>
                  <strong>
                    {contactDialog.booking.playerMobile ??
                      'No phone number registered'}
                  </strong>
                  {contactDialog.booking.playerMobile && (
                    <a href={`tel:${contactDialog.booking.playerMobile}`}>
                      Call this number
                    </a>
                  )}
                </div>
              ) : (
                <>
                  <label className="contact-message-field">
                    Message
                    <textarea
                      rows={5}
                      maxLength={500}
                      value={contactDialog.body}
                      onChange={(event) =>
                        setContactDialog({
                          ...contactDialog,
                          body: event.target.value,
                        })
                      }
                    />
                    <small>{contactDialog.body.length}/500</small>
                  </label>
                  <Button
                    disabled={sendingContact || !contactDialog.body.trim()}
                    onClick={sendContact}
                  >
                    {sendingContact
                      ? 'Sending…'
                      : contactDialog.mode === 'remind'
                        ? 'Send reminder'
                        : 'Send message'}
                  </Button>
                </>
              )}
            </section>
          </div>
        )}
      </section>
    </main>
  );
}
