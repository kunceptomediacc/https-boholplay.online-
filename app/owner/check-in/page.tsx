import { requireOwner } from '@/app/owner-auth';
import { QrCheckInScanner } from '@/components/qr-check-in-scanner';
import { getBookingForCheckIn, verifyQrToken } from '@/lib/bookings';

function timeLabel(value: string) {
  const hour = Number(value.slice(0, 2)),
    minute = value.slice(3, 5) || '00';
  return `${hour % 12 || 12}:${minute} ${hour % 24 >= 12 ? 'PM' : 'AM'}`;
}

export const dynamic = 'force-dynamic';
export default async function CheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; token?: string }>;
}) {
  await requireOwner();
  const { id, token } = await searchParams;
  if (!id && !token) return <QrCheckInScanner />;
  const valid = Boolean(id && token && (await verifyQrToken(id, token)));
  const booking = valid && id ? await getBookingForCheckIn(id) : null;
  if (!booking)
    return (
      <main className="confirmation-shell">
        <section className="confirmation-card">
          <p className="eyebrow">QR check-in</p>
          <h1>Invalid booking code</h1>
          <p className="lede">This QR code could not be verified.</p>
          <a className="wordmark" href="/owner">
            Bohol<span>Play</span>
          </a>
        </section>
      </main>
    );
  const canCheckIn = booking.status === 'confirmed';
  return (
    <main className="confirmation-shell">
      <section className="confirmation-card">
        <p className="eyebrow">Verified booking</p>
        <h1>
          {canCheckIn ? 'Customer has arrived' : 'Booking already processed'}
        </h1>
        <div className="confirmation-details">
          <div>
            <span>Customer</span>
            <strong>{booking.playerEmail}</strong>
          </div>
          <div>
            <span>Schedule</span>
            <strong>
              {booking.bookingDate} · {timeLabel(booking.startTime)}
            </strong>
          </div>
          <div>
            <span>Court</span>
            <strong>Court {booking.courtNumber}</strong>
          </div>
          <div>
            <span>Status</span>
            <strong>{booking.status.replace('_', ' ')}</strong>
          </div>
        </div>
        {canCheckIn ? (
          <form action="/api/owner/check-in" method="post">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="token" value={token} />
            <button className="qr-checkin-button" type="submit">
              Confirm customer check-in
            </button>
          </form>
        ) : (
          <a href="/owner#history">Return to booking history</a>
        )}
      </section>
    </main>
  );
}
