'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  UserX,
} from 'lucide-react';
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
  paymentMethod: string;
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
type Trainer = {
  id: string;
  name: string;
  mobile: string;
  availableDates: string[];
  startTime: string;
  endTime: string;
};
type Promotion = {
  id: string;
  name: string;
  description: string;
  percentage: number;
  usageLimit: number;
  usedCount: number;
  expiryDate: string;
  code: string;
  oncePerCustomer: boolean;
  onlineOnly: boolean;
  audience: 'new_registration' | 'all_users';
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
function timeLabel(value: string) {
  const hour = Number(value.slice(0, 2)),
    minute = value.slice(3, 5) || '00';
  return `${hour % 12 || 12}:${minute} ${hour % 24 >= 12 ? 'PM' : 'AM'}`;
}
function bookingTimeRange(b: Booking) {
  return `${timeLabel(b.startTime)}–${timeLabel(endTime(b))}`;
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
  return `${timeLabel(`${String(hour).padStart(2, '0')}:00`)}–${timeLabel(`${String(hour + 1).padStart(2, '0')}:00`)}`;
}
function shiftMonth(date: string, amount: number) {
  const [year, month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + amount, 1))
    .toISOString()
    .slice(0, 10);
}
const initialScheduleDate = () =>
  manilaMinutes() >= 22 * 60 ? todayManila(1) : todayManila();

