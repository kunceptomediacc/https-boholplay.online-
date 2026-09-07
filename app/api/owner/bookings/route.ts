import { getOwnerSession } from '@/app/owner-auth';
import {
  createBulkBooking,
  createMaintenance,
  createWalkIn,
  decideBooking,
  getVenueSettings,
  listBookings,
  updateCourtCount,
  updatePaymentStatus,
  updateVenueOperations,
  updateVenuePrice,
} from '@/lib/bookings';

async function owner() {
  return getOwnerSession();
}
export async function GET() {
  if (!(await owner()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  return Response.json({
    bookings: await listBookings(),
    venue: await getVenueSettings(),
  });
}

export async function POST(request: Request) {
  if (!(await owner()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as {
    kind?: string;
    playerName?: string;
    bookingDate?: string;
    courtNumber?: number;
    courtCount?: number;
    startTime?: string;
    durationHours?: number;
    paymentStatus?: string;
  } | null;
  if (body?.kind === 'bulk') {
    const playerName = body.playerName?.trim();
    if (
      !playerName ||
      !/^\d{4}-\d{2}-\d{2}$/.test(body.bookingDate ?? '') ||
      !/^\d{2}:\d{2}$/.test(body.startTime ?? '') ||
      !Number.isInteger(body.durationHours) ||
      !Number.isInteger(body.courtCount) ||
      !['paid', 'unpaid'].includes(body.paymentStatus ?? '')
    )
      return Response.json(
        { error: 'Complete all bulk booking details.' },
        { status: 400 },
      );
    try {
      return Response.json({
        ok: true,
        ...(await createBulkBooking({
          playerName,
          bookingDate: body.bookingDate!,
          startTime: body.startTime!,
          durationHours: body.durationHours!,
          courtCount: body.courtCount!,
          paymentStatus: body.paymentStatus as 'paid' | 'unpaid',
        })),
      });
    } catch (error) {
      return Response.json(
        {
          error:
            error instanceof Error
              ? error.message
              : 'Unable to create bulk booking.',
        },
        { status: 409 },
      );
    }
  }
  if (body?.kind === 'maintenance') {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(body.bookingDate ?? '') ||
      !/^\d{2}:\d{2}$/.test(body.startTime ?? '') ||
      !Number.isInteger(body.durationHours) ||
      !Number.isInteger(body.courtCount)
    )
      return Response.json(
        { error: 'Complete all maintenance details.' },
        { status: 400 },
      );
    try {
      return Response.json({
        ok: true,
        ...(await createMaintenance({
          bookingDate: body.bookingDate!,
          startTime: body.startTime!,
          durationHours: body.durationHours!,
          courtCount: body.courtCount!,
        })),
      });
    } catch (error) {
      return Response.json(
        {
          error:
            error instanceof Error
              ? error.message
              : 'Unable to schedule maintenance.',
        },
        { status: 409 },
      );
    }
  }
  const playerName = body?.playerName?.trim();
  if (
    !playerName ||
    playerName.length > 80 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(body?.bookingDate ?? '') ||
    !Number.isInteger(body?.courtNumber) ||
    !/^\d{2}:\d{2}$/.test(body?.startTime ?? '') ||
    ![1, 2, 3].includes(body?.durationHours ?? 0) ||
    !['paid', 'unpaid'].includes(body?.paymentStatus ?? '')
  )
    return Response.json(
      { error: 'Complete all walk-in details.' },
      { status: 400 },
    );
  try {
    return Response.json({
      ok: true,
      ...(await createWalkIn({
        playerName,
        bookingDate: body!.bookingDate!,
        courtNumber: body!.courtNumber!,
        startTime: body!.startTime!,
        durationHours: body!.durationHours!,
        paymentStatus: body!.paymentStatus as 'paid' | 'unpaid',
      })),
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to add walk-in.',
      },
      { status: 409 },
    );
  }
}

export async function PATCH(request: Request) {
  if (!(await owner()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    status?: string;
    paymentStatus?: string;
    paymentMethod?: string;
    courtCount?: number;
    opensAt?: string;
    closesAt?: string;
    priceCentavos?: number;
  } | null;
  try {
    if (Number.isInteger(body?.priceCentavos)) {
      const venue = await updateVenuePrice(body!.priceCentavos!);
      return Response.json({ ok: true, venue });
    }
    if (body?.opensAt && body?.closesAt) {
      const venue = await updateVenueOperations(body.opensAt, body.closesAt);
      return Response.json({ ok: true, venue });
    }
    if (
      Number.isInteger(body?.courtCount) &&
      body!.courtCount! >= 1 &&
      body!.courtCount! <= 20
    ) {
      await updateCourtCount(body!.courtCount!);
      return Response.json({ ok: true, venue: await getVenueSettings() });
    }
    if (
      body?.id &&
      ['paid', 'unpaid'].includes(body.paymentStatus ?? '') &&
      ['online', 'pay_at_court'].includes(body.paymentMethod ?? '')
    )
      return Response.json({
        ok: true,
        ...(await updatePaymentStatus(
          body.id,
          body.paymentStatus as 'paid' | 'unpaid',
          body.paymentMethod as 'online' | 'pay_at_court',
        )),
      });
    const statuses = [
      'confirmed',
      'rejected',
      'checked_in',
      'completed',
      'no_show',
    ] as const;
    if (
      !body?.id ||
      !statuses.includes(body.status as (typeof statuses)[number])
    )
      return Response.json({ error: 'Invalid update.' }, { status: 400 });
    return Response.json({
      ok: true,
      ...(await decideBooking(
        body.id,
        body.status as (typeof statuses)[number],
      )),
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : 'Unable to update booking.',
      },
      { status: 409 },
    );
  }
}
