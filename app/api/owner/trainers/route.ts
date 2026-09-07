import { getOwnerSession } from '@/app/owner-auth';
import { createTrainer, listTrainers } from '@/lib/bookings';

export async function GET() {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  return Response.json({ trainers: await listTrainers() });
}

export async function POST(request: Request) {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    mobile?: string;
    availableDates?: string[];
    startTime?: string;
    endTime?: string;
  } | null;
  const name = body?.name?.trim() ?? '',
    mobile = body?.mobile?.trim() ?? '',
    dates = [...new Set(body?.availableDates ?? [])].sort(),
    validTime = /^\d{2}:\d{2}$/;
  if (
    !name ||
    name.length > 80 ||
    !mobile ||
    mobile.length > 30 ||
    dates.length === 0 ||
    dates.length > 31 ||
    dates.some((date) => !/^\d{4}-\d{2}-\d{2}$/.test(date)) ||
    !validTime.test(body?.startTime ?? '') ||
    !validTime.test(body?.endTime ?? '') ||
    body!.startTime! >= body!.endTime!
  )
    return Response.json(
      { error: 'Complete the trainer name, number, dates, and valid hours.' },
      { status: 400 },
    );
  return Response.json({
    trainer: await createTrainer({
      name,
      mobile,
      availableDates: dates,
      startTime: body!.startTime!,
      endTime: body!.endTime!,
    }),
  });
}