export function OwnerDashboard({
  userEmail,
  page = 'dashboard',
}: {
  userEmail: string;
  page?: 'dashboard' | 'settings';
}) {
  const [bookings, setBookings] = useState<Booking[]>([]),
    [courtCount, setCourtCount] = useState(1),
    [now, setNow] = useState(manilaMinutes()),
    [clock, setClock] = useState(Date.now());
  const [messages, setMessages] = useState<BookingMessage[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [tournaments, setTournaments] = useState<Record<string, any>[]>([]);
  const [autoRefreshSeconds, setAutoRefreshSeconds] = useState(30);
  const [promotionDialog, setPromotionDialog] = useState(false);
  const [promotionShare, setPromotionShare] = useState<{
    promotion: Promotion;
    draft: string;
  } | null>(null);
  const [promotionSaving, setPromotionSaving] = useState(false);
  const [promotionForm, setPromotionForm] = useState({
    id: '',
    name: '',
    description: '',
    percentage: 10,
    usageLimit: 10,
    expiryDate: todayManila(30),
    code: '',
    oncePerCustomer: false,
    onlineOnly: false,
    audience: 'all_users' as 'new_registration' | 'all_users',
  });
  const [trainerDialog, setTrainerDialog] = useState(false);
  const [trainerSaving, setTrainerSaving] = useState(false);
  const [trainerDate, setTrainerDate] = useState(todayManila);
  const [trainerForm, setTrainerForm] = useState({
    name: '',
    mobile: '',
    availableDates: [] as string[],
    startTime: '17:00',
    endTime: '18:00',
  });
  const [contactDialog, setContactDialog] = useState<{
      mode: 'remind' | 'call' | 'message';
      booking: Booking;
      body: string;
    } | null>(null),
    [sendingContact, setSendingContact] = useState(false);
  const [paymentDialog, setPaymentDialog] = useState<{
      booking: Booking;
      targetStatus: 'paid' | 'unpaid';
      method: 'online' | 'pay_at_court';
    } | null>(null),
    [savingPayment, setSavingPayment] = useState(false);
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
    const [
      bookingResponse,
      messageResponse,
      trainerResponse,
      promotionResponse,
      tournamentResponse,
      generalSettingsResponse,
    ] = await Promise.all([
      fetch('/api/owner/bookings', { cache: 'no-store' }),
      fetch('/api/messages', { cache: 'no-store' }),
      fetch('/api/owner/trainers', { cache: 'no-store' }),
      fetch('/api/owner/promotions', { cache: 'no-store' }),
      fetch('/api/owner/tournaments', { cache: 'no-store' }),
      fetch('/api/owner/general-settings', { cache: 'no-store' }),
    ]);
    const data = await bookingResponse.json(),
      messageData = await messageResponse.json(),
      trainerData = await trainerResponse.json(),
      promotionData = await promotionResponse.json(),
      tournamentData = await tournamentResponse.json(),
      generalSettingsData = await generalSettingsResponse.json();
    setBookings(data.bookings ?? []);
    setMessages(messageData.messages ?? []);
    setTrainers(trainerData.trainers ?? []);
    setPromotions(promotionData.promotions ?? []);
    setTournaments(tournamentData.tournaments ?? []);
    setAutoRefreshSeconds(
      generalSettingsData.settings?.autoRefreshSeconds ?? 30,
    );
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
    const refresh = autoRefreshSeconds
      ? setInterval(load, autoRefreshSeconds * 1000)
      : null;
    const clockTimer = setInterval(() => {
      setNow(manilaMinutes());
      setClock(Date.now());
    }, 1000);
    return () => {
      if (refresh) clearInterval(refresh);
      clearInterval(clockTimer);
    };
  }, [load, autoRefreshSeconds]);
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
  async function changePayment() {
    if (!paymentDialog) return;
    setNotice('');
    setSavingPayment(true);
    const response = await fetch('/api/owner/bookings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: paymentDialog.booking.id,
        paymentStatus: paymentDialog.targetStatus,
        paymentMethod: paymentDialog.method,
      }),
    });
    const data = await response.json();
    setSavingPayment(false);
    setNotice(
      response.ok
        ? `Payment marked ${paymentDialog.targetStatus}.`
        : (data.error ?? 'Unable to update payment.'),
    );
    if (response.ok) setPaymentDialog(null);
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
  async function saveTrainer() {
    setTrainerSaving(true);
    setNotice('');
    const response = await fetch('/api/owner/trainers', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(trainerForm),
    });
    const data = await response.json();
    setTrainerSaving(false);
    if (!response.ok) {
      setNotice(data.error ?? 'Unable to save trainer.');
      return;
    }
    setTrainerDialog(false);
    setTrainerForm({
      name: '',
      mobile: '',
      availableDates: [],
      startTime: '17:00',
      endTime: '18:00',
    });
    setNotice('Trainer availability saved.');
    await load();
  }
  function openPromotion(promotion?: Promotion) {
    setPromotionForm(
      promotion
        ? { ...promotion }
        : {
            id: '',
            name: '',
            description: '',
            percentage: 10,
            usageLimit: 10,
            expiryDate: todayManila(30),
            code: '',
            oncePerCustomer: false,
            onlineOnly: false,
            audience: 'all_users',
          },
    );
    setPromotionDialog(true);
  }
  function openPromotionShare(promotion: Promotion) {
    setPromotionShare({
      promotion,
      draft: `${promotion.name} at Tagbilaran Pickleball Court! Get ${promotion.percentage}% off using code ${promotion.code}. Available until ${promotion.expiryDate}, limited to ${promotion.usageLimit} players. Book now at ${window.location.origin}`,
    });
  }
  async function savePromotion() {
    setPromotionSaving(true);
    setNotice('');
    const response = await fetch('/api/owner/promotions', {
      method: promotionForm.id ? 'PUT' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(promotionForm),
    });
    const data = await response.json();
    setPromotionSaving(false);
    if (!response.ok) {
      setNotice(data.error ?? 'Unable to save promotion.');
      return;
    }
    setPromotionDialog(false);
    setNotice(promotionForm.id ? 'Promotion updated.' : 'Promotion created.');
    await load();
  }
  async function removePromotion(id: string) {
    if (!window.confirm('Remove this promotion?')) return;
    const response = await fetch('/api/owner/promotions', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const data = await response.json();
    setNotice(
      response.ok
        ? 'Promotion removed.'
        : (data.error ?? 'Unable to remove promotion.'),
    );
    await load();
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
        ? `Reminder: Your Court ${booking.courtNumber} booking is on ${booking.bookingDate} at ${timeLabel(booking.startTime)}. Please arrive before your schedule.`
        : mode === 'message'
          ? `Follow-up: Your game on Court ${booking.courtNumber} starts in 30 minutes at ${timeLabel(booking.startTime)}. Please let us know if you are on the way.`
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
    if (response.ok) {
      if (contactDialog.mode === 'message') {
        setContactDialog({ ...contactDialog, body: '' });
      } else {
        setContactDialog(null);
      }
    }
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
  const manilaClock = new Date(clock + 8 * 60 * 60 * 1000),
    currentSeconds =
      manilaClock.getUTCHours() * 3600 +
      manilaClock.getUTCMinutes() * 60 +
      manilaClock.getUTCSeconds(),
    openingSeconds = openingMinutes * 60,
    closingSeconds = closingMinutes * 60,
    secondsToStatusChange =
      currentSeconds < openingSeconds
        ? openingSeconds - currentSeconds
        : currentSeconds < closingSeconds
          ? closingSeconds - currentSeconds
          : 24 * 3600 - currentSeconds + openingSeconds,
    countdownHours = Math.floor(secondsToStatusChange / 3600),
    countdownMinutes = Math.floor((secondsToStatusChange % 3600) / 60),
    countdownSeconds = secondsToStatusChange % 60,
    venueCountdown = `${countdownHours > 0 ? `${countdownHours}h ` : ''}${String(countdownMinutes).padStart(2, '0')}m ${String(countdownSeconds).padStart(2, '0')}s`;
  const displayedScheduleDate = scheduleDateLabel.format(
    new Date(`${scheduleDate}T12:00:00+08:00`),
  );
  const scheduleBookings = bookings.filter(
    (b) =>
      b.bookingDate === scheduleDate &&
      b.courtNumber &&
      ['confirmed', 'checked_in', 'completed', 'cancelled', 'no_show'].includes(
        b.status,
      ),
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
        ['confirmed', 'checked_in'].includes(b.status) &&
        !(
          queueDate < today ||
          (queueDate === today && startMinutes(b) + b.durationHours * 60 <= now)
        ),
    )
    .sort(
      (a, b) =>
        startMinutes(a) - startMinutes(b) ||
        (a.courtNumber ?? 99) - (b.courtNumber ?? 99),
    );
  const completedQueue = bookings
    .filter(
      (b) =>
        b.bookingDate === queueDate &&
        b.playerEmail !== 'Venue maintenance' &&
        Boolean(b.courtNumber) &&
        (['completed', 'cancelled', 'no_show'].includes(b.status) ||
          queueDate < today ||
          (queueDate === today &&
            startMinutes(b) + b.durationHours * 60 <= now)),
    )
    .sort((a, b) => startMinutes(b) - startMinutes(a));
  const slotState = (booking: Booking, hour: number) => {
    if (booking.status === 'cancelled') return 'cancelled';
    if (booking.status === 'no_show') return 'cancelled';
    const slotEnd = hour * 60 + 60;
    if (
      booking.bookingDate < today ||
      (booking.bookingDate === today && slotEnd <= now) ||
      booking.status === 'completed'
    )
      return 'finished';
    const bookingEnd = startMinutes(booking) + booking.durationHours * 60;
    if (
      booking.bookingDate === today &&
      booking.status === 'checked_in' &&
      booking.paymentStatus === 'paid' &&
      now >= startMinutes(booking) &&
      now < bookingEnd
    )
      return 'playing';
    return 'queued';
  };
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
    <main className={`owner-shell owner-${page}-page`}>
      <aside className="owner-sidebar">
        <a className="wordmark light" href="/">
          Bohol<span>Play</span>
        </a>
        <p>Tagbilaran Pickleball Court</p>
        <nav>
          <a className={page === 'dashboard' ? 'active' : ''} href="/owner">
            Overview
          </a>
          <a
            className={page === 'settings' ? 'active' : ''}
            href="/owner/settings"
          >
            Venue settings
          </a>
          <a href="/owner/general-settings">General settings</a>
          <a href="/owner/check-in">Scan QR code</a>
          <a href="/owner/tournaments">Tournament</a>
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
            <p className="eyebrow">
              {page === 'settings'
                ? 'Venue configuration'
                : 'Venue owner dashboard'}
            </p>
            <h1>
              {page === 'settings'
                ? 'Settings & operations'
                : 'Today’s overview'}
            </h1>
            <time
              className="owner-live-time"
              dateTime={new Date(clock).toISOString()}
              suppressHydrationWarning
            >
              {page === 'settings'
                ? 'Courts, hours, maintenance, bulk booking, and pricing'
                : `${dateTime.format(clock)} · Tagbilaran time`}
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
              <h2>{venueClosed ? 'Next court schedule' : 'Now Playing'}</h2>
              <time dateTime={liveDate}>{displayedLiveDate}</time>
            </div>
            <div className="venue-live-status" aria-live="polite">
              <b className={venueClosed ? 'is-closed' : 'is-open'}>
                {venueClosed ? 'Closed' : 'Open'}
              </b>
              <strong suppressHydrationWarning>
                {venueClosed ? 'Opens in' : 'Closes in'} {venueCountdown}
              </strong>
              <span>
                {venueClosed
                  ? `Opens at ${timeLabel(operations.opensAt)}`
                  : `Open until ${timeLabel(operations.closesAt)}`}
              </span>
            </div>
          </div>
          <div className="owner-live-grid">
            {courts.map((number) => {
              const booking = courtBooking(number);
              const playing =
                !venueClosed &&
                booking &&
                booking.status === 'checked_in' &&
                booking.paymentStatus === 'paid' &&
                now >= startMinutes(booking) &&
                now < startMinutes(booking) + booking.durationHours * 60;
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
                          : 'On queue'
                        : 'Available'}
                    </b>
                  </div>
                  {booking ? (
                    <div className="live-booking-detail">
                      <strong>
                        {booking.playerName ?? booking.playerEmail}
                      </strong>
                      <span>
                        {bookingTimeRange(booking)} · {booking.durationHours}{' '}
                        {booking.durationHours === 1 ? 'hour' : 'hours'}
                      </span>
                      <em>
                        {liveDate === today
                          ? countdown(booking, now)
                          : 'Scheduled tomorrow'}
                      </em>
                      {booking.paymentStatus === 'paid' ? (
                        <span className="payment-chip paid">✓ PAID</span>
                      ) : (
                        <button
                          className="payment-chip unpaid"
                          onClick={() =>
                            setPaymentDialog({
                              booking,
                              targetStatus: 'paid',
                              method: 'pay_at_court',
                            })
                          }
                        >
                          UNPAID · Mark paid
                        </button>
                      )}
                    </div>
                  ) : (
                    <p>
                      Open during {timeLabel(operations.opensAt)}–
                      {timeLabel(operations.closesAt)}.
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
                    {timeLabel(time)}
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
                          {timeLabel(time)}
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
                          {timeLabel(time)}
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
                          {timeLabel(time)}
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
                          {timeLabel(time)}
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
            <section id="trainers" className="trainer-settings">
              <div className="trainer-heading">
                <div>
                  <h3>Trainers</h3>
                  <p>
                    Add trainers and publish their available dates and times.
                  </p>
                </div>
                <button
                  className="trainer-add-button"
                  aria-label="Add trainer"
                  title="Add trainer"
                  onClick={() => setTrainerDialog(true)}
                >
                  <Plus />
                </button>
              </div>
              {trainers.length === 0 ? (
                <div className="owner-empty">No trainers added yet.</div>
              ) : (
                <div className="trainer-list">
                  {trainers.map((trainer) => (
                    <article key={trainer.id}>
                      <div className="trainer-avatar">
                        {trainer.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <strong>{trainer.name}</strong>
                        <a href={`tel:${trainer.mobile}`}>{trainer.mobile}</a>
                        <p>
                          Available on{' '}
                          {trainer.availableDates
                            .map((date) =>
                              new Date(
                                `${date}T12:00:00+08:00`,
                              ).toLocaleDateString('en-PH', {
                                month: 'short',
                                day: 'numeric',
                                weekday: 'short',
                              }),
                            )
                            .join(', ')}
                        </p>
                        <span>
                          {timeLabel(trainer.startTime)}–
                          {timeLabel(trainer.endTime)}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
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
          <div className="promotion-settings" id="promotions">
            <div className="trainer-heading">
              <div>
                <p className="eyebrow">Promotions</p>
                <h3>Promotion codes</h3>
                <p>
                  Create limited discount codes. Expired promotions are removed
                  automatically. Codes apply only while creating a new booking
                  and cannot be added to existing reservations.
                </p>
              </div>
              <button
                className="trainer-add-button"
                aria-label="Add promotion"
                title="Add promotion"
                onClick={() => openPromotion()}
              >
                <Plus />
              </button>
            </div>
            {promotions.length === 0 ? (
              <div className="owner-empty">No active promotions.</div>
            ) : (
              <div className="promotion-list">
                {promotions.map((promotion) => (
                  <article key={promotion.id}>
                    <div className="promotion-value">
                      <strong>{promotion.percentage}%</strong>
                      <span>OFF</span>
                    </div>
                    <div>
                      <h4>{promotion.name}</h4>
                      <p>{promotion.description}</p>
                      <code>{promotion.code}</code>
                      <small>
                        {promotion.usedCount}/{promotion.usageLimit} used ·
                        Expires {promotion.expiryDate}
                      </small>
                    </div>
                    <div className="promotion-actions">
                      <button onClick={() => openPromotionShare(promotion)}>
                        Facebook
                      </button>
                      <button onClick={() => openPromotion(promotion)}>
                        Edit
                      </button>
                      <button onClick={() => removePromotion(promotion.id)}>
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
        <section className="owner-card activities-status">
          <div className="activities-heading">
            <p className="eyebrow">Activities</p>
            <h2>Venue activities</h2>
          </div>
          <div className="assignment-support-grid">
            <section>
              <div className="assignment-support-title">
                <div>
                  <p className="eyebrow">Trainers</p>
                  <h3>
                    {
                      trainers.filter((trainer) =>
                        trainer.availableDates.includes(today),
                      ).length
                    }{' '}
                    {trainers.filter((trainer) =>
                      trainer.availableDates.includes(today),
                    ).length === 1
                      ? 'trainer'
                      : 'trainers'}{' '}
                    available
                  </h3>
                </div>
                <a href="/owner/settings#trainers">Manage</a>
              </div>
              {trainers.filter((trainer) =>
                trainer.availableDates.includes(today),
              ).length === 0 ? (
                <p className="assignment-empty">
                  No trainer availability for this date.
                </p>
              ) : (
                <div className="assignment-trainer-list">
                  {trainers
                    .filter((trainer) => trainer.availableDates.includes(today))
                    .map((trainer) => (
                      <span key={trainer.id}>
                        <strong>{trainer.name}</strong>
                        {timeLabel(trainer.startTime)}–
                        {timeLabel(trainer.endTime)}
                      </span>
                    ))}
                </div>
              )}
            </section>
            <section>
              <div className="assignment-support-title">
                <div>
                  <p className="eyebrow">Promotions</p>
                  <h3>{promotions.length} active promotions</h3>
                </div>
                <a href="/owner/settings#promotions">Manage</a>
              </div>
              {promotions.length === 0 ? (
                <p className="assignment-empty">No active promotions.</p>
              ) : (
                <div className="assignment-promotion-list">
                  {promotions.map((promotion) => (
                    <article key={promotion.id}>
                      <div>
                        <strong>{promotion.name}</strong>
                        <span>
                          {String(promotion.usedCount).padStart(2, '0')}/
                          {String(promotion.usageLimit).padStart(2, '0')} used
                        </span>
                      </div>
                      <button onClick={() => openPromotionShare(promotion)}>
                        Publish to Facebook
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
            <section>
              <div className="assignment-support-title">
                <div>
                  <p className="eyebrow">Tournaments</p>
                  <h3>
                    {
                      tournaments.filter(
                        (tournament) => tournament.status === 'published',
                      ).length
                    }{' '}
                    in progress
                  </h3>
                </div>
                <a href="/owner/tournaments">Manage</a>
              </div>
              {tournaments.filter(
                (tournament) => tournament.status === 'published',
              ).length === 0 ? (
                <p className="assignment-empty">No active tournaments.</p>
              ) : (
                <div className="assignment-tournament-list">
                  {tournaments
                    .filter((tournament) => tournament.status === 'published')
                    .map((tournament) => {
                      const matches = (tournament.matches ?? []) as Array<{
                          id: string;
                          round: string;
                          winnerId: string | null;
                          topId: string | null;
                          bottomId: string | null;
                        }>,
                        final = matches.find(
                          (match) => match.round === 'final',
                        ),
                        semifinals = matches.filter(
                          (match) => match.round === 'semifinal',
                        ),
                        stage = final?.winnerId
                          ? 'Completed'
                          : final?.topId || final?.bottomId
                            ? 'Final'
                            : semifinals.some(
                                  (match) =>
                                    match.topId ||
                                    match.bottomId ||
                                    match.winnerId,
                                )
                              ? 'Semifinals'
                              : 'Elimination round';
                      return (
                        <article key={tournament.id}>
                          <div>
                            <strong>{tournament.title}</strong>
                            <span>
                              {tournament.registrationCount}/
                              {tournament.max_entries} registered
                            </span>
                          </div>
                          <b>{stage}</b>
                        </article>
                      );
                    })}
                </div>
              )}
            </section>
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
                Change date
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
              <div
                className="schedule-status-legend"
                aria-label="Schedule color legend"
              >
                <span>
                  <i className="playing" />
                  Playing
                </span>
                <span>
                  <i className="queued" />
                  On queue
                </span>
                <span>
                  <i className="available" />
                  Available
                </span>
                <span>
                  <i className="cancelled" />
                  Cancelled / no-show
                </span>
                <span>
                  <i className="finished" />
                  Finished
                </span>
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
                      const state = booking
                        ? slotState(booking, hour)
                        : 'available';
                      return (
                        <div className={`court-slot ${state}`} key={hour}>
                          <time>{hourLabel(hour)}</time>
                          <div>
                            {booking ? (
                              <>
                                <b>
                                  {booking.playerName ?? booking.playerEmail}
                                </b>
                                <small>
                                  <span>
                                    {state === 'playing'
                                      ? 'Playing'
                                      : state === 'queued'
                                        ? 'On queue'
                                        : state === 'cancelled'
                                          ? booking.status === 'no_show'
                                            ? 'No-show'
                                            : 'Cancelled'
                                          : 'Finished'}
                                  </span>{' '}
                                  ·{' '}
                                  <b
                                    className={`slot-payment ${booking.paymentStatus}`}
                                  >
                                    {booking.paymentStatus}
                                  </b>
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
                      {b.status === 'checked_in' &&
                      b.paymentStatus === 'paid' &&
                      queueDate === today &&
                      now >= startMinutes(b) &&
                      now < startMinutes(b) + b.durationHours * 60
                        ? 'Playing'
                        : `#${index + 1}`}
                    </b>
                    <strong>{b.playerName ?? b.playerEmail}</strong>
                    <span>
                      {bookingTimeRange(b)} · {b.durationHours}{' '}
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
                      <button
                        title="Send reminder"
                        aria-label="Send reminder"
                        onClick={() => openContact(b, 'remind')}
                      >
                        <Bell />
                      </button>
                      <button
                        title="Call customer"
                        aria-label="Call customer"
                        onClick={() => openContact(b, 'call')}
                      >
                        <Phone />
                      </button>
                      <button
                        className="queue-message-button"
                        title="Message customer"
                        aria-label="Message customer"
                        onClick={() => openContact(b, 'message')}
                      >
                        <MessageCircle />
                        {messages.filter(
                          (message) =>
                            message.bookingId === b.id &&
                            message.sender === 'customer',
                        ).length > 0 && (
                          <b className="queue-message-badge">
                            {
                              messages.filter(
                                (message) =>
                                  message.bookingId === b.id &&
                                  message.sender === 'customer',
                              ).length
                            }
                          </b>
                        )}
                      </button>
                      {b.paymentStatus === 'unpaid' && (
                        <Button
                          size="icon"
                          variant="outline"
                          title="Mark paid"
                          aria-label="Mark paid"
                          onClick={() =>
                            setPaymentDialog({
                              booking: b,
                              targetStatus: 'paid',
                              method: 'pay_at_court',
                            })
                          }
                        >
                          <CircleDollarSign />
                        </Button>
                      )}
                      {b.status === 'confirmed' && (
                        <>
                          <Button
                            size="icon"
                            title="Check in customer"
                            aria-label="Check in customer"
                            onClick={() => {
                              if (b.paymentStatus !== 'paid') {
                                setNotice(
                                  'Payment is required before customer check-in.',
                                );
                                setPaymentDialog({
                                  booking: b,
                                  targetStatus: 'paid',
                                  method: 'pay_at_court',
                                });
                                return;
                              }
                              decide(b.id, 'checked_in');
                            }}
                          >
                            <LogIn />
                          </Button>
                          <Button
                            size="icon"
                            variant="destructive"
                            title="Mark no-show"
                            aria-label="Mark no-show"
                            onClick={() => decide(b.id, 'no_show')}
                          >
                            <UserX />
                          </Button>
                        </>
                      )}
                      {b.status === 'checked_in' && (
                        <Button
                          size="icon"
                          title="Complete booking"
                          aria-label="Complete booking"
                          onClick={() => decide(b.id, 'completed')}
                        >
                          <CheckCircle2 />
                        </Button>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className={`status-pill status-${b.status}`}>
                      {b.status.replace('_', ' ')}
                    </span>
                    <strong>Court {b.courtNumber}</strong>
                    <strong
                      className={`history-payment payment-status-emphasis ${b.paymentStatus}`}
                    >
                      {b.paymentStatus === 'paid' ? '✓ PAID' : '● UNPAID'}
                    </strong>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
        <section className="owner-card completed-sessions-card">
          <div className="dated-schedule-heading">
            <div>
              <p className="eyebrow">Day record</p>
              <h2>Completed sessions</h2>
              <p className="supporting">
                Finished, cancelled, and no-show reservations for this queue
                date.
              </p>
            </div>
            <a className="finance-back" href="/owner/finance">
              View finance report
            </a>
          </div>
          <div className="completed-session-list">
            {completedQueue.length === 0 ? (
              <div className="owner-empty">
                No completed sessions for this date.
              </div>
            ) : (
              completedQueue.map((b) => {
                const recordedStatus = ['cancelled', 'no_show'].includes(
                  b.status,
                )
                  ? b.status.replace('_', ' ')
                  : 'completed';
                return (
                  <article key={`completed-${b.id}`}>
                    <div>
                      <strong>{b.playerName ?? b.playerEmail}</strong>
                      <span>
                        {bookingTimeRange(b)} · Court {b.courtNumber}
                      </span>
                    </div>
                    <b className={`completion-state ${recordedStatus}`}>
                      {recordedStatus}
                    </b>
                    <strong className={`slot-payment ${b.paymentStatus}`}>
                      {b.paymentStatus}
                    </strong>
                  </article>
                );
              })
            )}
          </div>
        </section>
        {promotionShare && (
          <div
            className="contact-dialog-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPromotionShare(null);
            }}
          >
            <section
              className="contact-dialog promotion-share-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="promotion-share-title"
            >
              <button
                className="contact-dialog-close"
                aria-label="Close"
                onClick={() => setPromotionShare(null)}
              >
                ×
              </button>
              <p className="eyebrow">Facebook promotion draft</p>
              <h2 id="promotion-share-title">
                {promotionShare.promotion.name}
              </h2>
              <label className="contact-message-field">
                Draft message
                <textarea
                  rows={7}
                  value={promotionShare.draft}
                  onChange={(event) =>
                    setPromotionShare({
                      ...promotionShare,
                      draft: event.target.value,
                    })
                  }
                />
              </label>
              <p className="facebook-share-note">
                The draft will be copied. Paste it into the Facebook post window
                after it opens.
              </p>
              <Button
                onClick={async () => {
                  await navigator.clipboard
                    .writeText(promotionShare.draft)
                    .catch(() => undefined);
                  window.open(
                    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.origin)}`,
                    '_blank',
                    'noopener,noreferrer',
                  );
                }}
              >
                Copy draft & open Facebook
              </Button>
            </section>
          </div>
        )}
        {promotionDialog && (
          <div
            className="contact-dialog-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget)
                setPromotionDialog(false);
            }}
          >
            <section
              className="contact-dialog promotion-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="promotion-dialog-title"
            >
              <button
                className="contact-dialog-close"
                aria-label="Close"
                onClick={() => setPromotionDialog(false)}
              >
                ×
              </button>
              <p className="eyebrow">Pricing promotion</p>
              <h2 id="promotion-dialog-title">
                {promotionForm.id ? 'Edit promotion' : 'Add promotion'}
              </h2>
              <div className="promotion-form-grid">
                <label>
                  Promotion name
                  <Input
                    maxLength={80}
                    value={promotionForm.name}
                    onChange={(event) =>
                      setPromotionForm({
                        ...promotionForm,
                        name: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Discount percentage
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={promotionForm.percentage}
                    onChange={(event) =>
                      setPromotionForm({
                        ...promotionForm,
                        percentage: Number(event.target.value),
                      })
                    }
                  />
                </label>
                <label className="promotion-description-field">
                  Description
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={promotionForm.description}
                    onChange={(event) =>
                      setPromotionForm({
                        ...promotionForm,
                        description: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Number of people who can use it
                  <Input
                    type="number"
                    min={1}
                    max={100000}
                    value={promotionForm.usageLimit}
                    onChange={(event) =>
                      setPromotionForm({
                        ...promotionForm,
                        usageLimit: Number(event.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  Expiry date
                  <Input
                    type="date"
                    min={today}
                    value={promotionForm.expiryDate}
                    onChange={(event) =>
                      setPromotionForm({
                        ...promotionForm,
                        expiryDate: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="promotion-code-control">
                <label>
                  Promotion code
                  <Input
                    readOnly
                    value={promotionForm.code}
                    placeholder="Generate a code"
                  />
                </label>
                <Button
                  variant="outline"
                  onClick={() => {
                    const prefix =
                      promotionForm.name
                        .replace(/[^a-z0-9]/gi, '')
                        .slice(0, 6)
                        .toUpperCase() || 'BOHOL';
                    setPromotionForm({
                      ...promotionForm,
                      code: `${prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
                    });
                  }}
                >
                  Generate code
                </Button>
              </div>
              <fieldset className="promotion-restrictions">
                <legend>Restrictions</legend>
                <label>
                  <input
                    type="checkbox"
                    checked={promotionForm.oncePerCustomer}
                    onChange={(event) =>
                      setPromotionForm({
                        ...promotionForm,
                        oncePerCustomer: event.target.checked,
                      })
                    }
                  />
                  Can be used once per customer
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={promotionForm.onlineOnly}
                    onChange={(event) =>
                      setPromotionForm({
                        ...promotionForm,
                        onlineOnly: event.target.checked,
                      })
                    }
                  />
                  Online payment only
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={promotionForm.audience === 'new_registration'}
                    onChange={(event) =>
                      setPromotionForm({
                        ...promotionForm,
                        audience: event.target.checked
                          ? 'new_registration'
                          : 'all_users',
                      })
                    }
                  />
                  New registrations only
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={promotionForm.audience === 'all_users'}
                    onChange={() =>
                      setPromotionForm({
                        ...promotionForm,
                        audience: 'all_users',
                      })
                    }
                  />
                  All users
                </label>
              </fieldset>
              <Button
                disabled={
                  promotionSaving ||
                  !promotionForm.name.trim() ||
                  !promotionForm.description.trim() ||
                  !promotionForm.code
                }
                onClick={savePromotion}
              >
                {promotionSaving ? 'Saving…' : 'Submit promotion'}
              </Button>
            </section>
          </div>
        )}
        {trainerDialog && (
          <div
            className="contact-dialog-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setTrainerDialog(false);
            }}
          >
            <section
              className="contact-dialog trainer-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="trainer-dialog-title"
            >
              <button
                className="contact-dialog-close"
                aria-label="Close"
                onClick={() => setTrainerDialog(false)}
              >
                ×
              </button>
              <p className="eyebrow">Trainer availability</p>
              <h2 id="trainer-dialog-title">Add a trainer</h2>
              <div className="trainer-form-grid">
                <label>
                  Trainer name
                  <Input
                    maxLength={80}
                    value={trainerForm.name}
                    onChange={(event) =>
                      setTrainerForm({
                        ...trainerForm,
                        name: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Mobile number
                  <Input
                    type="tel"
                    maxLength={30}
                    value={trainerForm.mobile}
                    onChange={(event) =>
                      setTrainerForm({
                        ...trainerForm,
                        mobile: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Available from
                  <Input
                    type="time"
                    value={trainerForm.startTime}
                    onChange={(event) =>
                      setTrainerForm({
                        ...trainerForm,
                        startTime: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Available until
                  <Input
                    type="time"
                    value={trainerForm.endTime}
                    onChange={(event) =>
                      setTrainerForm({
                        ...trainerForm,
                        endTime: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              <div className="trainer-date-picker">
                <label>
                  Select an available date
                  <Input
                    type="date"
                    min={today}
                    value={trainerDate}
                    onChange={(event) => setTrainerDate(event.target.value)}
                  />
                </label>
                <Button
                  variant="outline"
                  onClick={() =>
                    setTrainerForm({
                      ...trainerForm,
                      availableDates: [
                        ...new Set([
                          ...trainerForm.availableDates,
                          trainerDate,
                        ]),
                      ].sort(),
                    })
                  }
                >
                  <Plus /> Add date
                </Button>
              </div>
              <div className="trainer-selected-dates">
                {trainerForm.availableDates.length === 0 ? (
                  <span>No dates selected.</span>
                ) : (
                  trainerForm.availableDates.map((date) => (
                    <button
                      key={date}
                      title="Remove date"
                      onClick={() =>
                        setTrainerForm({
                          ...trainerForm,
                          availableDates: trainerForm.availableDates.filter(
                            (item) => item !== date,
                          ),
                        })
                      }
                    >
                      {date} ×
                    </button>
                  ))
                )}
              </div>
              <Button
                disabled={
                  trainerSaving ||
                  !trainerForm.name.trim() ||
                  !trainerForm.mobile.trim() ||
                  trainerForm.availableDates.length === 0
                }
                onClick={saveTrainer}
              >
                {trainerSaving ? 'Saving…' : 'Submit trainer'}
              </Button>
            </section>
          </div>
        )}
        {paymentDialog && (
          <div
            className="contact-dialog-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPaymentDialog(null);
            }}
          >
            <section
              className="contact-dialog payment-confirm-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="payment-dialog-title"
            >
              <button
                className="contact-dialog-close"
                aria-label="Close"
                onClick={() => setPaymentDialog(null)}
              >
                ×
              </button>
              <p className="eyebrow">Payment confirmation</p>
              <h2 id="payment-dialog-title">
                Mark booking {paymentDialog.targetStatus}
              </h2>
              <div className="payment-dialog-booking">
                <div>
                  <span>Customer</span>
                  <strong>
                    {paymentDialog.booking.playerName ??
                      paymentDialog.booking.playerEmail}
                  </strong>
                </div>
                <div>
                  <span>Amount</span>
                  <strong>
                    {money.format(paymentDialog.booking.totalCentavos / 100)}
                  </strong>
                </div>
              </div>
              {paymentDialog.targetStatus === 'paid' ? (
                <fieldset className="payment-method-options">
                  <legend>How did the customer pay?</legend>
                  <label
                    className={
                      paymentDialog.method === 'online' ? 'selected' : ''
                    }
                  >
                    <input
                      type="radio"
                      name="owner-payment-method"
                      checked={paymentDialog.method === 'online'}
                      onChange={() =>
                        setPaymentDialog({
                          ...paymentDialog,
                          method: 'online',
                        })
                      }
                    />
                    <span>Online payment</span>
                  </label>
                  <label
                    className={
                      paymentDialog.method === 'pay_at_court' ? 'selected' : ''
                    }
                  >
                    <input
                      type="radio"
                      name="owner-payment-method"
                      checked={paymentDialog.method === 'pay_at_court'}
                      onChange={() =>
                        setPaymentDialog({
                          ...paymentDialog,
                          method: 'pay_at_court',
                        })
                      }
                    />
                    <span>Pay over the counter</span>
                  </label>
                </fieldset>
              ) : (
                <p className="payment-unpaid-warning">
                  This will remove the paid status from this booking.
                </p>
              )}
              <div className="payment-dialog-actions">
                <Button
                  variant="outline"
                  onClick={() => setPaymentDialog(null)}
                >
                  Cancel
                </Button>
                <Button disabled={savingPayment} onClick={changePayment}>
                  {savingPayment
                    ? 'Saving…'
                    : `Confirm ${paymentDialog.targetStatus}`}
                </Button>
              </div>
            </section>
          </div>
        )}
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
                <span>{bookingTimeRange(contactDialog.booking)}</span>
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
                  {contactDialog.mode === 'message' && (
                    <div className="owner-message-thread">
                      {messages.filter(
                        (message) =>
                          message.bookingId === contactDialog.booking.id,
                      ).length === 0 ? (
                        <p className="owner-message-empty">
                          No messages for this booking yet.
                        </p>
                      ) : (
                        messages
                          .filter(
                            (message) =>
                              message.bookingId === contactDialog.booking.id,
                          )
                          .slice()
                          .reverse()
                          .map((message) => (
                            <article
                              key={message.id}
                              className={`owner-message-bubble ${message.sender}`}
                            >
                              <strong>
                                {message.sender === 'owner'
                                  ? 'Joma'
                                  : message.playerName}
                              </strong>
                              <p>{message.body}</p>
                              <time>
                                {new Date(message.createdAt).toLocaleString(
                                  'en-PH',
                                )}
                              </time>
                            </article>
                          ))
                      )}
                    </div>
                  )}
                  <label className="contact-message-field">
                    {contactDialog.mode === 'message' ? 'Reply' : 'Message'}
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
                        : 'Send reply'}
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
