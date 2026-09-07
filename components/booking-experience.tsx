'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  MapPin,
  MessageCircle,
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
  paymentStatus: string;
  rating: number | null;
  reviewComment: string | null;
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
  senderName?: string;
  body: string;
  createdAt: string;
};
type TournamentEntry = {
  tournamentId: string;
  title: string;
  division: string;
  teamName: string;
  partnerName: string | null;
  startDate: string;
  startTime: string;
  nextOpponent: string;
  matchNumber: number;
  matchRound: string;
  wins: number;
  losses: number;
};
const timeLabel = (value: string) => {
  const hour = Number(value.slice(0, 2));
  const minute = value.slice(3, 5) || '00';
  return `${hour % 12 || 12}:${minute} ${hour % 24 >= 12 ? 'PM' : 'AM'}`;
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
  const [promotionCode, setPromotionCode] = useState('');
  const [appliedPromotion, setAppliedPromotion] = useState<{
    name: string;
    code: string;
    percentage: number;
  } | null>(null);
  const [checkingPromotion, setCheckingPromotion] = useState(false);
  const [paymentChoice, setPaymentChoice] = useState<'counter' | 'online'>(
    'counter',
  );
  const [requested, setRequested] = useState(false);
  const [dashboardFirst, setDashboardFirst] = useState(false);
  const [reference, setReference] = useState('');
  const [assignedCourt, setAssignedCourt] = useState<number | null>(null);
  const [confirmedTotalCentavos, setConfirmedTotalCentavos] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [bookings, setBookings] = useState<PlayerBooking[]>([]);
  const [messages, setMessages] = useState<BookingMessage[]>([]);
  const [publishedTournamentCount, setPublishedTournamentCount] = useState(0);
  const [tournamentEntries, setTournamentEntries] = useState<TournamentEntry[]>(
    [],
  );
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
  const [messageBookingId, setMessageBookingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [mobileReservationView, setMobileReservationView] = useState<
    'coming' | 'completed'
  >('coming');
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const loadBookings = useCallback(async () => {
    if (!signedIn) return;
    await fetch('/api/payments/status', { method: 'POST', cache: 'no-store' });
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
  const loadTournamentUpdates = useCallback(async () => {
    if (!signedIn) return;
    const response = await fetch('/api/tournaments', { cache: 'no-store' });
    const data = await response.json();
    if (response.ok) {
      setPublishedTournamentCount((data.tournaments ?? []).length);
      setTournamentEntries(data.myEntries ?? []);
    }
  }, [signedIn]);
  useEffect(() => {
    loadBookings();
    loadMessages();
    loadTournamentUpdates();
  }, [loadBookings, loadMessages, loadTournamentUpdates]);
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
      window.location.href = '/api/auth/google/start?return_to=/demo';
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
        promotionCode: appliedPromotion?.code,
        paymentChoice,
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
    setConfirmedTotalCentavos(data.totalCentavos ?? 0);
    setAppliedPromotion(null);
    setPromotionCode('');
    if (paymentChoice === 'online') {
      const paymentResponse = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ bookingId: data.id }),
      });
      const paymentData = await paymentResponse.json();
      if (paymentResponse.ok && paymentData.checkoutUrl) {
        window.location.assign(paymentData.checkoutUrl);
        return;
      }
      setError(
        `${paymentData.error ?? 'Unable to open online payment.'} Your booking is confirmed and can still be paid at the counter.`,
      );
      setDashboardFirst(true);
      await loadBookings();
      return;
    }
    setQuickCourt(null);
    setRequested(true);
    await loadBookings();
  }
  async function applyPromotion() {
    setCheckingPromotion(true);
    setError('');
    const response = await fetch(
      `/api/promotions?code=${encodeURIComponent(promotionCode.trim())}&payment=${paymentChoice}`,
      { cache: 'no-store' },
    );
    const data = await response.json();
    setCheckingPromotion(false);
    if (!response.ok) {
      setAppliedPromotion(null);
      setError(
        `✕ ${data.error ?? 'Promo code has already been used, expired, or reached its limit.'}`,
      );
      return;
    }
    setAppliedPromotion(data.promotion);
    setPromotionCode(data.promotion.code);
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
  async function payOnline(id: string) {
    setPayingId(id);
    setNotice('');
    const response = await fetch('/api/payments/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ bookingId: id }),
    });
    const data = await response.json();
    if (response.ok && data.checkoutUrl) {
      window.location.assign(data.checkoutUrl);
      return;
    }
    setPayingId(null);
    setNotice(data.error ?? 'Unable to start test payment.');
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
    window.location.href = '/api/auth/google/start?return_to=/demo';
  }
  async function replyToVenue(bookingId: string, suggestedMessage = '') {
    const body = window.prompt('Message the venue:', suggestedMessage)?.trim();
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
  async function sendInlineReply() {
    if (!messageBookingId || !replyDraft.trim()) return;
    const response = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        bookingId: messageBookingId,
        body: replyDraft.trim(),
      }),
    });
    const data = await response.json();
    setNotice(
      response.ok
        ? 'Reply sent to the venue.'
        : (data.error ?? 'Unable to send reply.'),
    );
    if (response.ok) setReplyDraft('');
    await loadMessages();
  }
  async function saveReview() {
    if (!reviewBookingId) return;
    const response = await fetch('/api/bookings/review', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        bookingId: reviewBookingId,
        rating: reviewRating,
        comment: reviewComment,
      }),
    });
    const data = await response.json();
    setNotice(
      response.ok
        ? 'Thank you—your review was saved.'
        : (data.error ?? 'Unable to save review.'),
    );
    if (response.ok) {
      setReviewBookingId(null);
      await loadBookings();
    }
  }
  const trainerBooking = [...bookings]
    .filter((booking) => ['confirmed', 'checked_in'].includes(booking.status))
    .sort((a, b) =>
      `${a.bookingDate}T${a.startTime}`.localeCompare(
        `${b.bookingDate}T${b.startTime}`,
      ),
    )[0];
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
      <div className="customer-dashboard-grid">
        <aside className="customer-notifications" aria-label="Notifications">
          <div>
            <p className="eyebrow">Notifications</p>
            <h3>What’s happening</h3>
          </div>
          <article>
            <span className="notification-icon tournament-notification-icon">
              🏆
              {publishedTournamentCount > 0 && (
                <b
                  aria-label={`${publishedTournamentCount} available tournaments`}
                >
                  {publishedTournamentCount}
                </b>
              )}
            </span>
            <div>
              <strong>Tournament updates</strong>
              {tournamentEntries.length ? (
                <div className="player-tournament-updates">
                  {tournamentEntries.map((entry) => (
                    <section key={entry.tournamentId}>
                      <b>{entry.title}</b>
                      <span>
                        {entry.teamName}
                        {entry.division ? ` · ${entry.division}` : ''}
                      </span>
                      <small>
                        Starts {entry.startDate} at {timeLabel(entry.startTime)}
                      </small>
                      <small>
                        Next: {entry.matchRound} · Match {entry.matchNumber} vs{' '}
                        {entry.nextOpponent}
                      </small>
                      <strong className="tournament-record">
                        W ({entry.wins}) <i /> L ({entry.losses})
                      </strong>
                    </section>
                  ))}
                </div>
              ) : (
                <p>
                  {publishedTournamentCount
                    ? `${publishedTournamentCount} tournament${publishedTournamentCount === 1 ? ' is' : 's are'} open for registration.`
                    : 'No new tournaments are available.'}
                </p>
              )}
              <a href="/tournaments">View tournaments</a>
            </div>
          </article>
          <article>
            <span className="notification-icon">🏓</span>
            <div>
              <strong>Need a trainer?</strong>
              <p>Ask the venue about trainer availability for your session.</p>
              {trainerBooking ? (
                <button
                  onClick={() =>
                    replyToVenue(
                      trainerBooking.id,
                      `Hi, I need a trainer for my booking ${trainerBooking.id} on ${trainerBooking.bookingDate} at ${timeLabel(trainerBooking.startTime)}. Please let me know who is available and the rate.`,
                    )
                  }
                >
                  Ask about a trainer
                </button>
              ) : (
                <small>Book a court first to request a trainer.</small>
              )}
            </div>
          </article>
        </aside>
        <div className="customer-bookings-column">
          <h3>Your reservations</h3>
          <div
            className="reservation-view-toggle"
            aria-label="Reservation view"
          >
            <button
              className={mobileReservationView === 'coming' ? 'active' : ''}
              onClick={() => setMobileReservationView('coming')}
            >
              Coming
            </button>
            <button
              className={mobileReservationView === 'completed' ? 'active' : ''}
              onClick={() => setMobileReservationView('completed')}
            >
              Completed
            </button>
          </div>
          <div
            className={`booking-history reservation-columns mobile-${mobileReservationView}`}
          >
            {bookings.length === 0 ? (
              <p className="owner-empty">You have no bookings yet.</p>
            ) : (
              (['coming', 'completed'] as const).map((column) => (
                <section
                  className={`reservation-column reservation-${column}-column`}
                  key={column}
                >
                  <h4 className="reservation-column-heading">
                    {column === 'coming' ? 'Coming' : 'Completed'}
                  </h4>
                  <div className="reservation-stack">
                    {bookings
                      .filter((booking) =>
                        column === 'coming'
                          ? ['pending', 'confirmed', 'checked_in'].includes(
                              booking.status,
                            )
                          : !['pending', 'confirmed', 'checked_in'].includes(
                              booking.status,
                            ),
                      )
                      .map((booking) => (
                        <article
                          className={`${column}-reservation`}
                          key={booking.id}
                        >
                          <div>
                            <strong>{booking.bookingDate}</strong>
                            <span>
                              {timeLabel(booking.startTime)}–
                              {timeLabel(endTime(booking))} ·{' '}
                              {booking.durationHours}{' '}
                              {booking.durationHours === 1 ? 'hour' : 'hours'}
                            </span>
                            {booking.courtNumber && (
                              <strong className="booking-court-label">
                                Court {booking.courtNumber}
                              </strong>
                            )}
                            {messages.some(
                              (message) =>
                                message.bookingId === booking.id &&
                                message.sender === 'owner',
                            ) && (
                              <button
                                className="booking-message-trigger"
                                aria-label={`Open messages for booking ${booking.id}`}
                                onClick={() => setMessageBookingId(booking.id)}
                              >
                                <MessageCircle />
                                <span>Messages</span>
                                <b>
                                  {
                                    messages.filter(
                                      (message) =>
                                        message.bookingId === booking.id &&
                                        message.sender === 'owner',
                                    ).length
                                  }
                                </b>
                              </button>
                            )}
                          </div>
                          <div>
                            <span
                              className={`status-pill status-${booking.status}`}
                            >
                              {booking.status.replace('_', ' ')}
                            </span>
                            <strong>
                              {money.format(booking.totalCentavos / 100)}
                            </strong>
                            <span
                              className={`customer-payment-badge ${booking.paymentStatus === 'paid' ? 'paid' : 'unpaid'}`}
                            >
                              {booking.paymentStatus === 'paid'
                                ? '✓ PAID'
                                : '● UNPAID · Pay at counter'}
                            </span>
                          </div>
                          {['confirmed', 'checked_in'].includes(
                            booking.status,
                          ) && (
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
                          {['pending', 'confirmed'].includes(
                            booking.status,
                          ) && (
                            <div className="booking-actions">
                              {booking.status === 'confirmed' &&
                                booking.paymentStatus !== 'paid' && (
                                  <Button
                                    onClick={() => payOnline(booking.id)}
                                    disabled={payingId === booking.id}
                                  >
                                    {payingId === booking.id
                                      ? 'Opening checkout…'
                                      : 'Pay online (test)'}
                                  </Button>
                                )}
                              <Button
                                variant="outline"
                                onClick={() => cancelBooking(booking.id)}
                              >
                                Cancel booking
                              </Button>
                            </div>
                          )}
                          {booking.status === 'completed' && (
                            <div className="completed-review">
                              {booking.rating ? (
                                <div>
                                  <strong>
                                    {'★'.repeat(booking.rating)}
                                    {'☆'.repeat(5 - booking.rating)}
                                  </strong>
                                  {booking.reviewComment && (
                                    <p>{booking.reviewComment}</p>
                                  )}
                                </div>
                              ) : (
                                <small>How was your experience?</small>
                              )}
                              <button
                                onClick={() => {
                                  setReviewBookingId(booking.id);
                                  setReviewRating(booking.rating ?? 5);
                                  setReviewComment(booking.reviewComment ?? '');
                                }}
                              >
                                Rate experience
                              </button>
                            </div>
                          )}
                        </article>
                      ))}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
  const extraPlayerFee = Math.max(0, participantCount - 4) * 100;
  const bookingTotalPesos =
    (durationHours * priceCentavos) / 100 + extraPlayerFee;
  const discountedTotalPesos = appliedPromotion
    ? bookingTotalPesos * (1 - appliedPromotion.percentage / 100)
    : bookingTotalPesos;
  const promotionControl = (
    <div className="customer-promotion-control">
      <div>
        <span>Promotion code</span>
        <small>Available only while creating this new booking.</small>
      </div>
      <div className="customer-promotion-entry">
        <input
          value={promotionCode}
          maxLength={24}
          placeholder="Enter code"
          onChange={(event) => {
            setPromotionCode(event.target.value.toUpperCase());
            setAppliedPromotion(null);
          }}
        />
        <button
          disabled={checkingPromotion || !promotionCode.trim()}
          onClick={applyPromotion}
        >
          {checkingPromotion ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {appliedPromotion && (
        <p>
          ✓ {appliedPromotion.name}: {appliedPromotion.percentage}% discount
          applied
        </p>
      )}
    </div>
  );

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
              <strong>{money.format(confirmedTotalCentavos / 100)}</strong>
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
        <a className="landing-brand" href="#" aria-label="BoholPlay home">
          <img src="/boholplay-logo-clean.png" alt="BoholPlay" />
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
      {signedIn && customerDashboard}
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
              {promotionControl}
              <div className="booking-summary">
                <div>
                  <span>Total</span>
                  <strong>{money.format(discountedTotalPesos)}</strong>
                </div>
                <p>
                  {durationHours} {durationHours === 1 ? 'hour' : 'hours'} ·
                  {paymentChoice === 'online'
                    ? 'Continue to PayMongo test checkout.'
                    : 'Payment collected at the counter.'}
                </p>
              </div>
              <div>
                <div className="field-label">Payment option</div>
                <div className="duration-grid">
                  <button
                    className={paymentChoice === 'online' ? 'selected' : ''}
                    onClick={() => {
                      setPaymentChoice('online');
                      setAppliedPromotion(null);
                    }}
                  >
                    Pay online (test)
                  </button>
                  <button
                    className={paymentChoice === 'counter' ? 'selected' : ''}
                    onClick={() => {
                      setPaymentChoice('counter');
                      setAppliedPromotion(null);
                    }}
                  >
                    Pay at the counter
                  </button>
                </div>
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
            {promotionControl}
            <div className="booking-summary">
              <div>
                <span>Total</span>
                <strong>{money.format(discountedTotalPesos)}</strong>
              </div>
              <p>
                {extraPlayerFee
                  ? `${money.format(extraPlayerFee)} extra-player fee included.`
                  : 'Up to 4 players included.'}
              </p>
            </div>
            <div>
              <div className="field-label">Payment option</div>
              <div className="duration-grid">
                <button
                  className={paymentChoice === 'online' ? 'selected' : ''}
                  onClick={() => {
                    setPaymentChoice('online');
                    setAppliedPromotion(null);
                  }}
                >
                  Pay online (test)
                </button>
                <button
                  className={paymentChoice === 'counter' ? 'selected' : ''}
                  onClick={() => {
                    setPaymentChoice('counter');
                    setAppliedPromotion(null);
                  }}
                >
                  Pay at the counter
                </button>
              </div>
              <p className="registration-note">
                Online payment uses PayMongo test mode. No real charge is made.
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
      {messageBookingId && (
        <div
          className="quick-booking-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMessageBookingId(null);
          }}
        >
          <section
            className="booking-message-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-message-title"
          >
            <button
              className="quick-close"
              aria-label="Close messages"
              onClick={() => setMessageBookingId(null)}
            >
              ×
            </button>
            <p className="eyebrow">Booking notification</p>
            <h2 id="booking-message-title">Messages from the venue</h2>
            <div className="booking-message-thread">
              {messages
                .filter((message) => message.bookingId === messageBookingId)
                .slice()
                .reverse()
                .map((message) => (
                  <article className={message.sender} key={message.id}>
                    <strong>
                      {message.sender === 'owner'
                        ? (message.senderName ?? 'Joma')
                        : 'You'}
                    </strong>
                    <p>{message.body}</p>
                    <time>
                      {new Date(message.createdAt).toLocaleString('en-PH')}
                    </time>
                  </article>
                ))}
            </div>
            <label className="booking-message-reply">
              Reply to the venue
              <textarea
                rows={3}
                maxLength={500}
                value={replyDraft}
                placeholder="Type your reply…"
                onChange={(event) => setReplyDraft(event.target.value)}
              />
            </label>
            <Button disabled={!replyDraft.trim()} onClick={sendInlineReply}>
              Send reply
            </Button>
          </section>
        </div>
      )}
      {reviewBookingId && (
        <div
          className="quick-booking-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setReviewBookingId(null);
          }}
        >
          <section
            className="booking-review-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-review-title"
          >
            <button
              className="quick-close"
              aria-label="Close review"
              onClick={() => setReviewBookingId(null)}
            >
              ×
            </button>
            <p className="eyebrow">Completed reservation</p>
            <h2 id="booking-review-title">How was your experience?</h2>
            <div
              className="review-stars"
              aria-label={`${reviewRating} out of 5 stars`}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  className={star <= reviewRating ? 'selected' : ''}
                  onClick={() => setReviewRating(star)}
                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                >
                  ★
                </button>
              ))}
            </div>
            <label className="booking-message-reply">
              Comments
              <textarea
                rows={4}
                maxLength={500}
                value={reviewComment}
                placeholder="Tell the venue what went well or what could improve…"
                onChange={(event) => setReviewComment(event.target.value)}
              />
            </label>
            <Button onClick={saveReview}>Save review</Button>
          </section>
        </div>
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
