'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type PlayerBooking = {
  id: string;
  bookingDate: string;
  startTime: string;
  durationHours: number;
  totalCentavos: number;
  courtNumber: number | null;
  status: string;
};
type CourtAvailability = {
  courtNumber: number;
  status: 'available' | 'fully_booked' | 'closed';
  nextAvailable: string | null;
  availableSlots: string[];
};
type SlotAvailability = { startTime: string; available: boolean };
type BookingMessage = {
  id: string;
  bookingId: string;
  sender: 'owner' | 'customer';
  body: string;
  createdAt: string;
};
const timeLabel = (value: string) => {
  const hour = Number(value.slice(0, 2));
  return `${hour > 12 ? hour - 12 : hour}:00 ${hour >= 12 ? 'PM' : 'AM'}`;
};
const manilaDate = (offsetDays = 0) =>
  new Date(Date.now() + 8 * 60 * 60 * 1000 + offsetDays * 86400000)
    .toISOString()
    .slice(0, 10);
const today = manilaDate();
const tomorrow = manilaDate(1);
const maxDate = manilaDate(30);
const money = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
});
function endTime(booking: PlayerBooking) {
  return `${String(Number(booking.startTime.slice(0, 2)) + booking.durationHours).padStart(2, '0')}:00`;
}

export function BookingExperience({
  signedIn,
  userEmail,
  courts,
}: {
  signedIn: boolean;
  userEmail: string | null;
  courts: CourtAvailability[];
}) {
  const [bookingDate, setBookingDate] = useState(today);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [durationHours, setDurationHours] = useState(1);
  const [participantCount, setParticipantCount] = useState(4);
  const [requested, setRequested] = useState(false);
  const [dashboardFirst, setDashboardFirst] = useState(false);
  const [reference, setReference] = useState('');
  const [assignedCourt, setAssignedCourt] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [bookings, setBookings] = useState<PlayerBooking[]>([]);
  const [messages, setMessages] = useState<BookingMessage[]>([]);
  const [liveCourts, setLiveCourts] = useState(courts);
  const [overviewDate, setOverviewDate] = useState(today);
  const [slotAvailability, setSlotAvailability] = useState<SlotAvailability[]>(
    [],
  );
  const [venueHours, setVenueHours] = useState({
    opensAt: '17:00',
    closesAt: '22:00',
  });
  const [priceCentavos, setPriceCentavos] = useState(25000);
  const [registration, setRegistration] = useState({
    fullName: '',
    mobile: '',
    area: 'Tagbilaran City, Bohol',
    accepted: false,
  });
  const [quickCourt, setQuickCourt] = useState<number | null>(null);
  const [quickSlots, setQuickSlots] = useState<string[]>([]);
  const [expandedQr, setExpandedQr] = useState<string | null>(null);
  const loadBookings = useCallback(async () => {
    if (!signedIn) return;
    const response = await fetch('/api/bookings');
    const data = await response.json();
    if (response.ok) setBookings(data.bookings ?? []);
  }, [signedIn]);
  const loadMessages = useCallback(async () => {
    if (!signedIn) return;
    const response = await fetch('/api/messages', { cache: 'no-store' });
    const data = await response.json();
    if (response.ok) setMessages(data.messages ?? []);
  }, [signedIn]);
  useEffect(() => {
    loadBookings();
    loadMessages();
  }, [loadBookings, loadMessages]);
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const response = await fetch(
        `/api/availability?date=${overviewDate}&duration=1`,
        { cache: 'no-store' },
      );
      const data = await response.json();
      if (response.ok && !cancelled) setLiveCourts(data.courts ?? []);
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [overviewDate]);
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const response = await fetch(
        `/api/availability?date=${bookingDate}&duration=${durationHours}`,
        { cache: 'no-store' },
      );
      const data = await response.json();
      if (response.ok && !cancelled) {
        const next: SlotAvailability[] = data.slots ?? [];
        setSlotAvailability(next);
        if (data.venue) {
          setVenueHours({
            opensAt: data.venue.opensAt,
            closesAt: data.venue.closesAt,
          });
          setPriceCentavos(data.venue.priceCentavos);
        }
        if (
          startTime &&
          !next.some((slot) => slot.startTime === startTime && slot.available)
        )
          setStartTime(null);
      }
    };
    refresh();
    return () => {
      cancelled = true;
    };
  }, [bookingDate, durationHours, startTime]);
  useEffect(() => {
    if (!quickCourt) return;
    let cancelled = false;
    const refresh = async () => {
      const response = await fetch(
        `/api/availability?date=${bookingDate}&duration=${durationHours}`,
        { cache: 'no-store' },
      );
      const data = await response.json();
      if (response.ok && !cancelled) {
        const court = (data.courts ?? []).find(
          (item: CourtAvailability) => item.courtNumber === quickCourt,
        );
        const next: string[] = court?.availableSlots ?? [];
        setQuickSlots(next);
        if (startTime && !next.includes(startTime))
          setStartTime(next[0] ?? null);
      }
    };
    refresh();
    return () => {
      cancelled = true;
    };
  }, [quickCourt, bookingDate, durationHours, startTime]);
  const selectedHour = Number(startTime?.slice(0, 2));
  const validSlots = slotAvailability.map((slot) => ({
    label: timeLabel(slot.startTime),
    value: slot.startTime,
  }));
  const slots = validSlots,
    closingHour = Number(venueHours.closesAt.slice(0, 2));
  const selectedLabel = startTime ? timeLabel(startTime) : '';

  async function requestBooking(preferredCourtNumber?: unknown) {
    if (!signedIn) {
      window.location.href = '/api/auth/google/start?return_to=/';
      return;
    }
    setSaving(true);
    setError('');
    const preferredCourt =
      typeof preferredCourtNumber === 'number'
        ? preferredCourtNumber
        : undefined;
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        bookingDate,
        startTime,
        durationHours,
        participantCount,
        preferredCourtNumber: preferredCourt,
      }),
    });
    const data = await response.json();
    setSaving(false);
    if (!response.ok) {
      setError(data.error ?? 'Unable to request this schedule.');
      return;
    }
    setReference(data.id);
    setAssignedCourt(data.courtNumber ?? null);
    setQuickCourt(null);
    setRequested(true);
    await loadBookings();
  }
  async function cancelBooking(id: string) {
    if (
      !window.confirm(
        'Cancel this booking? The owner will keep a cancelled record.',
      )
    )
      return;
    setNotice('');
    const response = await fetch(`/api/bookings?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const data = await response.json();
    setNotice(
      response.ok
        ? 'Booking cancelled.'
        : (data.error ?? 'Unable to cancel booking.'),
    );
    await loadBookings();
  }
  async function startRegistration() {
    setSaving(true);
    setError('');
    const response = await fetch('/api/customer/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(registration),
    });
    const data = await response.json();
    setSaving(false);
    if (!response.ok) {
      setError(data.error ?? 'Unable to start registration.');
      return;
    }
    window.location.href = '/api/auth/google/start?return_to=/';
  }
  async function replyToVenue(bookingId: string) {
    const body = window.prompt('Reply to the venue:')?.trim();
    if (!body) return;
    const response = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ bookingId, body }),
    });
    const data = await response.json();
    setNotice(
      response.ok
        ? 'Reply sent to the venue.'
        : (data.error ?? 'Unable to send reply.'),
    );
    await loadMessages();
  }
  const customerDashboard = signedIn && (
    <section
      className={`my-bookings ${dashboardFirst ? 'dashboard-priority' : ''}`}
      id="my-bookings"
    >
      <div>
        <p className="eyebrow">Customer dashboard</p>
        <h2>My bookings</h2>
        <p>
          Cancellation is available until two hours before play. Tap the QR code
          to enlarge it for check-in.
        </p>
      </div>
      {notice && (
        <div className="owner-notice" role="status">
          {notice}
        </div>
      )}
      <div className="booking-history">
        {bookings.length === 0 ? (
          <p className="owner-empty">You have no bookings yet.</p>
        ) : (
          bookings.map((booking) => (
            <article key={booking.id}>
              <div>
                <strong>{booking.bookingDate}</strong>
                <span>
                  {booking.startTime}–{endTime(booking)} ·{' '}
                  {booking.durationHours}{' '}
                  {booking.durationHours === 1 ? 'hour' : 'hours'}
                </span>
              </div>
              <div>
                <span className={`status-pill status-${booking.status}`}>
                  {booking.status.replace('_', ' ')}
                </span>
                <strong>{money.format(booking.totalCentavos / 100)}</strong>
                {booking.courtNumber && (
                  <small>Court {booking.courtNumber}</small>
                )}
              </div>
              {['confirmed', 'checked_in'].includes(booking.status) && (
                <div className="booking-qr">
                  <button
                    className="qr-enlarge-button"
                    aria-label={`Enlarge QR code for booking ${booking.id}`}
                    onClick={() => setExpandedQr(booking.id)}
                  >
                    <img
                      src={`/api/bookings/qr?id=${encodeURIComponent(booking.id)}`}
                      alt=""
                    />
                  </button>
                  <span>
                    {booking.status === 'confirmed'
                      ? 'Tap to enlarge'
                      : 'Checked in'}
                  </span>
                </div>
              )}
              {['pending', 'confirmed'].includes(booking.status) && (
                <Button
                  variant="outline"
                  onClick={() => cancelBooking(booking.id)}
                >
                  Cancel booking
                </Button>
              )}
            </article>
          ))
        )}
      </div>
    </section>
  );
  const customerInbox = signedIn && messages.length > 0 && (
    <section className="my-bookings customer-inbox">
      <div>
        <p className="eyebrow">Venue messages</p>
        <h2>Inbox</h2>
      </div>
      <div className="inbox-list">
        {messages.map((message) => (
          <article key={message.id}>
            <div>
              <strong>{message.sender === 'owner' ? 'Venue' : 'You'}</strong>
              <span>{message.bookingId}</span>
            </div>
            <p>{message.body}</p>
            <time>{new Date(message.createdAt).toLocaleString('en-PH')}</time>
            {message.sender === 'owner' && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => replyToVenue(message.bookingId)}
              >
                Reply
              </Button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
  const extraPlayerFee = Math.max(0, participantCount - 4) * 100;

  if (requested)
    return (
      <main className="confirmation-shell">
        <section className="confirmation-card">
          <span className="confirmation-icon">
            <Check />
          </span>
          <p className="eyebrow">Booking confirmed</p>
          <h1>Your court is reserved</h1>
          <p className="lede">
            The booking was assigned immediately and now appears on the venue
            schedule.
          </p>
          <div className="confirmation-details">
            <div>
              <span>Reference</span>
              <strong>{reference}</strong>
            </div>
            <div>
              <span>Schedule</span>
              <strong>
                {bookingDate} · {selectedLabel}
              </strong>
            </div>
            <div>
              <span>Court</span>
              <strong>
                {assignedCourt ? `Court ${assignedCourt}` : 'Assigned'}
              </strong>
            </div>
            <div>
              <span>Players</span>
              <strong>{participantCount}</strong>
            </div>
            <div>
              <span>Duration</span>
              <strong>
                {durationHours} {durationHours === 1 ? 'hour' : 'hours'}
              </strong>
            </div>
            <div>
              <span>Total</span>
              <strong>
                {money.format(
                  (durationHours * priceCentavos) / 100 + extraPlayerFee,
                )}
              </strong>
            </div>
          </div>
          <Button
            size="lg"
            className="h-12 rounded-xl px-6"
            onClick={() => {
              setRequested(false);
              setDashboardFirst(true);
              setStartTime(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            View my bookings
          </Button>
        </section>
      </main>
    );

  return (
    <main className="app-shell">
      <header className="site-header">
        <a className="wordmark" href="#">
          Bohol<span>Play</span>
        </a>
        <nav>
          <a href="#courts">Courts</a>
          <a href="/tournaments">Tournaments</a>
          {signedIn && <a href="#my-bookings">My bookings</a>}
          <a href="/owner">Venue dashboard</a>
          {signedIn ? (
            <span className="signed-in">{userEmail}</span>
          ) : (
            <a className="sign-in-link" href="#register">
              Register to book
            </a>
          )}
        </nav>
      </header>
      {dashboardFirst && (
        <>
          {customerDashboard}
          {customerInbox}
        </>
      )}
      <section className="booking-layout" id="courts">
        <div className="court-panel">
          <div
            className="court-visual court-overview"
            aria-label={`${liveCourts.length} pickleball courts and ${overviewDate === today ? "today's" : "tomorrow's"} availability`}
          >
            <div className="court-overview-heading">
              <button
                className="court-overview-toggle"
                type="button"
                onClick={() =>
                  setOverviewDate((date) => (date === today ? tomorrow : today))
                }
              >
                {overviewDate === today ? 'Check tomorrow' : 'Check today'}
              </button>
              <strong>
                {liveCourts.length}{' '}
                {liveCourts.length === 1 ? 'court' : 'courts'} ·{' '}
                {overviewDate === today ? 'Today' : 'Tomorrow'}
              </strong>
            </div>
            <div className="venue-court-grid">
              {liveCourts.map((court) => {
                const interactive =
                  signedIn &&
                  court.status === 'available' &&
                  Boolean(court.nextAvailable);
                const open = () => {
                  if (!interactive || !court.nextAvailable) return;
                  setBookingDate(overviewDate);
                  setStartTime(court.nextAvailable);
                  setDurationHours(1);
                  setQuickSlots(court.availableSlots);
                  setQuickCourt(court.courtNumber);
                  setError('');
                };
                return (
                  <article
                    className={`${court.status} ${interactive ? 'interactive' : ''}`}
                    key={court.courtNumber}
                    role={interactive ? 'button' : undefined}
                    tabIndex={interactive ? 0 : undefined}
                    onClick={open}
                    onKeyDown={(event) => {
                      if (
                        interactive &&
                        (event.key === 'Enter' || event.key === ' ')
                      ) {
                        event.preventDefault();
                        open();
                      }
                    }}
                  >
                    <span>Court</span>
                    <strong>{court.courtNumber}</strong>
                    <b>
                      {court.status === 'available'
                        ? `Available ${overviewDate === today ? 'today' : 'tomorrow'}`
                        : court.status === 'closed'
                          ? 'Closed now'
                          : 'Fully booked'}
                    </b>
                    {court.nextAvailable && (
                      <small>
                        Next: {court.nextAvailable}
                        {interactive ? ' · Tap to book' : ''}
                      </small>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
          <div className="court-copy">
            <div>
              <p className="eyebrow">Tagbilaran City · Bohol</p>
              <h1>Tagbilaran Pickleball Court</h1>
              <p className="location">
                <MapPin /> Poblacion, Tagbilaran City · 1.8 km away
              </p>
            </div>
            <div className="rate">
              <strong>{money.format(priceCentavos / 100)}</strong>
              <span>per hour</span>
            </div>
          </div>
          <div className="venue-notes">
            <span>
              <Clock3 /> {timeLabel(venueHours.opensAt)}–
              {timeLabel(venueHours.closesAt)}
            </span>
            <span>
              <ShieldCheck /> Automatically confirmed
            </span>
            <span>
              <CalendarDays /> Book up to 30 days ahead
            </span>
          </div>
        </div>
        {signedIn ? (
          <Card className="booking-card">
            <CardContent className="space-y-6">
              <div>
                <p className="eyebrow">Reserve a court</p>
                <h2>Choose your schedule</h2>
                <p className="supporting">
                  Choose any date in the next 30 days and reserve up to three
                  hours.
                </p>
              </div>
              <div>
                <label className="field-label" htmlFor="booking-date">
                  Date
                </label>
                <input
                  className="calendar-input"
                  id="booking-date"
                  type="date"
                  min={today}
                  max={maxDate}
                  value={bookingDate}
                  onChange={(event) => {
                    setBookingDate(event.target.value);
                    setError('');
                  }}
                />
              </div>
              <div>
                <div className="field-label">Duration</div>
                <div className="duration-grid">
                  {[1, 2, 3].map((hours) => (
                    <button
                      key={hours}
                      className={durationHours === hours ? 'selected' : ''}
                      onClick={() => {
                        setDurationHours(hours);
                        if (
                          startTime &&
                          Number(startTime.slice(0, 2)) + hours > closingHour
                        )
                          setStartTime(null);
                        setError('');
                      }}
                    >
                      {hours} {hours === 1 ? 'hour' : 'hours'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="field-label">Start time</div>
                <div className="slot-grid">
                  {validSlots.map((slot) => {
                    const availability = slotAvailability.find(
                      (item) => item.startTime === slot.value,
                    );
                    const unavailable = availability?.available === false;
                    return (
                      <button
                        key={slot.value}
                        disabled={unavailable}
                        className={`slot-option ${startTime === slot.value ? 'selected' : ''} ${unavailable ? 'unavailable-time' : ''}`}
                        onClick={() => {
                          setStartTime(slot.value);
                          setError('');
                        }}
                      >
                        <span>{slot.label}</span>
                        {unavailable && <small>Unavailable</small>}
                      </button>
                    );
                  })}
                </div>
                {startTime && (
                  <p className="time-range">
                    Ends at{' '}
                    {String(
                      selectedHour + durationHours > 12
                        ? selectedHour + durationHours - 12
                        : selectedHour + durationHours,
                    )}
                    :00 {selectedHour + durationHours >= 12 ? 'PM' : 'AM'}
                  </p>
                )}
              </div>
              <div className="booking-summary">
                <div>
                  <span>Total</span>
                  <strong>
                    {money.format((durationHours * priceCentavos) / 100)}
                  </strong>
                </div>
                <p>
                  {durationHours} {durationHours === 1 ? 'hour' : 'hours'} ·
                  Payment collected at the court.
                </p>
              </div>
              {error && (
                <p className="booking-error" role="alert">
                  {error}
                </p>
              )}
              <Button
                size="lg"
                disabled={!bookingDate || !startTime || saving}
                className="h-13 w-full rounded-xl text-base"
                onClick={requestBooking}
              >
                {saving ? 'Confirming…' : 'Confirm booking'} <ChevronRight />
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="booking-card registration-card" id="register">
            <CardContent className="space-y-5">
              <div>
                <p className="eyebrow">Create your player account</p>
                <h2>Register before booking</h2>
                <p className="supporting">
                  Complete your player details, then verify your email securely
                  with Google.
                </p>
              </div>
              <label className="registration-field">
                Full name
                <input
                  value={registration.fullName}
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Juan Dela Cruz"
                  onChange={(event) =>
                    setRegistration({
                      ...registration,
                      fullName: event.target.value,
                    })
                  }
                />
              </label>
              <label className="registration-field">
                Mobile number
                <input
                  value={registration.mobile}
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="0917 123 4567"
                  onChange={(event) =>
                    setRegistration({
                      ...registration,
                      mobile: event.target.value,
                    })
                  }
                />
              </label>
              <label className="registration-field">
                City or municipality
                <input
                  value={registration.area}
                  maxLength={100}
                  autoComplete="address-level2"
                  onChange={(event) =>
                    setRegistration({
                      ...registration,
                      area: event.target.value,
                    })
                  }
                />
              </label>
              <label className="registration-terms">
                <input
                  type="checkbox"
                  checked={registration.accepted}
                  onChange={(event) =>
                    setRegistration({
                      ...registration,
                      accepted: event.target.checked,
                    })
                  }
                />
                <span>I agree to the booking and cancellation rules.</span>
              </label>
              {error && (
                <p className="booking-error" role="alert">
                  {error}
                </p>
              )}
              <Button
                size="lg"
                disabled={
                  saving ||
                  !registration.fullName.trim() ||
                  !registration.mobile.trim() ||
                  !registration.area.trim() ||
                  !registration.accepted
                }
                className="h-13 w-full rounded-xl text-base"
                onClick={startRegistration}
              >
                {saving ? 'Preparing registration…' : 'Continue with Google'}{' '}
                <ChevronRight />
              </Button>
              <p className="registration-note">
                Google is used only to verify your email and protect your
                bookings.
              </p>
            </CardContent>
          </Card>
        )}
      </section>
      {quickCourt && (
        <div
          className="quick-booking-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setQuickCourt(null);
          }}
        >
          <section
            className="quick-booking-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-booking-title"
          >
            <button
              className="quick-close"
              aria-label="Close quick booking"
              onClick={() => setQuickCourt(null)}
            >
              ×
            </button>
            <p className="eyebrow">Quick booking</p>
            <h2 id="quick-booking-title">Court {quickCourt} schedules</h2>
            <div className="quick-booking-details">
              <div>
                <span>Date</span>
                <strong>{bookingDate}</strong>
              </div>
              <div>
                <span>Selected time</span>
                <strong>
                  {startTime ? timeLabel(startTime) : 'Choose below'}
                </strong>
              </div>
            </div>
            <div>
              <div className="field-label">All available start times</div>
              <div className="quick-schedule-grid">
                {quickSlots.length ? (
                  quickSlots.map((time) => (
                    <button
                      key={time}
                      className={startTime === time ? 'selected' : ''}
                      onClick={() => setStartTime(time)}
                    >
                      <span>{timeLabel(time)}</span>
                      <small>Available</small>
                    </button>
                  ))
                ) : (
                  <p>No schedule is available for this duration.</p>
                )}
              </div>
            </div>
            <div>
              <div className="field-label">How long?</div>
              <div className="duration-grid">
                {[1, 2, 3]
                  .filter(
                    (hours) =>
                      Number(startTime?.slice(0, 2)) + hours <= closingHour,
                  )
                  .map((hours) => (
                    <button
                      key={hours}
                      className={durationHours === hours ? 'selected' : ''}
                      onClick={() => setDurationHours(hours)}
                    >
                      {hours} {hours === 1 ? 'hour' : 'hours'}
                    </button>
                  ))}
              </div>
            </div>
            <div className="player-count-field">
              <div>
                <span>How many players?</span>
                <small>
                  4 players are included per court. Add ₱100 for every
                  additional player.
                </small>
              </div>
              <div className="player-stepper">
                <button
                  onClick={() =>
                    setParticipantCount((count) => Math.max(1, count - 1))
                  }
                >
                  −
                </button>
                <strong>{participantCount}</strong>
                <button
                  onClick={() =>
                    setParticipantCount((count) => Math.min(20, count + 1))
                  }
                >
                  +
                </button>
              </div>
            </div>
            <div className="booking-summary">
              <div>
                <span>Total</span>
                <strong>
                  {money.format(
                    (durationHours * priceCentavos) / 100 + extraPlayerFee,
                  )}
                </strong>
              </div>
              <p>
                {extraPlayerFee
                  ? `${money.format(extraPlayerFee)} extra-player fee included.`
                  : 'Up to 4 players included.'}
              </p>
            </div>
            {error && (
              <p className="booking-error" role="alert">
                {error}
              </p>
            )}
            <Button
              size="lg"
              disabled={saving || !startTime}
              className="h-13 w-full rounded-xl text-base"
              onClick={() => requestBooking(quickCourt)}
            >
              {saving ? 'Confirming…' : 'Confirm booking'} <ChevronRight />
            </Button>
          </section>
        </div>
      )}
      {expandedQr && (
        <div
          className="quick-booking-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setExpandedQr(null);
          }}
        >
          <section
            className="expanded-qr-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="expanded-qr-title"
          >
            <button
              className="quick-close"
              aria-label="Close enlarged QR code"
              onClick={() => setExpandedQr(null)}
            >
              ×
            </button>
            <p className="eyebrow">Venue check-in</p>
            <h2 id="expanded-qr-title">Show this QR code</h2>
            <img
              src={`/api/bookings/qr?id=${encodeURIComponent(expandedQr)}`}
              alt={`Large check-in QR code for booking ${expandedQr}`}
            />
            <strong>{expandedQr}</strong>
            <p>Ask the venue owner to scan this code when you arrive.</p>
          </section>
        </div>
      )}
      {!dashboardFirst && (
        <>
          {customerDashboard}
          {customerInbox}
        </>
      )}
      <footer>
        <span>
          Validation pilot for Tagbilaran and nearby Bohol communities.
        </span>
        <span>Manual payment · Controlled venue onboarding</span>
      </footer>
    </main>
  );
}
