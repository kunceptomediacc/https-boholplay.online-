import { getChatGPTUser } from '@/app/chatgpt-auth';
import {
  cancelBooking,
  createBooking,
  getVenueSettings,
  listPlayerBookings,
} from '@/lib/bookings';

export async function GET() {
  const user = await getChatGPTUser();
  if (!user)
    return Response.json({ error: 'Sign in is required.' }, { status: 401 });
  return Response.json({ bookings: await listPlayerBookings(user.userId) });
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user)
    return Response.json({ error: 'Sign in is required.' }, { status: 401 });
  const body = (await request.json().catch(() => null)) as {
    bookingDate?: string;
    startTime?: string;
    durationHours?: number;
    participantCount?: number;
    preferredCourtNumber?: number;
    promotionCode?: string;
    paymentChoice?: string;
  } | null;
  const manilaNow = Date.now() + 8 * 60 * 60 * 1000;
  const min = new Date(manilaNow).toISOString().slice(0, 10);
  const max = new Date(manilaNow + 30 * 86400000).toISOString().slice(0, 10);
  const duration = Number(body?.durationHours);
  const startHour = Number(body?.startTime?.slice(0, 2));
  const participantCount = Number(body?.participantCount ?? 4);
  const venue = (await getVenueSettings()) as {
    opensAt: string;
    closesAt: string;
  } | null;
  const opening = Number((venue?.opensAt ?? '17:00').slice(0, 2)),
    closing = Number((venue?.closesAt ?? '22:00').slice(0, 2));
  if (
    !body?.bookingDate ||
    body.bookingDate < min ||
    body.bookingDate > max ||
    !/^\d{4}-\d{2}-\d{2}$/.test(body.bookingDate) ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 3 ||
    !Number.isInteger(participantCount) ||
    participantCount < 1 ||
    participantCount > 20 ||
    !Number.isInteger(startHour) ||
    startHour < opening ||
    startHour + duration > closing
  )
    return Response.json(
      { error: 'Choose a valid date, time, duration, and player count.' },
      { status: 400 },
    );
  if (
    body.preferredCourtNumber !== undefined &&
    (!Number.isInteger(body.preferredCourtNumber) ||
      body.preferredCourtNumber < 1 ||
      body.preferredCourtNumber > 20)
  )
    return Response.json({ error: 'Choose a valid court.' }, { status: 400 });
  try {
    return Response.json(
      await createBooking({
        playerId: user.userId,
        playerEmail: user.email,
        bookingDate: body.bookingDate,
        startTime: `${String(startHour).padStart(2, '0')}:00`,
        durationHours: duration,
        participantCount,
        preferredCourtNumber: body.preferredCourtNumber,
        promotionCode: body.promotionCode,
        paymentChoice: body.paymentChoice === 'online' ? 'online' : 'counter',
      }),
      { status: 201 },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'That schedule is no longer available.',
      },
      { status: 409 },
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getChatGPTUser();
  if (!user)
    return Response.json({ error: 'Sign in is required.' }, { status: 401 });
  const id = new URL(request.url).searchParams.get('id');
  if (!id)
    return Response.json(
      { error: 'Booking reference is required.' },
      { status: 400 },
    );
  try {
    return Response.json(await cancelBooking(id, user.userId));
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to cancel booking.',
      },
      { status: 409 },
    );
  }
}
