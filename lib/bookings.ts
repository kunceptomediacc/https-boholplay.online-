import { env } from 'cloudflare:workers';

const venueId = 'tagbilaran-pilot';

export async function ensureDatabase() {
  const db = env.DB;
  await db.batch([
    db.prepare(
      'CREATE TABLE IF NOT EXISTS venues (id TEXT PRIMARY KEY, name TEXT NOT NULL, area TEXT NOT NULL, price_centavos INTEGER NOT NULL, opens_at TEXT NOT NULL, closes_at TEXT NOT NULL, court_count INTEGER NOT NULL DEFAULT 1)',
    ),
    db.prepare(
      "CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, venue_id TEXT NOT NULL, player_id TEXT NOT NULL, player_email TEXT NOT NULL, booking_date TEXT NOT NULL, start_time TEXT NOT NULL, duration_hours INTEGER NOT NULL DEFAULT 1, total_centavos INTEGER NOT NULL DEFAULT 25000, court_number INTEGER, status TEXT NOT NULL DEFAULT 'pending', payment_method TEXT NOT NULL DEFAULT 'pay_at_court', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    ),
    db.prepare(
      'CREATE TABLE IF NOT EXISTS customers (user_id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, full_name TEXT NOT NULL, mobile TEXT NOT NULL, area TEXT NOT NULL, terms_accepted_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)',
    ),
    db.prepare(
      "CREATE TABLE IF NOT EXISTS booking_messages (id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, sender TEXT NOT NULL CHECK(sender IN ('owner','customer')), body TEXT NOT NULL, category TEXT, created_at TEXT NOT NULL)",
    ),
    db.prepare(
      "CREATE TABLE IF NOT EXISTS payment_transactions (id TEXT PRIMARY KEY, booking_id TEXT NOT NULL, provider TEXT NOT NULL, provider_session_id TEXT UNIQUE, provider_payment_id TEXT, amount_centavos INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', checkout_url TEXT, livemode INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    ),
    db.prepare(
      'CREATE TABLE IF NOT EXISTS booking_reviews (booking_id TEXT PRIMARY KEY, player_id TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), comment TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)',
    ),
    db.prepare(
      'CREATE TABLE IF NOT EXISTS trainers (id TEXT PRIMARY KEY, venue_id TEXT NOT NULL, name TEXT NOT NULL, mobile TEXT NOT NULL, available_dates TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL, created_at TEXT NOT NULL)',
    ),
    db.prepare(
      'CREATE TABLE IF NOT EXISTS promotions (id TEXT PRIMARY KEY, venue_id TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL, percentage INTEGER NOT NULL, usage_limit INTEGER NOT NULL, used_count INTEGER NOT NULL DEFAULT 0, expiry_date TEXT NOT NULL, code TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)',
    ),
  ]);
  const venueColumns = await db
    .prepare("PRAGMA table_info('venues')")
    .all<{ name: string }>();
  if (!venueColumns.results.some((c) => c.name === 'court_count'))
    await db
      .prepare(
        'ALTER TABLE venues ADD COLUMN court_count INTEGER NOT NULL DEFAULT 1',
      )
      .run();
  const columns = await db
    .prepare("PRAGMA table_info('bookings')")
    .all<{ name: string }>();
  if (!columns.results.some((c) => c.name === 'court_number'))
    await db
      .prepare('ALTER TABLE bookings ADD COLUMN court_number INTEGER')
      .run();
  if (!columns.results.some((c) => c.name === 'duration_hours'))
    await db
      .prepare(
        'ALTER TABLE bookings ADD COLUMN duration_hours INTEGER NOT NULL DEFAULT 1',
      )
      .run();
  if (!columns.results.some((c) => c.name === 'total_centavos'))
    await db
      .prepare(
        'ALTER TABLE bookings ADD COLUMN total_centavos INTEGER NOT NULL DEFAULT 25000',
      )
      .run();
  if (!columns.results.some((c) => c.name === 'payment_status'))
    await db
      .prepare(
        "ALTER TABLE bookings ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'unpaid'",
      )
      .run();
  if (!columns.results.some((c) => c.name === 'player_name'))
    await db.prepare('ALTER TABLE bookings ADD COLUMN player_name TEXT').run();
  if (!columns.results.some((c) => c.name === 'preferred_court_number'))
    await db
      .prepare('ALTER TABLE bookings ADD COLUMN preferred_court_number INTEGER')
      .run();
  if (!columns.results.some((c) => c.name === 'participant_count'))
    await db
      .prepare(
        'ALTER TABLE bookings ADD COLUMN participant_count INTEGER NOT NULL DEFAULT 4',
      )
      .run();
  if (!columns.results.some((c) => c.name === 'promotion_id'))
    await db.prepare('ALTER TABLE bookings ADD COLUMN promotion_id TEXT').run();
  if (!columns.results.some((c) => c.name === 'promotion_code'))
    await db
      .prepare('ALTER TABLE bookings ADD COLUMN promotion_code TEXT')
      .run();
  if (!columns.results.some((c) => c.name === 'discount_centavos'))
    await db
      .prepare(
        'ALTER TABLE bookings ADD COLUMN discount_centavos INTEGER NOT NULL DEFAULT 0',
      )
      .run();
  const promotionColumns = await db
    .prepare("PRAGMA table_info('promotions')")
    .all<{ name: string }>();
  if (!promotionColumns.results.some((c) => c.name === 'once_per_customer'))
    await db
      .prepare(
        'ALTER TABLE promotions ADD COLUMN once_per_customer INTEGER NOT NULL DEFAULT 0',
      )
      .run();
  if (!promotionColumns.results.some((c) => c.name === 'online_only'))
    await db
      .prepare(
        'ALTER TABLE promotions ADD COLUMN online_only INTEGER NOT NULL DEFAULT 0',
      )
      .run();
  if (!promotionColumns.results.some((c) => c.name === 'audience'))
    await db
      .prepare(
        "ALTER TABLE promotions ADD COLUMN audience TEXT NOT NULL DEFAULT 'all_users'",
      )
      .run();
  const messageColumns = await db
    .prepare("PRAGMA table_info('booking_messages')")
    .all<{ name: string }>();
  if (!messageColumns.results.some((c) => c.name === 'category'))
    await db
      .prepare('ALTER TABLE booking_messages ADD COLUMN category TEXT')
      .run();
  if (!messageColumns.results.some((c) => c.name === 'sender_name'))
    await db
      .prepare('ALTER TABLE booking_messages ADD COLUMN sender_name TEXT')
      .run();
  await db
    .prepare(
      'CREATE UNIQUE INDEX IF NOT EXISTS idx_booking_reminders ON booking_messages (booking_id,category,sender) WHERE category IS NOT NULL',
    )
    .run();
  await db.prepare('DROP INDEX IF EXISTS idx_bookings_venue_slot').run();
  await db
    .prepare('DROP INDEX IF EXISTS idx_bookings_confirmed_court_slot')
    .run();
  await db
    .prepare('DROP INDEX IF EXISTS idx_bookings_confirmed_schedule')
    .run();
  await db
    .prepare(
      "CREATE INDEX IF NOT EXISTS idx_bookings_active_schedule ON bookings (venue_id, booking_date, court_number, start_time) WHERE status IN ('confirmed','checked_in') AND court_number IS NOT NULL",
    )
    .run();
  await db
    .prepare(
      'CREATE INDEX IF NOT EXISTS idx_payment_transactions_booking ON payment_transactions (booking_id,created_at)',
    )
    .run();
  await db
    .prepare(
      'INSERT OR IGNORE INTO venues (id,name,area,price_centavos,opens_at,closes_at,court_count) VALUES (?,?,?,?,?,?,?)',
    )
    .bind(
      venueId,
      'Tagbilaran Pickleball Court',
      'Poblacion, Tagbilaran City',
      25000,
      '17:00',
      '22:00',
      1,
    )
    .run();
}

export async function saveCustomerProfile(input: {
  userId: string;
  email: string;
  fullName: string;
  mobile: string;
  area: string;
}) {
  await ensureDatabase();
  const now = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO customers (user_id,email,full_name,mobile,area,terms_accepted_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,full_name=excluded.full_name,mobile=excluded.mobile,area=excluded.area,updated_at=excluded.updated_at',
  )
    .bind(
      input.userId,
      input.email,
      input.fullName,
      input.mobile,
      input.area,
      now,
      now,
      now,
    )
    .run();
}

export async function createBooking(input: {
  playerId: string;
  playerEmail: string;
  bookingDate: string;
  startTime: string;
  durationHours: number;
  participantCount: number;
  preferredCourtNumber?: number;
  promotionCode?: string;
  paymentChoice?: 'counter' | 'online';
}) {
  await ensureDatabase();
  const venue = (await getVenueSettings()) as {
    priceCentavos: number;
    courtCount: number;
  } | null;
  const subtotalCentavos =
    (venue?.priceCentavos ?? 25000) * input.durationHours +
    Math.max(0, input.participantCount - 4) * 10000;
  const promotion = input.promotionCode
    ? await env.DB.prepare(
        "SELECT id,code,percentage,once_per_customer AS oncePerCustomer,online_only AS onlineOnly,audience FROM promotions WHERE venue_id=? AND code=? AND expiry_date>=date('now','+8 hours') AND used_count<usage_limit",
      )
        .bind(venueId, input.promotionCode.trim().toUpperCase())
        .first<{
          id: string;
          code: string;
          percentage: number;
          oncePerCustomer: number;
          onlineOnly: number;
          audience: string;
        }>()
    : null;
  if (input.promotionCode && !promotion)
    throw new Error('This promotion code is invalid, expired, or fully used.');
  if (promotion?.onlineOnly && input.paymentChoice !== 'online')
    throw new Error('This promotion is for online payment only.');
  if (
    promotion?.oncePerCustomer &&
    (await env.DB.prepare(
      'SELECT 1 FROM bookings WHERE venue_id=? AND player_id=? AND promotion_id=? LIMIT 1',
    )
      .bind(venueId, input.playerId, promotion.id)
      .first())
  )
    throw new Error('This promotion code has already been used.');
  if (
    promotion?.audience === 'new_registration' &&
    (await env.DB.prepare(
      'SELECT 1 FROM bookings WHERE venue_id=? AND player_id=? LIMIT 1',
    )
      .bind(venueId, input.playerId)
      .first())
  )
    throw new Error('This promotion is for new registrations only.');
  const discountCentavos = promotion
    ? Math.round((subtotalCentavos * promotion.percentage) / 100)
    : 0;
  const totalCentavos = subtotalCentavos - discountCentavos;
  const now = new Date().toISOString();
  const id = `BP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const start = minutes(input.startTime),
    end = start + input.durationHours * 60;
  const venueWithHours = venue as {
    priceCentavos: number;
    courtCount: number;
    opensAt?: string;
    closesAt?: string;
  } | null;
  if (
    start < minutes(venueWithHours?.opensAt ?? '17:00') ||
    end > minutes(venueWithHours?.closesAt ?? '22:00')
  )
    throw new Error('Choose a time within the venue operating hours.');
  const courtCount = venue?.courtCount ?? 1;
  const courtOrder =
    input.preferredCourtNumber && input.preferredCourtNumber <= courtCount
      ? [
          input.preferredCourtNumber,
          ...Array.from({ length: courtCount }, (_, index) => index + 1).filter(
            (court) => court !== input.preferredCourtNumber,
          ),
        ]
      : Array.from({ length: courtCount }, (_, index) => index + 1);
  for (const courtNumber of courtOrder) {
    const result =
      await env.DB.prepare(`INSERT INTO bookings (id,venue_id,player_id,player_email,booking_date,start_time,duration_hours,participant_count,total_centavos,court_number,preferred_court_number,promotion_id,promotion_code,discount_centavos,status,payment_method,payment_status,created_at,updated_at)
      SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,'confirmed','pay_at_court','unpaid',?,?
      WHERE NOT EXISTS (SELECT 1 FROM bookings occupied WHERE occupied.venue_id=? AND occupied.booking_date=? AND occupied.court_number=? AND occupied.status IN ('confirmed','checked_in') AND (CAST(substr(occupied.start_time,1,2) AS INTEGER)*60 + CAST(substr(occupied.start_time,4,2) AS INTEGER)) < ? AND (CAST(substr(occupied.start_time,1,2) AS INTEGER)*60 + CAST(substr(occupied.start_time,4,2) AS INTEGER) + occupied.duration_hours*60) > ?)`)
        .bind(
          id,
          venueId,
          input.playerId,
          input.playerEmail,
          input.bookingDate,
          input.startTime,
          input.durationHours,
          input.participantCount,
          totalCentavos,
          courtNumber,
          input.preferredCourtNumber ?? null,
          promotion?.id ?? null,
          promotion?.code ?? null,
          discountCentavos,
          now,
          now,
          venueId,
          input.bookingDate,
          courtNumber,
          end,
          start,
        )
        .run();
    if (result.meta.changes === 1) {
      if (promotion) {
        const redemption = await env.DB.prepare(
          "UPDATE promotions SET used_count=used_count+1,updated_at=? WHERE id=? AND venue_id=? AND expiry_date>=date('now','+8 hours') AND used_count<usage_limit",
        )
          .bind(now, promotion.id, venueId)
          .run();
        if (redemption.meta.changes !== 1) {
          await env.DB.prepare('DELETE FROM bookings WHERE id=?')
            .bind(id)
            .run();
          throw new Error(
            'This promotion code has just reached its usage limit.',
          );
        }
      }
      return {
        id,
        status: 'confirmed',
        courtNumber,
        totalCentavos,
        discountCentavos,
        promotionCode: promotion?.code ?? null,
      };
    }
  }
  throw new Error(
    'All courts are already booked during part of this time range.',
  );
}

export async function listBookings() {
  await ensureDatabase();
  return (
    await env.DB.prepare(
      'SELECT b.id,COALESCE(b.player_name,c.full_name) AS playerName,b.player_email AS playerEmail,c.mobile AS playerMobile,b.booking_date AS bookingDate,b.start_time AS startTime,b.duration_hours AS durationHours,b.total_centavos AS totalCentavos,b.court_number AS courtNumber,b.preferred_court_number AS preferredCourtNumber,b.status,b.payment_method AS paymentMethod,b.payment_status AS paymentStatus,b.created_at AS createdAt FROM bookings b LEFT JOIN customers c ON c.user_id=b.player_id WHERE b.venue_id=? ORDER BY b.booking_date,b.start_time,b.court_number',
    )
      .bind(venueId)
      .all()
  ).results;
}

export async function listPlayerBookings(playerId: string) {
  await ensureDatabase();
  return (
    await env.DB.prepare(
      `SELECT b.id,b.booking_date AS bookingDate,b.start_time AS startTime,b.duration_hours AS durationHours,b.total_centavos AS totalCentavos,b.court_number AS courtNumber,b.status,b.payment_status AS paymentStatus,b.created_at AS createdAt,r.rating,r.comment AS reviewComment
       FROM bookings b LEFT JOIN booking_reviews r ON r.booking_id=b.id WHERE b.venue_id=? AND b.player_id=?
       ORDER BY
         CASE WHEN booking_date>=date('now','+8 hours') AND status IN ('confirmed','checked_in') THEN 0 ELSE 1 END,
         CASE WHEN booking_date>=date('now','+8 hours') AND status IN ('confirmed','checked_in') THEN booking_date END ASC,
         CASE WHEN booking_date>=date('now','+8 hours') AND status IN ('confirmed','checked_in') THEN start_time END ASC,
         booking_date DESC,start_time DESC`,
    )
      .bind(venueId, playerId)
      .all()
  ).results;
}

export async function saveBookingReview(input: {
  bookingId: string;
  playerId: string;
  rating: number;
  comment: string;
}) {
  await ensureDatabase();
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5)
    throw new Error('Choose a rating from 1 to 5 stars.');
  const booking = await env.DB.prepare(
    "SELECT id FROM bookings WHERE id=? AND venue_id=? AND player_id=? AND status='completed'",
  )
    .bind(input.bookingId, venueId, input.playerId)
    .first();
  if (!booking) throw new Error('Only completed bookings can be reviewed.');
  const now = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO booking_reviews (booking_id,player_id,rating,comment,created_at,updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(booking_id) DO UPDATE SET rating=excluded.rating,comment=excluded.comment,updated_at=excluded.updated_at',
  )
    .bind(
      input.bookingId,
      input.playerId,
      input.rating,
      input.comment.slice(0, 500),
      now,
      now,
    )
    .run();
  return {
    bookingId: input.bookingId,
    rating: input.rating,
    comment: input.comment.slice(0, 500),
  };
}

export async function getPayablePlayerBooking(id: string, playerId: string) {
  await ensureDatabase();
  return env.DB.prepare(
    'SELECT id,player_email AS playerEmail,booking_date AS bookingDate,start_time AS startTime,duration_hours AS durationHours,total_centavos AS totalCentavos,court_number AS courtNumber,status,payment_status AS paymentStatus FROM bookings WHERE id=? AND venue_id=? AND player_id=?',
  )
    .bind(id, venueId, playerId)
    .first<{
      id: string;
      playerEmail: string;
      bookingDate: string;
      startTime: string;
      durationHours: number;
      totalCentavos: number;
      courtNumber: number | null;
      status: string;
      paymentStatus: string;
    }>();
}

export async function savePaymentCheckout(input: {
  bookingId: string;
  providerSessionId: string;
  amountCentavos: number;
  checkoutUrl: string;
  livemode: boolean;
}) {
  await ensureDatabase();
  const now = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO payment_transactions (id,booking_id,provider,provider_session_id,amount_centavos,status,checkout_url,livemode,created_at,updated_at) VALUES (?,?, 'paymongo', ?,?, 'pending', ?,?,?,?) ON CONFLICT(provider_session_id) DO UPDATE SET checkout_url=excluded.checkout_url,updated_at=excluded.updated_at",
  )
    .bind(
      `PAY-${crypto.randomUUID()}`,
      input.bookingId,
      input.providerSessionId,
      input.amountCentavos,
      input.checkoutUrl,
      input.livemode ? 1 : 0,
      now,
      now,
    )
    .run();
}

export async function listPendingPlayerPayments(playerId: string) {
  await ensureDatabase();
  return (
    await env.DB.prepare(`SELECT pt.booking_id AS bookingId,pt.provider_session_id AS providerSessionId,pt.amount_centavos AS amountCentavos
    FROM payment_transactions pt JOIN bookings b ON b.id=pt.booking_id
    WHERE b.venue_id=? AND b.player_id=? AND pt.provider='paymongo' AND pt.status='pending' AND b.payment_status!='paid'
    ORDER BY pt.created_at DESC LIMIT 10`)
      .bind(venueId, playerId)
      .all<{
        bookingId: string;
        providerSessionId: string;
        amountCentavos: number;
      }>()
  ).results;
}

export async function markBookingPaidFromPayMongo(input: {
  bookingId: string;
  providerPaymentId: string;
  amountCentavos: number;
  livemode: boolean;
}) {
  await ensureDatabase();
  if (input.livemode)
    throw new Error('Live PayMongo payments are disabled in this pilot.');
  const booking = await env.DB.prepare(
    'SELECT total_centavos AS totalCentavos,payment_status AS paymentStatus FROM bookings WHERE id=? AND venue_id=?',
  )
    .bind(input.bookingId, venueId)
    .first<{ totalCentavos: number; paymentStatus: string }>();
  if (!booking || booking.totalCentavos !== input.amountCentavos)
    throw new Error('Payment amount does not match the booking.');
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE bookings SET payment_status='paid',payment_method='paymongo_test',updated_at=? WHERE id=? AND venue_id=? AND status IN ('confirmed','checked_in','completed')",
    ).bind(now, input.bookingId, venueId),
    env.DB.prepare(
      "UPDATE payment_transactions SET provider_payment_id=?,status='paid',updated_at=? WHERE booking_id=? AND provider='paymongo'",
    ).bind(input.providerPaymentId, now, input.bookingId),
  ]);
}

export async function getPlayerBooking(id: string, playerId: string) {
  await ensureDatabase();
  return env.DB.prepare(
    'SELECT id,booking_date AS bookingDate,start_time AS startTime,duration_hours AS durationHours,court_number AS courtNumber,status FROM bookings WHERE id=? AND venue_id=? AND player_id=?',
  )
    .bind(id, venueId, playerId)
    .first<{
      id: string;
      bookingDate: string;
      startTime: string;
      durationHours: number;
      courtNumber: number | null;
      status: string;
    }>();
}

export async function getBookingForCheckIn(id: string) {
  await ensureDatabase();
  return env.DB.prepare(
    'SELECT id,player_email AS playerEmail,booking_date AS bookingDate,start_time AS startTime,duration_hours AS durationHours,court_number AS courtNumber,status FROM bookings WHERE id=? AND venue_id=?',
  )
    .bind(id, venueId)
    .first<{
      id: string;
      playerEmail: string;
      bookingDate: string;
      startTime: string;
      durationHours: number;
      courtNumber: number | null;
      status: string;
    }>();
}

export async function createQrToken(id: string) {
  return signQr(id);
}
export async function verifyQrToken(id: string, token: string) {
  const expected = await signQr(id);
  if (expected.length !== token.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++)
    difference |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return difference === 0;
}

async function signQr(id: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(env.SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const bytes = new Uint8Array(
    await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(`boholplay-check-in:${id}`),
    ),
  );
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function cancelBooking(id: string, playerId: string) {
  await ensureDatabase();
  const booking = await env.DB.prepare(
    'SELECT booking_date AS bookingDate,start_time AS startTime,status FROM bookings WHERE id=? AND venue_id=? AND player_id=?',
  )
    .bind(id, venueId, playerId)
    .first<{ bookingDate: string; startTime: string; status: string }>();
  if (!booking) throw new Error('Booking was not found.');
  if (!['pending', 'confirmed'].includes(booking.status))
    throw new Error('This booking can no longer be cancelled.');
  const startsAt = new Date(
    `${booking.bookingDate}T${booking.startTime}:00+08:00`,
  ).getTime();
  if (startsAt - Date.now() < 2 * 60 * 60 * 1000)
    throw new Error('Online cancellation closes two hours before the booking.');
  const result = await env.DB.prepare(
    "UPDATE bookings SET status='cancelled',updated_at=? WHERE id=? AND venue_id=? AND player_id=? AND status IN ('pending','confirmed')",
  )
    .bind(new Date().toISOString(), id, venueId, playerId)
    .run();
  if (result.meta.changes !== 1)
    throw new Error('Booking status changed. Refresh and try again.');
  return { id, status: 'cancelled' };
}

export async function decideBooking(
  id: string,
  status: 'confirmed' | 'rejected' | 'checked_in' | 'completed' | 'no_show',
) {
  await ensureDatabase();
  const now = new Date().toISOString();
  if (status === 'rejected')
    return {
      result: await env.DB.prepare(
        "UPDATE bookings SET status='rejected',court_number=NULL,updated_at=? WHERE id=? AND venue_id=? AND status='pending'",
      )
        .bind(now, id, venueId)
        .run(),
      courtNumber: null,
    };
  if (status === 'checked_in') {
    const result = await env.DB.prepare(
      "UPDATE bookings SET status='checked_in',updated_at=? WHERE id=? AND venue_id=? AND status='confirmed' AND payment_status='paid'",
    )
      .bind(now, id, venueId)
      .run();
    if (result.meta.changes !== 1)
      throw new Error(
        'The booking must be confirmed and fully paid before check-in.',
      );
    return { courtNumber: null };
  }
  if (status === 'completed') {
    const result = await env.DB.prepare(
      "UPDATE bookings SET status='completed',updated_at=? WHERE id=? AND venue_id=? AND status IN ('confirmed','checked_in')",
    )
      .bind(now, id, venueId)
      .run();
    if (result.meta.changes !== 1)
      throw new Error(
        'Only confirmed or checked-in bookings can be completed.',
      );
    return { courtNumber: null };
  }
  if (status === 'no_show') {
    const result = await env.DB.prepare(
      "UPDATE bookings SET status='no_show',updated_at=? WHERE id=? AND venue_id=? AND status='confirmed'",
    )
      .bind(now, id, venueId)
      .run();
    if (result.meta.changes !== 1)
      throw new Error('Only confirmed bookings can be marked no-show.');
    return { courtNumber: null };
  }
  const booking = await env.DB.prepare(
    "SELECT booking_date AS bookingDate,start_time AS startTime,duration_hours AS durationHours,preferred_court_number AS preferredCourtNumber FROM bookings WHERE id=? AND venue_id=? AND status='pending'",
  )
    .bind(id, venueId)
    .first<{
      bookingDate: string;
      startTime: string;
      durationHours: number;
      preferredCourtNumber: number | null;
    }>();
  if (!booking) throw new Error('Booking is no longer pending.');
  const venue = (await getVenueSettings()) as { courtCount: number } | null;
  const start = minutes(booking.startTime);
  const end = start + booking.durationHours * 60;
  const courtCount = venue?.courtCount ?? 1;
  const courtOrder =
    booking.preferredCourtNumber && booking.preferredCourtNumber <= courtCount
      ? [
          booking.preferredCourtNumber,
          ...Array.from({ length: courtCount }, (_, index) => index + 1).filter(
            (court) => court !== booking.preferredCourtNumber,
          ),
        ]
      : Array.from({ length: courtCount }, (_, index) => index + 1);
  for (const court of courtOrder) {
    const result = await env.DB.prepare(`
      UPDATE bookings SET status='confirmed',court_number=?,updated_at=?
      WHERE id=? AND venue_id=? AND status='pending'
      AND NOT EXISTS (
        SELECT 1 FROM bookings occupied
        WHERE occupied.venue_id=? AND occupied.booking_date=? AND occupied.court_number=?
        AND occupied.status IN ('confirmed','checked_in')
        AND (CAST(substr(occupied.start_time,1,2) AS INTEGER)*60 + CAST(substr(occupied.start_time,4,2) AS INTEGER)) < ?
        AND (CAST(substr(occupied.start_time,1,2) AS INTEGER)*60 + CAST(substr(occupied.start_time,4,2) AS INTEGER) + occupied.duration_hours*60) > ?
      )`)
      .bind(
        court,
        now,
        id,
        venueId,
        venueId,
        booking.bookingDate,
        court,
        end,
        start,
      )
      .run();
    if (result.meta.changes === 1) return { courtNumber: court };
  }
  throw new Error(
    'All courts are already booked during part of this time range.',
  );
}

export async function getVenueSettings() {
  await ensureDatabase();
  return env.DB.prepare(
    'SELECT id,name,area,price_centavos AS priceCentavos,opens_at AS opensAt,closes_at AS closesAt,court_count AS courtCount FROM venues WHERE id=?',
  )
    .bind(venueId)
    .first();
}

export async function getCourtOverview(bookingDate: string, durationHours = 1) {
  const venue = (await getVenueSettings()) as {
    courtCount: number;
    opensAt: string;
    closesAt: string;
  } | null;
  const courtCount = venue?.courtCount ?? 1;
  const opening = Number((venue?.opensAt ?? '17:00').slice(0, 2));
  const closing = Number((venue?.closesAt ?? '22:00').slice(0, 2));
  const manilaNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const today = manilaNow.toISOString().slice(0, 10);
  const currentMinutes =
    manilaNow.getUTCHours() * 60 + manilaNow.getUTCMinutes();
  const isClosed = bookingDate === today && currentMinutes >= closing * 60;
  const active = (
    await env.DB.prepare(
      "SELECT court_number AS courtNumber,start_time AS startTime,duration_hours AS durationHours FROM bookings WHERE venue_id=? AND booking_date=? AND status IN ('confirmed','checked_in') AND court_number IS NOT NULL",
    )
      .bind(venueId, bookingDate)
      .all<{ courtNumber: number; startTime: string; durationHours: number }>()
  ).results;
  return Array.from({ length: courtCount }, (_, index) => {
    const courtNumber = index + 1;
    const bookings = active.filter((row) => row.courtNumber === courtNumber);
    const futureHours = Array.from(
      { length: Math.max(0, closing - opening) },
      (_, slot) => opening + slot,
    ).filter((hour) => bookingDate !== today || hour * 60 >= currentMinutes);
    const availableSlots = futureHours.filter(
      (hour) =>
        hour + durationHours <= closing &&
        !bookings.some((row) => {
          const start = Number(row.startTime.slice(0, 2));
          return (
            hour < start + row.durationHours && hour + durationHours > start
          );
        }),
    );
    const status =
      isClosed || futureHours.length === 0
        ? 'closed'
        : availableSlots.length > 0
          ? 'available'
          : 'fully_booked';
    return {
      courtNumber,
      status,
      nextAvailable:
        status === 'available' && availableSlots[0]
          ? `${String(availableSlots[0]).padStart(2, '0')}:00`
          : null,
      availableSlots: availableSlots.map(
        (hour) => `${String(hour).padStart(2, '0')}:00`,
      ),
    };
  });
}

export async function updateCourtCount(courtCount: number) {
  await ensureDatabase();
  const highest = await env.DB.prepare(
    "SELECT MAX(court_number) AS highest FROM bookings WHERE venue_id=? AND status='confirmed'",
  )
    .bind(venueId)
    .first<{ highest: number | null }>();
  if ((highest?.highest ?? 0) > courtCount)
    throw new Error(`Court ${highest!.highest} still has a confirmed booking.`);
  return env.DB.prepare('UPDATE venues SET court_count=? WHERE id=?')
    .bind(courtCount, venueId)
    .run();
}

export async function updateVenueOperations(opensAt: string, closesAt: string) {
  await ensureDatabase();
  const opening = minutes(opensAt),
    closing = minutes(closesAt);
  if (
    !/^\d{2}:00$/.test(opensAt) ||
    !/^\d{2}:00$/.test(closesAt) ||
    opening < 5 * 60 ||
    closing > 24 * 60 ||
    closing - opening < 60
  )
    throw new Error(
      'Choose valid opening and closing hours at least one hour apart.',
    );
  const today = new Date(Date.now() + 8 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const conflict = await env.DB.prepare(
    "SELECT id FROM bookings WHERE venue_id=? AND booking_date>=? AND status IN ('confirmed','checked_in') AND ((CAST(substr(start_time,1,2) AS INTEGER)*60 + CAST(substr(start_time,4,2) AS INTEGER)) < ? OR (CAST(substr(start_time,1,2) AS INTEGER)*60 + CAST(substr(start_time,4,2) AS INTEGER) + duration_hours*60) > ?) LIMIT 1",
  )
    .bind(venueId, today, opening, closing)
    .first();
  if (conflict)
    throw new Error(
      'An existing booking falls outside those hours. Move or cancel it before changing operations.',
    );
  await env.DB.prepare('UPDATE venues SET opens_at=?,closes_at=? WHERE id=?')
    .bind(opensAt, closesAt, venueId)
    .run();
  return getVenueSettings();
}
export async function updateVenuePrice(priceCentavos: number) {
  await ensureDatabase();
  if (
    !Number.isInteger(priceCentavos) ||
    priceCentavos < 1000 ||
    priceCentavos > 1000000
  )
    throw new Error('Enter an hourly price from ₱10 to ₱10,000.');
  await env.DB.prepare('UPDATE venues SET price_centavos=? WHERE id=?')
    .bind(priceCentavos, venueId)
    .run();
  return getVenueSettings();
}

export async function listTrainers() {
  await ensureDatabase();
  const rows = await env.DB.prepare(
    'SELECT id,name,mobile,available_dates AS availableDates,start_time AS startTime,end_time AS endTime,created_at AS createdAt FROM trainers WHERE venue_id=? ORDER BY created_at DESC',
  )
    .bind(venueId)
    .all<{
      id: string;
      name: string;
      mobile: string;
      availableDates: string;
      startTime: string;
      endTime: string;
      createdAt: string;
    }>();
  return rows.results.map((row) => ({
    ...row,
    availableDates: JSON.parse(row.availableDates) as string[],
  }));
}

export async function createTrainer(input: {
  name: string;
  mobile: string;
  availableDates: string[];
  startTime: string;
  endTime: string;
}) {
  await ensureDatabase();
  const id = crypto.randomUUID(),
    createdAt = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO trainers (id,venue_id,name,mobile,available_dates,start_time,end_time,created_at) VALUES (?,?,?,?,?,?,?,?)',
  )
    .bind(
      id,
      venueId,
      input.name,
      input.mobile,
      JSON.stringify(input.availableDates),
      input.startTime,
      input.endTime,
      createdAt,
    )
    .run();
  return { id, ...input, createdAt };
}

export async function listPromotions() {
  await ensureDatabase();
  await env.DB.prepare(
    "DELETE FROM promotions WHERE venue_id=? AND expiry_date<date('now','+8 hours')",
  )
    .bind(venueId)
    .run();
  return (
    await env.DB.prepare(
      'SELECT id,name,description,percentage,usage_limit AS usageLimit,used_count AS usedCount,expiry_date AS expiryDate,code,once_per_customer AS oncePerCustomer,online_only AS onlineOnly,audience,created_at AS createdAt FROM promotions WHERE venue_id=? ORDER BY expiry_date,created_at DESC',
    )
      .bind(venueId)
      .all()
  ).results;
}

export async function validatePromotion(
  code: string,
  playerId: string,
  paymentChoice: 'counter' | 'online',
) {
  await ensureDatabase();
  const promotion = await env.DB.prepare(
    "SELECT id,name,description,percentage,usage_limit AS usageLimit,used_count AS usedCount,expiry_date AS expiryDate,code,once_per_customer AS oncePerCustomer,online_only AS onlineOnly,audience FROM promotions WHERE venue_id=? AND code=? AND expiry_date>=date('now','+8 hours') AND used_count<usage_limit",
  )
    .bind(venueId, code.trim().toUpperCase())
    .first<
      {
        id: string;
        oncePerCustomer: number;
        onlineOnly: number;
        audience: string;
      } & Record<string, unknown>
    >();
  if (!promotion || (promotion.onlineOnly && paymentChoice !== 'online'))
    return null;
  if (
    promotion.oncePerCustomer &&
    (await env.DB.prepare(
      'SELECT 1 FROM bookings WHERE venue_id=? AND player_id=? AND promotion_id=? LIMIT 1',
    )
      .bind(venueId, playerId, promotion.id)
      .first())
  )
    return null;
  if (
    promotion.audience === 'new_registration' &&
    (await env.DB.prepare(
      'SELECT 1 FROM bookings WHERE venue_id=? AND player_id=? LIMIT 1',
    )
      .bind(venueId, playerId)
      .first())
  )
    return null;
  return promotion;
}

export async function savePromotion(input: {
  id?: string;
  name: string;
  description: string;
  percentage: number;
  usageLimit: number;
  expiryDate: string;
  code: string;
  oncePerCustomer: boolean;
  onlineOnly: boolean;
  audience: 'new_registration' | 'all_users';
}) {
  await ensureDatabase();
  const now = new Date().toISOString();
  if (input.id) {
    const result = await env.DB.prepare(
      'UPDATE promotions SET name=?,description=?,percentage=?,usage_limit=?,expiry_date=?,code=?,once_per_customer=?,online_only=?,audience=?,updated_at=? WHERE id=? AND venue_id=?',
    )
      .bind(
        input.name,
        input.description,
        input.percentage,
        input.usageLimit,
        input.expiryDate,
        input.code,
        input.oncePerCustomer ? 1 : 0,
        input.onlineOnly ? 1 : 0,
        input.audience,
        now,
        input.id,
        venueId,
      )
      .run();
    if (result.meta.changes !== 1) throw new Error('Promotion not found.');
    return { ...input, updatedAt: now };
  }
  const id = crypto.randomUUID();
  await env.DB.prepare(
    'INSERT INTO promotions (id,venue_id,name,description,percentage,usage_limit,used_count,expiry_date,code,once_per_customer,online_only,audience,created_at,updated_at) VALUES (?,?,?,?,?,?,0,?,?,?,?,?,?,?)',
  )
    .bind(
      id,
      venueId,
      input.name,
      input.description,
      input.percentage,
      input.usageLimit,
      input.expiryDate,
      input.code,
      input.oncePerCustomer ? 1 : 0,
      input.onlineOnly ? 1 : 0,
      input.audience,
      now,
      now,
    )
    .run();
  return { id, ...input, usedCount: 0, createdAt: now };
}

export async function removePromotion(id: string) {
  await ensureDatabase();
  const result = await env.DB.prepare(
    'DELETE FROM promotions WHERE id=? AND venue_id=?',
  )
    .bind(id, venueId)
    .run();
  if (result.meta.changes !== 1) throw new Error('Promotion not found.');
  return { id };
}

export async function updatePaymentStatus(
  id: string,
  paymentStatus: 'paid' | 'unpaid',
  paymentMethod: 'online' | 'pay_at_court',
) {
  await ensureDatabase();
  const result = await env.DB.prepare(
    "UPDATE bookings SET payment_status=?,payment_method=?,updated_at=? WHERE id=? AND venue_id=? AND status IN ('confirmed','checked_in','completed')",
  )
    .bind(paymentStatus, paymentMethod, new Date().toISOString(), id, venueId)
    .run();
  if (result.meta.changes !== 1)
    throw new Error('Payment can only be updated for an approved booking.');
  return { id, paymentStatus, paymentMethod };
}

export async function createWalkIn(input: {
  playerName: string;
  bookingDate: string;
  courtNumber: number;
  startTime: string;
  durationHours: number;
  paymentStatus: 'paid' | 'unpaid';
}) {
  await ensureDatabase();
  const venue = (await getVenueSettings()) as {
    courtCount: number;
    opensAt: string;
    closesAt: string;
    priceCentavos: number;
  } | null;
  const start = minutes(input.startTime),
    end = start + input.durationHours * 60;
  if (!venue || input.courtNumber < 1 || input.courtNumber > venue.courtCount)
    throw new Error('Select a valid court.');
  if (start < minutes(venue.opensAt) || end > minutes(venue.closesAt))
    throw new Error('Walk-in time must be within venue hours.');
  const manilaNow = new Date(Date.now() + 8 * 60 * 60 * 1000),
    currentMinutes = manilaNow.getUTCHours() * 60 + manilaNow.getUTCMinutes();
  const today = manilaNow.toISOString().slice(0, 10),
    bookingDate = input.bookingDate;
  if (bookingDate < today || (bookingDate === today && end <= currentMinutes))
    throw new Error('That walk-in schedule has already ended.');
  const now = new Date().toISOString(),
    id = `WI-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const result =
    await env.DB.prepare(`INSERT INTO bookings (id,venue_id,player_id,player_name,player_email,booking_date,start_time,duration_hours,total_centavos,court_number,status,payment_method,payment_status,created_at,updated_at)
    SELECT ?,?,?,?,?,?,?,?,?,?,'confirmed','pay_at_court',?,?,?
    WHERE NOT EXISTS (SELECT 1 FROM bookings occupied WHERE occupied.venue_id=? AND occupied.booking_date=? AND occupied.court_number=? AND occupied.status IN ('confirmed','checked_in') AND (CAST(substr(occupied.start_time,1,2) AS INTEGER)*60 + CAST(substr(occupied.start_time,4,2) AS INTEGER)) < ? AND (CAST(substr(occupied.start_time,1,2) AS INTEGER)*60 + CAST(substr(occupied.start_time,4,2) AS INTEGER) + occupied.duration_hours*60) > ?)`)
      .bind(
        id,
        venueId,
        `walkin:${crypto.randomUUID()}`,
        input.playerName,
        'Walk-in customer',
        bookingDate,
        input.startTime,
        input.durationHours,
        venue.priceCentavos * input.durationHours,
        input.courtNumber,
        input.paymentStatus,
        now,
        now,
        venueId,
        bookingDate,
        input.courtNumber,
        end,
        start,
      )
      .run();
  if (result.meta.changes !== 1)
    throw new Error(
      `Court ${input.courtNumber} is already booked during this time.`,
    );
  return { id, status: 'confirmed', courtNumber: input.courtNumber };
}

export async function createMaintenance(input: {
  bookingDate: string;
  startTime: string;
  durationHours: number;
  courtCount: number;
}) {
  await ensureDatabase();
  const venue = (await getVenueSettings()) as {
    courtCount: number;
    opensAt: string;
    closesAt: string;
  } | null;
  const start = minutes(input.startTime),
    end = start + input.durationHours * 60;
  if (!venue || input.courtCount < 1 || input.courtCount > venue.courtCount)
    throw new Error('Choose a valid number of courts.');
  if (start < minutes(venue.opensAt) || end > minutes(venue.closesAt))
    throw new Error('Maintenance must be within venue operating hours.');
  const occupied = (
    await env.DB.prepare(
      "SELECT court_number AS courtNumber,start_time AS startTime,duration_hours AS durationHours FROM bookings WHERE venue_id=? AND booking_date=? AND status IN ('confirmed','checked_in') AND court_number IS NOT NULL",
    )
      .bind(venueId, input.bookingDate)
      .all<{ courtNumber: number; startTime: string; durationHours: number }>()
  ).results;
  const freeCourts = Array.from(
    { length: venue.courtCount },
    (_, index) => index + 1,
  )
    .filter(
      (courtNumber) =>
        !occupied.some(
          (row) =>
            row.courtNumber === courtNumber &&
            start < minutes(row.startTime) + row.durationHours * 60 &&
            end > minutes(row.startTime),
        ),
    )
    .slice(0, input.courtCount);
  if (freeCourts.length < input.courtCount)
    throw new Error(
      `Only ${freeCourts.length} courts are free during that maintenance window.`,
    );
  const now = new Date().toISOString(),
    group = crypto.randomUUID().slice(0, 8).toUpperCase();
  await env.DB.batch(
    freeCourts.map((courtNumber) =>
      env.DB.prepare(
        "INSERT INTO bookings (id,venue_id,player_id,player_name,player_email,booking_date,start_time,duration_hours,total_centavos,court_number,status,payment_method,payment_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,'confirmed','maintenance','paid',?,?)",
      ).bind(
        `MT-${group}-${courtNumber}`,
        venueId,
        `maintenance:${group}`,
        'Scheduled maintenance',
        'Venue maintenance',
        input.bookingDate,
        input.startTime,
        input.durationHours,
        0,
        courtNumber,
        now,
        now,
      ),
    ),
  );
  return { courtNumbers: freeCourts };
}

export async function createBulkBooking(input: {
  playerName: string;
  bookingDate: string;
  startTime: string;
  durationHours: number;
  courtCount: number;
  paymentStatus: 'paid' | 'unpaid';
}) {
  await ensureDatabase();
  const venue = (await getVenueSettings()) as {
    courtCount: number;
    opensAt: string;
    closesAt: string;
    priceCentavos: number;
  } | null;
  const today = new Date(Date.now() + 8 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
    maximum = new Date(Date.now() + 8 * 60 * 60 * 1000 + 30 * 86400000)
      .toISOString()
      .slice(0, 10);
  const start = minutes(input.startTime),
    end = start + input.durationHours * 60;
  if (input.bookingDate < today || input.bookingDate > maximum)
    throw new Error('Bulk bookings must be within the next 30 days.');
  if (!venue || input.courtCount < 1 || input.courtCount > venue.courtCount)
    throw new Error('Choose a valid number of courts.');
  if (start < minutes(venue.opensAt) || end > minutes(venue.closesAt))
    throw new Error('Bulk booking must be within venue operating hours.');
  const occupied = (
    await env.DB.prepare(
      "SELECT court_number AS courtNumber,start_time AS startTime,duration_hours AS durationHours FROM bookings WHERE venue_id=? AND booking_date=? AND status IN ('confirmed','checked_in') AND court_number IS NOT NULL",
    )
      .bind(venueId, input.bookingDate)
      .all<{ courtNumber: number; startTime: string; durationHours: number }>()
  ).results;
  const freeCourts = Array.from(
    { length: venue.courtCount },
    (_, index) => index + 1,
  )
    .filter(
      (courtNumber) =>
        !occupied.some(
          (row) =>
            row.courtNumber === courtNumber &&
            start < minutes(row.startTime) + row.durationHours * 60 &&
            end > minutes(row.startTime),
        ),
    )
    .slice(0, input.courtCount);
  if (freeCourts.length < input.courtCount)
    throw new Error(
      `Only ${freeCourts.length} courts are free during that schedule.`,
    );
  const now = new Date().toISOString(),
    group = crypto.randomUUID().slice(0, 8).toUpperCase(),
    total = (venue.priceCentavos ?? 25000) * input.durationHours;
  const results = await env.DB.batch(
    freeCourts.map((courtNumber) =>
      env.DB.prepare(`INSERT INTO bookings (id,venue_id,player_id,player_name,player_email,booking_date,start_time,duration_hours,total_centavos,court_number,status,payment_method,payment_status,created_at,updated_at)
    SELECT ?,?,?,?,?,?,?,?,?,?,'confirmed','pay_at_court',?,?,? WHERE NOT EXISTS (SELECT 1 FROM bookings occupied WHERE occupied.venue_id=? AND occupied.booking_date=? AND occupied.court_number=? AND occupied.status IN ('confirmed','checked_in') AND (CAST(substr(occupied.start_time,1,2) AS INTEGER)*60 + CAST(substr(occupied.start_time,4,2) AS INTEGER)) < ? AND (CAST(substr(occupied.start_time,1,2) AS INTEGER)*60 + CAST(substr(occupied.start_time,4,2) AS INTEGER) + occupied.duration_hours*60) > ?)`).bind(
        `BK-${group}-${courtNumber}`,
        venueId,
        `bulk:${group}`,
        input.playerName,
        'Owner bulk booking',
        input.bookingDate,
        input.startTime,
        input.durationHours,
        total,
        courtNumber,
        input.paymentStatus,
        now,
        now,
        venueId,
        input.bookingDate,
        courtNumber,
        end,
        start,
      ),
    ),
  );
  if (results.some((result) => result.meta.changes !== 1)) {
    await env.DB.prepare('DELETE FROM bookings WHERE player_id=?')
      .bind(`bulk:${group}`)
      .run();
    throw new Error('That schedule was just taken. No bulk booking was saved.');
  }
  return { courtNumbers: freeCourts, totalCentavos: total * freeCourts.length };
}

export async function getScheduleAvailability(
  bookingDate: string,
  durationHours: number,
) {
  const venue = (await getVenueSettings()) as {
    courtCount: number;
    opensAt: string;
    closesAt: string;
  } | null;
  const courtCount = venue?.courtCount ?? 1;
  const opening = minutes(venue?.opensAt ?? '17:00');
  const closing = minutes(venue?.closesAt ?? '22:00');
  const manilaNow = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const today = manilaNow.toISOString().slice(0, 10);
  const currentMinutes =
    manilaNow.getUTCHours() * 60 + manilaNow.getUTCMinutes();
  const active = (
    await env.DB.prepare(
      "SELECT court_number AS courtNumber,start_time AS startTime,duration_hours AS durationHours FROM bookings WHERE venue_id=? AND booking_date=? AND status IN ('confirmed','checked_in') AND court_number IS NOT NULL",
    )
      .bind(venueId, bookingDate)
      .all<{ courtNumber: number; startTime: string; durationHours: number }>()
  ).results;
  const starts = Array.from(
    {
      length: Math.max(
        0,
        Math.floor((closing - opening - durationHours * 60) / 60) + 1,
      ),
    },
    (_, index) => opening + index * 60,
  );
  return starts.map((start) => {
    const end = start + durationHours * 60;
    const isPast = bookingDate === today && start < currentMinutes;
    const hasFreeCourt =
      !isPast &&
      Array.from({ length: courtCount }, (_, index) => index + 1).some(
        (courtNumber) =>
          !active.some(
            (row) =>
              row.courtNumber === courtNumber &&
              start < minutes(row.startTime) + row.durationHours * 60 &&
              end > minutes(row.startTime),
          ),
      );
    return {
      startTime: `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`,
      available: hasFreeCourt,
    };
  });
}

function minutes(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

export async function listOwnerMessages() {
  await ensureDatabase();
  await sendDueReminders();
  return (
    await env.DB.prepare(
      "SELECT m.id,m.booking_id AS bookingId,m.sender,COALESCE(m.sender_name,CASE WHEN m.sender='owner' THEN 'Joma' ELSE COALESCE(b.player_name,c.full_name,b.player_email) END) AS senderName,m.body,m.category,m.created_at AS createdAt,COALESCE(b.player_name,c.full_name,b.player_email) AS playerName FROM booking_messages m JOIN bookings b ON b.id=m.booking_id LEFT JOIN customers c ON c.user_id=b.player_id WHERE b.venue_id=? ORDER BY m.created_at DESC LIMIT 100",
    )
      .bind(venueId)
      .all()
  ).results;
}
export async function listPlayerMessages(playerId: string) {
  await ensureDatabase();
  await sendDueReminders();
  return (
    await env.DB.prepare(
      "SELECT m.id,m.booking_id AS bookingId,m.sender,COALESCE(m.sender_name,CASE WHEN m.sender='owner' THEN 'Joma' ELSE COALESCE(c.full_name,b.player_name,b.player_email) END) AS senderName,m.body,m.category,m.created_at AS createdAt FROM booking_messages m JOIN bookings b ON b.id=m.booking_id LEFT JOIN customers c ON c.user_id=b.player_id WHERE b.venue_id=? AND b.player_id=? ORDER BY m.created_at DESC LIMIT 100",
    )
      .bind(venueId, playerId)
      .all()
  ).results;
}
export async function sendBookingMessage(input: {
  bookingId: string;
  sender: 'owner' | 'customer';
  senderName?: string;
  body: string;
  playerId?: string;
}) {
  await ensureDatabase();
  const booking =
    input.sender === 'owner'
      ? await env.DB.prepare(
          'SELECT id FROM bookings WHERE id=? AND venue_id=?',
        )
          .bind(input.bookingId, venueId)
          .first()
      : await env.DB.prepare(
          'SELECT id FROM bookings WHERE id=? AND venue_id=? AND player_id=?',
        )
          .bind(input.bookingId, venueId, input.playerId)
          .first();
  if (!booking) throw new Error('Booking was not found.');
  const id = `MSG-${crypto.randomUUID()}`,
    createdAt = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO booking_messages (id,booking_id,sender,sender_name,body,created_at) VALUES (?,?,?,?,?,?)',
  )
    .bind(
      id,
      input.bookingId,
      input.sender,
      input.senderName?.slice(0, 80) ?? null,
      input.body.slice(0, 500),
      createdAt,
    )
    .run();
  return {
    id,
    bookingId: input.bookingId,
    sender: input.sender,
    senderName: input.senderName,
    body: input.body.slice(0, 500),
    createdAt,
  };
}

async function sendDueReminders() {
  const now = Date.now();
  const upcoming = (
    await env.DB.prepare(
      "SELECT b.id,b.booking_date AS bookingDate,b.start_time AS startTime,b.court_number AS courtNumber FROM bookings b JOIN customers c ON c.user_id=b.player_id WHERE b.venue_id=? AND b.status='confirmed'",
    )
      .bind(venueId)
      .all<{
        id: string;
        bookingDate: string;
        startTime: string;
        courtNumber: number;
      }>()
  ).results;
  for (const booking of upcoming) {
    const remaining =
      new Date(
        `${booking.bookingDate}T${booking.startTime}:00+08:00`,
      ).getTime() - now;
    if (remaining <= 0) continue;
    const reminders = [
      {
        category: 'day_before',
        limit: 24 * 60 * 60 * 1000,
        body: `Reminder: Your Court ${booking.courtNumber} reservation is tomorrow at ${booking.startTime}.`,
      },
      {
        category: 'two_hours',
        limit: 2 * 60 * 60 * 1000,
        body: `Your Court ${booking.courtNumber} reservation starts in about 2 hours at ${booking.startTime}.`,
      },
    ];
    for (const reminder of reminders)
      if (remaining <= reminder.limit)
        await env.DB.prepare(
          "INSERT OR IGNORE INTO booking_messages (id,booking_id,sender,body,category,created_at) VALUES (?,?,'owner',?,?,?)",
        )
          .bind(
            `MSG-${crypto.randomUUID()}`,
            booking.id,
            reminder.body,
            reminder.category,
            new Date().toISOString(),
          )
          .run();
  }
}
