import { getOwnerSession } from '@/app/owner-auth';
import { seedDemoBookings } from '@/lib/demo-data';

export async function POST() {
  if (!(await getOwnerSession()))
    return Response.json({ error: 'Owner access required.' }, { status: 403 });
  try {
    return Response.json(await seedDemoBookings());
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Unable to prepare demo data.',
      },
      { status: 409 },
    );
  }
}
