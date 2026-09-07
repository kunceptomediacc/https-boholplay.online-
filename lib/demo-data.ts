import { env } from 'cloudflare:workers';
import {
  createBooking,
  ensureDatabase,
  getVenueSettings,
} from '@/lib/bookings';

const names = [
  'Ana Mae Santos',
  'Carlo Dela Cruz',
  'Mika Villamor',
  'Jun Reyes',
  'Liza Caberte',
  'Paolo Lim',
  'Grace Torralba',
  'Nico Flores',
  'Bea Gonzales',
  'Mark Inting',
];

export async function seedDemoBookings() {
  await ensureDatabase();
  const venue = (await getVenueSettings()) as {
    opensAt: string;
    closesAt: string;
    courtCount: number;
  };
  const existing = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM bookings WHERE player_id LIKE 'demo:%'",
  ).first<{ count: number }>();
  if ((existing?.count ?? 0) >= 10)
    return { created: 0, total: existing?.count ?? 10, alreadySeeded: true };
  const today = new Date(Date.now() + 8 * 3600000),
    openingHour = Number(venue.opensAt.slice(0, 2)),
    closingHour = Number(venue.closesAt.slice(0, 2)),
    availableHours = Math.max(1, closingHour - openingHour);
  let created = 0;
  for (let index = 0; index < names.length; index++) {
    const playerId = `demo:${index + 1}`,
      hasBooking = await env.DB.prepare(
        'SELECT 1 FROM bookings WHERE player_id=? LIMIT 1',
      )
        .bind(playerId)
        .first();
    if (hasBooking) continue;
    const date = new Date(today.getTime() + (index * 3 + 1) * 86400000)
        .toISOString()
        .slice(0, 10),
      email = `demo.customer${index + 1}@boholplay.test`;
    await env.DB.prepare(
      'INSERT OR IGNORE INTO customers (user_id,email,full_name,mobile,area,terms_accepted_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)',
    )
      .bind(
        playerId,
        email,
        names[index],
        `0917-555-${String(1000 + index)}`,
        'Tagbilaran City, Bohol',
        new Date().toISOString(),
        new Date().toISOString(),
        new Date().toISOString(),
      )
      .run();
    try {
      await createBooking({
        playerId,
        playerEmail: email,
        bookingDate: date,
        startTime: `${String(openingHour + (index % availableHours)).padStart(2, '0')}:00`,
        durationHours: index % 4 === 0 ? 2 : 1,
        participantCount: 4 + (index % 3),
        preferredCourtNumber: (index % venue.courtCount) + 1,
      });
      created++;
    } catch {
      await createBooking({
        playerId,
        playerEmail: email,
        bookingDate: date,
        startTime: `${String(openingHour).padStart(2, '0')}:00`,
        durationHours: 1,
        participantCount: 4,
      });
      created++;
    }
  }
  return { created, total: 10, alreadySeeded: false };
}
